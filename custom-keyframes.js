export const maxKeyframes = 40;

export const keyframeEases = [
  ['linear', 'Linear'],
  ['ease-in', 'Ease in'],
  ['ease-out', 'Ease out'],
  ['ease-in-out', 'Ease in and out'],
  ['hold', 'Hold then cut'],
];

const eases = new Set(keyframeEases.map(([id]) => id));
export const neutralKeyframe = Object.freeze({
  at: 0, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, ease: 'linear',
});

function number(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

/** Clean a normalized shot track independently of storage or the renderer. */
export function cleanKeyframes(input, kind = 'layer') {
  if (!Array.isArray(input)) return [];
  const camera = kind === 'camera';
  const offset = camera ? 1 : 2;
  const turn = camera ? 45 : 720;
  const byTime = new Map();
  for (const frame of input.slice(0, maxKeyframes)) {
    if (!frame || !Number.isFinite(frame.at)) continue;
    const at = Math.round(number(frame.at, 0, 1, 0) * 100000) / 100000;
    byTime.set(at, {
      at,
      x: number(frame.x, -offset, offset, 0),
      y: number(frame.y, -offset, offset, 0),
      scale: number(frame.scale, camera ? 1 : .1, 4, 1),
      rotation: number(frame.rotation, -turn, turn, 0),
      opacity: camera ? 1 : number(frame.opacity, 0, 1, 1),
      ease: eases.has(frame.ease) ? frame.ease : 'linear',
    });
  }
  return [...byTime.values()].sort((a, b) => a.at - b.at);
}

function easing(type, time) {
  switch (type) {
    case 'ease-in': return time ** 3;
    case 'ease-out': return 1 - (1 - time) ** 3;
    case 'ease-in-out': return time * time * (3 - 2 * time);
    case 'hold': return 0;
    default: return time;
  }
}

/** Sample a cleaned track. The destination key controls the incoming easing. */
export function sampleKeyframes(frames, at) {
  if (!frames.length) return null;
  const next = frames.findIndex(frame => frame.at > at);
  if (next < 0) return frames.at(-1);
  if (next === 0) return frames[0];
  const start = frames[next - 1];
  const finish = frames[next];
  const time = easing(finish.ease, (at - start.at) / (finish.at - start.at));
  const blend = key => start[key] + (finish[key] - start[key]) * time;
  return {
    at, x: blend('x'), y: blend('y'), scale: blend('scale'),
    rotation: blend('rotation'), opacity: blend('opacity'), ease: finish.ease,
  };
}
