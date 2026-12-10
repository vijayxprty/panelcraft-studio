import { backgroundArt } from './backgrounds.js';
import { characterArt, propArt } from './cast.js';
import { customTypeface, fontFor, installFonts, svgFonts } from './font-library.js';
import { findCustomAsset, isCustomImageSource } from './custom-assets.js';

const paths = {
  chevron:'<path d="m9 18 6-6-6-6"/>', down:'<path d="m6 9 6 6 6-6"/>', plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  cursor:'<path d="m4 4 7.1 16 2.1-6.5 6.8-2.4L4 4Z"/>', figure:'<circle cx="12" cy="5.75" r="2.25"/><path d="m5 10 7 2 7-2m-7 2v4m0 0-4 5m4-5 4 5"/>',
  landscape:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.3"/><path d="m3 16 5-4 3 3 4-6 6 7"/>',
  prop:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9"/>',
  text:'<path d="M5 7V4h14v3m-7-3v16m-4 0h8"/>', bubble:'<path d="M20 14a3 3 0 0 1-3 3h-6l-5 4v-4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3z"/><path d="M8 10h7m-7 3h4"/>',
  shapes:'<circle cx="8" cy="8" r="4"/><path d="M14 14h7v7h-7zM14 11l4-7 4 7zM4 15l6 6m0-6-6 6"/>', pen:'<path d="m14 5 5 5m-8 10 9-10a2.1 2.1 0 0 0 0-3l-3-3a2.1 2.1 0 0 0-3 0L4 14l-1 7 8-1Z"/>',
  upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>', undo:'<path d="M4 10h10a5 5 0 0 1 0 10h-2M8 6l-4 4 4 4"/>',
  redo:'<path d="M20 10H10a5 5 0 0 0 0 10h2m4-14 4 4-4 4"/>', help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1-1.5 2m0 3h.01"/>',
  export:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>', play:'<path d="m8 5 12 7-12 7V5Z"/>', pause:'<path d="M9 5v14m6-14v14"/>', film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 10h4m10 0h4M3 15h4m10 0h4"/>',
  board:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/>', list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  script:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7"/>', edit:'<path d="m4 17 12-12 3 3L7 20H4zM14 7l3 3"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>', search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>', check:'<path d="m5 12 4 4L19 6"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
  dots:'<circle cx="5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="19" cy="12" r=".9"/>', clone:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>', eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  eyeOff:'<path d="m4 4 16 16M2 12s4-6 10-6 10 6 10 6a16 16 0 0 1-3 3M6 16a10 10 0 0 0 6 2c1 0 2-.2 3-.5"/>', lock:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  unlock:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-2.6"/>', flip:'<path d="M12 3v18M9 6 3 17h6V6Zm6 0 6 11h-6V6Z"/>',
  arrowUp:'<path d="M12 20V4m-6 6 6-6 6 6"/>', arrowDown:'<path d="M12 4v16m-6-6 6 6 6-6"/>', left:'<path d="m15 18-6-6 6-6"/>', grid:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', collection:'<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M7 4h10m-9 8h8m-8 4h5"/>', camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3"/>',
  folder:'<path d="M3 6h7l2 2h9v12H3z"/>', star:'<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z"/>'
};

export function icon(name, size = 18) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.prop}</svg>`;
}

export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

export const round = (value, places = 1) => Number(Number(value).toFixed(places));
export const fileSlug = (name) => String(name).normalize('NFKD').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'storyboard';
export const transparent = '#ffffff00';
export const layerIcons = { character:'figure', prop:'prop', text:'text', bubble:'bubble', shape:'shapes', drawing:'pen', image:'landscape' };
const colors = ['#2b2341','#fff7f1','#c9b9ff','#ffcf62','#f17d85','#6dcbba'];
let nextMask=0;

function textLines(text, maxWidth, fontSize, maximum, family) {
  const ctx = textLines.context || (textLines.context = document.createElement('canvas').getContext('2d'));
  ctx.font = `600 ${fontSize}px ${family}`;
  let lines = [];
  for (const paragraph of String(text || '').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const letter of word) {
        const candidate = line + letter;
        if (line && ctx.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = letter;
        } else {
          line = candidate;
        }
      }
    }
    lines.push(line);
  }
  if (lines.length > maximum) {
    lines = lines.slice(0, maximum);
    lines[maximum - 1] = lines[maximum - 1].slice(0, -1) + '…';
  }
  return lines;
}

function copyText(layer, bubble, project) {
  const {width:w,height:h} = layer;
  const pad = bubble ? Math.min(24,w * .09) : 7;
  const bubbleHeight = bubble && layer.style !== 'caption' ? h * .79 : h;
  const fontSize = Math.min(bubbleHeight * .7, layer.fontSize || 28);
  const lineHeight = fontSize * 1.22;
  const innerHeight = bubbleHeight - Math.min(bubbleHeight * .15, 12);
  const custom=fontFor(project,layer);
  const family=custom?`${customTypeface(custom.id)},Arial,sans-serif`:{serif:'Georgia,serif',mono:'Courier New,monospace',rounded:'Trebuchet MS,sans-serif'}[layer.font]||'Arial,sans-serif';
  const align=bubble?'center':layer.align || 'left';
  const anchor={left:'start',center:'middle',right:'end'}[align];
  const x={left:pad,center:w/2,right:w-pad}[align];
  const lines = textLines(layer.text, Math.max(8, w - pad * 2), fontSize, Math.max(1, Math.floor(innerHeight / lineHeight)),family);
  const start = bubbleHeight / 2 - (lines.length - 1) * lineHeight / 2;
  const text = `<text x="${x}" y="${start}" dominant-baseline="central" text-anchor="${anchor}" font-family="${family}" font-size="${fontSize}" font-weight="600" fill="${escapeHtml(layer.color || colors[0])}">${lines.map((line,index) => `<tspan x="${x}" dy="${index ? lineHeight : 0}">${escapeHtml(line)}</tspan>`).join('')}</text>`;
  if (!bubble) return text;
  const style = layer.style || 'speech';
  const fill = escapeHtml(layer.fill || colors[1]);
  const radius = style === 'caption' ? 4 : Math.min(23,h * .21);
  const stroke = 'stroke="#30243f" stroke-width="2.7" stroke-linejoin="round"';
  const box = `<rect x="2" y="2" width="${Math.max(w-4,1)}" height="${Math.max(bubbleHeight-4,1)}" rx="${radius}" fill="${fill}" ${stroke}/>`;
  let tail = '';
  if (style === 'thought') {
    tail = `<circle cx="${w*.74}" cy="${h*.86}" r="${h*.075}" fill="${fill}" ${stroke}/><circle cx="${w*.80}" cy="${h*.95}" r="${h*.034}" fill="${fill}" ${stroke}/>`;
  } else if (style === 'speech') {
    tail = `<path d="M${w*.64} ${bubbleHeight-2} Q${w*.71} ${h*.92} ${w*.82} ${h*.96} L${w*.77} ${bubbleHeight-2}" fill="${fill}" ${stroke}/><path d="M${w*.64+2} ${bubbleHeight-3}H${w*.77-1}" stroke="${fill}" stroke-width="5"/>`;
  }
  return box + tail + text;
}

function shapeArt(layer) {
  const {width:w,height:h} = layer;
  const stroke = `stroke="${escapeHtml(layer.stroke || colors[0])}" stroke-width="${layer.widthPx || 4}" stroke-linecap="round" stroke-linejoin="round"`;
  const fill = `fill="${escapeHtml(layer.fill || colors[2])}"`;
  const margin = Math.min((layer.widthPx || 4) / 2, w/4, h/4);
  switch (layer.shape) {
    case 'ellipse': return `<ellipse cx="${w/2}" cy="${h/2}" rx="${w/2-margin}" ry="${h/2-margin}" ${fill} ${stroke}/>`;
    case 'arrow': return `<path d="M${margin} ${h*.36}H${w*.63}V${margin}L${w-margin} ${h/2} ${w*.63} ${h-margin}V${h*.64}H${margin}Z" ${fill} ${stroke}/>`;
    case 'line': return `<path d="M${margin} ${h-margin}L${w-margin} ${margin}" fill="none" ${stroke}/>`;
    case 'star': {
      const points = Array.from({length:10},(_, index) => {
        const angle = Math.PI * (index/5-.5);
        const radius = index%2 ? .45 : 1;
        return `${w/2 + (w/2-margin)*radius*Math.cos(angle)},${h/2 + (h/2-margin)*radius*Math.sin(angle)}`;
      });
      return `<polygon points="${points.join(' ')}" ${fill} ${stroke}/>`;
    }
    default: return `<rect x="${margin}" y="${margin}" width="${w-margin*2}" height="${h-margin*2}" rx="${Math.min(12,h*.15)}" ${fill} ${stroke}/>`;
  }
}

function renderMedia(asset, width, height, { mouth, fitOverride, thumbnail } = {}) {
  const open = typeof mouth === 'number' ? mouth > 0 : ['open', 'small', 'wide', 'round'].includes(mouth);
  const source = thumbnail && isCustomImageSource(asset.thumb) ? asset.thumb
    : open && isCustomImageSource(asset.mouthSrc) ? asset.mouthSrc : asset.src;
  const fit = fitOverride === 'contain' || fitOverride === 'cover' ? fitOverride
    : asset.fit || (asset.kind === 'background' ? 'cover' : 'contain');
  const sizing = fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet';
  return `<svg width="${width}" height="${height}" overflow="hidden" pointer-events="none"><image width="${width}" height="${height}" href="${escapeHtml(source)}" preserveAspectRatio="${sizing}"/></svg>`;
}

function layerArt(layer, project) {
  switch(layer.type) {
    case 'character': {
      const imported = findCustomAsset(project, layer.asset, 'character');
      if (imported) return renderMedia(imported, layer.width, layer.height, { mouth: layer.options?.mouth });
      return `<svg width="${layer.width}" height="${layer.height}" viewBox="0 0 220 340" overflow="visible">${characterArt(layer.asset,layer.options || {})}</svg>`;
    }
    case 'prop': return `<svg width="${layer.width}" height="${layer.height}" viewBox="0 0 180 180" overflow="visible">${propArt(layer.asset)}</svg>`;
    case 'text': return copyText(layer,false,project);
    case 'bubble': return copyText(layer,true,project);
    case 'shape': return shapeArt(layer);
    case 'image': {
      const {width,height}=layer;
      const zoom=(layer.crop || 100)/100;
      const dx=(width*zoom-width)*(1+(layer.cropX || 0)/100)/2;
      const dy=(height*zoom-height)*(1+(layer.cropY || 0)/100)/2;
      const brightness=Math.max(0,(layer.brightness ?? 100)+(layer.exposure || 0)*.65);
      const id=layer.erasures?.length?`pc-mask-${++nextMask}`:'';
      const mask=id?`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="white"/>${layer.erasures.map(stroke=>{
        const points=stroke.points.map(([x,y])=>`${round(x*width)},${round(y*height)}`);
        if (points.length===1) points.push(`${round(stroke.points[0][0]*width+.01,3)},${round(stroke.points[0][1]*height)}`);
        return `<polyline fill="none" stroke="black" stroke-width="${stroke.width*Math.min(width,height)}" stroke-linecap="round" stroke-linejoin="round" points="${points.join(' ')}"/>`;
      }).join('')}</mask>`:'';
      return `<svg width="${width}" height="${height}" overflow="hidden">${mask}<g${id?` mask="url(#${id})"`:''}><image x="${-dx}" y="${-dy}" width="${width*zoom}" height="${height*zoom}" href="${escapeHtml(layer.src)}" style="filter:brightness(${brightness}%) contrast(${layer.contrast ?? 100}%) saturate(${layer.saturation ?? 100}%) grayscale(${layer.grayscale?1:0})" preserveAspectRatio="xMidYMid meet"/></g></svg>`;
    }
    case 'drawing': {
      const coordinates = (layer.points || []).map(([x,y]) => `${round(x*layer.width)},${round(y*layer.height)}`);
      if (coordinates.length === 1) coordinates.push(coordinates[0]);
      return `<polyline fill="none" stroke="${escapeHtml(layer.stroke || colors[0])}" stroke-width="${layer.widthPx || 5}" stroke-linecap="round" stroke-linejoin="round" points="${coordinates.join(' ')}"/>`;
    }
    default: return '';
  }
}

function layerMarkup(layer, selectedId, interactive, project, overlayOnly = false) {
  const { id, x, y, width:w, height:h, rotation=0, opacity=1, flipX } = layer;
  const active = id === selectedId;
  const handles = [[0,0,'nw'],[w,0,'ne'],[0,h,'sw'],[w,h,'se']];
  const selection = active ? `<rect width="${w}" height="${h}" class="selected-outline" vector-effect="non-scaling-stroke"/>${layer.locked ? '' : handles.map(([hx,hy,direction])=>`<circle class="resize-handle" cx="${hx}" cy="${hy}" r="7.5" data-handle="${direction}" vector-effect="non-scaling-stroke"/>`).join('') + `<path d="M${w/2} 0v-24" class="selected-outline" vector-effect="non-scaling-stroke"/><circle class="resize-handle rotate-handle" cx="${w/2}" cy="-25" r="7.5" data-handle="rotate" vector-effect="non-scaling-stroke"/>`}` : '';
  const hit = interactive && !overlayOnly ? `<rect class="layer-hit" width="${w}" height="${h}" fill="transparent"/>` : '';
  return `<g ${interactive?`data-layer="${escapeHtml(id)}" class="canvas-layer${layer.locked?' locked':''}"`:''} transform="translate(${x} ${y}) rotate(${rotation}) translate(${-w/2} ${-h/2})">${hit}${overlayOnly ? '' : `<g pointer-events="none" opacity="${opacity}"${flipX?` transform="translate(${w} 0) scale(-1 1)"`:''}>${layerArt(layer,project)}</g>`}${selection}</g>`;
}

export function shotSvg(shot, project, options = {}) {
  const {width:w,height:h} = project;
  const { interactive = false, selectedId = null, guides = false, title = '' } = options;
  const importedBackdrop = findCustomAsset(project, shot.backgroundAsset, 'background');
  const backdrop = !importedBackdrop && shot.background !== 'blank' ? backgroundArt(shot.background) : '';
  const backdropMarkup = importedBackdrop ? renderMedia(importedBackdrop, w, h, { fitOverride: shot.backgroundFit })
    : backdrop ? `<svg width="${w}" height="${h}" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" pointer-events="none">${backdrop}</svg>` : '';
  const layers = (shot.layers || []).filter(layer => !layer.hidden);
  const selected = interactive && layers.find(layer => layer.id === selectedId);
  const extraSelected = new Set(options.selectedIds || []);
  if (project.fonts?.length) installFonts(project.fonts);
  const embeddedFonts=options.skipEmbeddedFonts?'':svgFonts(project,layers);
  if (selected) extraSelected.add(selected.id);
  const look={noir:'grayscale(1) contrast(1.16)',sepia:'sepia(.54) saturate(.85)',blue:'sepia(.22) hue-rotate(181deg) saturate(.85)',pastel:'contrast(.79) saturate(.84) brightness(1.16)',punch:'contrast(1.22) saturate(1.14)'}[shot.look || project.look];
  const guidesMarkup = guides ? `<path d="M${w/3} 0v${h}m${w/3} ${-h}v${h}M0 ${h/3}h${w}m${-w} ${h/3}h${w}" stroke="#fff" stroke-opacity=".72" stroke-dasharray="6 5" stroke-width="1.5" pointer-events="none"/>` : '';
  const selectionOverlay=interactive?layers.filter(layer=>extraSelected.has(layer.id)).map(layer=>layerMarkup(layer,layer.id,true,project,true)).join(''):'';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" ${interactive ? 'class="canvas-root"' : ''} role="img" aria-label="${escapeHtml(title || shot.title || 'Storyboard frame')}">${embeddedFonts?`<style>${embeddedFonts}</style>`:''}<g${look?` style="filter:${look}"`:''}><rect width="${w}" height="${h}" fill="${escapeHtml(shot.color || '#eeeaf6')}"/>${backdropMarkup}${layers.map(layer=>layerMarkup(layer,'',interactive,project)).join('')}</g>${guidesMarkup}${selectionOverlay}</svg>`;
}

export function assetSvg(asset, kind) {
  const viewBox = { character:'0 0 220 340', prop:'0 0 180 180', background:'0 0 960 540' }[kind];
  if (asset.kind === kind && kind !== 'prop' && isCustomImageSource(asset.src)) {
    const [, , width, height] = viewBox.split(' ');
    return `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${renderMedia(asset, width, height, { thumbnail: true })}</svg>`;
  }
  return `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${asset.art || (kind==='character'?characterArt(asset.asset,asset.options):'')}</svg>`;
}
