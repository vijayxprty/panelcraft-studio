import { saveFile, validateProject } from './project.js';

const CODE_PREFIX = 'PC1.';
const PROTOCOL = 'panelcraft-live-1';
const STUN_SERVER = 'stun:stun.l.google.com:19302';
const MAX_CODE_LENGTH = 65_536;
const PROJECT_BYTE_LIMIT = 12 * 1024 * 1024;
const CHUNK_SIZE = 12_000;
const FRAME_LIMIT = 18_000;
const SEND_HIGH_WATER = 512 * 1024;
const SEND_LOW_WATER = 128 * 1024;
const MAX_WAITING_MESSAGES = 100;
const MAX_COMMENT_LENGTH = 1500;
const MAX_COMMENTS = 400;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

const LABELS = { host: 'Host', guest: 'Guest' };
const otherSide = side => side === 'host' ? 'guest' : 'host';

function encodeBytes(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeBytes(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

function signingCode({ side, id, stun, description }) {
  const json = JSON.stringify({
    type: description.type,
    sdp: description.sdp,
    session: id,
    stun
  });
  const compact = encodeBytes(encoder.encode(json)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  if (compact.length + CODE_PREFIX.length > MAX_CODE_LENGTH) {
    throw new Error(`The ${side === 'host' ? 'invite' : 'answer'} exceeded the pairing code size limit.`);
  }
  return CODE_PREFIX + compact;
}

function readCode(input, type) {
  const code = input.replace(/\s/g, '');
  if (code.length > MAX_CODE_LENGTH || !code.startsWith(CODE_PREFIX)) {
    throw new Error(`Paste a complete Panelcraft ${type === 'offer' ? 'invite' : 'answer'} code.`);
  }
  let result;
  try {
    const content = code.slice(CODE_PREFIX.length).replaceAll('-', '+').replaceAll('_', '/');
    result = JSON.parse(decoder.decode(decodeBytes(content)));
  } catch {
    throw new Error('This pairing code is incomplete. Copy it again from the other browser.');
  }
  if (result?.type !== type || typeof result.stun !== 'boolean' ||
      typeof result.session !== 'string' || !/^[0-9a-f]{32}$/.test(result.session) ||
      typeof result.sdp !== 'string' || !result.sdp.startsWith('v=0') ||
      !result.sdp.includes('m=application ') || /\nm=(?!application )/.test(result.sdp)) {
    throw new Error(`Choose a valid Panelcraft ${type === 'offer' ? 'invite' : 'answer'} code.`);
  }
  return result;
}

function newSessionId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function gatherIce(connection) {
  if (connection.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      connection.removeEventListener('icegatheringstatechange', changed);
      resolve();
    };
    const changed = () => {
      if (connection.iceGatheringState === 'complete' || connection.signalingState === 'closed') finish();
    };
    const timer = setTimeout(finish, 8_000);
    connection.addEventListener('icegatheringstatechange', changed);
  });
}

function hasFrameHeader(packet) {
  return packet && typeof packet === 'object' && !Array.isArray(packet) && typeof packet.type === 'string';
}

function makeDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'pc-collab';
  dialog.setAttribute('aria-labelledby', 'pc-collab-title');
  dialog.innerHTML = `
    <header class="pc-collab-header">
      <div>
        <h2 id="pc-collab-title">Live collaboration</h2>
        <p>Pair two browsers for live review and take turns editing.</p>
      </div>
      <button type="button" class="pc-collab-close" data-live="dismiss" aria-label="Close collaboration dialog">×</button>
    </header>
    <div class="pc-collab-content">
      <p class="pc-collab-status" role="status" data-view="status" hidden></p>
      <p class="pc-collab-error" role="alert" data-view="error" hidden></p>
      <section data-view="setup">
        <div class="pc-collab-block">
          <h3>Invite a teammate</h3>
          <p>Keep this tab open. Send the invite code directly to the person you want to pair with.</p>
          <label class="pc-collab-check"><input type="checkbox" data-view="stun"> Try pairing across networks via Google’s public STUN server</label>
          <button type="button" class="pc-collab-primary" data-live="invite">Create invite</button>
        </div>
        <form class="pc-collab-block" data-live-form="join">
          <h3>Join a teammate</h3>
          <label for="pc-collab-invite">Invite code</label>
          <textarea id="pc-collab-invite" rows="3" maxlength="67584" spellcheck="false" autocomplete="off" required></textarea>
          <button type="submit" class="pc-collab-button">Create answer</button>
        </form>
        <p class="pc-collab-note">Pair on the same network for the best chance of connecting. Network restrictions can prevent direct pairing.</p>
      </section>
      <section data-view="pairing" aria-label="Pairing details" hidden>
        <div class="pc-collab-block">
          <h3 data-view="code-title">Pairing code</h3>
          <p data-view="code-hint"></p>
          <label for="pc-collab-code" data-view="code-label">Copy this code</label>
          <textarea id="pc-collab-code" rows="3" readonly spellcheck="false"></textarea>
          <button type="button" class="pc-collab-button" data-live="copy">Copy code</button>
        </div>
        <form class="pc-collab-block" data-live-form="answer" hidden>
          <label for="pc-collab-answer">Answer code from your teammate</label>
          <textarea id="pc-collab-answer" rows="3" maxlength="67584" spellcheck="false" autocomplete="off" required></textarea>
          <button type="submit" class="pc-collab-primary">Connect</button>
        </form>
      </section>
      <section data-view="connected" aria-label="Live room" hidden>
        <div class="pc-collab-controls">
          <div><h3 data-view="role">Connected</h3><p data-view="role-description"></p></div>
          <button type="button" class="pc-collab-button" data-live="handoff">Pass editing control</button>
        </div>
        <div class="pc-collab-block pc-collab-comments">
          <h3>Comments</h3>
          <div class="pc-collab-log" data-view="comments" role="log" aria-label="Live review comments" tabindex="0"></div>
          <form data-live-form="comment">
            <label for="pc-collab-comment">Write a comment</label>
            <textarea id="pc-collab-comment" rows="2" maxlength="${MAX_COMMENT_LENGTH}" required></textarea>
            <button type="submit" class="pc-collab-primary">Send comment</button>
          </form>
        </div>
      </section>
    </div>
    <footer class="pc-collab-footer">
      <button type="button" class="pc-collab-button" data-live="download" hidden>Download comments</button>
      <button type="button" class="pc-collab-button pc-collab-end" data-live="disconnect" hidden>Disconnect</button>
      <button type="button" class="pc-collab-button" data-live="dismiss">Done</button>
    </footer>`;
  document.body.append(dialog);
  return dialog;
}

/**
 * One direct, reliable WebRTC connection to one teammate.
 * The editor token changes hands only after the previous editor's snapshot.
 */
export function mountCollaboration({ getProject, receiveProject, toast, setReadOnly }) {
  let room = null;
  let dialog;
  let issue = '';
  let lastComments = [];
  let lastSession = '';

  const part = name => dialog?.querySelector(`[data-view="${name}"]`);
  const form = name => dialog?.querySelector(`[data-live-form="${name}"]`);
  const button = name => dialog?.querySelector(`button[data-live="${name}"]`);
  const field = name => dialog?.querySelector(`#pc-collab-${name}`);
  const active = session => room === session;
  const writable = session => session?.phase === 'connected' && session.editor === session.side;
  const readOnly = session => !!session && (session.editor !== session.side || (session.side === 'guest' && !session.acceptedProject));

  function updateAccess() {
    setReadOnly(readOnly(room));
  }

  function report(text) {
    issue = text;
    render();
    if (!dialog?.open && text) toast(text);
  }

  function render() {
    if (!dialog) return;
    const session = room;
    const connected = session?.phase === 'connected';
    const pairing = ['offering', 'answering', 'connecting'].includes(session?.phase);
    part('setup').hidden = !!session;
    part('pairing').hidden = !pairing;
    part('connected').hidden = !connected;
    const support = typeof RTCPeerConnection !== 'undefined';
    button('invite').disabled = !support;
    form('join').querySelector('button').disabled = !support;
    const error = issue || (!support ? 'This browser does not expose direct peer connections.' : '');
    part('error').textContent = error;
    part('error').hidden = !error;
    const status = ({
      creating: 'Preparing a direct connection…',
      connecting: 'Connecting to your teammate…',
      connected: session?.receivingProject ? 'Receiving storyboard…' : session?.sendingProject ? 'Sending storyboard…'
        : session?.peerRequest ? 'Your teammate has requested editing control.' : '',
    })[session?.phase] || '';
    part('status').textContent = status;
    part('status').hidden = !status;
    button('disconnect').hidden = !session;
    button('disconnect').textContent = connected ? 'Disconnect' : 'Cancel pairing';
    button('download').hidden = !(session ? session.comments.length : lastComments.length);
    if (pairing) {
      const host = session.side === 'host';
      part('code-title').textContent = host ? 'Your invite' : 'Your answer';
      part('code-hint').textContent = host
        ? 'Send this code to your teammate. When they send an answer code back, paste it below.'
        : 'Send this code back to your teammate. The storyboard appears after they connect.';
      part('code-label').textContent = host ? 'Invite code' : 'Answer code';
      field('code').value = session.code;
      form('answer').hidden = !host || session.phase === 'connecting';
    }
    if (connected) {
      const mine = writable(session);
      const waiting = session.side === 'guest' && !session.acceptedProject;
      part('role').textContent = waiting ? 'Waiting for the storyboard' : mine ? 'You’re editing' : 'You’re reviewing';
      part('role-description').textContent = waiting
        ? 'The host’s storyboard will open as a local copy.'
        : mine ? 'Your saved changes sync to your teammate.' : 'Your teammate has editing control. You can still send comments.';
      const requested = session.requestedTurn === session.turn;
      button('handoff').textContent = mine ? 'Pass editing control' : requested ? 'Control requested' : 'Request editing control';
      button('handoff').disabled = waiting || (!mine && requested);
      renderComments(session);
    }
  }

  function renderComments(session) {
    const log = part('comments');
    if (!log) return;
    if (log.dataset.session !== session.id) {
      log.replaceChildren();
      log.dataset.session = session.id;
      delete log.dataset.latest;
    }
    if (!session.comments.length) {
      if (!log.childNodes.length) {
        const empty = document.createElement('p');
        empty.className = 'pc-collab-empty';
        empty.textContent = 'Comments from both browsers will appear here.';
        log.append(empty);
      }
      return;
    }
    if (log.dataset.latest === session.comments.at(-1).id) return;
    const isAtBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    log.replaceChildren(...session.comments.map(comment => {
      const item = document.createElement('article');
      const by = document.createElement('strong');
      const content = document.createElement('p');
      by.textContent = comment.side === session.side ? 'You' : LABELS[comment.side];
      content.textContent = comment.text;
      item.append(by, content);
      return item;
    }));
    log.dataset.latest = session.comments.at(-1).id;
    if (isAtBottom) log.scrollTop = log.scrollHeight;
  }

  function newRoom(side, id, stun) {
    const connection = new RTCPeerConnection({
      iceServers: stun ? [{ urls: STUN_SERVER }] : [],
      iceTransportPolicy: 'all'
    });
    const session = {
      id, side, stun, connection, phase: 'creating', code: '', channel: null, channelStarted: false,
      editor: 'host', turn: 0, gotHello: false, acceptedProject: false, requestedTurn: -1, peerRequest: false,
      wireProjectId: null, localProjectId: null, pending: [], sendRevision: 0, receivedRevision: 0,
      sendingProject: false, receivingProject: null, lastSnapshot: '', syncDeferred: false, receiveQueue: Promise.resolve(),
      queuedBytes: 0, comments: [], sentComment: 0, receivedComment: 0,
      publishTimer: null, pairingTimer: null, offlineTimer: null
    };
    room = session;
    updateAccess();
    connection.addEventListener('connectionstatechange', () => watchConnection(session));
    render();
    return session;
  }

  function watchConnection(session) {
    if (!active(session)) return;
    if (session.connection.connectionState === 'disconnected') {
      clearTimeout(session.offlineTimer);
      session.offlineTimer = setTimeout(() => {
        if (active(session)) endRoom('The direct connection was lost. Your local copy is still saved.');
      }, 12_000);
    } else {
      clearTimeout(session.offlineTimer);
    }
    if (session.connection.connectionState === 'failed') {
      endRoom('The browsers could not connect directly. Try pairing on the same network.');
    }
    if (session.connection.connectionState === 'closed') {
      endRoom('The connection closed. Your local copy is still available.');
    }
  }

  function waitForPair(session) {
    clearTimeout(session.pairingTimer);
    session.pairingTimer = setTimeout(() => {
      if (active(session) && session.phase !== 'connected') {
        endRoom('Pairing timed out. Create a new invite to try again.');
      }
    }, 32_000);
  }

  function openChannel(session, channel) {
    if (!active(session) || session.channel || channel.label !== PROTOCOL || !channel.ordered ||
        channel.maxRetransmits !== null || channel.maxPacketLifeTime !== null) {
      channel.close();
      return;
    }
    session.channel = channel;
    channel.bufferedAmountLowThreshold = SEND_LOW_WATER;
    channel.addEventListener('bufferedamountlow', () => drain(session));
    const announce = () => {
      if (!active(session) || session.channelStarted) return;
      session.channelStarted = true;
      session.phase = 'connecting';
      session.pending.push({ packet: { type: 'hello', protocol: PROTOCOL, session: session.id, side: session.side } });
      waitForPair(session);
      drain(session);
      render();
    };
    channel.addEventListener('open', announce);
    channel.addEventListener('message', event => receiveFrame(session, event.data));
    channel.addEventListener('close', () => {
      if (active(session)) endRoom('Your teammate disconnected. Your local copy is still available.');
    });
    channel.addEventListener('error', () => {
      if (active(session)) endRoom('The live connection encountered a network error.');
    });
    if (channel.readyState === 'open') announce();
  }

  async function createInvite() {
    if (room) return;
    let session;
    try {
      const project = getProject();
      if (!project?.id) throw new Error('Open a storyboard before creating an invite.');
      session = newRoom('host', newSessionId(), part('stun').checked);
      session.localProjectId = project.id;
      session.wireProjectId = project.id;
      openChannel(session, session.connection.createDataChannel(PROTOCOL, { ordered: true }));
      await session.connection.setLocalDescription(await session.connection.createOffer());
      await gatherIce(session.connection);
      if (!active(session)) return;
      session.code = signingCode({ ...session, description: session.connection.localDescription });
      session.phase = 'offering';
      render();
    } catch (error) {
      if (!session || active(session)) endRoom(error.message || 'Could not prepare an invite.');
    }
  }

  async function makeAnswer() {
    if (room) return;
    let session;
    try {
      const invite = readCode(field('invite').value, 'offer');
      session = newRoom('guest', invite.session, invite.stun);
      session.connection.addEventListener('datachannel', event => openChannel(session, event.channel));
      await session.connection.setRemoteDescription({ type: 'offer', sdp: invite.sdp });
      await session.connection.setLocalDescription(await session.connection.createAnswer());
      await gatherIce(session.connection);
      if (!active(session)) return;
      session.code = signingCode({ ...session, description: session.connection.localDescription });
      session.phase = 'answering';
      render();
    } catch (error) {
      if (!session || active(session)) endRoom(error.message || 'Could not prepare the answer.');
    }
  }

  async function completePair() {
    const session = room;
    if (!session || session.side !== 'host' || session.phase !== 'offering') return;
    try {
      const answer = readCode(field('answer').value, 'answer');
      if (answer.session !== session.id || answer.stun !== session.stun) throw new Error('This answer belongs to a different invite.');
      session.phase = 'connecting';
      render();
      await session.connection.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      if (active(session) && session.phase !== 'connected') waitForPair(session);
    } catch (error) {
      if (!active(session)) return;
      session.phase = 'offering';
      report(error.message || 'Could not apply this answer.');
    }
  }

  function endRoom(reason = '', keepDialog = true) {
    const session = room;
    room = null;
    if (session) {
      clearTimeout(session.publishTimer);
      clearTimeout(session.pairingTimer);
      clearTimeout(session.offlineTimer);
      if (session.comments.length) {
        lastComments = session.comments;
        lastSession = session.id;
      }
      session.channel?.close();
      session.connection.close();
      updateAccess();
    }
    if (field('answer')) field('answer').value = '';
    if (field('comment')) field('comment').value = '';
    report(reason);
    if (!keepDialog && dialog?.open) dialog.close();
  }

  function drain(session) {
    if (!active(session) || session.channel?.readyState !== 'open') return;
    try {
      const channel = session.channel;
      while (session.pending.length && channel.bufferedAmount < SEND_HIGH_WATER) {
        const item = session.pending[0];
        if (item.packet) {
          channel.send(JSON.stringify(item.packet));
          session.pending.shift();
        } else if (item.offset < 0) {
          channel.send(JSON.stringify({ type: 'project-begin', turn: item.turn, revision: item.revision, size: item.bytes.length }));
          item.offset = 0;
        } else if (item.offset < item.bytes.length) {
          const next = Math.min(item.offset + CHUNK_SIZE, item.bytes.length);
          channel.send(JSON.stringify({ type: 'project-chunk', revision: item.revision, data: encodeBytes(item.bytes.subarray(item.offset, next)) }));
          item.offset = next;
        } else {
          channel.send(JSON.stringify({ type: 'project-end', revision: item.revision }));
          session.pending.shift();
          session.sendingProject = session.pending.some(entry => !entry.packet);
          render();
        }
      }
      if (session.syncDeferred && writable(session) && session.pending.filter(item => !item.packet).length < 2) {
        session.syncDeferred = false;
        syncEditor(session);
      }
    } catch {
      endRoom('The connection closed while sending changes.');
    }
  }

  function enqueueSnapshot(session, force = false) {
    const project = getProject();
    if (!project?.id || project.id !== session.localProjectId) {
      if (force) throw new Error('Open the shared storyboard before passing editing control.');
      return;
    }
    const data = JSON.stringify(validateProject({ ...project, id: session.wireProjectId }));
    if (!force && session.lastSnapshot === data) return;
    const tail = session.pending.at(-1);
    const replacing = tail && !tail.packet && tail.offset < 0 && tail.turn === session.turn;
    if (!force && !replacing && session.pending.filter(item => !item.packet).length >= 2) {
      session.syncDeferred = true;
      return;
    }
    const bytes = encoder.encode(data);
    if (bytes.length > PROJECT_BYTE_LIMIT) {
      throw new Error('Live pairing supports projects up to 12 MB. Reduce uploaded media or share a saved project file.');
    }
    // Keep the latest unsent snapshot without overtaking a control packet.
    let revision;
    if (replacing) {
      tail.bytes = bytes;
      revision = tail.revision;
    } else {
      revision = ++session.sendRevision;
      session.pending.push({ bytes, offset: -1, turn: session.turn, revision });
    }
    session.lastSnapshot = data;
    session.syncDeferred = false;
    session.sendingProject = true;
    render();
    return revision;
  }

  function publishSoon() {
    const session = room;
    if (!writable(session) || !session.gotHello) return false;
    clearTimeout(session.publishTimer);
    session.publishTimer = setTimeout(() => {
      if (!active(session) || !writable(session)) return;
      syncEditor(session);
    }, 240);
    return true;
  }

  function syncEditor(session) {
    try {
      if (enqueueSnapshot(session)) {
        if (issue) report('');
        drain(session);
      }
    } catch (error) {
      if (issue !== error.message) report(error.message);
    }
  }

  function handoff() {
    const session = room;
    if (session?.phase !== 'connected') return;
    if (!writable(session)) {
      if (session.requestedTurn === session.turn) return;
      session.requestedTurn = session.turn;
      session.pending.push({ packet: { type: 'control-request', turn: session.turn } });
      render();
      drain(session);
      return;
    }
    clearTimeout(session.publishTimer);
    try {
      const revision = enqueueSnapshot(session, true);
      const receiver = otherSide(session.side);
      session.pending.push({ packet: { type: 'handoff', turn: session.turn + 1, editor: receiver, revision } });
      session.turn++;
      session.editor = receiver;
      session.peerRequest = false;
      updateAccess();
      report('');
      drain(session);
    } catch (error) {
      report(error.message);
    }
  }

  function receiveFrame(session, data) {
    if (!active(session)) return;
    if (typeof data !== 'string' || data.length > FRAME_LIMIT || session.queuedBytes + data.length > PROJECT_BYTE_LIMIT * 2) {
      endRoom('The teammate sent an invalid collaboration message.');
      return;
    }
    session.queuedBytes += data.length;
    session.receiveQueue = session.receiveQueue
      .then(async () => {
        if (active(session)) await handleFrame(session, JSON.parse(data));
      })
      .catch(() => {
        if (active(session)) endRoom('A collaboration update could not be applied. Your last local copy is available.');
      })
      .finally(() => { session.queuedBytes -= data.length; });
  }

  async function handleFrame(session, packet) {
    if (!hasFrameHeader(packet)) throw new Error('Invalid message.');
    if (!session.gotHello) {
      if (packet.type !== 'hello' || packet.protocol !== PROTOCOL || packet.session !== session.id || packet.side !== otherSide(session.side)) {
        throw new Error('Invalid room handshake.');
      }
      session.gotHello = true;
      session.phase = 'connected';
      clearTimeout(session.pairingTimer);
      render();
      toast('Your teammate connected.');
      if (session.side === 'host') syncEditor(session);
      return;
    }
    switch (packet.type) {
      case 'project-begin':
        beginProject(session, packet);
        break;
      case 'project-chunk':
        receiveChunk(session, packet);
        break;
      case 'project-end':
        await finishProject(session, packet);
        break;
      case 'handoff':
        if (session.receivingProject || session.editor === session.side ||
            packet.editor !== session.side || packet.turn !== session.turn + 1 ||
            packet.revision !== session.receivedRevision || packet.revision < 1 || !session.acceptedProject) {
          throw new Error('Invalid editing handoff.');
        }
        session.turn = packet.turn;
        session.editor = session.side;
        updateAccess();
        render();
        toast('You have editing control.');
        break;
      case 'control-request':
        // A request can cross a handoff that is already on its way to the peer.
        if (packet.turn !== session.turn || !writable(session) || session.peerRequest) break;
        session.peerRequest = true;
        render();
        toast('Your teammate requested editing control.');
        break;
      case 'comment':
        receiveComment(session, packet);
        break;
      default:
        throw new Error('Unknown collaboration message.');
    }
  }

  function beginProject(session, packet) {
    if (session.editor === session.side || packet.turn !== session.turn ||
        packet.revision !== session.receivedRevision + 1 ||
        session.receivingProject || !Number.isInteger(packet.size) || packet.size < 2 || packet.size > PROJECT_BYTE_LIMIT) {
      throw new Error('Invalid project transfer.');
    }
    session.receivingProject = { revision: packet.revision, bytes: new Uint8Array(packet.size), offset: 0 };
    render();
  }

  function receiveChunk(session, packet) {
    const part = session.receivingProject;
    if (!part || packet.revision !== part.revision || typeof packet.data !== 'string' || packet.data.length > 16_004) {
      throw new Error('Invalid project chunk.');
    }
    const bytes = decodeBytes(packet.data);
    if (bytes.length !== Math.min(CHUNK_SIZE, part.bytes.length - part.offset) || bytes.length === 0) {
      throw new Error('Incorrect project chunk size.');
    }
    part.bytes.set(bytes, part.offset);
    part.offset += bytes.length;
  }

  async function finishProject(session, packet) {
    const transfer = session.receivingProject;
    if (!transfer || packet.revision !== transfer.revision || transfer.offset !== transfer.bytes.length) {
      throw new Error('Incomplete project transfer.');
    }
    const project = validateProject(JSON.parse(decoder.decode(transfer.bytes)));
    if (session.wireProjectId && project.id !== session.wireProjectId) throw new Error('Unexpected project.');
    session.wireProjectId = project.id;
    const first = session.side === 'guest' && !session.acceptedProject;
    const accepted = await receiveProject(project, { first, sessionId: session.id, localProjectId: session.localProjectId });
    if (accepted === false) throw new Error('Application rejected project.');
    if (!active(session)) return;
    if (first) session.localProjectId = getProject()?.id || project.id;
    session.receivingProject = null;
    session.receivedRevision = packet.revision;
    session.acceptedProject = true;
    session.lastSnapshot = '';
    updateAccess();
    render();
  }

  function rememberComment(session, side, number, text, time) {
    session.comments.push({ id: `${side}-${number}`, side, text, time });
    if (session.comments.length > MAX_COMMENTS) session.comments.shift();
    render();
  }

  function receiveComment(session, packet) {
    if (packet.number !== session.receivedComment + 1 || typeof packet.text !== 'string' ||
        !packet.text.trim() || packet.text.length > MAX_COMMENT_LENGTH || !Number.isFinite(packet.time)) {
      throw new Error('Invalid comment.');
    }
    session.receivedComment = packet.number;
    rememberComment(session, otherSide(session.side), packet.number, packet.text, packet.time);
  }

  function sendComment() {
    const session = room;
    if (session?.phase !== 'connected') return;
    const input = field('comment');
    const content = input.value.trim();
    if (!content || content.length > MAX_COMMENT_LENGTH) return;
    if (session.pending.filter(item => item.packet?.type === 'comment').length >= MAX_WAITING_MESSAGES) {
      report('Wait for the queued comments to send.');
      return;
    }
    const number = ++session.sentComment;
    const time = Date.now();
    session.pending.push({ packet: { type: 'comment', number, text: content, time } });
    rememberComment(session, session.side, number, content, time);
    input.value = '';
    drain(session);
  }

  async function copyCode() {
    if (!room?.code) return;
    const code = field('code');
    try {
      await navigator.clipboard.writeText(code.value);
      toast('Pairing code copied.');
    } catch {
      code.focus();
      code.select();
      report('The code is selected. Copy it using your browser or keyboard.');
    }
  }

  function downloadComments() {
    const comments = room?.comments ?? lastComments;
    if (!comments.length) return;
    const data = { format: 'panelcraft-collaboration-comments-1', room: room?.id ?? lastSession, comments };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    saveFile(blob, 'panelcraft-live-comments.json');
  }

  function open() {
    if (!dialog) {
      dialog = makeDialog();
      const clicks = {
        dismiss: () => dialog.close(),
        invite: () => { report(''); void createInvite(); },
        copy: () => void copyCode(),
        handoff,
        disconnect: () => endRoom('Disconnected. This browser can edit its local copy.'),
        download: downloadComments,
      };
      const submits = {
        join: () => { report(''); void makeAnswer(); },
        answer: () => { report(''); void completePair(); },
        comment: sendComment,
      };
      dialog.addEventListener('click', event => {
        const action = event.target.closest('button[data-live]')?.dataset.live;
        clicks[action]?.();
      });
      dialog.addEventListener('submit', event => {
        event.preventDefault();
        submits[event.target.dataset.liveForm]?.();
      });
    }
    render();
    if (!dialog.open) dialog.showModal();
  }

  return { open, publish: publishSoon, close: () => endRoom('', false) };
}
