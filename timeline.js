import { svgToCanvas, saveFile as downloadFile } from './project.js';
import { escapeHtml, fileSlug, icon, shotSvg } from './renderer.js';

const transitions = [
  ['cut', 'Cut'], ['crossfade', 'Crossfade'], ['fade-black', 'Fade through black'],
  ['wipe-left', 'Wipe left'], ['wipe-right', 'Wipe right'], ['slide-left', 'Slide left'], ['zoom', 'Push in']
];
const transitionNames = new Map(transitions);
const audioTracks = [['music', 'Music'], ['voice', 'Voice-over']];
const audioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
const audioLimit = 8 * 1024 * 1024;
const boardLimit = 600;
const fps = 24;
const zoomLevels = [38, 70, 120];
const sizes = ['Extreme wide shot','Wide shot','Full shot','Medium shot','Medium close-up','Close-up','Extreme close-up','Insert shot'];
const angles = ['Eye level','Low angle','High angle','Overhead','Dutch angle','Over the shoulder','Point of view'];

function number(value, low, high, fallback) {
  const numeric = Number(value);
  return value !== '' && value !== null && Number.isFinite(numeric)
    ? Math.min(high, Math.max(low, numeric)) : fallback;
}

function formatTime(value, fraction = false) {
  const tenths = Math.floor(Math.max(0, value) * 10 + 0.0001);
  const minutes = Math.floor(tenths / 600);
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return `${minutes}:${seconds}${fraction ? '.' + tenths % 10 : ''}`;
}

export function videoClips(project) {
  let time = 0;
  return (project?.scenes ?? []).flatMap((scene, sceneIndex) =>
    (scene.shots ?? []).map((shot, index) => {
      const duration = number(shot.duration, 0.25, 600, 3);
      const type = transitionNames.has(shot.transition?.type) ? shot.transition.type : 'cut';
      const clip = {
        id: shot.id, scene: scene.title, tag: `${sceneIndex + 1}.${String(index + 1).padStart(2, '0')}`,
        shot, start: time, end: time + duration, duration, type,
        transitionDuration: number(shot.transition?.duration, 0.1, 3, 0.5)
      };
      time = clip.end;
      return clip;
    }));
}

function framesAt(clips, time) {
  let low = 0;
  let high = clips.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (time >= clips[middle].end) low = middle + 1;
    else high = middle;
  }
  const clip = clips[low];
  const next = clips[low + 1];
  if (!clip) return {};
  const transition = next && clip.type !== 'cut'
    ? Math.min(clip.transitionDuration, clip.duration / 2, next.duration / 2) : 0;
  const progress = transition ? Math.min(1, Math.max(0, (time - clip.end + transition) / transition)) : 0;
  return { index: low, clip, next, progress };
}

function outputSize(project, max) {
  const scale = Math.min(1, max / Math.max(project.width, project.height));
  return [Math.max(2, Math.floor(project.width * scale / 2) * 2), Math.max(2, Math.floor(project.height * scale / 2) * 2)];
}

function drawFrame(ctx, base, next, type, part) {
  const { width, height } = ctx.canvas;
  const frame = (image, x = 0, y = 0, w = width, h = height) => ctx.drawImage(image, x, y, w, h);
  ctx.globalAlpha = 1;
  frame(base);
  if (!next || !part) return;
  switch (type) {
    case 'crossfade':
      ctx.globalAlpha = part;
      frame(next);
      break;
    case 'fade-black':
      if (part > 0.5) frame(next);
      ctx.fillStyle = '#000000';
      ctx.globalAlpha = 1 - Math.abs(2 * part - 1);
      ctx.fillRect(0, 0, width, height);
      break;
    case 'wipe-left':
    case 'wipe-right': {
      const reveal = Math.ceil(width * part);
      ctx.save();
      ctx.beginPath();
      ctx.rect(type === 'wipe-left' ? width - reveal : 0, 0, reveal, height);
      ctx.clip();
      frame(next);
      ctx.restore();
      break;
    }
    case 'slide-left':
      frame(base, -width * part);
      frame(next, width * (1 - part));
      break;
    case 'zoom': {
      const expand = 1 + 0.12 * part;
      frame(base, (1 - expand) * width / 2, (1 - expand) * height / 2, width * expand, height * expand);
      ctx.globalAlpha = part;
      frame(next);
      break;
    }
  }
  ctx.globalAlpha = 1;
}

function frameStore(project, max, ready = () => {}) {
  const cache = new Map();
  const scale = Math.min(1, max / Math.max(project.width, project.height));
  return {
    warm(clip) {
      if (!clip) return undefined;
      let frame = cache.get(clip.id);
      if (frame) {
        cache.delete(clip.id);
        cache.set(clip.id, frame);
        return frame;
      }
      while (cache.size >= 8) cache.delete(cache.keys().next().value);
      frame = { image: null, error: null };
      cache.set(clip.id, frame);
      frame.promise = Promise.resolve().then(() => svgToCanvas(shotSvg(clip.shot, project), project.width, project.height, scale))
        .then(image => { frame.image = image; }, error => { frame.error = error; })
        .then(ready);
      return frame;
    }
  };
}

function activeTracks(project) {
  return audioTracks.map(([id]) => project.video?.[id])
    .filter(track => track?.src && !track.muted && number(track.volume, 0, 1, 1) > 0);
}

function audioSourceBytes(src) {
  if (typeof src !== 'string' || src.length > Math.ceil(audioLimit / 3) * 4 + 100 ||
      !/^data:audio\/[a-z0-9.+-]+;base64,/i.test(src)) {
    throw new Error('Choose an embedded audio file no larger than 8 MB.');
  }
  const raw = atob(src.slice(src.indexOf(',') + 1));
  if (raw.length > audioLimit) throw new Error('Choose an audio file no larger than 8 MB.');
  return Uint8Array.from(raw, character => character.charCodeAt(0)).buffer;
}

function audioMime(file) {
  const available = {
    mp3:'audio/mpeg', wav:'audio/wav', wave:'audio/wav', m4a:'audio/mp4', mp4:'audio/mp4',
    aac:'audio/aac', webm:'audio/webm', ogg:'audio/ogg', opus:'audio/ogg', flac:'audio/flac'
  };
  const provided = file.type.toLowerCase().split(';')[0];
  if (['audio/x-m4a', 'audio/m4a'].includes(provided)) return 'audio/mp4';
  if (['audio/x-wav', 'audio/wave', 'audio/vnd.wave'].includes(provided)) return 'audio/wav';
  if (provided === 'audio/x-flac') return 'audio/flac';
  return Object.values(available).includes(provided)
    ? provided : available[file.name?.split('.').at(-1).toLowerCase()];
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The audio file could not be read.'));
    reader.readAsDataURL(blob);
  });
}

function startMix(context, destination, tracks, from, anchor) {
  if (!context || !tracks.length) return () => {};
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -6;
  compressor.knee.value = 8;
  compressor.ratio.value = 3;
  compressor.connect(destination);
  const connected = [];
  for (const { track, buffer } of tracks) {
    const start = number(track.start, 0, 3600, 0);
    const skip = Math.max(0, from - start);
    if (skip >= buffer.duration) continue;
    const gain = context.createGain();
    gain.gain.value = number(track.volume, 0, 1, 1);
    gain.connect(compressor);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start(anchor + Math.max(0, start - from), skip);
    connected.push({ source, gain });
  }
  return () => {
    for (const { source, gain } of connected) {
      try { source.stop(); } catch {}
      source.disconnect();
      gain.disconnect();
    }
    compressor.disconnect();
  };
}

function supportedFormat(withAudio) {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return undefined;
  const options = withAudio
    ? ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4']
    : ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];
  return options.find(format => MediaRecorder.isTypeSupported(format));
}

function audioRecordingFormat() {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4','audio/webm']
    .find(format => MediaRecorder.isTypeSupported(format));
}

function recordingBlob(recorder, signal) {
  const pieces = [];
  return new Promise((resolve, reject) => {
    recorder.addEventListener('dataavailable', event => {
      if (event.data.size) pieces.push(event.data);
    });
    recorder.addEventListener('error', event => reject(event.error || new Error('The recorder stopped unexpectedly.')), { once: true });
    recorder.addEventListener('stop', () => {
      if (signal?.aborted) reject(signal.reason);
      else if (!pieces.length) reject(new Error('The browser did not create a recording.'));
      else resolve(new Blob(pieces, { type: recorder.mimeType.split(';')[0] }));
    }, { once: true });
  });
}

async function renderVideo(project, clips, tracks, context, signal, progress) {
  const mimeType = supportedFormat(tracks.length > 0);
  if (!mimeType) throw new Error('This browser does not support exporting this animatic.');
  const frameCache = frameStore(project, 1920);
  const screen = document.createElement('canvas');
  [screen.width, screen.height] = outputSize(project, 1920);
  const ctx = screen.getContext('2d', { alpha:false });
  if (!ctx) throw new Error('This browser cannot draw the video frames.');
  const firstFrame = frameCache.warm(clips[0]);
  const nextFrame = frameCache.warm(clips[1]);
  await Promise.all([firstFrame.promise, nextFrame?.promise]);
  signal.throwIfAborted();
  if (!firstFrame.image || nextFrame?.error) throw firstFrame.error || nextFrame?.error || new Error('The opening shots could not be drawn.');
  drawFrame(ctx, firstFrame.image, null, 'cut', 0);
  const captured = screen.captureStream(fps);
  const destination = tracks.length ? context.createMediaStreamDestination() : null;
  const audioStream = destination?.stream;
  const combined = new MediaStream([...captured.getVideoTracks(), ...(audioStream?.getAudioTracks() || [])]);
  let timer;
  let stopMix = () => {};
  let renderError;
  let abort;
  try {
    const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 });
    const output = recordingBlob(recorder, signal);
    const stop = () => { if (recorder.state === 'recording') recorder.stop(); };
    abort = stop;
    signal.addEventListener('abort', abort, { once: true });
    const clock = context ? () => context.currentTime : () => performance.now() / 1000;
    const end = clips.at(-1).end;
    recorder.start(1000);
    const anchor = clock() + (tracks.length ? 0.025 : 0);
    if (destination) stopMix = startMix(context, destination, tracks, 0, anchor);
    let lastProgress = -1;
    let held = firstFrame.image;
    function tick() {
      if (recorder.state !== 'recording') return;
      try {
        const time = Math.max(0, clock() - anchor);
        const { clip, next, progress: mix, index } = framesAt(clips, time);
        const frame = frameCache.warm(clip);
        const upcoming = frameCache.warm(next);
        frameCache.warm(clips[index + 2]);
        if (frame.error) throw frame.error;
        if (upcoming?.error) throw upcoming.error;
        if (frame.image) held = frame.image;
        drawFrame(ctx, held, upcoming?.image, clip.type, mix);
        const percent = Math.min(100, Math.floor(time / end * 100));
        if (percent !== lastProgress) {
          progress(percent);
          lastProgress = percent;
        }
        if (time >= end) stop();
        else timer = setTimeout(tick, 1000 / fps);
      } catch (error) {
        renderError = error;
        stop();
      }
    }
    tick();
    const blob = await output;
    if (renderError) throw renderError;
    return { blob, extension: (recorder.mimeType || mimeType).includes('mp4') ? 'mp4' : 'webm' };
  } finally {
    clearTimeout(timer);
    if (abort) signal.removeEventListener('abort', abort);
    stopMix();
    for (const track of combined.getTracks()) track.stop();
  }
}

function options(items, selected) {
  return items.map(([value, label]) =>
    `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('');
}

function namedOptions(items, selected) {
  return options([...new Set([selected, ...items])].filter(Boolean).map(value => [value, value]), selected);
}

function element(root, selector) {
  return root.querySelector(selector);
}

function maxDuration(clip, next) {
  return Math.max(0.1, Math.min(3, clip.duration / 2, next.duration / 2));
}

function timelineInterval(scale, duration) {
  return [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200].find(value =>
    value * scale >= 53 && duration / value <= 380) || 2400;
}

export function mountVideoEditor(container, { getProject, commit, toast = () => {}, saveFile = downloadFile }) {
  const controller = new AbortController();
  const root = document.createElement('section');
  root.className = 'video-editor';
  root.setAttribute('aria-label', 'Animatic editor');
  root.innerHTML = `
    <header class="page-header video-top">
      <div><h1>Video editor</h1><p class="small-meta" data-v-project></p></div>
      <div class="video-export"><span data-v-export-status role="status"></span><button type="button" class="primary" data-v-action="export">${icon('export', 16)} Export video</button></div>
    </header>
    <div class="video-main">
      <div class="video-monitor">
        <div class="video-preview"><canvas data-v-screen aria-label="Animatic preview"></canvas></div>
        <div class="video-transport">
          <button type="button" data-v-action="previous" class="icon-button" title="Previous shot" aria-label="Previous shot">${icon('left', 17)}</button>
          <button type="button" data-v-action="play" class="primary video-play" aria-label="Play preview">${icon('play', 16)} Play</button>
          <button type="button" data-v-action="next" class="icon-button" title="Next shot" aria-label="Next shot">${icon('chevron', 17)}</button>
          <input type="range" data-v-seek min="0" max="0" step=".025" value="0" aria-label="Playback position">
          <output data-v-time>0:00.0 / 0:00.0</output>
        </div>
      </div>
      <section class="video-panel" aria-label="Selected shot properties" data-v-clip-panel></section>
    </div>
    <section class="video-timeline" aria-label="Video timeline">
      <header><h2>Timeline</h2><label>Zoom <select data-v-zoom aria-label="Timeline zoom">${options([['0','Fit more'], ['1','Normal'], ['2','Closer']], '1')}</select></label></header>
      <div class="video-timeline-scroll" data-v-scroll>
        <div class="video-lane" data-v-lane>
          <div class="video-ruler" data-v-ruler role="presentation"></div>
          <div class="video-clips" data-v-clips></div>
          <div class="video-playhead" data-v-playhead aria-hidden="true"></div>
        </div>
      </div>
    </section>
    <section class="video-audio" aria-label="Audio tracks" data-v-audio></section>
    <input type="file" accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg,.flac" data-v-file="music" hidden>
    <input type="file" accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg,.flac" data-v-file="voice" hidden>
    <p class="video-sr" data-v-message role="status" aria-live="polite"></p>`;
  container.replaceChildren(root);
  const get = selector => element(root, selector);
  const screen = get('[data-v-screen]');
  const ctx = screen.getContext('2d', { alpha: false });
  const seek = get('[data-v-seek]');
  const audioBuffers = new Map();
  let current;
  let clips = [];
  let audioContext;
  let previewCache;
  let canvasRevision = 0;
  let drawn = '';
  let selectedId = '';
  let playedClipId = '';
  let position = 0;
  let zoom = 1;
  let playTicket = 0;
  let refreshNumber = 0;
  let playback;
  let animation;
  let mic;
  let micRequest = false;
  let exporting;
  let destroyed = false;
  let message = '';
  const loadingAudio = new Set();

  function notify(text) {
    get('[data-v-message]').textContent = text;
    toast(text);
  }

  function total() {
    return clips.at(-1)?.end ?? 0;
  }

  function focusedClip() {
    return clips.find(clip => clip.id === selectedId) || clips[0];
  }

  function syncControls() {
    const playButton = get('[data-v-action="play"]');
    const running = Boolean(playback);
    playButton.disabled = Boolean(!clips.length || mic || micRequest || exporting);
    const label = running ? 'Pause' : 'Play';
    if (playButton.dataset.label !== label) {
      playButton.dataset.label = label;
      playButton.innerHTML = `${icon(running ? 'pause' : 'play', 16)} ${label}`;
      playButton.setAttribute('aria-label', `${label} preview`);
    }
    for (const name of ['previous','next']) get(`[data-v-action="${name}"]`).disabled = playButton.disabled;
    seek.disabled = playButton.disabled;
    const exportButton = get('[data-v-action="export"]');
    const exportLabel = exporting ? 'Cancel export' : 'Export video';
    exportButton.disabled = Boolean(!clips.length || mic || micRequest || !supportedFormat(activeTracks(current ?? {}).length > 0));
    if (exportButton.dataset.label !== exportLabel) {
      exportButton.dataset.label = exportLabel;
      exportButton.innerHTML = `${icon(exporting ? 'close' : 'export', 16)} ${exportLabel}`;
    }
    get('[data-v-export-status]').textContent = message;
  }

  function renderInspector() {
    const panel = get('[data-v-clip-panel]');
    const clip = focusedClip();
    if (!clip) {
      panel.innerHTML = '<h2>Shot settings</h2><p>Add a shot to edit its timing.</p>';
      return;
    }
    const next = clips[clips.indexOf(clip) + 1];
    panel.innerHTML = `
      <div class="video-clip-heading"><p class="small-meta">${escapeHtml(clip.tag)} · ${escapeHtml(clip.scene)}</p><h2>${escapeHtml(clip.shot.title)}</h2></div>
      <div class="video-fields">
        <label>Duration (seconds)<input type="number" step=".1" min=".25" max="120" data-v-edit="duration" value="${clip.duration}"></label>
        <label>Shot size <select data-v-edit="camera">${namedOptions(sizes, clip.shot.camera)}</select></label>
        <label>Camera angle <select data-v-edit="angle">${namedOptions(angles, clip.shot.angle)}</select></label>
        <label>Transition to next shot <select data-v-edit="transition"${next ? '' : ' disabled'}>${options(transitions, next ? clip.type : 'cut')}</select></label>
        ${clip.type !== 'cut' && next ? `<label>Transition length (seconds)<input type="number" step=".1" min=".1" max="${maxDuration(clip, next)}" value="${Math.min(clip.transitionDuration, maxDuration(clip, next))}" data-v-edit="transition-duration"></label>` : ''}
      </div>
      <p class="small-meta video-cut-note">${next ? 'Next shot: ' + escapeHtml(next.shot.title) : 'End of storyboard'}</p>`;
  }

  function renderTimeline() {
    const scale = zoomLevels[zoom];
    const lane = get('[data-v-lane]');
    lane.style.width = `${Math.ceil(total() * scale)}px`;
    const interval = timelineInterval(scale, total());
    const ticks = [];
    for (let second = 0; second < total(); second += interval) {
      ticks.push(`<span style="left:${Math.round(second * scale)}px">${formatTime(second)}</span>`);
    }
    get('[data-v-ruler]').innerHTML = ticks.join('');
    get('[data-v-clips]').innerHTML = clips.map((clip, index) => {
      const preview = index < 20 ? `<span class="video-clip-art" aria-hidden="true">${shotSvg(clip.shot, current)}</span>` : '';
      return `<button type="button" class="video-clip${clip.id === selectedId ? ' picked' : ''}" style="width:${clip.duration * scale}px" data-v-action="clip" data-v-id="${escapeHtml(clip.id)}" title="${escapeHtml(`${clip.shot.title} · ${clip.duration}s`)}" aria-pressed="${clip.id === selectedId}">
        ${preview}<span class="video-clip-title"><strong>${escapeHtml(clip.tag)} ${escapeHtml(clip.shot.title)}</strong><span>${clip.duration}s</span></span>
        ${clip.type !== 'cut' && index < clips.length - 1 ? `<span class="video-clip-transition" title="${escapeHtml(transitionNames.get(clip.type))}">${icon('chevron', 12)}</span>` : ''}
      </button>`;
    }).join('');
    playedClipId = '';
    syncPosition(false);
  }

  function renderAudio() {
    const recordingSupported = Boolean(audioRecordingFormat() && navigator.mediaDevices?.getUserMedia);
    get('[data-v-audio]').innerHTML = audioTracks.map(([id, label]) => {
      const track = current?.video?.[id];
      const busy = loadingAudio.has(id) || Boolean(mic || micRequest || exporting);
      const selected = track && typeof track.src === 'string';
      const selectedName = selected ? `<p class="video-audio-name" title="${escapeHtml(track.name)}">${escapeHtml(track.name)}</p>` : '';
      const statusLabel = micRequest ? 'Waiting for microphone…' : mic ? 'Stop recording' : selected && id === 'voice' ? 'Record new take' : 'Record voice';
      return `<div class="video-audio-track">
        <div class="video-audio-line">
          <h2>${escapeHtml(label)}</h2>
          <div class="video-audio-actions">
            <button type="button" class="soft-button" data-v-action="upload" data-v-track="${id}"${busy ? ' disabled' : ''}>${icon('upload', 14)} ${loadingAudio.has(id) ? 'Opening…' : selected ? 'Replace file' : 'Upload audio'}</button>
            ${id === 'voice' && recordingSupported ? `<button type="button" class="quiet video-record${mic ? ' recording' : ''}" data-v-action="record"${(busy && !mic) || (mic && mic.recorder.state === 'inactive') ? ' disabled' : ''}><i aria-hidden="true"></i>${statusLabel}</button>` : ''}
            ${selected ? `<button type="button" class="icon-button" data-v-action="remove-audio" data-v-track="${id}" aria-label="Remove ${escapeHtml(label.toLowerCase())}" title="Remove audio"${busy ? ' disabled' : ''}>${icon('trash', 15)}</button>` : ''}
          </div>
        </div>
        ${selectedName}
        ${selected ? `<div class="video-audio-fields">
          <label>Volume % <input type="number" min="0" max="100" step="1" data-v-audio-edit="volume" data-v-track="${id}" value="${Math.round(number(track.volume, 0, 1, 1) * 100)}"${busy ? ' disabled' : ''}></label>
          <label>Starts at (s) <input type="number" min="0" max="3600" step=".1" data-v-audio-edit="start" data-v-track="${id}" value="${number(track.start, 0, 3600, 0)}"${busy ? ' disabled' : ''}></label>
          <label class="video-muted"><input type="checkbox" data-v-audio-edit="muted" data-v-track="${id}"${track.muted ? ' checked' : ''}${busy ? ' disabled' : ''}> Mute</label>
        </div>` : ''}
        ${id === 'voice' && mic ? '<p class="video-mic-status" role="status">Recording with silent picture preview</p>' : ''}
      </div>`;
    }).join('');
  }

  function transportPaint(time, follow) {
    position = number(time, 0, total(), 0);
    syncPosition(follow);
    const { clip, next, progress, index } = framesAt(clips, position);
    if (!clip || !ctx) return;
    const cache = previewCache;
    const base = cache.warm(clip);
    const upcoming = cache.warm(next);
    cache.warm(clips[index + 2]);
    if (base.error) {
      if (drawn !== 'error') {
        drawn = 'error';
        ctx.fillStyle = '#161225';
        ctx.fillRect(0, 0, screen.width, screen.height);
        notify('One of the shots could not be rendered.');
      }
      return;
    }
    if (!base.image) return;
    const frameKey = `${canvasRevision}:${clip.id}:${upcoming?.image ? progress.toFixed(3) : ''}`;
    if (frameKey === drawn) return;
    drawFrame(ctx, base.image, upcoming?.image, clip.type, progress);
    drawn = frameKey;
  }

  function syncPosition(follow) {
    seek.max = String(total());
    seek.value = String(position);
    const timeLabel = `${formatTime(position, true)} / ${formatTime(total(), true)}`;
    get('[data-v-time]').textContent = timeLabel;
    seek.setAttribute('aria-valuetext', timeLabel);
    const scale = zoomLevels[zoom];
    const pixel = position * scale;
    get('[data-v-playhead]').style.left = `${pixel}px`;
    const id = framesAt(clips, position).clip?.id;
    if (id !== playedClipId) {
      const list = get('[data-v-clips]');
      list.querySelector('.playing')?.classList.remove('playing');
      for (const tile of list.children) {
        if (tile.dataset.vId === id) {
          tile.classList.add('playing');
          break;
        }
      }
      playedClipId = id;
    }
    if (follow) {
      const scroller = get('[data-v-scroll]');
      if (pixel > scroller.scrollLeft + scroller.clientWidth - 18 || pixel < scroller.scrollLeft) {
        scroller.scrollLeft = Math.max(0, pixel - Math.round(scroller.clientWidth * 0.2));
      }
    }
  }

  function pause() {
    playTicket++;
    cancelAnimationFrame(animation);
    playback?.stopMix();
    playback = undefined;
    syncControls();
  }

  async function soundContext() {
    if (!audioContextClass) throw new Error('This browser does not support animatic audio.');
    audioContext ??= new audioContextClass();
    if (audioContext.state !== 'running') await audioContext.resume();
    return audioContext;
  }

  function decode(context, src) {
    let job = audioBuffers.get(src);
    if (!job) {
      if (audioBuffers.size >= 4) audioBuffers.delete(audioBuffers.keys().next().value);
      job = Promise.resolve().then(() => context.decodeAudioData(audioSourceBytes(src)));
      audioBuffers.set(src, job);
      job.catch(() => audioBuffers.delete(src));
    }
    return job;
  }

  async function mixFor(project) {
    const tracks = activeTracks(project);
    if (!tracks.length) return { context: null, entries: [] };
    const context = await soundContext();
    const entries = await Promise.all(tracks.map(async track => {
      try {
        return { track, buffer: await decode(context, track.src) };
      } catch {
        throw new Error(`Could not open the audio track “${track.name}”. Replace it with a file this browser can play.`);
      }
    }));
    return { context, entries };
  }

  async function play({ silent = false } = {}) {
    pause();
    if (!clips.length || destroyed) return;
    const ticket = playTicket;
    try {
      const source = silent ? { context: null, entries: [] } : await mixFor(current);
      if (destroyed || ticket !== playTicket) return;
      const { context, entries } = source;
      const clock = context ? () => context.currentTime : () => performance.now() / 1000;
      const from = position >= total() ? 0 : position;
      const anchor = clock() + (entries.length ? 0.035 : 0);
      const stopMix = startMix(context, context?.destination, entries, from, anchor);
      playback = { stopMix };
      syncControls();
      function tick() {
        if (!playback || ticket !== playTicket) return;
        const time = Math.max(from, from + clock() - anchor);
        transportPaint(time, true);
        if (time >= total()) {
          pause();
          if (mic?.recorder.state === 'recording') mic.recorder.stop();
        } else animation = requestAnimationFrame(tick);
      }
      tick();
    } catch (error) {
      notify(error.message || 'The animatic could not play.');
    }
  }

  function refresh() {
    if (destroyed) return;
    refreshNumber++;
    const project = getProject();
    if (!project) return;
    const active = document.activeElement;
    const edit = root.contains(active) ? active.dataset : null;
    const restoreFocus = edit?.vEdit ? `[data-v-edit="${CSS.escape(edit.vEdit)}"]`
      : edit?.vAudioEdit ? `[data-v-audio-edit="${CSS.escape(edit.vAudioEdit)}"][data-v-track="${CSS.escape(edit.vTrack)}"]` : '';
    const sameProject = current?.id === project.id;
    if (!sameProject) {
      pause();
      if (mic?.recorder.state === 'recording') {
        mic.discard = true;
        mic.recorder.stop();
      }
      exporting?.abort();
      position = 0;
      selectedId = '';
    }
    current = project;
    clips = videoClips(project);
    if (!clips.some(clip => clip.id === selectedId)) selectedId = clips[0]?.id ?? '';
    if (position > total()) position = total();
    const revision = ++canvasRevision;
    previewCache = frameStore(current, 1080, () => {
      if (!destroyed && revision === canvasRevision) transportPaint(position, false);
    });
    const [width, height] = outputSize(project, 1080);
    if (screen.width !== width || screen.height !== height) {
      screen.width = width;
      screen.height = height;
    }
    get('[data-v-project]').textContent = `${clips.length} ${clips.length === 1 ? 'shot' : 'shots'} · ${formatTime(total(), true)}`;
    renderInspector();
    renderTimeline();
    renderAudio();
    transportPaint(position, false);
    syncControls();
    if (restoreFocus) get(restoreFocus)?.focus({ preventScroll:true });
  }

  function change(apply) {
    if (!current || destroyed) return;
    const revision = refreshNumber;
    const projectId = current.id;
    commit(() => {
      const latest = getProject();
      if (latest?.id === projectId) apply(latest);
    }, { preserveAssets: true });
    if (revision === refreshNumber) refresh();
  }

  function updateClip(key, value) {
    const clip = focusedClip();
    if (!clip) return;
    const next = clips[clips.indexOf(clip) + 1];
    pause();
    const { id } = clip;
    if (key === 'duration') value = number(value, .25, 120, clip.duration);
    if ((key === 'camera' || key === 'angle' || key === 'duration') && value === clip.shot[key]) {
      renderInspector();
      return;
    }
    if (key.startsWith('transition') && !next) return;
    if (key === 'transition' && !transitionNames.has(value)) return;
    change(project => {
      const shot = videoClips(project).find(entry => entry.id === id)?.shot;
      if (!shot) return;
      if (key === 'transition') shot.transition = { type: value, duration: clip.transitionDuration };
      else if (key === 'transition-duration') {
        shot.transition = { type: clip.type, duration: number(value, .1, maxDuration(clip, next), clip.transitionDuration) };
      } else shot[key] = value;
    });
  }

  function updateAudio(id, key, value) {
    if (!audioTracks.some(([type]) => id === type)) return;
    pause();
    change(project => {
      project.video ??= {};
      if (key === 'file') project.video[id] = value;
      else if (project.video[id]) {
        const track = project.video[id];
        track[key] = key === 'volume' ? number(value, 0, 100, track.volume * 100) / 100
          : key === 'start' ? number(value, 0, 3600, track.start) : value;
      }
    });
  }

  async function attachAudio(id, file, at) {
    if (!file || !current || destroyed) return;
    const openedProject = current.id;
    const mime = audioMime(file);
    if (!mime || !file.size || file.size > audioLimit) {
      notify('Choose an MP3, WAV, AAC, M4A, WebM, Ogg, or FLAC audio file up to 8 MB.');
      return;
    }
    loadingAudio.add(id);
    renderAudio();
    try {
      if (!audioContextClass) throw new Error('This browser does not support animatic audio.');
      audioContext ??= new audioContextClass();
      const src = await dataUrl(new Blob([file], { type: mime }));
      await decode(audioContext, src);
      if (destroyed || current?.id !== openedProject) return;
      const existing = current.video?.[id];
      updateAudio(id, 'file', {
        name: file.name || 'Recorded voice-over', src,
        start: at ?? Number(existing?.start || 0),
        volume: existing?.volume ?? (id === 'music' ? 0.4 : 1),
        muted: false
      });
      notify(id === 'music' ? 'Music added' : 'Voice-over added');
    } catch {
      notify('This browser could not decode the audio. Try MP3, M4A, or WAV.');
    } finally {
      loadingAudio.delete(id);
      if (!destroyed) renderAudio();
    }
  }

  async function microphone() {
    if (mic) {
      if (mic.recorder.state === 'recording') mic.recorder.stop();
      return;
    }
    if (micRequest || destroyed || !clips.length || exporting) return;
    pause();
    const projectId = current.id;
    micRequest = true;
    renderAudio();
    syncControls();
    let stream;
    let session;
    let timeLimit;
    try {
      const mimeType = audioRecordingFormat();
      void soundContext().catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation:true, noiseSuppression:true } });
      if (destroyed || current?.id !== projectId) return;
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 96_000 });
      const takeStart = position >= total() ? 0 : Math.round(position * 100) / 100;
      session = { recorder, discard: false, stream };
      mic = session;
      micRequest = false;
      renderAudio();
      const take = recordingBlob(recorder);
      recorder.start(500);
      timeLimit = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, boardLimit * 1000);
      void play({ silent: true });
      const blob = await take;
      if (!session.discard && !destroyed && current?.id === projectId) {
        pause();
        const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
        await attachAudio('voice', new File([blob], `Recorded voice-over.${extension}`, { type:blob.type }), takeStart);
      }
    } catch (error) {
      if (!destroyed && current?.id === projectId) notify(error.name === 'NotAllowedError'
        ? 'Allow microphone access in your browser to record a voice-over.'
        : error.name === 'NotFoundError' ? 'No microphone was available.' : 'The voice-over could not be recorded.');
    } finally {
      clearTimeout(timeLimit);
      stream?.getTracks().forEach(track => track.stop());
      if (mic === session) mic = undefined;
      micRequest = false;
      if (!destroyed) {
        renderAudio();
        syncControls();
      }
    }
  }

  async function exportVideo() {
    if (exporting) {
      exporting.abort();
      return;
    }
    if (!clips.length) return;
    if (total() > boardLimit) {
      notify('Video export supports storyboards up to 10 minutes.');
      return;
    }
    pause();
    const project = structuredClone(current);
    const snapshot = videoClips(project);
    const task = new AbortController();
    exporting = task;
    message = 'Preparing frames…';
    syncControls();
    renderAudio();
    function visibility() {
      if (document.hidden) task.abort(new DOMException('Keep Panelcraft visible while it records the animatic.', 'AbortError'));
    }
    document.addEventListener('visibilitychange', visibility);
    try {
      const source = await mixFor(project);
      task.signal.throwIfAborted();
      const result = await renderVideo(project, snapshot, source.entries, source.context, task.signal, progress => {
        message = `Recording ${progress}%`;
        syncControls();
      });
      if (!destroyed) {
        saveFile(result.blob, `${fileSlug(project.title)}-animatic.${result.extension}`);
        notify('Video download ready');
      }
    } catch (error) {
      if (!destroyed) notify(error.name === 'AbortError' && error === task.signal.reason && error.message === 'This operation was aborted'
        ? 'Video export canceled' : (error.message || 'The animatic could not be exported.'));
    } finally {
      document.removeEventListener('visibilitychange', visibility);
      exporting = undefined;
      message = '';
      if (!destroyed) {
        syncControls();
        renderAudio();
      }
    }
  }

  function selectClip(id) {
    const clip = clips.find(item => item.id === id);
    if (!clip) return;
    pause();
    selectedId = clip.id;
    for (const tile of get('[data-v-clips]').children) {
      const selected = tile.dataset.vId === id;
      tile.classList.toggle('picked', selected);
      tile.setAttribute('aria-pressed', String(selected));
    }
    renderInspector();
    transportPaint(clip.start, true);
  }

  function seekRelative(direction) {
    const { clip, index } = framesAt(clips, position);
    if (!clip) return;
    const step = direction < 0 && position - clip.start > .2 ? 0 : direction;
    const target = clips[Math.max(0, index + step)];
    if (target) selectClip(target.id);
    else { pause(); transportPaint(total(), true); }
  }

  const signal = controller.signal;
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-v-action]');
    if (!button) {
      const ruler = event.target.closest('[data-v-ruler]');
      if (ruler && !seek.disabled) {
        pause();
        transportPaint((event.clientX - ruler.getBoundingClientRect().left) / zoomLevels[zoom], true);
      }
      return;
    }
    const { vAction: action, vId: id, vTrack: track } = button.dataset;
    if (action === 'play') playback ? pause() : void play();
    if (action === 'previous' || action === 'next') seekRelative(action === 'previous' ? -1 : 1);
    if (action === 'clip' && !mic && !micRequest) selectClip(id);
    if (action === 'upload') {
      void soundContext().catch(() => {});
      get(`[data-v-file="${track}"]`).click();
    }
    if (action === 'remove-audio') updateAudio(track, 'file', null);
    if (action === 'record') void microphone();
    if (action === 'export') void exportVideo();
  }, { signal });

  root.addEventListener('input', event => {
    if (event.target === seek) {
      pause();
      transportPaint(seek.valueAsNumber, true);
    }
  }, { signal });

  root.addEventListener('change', event => {
    const field = event.target;
    const { vEdit, vAudioEdit, vTrack, vFile } = field.dataset;
    if (vEdit) updateClip(vEdit, field.value);
    if (vAudioEdit) updateAudio(vTrack, vAudioEdit, vAudioEdit === 'muted' ? field.checked : field.value);
    if (vFile) {
      const file = field.files[0];
      field.value = '';
      void attachAudio(vFile, file);
    }
    if (field.matches('[data-v-zoom]')) {
      zoom = number(field.value, 0, zoomLevels.length - 1, 1);
      renderTimeline();
      syncPosition(true);
    }
  }, { signal });

  refresh();
  return {
    refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      controller.abort();
      pause();
      exporting?.abort();
      if (mic) {
        mic.discard = true;
        if (mic.recorder.state === 'recording') mic.recorder.stop();
        mic.stream.getTracks().forEach(track => track.stop());
      }
      audioContext?.close().catch(() => {});
      root.remove();
    }
  };
}
