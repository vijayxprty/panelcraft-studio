import { saveFile, validateProject, makeZip } from './project.js';
import { escapeHtml, fileSlug, shotSvg } from './renderer.js';
import { backgroundArt } from './backgrounds.js';

const hashPrefix = '#review=';
const format = 'panelcraft-review';
const maxLinkLength = 24_000;
const maxPayloadBytes = 1_500_000;
const reviewStyles = new URL('./review.css', import.meta.url).href;

function loadReviewStyles() {
  if (document.querySelector('link[data-panelcraft-review]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = reviewStyles;
  link.dataset.panelcraftReview = '';
  document.head.append(link);
}

function visibleProject(project) {
  const mediaIds=new Set(project.scenes.flatMap(scene=>scene.shots.flatMap(shot=>[
    shot.backgroundAsset,...shot.layers.filter(layer=>layer.type==='character'&&!layer.hidden).map(layer=>layer.asset)
  ])));
  return validateProject({
    id: project.id,
    title: project.title,
    width: project.width,
    height: project.height,
    look: project.look,
    media: (project.media || []).filter(asset=>mediaIds.has(asset.id)).map(({mouthSrc,thumb,...asset})=>
      ({...asset,name:asset.kind==='background'?'Background':'Character'})),
    bible: {cover:project.bible?.cover,color:project.bible?.color},
    fonts: (project.fonts || []).filter(font=>project.scenes.some(scene=>scene.shots.some(shot=>shot.layers.some(layer=>!layer.hidden && layer.font===font.id)))),
    scenes: project.scenes.map(scene => ({
      id: scene.id,
      title: scene.title,
      shots: scene.shots.map(shot => ({
        ...shot,
        layers: shot.layers.filter(layer => !layer.hidden)
          .map(layer => ({ ...layer, name: 'Layer', locked: false })),
      })),
    })),
  });
}

function snapshotId(project) {
  const serialized = JSON.stringify(project);
  let left = 0x811c9dc5;
  let right = 0x9747b28c;
  for (let i = 0; i < serialized.length; i++) {
    const code = serialized.charCodeAt(i);
    left = Math.imul(left ^ code, 0x01000193);
    right = Math.imul(right ^ code, 0x9e3779b1);
    right ^= right >>> 13;
  }
  return [left, right].map(value => (value >>> 0).toString(16).padStart(8, '0')).join('');
}

function snapshot(project) {
  const clean = visibleProject(project);
  return { format, version: 1, id:snapshotId(clean), project: clean };
}

function bridge(review, includeArt = false) {
  const { project, id } = review;
  const coverArt=backgroundArt(project.bible?.cover);
  return {
    id,
    title: project.title,
    width: project.width,
    height: project.height,
    cover: coverArt ? `<svg viewBox="0 0 960 540" aria-hidden="true">${coverArt}</svg>` : '',
    frames: project.scenes.flatMap((scene, sceneIndex) => scene.shots.map((shot, shotIndex) => ({
      id: shot.id,
      scene: scene.title,
      sequence: `${sceneIndex + 1}.${shotIndex + 1}`,
      title: shot.title,
      notes: shot.notes,
      dialogue: shot.dialogue,
      camera: shot.camera,
      angle: shot.angle,
      location: shot.location,
      duration: shot.duration,
      ...(includeArt ? { art: shotSvg(shot, project) } : {}),
    }))),
  };
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function readStream(stream, limit) {
  const reader = stream.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        throw new Error('The review link exceeds the supported size.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function encodeReview(review, rootUrl) {
  const payload = new TextEncoder().encode(JSON.stringify(review));
  if (payload.length > maxPayloadBytes) return null;
  const stream = new Blob([payload]).stream().pipeThrough(new CompressionStream('gzip'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  rootUrl.hash = `review=v1.${toBase64Url(compressed)}`;
  return rootUrl.href.length <= maxLinkLength ? rootUrl.href : null;
}

async function decodeReview(hash) {
  const encoded = hash.slice(hashPrefix.length);
  if (encoded.length > maxLinkLength || !/^v1\.[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error('This review link is incomplete or uses an unsupported format.');
  }
  const binary = atob(encoded.slice(3).replace(/-/g, '+').replace(/_/g, '/'));
  const compressed = Uint8Array.from(binary, letter => letter.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes = await readStream(stream, maxPayloadBytes);
  const decoded = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (decoded?.format !== format || decoded.version !== 1) {
    throw new Error('This review link uses an unsupported format.');
  }
  if (!decoded.project || snapshotId(decoded.project) !== decoded.id) throw new Error('The review link appears to be damaged.');
  return {format,version:1,id:decoded.id,project:visibleProject(decoded.project)};
}

function editorUrl() {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url;
}

function safeJson(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

// This function runs as shipped application code and inside exported review books.
// Keep its helpers local so the book can open from disk without a network call.
function mountReview(root, review, options = {}) {
  const frames = review.frames;
  const frameIds = new Set(frames.map(frame => frame.id));
  const artCache = new Map();
  const commentKind = 'panelcraft-review-comments';
  const storageKey = `panelcraft-review-comments:${review.id}`;
  const gridSize = 18;
  const maxComments = 1000;
  let comments = [];
  let index = 0;
  let mode = 'pages';
  let gridPage = 0;
  let pinning = false;
  let draft = null;
  let selectedComment = '';
  let message = '';

  function html(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
    })[character]);
  }

  function cleanComments(input) {
    if (input?.format !== commentKind || input.version !== 1 || input.reviewId !== review.id) {
      throw new Error('This comments file belongs to a different review.');
    }
    if (!Array.isArray(input.comments) || input.comments.length > maxComments) {
      throw new Error('The comments list is invalid or too large.');
    }
    return input.comments.map(value => {
      if (!value || !frameIds.has(value.shotId) || typeof value.id !== 'string' || !/^[a-z0-9-]{1,90}$/i.test(value.id)
        || !Number.isFinite(value.x) || value.x < 0 || value.x > 1
        || !Number.isFinite(value.y) || value.y < 0 || value.y > 1
        || typeof value.author !== 'string' || value.author.length > 60
        || typeof value.text !== 'string' || !value.text.trim() || value.text.length > 1500
        || !Number.isSafeInteger(value.createdAt) || value.createdAt < 0 || value.createdAt > 8.64e15) {
        throw new Error('A comment in the file is invalid.');
      }
      return { id: value.id, shotId: value.shotId, x: value.x, y: value.y,
        author: value.author.trim() || 'Anonymous', text: value.text.trim(), createdAt: value.createdAt };
    });
  }

  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) comments = cleanComments(JSON.parse(stored));
  } catch {
    comments = [];
  }

  function commentFile() {
    return { format: commentKind, version: 1, reviewId: review.id, comments };
  }

  function store(next, feedback) {
    comments = next;
    message = feedback;
    try {
      localStorage.setItem(storageKey, JSON.stringify(commentFile()));
    } catch {
      message += ' Browser storage is unavailable. Download comments before closing.';
    }
  }

  function frameArt(frame, frameIndex) {
    if (frame.art) return frame.art;
    if (!artCache.has(frame.id)) {
      const art = options.renderArt?.(frameIndex) || '';
      if (artCache.size >= 36) artCache.delete(artCache.keys().next().value);
      artCache.set(frame.id, art);
    }
    return artCache.get(frame.id);
  }

  const chevron = direction => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="${direction === 'left' ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function mark(frame, frameComments) {
    return frameComments.map((comment, i) => `<button type="button" class="pc-review-pin${selectedComment === comment.id ? ' is-selected' : ''}" data-review-pin="${html(comment.id)}" style="--pin-x:${comment.x * 100}%;--pin-y:${comment.y * 100}%" title="${html(`Comment ${i + 1} · ${comment.author}`)}" aria-label="${html(`Comment ${i + 1} by ${comment.author}`)}">${i + 1}</button>`).join('')
      + (draft?.shotId === frame.id ? `<span class="pc-review-pin is-current" style="--pin-x:${draft.x * 100}%;--pin-y:${draft.y * 100}%" aria-hidden="true">+</span>` : '');
  }

  function frameMeta(frame) {
    const facts = [frame.camera, frame.angle, frame.location, `${frame.duration}s`].filter(Boolean);
    return `<div class="pc-review-facts">${facts.map(fact => `<span>${html(fact)}</span>`).join('')}</div>`
      + (frame.notes ? `<div class="pc-review-copy"><h3>Action</h3><p>${html(frame.notes)}</p></div>` : '')
      + (frame.dialogue ? `<div class="pc-review-copy"><h3>Dialogue</h3><p>${html(frame.dialogue)}</p></div>` : '');
  }

  function commentSection(frame, frameComments) {
    const commentsList = frameComments.map((comment, i) =>
      `<li class="${selectedComment === comment.id ? 'is-selected' : ''}" data-review-comment="${html(comment.id)}" tabindex="-1">
        <div class="pc-review-comment-head"><button type="button" data-review-pin="${html(comment.id)}" aria-label="Locate comment ${i + 1} on the frame">${i + 1}</button><strong>${html(comment.author)}</strong></div>
        <p>${html(comment.text)}</p>
        <button type="button" class="pc-review-small" data-review-remove="${html(comment.id)}">Remove from this device</button>
      </li>`
    ).join('');
    return `<section class="pc-review-comments" aria-labelledby="pc-review-comments-heading">
      <div class="pc-review-comments-head">
        <h3 id="pc-review-comments-heading">Comments <span>${frameComments.length}</span></h3>
        ${draft || pinning ? '' : '<button type="button" data-review-action="pin" class="pc-review-button">+ Add pin</button>'}
      </div>
      ${pinning ? `<div class="pc-review-pin-guide"><p>Choose a position on the frame.</p><button type="button" data-review-action="center" class="pc-review-small">Use center instead</button><button type="button" data-review-action="cancel" class="pc-review-small">Cancel</button></div>` : ''}
      ${draft ? `<form class="pc-review-form">
        <label>Your name <input name="author" autocomplete="name" maxlength="60" placeholder="Anonymous"></label>
        <label>Comment <textarea name="text" rows="3" maxlength="1500" required></textarea></label>
        <div><button type="submit" class="pc-review-button is-primary">Save comment</button><button type="button" data-review-action="cancel" class="pc-review-small">Cancel</button></div>
      </form>` : ''}
      ${commentsList ? `<ul>${commentsList}</ul>` : (!draft && !pinning ? '<p class="pc-review-empty">Add a pin to leave feedback on this frame.</p>' : '')}
    </section>`;
  }

  function page() {
    const frame = frames[index];
    const frameComments = comments.filter(comment => comment.shotId === frame.id);
    return `<div class="pc-review-page">
      <div class="pc-review-page-main">
        <div class="pc-review-location">${html(frame.scene)} <span aria-hidden="true">/</span> Shot ${html(frame.sequence)}</div>
        <h2 tabindex="-1" class="pc-review-frame-title">${html(frame.title)}</h2>
        <div class="pc-review-frame${pinning ? ' is-pinning' : ''}" style="--review-aspect:${review.width}/${review.height};--review-shape:${review.width / review.height}" data-review-stage>
          ${frameArt(frame, index)}${mark(frame, frameComments)}
        </div>
        <div class="pc-review-pager" aria-label="Pages">
          <button type="button" class="pc-review-button" data-review-action="prev" ${index === 0 ? 'disabled' : ''}>${chevron('left')}Previous</button>
          <span aria-live="polite">Frame ${index + 1} of ${frames.length}</span>
          <button type="button" class="pc-review-button" data-review-action="next" ${index + 1 === frames.length ? 'disabled' : ''}>Next${chevron('right')}</button>
        </div>
      </div>
      <aside class="pc-review-sidebar" aria-label="Shot information and comments">
        ${frameMeta(frame)}${commentSection(frame, frameComments)}
      </aside>
    </div>`;
  }

  function grid() {
    const first = gridPage * gridSize;
    const visible = frames.slice(first, first + gridSize);
    return `<div class="pc-review-grid">
      ${visible.map((frame, offset) => `<button class="pc-review-card" type="button" data-review-frame="${first + offset}">
        <span class="pc-review-thumb" style="--review-aspect:${review.width}/${review.height}">${frameArt(frame, first + offset)}</span>
        <span class="pc-review-card-copy"><span>${html(frame.scene)} <span aria-hidden="true">/</span> ${html(frame.sequence)}</span><strong>${html(frame.title)}</strong></span>
      </button>`).join('')}
    </div>
    ${frames.length > gridSize ? `<div class="pc-review-pager" aria-label="Frame groups">
      <button type="button" class="pc-review-button" data-review-action="grid-prev" ${gridPage === 0 ? 'disabled' : ''}>${chevron('left')}Previous</button>
      <span>Frames ${first + 1}–${first + visible.length} of ${frames.length}</span>
      <button type="button" class="pc-review-button" data-review-action="grid-next" ${first + visible.length >= frames.length ? 'disabled' : ''}>Next${chevron('right')}</button>
    </div>` : ''}`;
  }

  function render(focus) {
    root.innerHTML = `<header class="pc-review-header">
      <div class="pc-review-brand">${options.editor ? `<a href="${html(options.editor)}">Panelcraft Studio</a>` : '<span>Panelcraft Studio</span>'}<span aria-hidden="true">/</span> Review</div>
      ${options.editor ? `<a class="pc-review-small" href="${html(options.editor)}">Open editor</a>` : '<span class="pc-review-offline">Offline book</span>'}
    </header>
    <main class="pc-review-main">
      <div class="pc-review-title-row">
        <h1>${html(review.title)}</h1>
        <div class="pc-review-tabs" role="group" aria-label="View">
          <button type="button" data-review-action="pages" aria-pressed="${mode === 'pages'}">Pages</button>
          <button type="button" data-review-action="grid" aria-pressed="${mode === 'grid'}">Grid</button>
        </div>
      </div>
      ${review.cover?`<div class="pc-review-cover">${review.cover}</div>`:''}
      ${mode === 'pages' ? page() : grid()}
      <footer class="pc-review-footer">
        <div><strong>Exchange comments</strong><p>Comments stay in this browser. Download and send the JSON file to share feedback.</p></div>
        <div class="pc-review-exchange">
          <button type="button" class="pc-review-button" data-review-action="import">Import comments</button>
          <button type="button" class="pc-review-button" data-review-action="export" ${comments.length ? '' : 'disabled'}>Download comments${comments.length ? ` (${comments.length})` : ''}</button>
          <input type="file" data-review-file accept=".json,application/json" hidden>
        </div>
      </footer>
      <p class="pc-review-status" role="status">${html(message)}</p>
    </main>`;
    if (focus) root.querySelector(focus)?.focus();
  }

  function openFrame(nextIndex, focus = '.pc-review-frame-title') {
    if (nextIndex < 0 || nextIndex >= frames.length) return;
    index = nextIndex;
    mode = 'pages';
    pinning = false;
    draft = null;
    selectedComment = '';
    message = '';
    render(focus);
  }

  function openPin(x, y) {
    pinning = false;
    draft = { shotId: frames[index].id, x, y };
    selectedComment = '';
    render('.pc-review-form textarea');
  }

  function exportComments() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(commentFile(), null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `panelcraft-comments-${review.id}.json`;
    root.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    const action = button?.dataset.reviewAction;
    if (action === 'prev' || action === 'next') {
      openFrame(index + (action === 'next' ? 1 : -1));
    } else if (action === 'pages') {
      openFrame(index, '[data-review-action="pages"]');
    } else if (action === 'grid') {
      mode = 'grid';
      gridPage = Math.floor(index / gridSize);
      pinning = false;
      draft = null;
      render('[data-review-action="grid"]');
    } else if (action === 'grid-prev' || action === 'grid-next') {
      gridPage += action === 'grid-next' ? 1 : -1;
      render('.pc-review-card');
    } else if (action === 'pin') {
      pinning = true;
      selectedComment = '';
      message = '';
      render('[data-review-action="center"]');
    } else if (action === 'center') {
      openPin(.5, .5);
    } else if (action === 'cancel') {
      pinning = false;
      draft = null;
      render('[data-review-action="pin"]');
    } else if (action === 'export') {
      exportComments();
    } else if (action === 'import') {
      root.querySelector('[data-review-file]').click();
    } else if (button?.dataset.reviewFrame !== undefined) {
      openFrame(Number(button.dataset.reviewFrame));
    } else if (button?.dataset.reviewPin) {
      selectedComment = button.dataset.reviewPin;
      render(`[data-review-comment="${selectedComment}"]`);
    } else if (button?.dataset.reviewRemove) {
      store(comments.filter(comment => comment.id !== button.dataset.reviewRemove), 'Comment removed from this device.');
      selectedComment = '';
      render('[data-review-action="pin"]');
    } else if (pinning && event.target.closest('[data-review-stage]')) {
      const box = event.target.closest('[data-review-stage]').getBoundingClientRect();
      const bound = value => Math.max(0, Math.min(1, value));
      openPin(bound((event.clientX - box.left) / box.width), bound((event.clientY - box.top) / box.height));
    }
  });

  root.addEventListener('submit', event => {
    if (!draft || !event.target.matches('.pc-review-form')) return;
    event.preventDefault();
    const form = new FormData(event.target);
    const text = String(form.get('text') || '').trim();
    if (!text) return;
    if (comments.length >= maxComments) {
      message = 'This review has reached the comment limit.';
      root.querySelector('.pc-review-status').textContent = message;
      return;
    }
    const author = String(form.get('author') || '').trim() || 'Anonymous';
    const createdAt = Date.now();
    const id = globalThis.crypto?.randomUUID?.() ?? `pin-${createdAt}-${Math.random().toString(36).slice(2)}`;
    store([...comments, { ...draft, id, author, text, createdAt } ], 'Comment saved.');
    draft = null;
    selectedComment = id;
    render(`[data-review-comment="${id}"]`);
  });

  root.addEventListener('change', async event => {
    if (!event.target.matches('[data-review-file]')) return;
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 8_000_000) throw new Error('This comments file is too large.');
      const imported = cleanComments(JSON.parse(await file.text()));
      const merged = new Map(comments.map(comment => [comment.id, comment]));
      for (const comment of imported) if (!merged.has(comment.id)) merged.set(comment.id, comment);
      const added = merged.size - comments.length;
      if (merged.size > maxComments) throw new Error('Importing this file would exceed the comment limit.');
      if (added) store([...merged.values()], `Imported ${added} ${added === 1 ? 'comment' : 'comments'}.`);
      else message = 'These comments are already here.';
    } catch (error) {
      message = error instanceof SyntaxError ? 'Choose a valid comments JSON file.' : error.message;
    }
    render('[data-review-action="import"]');
  });

  document.addEventListener('keydown', event => {
    if (mode !== 'pages' || event.altKey || event.ctrlKey || event.metaKey
        || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      openFrame(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  render();
}

async function stylesheet() {
  const response=await fetch(reviewStyles);
  if (!response.ok) throw new Error('The review stylesheet could not load. Try again.');
  return response.text();
}

function reviewHtml(review,css) {
  const data = safeJson(bridge(review, true));
  const title = escapeHtml(review.project.title);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title} · Panelcraft review</title>
<style>${css}</style>
</head>
<body class="pc-review-document">
<div class="pc-review" id="pc-review-root"></div>
<script type="application/json" id="pc-review-data">${data}</script>
<script>
const review = JSON.parse(document.getElementById('pc-review-data').textContent);
document.getElementById('pc-review-data').remove();
(${mountReview.toString()})(document.getElementById('pc-review-root'), review);
</script>
<noscript>Enable JavaScript to open this review book.</noscript>
</body>
</html>`;
}

async function downloadReview(review) {
  const html=reviewHtml(review,await stylesheet());
  saveFile(new Blob([html], { type: 'text/html;charset=utf-8' }), `${fileSlug(review.project.title)}-review.html`);
}

export async function makePortfolio(title,boards) {
  const css=await stylesheet();
  const reviews=boards.map(snapshot);
  const pages=reviews.map((entry,index)=>({name:`boards/${index+1}-${fileSlug(entry.project.title)}.html`,data:reviewHtml(entry,css)}));
  const portfolio=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>${escapeHtml(title)}</title><style>body{margin:0;background:#eedff6;color:#281d38;font:16px/1.45 system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:40px 22px}h1{font-size:clamp(34px,7vw,70px);margin:14px 0 34px;letter-spacing:-.055em}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}a{display:block;background:#fff;color:inherit;border-radius:11px;overflow:hidden;text-decoration:none;border:2px solid transparent}a:hover,a:focus-visible{border-color:#7350b3}svg{display:block;width:100%;height:auto;aspect-ratio:16/9;background:#ded2ed}h2,small{margin:7px 13px;display:block}h2{font-size:20px}small{margin-bottom:13px;color:#69577b}</style></head>
  <body><main><h1>${escapeHtml(title)}</h1><section>${reviews.map(({project},index)=>{
    const shot=project.scenes[0].shots[0];
    const count=project.scenes.reduce((sum,scene)=>sum+scene.shots.length,0);
    return `<a href="${pages[index].name}">${shotSvg(shot,project)}<h2>${escapeHtml(project.title)}</h2><small>${count} ${count===1?'shot':'shots'}</small></a>`;
  }).join('')}</section></main></body></html>`;
  return makeZip([{name:'index.html',data:portfolio},...pages]);
}

/** Open the explicit publication options for the current storyboard. */
export function openReviewOptions({ project, toast = () => {} }) {
  loadReviewStyles();
  const existing = document.querySelector('.pc-review-options');
  if (existing?.open) return;

  const modal = document.createElement('dialog');
  modal.className = 'pc-review-options';
  modal.setAttribute('aria-labelledby', 'pc-review-options-title');
  modal.innerHTML = `<div class="pc-review-options-head">
    <h2 id="pc-review-options-title">Share for review</h2>
    <button type="button" class="pc-review-button" data-review-option="close" aria-label="Close">×</button>
  </div>
  <p>Share a read-only snapshot of the board. Anyone with the link or file can see its frames, visible layers, notes, and dialogue.</p>
  <div class="pc-review-options-actions">
    <button type="button" class="pc-review-button is-primary" data-review-option="link">Make review link</button>
    <button type="button" class="pc-review-button" data-review-option="download">Download HTML book</button>
  </div>
  <div class="pc-review-link" hidden>
    <label>Review link <input type="url" readonly></label>
    <div>
      <button type="button" class="pc-review-button" data-review-option="copy">Copy link</button>
      <a class="pc-review-button" target="_blank" rel="noopener noreferrer">Open review</a>
    </div>
  </div>
  <p class="pc-review-status" role="status"></p>`;
  document.body.append(modal);
  modal.addEventListener('close', () => modal.remove(), { once: true });
  modal.showModal();

  const status = modal.querySelector('.pc-review-status');
  const link = modal.querySelector('.pc-review-link');
  const field = link.querySelector('input');
  let review;
  modal.addEventListener('click', async event => {
    const button = event.target.closest('[data-review-option]');
    if (!button) return;
    switch (button.dataset.reviewOption) {
      case 'close':
        modal.close();
        return;
      case 'copy':
        try {
          await navigator.clipboard.writeText(field.value);
          status.textContent = 'Review link copied.';
          toast('Review link copied.');
        } catch {
          field.focus();
          field.select();
          status.textContent = 'Select and copy the highlighted link.';
        }
        return;
      case 'link': {
        const base = editorUrl();
        if (!/^https?:$/.test(base.protocol) || typeof CompressionStream !== 'function') {
          status.textContent = 'A review link needs the hosted editor and a browser with compression support. Download the HTML book to share this board.';
          return;
        }
        button.disabled = true;
        try {
          review ??= snapshot(project);
          const url = await encodeReview(review, base);
          if (!url) {
            status.textContent = 'This storyboard is too large for a practical link. Download the HTML book to share it.';
            return;
          }
          field.value = url;
          link.querySelector('a').href = url;
          link.hidden = false;
          status.textContent = 'Link ready. This snapshot includes the current version of the storyboard.';
          field.focus();
          field.select();
        } catch (error) {
          status.textContent = error.message || 'The review link could not be created.';
        } finally {
          button.disabled = false;
        }
        return;
      }
      case 'download':
        button.disabled = true;
        try {
          review ??= snapshot(project);
          await downloadReview(review);
          status.textContent = 'HTML review book downloaded.';
          toast('HTML review book downloaded.');
        } catch (error) {
          status.textContent = error.message || 'The HTML review book could not be created.';
        } finally {
          button.disabled = false;
        }
        return;
    }
  });
}

/** Render a review URL in place of the editor. Returns false for ordinary URLs. */
export async function renderSharedReview({ toast = () => {} } = {}) {
  if (!window.location.hash.startsWith(hashPrefix)) return false;
  loadReviewStyles();
  const hash = window.location.hash;
  const root = document.createElement('div');
  root.className = 'pc-review';
  root.innerHTML = '<main class="pc-review-main"><p role="status">Opening review…</p></main>';
  document.body.classList.add('pc-review-document');
  document.body.replaceChildren(root);
  window.addEventListener('hashchange', () => window.location.reload(), { once: true });

  try {
    if (typeof DecompressionStream !== 'function') throw new Error('Open this link in a browser with decompression support.');
    const review = await decodeReview(hash);
    const shots = review.project.scenes.flatMap(scene => scene.shots);
    document.title = `${review.project.title} · Panelcraft review`;
    mountReview(root, bridge(review), {
      editor: editorUrl().href,
      renderArt: index => shotSvg(shots[index], review.project),
    });
  } catch (error) {
    document.title = 'Review unavailable · Panelcraft Studio';
    root.innerHTML = `<main class="pc-review-main pc-review-error">
      <h1>Review unavailable</h1>
      <p>${escapeHtml(error instanceof SyntaxError ? 'This review link is incomplete or damaged.' : error.message)}</p>
      <a class="pc-review-button is-primary" href="${escapeHtml(editorUrl().href)}">Open editor</a>
    </main>`;
    toast('Review unavailable.');
  }
  return true;
}
