import { cleanKeyframes, keyframeEases, maxKeyframes, neutralKeyframe, sampleKeyframes } from './custom-keyframes.js';
import { prepareMotionShot, renderMotionShot } from './motion.js';
import { saveFile } from './project.js';
import { escapeHtml, icon } from './renderer.js';

const format = 'panelcraft-animation';
const styles = new URL('./custom-animation.css', import.meta.url).href;
const nearestTime = value => Math.round(Math.max(0, Math.min(1, value)) * 100000) / 100000;
const rounded = value => Number(value.toFixed(2));
const locate = (project, id) => project?.scenes.flatMap(scene => scene.shots).find(shot => shot.id === id);

function loadStyles() {
  if (document.querySelector('link[data-custom-animation]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = styles;
  link.dataset.customAnimation = '';
  document.head.append(link);
}

function control(action, text, style = 'ka-button', symbol = '') {
  return `<button type="button" class="${style}" data-ka-action="${action}">${symbol ? icon(symbol, 15) : ''}<span>${text}</span></button>`;
}

const geometryFields = camera => [
  ['x', camera ? 'Pan right (%)' : 'X offset (%)', camera ? -100 : -200, camera ? 100 : 200, .1, 100],
  ['y', camera ? 'Pan down (%)' : 'Y offset (%)', camera ? -100 : -200, camera ? 100 : 200, .1, 100],
  ['scale', camera ? 'Zoom (%)' : 'Scale (%)', camera ? 100 : 10, 400, .1, 100],
  ['rotation', 'Rotation (°)', camera ? -45 : -720, camera ? 45 : 720, .1, 1],
  ...(camera ? [] : [['opacity', 'Opacity (%)', 0, 100, 1, 100]]),
];

/** Edit shot camera or layer keyframes and commit only when the user applies them. */
export function openCustomAnimation({ getProject, shotId, initialLayerId, commit, commitBatch, toast = () => {} }) {
  const project = getProject();
  const shot = locate(project, shotId);
  if (!shot) {
    toast('Choose a shot before editing animation.');
    return;
  }
  const active = document.querySelector('.ka-panel[open]');
  if (active) return;
  loadStyles();
  const duration = Math.max(.25, Number(shot.duration) || 3);
  const layerList = shot.layers || [];
  const originalCamera = cleanKeyframes(shot.keyframes, 'camera');
  const originalLayers = new Map(layerList.map(layer => [layer.id, cleanKeyframes(layer.keyframes, 'layer')]));
  const layerDrafts = new Map();
  let cameraDraft;
  let target = layerList.some(layer => layer.id === initialLayerId) ? initialLayerId : null;
  let time = 0;
  let selected = null;
  let request = 0;
  let playing = false;
  let closed = false;
  let art = null;
  let committing = false;
  const kind = () => target ? 'layer' : 'camera';
  const frames = () => target ? (layerDrafts.get(target) ?? originalLayers.get(target) ?? []) : (cameraDraft ?? originalCamera);

  const modal = document.createElement('dialog');
  modal.className = 'ka-panel';
  modal.setAttribute('aria-labelledby', 'ka-title');
  modal.innerHTML = `<header class="ka-header">
    <div><p>${escapeHtml(shot.title)}</p><h2 id="ka-title">Custom animation</h2></div>
    <button type="button" class="ka-close" data-ka-action="cancel" aria-label="Close">×</button>
  </header>
  <div class="ka-body">
    <section class="ka-preview" aria-label="Animation preview">
      <div class="ka-canvas-area" aria-busy="true"><canvas aria-label="Motion preview"></canvas><p class="ka-loading">Preparing the frame…</p></div>
      <div class="ka-transport">
        ${control('play','Play','ka-button','play')}
        <label class="ka-scrub-wrap"><span class="ka-visually-hidden">Scrub shot</span><input type="range" data-ka-scrub min="0" max="${duration}" step="any" value="0"></label><output class="ka-time">0.00 / ${duration.toFixed(2)}s</output>
      </div>
      <div class="ka-track" aria-label="Keyframes"></div>
    </section>
    <section class="ka-inspector" aria-label="Keyframe controls">
      <label>Animate<select data-ka-target>
        <option value="">Camera</option>
        ${layerList.map(layer=>`<option value="${escapeHtml(layer.id)}">${escapeHtml(layer.name || 'Untitled layer')}${layer.hidden ? ' (hidden)' : ''}</option>`).join('')}
      </select></label>
      <div class="ka-track-actions">
        ${control('add','Add keyframe','ka-button is-accent','plus')}
        ${control('remove','Delete keyframe','ka-button','trash')}
      </div>
      <p class="ka-target-hint"></p>
      <form class="ka-values"></form>
    </section>
  </div>
  <footer class="ka-footer">
    <div class="ka-preset-actions">
      ${control('import','Import animation')}
      ${control('export','Export animation')}
      <input type="file" data-ka-file accept=".json,application/json" hidden>
    </div>
    <p class="ka-status" role="status" aria-live="polite"></p>
    <div class="ka-save-actions">${control('cancel','Cancel')}${control('apply','Apply keyframes','ka-button is-accent')}</div>
  </footer>`;
  document.body.append(modal);

  const preview = modal.querySelector('canvas');
  const previewScale = Math.min(1, 760 / Math.max(project.width, project.height));
  preview.width = Math.max(1, Math.round(project.width * previewScale));
  preview.height = Math.max(1, Math.round(project.height * previewScale));
  const ctx = preview.getContext('2d');
  const scrub = modal.querySelector('[data-ka-scrub]');
  const timeReadout = modal.querySelector('.ka-time');
  const track = modal.querySelector('.ka-track');
  const values = modal.querySelector('.ka-values');
  const hint = modal.querySelector('.ka-target-hint');
  const status = modal.querySelector('.ka-status');
  const targetSelect = modal.querySelector('[data-ka-target]');
  targetSelect.value = target ?? '';
  const button = action => modal.querySelector(`[data-ka-action="${action}"]`);

  function setFrames(input) {
    const output = cleanKeyframes(input, kind());
    const original = target ? originalLayers.get(target) : originalCamera;
    const changed = JSON.stringify(output) !== JSON.stringify(original);
    if (target) {
      if (changed) layerDrafts.set(target, output);
      else layerDrafts.delete(target);
    } else cameraDraft = changed ? output : undefined;
    return output;
  }

  function draw() {
    scrub.value = time;
    timeReadout.textContent = `${time.toFixed(2)} / ${duration.toFixed(2)}s`;
    track.style.setProperty('--ka-position', `${time / duration * 100}%`);
    if (art && ctx) renderMotionShot(ctx, shot, project, art, time, { cameraDraft, layerDrafts });
  }

  function paintTrack() {
    const keys = frames();
    track.innerHTML = `<div class="ka-track-rail"></div><div class="ka-playhead" aria-hidden="true"></div>${keys.map((frame,index)=>{
      const title = `Keyframe ${index+1} at ${(frame.at * duration).toFixed(2)} seconds`;
      return `<button class="ka-marker" type="button" data-ka-key="${frame.at}" aria-label="${title}" title="${title}" aria-pressed="${frame.at === selected}" style="--ka-key:${frame.at * 100}%"></button>`;
    }).join('')}`;
    button('add').disabled = keys.length >= maxKeyframes;
    button('remove').disabled = !keys.some(frame => frame.at === selected);
    button('export').disabled = !keys.length;
    button('apply').disabled = committing || (cameraDraft === undefined && !layerDrafts.size);
  }

  function valueField(name, label, min, max, step, value, factor = 1) {
    return `<label>${label}<input type="number" min="${min}" max="${max}" step="${step}" value="${rounded(value)}" data-ka-field="${name}" data-pa-factor="${factor}"></label>`;
  }

  function paintFields() {
    const camera = !target;
    const layer = layerList.find(item => item.id === target);
    hint.textContent = camera
      ? 'Set zoom above 100% to create room to pan. Rotation automatically crops to fill the frame.'
      : layer?.hidden ? 'This layer is hidden. Its motion appears after you show the layer.'
      : 'Offsets are relative to the layer’s starting position and the storyboard’s size.';
    const frame = frames().find(item => item.at === selected);
    if (!frame) {
      values.innerHTML = '<p class="ka-empty">Scrub to a time and select <strong>Add keyframe</strong>.</p>';
      return;
    }
    values.innerHTML = `<div class="ka-field-grid">
      ${valueField('at', 'Time (seconds)', 0, duration, 'any', frame.at * duration, duration)}
      ${geometryFields(camera).map(([key,label,min,max,step,factor]) =>
        valueField(key,label,min,max,step,frame[key]*factor,factor)).join('')}
    </div>
    <label>Ease from previous keyframe<select data-ka-field="ease">
      ${keyframeEases.map(([id,label]) => `<option value="${id}"${id===frame.ease?' selected':''}>${label}</option>`).join('')}
    </select></label>`;
  }

  function setSelected(at, focus) {
    selected = at;
    if (at !== null) time = at * duration;
    paintTrack();
    paintFields();
    draw();
    if (focus) track.querySelector('[aria-pressed="true"]')?.focus();
  }

  function stop() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(request);
    button('play').innerHTML = `${icon('play',15)}<span>Play</span>`;
  }

  function play() {
    if (playing) { stop(); return; }
    if (!art) return;
    if (time >= duration) time = 0;
    playing = true;
    const start = performance.now() - time * 1000;
    button('play').innerHTML = `${icon('pause',15)}<span>Pause</span>`;
    const tick = now => {
      if (!playing || closed) return;
      time = Math.min(duration, (now - start) / 1000);
      draw();
      if (time < duration) request = requestAnimationFrame(tick);
      else stop();
    };
    request = requestAnimationFrame(tick);
  }

  async function apply() {
    if (committing) return;
    committing = true;
    stop();
    paintTrack();
    status.textContent = 'Applying keyframes…';
    try {
      const latest = getProject();
      if (latest?.id !== project.id || !locate(latest, shotId)) throw new Error('This shot changed while the editor was open.');
      const tracks=[...(cameraDraft!==undefined?[{layerId:null,keyframes:cameraDraft}]:[]),
        ...[...layerDrafts].map(([layerId,keyframes])=>({layerId,keyframes}))];
      if (commitBatch) await commitBatch(shotId,tracks);
      else for (const {layerId,keyframes} of tracks) await commit(shotId,layerId,keyframes);
      toast('Custom animation applied.');
      modal.close();
    } catch (error) {
      status.textContent = error.message || 'The keyframes could not be applied.';
      committing = false;
      paintTrack();
    }
  }

  modal.addEventListener('click', event => {
    if (committing) return;
    const pressed = event.target.closest('button');
    if (pressed?.dataset.kaKey !== undefined) {
      stop();
      setSelected(Number(pressed.dataset.kaKey), true);
      return;
    }
    const action = pressed?.dataset.kaAction;
    if (action === 'cancel') {
      modal.close();
    } else if (action === 'play') play();
    else if (action === 'add') {
      stop();
      const at = nearestTime(time / duration);
      const keys = frames();
      if (!keys.some(frame => frame.at === at) && keys.length < maxKeyframes) {
        const pose = sampleKeyframes(keys, at) ?? neutralKeyframe;
        setFrames([...keys, { ...pose, at }]);
      }
      setSelected(at, true);
      status.textContent = '';
    } else if (action === 'remove') {
      stop();
      setFrames(frames().filter(frame => frame.at !== selected));
      setSelected(null);
      button('add').focus();
      status.textContent = 'Keyframe deleted.';
    } else if (action === 'import') {
      modal.querySelector('[data-ka-file]').click();
    } else if (action === 'export') {
      const json = { format, version: 1, kind: kind(), keyframes: frames() };
      saveFile(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }), `${kind()}-animation.json`);
      status.textContent = 'Animation preset downloaded.';
    } else if (action === 'apply') apply();
  });

  modal.addEventListener('input', event => {
    if (committing) return;
    if (event.target === scrub) {
      stop();
      time = Number(scrub.value);
      draw();
    } else if (event.target.type === 'number') {
      editField(event.target, false);
    }
  });

  modal.addEventListener('change', async event => {
    if (committing) return;
    const field = event.target;
    if (field === targetSelect) {
      stop();
      target = field.value || null;
      setSelected(frames()[0]?.at ?? null);
      status.textContent = '';
      return;
    }
    if (field.matches('[data-ka-file]')) {
      const file = field.files?.[0];
      if (!file) return;
      const sourceTarget = target;
      const expected = kind();
      try {
        if (file.size > 64_000) throw new Error('This animation preset is too large.');
        const input = JSON.parse(await file.text());
        if (closed || target !== sourceTarget) return;
        if (input?.format !== format || input.version !== 1 || !Array.isArray(input.keyframes)) throw new Error('Choose a valid Panelcraft animation preset.');
        if (input.kind !== expected) throw new Error(`Choose a ${expected} animation preset for this track.`);
        const imported = cleanKeyframes(input.keyframes, expected);
        if (!imported.length) throw new Error('This preset has no valid keyframes.');
        stop();
        setFrames(imported);
        setSelected(imported[0].at);
        status.textContent = 'Animation preset loaded. Apply keyframes to save it.';
      } catch (error) {
        status.textContent = error instanceof SyntaxError ? 'Choose a valid Panelcraft animation preset.' : error.message;
      } finally {
        field.value = '';
      }
      return;
    }
    editField(field, true);
  });

  function editField(field, canonical) {
    const property = field.dataset.kaField;
    const current = frames().find(frame => frame.at === selected);
    if (!property || !current) return;
    const factor = Number(field.dataset.paFactor) || 1;
    const value = property === 'ease' ? field.value : field.valueAsNumber / factor;
    if (property !== 'ease' && !Number.isFinite(value)) {
      if (canonical) field.value = rounded(current[property] * factor);
      return;
    }
    stop();
    const updated = { ...current, [property]: value };
    const keys = setFrames([...frames().filter(frame => frame.at !== selected), updated]);
    selected = property === 'at' ? nearestTime(value) : selected;
    const frame = keys.find(item => item.at === selected);
    if (property === 'at') time = selected * duration;
    if (canonical && property !== 'ease' && frame) field.value = rounded(frame[property] * factor);
    paintTrack();
    draw();
  }

  values.addEventListener('submit', event => event.preventDefault());
  modal.addEventListener('cancel', event => { if (committing) event.preventDefault(); });
  modal.addEventListener('close', () => {
    closed = true;
    stop();
    modal.remove();
  }, { once: true });
  modal.showModal();
  selected = frames()[0]?.at ?? null;
  if (selected !== null) time = selected * duration;
  paintTrack();
  paintFields();
  draw();
  button('play').disabled = true;
  prepareMotionShot(shot, project, { maxSide:760, forceLayers:true, prepareSpeech:false }).then(result => {
    if (closed) return;
    art = result;
    modal.querySelector('.ka-canvas-area').setAttribute('aria-busy','false');
    modal.querySelector('.ka-loading').hidden = true;
    button('play').disabled = false;
    draw();
  }).catch(error => {
    if (closed) return;
    modal.querySelector('.ka-canvas-area').setAttribute('aria-busy','false');
    modal.querySelector('.ka-loading').textContent = error.message || 'Motion preview could not load.';
  });
}
