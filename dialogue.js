const ENGINE_PATH = './vendor/flite/flite.wasm';
const OUTPUT_FILE = 'speech.wav';
const MAX_LINE_LENGTH = 380;
const MIN_COMPRESSION_SCALE = .56;
const PCM_CACHE_LIMIT = 18 * 1024 * 1024;

export const voiceChoices = [
  ['', 'Auto (match speaker)'],
  ['warm', 'Warm'],
  ['bright', 'Bright'],
  ['deep', 'Deep'],
];

const voiceModels = { warm: 'awb', bright: 'slt', deep: 'rms' };
const silencePhones = new Set(['pau', 'sil', 'sp', '#']);
const closedPhones = new Set(['b', 'm', 'p']);
const roundedPhones = new Set(['ao', 'ow', 'oy', 'uw', 'uh', 'w', 'er']);
const widePhones = new Set(['aa', 'ae', 'ah', 'aw', 'ay', 'eh', 'ey', 'ih', 'iy']);

let runtimePromise;
let worker;
let workerSequence = 0;
let workerUnavailable = false;
let cacheSize = 0;
const pending = new Map();
const pcmCache = new Map();

export function dialogueAudioSupported() {
  return typeof globalThis.WebAssembly?.instantiate === 'function' && (
    typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined' ||
    typeof OfflineAudioContext !== 'undefined');
}

function voiceFor(name, chosen) {
  if (Object.hasOwn(voiceModels, chosen)) return voiceModels[chosen];
  const key = name.toLowerCase().trim();
  if (!key || key === 'narrator') return voiceModels.deep;
  if (key === 'mara') return voiceModels.bright;
  if (key === 'jules') return voiceModels.warm;
  let index = 0;
  for (const letter of key) index = (index * 31 + letter.codePointAt(0)) % 3;
  return Object.values(voiceModels)[index];
}

function englishText(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[\u2012-\u2015]/g, ', ').replace(/…/g, '...')
    .replace(/&/g, ' and ').replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function spokenLines(value, fallbackSpeaker) {
  const turns = [];
  let speaker = fallbackSpeaker;
  for (const raw of value.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^\([^)]*\)$/.test(line)) continue;
    const marker = /^([\p{L}\p{N}][\p{L}\p{N} ._'’&-]{0,39})(?:\s+\([^)]{1,12}\))?:\s*(.*)$/u.exec(line);
    if (marker) speaker = marker[1].trim();
    const text = englishText((marker ? marker[2] : line).replace(/^\([^)]*\)\s*/, ''));
    if (!/[\p{L}\d]/u.test(text)) continue;
    if (!marker && turns.at(-1)?.speaker === speaker) turns.at(-1).text += ' ' + text;
    else turns.push({ speaker, text });
  }
  return turns.flatMap(turn => {
    const pieces = [];
    let text = turn.text;
    while (text.length > MAX_LINE_LENGTH) {
      const preview = text.slice(0, MAX_LINE_LENGTH);
      const sentence = Math.max(preview.lastIndexOf('. '), preview.lastIndexOf('? '), preview.lastIndexOf('! '));
      const word = preview.lastIndexOf(' ');
      const edge = sentence > MAX_LINE_LENGTH * .5 ? sentence + 1 : word > 0 ? word : MAX_LINE_LENGTH;
      pieces.push({ speaker: turn.speaker, text: text.slice(0, edge).trim() });
      text = text.slice(edge).trimStart();
    }
    if (text) pieces.push({ speaker: turn.speaker, text });
    return pieces;
  });
}

async function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const [api, response] = await Promise.all([
        import('./vendor/flite/wasi/index.js'),
        fetch(new URL(ENGINE_PATH, import.meta.url)),
      ]);
      if (!response.ok) throw new Error('Could not load the offline English speech engine.');
      const mimeType = response.headers.get('content-type')?.split(';')[0];
      const module = mimeType === 'application/wasm' && WebAssembly.compileStreaming
        ? await WebAssembly.compileStreaming(response)
        : await WebAssembly.compile(await response.arrayBuffer());
      return { api, module };
    })().catch(error => {
      runtimePromise = undefined;
      throw error;
    });
  }
  return runtimePromise;
}

function readPcm(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const ascii = index => String.fromCharCode(...data.subarray(index, index + 4));
  if (view.byteLength < 44 || ascii(0) !== 'RIFF' || ascii(8) !== 'WAVE') {
    throw new Error('The speech engine did not return playable audio.');
  }
  let sampleRate = 0;
  let offset = 12;
  while (offset + 8 <= data.length) {
    const tag = ascii(offset);
    const length = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (body + length > data.length) break;
    if (tag === 'fmt ' && length >= 16) {
      if (view.getUint16(body, true) !== 1 || view.getUint16(body + 2, true) !== 1 ||
          view.getUint16(body + 14, true) !== 16) break;
      sampleRate = view.getUint32(body + 4, true);
    }
    if (tag === 'data' && sampleRate >= 8000 && length >= 2) {
      const samples = new Int16Array(Math.floor(length / 2));
      for (let index = 0; index < samples.length; index++) {
        samples[index] = view.getInt16(body + index * 2, true);
      }
      return { samples, sampleRate };
    }
    offset = body + length + (length % 2);
  }
  throw new Error('The speech engine returned an unsupported audio format.');
}

function phonemeTiming(lines, duration) {
  const segments = [];
  let start = 0;
  for (const line of lines) {
    for (const item of line.matchAll(/([a-z#][a-z0-9#_-]*):([0-9]+(?:\.[0-9]+)?)/gi)) {
      const end = Math.min(duration, Number(item[2]));
      if (end <= start) continue;
      const phone = item[1];
      const quiet = silencePhones.has(phone);
      const shape = quiet || closedPhones.has(phone) ? 'closed'
        : roundedPhones.has(phone) ? 'round' : widePhones.has(phone) ? 'wide' : 'small';
      segments.push({ start, end, shape, quiet });
      start = end;
    }
  }
  return segments;
}

async function runFlite(voice, text) {
  const { api, module } = await loadRuntime();
  const { WASI, File, OpenFile, ConsoleStdout, PreopenDirectory } = api;
  const output = new File(new Uint8Array(0));
  const timing = [];
  const fds = [
    new OpenFile(new File(new Uint8Array(0))),
    ConsoleStdout.lineBuffered(line => timing.push(line)),
    new ConsoleStdout(() => {}),
    new PreopenDirectory('.', [[OUTPUT_FILE, output]]),
  ];
  const wasi = new WASI(['flite', '-voice', voice, '-psdur', '-t', text, OUTPUT_FILE], [], fds, { debug: false });
  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport });
  if (wasi.start(instance) !== 0) throw new Error('The speech engine could not pronounce a dialogue line.');
  const wave = readPcm(output.data);
  return { ...wave, phonemes: phonemeTiming(timing, wave.samples.length / wave.sampleRate) };
}

function stopWorker(error) {
  worker?.terminate();
  worker = undefined;
  workerUnavailable = true;
  for (const request of pending.values()) request.reject(error);
  pending.clear();
}

function onWorkerMessage({ data }) {
  const request = pending.get(data?.id);
  if (!request) return;
  pending.delete(data.id);
  if (data.error) request.reject(new Error(data.error));
  else request.resolve(data.result);
}

function requestWave(voice, text) {
  if (workerUnavailable || typeof Worker === 'undefined') return runFlite(voice, text);
  if (!worker) {
    try {
      worker = new Worker(new URL(import.meta.url), { type: 'module', name: 'Panelcraft dialogue' });
      worker.addEventListener('message', onWorkerMessage);
      worker.addEventListener('error', () => stopWorker(new Error('The local speech worker could not start.')));
    } catch {
      workerUnavailable = true;
      return runFlite(voice, text);
    }
  }
  const id = ++workerSequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, voice, text });
  }).catch(error => {
    if (workerUnavailable) return runFlite(voice, text);
    throw error;
  });
}

function cachedWave(voice, text) {
  const key = voice + '\n' + text;
  const cached = pcmCache.get(key);
  if (cached) {
    pcmCache.delete(key);
    pcmCache.set(key, cached);
    return cached.promise;
  }
  const entry = { size: 0, promise: null };
  entry.promise = requestWave(voice, text).then(result => {
    entry.size = result.samples.byteLength;
    cacheSize += entry.size;
    while (cacheSize > PCM_CACHE_LIMIT && pcmCache.size > 1) {
      const oldest = [...pcmCache].find(([, value]) => value.size > 0);
      if (!oldest) break;
      pcmCache.delete(oldest[0]);
      cacheSize -= oldest[1].size;
    }
    return result;
  }).catch(error => {
    pcmCache.delete(key);
    throw error;
  });
  pcmCache.set(key, entry);
  return entry.promise;
}

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  globalThis.addEventListener('message', async ({ data }) => {
    try {
      const result = await runFlite(data.voice, data.text);
      globalThis.postMessage({ id: data.id, result }, [result.samples.buffer]);
    } catch (error) {
      globalThis.postMessage({ id: data.id, error: error.message || 'Offline dialogue failed.' });
    }
  });
}

function trimPauses(wave) {
  const spoken = wave.phonemes.filter(phoneme => !phoneme.quiet);
  const first = spoken[0]?.start ?? 0;
  const last = spoken.at(-1)?.end ?? wave.samples.length / wave.sampleRate;
  const from = Math.floor(Math.max(0, first - .028) * wave.sampleRate);
  const to = Math.min(wave.samples.length, Math.ceil((last + .070) * wave.sampleRate));
  return { ...wave, sourceOffset: from / wave.sampleRate, trimmed: wave.samples.subarray(from, to) };
}

function bestOverlap(input, output, expected, writeAt, overlap, search, window) {
  const lo = Math.max(0, expected - search);
  const hi = Math.min(input.length - window, expected + search);
  let best = hi < lo ? Math.max(0, input.length - window) : lo;
  let bestScore = -Infinity;
  // Align the new grain to the preceding sound. The local search keeps pitch stable.
  for (let source = lo; source <= hi; source += 2) {
    let dot = 0;
    let energy = 1e-8;
    for (let index = 0; index < overlap; index += 4) {
      const sample = input[source + index] / 32768;
      dot += output[writeAt + index] * sample;
      energy += sample * sample;
    }
    const score = dot / Math.sqrt(energy) - Math.abs(source - expected) * .000012;
    if (score > bestScore) {
      bestScore = score;
      best = source;
    }
  }
  return best;
}

function stretchSamples(input, rate, scale) {
  const total = Math.max(1, Math.floor(input.length * scale));
  const result = new Float32Array(total);
  if (scale > .997 || input.length < 720) {
    for (let index = 0; index < total; index++) result[index] = input[Math.floor(index / scale)] / 32768;
    return result;
  }
  const window = Math.round(rate * .024);
  const overlap = Math.round(window * .46);
  const hop = window - overlap;
  const search = Math.round(rate * .005);
  for (let index = 0; index < Math.min(total, window); index++) result[index] = input[index] / 32768;
  for (let writeAt = hop; writeAt < total; writeAt += hop) {
    const expected = Math.round(writeAt / scale);
    const best = bestOverlap(input, result, expected, writeAt, overlap, search, window);
    for (let index = 0; index < window && writeAt + index < total; index++) {
      const sample = (input[best + index] ?? 0) / 32768;
      const blend = Math.min(1, index / overlap);
      result[writeAt + index] = result[writeAt + index] * (1 - blend) + sample * blend;
    }
  }
  return result;
}

function shapeSequence(wave, clipStart, clipLength, scale) {
  const segments = [];
  for (const phoneme of wave.phonemes) {
    const a = Math.max(0, (phoneme.start - wave.sourceOffset) * scale);
    const b = Math.min(clipLength, (phoneme.end - wave.sourceOffset) * scale);
    if (b <= a) continue;
    const previous = segments.at(-1);
    if (previous?.shape === phoneme.shape && Math.abs(previous.end - (clipStart + a)) < .002) {
      previous.end = clipStart + b;
    } else {
      segments.push({ start: clipStart + a, end: clipStart + b, shape: phoneme.shape });
    }
  }
  return segments;
}

function applyFades(samples, rate) {
  const length = Math.min(Math.floor(rate * .013), Math.floor(samples.length / 2));
  for (let index = 0; index < length; index++) {
    const gain = index / length;
    samples[index] *= gain;
    samples[samples.length - index - 1] *= gain;
  }
}

/**
 * Turn shot text into normal Web Audio buffers and matching timed mouth shapes.
 * The same returned tracks can be mixed into real-time preview or video export.
 */
export async function prepareDialogue(project, clips, audioContext, { signal } = {}) {
  const tracks = [];
  const cues = [];
  const warnings = [];
  if (project?.video?.speakDialogue !== true) return { tracks, cues, warnings };
  if (typeof audioContext?.createBuffer !== 'function') throw new Error('Web Audio is not available.');

  for (const clip of clips) {
    signal?.throwIfAborted();
    const shot = clip.shot;
    if (!shot || shot.dialogueEnabled === false || typeof shot.dialogue !== 'string' || !shot.dialogue.trim()) continue;
    if (!Number.isFinite(clip.start) || !Number.isFinite(clip.duration) || clip.duration <= 0) continue;
    const actor = shot.layers?.find(layer => layer.type === 'character' && !layer.hidden);
    const turns = spokenLines(shot.dialogue, actor?.name || actor?.asset || '');
    if (!turns.length) {
      warnings.push(`“${shot.title || 'Shot'}” has no dialogue the English voices can read.`);
      continue;
    }
    const cap = Math.max(1, Math.floor(clip.duration / .12));
    const possible = turns.slice(0, cap);
    const spoken = [];
    for (const turn of possible) {
      signal?.throwIfAborted();
      const wave = await cachedWave(voiceFor(turn.speaker, shot.voice), turn.text);
      signal?.throwIfAborted();
      spoken.push({ ...turn, wave: trimPauses(wave) });
    }
    const lead = Math.min(.105, clip.duration * .1);
    const trailing = Math.min(.13, clip.duration * .12);
    const gap = Math.min(.13, clip.duration * .2 / Math.max(1, spoken.length - 1));
    const available = clip.duration - lead - trailing - gap * (spoken.length - 1);
    const natural = spoken.reduce((seconds, { wave }) => seconds + wave.trimmed.length / wave.sampleRate, 0);
    const proportional = Math.min(1, available / natural);
    const scale = Math.max(MIN_COMPRESSION_SCALE, proportional);
    if (proportional < MIN_COMPRESSION_SCALE || possible.length < turns.length) {
      warnings.push(`“${shot.title || 'Shot'}” needs more time for its full dialogue.`);
    }

    let start = clip.start + lead;
    for (const { speaker, wave } of spoken) {
      const sourceDuration = wave.trimmed.length / wave.sampleRate;
      const count = Math.floor(sourceDuration * proportional * wave.sampleRate);
      if (!Number.isFinite(count) || count < 2) continue;
      const adjusted = stretchSamples(wave.trimmed, wave.sampleRate, scale).subarray(0, count);
      if (adjusted.length < 2) continue;
      applyFades(adjusted, wave.sampleRate);
      const buffer = audioContext.createBuffer(1, adjusted.length, wave.sampleRate);
      buffer.getChannelData(0).set(adjusted);
      tracks.push({ buffer, start, volume: 1, muted: false });
      cues.push({
        shotId: shot.id,
        speaker,
        start,
        end: start + buffer.duration,
        segments: shapeSequence(wave, start, buffer.duration, scale)
      });
      start += buffer.duration + gap;
    }
  }
  return { tracks, cues, warnings };
}
