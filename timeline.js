import { svgToCanvas, saveFile as downloadFile } from './project.js';
import { escapeHtml, fileSlug, icon, shotSvg } from './renderer.js';
import { motionChoices, layerMotionChoices, prepareMotionShot, renderMotionShot } from './motion.js';
import { voiceChoices, dialogueAudioSupported, prepareDialogue } from './dialogue.js';
import { applyScriptBlocks } from './screenplay.js';
import { voicePresets, voicePreset, normalizeVoiceEffects, processVoice } from './voice-effects.js';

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
const inspectorModes = [['motion','Animate'],['dialogue','Dialogue'],['timing','Timing']];
const noDialogue = { tracks: [], cues: [] };
const effectFields = [
  ['pitch','Pitch (semitones)',-12,12], ['bass','Bass (dB)',-15,15],
  ['brightness','Brightness (dB)',-15,15], ['gain','Output gain (dB)',-18,12]
];
const decodedAudioBuffers = new Map();
const processedVoiceBuffers = new WeakMap();

function isMoving(shot) {
  return Boolean(shot.keyframes?.length || (shot.motion?.type && shot.motion.type !== 'none') || shot.layers?.some(layer =>
    !layer.hidden && (layer.keyframes?.length || (layer.motion?.type && layer.motion.type !== 'none'))));
}

function hasDialogue(shot) {
  return shot.dialogueEnabled !== false && Boolean(shot.dialogue?.trim());
}

function speaking(project, clips) {
  return project?.video?.speakDialogue === true && clips.some(clip => hasDialogue(clip.shot));
}

function speechFrame(cues, time, id) {
  const cue = cues.find(item => item.shotId === id && time >= item.start && time < item.end);
  const shape = cue?.segments?.find(segment => time >= segment.start && time < segment.end)?.shape;
  return { speaker: cue?.speaker || '', mouth: shape || 'closed' };
}

function updateScriptDialogue(shot, text) {
  if (Array.isArray(shot.blocks) && shot.blocks.length) {
    const speech = new Set(['cue','dialogue','parenthetical','lyrics']);
    const first = shot.blocks.findIndex(block => speech.has(block.type));
    const blocks = shot.blocks.filter(block => !speech.has(block.type));
    const replacement = text.split(/\n+/).filter(line => line.trim()).flatMap(line => {
      const cue = /^([^:]{1,40}):\s*(.+)$/.exec(line.trim());
      return cue ? [{ type:'cue', text:cue[1] }, { type:'dialogue', text:cue[2] }]
        : [{ type:'dialogue', text:line.trim() }];
    });
    blocks.splice(first < 0 ? blocks.length : first, 0, ...replacement);
    applyScriptBlocks(shot, blocks);
  }
  shot.dialogue = text;
}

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
        id: shot.id, scene: scene.title, sceneId: scene.id, tag: `${sceneIndex + 1}.${String(index + 1).padStart(2, '0')}`,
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
      frame = { image: null, art: null, error: null };
      cache.set(clip.id, frame);
      const composite = isMoving(clip.shot) || hasDialogue(clip.shot);
      frame.promise = Promise.resolve().then(async () => {
        if (composite) frame.art = await prepareMotionShot(clip.shot, project, { maxSide:max });
        else frame.image = await svgToCanvas(shotSvg(clip.shot, project), project.width, project.height, scale);
      }).catch(error => { frame.error = error; })
        .then(ready);
      return frame;
    }
  };
}

function framePainter(ctx, project) {
  const buffers = [document.createElement('canvas'), document.createElement('canvas')]
    .map(canvas => canvas.getContext('2d', { alpha:false }));
  return (frame, clip, time, cues, slot = 0) => {
    if (!frame || !clip || !frame.art) return frame?.image;
    const dest = buffers[slot];
    if (!dest) return undefined;
    if (dest.canvas.width !== ctx.canvas.width || dest.canvas.height !== ctx.canvas.height) {
      dest.canvas.width = ctx.canvas.width;
      dest.canvas.height = ctx.canvas.height;
    }
    const currentTime = number(time - clip.start, 0, clip.duration, 0);
    const painted = renderMotionShot(dest, clip.shot, project, frame.art, currentTime, speechFrame(cues, time, clip.id));
    return painted ? dest.canvas : frame.image;
  };
}

function activeTracks(project) {
  return audioTracks.flatMap(([id]) => {
    const track = project?.video?.[id];
    return track?.src && !track.muted && number(track.volume,0,1,1)>0 ? [{...track,id}] : [];
  });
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

function decodeAudio(context,src) {
  let byRate=decodedAudioBuffers.get(src);
  if (!byRate) {
    if (decodedAudioBuffers.size>=4) decodedAudioBuffers.delete(decodedAudioBuffers.keys().next().value);
    byRate=new Map();
    decodedAudioBuffers.set(src,byRate);
  }
  const rate=context.sampleRate;
  if (!byRate.has(rate)) {
    if (byRate.size>=2) byRate.delete(byRate.keys().next().value);
    const job=Promise.resolve().then(()=>context.decodeAudioData(audioSourceBytes(src)));
    byRate.set(rate,job);
    job.catch(()=>{if (byRate.get(rate)===job) byRate.delete(rate);});
  }
  return byRate.get(rate);
}

function processedVoice(buffer, input, context) {
  const effects = normalizeVoiceEffects(input);
  if (effectFields.every(([id]) => effects[id]===0)) return Promise.resolve(buffer);
  const key = JSON.stringify([context.sampleRate,...effectFields.map(([id])=>effects[id])]);
  let variants = processedVoiceBuffers.get(buffer);
  if (!variants) {
    variants = new Map();
    processedVoiceBuffers.set(buffer,variants);
  }
  if (!variants.has(key)) {
    if (variants.size>=4) variants.delete(variants.keys().next().value);
    const job = Promise.resolve().then(()=>processVoice(buffer,effects,context));
    variants.set(key,job);
    job.catch(()=>{ if (variants.get(key)===job) variants.delete(key); });
  }
  return variants.get(key);
}

async function uploadedEntries(project, clips, context, decode) {
  const from = clips[0]?.start ?? 0;
  const until = clips.at(-1)?.end ?? 0;
  const entries = await Promise.all(activeTracks(project).map(async track => {
    const start = number(track.start,0,3600,0);
    if (start>=until) return null;
    try {
      let buffer = await decode(context,track.src);
      if (start+buffer.duration<=from) return null;
      if (track.id==='voice') buffer = await processedVoice(buffer,track.effects,context);
      return { track,buffer };
    } catch {
      throw new Error(`Could not prepare the audio track “${track.name}”. Try opening a compatible audio file.`);
    }
  }));
  return entries.filter(Boolean);
}

function narrationEntries(dialogue) {
  return dialogue.tracks.filter(track=>!track.muted&&track.buffer).map(({buffer,...track})=>({buffer,track}));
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

function mp4Format(withAudio) {
  if (typeof MediaRecorder==='undefined' || typeof HTMLCanvasElement==='undefined' || typeof HTMLCanvasElement.prototype.captureStream!=='function') return undefined;
  const videoCodecs=['avc1.420028','avc1.4d4028','avc1.640028','avc1.42001f','avc1'];
  return videoCodecs.map(codec=>`video/mp4;codecs=${codec}${withAudio?',mp4a.40.2':''}`)
    .find(format=>MediaRecorder.isTypeSupported(format));
}

export function sceneMp4Supported(project, sceneId) {
  const clips=videoClips(project).filter(clip=>clip.sceneId===sceneId);
  const hasAudio=speaking(project,clips)||activeTracks(project).some(track=>number(track.start,0,3600,0)<(clips.at(-1)?.end??0));
  return Boolean(clips.length&&mp4Format(false)&&(!hasAudio||audioContextClass));
}

async function checkMp4(blob, withAudio) {
  const ascii = new TextDecoder();
  const opening = await blob.slice(0,12).arrayBuffer();
  if (opening.byteLength<12 || ascii.decode(opening.slice(4,8))!=='ftyp') {
    throw new Error('The browser did not produce an MP4 file. No video was saved.');
  }
  let at=0;
  while (at+8<=blob.size) {
    const head=await blob.slice(at,at+16).arrayBuffer();
    const bytes=new DataView(head);
    const type=ascii.decode(head.slice(4,8));
    let size=bytes.getUint32(0);
    if (size===1 && head.byteLength>=16) size=Number(bytes.getBigUint64(8));
    else if (!size) size=blob.size-at;
    if (size<8 || !Number.isSafeInteger(size) || at+size>blob.size) break;
    if (type==='moov') {
      const headers=ascii.decode(await blob.slice(at,at+Math.min(size,8*1024*1024)).arrayBuffer());
      if (headers.includes('avcC') && (!withAudio || headers.includes('mp4a'))) return;
      break;
    }
    at+=size;
  }
  throw new Error('The browser did not encode the expected H.264 and audio tracks. No MP4 was saved.');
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

async function renderVideo(project, clips, tracks, cues, context, signal, progress, requestedFormat) {
  const mimeType = requestedFormat || supportedFormat(tracks.length > 0);
  if (!mimeType) throw new Error('This browser does not support exporting this animatic.');
  const frameCache = frameStore(project, 1920);
  const screen = document.createElement('canvas');
  [screen.width, screen.height] = outputSize(project, 1920);
  const ctx = screen.getContext('2d', { alpha:false });
  if (!ctx) throw new Error('This browser cannot draw the video frames.');
  const paint = framePainter(ctx, project);
  const firstFrame = frameCache.warm(clips[0]);
  const nextFrame = frameCache.warm(clips[1]);
  await Promise.all([firstFrame.promise, nextFrame?.promise]);
  signal.throwIfAborted();
  const from = clips[0].start;
  const opening = paint(firstFrame, clips[0], from, cues);
  if (!opening || nextFrame?.error) throw firstFrame.error || nextFrame?.error || new Error('The opening shots could not be drawn.');
  drawFrame(ctx, opening, null, 'cut', 0);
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
    const duration = clips.at(-1).end-from;
    recorder.start(1000);
    const anchor = clock() + (tracks.length ? 0.025 : 0);
    if (destination) stopMix = startMix(context, destination, tracks, from, anchor);
    let lastProgress = -1;
    let held = opening;
    function tick() {
      if (recorder.state !== 'recording') return;
      try {
        const elapsed = Math.max(0, clock() - anchor);
        const time = from+elapsed;
        const { clip, next, progress: mix, index } = framesAt(clips, time);
        const frame = frameCache.warm(clip);
        const upcoming = frameCache.warm(next);
        frameCache.warm(clips[index + 2]);
        if (frame.error) throw frame.error;
        if (upcoming?.error) throw upcoming.error;
        held = paint(frame, clip, time, cues) || held;
        const nextImage = mix ? paint(upcoming, next, next.start, [], 1) : null;
        drawFrame(ctx, held, nextImage, clip.type, mix);
        const percent = Math.min(100, Math.floor(elapsed / duration * 100));
        if (percent !== lastProgress) {
          progress(percent);
          lastProgress = percent;
        }
        if (elapsed >= duration) stop();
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

export async function exportSceneMp4(project, sceneId, { signal = new AbortController().signal,onProgress = () => {} } = {}) {
  signal.throwIfAborted();
  const board=structuredClone(project);
  const clips=videoClips(board).filter(clip=>clip.sceneId===sceneId);
  if (!clips.length) throw new Error('Choose a scene with at least one shot.');
  const end=clips.at(-1).end;
  if (end-clips[0].start>boardLimit) throw new Error('MP4 export supports scenes up to 10 minutes.');
  const voice=speaking(board,clips);
  const mayHaveAudio=voice || activeTracks(board).some(track=>number(track.start,0,3600,0)<end);
  if (!mp4Format(false)) throw new Error('This browser does not provide H.264 MP4 encoding for this scene. The Timeline can export WebM.');
  if (mayHaveAudio && !audioContextClass) throw new Error('This browser cannot mix audio for MP4 export.');
  if (voice && !dialogueAudioSupported()) throw new Error('This browser cannot generate the dialogue for MP4 export.');
  const context=mayHaveAudio ? new audioContextClass() : null;
  try {
    if (context?.state==='suspended') await context.resume();
    const [uploads, dialogue]=await Promise.all([
      uploadedEntries(board,clips,context,decodeAudio),
      voice ? prepareDialogue(board,clips,context,{signal}) : noDialogue
    ]);
    if (voice&&!dialogue.tracks.length) throw new Error(dialogue.warnings?.[0]||'Voices could not read the dialogue in this scene.');
    signal.throwIfAborted();
    const tracks=[...uploads,...narrationEntries(dialogue)];
    const format=mp4Format(tracks.length>0);
    if (!format) throw new Error('This browser does not support the H.264 or AAC format needed for this scene.');
    const result=await renderVideo(board,clips,tracks,dialogue.cues,tracks.length ? context : null,signal,onProgress,format);
    await checkMp4(result.blob,tracks.length>0);
    signal.throwIfAborted();
    return result.blob;
  } finally { await context?.close().catch(()=>{}); }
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

export function mountVideoEditor(container, {
  getProject, commit, toast = () => {}, saveFile = downloadFile,
  initialPanel = 'motion', initialShotId = '', onCustomAnimation, onSceneExport
}) {
  const controller = new AbortController();
  const root = document.createElement('section');
  root.className = 'video-editor';
  root.setAttribute('aria-label', 'Animatic editor');
  root.innerHTML = `
    <header class="page-header video-top">
      <div><h1>Timeline</h1><p class="small-meta" data-v-project></p></div>
      <div class="video-export">
        <span data-v-export-status role="status"></span>
        <button type="button" class="soft-button video-play-voices" data-v-action="play-voices">${icon('play', 16)} Play with voices</button>
        ${onSceneExport ? `<button type="button" class="quiet" data-v-action="scene-export">${icon('film',14)} Export scene</button>` : ''}
        <button type="button" class="primary" data-v-action="export">${icon('export', 16)} Export video</button>
      </div>
    </header>
    <section class="video-timeline" aria-label="Video timeline">
      <header><h2>Shots</h2><label>Zoom <select data-v-zoom aria-label="Timeline zoom">${options([['0','Fit more'], ['1','Normal'], ['2','Closer']], '1')}</select></label></header>
      <div class="video-timeline-scroll" data-v-scroll>
        <div class="video-lane" data-v-lane>
          <div class="video-ruler" data-v-ruler role="presentation"></div>
          <div class="video-clips" data-v-clips></div>
          <div class="video-playhead" data-v-playhead aria-hidden="true"></div>
        </div>
      </div>
    </section>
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
    <section class="video-audio" aria-label="Audio tracks" data-v-audio></section>
    <input type="file" accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg,.flac" data-v-file="music" hidden>
    <input type="file" accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg,.flac" data-v-file="voice" hidden>
    <p class="video-sr" data-v-message role="status" aria-live="polite"></p>`;
  container.replaceChildren(root);
  const get = selector => element(root, selector);
  const screen = get('[data-v-screen]');
  const ctx = screen.getContext('2d', { alpha: false });
  const seek = get('[data-v-seek]');
  let current;
  let clips = [];
  let audioContext;
  let previewCache;
  let previewPainter;
  let voiceCache;
  let preparingVoices = false;
  let inspectorMode = inspectorModes.some(([id])=>id===initialPanel) ? initialPanel : 'motion';
  let motionLayerId = '';
  let canvasRevision = 0;
  let drawn = '';
  let selectedId = '';
  let playedClipId = '';
  let position = 0;
  let zoom = 1;
  let playTicket = 0;
  let refreshNumber = 0;
  let playback;
  let voicePreview;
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

  function focusedLayer(clip) {
    const layers = clip.shot.layers.filter(layer => !layer.hidden && !layer.locked);
    return layers.find(layer => layer.id === motionLayerId) || layers.find(layer => layer.type === 'character') || layers[0];
  }

  function syncControls() {
    const playButton = get('[data-v-action="play"]');
    const running = Boolean(playback);
    playButton.disabled = Boolean(!clips.length || mic || micRequest || exporting || preparingVoices);
    const label = running ? 'Pause' : 'Play';
    if (playButton.dataset.label !== label) {
      playButton.dataset.label = label;
      playButton.innerHTML = `${icon(running ? 'pause' : 'play', 16)} ${label}`;
      playButton.setAttribute('aria-label', `${label} preview`);
    }
    for (const name of ['previous','next']) get(`[data-v-action="${name}"]`).disabled = playButton.disabled;
    seek.disabled = playButton.disabled;
    const voiceButton = get('[data-v-action="play-voices"]');
    voiceButton.disabled = playButton.disabled || !dialogueAudioSupported() || !clips.some(clip => hasDialogue(clip.shot));
    const voiceLabel = playback?.spoken ? 'Pause voices' : 'Play with voices';
    if (voiceButton.dataset.label !== voiceLabel) {
      voiceButton.dataset.label = voiceLabel;
      voiceButton.innerHTML = `${icon(playback?.spoken ? 'pause' : 'play', 16)} ${voiceLabel}`;
    }
    const localSeek = get('[data-v-local]');
    if (localSeek) localSeek.disabled = playButton.disabled;
    const sceneButton = get('[data-v-action="scene-export"]');
    if (sceneButton) sceneButton.disabled = playButton.disabled;
    const exportButton = get('[data-v-action="export"]');
    const exportLabel = exporting ? 'Cancel export' : 'Export video';
    exportButton.disabled = Boolean(!clips.length || mic || micRequest || preparingVoices || !supportedFormat(activeTracks(current ?? {}).length > 0 || speaking(current, clips)));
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
    const shot = clip.shot;
    const layer = focusedLayer(clip);
    const motion = shot.motion?.type || 'none';
    const layerMotion = layer?.motion?.type || 'none';
    const modes = inspectorModes.map(([id,label]) => `<button type="button" class="video-panel-mode${inspectorMode===id?' selected':''}" data-v-action="inspector" data-v-id="${id}" aria-pressed="${inspectorMode===id}">${label}</button>`).join('');
    const motionFields = `
      <div class="video-fields">
        <label>Camera movement<select data-v-edit="camera-motion">${options(motionChoices, motion)}</select></label>
        ${motion==='none' ? '' : `<label>Camera intensity (%)<input type="number" min="0" max="100" step="5" value="${Math.round(number(shot.motion?.strength,0,1,.55)*100)}" data-v-edit="camera-strength"></label>`}
        ${layer ? `<label>Layer to animate<select data-v-edit="motion-layer">${options(shot.layers.filter(item=>!item.hidden&&!item.locked).map(item=>[item.id,item.name]), layer.id)}</select></label>
        <label>Layer movement<select data-v-edit="layer-motion">${options(layerMotionChoices, layerMotion)}</select></label>
        ${layerMotion==='none' ? '' : `<label>Layer intensity (%)<input type="number" min="0" max="100" step="5" value="${Math.round(number(layer.motion?.strength,0,1,.5)*100)}" data-v-edit="layer-strength"></label>`}` : ''}
      </div>
      <div class="video-panel-actions">
        <button type="button" class="soft-button" data-v-action="quick-motion">${icon('play',14)} Apply and preview motion</button>
        ${onCustomAnimation ? `<button type="button" class="soft-button" data-v-action="custom-motion">${icon('edit',14)} Custom animation</button>` : ''}
      </div>`;
    const dialogueFields = `
      <label class="video-checkbox"><input type="checkbox" data-v-edit="speak-dialogue"${current.video?.speakDialogue ? ' checked' : ''}> Speak dialogue in this video</label>
      <div class="video-fields">
        <label class="video-field-wide">Dialogue <textarea data-v-edit="dialogue" rows="3" maxlength="6000" placeholder="Mara: What happens next?">${escapeHtml(shot.dialogue || '')}</textarea></label>
        <label>Voice <select data-v-edit="voice">${options(voiceChoices, shot.voice || '')}</select></label>
        <label class="video-checkbox"><input type="checkbox" data-v-edit="dialogueEnabled"${shot.dialogueEnabled!==false ? ' checked' : ''}> Speak this shot</label>
      </div>
      <div class="video-panel-actions">
        <button type="button" class="soft-button" data-v-action="prepare-voices"${dialogueAudioSupported() ? '' : ' disabled'}>Generate voices</button>
        <button type="button" class="quiet" data-v-action="listen-shot"${dialogueAudioSupported()&&hasDialogue(shot) ? '' : ' disabled'}>${icon('play',14)} Listen to shot</button>
      </div>`;
    const timingFields = `
      <div class="video-fields"><label>Duration (seconds)<input type="number" step=".1" min=".25" max="120" data-v-edit="duration" value="${clip.duration}"></label>
        <label>Shot size <select data-v-edit="camera">${namedOptions(sizes, clip.shot.camera)}</select></label>
        <label>Camera angle <select data-v-edit="angle">${namedOptions(angles, clip.shot.angle)}</select></label>
        <label>Transition to next shot <select data-v-edit="transition"${next ? '' : ' disabled'}>${options(transitions, next ? clip.type : 'cut')}</select></label>
        ${clip.type !== 'cut' && next ? `<label>Transition length (seconds)<input type="number" step=".1" min=".1" max="${maxDuration(clip, next)}" value="${Math.min(clip.transitionDuration, maxDuration(clip, next))}" data-v-edit="transition-duration"></label>` : ''}
      </div>
      <p class="small-meta video-cut-note">${next ? 'Next shot: ' + escapeHtml(next.shot.title) : 'End of storyboard'}</p>`;
    panel.innerHTML = `
      <div class="video-panel-modes" aria-label="Shot editing tools">${modes}</div>
      <div class="video-clip-heading"><p class="small-meta">${escapeHtml(clip.tag)} · ${escapeHtml(clip.scene)}</p><h2>${escapeHtml(shot.title)}</h2></div>
      <label class="video-shot-scrub"><span>Shot time</span><input type="range" min="0" max="${clip.duration}" step=".025" value="0" data-v-local aria-label="Selected shot time"><output data-v-local-time></output></label>
      ${inspectorMode==='motion' ? motionFields : inspectorMode==='dialogue' ? dialogueFields : timingFields}`;
    syncPosition(false);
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
        <span class="video-clip-flags">
          ${isMoving(clip.shot) ? `<span aria-label="Animated" title="Animated">${icon('play', 10)}</span>` : ''}
          ${hasDialogue(clip.shot) ? `<span aria-label="Dialogue" title="Dialogue">${icon('bubble', 10)}</span>` : ''}
          ${clip.type !== 'cut' && index < clips.length - 1 ? `<span title="${escapeHtml(transitionNames.get(clip.type))}">${icon('chevron', 11)}</span>` : ''}
        </span>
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
      const voiceEffects = id==='voice' && selected ? normalizeVoiceEffects(track.effects) : null;
      const disable = busy ? ' disabled' : '';
      const statusLabel = micRequest ? 'Waiting for microphone…' : mic ? (mic.recorder.state==='inactive' ? 'Saving take…' : 'Stop recording') : selected && id === 'voice' ? 'Record new take' : 'Record voice';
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
        ${voiceEffects ? `<fieldset class="video-voice-effects"><legend>Recorded voice effects</legend>
          <div class="video-voice-preset"><label>Preset <select data-v-voice-effect="preset"${disable}>${options(voicePresets,voiceEffects.preset)}</select></label>
          <button type="button" class="soft-button" data-v-action="preview-voice"${disable}>${icon(voicePreview?'pause':'play',14)} ${voicePreview?'Stop voice preview':'Preview voice'}</button></div>
          <div class="video-voice-params">${effectFields.map(([key,title,min,max])=>`<label><span>${title} <output data-v-effect-value="${key}">${voiceEffects[key]}</output></span><input type="range" min="${min}" max="${max}" step=".5" data-v-voice-effect="${key}" aria-label="${title}" value="${voiceEffects[key]}"${disable}></label>`).join('')}</div>
        </fieldset>` : ''}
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
    if (!base.image && !base.art) return;
    const cues = playback?.cues || (speaking(current, clips) && voiceCache?.result?.cues) || [];
    const speech = speechFrame(cues, position, clip.id);
    const motionFrame = isMoving(clip.shot) ? Math.floor((position-clip.start)*fps) : '';
    const cross = upcoming?.image || upcoming?.art ? progress.toFixed(3) : '';
    const frameKey = `${canvasRevision}:${clip.id}:${motionFrame}:${speech.speaker}:${speech.mouth}:${cross}`;
    if (frameKey === drawn) return;
    const primary = previewPainter(base, clip, position, cues);
    const incoming = progress ? previewPainter(upcoming, next, next.start, [], 1) : null;
    if (!primary) return;
    drawFrame(ctx, primary, incoming, clip.type, progress);
    drawn = frameKey;
  }

  function syncPosition(follow) {
    seek.max = String(total());
    seek.value = String(position);
    const timeLabel = `${formatTime(position, true)} / ${formatTime(total(), true)}`;
    get('[data-v-time]').textContent = timeLabel;
    seek.setAttribute('aria-valuetext', timeLabel);
    const clip = focusedClip();
    const local = get('[data-v-local]');
    if (clip && local) {
      local.value = `${number(position-clip.start,0,clip.duration,0)}`;
      const label = `${formatTime(Number(local.value), true)} / ${formatTime(clip.duration, true)}`;
      get('[data-v-local-time]').textContent = label;
      local.setAttribute('aria-valuetext', label);
    }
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
    stopVoicePreview();
    if (preparingVoices) {
      preparingVoices = false;
      message = '';
    }
    syncControls();
  }

  async function soundContext() {
    if (!audioContextClass) throw new Error('This browser does not support animatic audio.');
    audioContext ??= new audioContextClass();
    if (audioContext.state !== 'running') await audioContext.resume();
    return audioContext;
  }

  function syncVoicePreview() {
    const button=get('[data-v-action="preview-voice"]');
    if (button) button.innerHTML=`${icon(voicePreview?'pause':'play',14)} ${voicePreview?'Stop voice preview':'Preview voice'}`;
  }

  function stopVoicePreview() {
    if (!voicePreview) return;
    const audition=voicePreview;
    voicePreview=undefined;
    audition.release?.();
    syncVoicePreview();
  }

  async function auditionVoice() {
    if (voicePreview) {stopVoicePreview();return;}
    const track=current?.video?.voice;
    if (!track?.src) return;
    pause();
    const audition={};
    voicePreview=audition;
    syncVoicePreview();
    try {
      const context=await soundContext();
      const buffer=await processedVoice(await decodeAudio(context,track.src),track.effects,context);
      if (voicePreview!==audition||destroyed) return;
      const level=context.createGain();
      level.gain.value=number(track.volume,0,1,1);
      const source=context.createBufferSource();
      source.buffer=buffer;
      source.connect(level).connect(context.destination);
      audition.release=()=>{
        try {source.stop();} catch {}
        source.disconnect();
        level.disconnect();
      };
      source.onended=()=>{if (voicePreview===audition) stopVoicePreview();};
      source.start();
    } catch {
      if (voicePreview===audition) {
        stopVoicePreview();
        notify('The recorded voice could not be played.');
      }
    }
  }

  function voicesFor(project, cutList, context) {
    if (!speaking(project, cutList)) return Promise.resolve(noDialogue);
    if (!dialogueAudioSupported()) throw new Error('This browser does not support the local dialogue engine.');
    const key = JSON.stringify([project.id,cutList.map(({shot,duration})=>[shot.id,shot.dialogue,shot.voice,shot.dialogueEnabled,duration])]);
    if (voiceCache?.key === key) return voiceCache.promise;
    const entry = { key, result:null };
    entry.promise = prepareDialogue(project, cutList, context).then(result => {
      if (!result.tracks.length) throw new Error(result.warnings?.[0] || 'Voices could not read the dialogue in this storyboard.');
      entry.result = result;
      return result;
    }).catch(error => {
      if (voiceCache === entry) voiceCache = undefined;
      throw error;
    });
    voiceCache = entry;
    return entry.promise;
  }

  async function mixFor(project, cutList) {
    const tracks = activeTracks(project);
    const withDialogue = speaking(project, cutList);
    if (!tracks.length && !withDialogue) return { context: null, entries: [], cues: [] };
    const context = await soundContext();
    const uploaded = uploadedEntries(project,cutList,context,decodeAudio);
    const [entries, dialogue] = await Promise.all([uploaded, voicesFor(project, cutList, context)]);
    return { context, entries:[...entries,...narrationEntries(dialogue)], cues:dialogue.cues };
  }

  async function play({ silent = false, clipId = '', requireAudio = false } = {}) {
    pause();
    if (!clips.length || destroyed) return;
    const ticket = playTicket;
    const selected = clipId ? clips.find(clip=>clip.id===clipId) : null;
    const end = selected?.end ?? total();
    try {
      if (!silent && speaking(current, clips) && !voiceCache?.result) {
        preparingVoices = true;
        message = 'Preparing voices…';
        syncControls();
      }
      const source = silent ? { context:null, entries:[], cues:[] } : await mixFor(current, clips);
      if (destroyed || ticket !== playTicket) return;
      preparingVoices = false;
      message = '';
      const { context, entries, cues } = source;
      const clock = context ? () => context.currentTime : () => performance.now() / 1000;
      const from = selected ? selected.start : position >= total() ? 0 : position;
      const anchor = clock() + (entries.length ? 0.035 : 0);
      const stopMix = startMix(context, context?.destination, entries, from, anchor);
      playback = { stopMix, cues, spoken:cues.length>0 };
      syncControls();
      function tick() {
        if (!playback || ticket !== playTicket) return;
        const time = Math.max(from, from + clock() - anchor);
        transportPaint(Math.min(time,selected ? end-.001 : end), true);
        if (time >= end) {
          pause();
          if (mic?.recorder.state === 'recording') mic.recorder.stop();
        } else animation = requestAnimationFrame(tick);
      }
      tick();
    } catch (error) {
      if (!destroyed && ticket === playTicket) {
        preparingVoices = false;
        message = '';
        syncControls();
        if (!silent && !requireAudio) {
          notify('Audio could not load. Playing the picture preview.');
          void play({ silent:true,clipId });
        } else notify(error.message || 'The animatic could not play.');
      }
    }
  }

  function enableSpeech() {
    if (!speaking(current, clips)) change(project=>{(project.video ??= {}).speakDialogue=true;});
  }

  async function generateVoices() {
    if (preparingVoices || exporting) return;
    if (!clips.some(clip=>hasDialogue(clip.shot))) { notify('Add dialogue to a shot to generate voices.');return; }
    pause();
    enableSpeech();
    const ticket = playTicket;
    preparingVoices = true;
    message = 'Preparing voices…';
    syncControls();
    try {
      const context = await soundContext();
      const result = await voicesFor(current, clips, context);
      if (!destroyed && ticket===playTicket) {
        transportPaint(position,false);
        const shots = new Set(result.cues.map(cue=>cue.shotId)).size;
        notify(result.warnings?.[0] || `Voices ready for ${shots} ${shots===1 ? 'shot' : 'shots'}`);
      }
    } catch (error) {
      if (!destroyed && ticket===playTicket) notify(error.message || 'Voices could not be generated.');
    } finally {
      if (!destroyed && ticket===playTicket) {
        preparingVoices = false;
        message = '';
        syncControls();
      }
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
      : edit?.vAudioEdit ? `[data-v-audio-edit="${CSS.escape(edit.vAudioEdit)}"][data-v-track="${CSS.escape(edit.vTrack)}"]`
      : edit?.vVoiceEffect ? `[data-v-voice-effect="${CSS.escape(edit.vVoiceEffect)}"]` : '';
    const sameProject = current?.id === project.id;
    if (!sameProject) {
      pause();
      if (mic?.recorder.state === 'recording') {
        mic.discard = true;
        mic.recorder.stop();
      }
      exporting?.abort();
      position = 0;
      selectedId = current ? '' : initialShotId;
      voiceCache = undefined;
    }
    current = project;
    clips = videoClips(project);
    if (!clips.some(clip => clip.id === selectedId)) selectedId = clips[0]?.id ?? '';
    if (position > total()) position = total();
    if (!sameProject && selectedId && focusedClip()) position = focusedClip().start;
    const focusedCues = JSON.stringify([project.id,clips.map(({shot,duration})=>[shot.id,shot.dialogue,shot.voice,shot.dialogueEnabled,duration])]);
    if (voiceCache?.key !== focusedCues) voiceCache = undefined;
    const revision = ++canvasRevision;
    previewCache = frameStore(current, 1080, () => {
      if (!destroyed && revision === canvasRevision) transportPaint(position, false);
    });
    previewPainter = framePainter(ctx,current);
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
    if (key==='motion-layer') {
      motionLayerId = value;
      renderInspector();
      get('[data-v-edit="motion-layer"]')?.focus({preventScroll:true});
      return;
    }
    const next = clips[clips.indexOf(clip) + 1];
    pause();
    const { id } = clip;
    if (key==='speak-dialogue') {
      change(project=>{(project.video ??= {}).speakDialogue=value;});
      return;
    }
    if (key === 'duration') value = number(value, .25, 120, clip.duration);
    if ((key === 'camera' || key === 'angle' || key === 'duration') && value === clip.shot[key]) {
      renderInspector();
      return;
    }
    if (key.startsWith('transition') && !next) return;
    if (key === 'transition' && !transitionNames.has(value)) return;
    if (key==='camera-motion' && !motionChoices.some(([choice])=>choice===value)) return;
    if (key==='layer-motion' && !layerMotionChoices.some(([choice])=>choice===value)) return;
    if (key==='voice' && !voiceChoices.some(([choice])=>choice===value)) return;
    const layerId = focusedLayer(clip)?.id;
    change(project => {
      const shot = videoClips(project).find(entry => entry.id === id)?.shot;
      if (!shot) return;
      if (key === 'transition') shot.transition = { type: value, duration: clip.transitionDuration };
      else if (key === 'transition-duration') {
        shot.transition = { type: clip.type, duration: number(value, .1, maxDuration(clip, next), clip.transitionDuration) };
      } else if (key==='camera-motion' || key==='camera-strength') {
        const strength = number(shot.motion?.strength,0,1,.55);
        shot.motion = {
          type:key==='camera-motion' ? value : shot.motion?.type || 'none',
          strength:key==='camera-strength' ? number(value,0,100,strength*100)/100 : strength
        };
      } else if (key==='layer-motion' || key==='layer-strength') {
        const layer = shot.layers.find(item=>item.id===layerId);
        if (!layer || layer.locked || layer.hidden) return;
        const strength = number(layer.motion?.strength,0,1,.5);
        layer.motion = {
          type:key==='layer-motion' ? value : layer.motion?.type || 'none',
          strength:key==='layer-strength' ? number(value,0,100,strength*100)/100 : strength
        };
      } else if (key==='dialogue') updateScriptDialogue(shot,value.slice(0,6000));
      else shot[key] = value;
    });
  }

  function animateShot() {
    const clip = focusedClip();
    if (!clip) return;
    pause();
    if (!isMoving(clip.shot)) {
      const layerId = focusedLayer(clip)?.id;
      change(project=>{
        const shot = videoClips(project).find(entry=>entry.id===clip.id)?.shot;
        if (!shot) return;
        shot.motion = { type:'push-in',strength:.6 };
        const layer = shot.layers.find(item=>item.id===layerId);
        if (layer && !layer.locked && !layer.hidden) {
          layer.motion = { type:layer.options?.pose==='walking' ? 'walk-right' : 'drift',strength:.3 };
        }
      });
    }
    void play({ clipId:clip.id, silent:true });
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

  function updateVoiceEffect(key,value) {
    if (key!=='preset'&&!effectFields.some(([id])=>id===key)) return;
    pause();
    change(project=>{
      const track=project.video?.voice;
      if (!track) return;
      const existing=normalizeVoiceEffects(track.effects);
      if (key==='preset') {
        track.effects=value==='custom' ? {...existing,preset:'custom'} : voicePreset(value);
      } else {
        const [, , min,max]=effectFields.find(([id])=>id===key);
        track.effects=normalizeVoiceEffects({...existing,preset:'custom',[key]:number(value,min,max,existing[key])});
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
      await decodeAudio(audioContext, src);
      if (destroyed || current?.id !== openedProject) return;
      const existing = current.video?.[id];
      updateAudio(id, 'file', {
        name: file.name || 'Recorded voice-over', src,
        start: at ?? Number(existing?.start || 0),
        volume: existing?.volume ?? (id === 'music' ? 0.4 : 1),
        muted: false,
        ...(id==='voice' ? {effects:normalizeVoiceEffects(existing?.effects)} : {})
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
      if (mic.recorder.state === 'recording') {
        mic.recorder.stop();
        renderAudio();
      }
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
      const take = recordingBlob(recorder);
      recorder.start(500);
      renderAudio();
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
    message = speaking(project,snapshot) ? 'Preparing voices and frames…' : 'Preparing frames…';
    syncControls();
    renderAudio();
    function visibility() {
      if (document.hidden) task.abort(new DOMException('Keep Panelcraft visible while it records the animatic.', 'AbortError'));
    }
    document.addEventListener('visibilitychange', visibility);
    try {
      const source = await mixFor(project,snapshot);
      task.signal.throwIfAborted();
      const result = await renderVideo(project, snapshot, source.entries, source.cues, source.context, task.signal, progress => {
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
    if (action === 'play-voices') {
      if (playback?.spoken) pause();
      else { enableSpeech(); void play({requireAudio:true}); }
    }
    if (action === 'prepare-voices') void generateVoices();
    if (action === 'listen-shot') { enableSpeech(); void play({clipId:focusedClip()?.id,requireAudio:true}); }
    if (action === 'quick-motion') animateShot();
    if (action === 'custom-motion' && focusedClip()) {
      pause();
      const clip=focusedClip();
      onCustomAnimation?.({shotId:clip.id,layerId:focusedLayer(clip)?.id});
    }
    if (action === 'scene-export' && focusedClip()) {
      pause();
      onSceneExport?.(focusedClip().id);
    }
    if (action === 'inspector') {
      inspectorMode=id;
      renderInspector();
      syncControls();
      get(`[data-v-action="inspector"][data-v-id="${id}"]`)?.focus({preventScroll:true});
    }
    if (action === 'previous' || action === 'next') seekRelative(action === 'previous' ? -1 : 1);
    if (action === 'clip' && !mic && !micRequest) selectClip(id);
    if (action === 'upload') {
      void soundContext().catch(() => {});
      get(`[data-v-file="${track}"]`).click();
    }
    if (action === 'remove-audio') updateAudio(track, 'file', null);
    if (action === 'preview-voice') void auditionVoice();
    if (action === 'record') void microphone();
    if (action === 'export') void exportVideo();
  }, { signal });

  root.addEventListener('input', event => {
    const effect=event.target.dataset.vVoiceEffect;
    if (effect && event.target.type==='range') {
      const value=get(`[data-v-effect-value="${effect}"]`);
      if (value) value.textContent=event.target.value;
    }
    if (event.target === seek) {
      pause();
      transportPaint(seek.valueAsNumber, true);
    } else if (event.target.matches('[data-v-local]')) {
      const clip = focusedClip();
      if (!clip) return;
      const time = Math.min(clip.end-.001,clip.start+event.target.valueAsNumber);
      pause();
      transportPaint(time, true);
    }
  }, { signal });

  root.addEventListener('change', event => {
    const field = event.target;
    const { vEdit, vAudioEdit, vTrack, vFile, vVoiceEffect } = field.dataset;
    if (vEdit) updateClip(vEdit, field.type==='checkbox' ? field.checked : field.value);
    if (vAudioEdit) updateAudio(vTrack, vAudioEdit, vAudioEdit === 'muted' ? field.checked : field.value);
    if (vVoiceEffect) updateVoiceEffect(vVoiceEffect,field.value);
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
