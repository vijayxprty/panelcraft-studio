import { svgToCanvas } from './project.js';
import { shotSvg } from './renderer.js';
import { cleanKeyframes, sampleKeyframes } from './custom-keyframes.js';

export { cleanKeyframes } from './custom-keyframes.js';

export const motionChoices = [
  ['none', 'Still camera'],
  ['push-in', 'Push in'],
  ['pull-out', 'Pull out'],
  ['pan-left', 'Pan left'],
  ['pan-right', 'Pan right'],
  ['pan-up', 'Tilt up'],
  ['pan-down', 'Tilt down'],
  ['handheld', 'Handheld'],
];

export const layerMotionChoices = [
  ['none', 'Still layer'],
  ['walk-left', 'Walk left'],
  ['walk-right', 'Walk right'],
  ['drift', 'Drift'],
  ['float', 'Float'],
  ['bounce', 'Bounce'],
  ['enter-left', 'Enter from left'],
  ['enter-right', 'Enter from right'],
  ['rise', 'Rise'],
  ['pulse', 'Pulse'],
];

const cameraTypes = new Set(motionChoices.map(([id]) => id));
const layerTypes = new Set(layerMotionChoices.map(([id]) => id));
const motionFilters = {
  noir: 'grayscale(1) contrast(1.16)',
  sepia: 'sepia(.54) saturate(.85)',
  blue: 'sepia(.22) hue-rotate(181deg) saturate(.85)',
  pastel: 'contrast(.79) saturate(.84) brightness(1.16)',
  punch: 'contrast(1.22) saturate(1.14)',
};
const emptyMotion = Object.freeze({ type: 'none', strength: 0 });
const mouthVariants = ['open', 'wide', 'round'];
const walkPhases = ['', 'passing', 'return'];
const radians = Math.PI / 180;
const bound = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const ease = value => value * value * (3 - 2 * value);
const walkMotion = motion => motion.type === 'walk-left' || motion.type === 'walk-right';

function configuration(value, types) {
  if (!types.has(value?.type) || value.type === 'none') return emptyMotion;
  const strength = typeof value.strength === 'number' && Number.isFinite(value.strength)
    ? bound(value.strength) : .6;
  return strength > 0 ? { type: value.type, strength } : emptyMotion;
}

function assetName(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().trim()
    .replace(/(?:\s*\([^)]*\))+$/u, '')
    .replace(/[\p{P}\p{S}\s]+/gu, ' ').trim();
}

function spokenNames(shot) {
  const names = new Set();
  for (const block of shot.blocks || []) {
    if (block.type === 'cue' && assetName(block.text)) names.add(assetName(block.text));
  }
  for (const line of String(shot.dialogue || '').split('\n')) {
    const title = /^([^:]{1,50}):\s/.exec(line)?.[1];
    if (title) names.add(assetName(title));
  }
  return names;
}

function candidatesFor(visible, project) {
  return visible.filter(layer => layer.type === 'character').map(layer => ({
    id: layer.id,
    name: assetName(layer.name),
    asset: assetName(layer.asset),
    aliases: (project.cast || []).filter(member => member.id === layer.castId
      || member.asset === layer.asset).map(member => assetName(member.name)),
  }));
}

function findSpeaker(candidates, name) {
  if (!name) return candidates.length === 1 ? candidates[0].id : null;
  if (['narrator', 'voice over', 'voiceover', 'off screen', 'offscreen'].includes(name)) return null;
  const byLayer = candidates.filter(candidate => candidate.name === name);
  if (byLayer.length) return byLayer.at(-1).id;
  const byCast = candidates.filter(candidate => candidate.aliases.includes(name) || candidate.asset === name);
  if (byCast.length === 1) return byCast[0].id;
  return candidates.length === 1 ? candidates[0].id : null;
}

function plotPadding(layer) {
  if (layer.type === 'image') return 2;
  if (layer.type === 'drawing' || layer.type === 'shape') return Math.max(4, Math.ceil(layer.widthPx || 0));
  return Math.max(6, Math.ceil(Math.max(layer.width, layer.height) * .20));
}

function canvasAt(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function renderedLayer(shot, project, part, scale, phase = '', mouth = '') {
  const { layer, pad, width, height, motion } = part;
  const options = layer.options || {};
  const actor = layer.type === 'character';
  const subject = {
    ...layer,
    x: pad + layer.width / 2,
    y: pad + layer.height / 2,
    rotation: 0,
    options: actor ? {
      ...options,
      ...(walkMotion(motion) ? { pose: 'walking', stance: 'walking' } : {}),
      walkPhase: phase || undefined,
      mouth: mouth || undefined,
    } : options,
  };
  const frame = shotSvg({
    ...shot, look: null, background: 'blank', backgroundAsset: '', color: '#00000000', layers: [subject],
  }, { ...project, look: null, width, height });
  const imageScale = Math.min(scale, 4096 / Math.max(width, height), Math.sqrt(4_000_000 / (width * height)));
  const pixelWidth = Math.max(1, Math.round(width * imageScale));
  const pixelHeight = Math.max(1, Math.round(height * imageScale));
  const raster = frame.replace(`width="${width}" height="${height}"`, `width="${pixelWidth}" height="${pixelHeight}"`);
  return svgToCanvas(raster, pixelWidth, pixelHeight);
}

/**
 * Rasterize a shot once for synchronous timeline preview and video export.
 * Additional speaker names allow voice clips outside the written dialogue to
 * drive the same character variants. Set talking for unlabeled voices.
 */
export async function prepareMotionShot(shot, project, {
  maxSide = 1280, speakers = [], talking = false, forceLayers = false, prepareSpeech = true,
} = {}) {
  const { width, height } = project;
  const maximum = Number.isFinite(maxSide) ? bound(maxSide, 320, 3840) : 1280;
  const scale = Math.min(1, maximum / Math.max(width, height));
  const visible = (shot.layers || []).filter(layer => !layer.hidden);
  const camera = configuration(shot.motion, cameraTypes);
  const cameraKeys = cleanKeyframes(shot.keyframes, 'camera');
  const layerKeys = new Map(visible.map(layer => [layer.id, cleanKeyframes(layer.keyframes, 'layer')]));
  const roster = candidatesFor(visible, project);
  const names = prepareSpeech ? spokenNames(shot) : new Set();
  for (const name of speakers || []) if (assetName(name)) names.add(assetName(name));
  const actorIds = new Set([...names].map(name => findSpeaker(roster, name)).filter(Boolean));
  if (prepareSpeech && !names.size && roster.length === 1 && (talking || shot.dialogue?.trim())) actorIds.add(roster[0].id);
  const hasLayerMotion = visible.some(layer => layerKeys.get(layer.id).length || configuration(layer.motion, layerTypes).strength > 0);
  const splitArt = forceLayers || hasLayerMotion || actorIds.size > 0;
  const still = !hasLayerMotion ? await svgToCanvas(shotSvg(shot, project), width, height, scale) : null;
  const art = {
    width, height, camera, cameraKeys, still, roster, actorIds, hasLayerMotion,
    animated: cameraKeys.length > 0 || camera.strength > 0 || hasLayerMotion || actorIds.size > 0,
  };
  if (!splitArt) return art;

  const backdrop = await svgToCanvas(shotSvg({ ...shot, look: null, layers: [] }, { ...project, look: null }), width, height, scale);
  const parts = visible.map(layer => {
    const pad = plotPadding(layer);
    const motion = configuration(layer.motion, layerTypes);
    return {
      layer, pad, motion, keyframes: layerKeys.get(layer.id),
      width: Math.ceil(layer.width + pad * 2),
      height: Math.ceil(layer.height + pad * 2),
      phases: layer.type === 'character' && walkMotion(motion) ? walkPhases : [''],
      mouths: actorIds.has(layer.id) ? ['', ...mouthVariants] : [''],
      frames: new Map(),
    };
  });
  // Keep the per-shot cache bounded for projects with many full-frame layers.
  const pixels = parts.reduce((sum, part) =>
    sum + part.width * part.height * part.phases.length * part.mouths.length, 0);
  const spriteScale = Math.min(scale, Math.sqrt(12_000_000 / Math.max(1, pixels)));
  for (const part of parts) {
    for (const phase of part.phases) {
      for (const mouth of part.mouths) {
        part.frames.set(`${phase}:${mouth}`, await renderedLayer(shot, project, part, spriteScale, phase, mouth));
      }
    }
  }
  const filter = motionFilters[shot.look || project.look] || '';
  return {
    ...art, backdrop, parts, filter,
    composite: filter ? canvasAt(width * scale, height * scale) : null,
  };
}

function cameraTransform(config, width, height, progress, seconds) {
  const { type, strength } = config;
  const distance = ease(progress) * 2 - 1;
  const panZoom = 1 + strength * .42;
  const sideShift = (panZoom - 1) * width * .47 * distance;
  const heightShift = (panZoom - 1) * height * .47 * distance;
  switch (type) {
    case 'push-in': return [1 + strength * .42 * ease(progress), 0, 0];
    case 'pull-out': return [1 + strength * .42 * (1 - ease(progress)), 0, 0];
    case 'pan-left': return [panZoom, sideShift, 0];
    case 'pan-right': return [panZoom, -sideShift, 0];
    case 'pan-up': return [panZoom, 0, heightShift];
    case 'pan-down': return [panZoom, 0, -heightShift];
    case 'handheld': return [
      1 + strength * .12,
      Math.sin(seconds * 3.9) * width * strength * .018 + Math.sin(seconds * 7.7) * width * strength * .008,
      Math.sin(seconds * 4.1 + .8) * height * strength * .024 + Math.sin(seconds * 6.8) * height * strength * .006,
    ];
    default: return [1, 0, 0];
  }
}

function movement(part, width, height, progress, seconds) {
  const { layer, motion } = part;
  const { type, strength } = motion;
  const entrance = 1 - ease(bound(progress / (.25 + .24 * strength)));
  const step = 5 + 5 * strength;
  const travel = ease(progress) * .38 * strength;
  switch (type) {
    case 'walk-left': return [-width * travel, -height * strength * .012 * Math.abs(Math.sin(seconds * step * Math.PI / 2)), 1, 1];
    case 'walk-right': return [width * travel, -height * strength * .012 * Math.abs(Math.sin(seconds * step * Math.PI / 2)), 1, 1];
    case 'drift': return [width * .19 * strength * ease(progress), Math.sin(progress * Math.PI * 2) * height * .022 * strength, 1, 1];
    case 'float': return [
      Math.sin(seconds * 1.35) * width * .016 * strength,
      (Math.cos(seconds * 2.45) - 1) * height * .045 * strength, 1, 1,
    ];
    case 'bounce': return [0, -height * .16 * strength * Math.abs(Math.sin(seconds * 3.6)), 1, 1];
    case 'enter-left': return [(-layer.x - part.width / 2) * entrance, 0, 1, 1];
    case 'enter-right': return [(width - layer.x + part.width / 2) * entrance, 0, 1, 1];
    case 'rise': return [0, height * .29 * strength * entrance, 1, 1 - entrance];
    case 'pulse': return [0, 0, 1 + .22 * strength * Math.sin(seconds * 3.5), 1];
    default: return [0, 0, 1, 1];
  }
}

function mouthFrame(shape) {
  if (shape === 'small' || shape === 'open') return 'open';
  if (shape === 'wide' || shape === 'round') return shape;
  if (Number.isFinite(shape)) {
    if (shape > .77) return 'wide';
    if (shape > .52) return 'round';
    if (shape > .10) return 'open';
  }
  return '';
}

function applyCamera(ctx, art, progress, seconds, keys) {
  const { width, height, camera } = art;
  const frame = sampleKeyframes(keys ?? art.cameraKeys, progress);
  if (frame) {
    const angle = frame.rotation * radians;
    const horizontal = Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height;
    const vertical = Math.abs(Math.cos(angle)) * height + Math.abs(Math.sin(angle)) * width;
    const zoom = frame.scale * Math.max(horizontal / width, vertical / height);
    const panX = Math.max(0, width * zoom - horizontal) / 2;
    const panY = Math.max(0, height * zoom - vertical) / 2;
    ctx.translate(width / 2, height / 2);
    ctx.rotate(angle);
    ctx.translate(-frame.x * panX, -frame.y * panY);
    ctx.scale(zoom, zoom);
  } else {
    const [zoom, x, y] = cameraTransform(camera, width, height, progress, seconds);
    ctx.translate(width / 2 + x, height / 2 + y);
    ctx.scale(zoom, zoom);
  }
  ctx.translate(-width / 2, -height / 2);
}

function framePhase(part, seconds) {
  if (part.phases.length === 1) return '';
  const index = Math.floor(seconds * (5 + 5 * part.motion.strength)) % 4;
  return ['', 'passing', 'return', 'passing'][index];
}

function drawParts(ctx, art, progress, seconds, speaker, mouth, layerDrafts) {
  ctx.drawImage(art.backdrop, 0, 0, art.width, art.height);
  for (const part of art.parts) {
    const { layer } = part;
    const key = sampleKeyframes(layerDrafts?.get(layer.id) ?? part.keyframes, progress);
    const phase = framePhase(part, seconds);
    const currentMouth = layer.id === speaker ? mouth : '';
    const image = part.frames.get(`${phase}:${currentMouth}`) || part.frames.get(`${phase}:`);
    const [dx, dy, scale, opacity] = key
      ? [key.x * art.width, key.y * art.height, key.scale, key.opacity]
      : movement(part, art.width, art.height, progress, seconds);
    ctx.save();
    ctx.translate(layer.x + dx, layer.y + dy);
    ctx.rotate(((layer.rotation || 0) + (key?.rotation || 0)) * radians);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= opacity;
    ctx.drawImage(image, -layer.width / 2 - part.pad, -layer.height / 2 - part.pad, part.width, part.height);
    ctx.restore();
  }
}

function sameCanvasSpace(ctx, width, height) {
  ctx.setTransform(ctx.canvas.width / width, 0, 0, ctx.canvas.height / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
}

/** Draw a complete frame, without SVG work or promises on the playback loop. */
export function renderMotionShot(ctx, shot, project, art, localTime, {
  mouth = 0, speaker = '', cameraDraft, layerDrafts,
} = {}) {
  if (!art) return false;
  const { width, height } = art;
  const duration = Number.isFinite(shot.duration) && shot.duration > 0 ? shot.duration : 3;
  const seconds = Number.isFinite(localTime) ? bound(localTime, 0, duration) : 0;
  const progress = bound(seconds / duration);
  const opened = mouthFrame(mouth);
  const match = opened ? findSpeaker(art.roster, assetName(speaker)) : null;
  const actor = art.actorIds.has(match) ? match : null;
  ctx.save();
  sameCanvasSpace(ctx, width, height);
  applyCamera(ctx, art, progress, seconds, cameraDraft);
  const previewLayerMotion = layerDrafts?.size > 0 && art.parts;
  if (art.still && !art.hasLayerMotion && !previewLayerMotion && (!actor || !art.parts)) {
    ctx.drawImage(art.still, 0, 0, width, height);
  } else if (art.composite) {
    const working = art.composite.getContext('2d');
    working.save();
    sameCanvasSpace(working, width, height);
    drawParts(working, art, progress, seconds, actor, opened, layerDrafts);
    working.restore();
    ctx.filter = art.filter;
    ctx.drawImage(art.composite, 0, 0, width, height);
  } else {
    drawParts(ctx, art, progress, seconds, actor, opened, layerDrafts);
  }
  ctx.restore();
  return true;
}
