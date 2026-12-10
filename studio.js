import { backgrounds } from './backgrounds.js';
import { characters, props, poses, expressions, hairStyles, tops, headAngles, bodyAngles, gestures, stances, accessoryStates } from './cast.js';
import { uid, newShot, newProject, demoProject, isMidnightTrain, upgradeMidnightTrain, loadProjects, saveProjects, validateProject, saveFile, svgToCanvas, makeStoryboardPdf, makeZip, shotListCsv, looks } from './project.js';
import { animaticFormat, recordAnimatic } from './animatic.js';
import { icon, escapeHtml as esc, assetSvg, shotSvg, layerIcons, fileSlug, round } from './renderer.js';
import { blocksFor, applyScriptBlocks, parseFountain, importScreenplay, exportScreenplay } from './screenplay.js';
import { bibleWorkspace, scriptWorkspace, projectElements } from './workspace.js';
import { draftScenes, draftFromIdea, onDeviceDraft, planComposition } from './drafting.js';
import { makePortfolio, openReviewOptions, renderSharedReview } from './review.js';
import { readFont, installFonts } from './font-library.js';
import { customMediaLimits, findCustomAsset, readCustomAsset } from './custom-assets.js';

const $ = (id) => document.getElementById(id);
const clone = (value) => structuredClone(value);
const cameraTypes = ['Extreme wide shot','Wide shot','Full shot','Medium shot','Medium close-up','Close-up','Extreme close-up','Insert shot'];
const angles = ['Eye level','Low angle','High angle','Overhead','Dutch angle','Over the shoulder','Point of view'];
const formatOptions = {'960×540':'Storyboard · 16:9','960×720':'Classic · 4:3','720×720':'Square · 1:1','540×960':'Vertical · 9:16','1080×460':'Cinema · 2.35:1'};
const colorSwatches = ['#f4ecf8','#fff2df','#f0bcc7','#d9caff','#bef0e3','#26203e'];
const rails = [
  ['select','cursor','Select','V'],['background','landscape','Backdrop','B'],['character','figure','Cast','C'],['prop','prop','Props','P'],
  null,['text','text','Text','T'],['bubble','bubble','Dialogue','D'],['shape','shapes','Shapes','S'],['pen','pen','Draw','F'],['upload','upload','Upload','U']
];
const modes = [['canvas','cursor','Canvas'],['board','board','Board'],['shot-list','list','Shot list'],['script','script','Script'],['bible','collection','Story bible']];
const characterOptionLists={pose:poses,expression:expressions,hairStyle:hairStyles,top:tops,headAngle:headAngles,bodyAngle:bodyAngles,gesture:gestures,stance:stances,glasses:accessoryStates,beard:accessoryStates};
const characterOptionLabels={pose:'Pose',expression:'Expression',hairStyle:'Hairstyle',top:'Clothing cut',headAngle:'Head direction',bodyAngle:'Body direction',gesture:'Arm gesture',stance:'Leg stance',glasses:'Glasses',beard:'Facial hair'};
const assetTabs = [['background','Backdrops'],['character','Cast'],['prop','Props'],['kit','Sets']];
const setDefinitions = [
  ['train-kit','Night at the station','City stories','midnight-platform',[['character','mara',.45,.69],['character','jules',.65,.75],['bubble','',.26,.22]]],
  ['street-kit','Crossing at midnight','City stories','neon-crossing',[['character','jules',.51,.67],['character','mara',.71,.74],['prop','umbrella',.77,.50]]],
  ['train-interior-kit','The last carriage','City stories','night-carriage',[['character','mara',.52,.67],['prop','suitcase',.63,.76],['bubble','',.27,.26]]],
  ['cafe-kit','A table for two','Everyday life','corner-cafe',[['character','priya',.38,.69],['character','kenji',.61,.67],['prop','takeaway-coffee',.57,.67]]],
  ['library-kit','After closing','Everyday life','city-library',[['character','evelyn',.58,.67],['prop','book',.35,.74]]],
  ['school-kit','First day of class','Everyday life','school-classroom',[['character','aiko',.38,.70],['character','terry',.57,.72],['bubble','',.66,.26]]],
  ['office-kit','The morning meeting','Everyday life','glass-office',[['character','amira',.40,.68],['character','samir',.62,.68],['prop','briefcase',.83,.79]]],
  ['ridge-kit','Across the ridge','Adventure','sunset-ridge',[['character','scout-ellis',.48,.67],['character','bramble',.67,.72],['prop','map',.31,.69]]],
  ['cliff-kit','Lookout point','Adventure','sea-cliff',[['character','captain-reyes',.65,.67],['prop','binoculars',.33,.77]]],
  ['farm-kit','The harvest','Adventure','harvest-farm',[['character','rosa',.42,.66],['character','pippin',.61,.72],['prop','crates',.19,.78]]],
  ['moon-kit','Lunar landing','Fantasy & sci-fi','moon-base',[['character','commander-isha',.34,.67],['character','coda',.62,.69],['prop','crates',.77,.79]]],
  ['castle-kit','At the castle gate','Fantasy & sci-fi','twilight-castle',[['character','ember',.38,.69],['character','sol',.62,.68],['prop','lantern',.26,.72]]]
];
const kits = setDefinitions.map(([id,name,category,background,assets])=>({id,name,category,background,assets}));
const shapeTypes = [['rect','Rectangle'],['ellipse','Ellipse'],['arrow','Arrow'],['star','Star'],['line','Line']];
const state = {
  projects: [], active: '', shotId:'', layerId:'', mode:'canvas', tool:'background',
  shelf:'assets', assetKind:'background', query:'', category:'', zoom:1, guides:false,
  undo:[], redo:[], pen:'#2b2341', penSize:5, playback:null, selection:new Set(), clipboard:[], shotFilter:'', favoritesOnly:false, videoPanel:'motion'
};
const dialog = $('dialog');
const stageViewport = $('artboard-viewport');
const stageSpace = $('artboard-space');
const workspace = document.querySelector('.studio-layout');
let saveTimer, toastTimer, interaction, dragShot, videoExport, shelfSignature = '';
let saveQueue = Promise.resolve();
const timelineCache = new Map();
let videoMount, requestedVideo, pendingScript, collaboration, roomReadOnly=false, reuseItems=[], customUploadRequest;
const guestRooms=new Map();
const favorites = new Set(readFavorites());

function readFavorites() {
  try {const saved=JSON.parse(localStorage.getItem('panelcraft-favorites'));return Array.isArray(saved)?saved:[];}
  catch {return [];}
}

function project() { return state.projects.find(item => item.id === state.active); }
function shotEntries() {
  return (project()?.scenes || []).flatMap((scene,sceneIndex) => scene.shots.map((shot,shotIndex) => ({
    scene, shot, sceneIndex, shotIndex, tag:`${sceneIndex+1}.${String(shotIndex+1).padStart(2,'0')}`
  })));
}
function current() { return shotEntries().find(entry => entry.shot.id===state.shotId) || shotEntries()[0]; }
function getLayer() { return current()?.shot.layers.find(layer => layer.id === state.layerId); }
function chosenLayers() { return current().shot.layers.filter(layer=>state.selection.has(layer.id) || layer.id===state.layerId); }
function clearSelection() {state.layerId='';state.selection.clear();}
function locateShot(id) { return shotEntries().find(entry => entry.shot.id===id); }
function label(value) { return String(value || '').replace(/(^|[- ])\w/g, (part)=>part.toUpperCase()).replaceAll('-',' '); }
function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').classList.add('show');
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800);
}
function pendingSave({broadcast=true}={}) {
  clearTimeout(saveTimer);
  $('save-status').textContent='Saving…';
  saveTimer=setTimeout(flushSave,180);
  if (broadcast) collaboration?.publish();
}
function flushSave() {
  clearTimeout(saveTimer);
  saveTimer=null;
  if (!state.projects.length) return Promise.resolve();
  const snapshot = clone(state.projects);
  $('save-status').textContent='Saving…';
  saveQueue=saveQueue.catch(()=>{}).then(()=>saveProjects(snapshot)).then(()=>{
    $('save-status').innerHTML=`${icon('check',14)} Saved on this device`;
  }).catch(()=>{
    $('save-status').textContent='Save unavailable';
    toast('Could not save locally. Export a project backup to keep your changes.');
  });
  return saveQueue;
}
function remember() {
  state.undo.push(clone(project()));
  if (state.undo.length > 40) state.undo.shift();
  state.redo=[];
}
function commit(change, options={}) {
  if (roomReadOnly) { toast('The other participant is editing. Request control in Live room.');return; }
  remember();
  change();
  pendingSave();
  render(options);
}
function history(direction) {
  if (roomReadOnly) return;
  const source = direction === 'undo' ? state.undo : state.redo;
  const target = direction === 'undo' ? state.redo : state.undo;
  if (!source.length) return;
  target.push(clone(project()));
  const prior=source.pop();
  state.projects[state.projects.indexOf(project())]=prior;
  if (!locateShot(state.shotId)) state.shotId=current().shot.id;
  if (!getLayer()) clearSelection();
  pendingSave();
  render();
}
function selectProject(id) {
  if (!state.projects.some(item=>item.id===id)) return;
  state.active=id;
  if (project().fonts?.length) {
    installFonts(project().fonts);
    void document.fonts.ready.then(()=>{if(state.active===id) render();});
  }
  try { localStorage.setItem('panelcraft-active',id); } catch {}
  state.shotId=project().scenes[0].shots[0].id;
  clearSelection();
  state.mode='canvas';
  state.tool='background';
  state.shelf='assets';
  state.assetKind='background';
  state.category='';
  state.query='';
  state.undo=[];
  state.redo=[];
  state.zoom=1;
  state.shotFilter='';
  timelineCache.clear();
  render();
}
function selectShot(id) {
  if (!locateShot(id)) return;
  state.shotId=id;
  clearSelection();
  if (state.tool==='mask') state.tool='select';
  state.mode='canvas';
  render();
  const selected = $('timeline-track').querySelector('.shot-card.active');
  if (selected) {
    const track = $('timeline-track');
    const box = selected.getBoundingClientRect();
    const view = track.getBoundingClientRect();
    if (box.right > view.right || box.left < view.left) track.scrollLeft += box.left - view.left - 10;
  }
}
function setTool(tool) {
  state.mode='canvas';
  state.tool=tool;
  if (['background','character','prop','kit','shape','pen'].includes(tool)) {
    state.shelf='assets';
    state.assetKind=tool;
    state.category='';
    state.query='';
  }
  render();
  if (innerWidth<=790 && ['background','character','prop','kit','shape','pen'].includes(tool)) $('shelf').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function toolAction(tool) {
  switch (tool) {
    case 'text': addAsset('text'); break;
    case 'bubble': addAsset('bubble'); break;
    case 'upload': $('upload').click(); break;
    default: setTool(tool);
  }
}
function btn(action, text, glyph, cls='quiet', data='') {
  return `<button type="button" class="${cls}" data-action="${action}" ${data}>${glyph ? icon(glyph,16) : ''}${esc(text)}</button>`;
}
function ib(action, title, glyph, data='') {
  return `<button type="button" class="icon-button" data-action="${action}" title="${esc(title)}" aria-label="${esc(title)}" ${data}>${icon(glyph,16)}</button>`;
}
function inputField(title, name, value, type='text', attrs='') {
  return `<label class="field">${title}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`;
}
function longField(title,name,value,attrs='') {
  return `<label class="field full">${title}<textarea name="${name}" ${attrs}>${esc(value)}</textarea></label>`;
}
function selectField(title, name, value, choices, attrs='') {
  return `<label class="field">${title}<select name="${name}" ${attrs}>${choices.map(choice => {
    const [key, title] = Array.isArray(choice) ? choice : [choice,label(choice)];
    return `<option value="${esc(key)}"${key===value?' selected':''}>${esc(title)}</option>`;
  }).join('')}</select></label>`;
}
function sizeArtboard() {
  if (!project() || state.mode !== 'canvas') return;
  const w=project().width,h=project().height;
  const fit=Math.min((stageSpace.clientWidth-10)/w,(stageSpace.clientHeight-10)/h,1.28);
  const svg=stageViewport.querySelector('svg');
  if (!svg || fit<=0) return;
  svg.style.width=`${round(fit*state.zoom*w)}px`;
  svg.style.height=`${round(fit*state.zoom*h)}px`;
  $('zoom-label').textContent=state.zoom===1 ? 'Fit' : `${Math.round(state.zoom*100)}%`;
}
function renderCanvas() {
  const entry=current();
  if (!entry) return;
  $('shot-kicker').innerHTML=`<span class="sequence">${entry.tag}</span><span>${esc(entry.scene.title)}</span>`;
  $('shot-title').textContent=entry.shot.title;
  const layer=getLayer();
  stageViewport.classList.toggle('drawing',state.tool==='pen' || state.tool==='mask');
  stageViewport.innerHTML=shotSvg(entry.shot,project(),{interactive:true,selectedId:state.layerId,selectedIds:state.selection,guides:state.guides,skipEmbeddedFonts:true});
  sizeArtboard();
  $('stage-options').innerHTML=
    btn('guide','Guides','grid',`quiet${state.guides?' active':''}`,`aria-pressed="${state.guides}"`) +
    btn('inspect',layer ? 'Edit layer' : 'Layers','layers','quiet') +
    `<span class="frame-size">${project().width} × ${project().height}</span>`;
}
function shotCard(shot, tag, notes=false) {
  const active=shot.id===current().shot.id;
  let preview=timelineCache.get(shot.id);
  if (!preview) {
    preview=shotSvg(shot,project(),{skipEmbeddedFonts:true});
    timelineCache.set(shot.id,preview);
  }
  return `<button type="button" class="shot-card${active?' active':''}" data-action="shot" data-id="${esc(shot.id)}" draggable="true" aria-pressed="${active}" title="${esc(shot.title)}"><span class="shot-preview">${preview}<span class="shot-no">${tag}</span></span><span class="shot-caption">${esc(shot.title)}</span>${notes && shot.notes ? `<p>${esc(shot.notes)}</p>`:''}</button>`;
}
function renderTimeline() {
  const track=$('timeline-track');
  const scroll=track.scrollLeft;
  const scenes=project().scenes;
  const count=shotEntries().length;
  $('timeline-meta').textContent=`${scenes.length} ${scenes.length===1?'scene':'scenes'} / ${count} ${count===1?'shot':'shots'}`;
  track.innerHTML=scenes.map((scene,si)=>`<div class="scene-group" data-scene-drop="${esc(scene.id)}">
    <div class="scene-label"><button type="button" data-action="scene-settings" data-id="${esc(scene.id)}">${si+1}. ${esc(scene.title)}</button></div>
    <div class="scene-shots">${scene.shots.map((shot,i)=>shotCard(shot,`${si+1}.${String(i+1).padStart(2,'0')}`)).join('')}
    <button type="button" class="new-shot-tile" data-action="new-shot" data-id="${esc(scene.id)}" aria-label="Add shot to ${esc(scene.title)}">${icon('plus',17)}</button></div></div>`).join('');
  track.scrollLeft=scroll;
}
function renderAlternate() {
  const view=$('alternate-view');
  const scenes=project().scenes;
  const columns=project().customColumns || [];
  const rows=shotEntries().filter(({shot,scene,tag})=>!state.shotFilter || [tag,shot.title,scene.title,shot.location,shot.camera,shot.angle,shot.notes,...shot.layers.filter(item=>item.type==='character'&&!item.hidden).map(item=>item.name),...Object.values(shot.properties || {})].some(value=>String(value||'').toLowerCase().includes(state.shotFilter.toLowerCase())));
  if (state.mode==='board') {
    view.innerHTML=`<div class="page-header"><h1>Storyboard</h1><div class="button-row">${btn('present','Play stills','play')}${btn('draft-board','Illustrate blank shots','landscape')}${btn('new-scene','Add scene','plus','soft-button')}</div></div><div class="board-view">${scenes.map((scene,i)=>
      `<section class="board-scene" data-scene-drop="${esc(scene.id)}"><header class="board-scene-head"><span class="shot-kicker">Scene ${i+1}</span><h2>${esc(scene.title)}</h2>${ib('scene-settings','Scene settings','dots',`data-id="${esc(scene.id)}"`)}${btn('new-shot','Add shot','plus','quiet',`data-id="${esc(scene.id)}"`)}</header><div class="board-cards">${scene.shots.map((shot,j)=>shotCard(shot,`${i+1}.${String(j+1).padStart(2,'0')}`,true)).join('')}</div></section>`).join('')}</div>`;
  } else if (state.mode==='shot-list') {
    view.innerHTML=`<div class="page-header"><h1>Shot list</h1><div class="button-row">${btn('add-column','Custom property','plus')}${btn('download-csv','CSV','export','soft-button')}</div></div><form id="shot-search" class="shot-search"><input aria-label="Filter shots" name="query" value="${esc(state.shotFilter)}" placeholder="Filter shots by name, cast, or location"><button class="soft-button">Filter</button>${state.shotFilter?btn('clear-shot-filter','Clear filter'):''}</form><div class="table-scroll"><table><thead><tr><th scope="col">Shot</th><th scope="col">Name</th><th scope="col">Size</th><th scope="col">Angle</th><th scope="col">Location</th><th scope="col">Seconds</th><th scope="col">Cast</th>${columns.map(column=>`<th scope="col">${esc(column.name)}</th>`).join('')}</tr></thead><tbody>${rows.map(({shot,tag})=>{
      const attr=(field)=>`aria-label="${esc(field)} for shot ${tag}" data-edit-shot="${esc(shot.id)}" data-field="${field}"`;
      const select=(field,choices)=>`<select ${attr(field)}>${[...new Set([shot[field],...choices])].map(choice=>`<option${choice===shot[field]?' selected':''}>${esc(choice)}</option>`).join('')}</select>`;
      return `<tr><td><button class="quiet" data-action="shot" data-id="${esc(shot.id)}">${tag}</button></td><td><input ${attr('title')} value="${esc(shot.title)}"></td><td>${select('camera',cameraTypes)}</td><td>${select('angle',angles)}</td><td><input ${attr('location')} value="${esc(shot.location||'')}"></td><td><input ${attr('duration')} type="number" step=".5" min=".5" max="120" value="${shot.duration}"></td><td>${esc([...new Set(shot.layers.filter(item=>item.type==='character'&&!item.hidden).map(item=>item.name))].join(', ')) || '—'}</td>${columns.map(column=>`<td><input ${attr('property')} data-column="${esc(column.id)}" aria-label="${esc(column.name)} for ${tag}" value="${esc(shot.properties?.[column.id])}" maxlength="400"></td>`).join('')}</tr>`;
    }).join('')}</tbody></table></div>`;
  } else if (state.mode==='bible') {
    view.innerHTML=bibleWorkspace(project());
  } else if (state.mode==='script') {
    view.innerHTML=scriptWorkspace(project());
  } else if (state.mode==='video') {
    if (videoMount) {videoMount.refresh();return;}
    if (requestedVideo) return;
    view.innerHTML='<p class="empty">Opening the video timeline…</p>';
    requestedVideo=import('./timeline.js').then(({mountVideoEditor})=>{
      if (state.mode==='video') videoMount=mountVideoEditor(view,{getProject:project,commit,toast,saveFile,initialShotId:state.shotId,initialPanel:state.videoPanel,
        onCustomAnimation:({shotId,layerId})=>showCustomAnimation(shotId,layerId),onSceneExport:(shotId)=>showSceneExport(locateShot(shotId)?.scene.id,shotId)});
    }).catch(()=>{if (state.mode==='video') view.innerHTML='<p class="empty">The video timeline could not open. Reload to try again.</p>';}).finally(()=>{requestedVideo=null;});
  }
}
function lists(kind) {
  const sources=[project(),...state.projects.filter(item=>item!==project())];
  const custom=new Map();
  if (kind==='background' || kind==='character') for (const source of sources) {
    for (const item of source.media || []) if (item.kind===kind && !custom.has(item.id)) {
      custom.set(item.id,{...item,category:source===project()?'Project uploads':'Other project uploads',tags:`uploaded custom ${source.title}`});
    }
  }
  switch(kind) {
    case 'character': {
      const saved=sources.flatMap(item=>(item.cast || []).map(cast=>({...custom.get(cast.asset),...cast,category:item===project()?'Saved cast':'Other storyboards',tags:`saved cast ${item.title}`})));
      return [...custom.values(),...saved,...characters];
    }
    case 'background': return [...custom.values(),...backgrounds];
    case 'prop': return props;
    case 'kit': return kits;
    default: return [];
  }
}

function getMedia(id,kind) {
  return findCustomAsset(project(),id,kind) || state.projects.map(board=>findCustomAsset(board,id,kind)).find(Boolean);
}

function canStoreMedia(media, incoming) {
  const retained=media.filter(item=>!incoming.some(asset=>asset.id===item.id));
  const items=[...retained,...incoming];
  const cost=items.reduce((sum,asset)=>sum+asset.src.length+(asset.mouthSrc?.length || 0)+(asset.thumb?.length || 0),0);
  if (items.length > customMediaLimits.maxAssets || cost>customMediaLimits.maxEncodedLength) {
    toast('This storyboard’s uploaded art storage is full. Use smaller images or a separate project.');
    return false;
  }
  return true;
}

function storeMedia(item) {
  const media=project().media ||= [];
  const index=media.findIndex(asset=>asset.id===item.id);
  if (index===-1) media.push(clone(item));
  else media[index]=clone(item);
}
function shelfItems() {
  const kind=state.assetKind;
  const assets=lists(kind);
  const query=state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches=assets.filter(asset=>(!state.category || asset.category===state.category) && (!state.favoritesOnly || favorites.has(asset.id)) &&
    query.every(word=>`${asset.name} ${asset.category} ${asset.tags || ''}`.toLowerCase().includes(word)));
  return {assets,matches};
}
function renderAssetContent() {
  const kind=state.assetKind;
  const {assets,matches}=shelfItems();
  const total=$('asset-count');
  if (total) total.textContent=`${matches.length===assets.length ? matches.length : `${matches.length} of ${assets.length}`} ${kind==='kit'?'sets':'assets'}`;
  if (kind==='pen') {
    $('shelf-content').innerHTML=`<div class="properties"><h3>Brush</h3>${inputField('Ink color','penColor',state.pen,'color','data-pen')}${inputField('Thickness','penSize',state.penSize,'number','min="1" max="50" data-pen')}<p class="small-meta">Drag on the canvas to draw.</p></div>`;
    return;
  }
  if (kind==='shape') {
    $('shelf-content').innerHTML=`<div class="asset-actions">${shapeTypes.map(([id,name])=>btn('add-art',name,'shapes','soft-button',`data-id="${id}"`)).join('')}</div>`;
    return;
  }
  if (!matches.length) {
    $('shelf-content').innerHTML='<p class="empty">No assets match. Try another search or category.</p>';
    return;
  }
  $('shelf-content').innerHTML=`<div class="asset-grid">${matches.map(asset=>{
    const selected=kind==='background' && (current().shot.backgroundAsset || current().shot.background)===asset.id;
    const art=kind==='kit' ? assetSvg(backgrounds.find(bg=>bg.id===asset.background) || backgrounds[0],'background') : assetSvg(asset,kind);
    const favorite=favorites.has(asset.id);
    return `<div class="asset-shell"><button type="button" title="${esc(kind==='background'?`Set backdrop: ${asset.name}`:`Add ${asset.name}`)}" class="asset-card${selected?' selected':''}" data-action="add-art" data-id="${esc(asset.id)}">
    <span class="asset-thumb ${['background','kit'].includes(kind)?'bg':kind}">${art}${selected?`<span class="asset-check">${icon('check',16)}</span>`:''}</span><span class="asset-name">${esc(asset.name)}</span></button><button type="button" class="asset-favorite${favorite?' active':''}" data-action="favorite" data-id="${esc(asset.id)}" aria-label="${favorite?'Remove from favorites':'Add to favorites'}: ${esc(asset.name)}" aria-pressed="${favorite}">${icon('star',15)}</button></div>`;
  }).join('')}</div>`;
}
function inspector() {
  const shot=current().shot;
  const layer=getLayer();
  const selected=chosenLayers();
  const backdrop=shot.backgroundAsset && getMedia(shot.backgroundAsset,'background');
  let properties='';
  if (selected.length>1) {
    properties=`<div class="properties"><h3>${selected.length} layers selected</h3><div class="button-row">${btn('group-layers','Group','layers')}${btn('ungroup-layers','Ungroup','board')}${btn('clone-layer','Duplicate','clone')}${btn('delete-layer','Delete','trash')}</div>
    <div class="button-row">${btn('align-left','Align left',null)}${btn('align-center','Center horizontally',null)}${btn('align-middle','Center vertically',null)}</div></div>`;
  } else if (layer) {
    const attr=(key)=>`data-layer-edit="${key}"`;
    const defaults=characters.find(character=>character.id===layer.asset)?.colors || {};
    const colorField=(title,key,fallback)=>{
      const color=layer.options?.[key] || layer[key] || defaults[key];
      return inputField(title,key,/^#[0-9a-f]{6}/i.test(color) ? color.slice(0,7) : fallback,'color',attr(key));
    };
    const number=(title,key,value,extra='')=>inputField(title,key,value,'number',`${extra} ${attr(key)}`);
    const textStyles=selectField('Typeface','font',layer.font || 'sans',[['sans','Sans serif'],['serif','Serif'],['mono','Monospace'],['rounded','Rounded'],...(project().fonts || []).map(font=>[font.id,font.name])],attr('font'))+btn('font-upload','Upload font','upload');
    const customCharacter=layer.type==='character' && getMedia(layer.asset,'character');
    const species=characters.find(character=>character.id===layer.asset)?.kind;
    const characterFields=customCharacter?'':Object.entries(characterOptionLists).filter(([key])=>species!=='creature' || ['pose','expression'].includes(key)).map(([key,choices])=>
      selectField(characterOptionLabels[key],key,layer.options?.[key] || choices[0],choices,attr(key))).join('');
    const typeFields = {
      character:characterFields+(species==='creature'||customCharacter?'':colorField('Skin tone','skin','#b87964')+colorField('Clothing','outfit','#bf8a39')+colorField('Hair','hair','#302235')),
      text:longField('Text','text',layer.text,attr('text')) + number('Text size','fontSize',layer.fontSize,'min="6" max="160"')+colorField('Text color','color','#29213e')+textStyles+selectField('Alignment','align',layer.align || 'left',['left','center','right'],attr('align')),
      bubble:longField('Dialogue','text',layer.text,attr('text'))+selectField('Style','style',layer.style,['speech','thought','caption'],attr('style'))+number('Text size','fontSize',layer.fontSize,'min="6" max="160"')+colorField('Fill','fill','#fff7ef')+colorField('Text color','color','#29213e')+textStyles,
      image:number('Brightness %','brightness',layer.brightness ?? 100,'min="20" max="200"')+number('Exposure','exposure',layer.exposure ?? 0,'min="-100" max="100"')+number('Contrast %','contrast',layer.contrast ?? 100,'min="0" max="200"')+number('Saturation %','saturation',layer.saturation ?? 100,'min="0" max="200"')+number('Crop zoom %','crop',layer.crop ?? 100,'min="100" max="300"')+number('Crop X','cropX',layer.cropX ?? 0,'min="-100" max="100"')+number('Crop Y','cropY',layer.cropY ?? 0,'min="-100" max="100"')+selectField('Black and white','grayscale',layer.grayscale?'on':'off',['off','on'],attr('grayscale')),
      shape:selectField('Shape','shape',layer.shape,shapeTypes,attr('shape'))+colorField('Fill','fill','#c9b9ff')+colorField('Stroke','stroke','#29213e')+number('Stroke width','widthPx',layer.widthPx || 4,'min="1" max="50"'),
      drawing:colorField('Ink','stroke','#29213e')+number('Thickness','widthPx',layer.widthPx || 4,'min="1" max="50"')
    };
    properties=`<div class="properties"><div class="panel-head"><h3>Selected layer</h3>${ib('delete-layer','Delete layer','trash')}</div><div class="field-grid">
      <div class="full">${inputField('Name','name',layer.name,'text',`${attr('name')} maxlength="100"`)}</div>
      ${typeFields[layer.type] || ''}
      ${number('X','x',round(layer.x),'step=".1"')}${number('Y','y',round(layer.y),'step=".1"')}
      ${number('Width','width',round(layer.width),'min="8" step=".1"')}${number('Height','height',round(layer.height),'min="8" step=".1"')}
      ${number('Angle','rotation',round(layer.rotation||0),'step="1"')}${number('Opacity %','opacity',Math.round((layer.opacity ?? 1)*100),'min="0" max="100"')}
      </div><div class="button-row">${ib('layer-up','Raise layer','arrowUp')}${ib('layer-down','Lower layer','arrowDown')}${ib('flip-layer','Flip horizontally','flip')}${ib('clone-layer','Duplicate layer','clone')}${layer.type==='character'?btn('save-cast','Save to cast','star','soft-button'):''}</div>
      ${layer.type==='image'&&!layer.locked?`<div class="button-row">${btn('mask-mode',state.tool==='mask'?'Finish erasing':'Erase image area','pen','soft-button')}${layer.erasures?.length?btn('clear-mask','Restore erased areas','undo'):''}</div>${state.tool==='mask'?'<p class="small-meta">Drag over the selected image to erase.</p>':''}`:''}
      <div class="button-row">${layer.type==='bubble'?btn('speak-bubble','Speak in Timeline','play','soft-button'):''}${btn('custom-animation','Custom animation','film','soft-button')}</div>
      ${customCharacter?`<div class="button-row">${btn('upload-mouth',customCharacter.mouthSrc?'Replace open-mouth image':'Upload open-mouth image','upload')}${customCharacter.mouthSrc?btn('remove-mouth','Remove mouth image','trash'):''}</div><p class="small-meta">A matching open-mouth image lets this character change expression while speaking.</p>`:''}</div>`;
  } else {
    properties=`<div class="properties"><div class="panel-head"><h3>Backdrop</h3>${shot.background!=='blank'||backdrop?ib('clear-background','Remove backdrop artwork','trash'):''}</div>
      ${btn('upload-background','Upload background','upload','soft-button')}${backdrop?selectField('Image fit','background-fit',shot.backgroundFit || backdrop.fit || 'cover',[['cover','Fill canvas'],['contain','Show whole image']],'data-background-fit'):''}
      <div class="alt-color">${colorSwatches.map(color=>`<button type="button" title="Set background ${color}" aria-label="Set background ${color}" class="swatch" data-action="background-color" data-id="${color}" style="background:${color}"></button>`).join('')}</div>
      ${inputField('Custom color','canvas-color',shot.color,'color','data-canvas-color')}${selectField('Shot look','shot-look',shot.look || '',[['','Use project look'],...looks],'data-shot-look')}${btn('reuse-elements','Reuse from projects','collection')}</div>`;
  }
  return properties+`<div class="layer-panel"><div class="panel-head"><h3>Layers</h3><span class="small-meta">${shot.layers.length}</span></div>${shot.layers.length>1?'<p class="small-meta">Shift-click to select multiple layers.</p>':''}<div class="layer-list">${[...shot.layers].reverse().map(item=>`<div class="layer-row${item.id===state.layerId || state.selection.has(item.id)?' active':''}"><button type="button" data-action="select-layer" data-id="${esc(item.id)}" title="${esc(item.name)}">${icon(layerIcons[item.type],15)}<span>${item.group?'↳ ':''}${esc(item.name)}</span></button>
    ${ib('hide-layer',item.hidden?'Show layer':'Hide layer',item.hidden?'eyeOff':'eye',`data-id="${esc(item.id)}"`)}${ib('lock-layer',item.locked?'Unlock layer':'Lock layer',item.locked?'lock':'unlock',`data-id="${esc(item.id)}"`)}</div>`).join('') || '<p class="small-meta">Add an asset to start layering this shot.</p>'}</div></div>`;
}
function renderShelf() {
  const assets=state.shelf==='assets';
  const kind=state.assetKind;
  $('shelf-head').innerHTML=`<div class="shelf-head"><h2>${assets?'Art library':'Inspector'}</h2><div class="shelf-switch" aria-label="Sidebar view">${btn('assets','Library',null,assets?'active':'')}${btn('inspect','Layers',null,assets?'':'active')}</div></div>`;
  const content=$('shelf-content');
  if (!assets) {
    $('shelf-controls').replaceChildren();
    const scroll=content.scrollTop;
    content.innerHTML=inspector();
    content.scrollTop=scroll;
    shelfSignature='';
    return;
  }
  const signature=JSON.stringify([kind,state.query,state.category,kind==='background' ? current().shot.backgroundAsset || current().shot.background : null,kind==='character'?state.projects.map(item=>item.cast):null,['character','background'].includes(kind)?state.projects.map(item=>[item.id,item.media?.map(asset=>asset.id)]):null,state.pen,state.penSize,state.favoritesOnly]);
  if (signature===shelfSignature) return;
  const assetsInKind=lists(kind);
  const categories=[...new Set(assetsInKind.map(asset=>asset.category))].sort();
  const controls=['pen','shape'].includes(kind) ? '' : `<label class="search-wrap">${icon('search',16)}<input id="asset-query" aria-label="Search illustrations" type="search" placeholder="Search illustrations…" value="${esc(state.query)}"></label>`;
  $('shelf-controls').innerHTML=`<div class="shelf-controls">${controls}
    <div class="asset-tabs" aria-label="Asset types">${assetTabs.map(([id,title])=>btn('asset-tab',title,null,`asset-tab${kind===id?' active':''}`,`data-id="${id}" aria-pressed="${kind===id}"`)).join('')}</div>
    ${kind==='background'?btn('upload-background','Upload background','upload','soft-button'):kind==='character'?btn('upload-character','Upload character','upload','soft-button'):''}
    ${assetsInKind.length ? `<div class="category-row"><select class="category-select" id="asset-category" aria-label="Filter by collection"><option value="">All collections</option>${categories.map(category=>`<option${category===state.category?' selected':''}>${esc(category)}</option>`).join('')}</select><span id="asset-count"></span>${btn('favorite-filter','', 'star',`icon-button${state.favoritesOnly?' active':''}`,`title="Favorite assets" aria-label="Favorite assets" aria-pressed="${state.favoritesOnly}"`)}</div>`:''}</div>`;
  renderAssetContent();
  if (!shelfSignature || !shelfSignature.startsWith(`["${kind}"`)) content.scrollTop=0;
  shelfSignature=signature;
}
function render({preserveAssets=false}={}) {
  if (!project()) return;
  $('project-name').innerHTML=`<span>${esc(project().title)}</span>${icon('down',14)}`;
  document.title=`${project().title} · Panelcraft Studio`;
  $('toolrail-main').innerHTML=rails.map(entry=>entry ? `<button type="button" class="rail-button${state.tool===entry[0] && state.mode==='canvas'?' active':''}" data-action="tool" data-id="${entry[0]}" title="${entry[2]} (${entry[3]})">${icon(entry[1],19)}<span>${entry[2]}</span></button>`:'<div class="rail-separator"></div>').join('');
  for (const direction of ['undo','redo']) document.querySelector(`.rail-bottom [data-action="${direction}"]`).disabled=!state[direction].length;
  $('mode-switch').innerHTML=modes.map(([mode,glyph,title])=>btn('mode',title,glyph,`mode-button${state.mode===mode?' active':''}`,`data-id="${mode}" aria-pressed="${state.mode===mode}"`)).join('');
  $('timeline-button').setAttribute('aria-pressed',String(state.mode==='video'));
  $('edit-view').hidden=state.mode!=='canvas';
  $('alternate-view').hidden=state.mode==='canvas';
  if (state.mode!=='video' && videoMount) {videoMount.destroy();videoMount=null;}
  workspace.classList.toggle('wide-mode',['video','script','shot-list','bible'].includes(state.mode));
  timelineCache.clear();
  if (state.mode==='canvas') {
    renderCanvas();
    renderTimeline();
  } else {
    renderAlternate();
  }
  if (!preserveAssets) renderShelf();
}

function makeLayer(type,assetId='') {
  const {width:w,height:h}=project();
  const entries=lists(type);
  const asset=entries.find(item=>item.id===assetId);
  const layer={id:uid(),type,name:asset?.name || {bubble:'Dialogue',text:'Text',image:'Image',shape:'Shape',drawing:'Drawing'}[type] || 'Layer',
    x:w*.5,y:h*.55,width:Math.min(w*.24,h*.4),height:h*.32,rotation:0,opacity:1,hidden:false,locked:false};
  if (type==='character') {
    const uploaded=getMedia(asset?.asset || assetId,'character');
    const aspect=uploaded?uploaded.width/uploaded.height:220/340;
    layer.height=Math.min(h*.68,w*.72/aspect);
    layer.width=layer.height*aspect;
    layer.y=h-layer.height*.52;
    layer.asset=asset?.asset || assetId;
    layer.options=clone(asset?.options || {});
  }
  if (type==='prop') { layer.height=layer.width; layer.asset=assetId; }
  if (type==='text' || type==='bubble') {
    const bubble=type==='bubble';
    Object.assign(layer,{width:w*(bubble?.34:.44),height:h*(bubble?.21:.17),fontSize:Math.max(18,Math.round(h*.049)),
      text:bubble?'Write dialogue…':'Add your text',color:'#29213e',fill:'#fff7ef',style:'speech'});
    layer.y=h*(bubble?.24:.44);
  }
  if (type==='shape') Object.assign(layer,{shape:assetId || 'rect',name:shapeTypes.find(([key])=>key===assetId)?.[1] || 'Shape',fill:'#c9b9ff',stroke:'#322649',widthPx:4});
  return layer;
}
function addAsset(type, asset, data={}) {
  if (type==='background') {
    const custom=getMedia(asset,'background');
    if (custom && !canStoreMedia(project().media || [],[custom])) return;
    const shot=current().shot;
    if ((shot.backgroundAsset || shot.background)!==asset) commit(()=>{
      if (custom && !findCustomAsset(project(),asset,'background')) storeMedia(custom);
      shot.background=custom?'blank':asset;
      shot.backgroundAsset=custom?.id;
      shot.backgroundFit=undefined;
    });
    return;
  }
  if (type==='kit') {
    const kit=kits.find(item=>item.id===asset);
    if (kit) openDialog('Apply set',`<p>Add the illustrated backdrop and editable objects from <strong>${esc(kit.name)}</strong> to this shot.</p>`,
      btn('close','Cancel')+btn('apply-kit','Apply set','check','primary',`data-id="${esc(kit.id)}"`));
    return;
  }
  const layer={...makeLayer(type,asset),...data};
  const custom=type==='character'?getMedia(layer.asset,'character'):null;
  if (custom && !canStoreMedia(project().media || [],[custom])) return;
  commit(()=>{
    if (custom && !findCustomAsset(project(),custom.id,'character')) storeMedia(custom);
    current().shot.layers.push(layer);
    state.selection.clear();
    state.layerId=layer.id;
    state.mode='canvas';
    state.tool='select';
    if (!['character','prop'].includes(type)) state.shelf='inspector';
  });
}
function applyKit(kit) {
  if (!kit) return;
  commit(()=>{
    const {shot}=current(), {width,height}=project();
    shot.background=kit.background;
    shot.backgroundAsset=undefined;
    shot.backgroundFit=undefined;
    for (const [type,asset,x,y] of kit.assets) {
      shot.layers.push({...makeLayer(type,asset),x:x*width,y:y*height});
    }
    state.layerId='';
  });
  dialog.close();
}
function newShotIn(scene, duplicate) {
  if (!scene) return;
  const shot=duplicate ? {...clone(duplicate),id:uid(),title:`${duplicate.title} copy`,layers:duplicate.layers.map(layer=>({...clone(layer),id:uid()}))} : newShot(`Shot ${scene.shots.length+1}`);
  commit(()=>{
    const index=duplicate ? scene.shots.indexOf(duplicate)+1 : scene.shots.length;
    scene.shots.splice(index,0,shot);
    state.shotId=shot.id;
    state.layerId='';
  });
  if (state.mode==='canvas') selectShot(shot.id);
}
function changeLayerOrder(direction) {
  const layer=getLayer();
  const layers=current().shot.layers;
  if (!layer || layer.locked) return;
  const position=layers.indexOf(layer), next=position+direction;
  if (next<0 || next>=layers.length) return;
  commit(()=>{ [layers[position],layers[next]]=[layers[next],layers[position]]; });
}
function cloneLayer() {
  const selected=chosenLayers();
  if (selected.length) pasteLayers(selected);
}
function pasteLayers(source) {
  if (!source?.length) return;
  const groups=new Map();
  const additions=source.map(layer=>{
    if (layer.group && !groups.has(layer.group)) groups.set(layer.group,uid());
    return {...clone(layer),id:uid(),group:groups.get(layer.group)||'',x:layer.x+18,y:layer.y+18,locked:false};
  });
  const media=new Map(additions.filter(layer=>layer.type==='character').map(layer=>[layer.asset,getMedia(layer.asset,'character')]));
  const shared=[...media.values()].filter(Boolean);
  if (!canStoreMedia(project().media || [],shared)) return;
  commit(()=>{
    for (const item of shared) if (!findCustomAsset(project(),item.id,'character')) storeMedia(item);
    current().shot.layers.push(...additions);
    state.mode='canvas';state.shelf='inspector';state.tool='select';
    state.layerId=additions.at(-1).id;
    state.selection=new Set(additions.map(layer=>layer.id));
  });
}
function changeLayer(key,value) {
  const layer=getLayer();
  if (!layer || layer.locked) return;
  if (key in characterOptionLists || ['skin','outfit','hair'].includes(key)) {
    commit(()=>{
      layer.options ||= {};
      layer.options[key]=value;
    });
    return;
  }
  const positive=['width','height','fontSize','widthPx'];
  if (positive.includes(key)) value=bounded(value,key==='fontSize'?6:key==='widthPx'?1:8,key==='fontSize'?160:key==='widthPx'?50:10000,layer[key]);
  if (['x','y','rotation'].includes(key)) value=bounded(value,-10000,10000,layer[key]);
  const ranges={brightness:[20,200,100],contrast:[0,200,100],saturation:[0,200,100],exposure:[-100,100,0],crop:[100,300,100],cropX:[-100,100,0],cropY:[-100,100,0]};
  if (ranges[key]) value=bounded(value,...ranges[key]);
  if (key==='grayscale') value=value==='on';
  if (key==='opacity') value=bounded(value,0,100,100)/100;
  if (key==='name') value=value.trim() || 'Layer';
  if (key==='text') value=value.slice(0,3500);
  if (layer[key]!==value) commit(()=>{ layer[key]=value; });
}
function bounded(value,min,max,fallback) {
  if (String(value).trim()==='' || !Number.isFinite(Number(value))) return fallback;
  return Math.min(max,Math.max(min,Number(value)));
}

function openDialog(title, body, foot='', options={}) {
  clearPlayback();
  dialog.classList.toggle('play-dialog',Boolean(options.player));
  dialog.innerHTML=`<form method="dialog"><header class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${ib('close','Close','close')}</header><div class="dialog-body">${body}</div>${foot? `<footer class="dialog-foot">${foot}</footer>`:''}</form>`;
  dialog.setAttribute('aria-labelledby','dialog-title');
  if (!dialog.open) dialog.showModal();
}
function formData() { return new FormData(dialog.querySelector('form')); }
function projectList() {
  openDialog('Your storyboards',`<div class="dialog-list">${state.projects.map(item=>{
    const shots=item.scenes.reduce((count,scene)=>count+scene.shots.length,0);
    return `<button type="button" class="dialog-item" data-action="open-project" data-id="${esc(item.id)}">${icon('folder',19)}<span class="item-copy"><strong>${esc(item.title)}</strong><small>${item.scenes.length} scenes · ${shots} shots</small></span>${icon(item.id===state.active?'check':'chevron',17)}</button>`;
  }).join('')}</div>`,btn('live-room','Live room','figure')+btn('portfolio','Portfolio','board')+btn('open-demo','New demo','film')+btn('import','Import project','upload')+btn('ideas','Draft from idea','pen')+btn('script-import','Import script','script')+btn('new-project','New storyboard','plus','primary'));
}
function projectSettings(isNew=false) {
  openDialog(isNew?'New storyboard':'Project settings',`<div class="field-grid">
    <div class="full">${inputField('Project name','title',isNew?'Untitled storyboard':project().title,'text','required maxlength="120"')}</div>
    <div class="full">${selectField('Canvas format','format',isNew?'960×540':`${project().width}×${project().height}`,[[`${project().width}×${project().height}`,`Current (${project().width} × ${project().height})`],...Object.entries(formatOptions)].filter(([key],i)=>i!==0 || !(key in formatOptions)))}</div>
    <div class="full">${selectField('Project look','look',isNew?'original':project().look || 'original',looks)}</div></div>`,
    (isNew?'':btn('remove-project-confirm','Delete project','trash','quiet danger')) +
    btn('close','Cancel') + `<button type="submit" data-submit="${isNew?'create-project':'update-project'}" class="primary">${isNew?'Create storyboard':'Save project settings'}</button>`);
}
function shotSettings() {
  const {shot}=current();
  openDialog('Shot details',`<div class="field-grid"><div class="full">${inputField('Name','title',shot.title,'text','required maxlength="120"')}</div>
    ${selectField('Shot size','camera',shot.camera,[...new Set([shot.camera,...cameraTypes])])}
    ${selectField('Camera angle','angle',shot.angle,[...new Set([shot.angle,...angles])])}
    ${inputField('Location','location',shot.location || '','text','maxlength="120"')}${inputField('Duration (seconds)','duration',shot.duration,'number','step=".5" min=".5" max="120" required')}
    ${longField('Action','notes',shot.notes,'maxlength="6000"')}${longField('Dialogue','dialogue',shot.dialogue,'maxlength="6000"')}</div>
    <div class="button-row">${btn('shot-earlier','Move earlier','arrowUp')}${btn('shot-later','Move later','arrowDown')}</div>`,
    btn('remove-shot-confirm','Delete','trash','quiet danger')+btn('clone-shot','Duplicate','clone')+`<button class="primary" type="submit" data-submit="update-shot">Save shot</button>`);
}
function sceneSettings(id) {
  const scenes=project().scenes;
  const scene=scenes.find(item=>item.id===id);
  if (!scene) return;
  const meta=`data-id="${esc(id)}"`;
  openDialog('Scene settings',inputField('Scene name','title',scene.title,'text','required maxlength="120"')+`<div class="button-row">
    ${btn('scene-earlier','Move earlier','arrowUp','quiet',meta)}${btn('scene-later','Move later','arrowDown','quiet',meta)}</div>`,
    btn('remove-scene-confirm','Delete scene','trash','quiet danger',meta)+btn('scene-export','Export scene','export','soft-button',meta)+`<button class="primary" type="submit" data-submit="update-scene" ${meta}>Save scene</button>`);
}
function showExport() {
  const count=shotEntries().length;
  const items=[
    ['scene-export','film','Export scene','Save a scene as MP4 or export a frame, contact sheet, or image sequence as PNG or JPG.'],
    ['download-png','landscape','PNG frame','Download the current shot as a high-resolution image.'],
    ...(typeof navigator.share==='function' && typeof navigator.canShare==='function' ? [['download-native-share','export','Share frame to an app','Open your device’s share menu for the current shot.']] : []),
    ['download-svg','shapes','SVG frame','Download the current shot as a vector image.'],
    ['download-pdf','script','Storyboard PDF',`Export all ${count} shots with camera details, action and dialogue.`],
    ['download-pptx','board','Storyboard PowerPoint','Create a presentation with one illustrated shot per slide and editable notes.'],
    ['download-zip','film','PNG sequence (ZIP)','Download numbered shots at double resolution.'],
    ['open-video-export','film','Animated video','Open the Timeline to preview and export motion, dialogue, and mixed audio.'],
    ...(animaticFormat() ? [['download-animatic','play','Silent animatic (hard cuts)','Record a quick silent video from the still storyboard frames.']] : []),
    ['download-csv','list','Shot list (CSV)','Export shot names, locations, camera settings and timing.'],
    ['download-json','collection','Project backup (JSON)','Keep a copy you can edit again in Panelcraft.']
  ];
  openDialog('Export storyboard',`<div class="dialog-list">${items.map(([action,glyph,title,detail])=>`<button type="button" class="dialog-item" data-action="${action}">${icon(glyph,20)}<span class="item-copy"><strong>${title}</strong><small>${detail}</small></span>${icon('export',16)}</button>`).join('')}</div>`);
}
function pngBlob(canvas) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('This frame could not be saved.')),'image/png'));
}

function sceneExportFields(preferredShot='') {
  const form=$('scene-export-form');
  if (!form) return;
  const scene=project().scenes.find(item=>item.id===form.querySelector('#export-scene-id').value);
  const format=form.querySelector('#export-scene-format').value;
  const layout=form.querySelector('#export-scene-layout').value;
  const shotSelect=form.querySelector('#export-scene-shot');
  const chosen=preferredShot || shotSelect.value;
  const shots=scene?.shots || [];
  if (shotSelect.dataset.scene!==scene?.id) {
    shotSelect.innerHTML=shots.map((shot,index)=>`<option value="${esc(shot.id)}">${index+1}. ${esc(shot.title)}</option>`).join('');
    shotSelect.dataset.scene=scene?.id || '';
  }
  if (shots.some(shot=>shot.id===chosen)) shotSelect.value=chosen;
  const shot=shots.find(item=>item.id===shotSelect.value);
  const time=form.querySelector('#export-scene-time');
  time.max=shot?.duration || 0;
  if (Number(time.value)>Number(time.max)) time.value=time.max;
  const still=format!=='mp4';
  const single=still && layout==='frame';
  form.querySelector('#export-scene-still').hidden=!still;
  form.querySelector('#export-scene-frame').hidden=!single;
  form.querySelector('#export-scene-layout').disabled=!still;
  shotSelect.disabled=!single;time.disabled=!single;
  const description=form.querySelector('#export-scene-description');
  description.textContent=format==='mp4'?'Export all shots in the selected scene with motion, transitions, and audio.':layout==='sequence'?'Download a ZIP with one image per shot.':layout==='contact'?'Download one image with all the shots arranged in a grid.':'Export one shot at the chosen time.';
  if (format==='mp4' && scene) void import('./timeline.js').then(({sceneMp4Supported})=>{
    if (description.isConnected && form.querySelector('#export-scene-format').value==='mp4' && form.querySelector('#export-scene-id').value===scene.id && !sceneMp4Supported(project(),scene.id)) {
      description.textContent='MP4 export needs a browser with an MP4 recorder. PNG and JPG remain available here.';
    }
  }).catch(()=>{});
}

function showSceneExport(sceneId=current().scene.id,shotId=current().shot.id,format='mp4') {
  const board=project();
  const scenes=board.scenes.map((scene,index)=>`<option value="${esc(scene.id)}"${scene.id===sceneId?' selected':''}>${index+1}. ${esc(scene.title)}</option>`).join('');
  openDialog('Export scene',`<div id="scene-export-form" class="field-grid">
    <label class="field full">Scene<select name="scene" id="export-scene-id">${scenes}</select></label>
    <label class="field full">Format<select name="format" id="export-scene-format">${[['mp4','MP4 video'],['png','PNG image'],['jpg','JPG image']].map(([id,title])=>`<option value="${id}"${id===format?' selected':''}>${title}</option>`).join('')}</select></label>
    <div id="export-scene-still" class="field-grid full">
      <label class="field full">Image layout<select name="layout" id="export-scene-layout"><option value="frame">Single shot</option><option value="contact">Contact sheet</option><option value="sequence">Image sequence (ZIP)</option></select></label>
      <div id="export-scene-frame" class="field-grid full"><label class="field">Shot<select name="shot" id="export-scene-shot"></select></label><label class="field">Time in shot (seconds)<input name="time" id="export-scene-time" type="number" value="0" min="0" step="any"></label></div>
    </div><p id="export-scene-description" class="full" aria-live="polite"></p></div>`,
  btn('close','Cancel')+'<button class="primary" type="submit" data-submit="download-scene">Download scene</button>');
  sceneExportFields(shotId);
}

async function downloadScene(data) {
  if (videoExport) return;
  const projectSnapshot=clone(project());
  const scene=projectSnapshot.scenes.find(item=>item.id===data.get('scene'));
  if (!scene?.shots.length) return toast('Choose a scene with a shot to export.');
  const format=String(data.get('format'));
  const controller=new AbortController();
  videoExport=controller;
  openDialog('Exporting scene','<p id="video-progress" role="status">Preparing the scene…</p>',btn('cancel-video','Cancel export'));
  const status=(message)=>{const node=$('video-progress');if(node) node.textContent=message;};
  try {
    let file;
    if (format==='mp4') {
      const {exportSceneMp4}=await import('./timeline.js');
      const blob=await exportSceneMp4(projectSnapshot,scene.id,{signal:controller.signal,onProgress:progress=>status(typeof progress==='string'?progress:`Recording scene… ${Math.round(progress)}%`)});
      file={blob,filename:`${fileSlug(projectSnapshot.title)}-${fileSlug(scene.title)}.mp4`};
    } else {
      const {exportSceneImages}=await import('./scene-export.js');
      file=await exportSceneImages(projectSnapshot,scene.id,{format,layout:String(data.get('layout')),shotId:data.get('shot'),time:Number(data.get('time')),
        signal:controller.signal,onProgress:progress=>status(`Drawing frames… ${Math.round(progress*100)}%`)});
    }
    controller.signal.throwIfAborted();
    saveFile(file.blob,file.filename);
    if ($('video-progress')) dialog.close();
    toast('Scene downloaded');
  } catch(error) {
    if (error.name==='AbortError') toast('Export canceled');
    else {showSceneExport(scene.id,data.get('shot'),format);toast(error.message || 'Could not export the scene.');}
  } finally {if(videoExport===controller) videoExport=null;}
}

async function download(action,button) {
  const board=clone(project());
  const activeId=current().shot.id;
  const shots=board.scenes.flatMap((scene,sceneIndex)=>scene.shots.map((shot,index)=>({scene,shot,tag:`${sceneIndex+1}-${String(index+1).padStart(2,'0')}`})));
  const entry=shots.find(({shot})=>shot.id===activeId);
  const base=fileSlug(board.title);
  const canvas=(shot,scale)=>svgToCanvas(shotSvg(shot,board),board.width,board.height,scale);
  if (button) button.disabled=true;
  try {
    if (action==='download-native-share') {
      const png=await pngBlob(await canvas(entry.shot,2));
      const files=[new File([png],`${base}-${entry.tag}.png`,{type:'image/png'})];
      if (!navigator.canShare({files})) throw new Error('This device cannot share PNG files. Download the frame to share it.');
      await navigator.share({files,title:entry.shot.title});
      toast('Share menu closed');
      return;
    } else if (action==='download-png') {
      saveFile(await pngBlob(await canvas(entry.shot,2)),`${base}-${entry.tag}.png`);
    } else if (action==='download-svg') {
      saveFile(new Blob([shotSvg(entry.shot,board)],{type:'image/svg+xml'}),`${base}-${entry.tag}.svg`);
    } else if (action==='download-pdf') {
      toast('Preparing storyboard PDF…');
      const pages=[];
      for (const {scene,shot,tag} of shots) pages.push({canvas:await canvas(shot,1),
        title:`${tag.replace('-','.')}  ${shot.title}`,notes:shot.notes,dialogue:shot.dialogue,
        meta:`${board.title} / ${scene.title} / ${shot.camera} / ${shot.angle} / ${shot.duration}s`});
      saveFile(await makeStoryboardPdf(pages),`${base}.pdf`);
    } else if (action==='download-pptx') {
      toast('Preparing PowerPoint…');
      const {makeStoryboardDeck}=await import('./deck.js');
      saveFile(await makeStoryboardDeck(board),`${base}.pptx`);
    } else if (action==='download-zip') {
      toast('Preparing PNG sequence…');
      const files=[];
      for (const {shot,tag} of shots) files.push({name:`${tag}-${fileSlug(shot.title)}.png`,data:await pngBlob(await canvas(shot,2))});
      saveFile(await makeZip(files),`${base}-frames.zip`);
    } else if (action==='download-animatic') {
      if (videoExport) return;
      const controller=new AbortController();
      videoExport=controller;
      openDialog('Exporting animatic','<p id="video-progress" role="status">Drawing the frames…</p>',btn('cancel-video','Cancel export'));
      try {
        const frames=[];
        for (const {shot} of shots) {
          controller.signal.throwIfAborted();
          frames.push({canvas:await canvas(shot,1),duration:shot.duration});
        }
        const result=await recordAnimatic(frames,controller.signal,(progress)=>{
          const status=$('video-progress');
          if (status) status.textContent=`Recording video… ${progress}%`;
        });
        saveFile(result.blob,`${base}-animatic.${result.extension}`);
        if ($('video-progress')) dialog.close();
      } finally {
        videoExport=null;
      }
    } else if (action==='download-csv') {
      saveFile(new Blob([shotListCsv(board)],{type:'text/csv;charset=utf-8'}),`${base}-shot-list.csv`);
    } else if (action==='script-export') {
      const script=board.scenes.map(scene=>`${scene.title.toUpperCase()}\n\n${scene.shots.map(shot=>`${shot.title}\n${[shot.notes,shot.dialogue].filter(Boolean).join('\n\n')}`).join('\n\n')}`).join('\n\n');
      saveFile(new Blob([script],{type:'text/plain;charset=utf-8'}),`${base}-script.txt`);
    } else {
      saveFile(new Blob([JSON.stringify(board,null,2)],{type:'application/json'}),`${base}.panelcraft.json`);
    }
    toast('Download ready');
  } catch (error) {
    if (error.name==='AbortError') toast('Export canceled');
    else { if ($('video-progress')) showExport(); toast(error instanceof Error ? error.message : 'The export failed. Try again.'); }
  } finally {
    if (button) button.disabled=false;
  }
}
function clearPlayback() {
  if (state.playback) clearTimeout(state.playback.timer);
  state.playback=null;
}
function playbackFrame() {
  const playing=state.playback;
  if (!playing) return;
  clearTimeout(playing.timer);
  const entry=playing.entries[playing.index];
  dialog.querySelector('.dialog-body').innerHTML=shotSvg(entry.shot,project());
  dialog.querySelector('.dialog-foot').innerHTML=`<div class="button-row">${ib('play-prev','Previous frame','left')}${ib('play-toggle',playing.active?'Pause':'Play',playing.active?'pause':'play')}${ib('play-next','Next frame','chevron')}</div><div><strong>${esc(entry.shot.title)}</strong> <span class="small-meta" style="color:#d0bddf">${playing.index+1} / ${playing.entries.length}</span></div>`;
  if (playing.active) playing.timer=setTimeout(()=>{
    if (playing.index<playing.entries.length-1) playing.index++;
    else playing.active=false;
    playbackFrame();
  },entry.shot.duration*1000);
}
function startPlayback() {
  openDialog('Play storyboard','<div></div>','<div></div>',{player:true});
  state.playback={index:0,entries:shotEntries(),active:true,timer:null};
  playbackFrame();
}
function scriptImport() {
  openDialog('Import a script',`<p>Paste a script or open a Fountain, Final Draft, Word, or plain-text file. Review the scene breakdown before creating your storyboard.</p>
    ${longField('Script','script','','rows="10" minlength="1" maxlength="160000" required placeholder="EXT. RAILWAY PLATFORM - NIGHT"')}`,
    btn('script-file','Open a file','upload')+`<button class="primary" type="submit" data-submit="apply-script">Review script</button>`);
}
function reviewScript(board) {
  pendingScript=board;
  const total=board.scenes.reduce((count,scene)=>count+scene.shots.length,0);
  openDialog('Review screenplay',`<p>${board.scenes.length} scenes / ${total} shots</p>${inputField('Storyboard name','title',board.title,'text','required maxlength="120"')}
    <div class="script-import-preview">${board.scenes.slice(0,100).map(scene=>`<label><input type="checkbox" name="scene" value="${esc(scene.id)}" checked> ${esc(scene.title)} <span class="small-meta">${scene.shots.length} ${scene.shots.length===1?'shot':'shots'}</span></label>`).join('')}</div>
    <label class="checkbox-field"><input name="illustrate" type="checkbox"> Illustrate blank shots from the asset library</label>`,
    btn('script-import','Back','left')+'<button class="primary" type="submit" data-submit="confirm-script">Create storyboard</button>');
}
function draftDialog() {
  openDialog('Draft from an idea',`<p>Describe the story or paste a list of beats. Panelcraft will compose editable shots from its illustrated library.</p>
    ${longField('Story idea','idea','','rows="7" minlength="8" maxlength="3500" required placeholder="A detective finds a mysterious ticket at an empty train station."')}
    ${selectField('Look','look','original',looks)}<label class="checkbox-field"><input name="on-device" type="checkbox"> Write a screenplay with on-device AI when available</label>`,
    '<button class="primary" type="submit" data-submit="draft-idea">Draft storyboard</button>');
}
async function buildDraft(data,button) {
  const idea=String(data.get('idea')||'').trim();
  if (idea.length<8) {toast('Enter a story idea to start a project.');return;}
  button.disabled=true;
  try {
    let draft=null;
    if (data.has('on-device')) {
      try { draft=await onDeviceDraft(idea,data.get('look')); } catch {}
    }
    state.projects.push(draft || draftFromIdea(idea,data.get('look')));
    selectProject(state.projects.at(-1).id);pendingSave();dialog.close();
    toast(draft?'On-device screenplay and storyboard drafted':'Storyboard drafted from the art library');
  } finally {button.disabled=false;}
}
function help() {
  const shortcuts=[['Select','V'],['Backdrop / Cast / Props','B / C / P'],['Text / Dialogue / Shapes','T / D / S'],['Draw / Upload','F / U'],['Undo','Ctrl/⌘ Z'],['Redo','Ctrl/⌘ Shift Z'],['Duplicate layer','Ctrl/⌘ D'],['Delete selected layer','Delete'],['Move layer','Arrow keys'],['Move layer by 10','Shift + arrow keys'],['Clear selection','Esc']];
  openDialog('Studio shortcuts',`<p>Pick an illustration to add it. Drag objects on the canvas, use the corner handles to resize, and use the top handle to rotate. The Layers inspector has poses, expressions, colors, and layer order.</p>
    <div class="shortcuts">${shortcuts.map(([action,key])=>`<span>${action}</span><kbd>${key}</kbd>`).join('')}</div>`,btn('open-video-export','Open Timeline','film','primary'));
}

function pointOnCanvas(event) {
  const rect=stageViewport.firstElementChild?.getBoundingClientRect();
  if (!rect?.width || !rect.height) return null;
  const {width,height}=project();
  return {x:(event.clientX-rect.left)*width/rect.width,y:(event.clientY-rect.top)*height/rect.height};
}
function pointOnImage(point,layer) {
  const radians=(layer.rotation || 0)*Math.PI/180;
  const dx=point.x-layer.x,dy=point.y-layer.y;
  const x=.5+(dx*Math.cos(radians)+dy*Math.sin(radians))/layer.width;
  return [layer.flipX?1-x:x,.5+(-dx*Math.sin(radians)+dy*Math.cos(radians))/layer.height];
}
function beginPointer(event) {
  if (event.button!==0 || !project() || interaction || roomReadOnly) return;
  const point=pointOnCanvas(event);
  if (!point) return;
  const target=event.target.closest('[data-layer]');
  if (state.tool==='mask') {
    const layer=getLayer();
    if (!layer || layer.type!=='image' || layer.locked || (layer.erasures || []).length>=100) return;
    const coordinates=pointOnImage(point,layer);
    if (coordinates.some(value=>value<0 || value>1)) return;
    const draft={width:Math.min(.22,Math.max(.025,24/Math.min(layer.width,layer.height))),points:[coordinates]};
    const prior=clone(project());
    (layer.erasures ||= []).push(draft);
    interaction={id:event.pointerId,kind:'mask',layer,draft,prior};
    renderCanvas();
  } else if (state.tool==='pen') {
    const draft=makeLayer('drawing');
    Object.assign(draft,{x:project().width/2,y:project().height/2,width:project().width,height:project().height,
      points:[[point.x/project().width,point.y/project().height]],stroke:state.pen,widthPx:state.penSize});
    interaction={id:event.pointerId, kind:'draw',point,draft,shot:current().shot};
    const temp=document.createElementNS('http://www.w3.org/2000/svg','polyline');
    Object.entries({fill:'none',stroke:draft.stroke,'stroke-width':draft.widthPx,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}).forEach(([name,value])=>temp.setAttribute(name,value));
    interaction.preview=temp;
    stageViewport.firstElementChild.append(temp);
  } else if (target) {
    const clicked=layerById(target.dataset.layer);
    if (event.shiftKey) {selectLayer(clicked,true);return;}
    if (!state.selection.has(clicked?.id)) selectLayer(clicked,false,false);
    else state.layerId=clicked.id;
    const layer=getLayer();
    if (!layer) return;
    state.tool='select';
    state.shelf='inspector';
    const handle=event.target.dataset.handle;
    if (!layer.locked) interaction={id:event.pointerId,kind:handle==='rotate'?'rotate':handle?'resize':'move',point,handle,
      original:clone(layer),layer,others:chosenLayers().filter(other=>other.id!==layer.id&&!other.locked).map(other=>({layer:other,x:other.x,y:other.y})),prior:clone(project()),shot:current().shot};
    render();
  } else {
    if (state.layerId) { clearSelection();render(); }
    return;
  }
  if (interaction) {
    stageViewport.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
}
function movePointer(event) {
  const active=interaction;
  if (!active || event.pointerId!==active.id) return;
  const point=pointOnCanvas(event);
  if (!point) return;
  if (active.kind==='mask') {
    const next=pointOnImage(point,active.layer).map(value=>Math.max(0,Math.min(1,value)));
    const last=active.draft.points.at(-1);
    if (active.draft.points.length<1500 && Math.hypot(next[0]-last[0],next[1]-last[1])>.004) active.draft.points.push(next);
    if (!active.repaint) active.repaint=requestAnimationFrame(()=>{active.repaint=0;if(interaction===active) renderCanvas();});
    return;
  }
  const dx=point.x-active.point.x,dy=point.y-active.point.y;
  if (active.kind==='draw') {
    const {width,height}=project();
    const next=[Math.max(0,Math.min(point.x/width,1)),Math.max(0,Math.min(point.y/height,1))];
    const prev=active.draft.points.at(-1);
    if (active.draft.points.length<2500 && Math.hypot((next[0]-prev[0])*width,(next[1]-prev[1])*height)>1.3) active.draft.points.push(next);
    active.preview.setAttribute('points',active.draft.points.map(([x,y])=>`${round(x*width)},${round(y*height)}`).join(' '));
    return;
  }
  if (!active.moved && Math.hypot(dx,dy)<1.5) return;
  active.moved=true;
  const {original,layer}=active;
  const radians=original.rotation*Math.PI/180;
  if (active.kind==='move') {
    const groupDx=event.ctrlKey?Math.round((original.x+dx)/16)*16-original.x:dx;
    const groupDy=event.ctrlKey?Math.round((original.y+dy)/16)*16-original.y:dy;
    layer.x=round(original.x+groupDx);
    layer.y=round(original.y+groupDy);
    for (const other of active.others) {other.layer.x=round(other.x+groupDx);other.layer.y=round(other.y+groupDy);}
  } else if (active.kind==='rotate') {
    const from=Math.atan2(active.point.y-original.y,active.point.x-original.x);
    const to=Math.atan2(point.y-original.y,point.x-original.x);
    const angle=original.rotation+(to-from)*180/Math.PI;
    layer.rotation=event.shiftKey ? Math.round(angle/15)*15 : round(angle);
  } else {
    const sx=active.handle.includes('e')?1:-1,sy=active.handle.includes('s')?1:-1;
    const cos=Math.cos(radians),sin=Math.sin(radians);
    const dw=sx*(dx*cos+dy*sin),dh=sy*(-dx*sin+dy*cos);
    if (!event.shiftKey && ['character','prop','image'].includes(layer.type)) {
      const factor=Math.max(.06,1+(dw*original.width+dh*original.height)/(original.width**2+original.height**2));
      layer.width=Math.max(8,round(original.width*factor));
      layer.height=Math.max(8,round(original.height*factor));
    } else {
      layer.width=Math.max(8,round(original.width+dw));
      layer.height=Math.max(8,round(original.height+dh));
    }
    const offsetX=sx*(layer.width-original.width)/2,offsetY=sy*(layer.height-original.height)/2;
    layer.x=round(original.x+offsetX*cos-offsetY*sin);
    layer.y=round(original.y+offsetX*sin+offsetY*cos);
  }
  if (active.kind==='resize') {
    if (!active.repaint) active.repaint=requestAnimationFrame(()=>{ active.repaint=0; if (interaction===active) renderCanvas(); });
  } else {
    const moved=new Map([layer,...active.others.map(item=>item.layer)].map(item=>[item.id,item]));
    for (const group of stageViewport.querySelectorAll('[data-layer]')) {
      const item=moved.get(group.dataset.layer);
      if (item) group.setAttribute('transform',`translate(${item.x} ${item.y}) rotate(${item.rotation}) translate(${-item.width/2} ${-item.height/2})`);
    }
  }
}
function finishPointer(event, canceled=false) {
  const active=interaction;
  if (!active || event.pointerId!==active.id) return;
  interaction=null;
  if (active.repaint) cancelAnimationFrame(active.repaint);
  if (stageViewport.hasPointerCapture(event.pointerId)) stageViewport.releasePointerCapture(event.pointerId);
  if (active.kind==='mask') {
    if (canceled) active.layer.erasures.pop();
    else {state.undo.push(active.prior);if(state.undo.length>40) state.undo.shift();state.redo=[];pendingSave();}
    render();
  } else if (active.kind==='draw') {
    if (canceled || active.draft.points.length<2) { active.preview.remove(); return; }
    const layer=active.draft;
    const points=layer.points.map(([x,y])=>[x*layer.width,y*layer.height]);
    const xs=points.map(([x])=>x),ys=points.map(([,y])=>y);
    const minX=Math.min(...xs),minY=Math.min(...ys);
    layer.width=Math.max(9,Math.max(...xs)-minX);
    layer.height=Math.max(9,Math.max(...ys)-minY);
    layer.x=minX+layer.width/2;
    layer.y=minY+layer.height/2;
    layer.points=points.map(([x,y])=>[round((x-minX)/layer.width,5),round((y-minY)/layer.height,5)]);
    commit(()=>{active.shot.layers.push(layer);});
  } else if (active.moved) {
    if (canceled) {
      Object.assign(active.layer,active.original);
      for (const {layer,x,y} of active.others) Object.assign(layer,{x,y});
    }
    else {
      state.undo.push(active.prior);
      if (state.undo.length>40) state.undo.shift();
      state.redo=[];
      pendingSave();
    }
    render();
  }
}
function backgroundColor(color) {
  if (current().shot.color!==color || current().shot.background!=='blank' || current().shot.backgroundAsset) commit(()=>{
    current().shot.background='blank';
    current().shot.color=color;
    current().shot.backgroundAsset=undefined;
    current().shot.backgroundFit=undefined;
  });
}
function moveScene(scene,offset) {
  const scenes=project().scenes, index=scenes.indexOf(scene), next=index+offset;
  if (index>=0 && next>=0 && next<scenes.length) commit(()=>{ [scenes[index],scenes[next]]=[scenes[next],scenes[index]]; });
  sceneSettings(scene.id);
}
function saveCast() {
  const layer=getLayer();
  if (layer?.type!=='character') return;
  openDialog('Save character',inputField('Character name','title',layer.name,'text','required maxlength="80"'),
    btn('close','Cancel')+'<button type="submit" class="primary" data-submit="add-to-cast">Save to cast</button>');
}
function confirmRemove(title, detail, action, id='') {
  openDialog(title,`<p>${esc(detail)}</p>`,btn('close','Cancel')+btn(action,'Delete','trash','primary',`data-id="${esc(id)}"`));
}
function layerById(id) { return current().shot.layers.find(item=>item.id===id); }
function selectLayer(layer, toggle=false, refresh=true) {
  if (!layer) return;
  const related=layer.group?current().shot.layers.filter(other=>other.group===layer.group):[layer];
  if (!toggle) state.selection.clear();
  else if (state.layerId) state.selection.add(state.layerId);
  if (toggle && state.selection.has(layer.id)) related.forEach(item=>state.selection.delete(item.id));
  else related.forEach(item=>state.selection.add(item.id));
  state.layerId=state.selection.has(layer.id)?layer.id:[...state.selection].at(-1)||'';
  if (refresh) {state.shelf='inspector';render();}
}
function deleteLayer() {
  const remove=new Set(chosenLayers().filter(layer=>!layer.locked));
  if (!remove.size) return;
  commit(()=>{current().shot.layers=current().shot.layers.filter(layer=>!remove.has(layer));clearSelection();});
}
function arrangeSelection(action) {
  const items=chosenLayers().filter(layer=>!layer.locked);
  if (!items.length) return;
  commit(()=>{
    const group=action==='group-layers'?uid():'';
    const left=Math.min(...items.map(item=>item.x-item.width/2));
    for (const item of items) {
      if (action==='align-left') item.x=left+item.width/2;
      else if (action==='align-center') item.x=project().width/2;
      else if (action==='align-middle') item.y=project().height/2;
      else item.group=group;
    }
  });
}

function scriptFormats() {
  const formats=[['pdf','Screenplay PDF'],['docx','Word document'],['fdx','Final Draft'],['fountain','Fountain'],['txt','Plain text']];
  openDialog('Export screenplay',`<div class="dialog-list">${formats.map(([id,name])=>btn('screenplay-download',name,'export','dialog-item',`data-id="${id}"`)).join('')}</div>`);
}

function speakBubble(layer) {
  if (!layer?.text?.trim()) {toast('Write a dialogue line first.');return;}
  const names=[...new Set(current().shot.layers.filter(item=>item.type==='character'&&!item.hidden).map(item=>item.name))];
  const characters=names.map(name=>[name,name]);
  openDialog('Speak in Timeline',`${selectField('Speaker','speaker',names[0] || '',[['','Narrator'],...characters])}
    ${longField('Spoken line','text',layer.text,'required maxlength="750"')}`,
  '<button class="primary" type="submit" data-submit="add-spoken-line">Open talking preview</button>');
}
async function downloadScreenplay(format,button) {
  button.disabled=true;
  try {
    const board=clone(project());
    saveFile(await exportScreenplay(board,format),`${fileSlug(board.title)}-screenplay.${format}`);
    toast('Screenplay downloaded');
  } catch(error) {toast(error.message || 'The screenplay could not be exported.');}
  finally {button.disabled=false;}
}
function scriptDetails() {
  const data=project().scriptMeta || {};
  openDialog('Screenplay title page',`<div class="field-grid">${inputField('Written by','author',data.author,'text','maxlength="120"')}${inputField('Credit','credit',data.credit,'text','maxlength="120"')}${inputField('Draft date or version','draft',data.draft,'text','maxlength="120"')}${inputField('Contact','contact',data.contact,'text','maxlength="160"')}</div>`,'<button class="primary" type="submit" data-submit="save-script-details">Save title page</button>');
}
function editBlock(action,id,index) {
  const entry=locateShot(id);
  if (!entry) return;
  const blocks=clone(blocksFor(entry.shot));
  if (action==='add-block') blocks.push({type:'action',text:''});
  else if (!blocks[index]) return;
  else if (action==='remove-block') blocks.splice(index,1);
  else {
    const next=index+(action==='block-up'?-1:1);
    if (next<0 || next>=blocks.length) return;
    [blocks[next],blocks[index]]=[blocks[index],blocks[next]];
  }
  const view=$('alternate-view');
  const scroll=view.scrollTop;
  commit(()=>applyScriptBlocks(entry.shot,blocks));
  view.scrollTop=scroll;
  if (action==='add-block') view.querySelectorAll(`[data-block-shot="${CSS.escape(id)}"] textarea, textarea[data-block-shot="${CSS.escape(id)}"]`).item((blocks.length-1))?.focus();
}
function coverSettings() {
  const bible=project().bible || {};
  openDialog('Story bible cover',selectField('Cover artwork','cover',bible.cover || '',[['','First shot backdrop'],...backgrounds.map(item=>[item.id,item.name])])+
    selectField('Cover color','color',bible.color || '#26203d',[['#26203d','Indigo'],['#422639','Plum'],['#213844','Midnight blue'],['#204039','Pine'],['#503c23','Umber']]),
  '<button class="primary" type="submit" data-submit="save-cover">Save cover</button>');
}
function portfolioSettings() {
  openDialog('Export a storyboard portfolio',`${inputField('Portfolio name','title','Storyboard portfolio','text','required maxlength="120"')}
    <div class="script-import-preview">${state.projects.map(board=>`<label><input type="checkbox" name="board" value="${esc(board.id)}"${board===project()?' checked':''}> ${esc(board.title)}</label>`).join('')}</div>
    <p>The ZIP contains an index page and an interactive review book for each selected storyboard.</p>`,
    '<button class="primary" type="submit" data-submit="download-portfolio">Download portfolio ZIP</button>');
}
async function downloadPortfolio(title,ids,button) {
  const selected=state.projects.filter(board=>ids.has(board.id));
  if (!selected.length) {toast('Choose at least one storyboard.');return;}
  button.disabled=true;
  try {saveFile(await makePortfolio(title,selected.map(clone)),`${fileSlug(title)}.zip`);toast('Portfolio downloaded');}
  catch(error){toast(error.message || 'Could not export the portfolio.');}
  finally {button.disabled=false;}
}
function reuseElements() {
  reuseItems=state.projects.flatMap(board=>projectElements(board).map(element=>({...element,board:board.title}))).slice(0,250);
  openDialog('Reuse artwork from a storyboard',`<div class="dialog-list">${reuseItems.map((entry,index)=>`<button type="button" class="dialog-item" data-action="insert-reusable" data-id="${index}">${icon(entry.kind==='background'?'landscape':layerIcons[entry.kind],18)}<span class="item-copy"><strong>${esc(entry.name)}</strong><small>${esc(entry.board)}</small></span>${icon('plus',14)}</button>`).join('') || '<p>Add art to a storyboard to reuse it here.</p>'}</div>`);
}

function requestCustomAsset(kind,assetId='') {
  if (roomReadOnly) return;
  customUploadRequest={kind,assetId,boardId:state.active,shotId:current().shot.id};
  $('custom-asset-upload').click();
}

async function showCustomAnimation(shotId=state.shotId,layerId='') {
  if (roomReadOnly || !locateShot(shotId)) return;
  try {
    const {openCustomAnimation}=await import('./custom-animation.js');
    const boardId=state.active;
    function applyTracks(id,patches) {
      if (state.active!==boardId || roomReadOnly) throw new Error('This project is unavailable for editing.');
      const shot=locateShot(id)?.shot;
      if (!shot) throw new Error('This shot changed while the editor was open.');
      const targets=patches.map(({layerId,keyframes})=>({item:layerId?shot.layers.find(layer=>layer.id===layerId):shot,keyframes}));
      if (targets.some(({item})=>!item)) throw new Error('A layer changed while the editor was open.');
      if (targets.length) commit(()=>{for (const {item,keyframes} of targets) item.keyframes=keyframes;},{preserveAssets:true});
    }
    openCustomAnimation({getProject:()=>state.projects.find(item=>item.id===boardId),shotId,initialLayerId:layerId,
      commit:(id,target,frames)=>applyTracks(id,[{layerId:target,keyframes:frames}]),commitBatch:applyTracks,toast});
  } catch(error) {toast(error.message || 'The custom animation editor could not open.');}
}
async function liveRoom() {
  if (!globalThis.RTCPeerConnection) {toast('This browser does not support a direct live room.');return;}
  if (!collaboration) {
    const {mountCollaboration}=await import('./collaboration.js');
    collaboration=mountCollaboration({getProject:project,toast,setReadOnly(value){roomReadOnly=value;workspace.classList.toggle('room-readonly',value);},
      receiveProject(received,{first,sessionId,localProjectId}) {
        const board=validateProject(received);
        const previous=guestRooms.get(sessionId) || localProjectId;
        let local=previous && state.projects.find(item=>item.id===previous);
        if (!local && !first) {
          return false;
        } else if (!local) {
          local={...board,id:uid()};
          state.projects.push(local);guestRooms.set(sessionId,local.id);
          selectProject(local.id);
        }
        const id=local.id;
        Object.assign(local,board,{id});
        if (state.active===id) {
          state.undo=[];state.redo=[];
          if (!locateShot(state.shotId)) state.shotId=current().shot.id;
          if (!getLayer()) clearSelection();
          render();
        }
        pendingSave({broadcast:false});
        return true;
      }});
  }
  if (dialog.open) dialog.close();
  collaboration.open();
}
function actionRouter(action,id,button) {
  if (!project()) return;
  if (roomReadOnly && !/^(?:mode|assets|inspect|asset-tab|favorite|favorite-filter|zoom-.+|guide|shot|layer-view|select-layer|help|review|live-room|export|scene-export|open-video-export|present|play-.+|close|download-.+|cancel-video|screenplay-download)$/.test(action)) {toast('The other participant is editing. Use Live room to request control.');return;}
  const {scene,shot}=current();
  const sceneById=project().scenes.find(item=>item.id===id);
  const layer=getLayer();
  switch(action) {
    case 'tool': toolAction(id); break;
    case 'upload-background': requestCustomAsset('background');break;
    case 'upload-character': requestCustomAsset('character');break;
    case 'upload-mouth': if (layer?.type==='character' && getMedia(layer.asset,'character')) requestCustomAsset('mouth',layer.asset);break;
    case 'remove-mouth': {
      const asset=layer?.type==='character' && findCustomAsset(project(),layer.asset,'character');
      if (asset?.mouthSrc) commit(()=>{delete asset.mouthSrc;});
      break;
    }
    case 'custom-animation': void showCustomAnimation(state.shotId,state.layerId);break;
    case 'favorite':
      if (favorites.has(id)) favorites.delete(id);else favorites.add(id);
      try {localStorage.setItem('panelcraft-favorites',JSON.stringify([...favorites]));} catch {}
      renderAssetContent();break;
    case 'favorite-filter':state.favoritesOnly=!state.favoritesOnly;renderShelf();break;
    case 'assets': state.shelf='assets'; renderShelf(); break;
    case 'inspect': state.shelf='inspector'; renderShelf(); if(innerWidth<=790) $('shelf').scrollIntoView({block:'nearest'}); break;
    case 'mode': state.mode=id; render(); break;
    case 'review': openReviewOptions({project:clone(project()),toast}); break;
    case 'live-room': void liveRoom().catch(()=>toast('The live room could not open. Reload to try again.')); break;
    case 'ideas': draftDialog(); break;
    case 'cover-settings': coverSettings(); break;
    case 'portfolio': portfolioSettings(); break;
    case 'script-details': scriptDetails(); break;
    case 'script-formats': scriptFormats(); break;
    case 'speak-bubble': if (layer?.type==='bubble') speakBubble(layer);break;
    case 'screenplay-download': void downloadScreenplay(id,button);break;
    case 'font-upload': if ((project().fonts || []).length>=8) toast('This storyboard already has eight uploaded fonts.');else $('font-upload').click();break;
    case 'mask-mode': if (layer?.type==='image' && !layer.locked) {state.tool=state.tool==='mask'?'select':'mask';render();}break;
    case 'clear-mask': if (layer?.type==='image' && !layer.locked) commit(()=>{layer.erasures=[];});break;
    case 'add-block': case 'block-up': case 'block-down': case 'remove-block': editBlock(action,id,Number(button.dataset.index));break;
    case 'reuse-elements': reuseElements(); break;
    case 'insert-reusable': {
      const art=reuseItems[Number(id)];
      if (!art) break;
      dialog.close();state.mode='canvas';
      if (art.kind==='background') {addAsset('background',art.asset);render();}
      else addAsset(art.kind,art.asset,{name:art.name,options:clone(art.options || {})});
      break;
    }
    case 'draft-board':
      commit(()=>{draftScenes(project());});toast('Blank shots illustrated');break;
    case 'script-draft-shot': {
      const entry=locateShot(id);
      if (entry) commit(()=>{const composition=planComposition(project(),entry.scene,entry.shot,entry.shotIndex);if (!entry.shot.backgroundAsset && entry.shot.background==='blank') entry.shot.background=composition.background;if (!entry.shot.layers.length) entry.shot.layers=composition.layers;});
      break;
    }
    case 'add-column':
      if ((project().customColumns || []).length>=12) {toast('This board already has 12 custom properties.');break;}
      openDialog('Add a shot property',inputField('Column name','title','','text','required maxlength="48"'),'<button class="primary" type="submit" data-submit="save-column">Add column</button>');break;
    case 'clear-shot-filter': state.shotFilter='';renderAlternate();break;
    case 'asset-tab': setTool(id); break;
    case 'add-art': addAsset(state.assetKind,id); break;
    case 'apply-kit': applyKit(kits.find(item=>item.id===id)); break;
    case 'shot': selectShot(id); break;
    case 'shot-settings': shotSettings(); break;
    case 'scene-settings': sceneSettings(id); break;
    case 'scene-export': showSceneExport(id || scene.id,shot.id);break;
    case 'zoom-in': case 'zoom-out': case 'zoom-fit':
      state.zoom=action==='zoom-fit'?1:Math.max(.34,Math.min(3,round(state.zoom+(action==='zoom-in'?.25:-.25),2)));
      sizeArtboard();
      break;
    case 'guide': state.guides=!state.guides; renderCanvas(); break;
    case 'undo': case 'redo': history(action); break;
    case 'new-scene': {
      const added={id:uid(),title:`Scene ${project().scenes.length+1}`,shots:[newShot('Shot 1')]};
      commit(()=>{ project().scenes.push(added);state.shotId=added.shots[0].id;state.layerId=''; });
      if (state.mode==='canvas') selectShot(added.shots[0].id);
      sceneSettings(added.id);
      break;
    }
    case 'new-shot': newShotIn(sceneById || scene); break;
    case 'clone-shot': dialog.close(); newShotIn(scene,shot); break;
    case 'shot-earlier': case 'shot-later': {
      const at=scene.shots.indexOf(shot), next=at+(action==='shot-earlier'?-1:1);
      if (next>=0 && next<scene.shots.length) commit(()=>{[scene.shots[at],scene.shots[next]]=[scene.shots[next],scene.shots[at]];});
      shotSettings();
      break;
    }
    case 'remove-shot-confirm':
      if (scene.shots.length<=1) { toast('Every scene needs at least one shot. Delete the scene to remove it.'); break; }
      confirmRemove('Delete shot?',`Remove “${shot.title}” from this scene?`,'remove-shot'); break;
    case 'remove-shot':
      if (scene.shots.length>1) commit(()=>{ scene.shots.splice(scene.shots.indexOf(shot),1);state.shotId=scene.shots[0].id;state.layerId=''; });
      dialog.close(); break;
    case 'scene-earlier': if (sceneById) moveScene(sceneById,-1); break;
    case 'scene-later': if (sceneById) moveScene(sceneById,1); break;
    case 'remove-scene-confirm':
      if (project().scenes.length<=1) { toast('A storyboard needs at least one scene.'); break; }
      if (sceneById) confirmRemove('Delete scene?',`Remove “${sceneById.title}” and its ${sceneById.shots.length} shots?`,'remove-scene',id); break;
    case 'remove-scene':
      if (sceneById && project().scenes.length>1) commit(()=>{
        project().scenes.splice(project().scenes.indexOf(sceneById),1);
        if (!locateShot(state.shotId)) { state.shotId=project().scenes[0].shots[0].id;state.layerId=''; }
      });
      dialog.close(); break;
    case 'background-color': backgroundColor(id); break;
    case 'clear-background': backgroundColor(shot.color); break;
    case 'select-layer': selectLayer(layerById(id)); break;
    case 'group-layers':case 'ungroup-layers':case 'align-left':case 'align-center':case 'align-middle':arrangeSelection(action);break;
    case 'hide-layer': case 'lock-layer': {
      const other=layerById(id),key=action==='hide-layer'?'hidden':'locked';
      if (other) commit(()=>{ other[key]=!other[key]; });
      break;
    }
    case 'layer-up': changeLayerOrder(1); break;
    case 'layer-down': changeLayerOrder(-1); break;
    case 'flip-layer': if (layer && !layer.locked) commit(()=>{layer.flipX=!layer.flipX;}); break;
    case 'clone-layer': cloneLayer(); break;
    case 'delete-layer': deleteLayer(); break;
    case 'save-cast': saveCast(); break;
    case 'help': help(); break;
    case 'export': showExport(); break;
    case 'open-video-export': if(dialog.open) dialog.close();state.videoPanel='motion';state.mode='video';render();break;
    case 'cancel-video': videoExport?.abort(); dialog.close(); break;
    case 'close': dialog.close(); break;
    case 'present': startPlayback(); break;
    case 'play-prev': case 'play-next': case 'play-toggle':
      if (state.playback) {
        const playing=state.playback;
        if(action==='play-toggle') playing.active=!playing.active;
        else { playing.index=(playing.index+(action==='play-prev'?-1:1)+playing.entries.length)%playing.entries.length; playing.active=false; }
        playbackFrame();
      }
      break;
    case 'import': $('import-board').click(); break;
    case 'script-import': scriptImport(); break;
    case 'script-file': $('import-script').click(); break;
    case 'new-project': projectSettings(true); break;
    case 'open-project': dialog.close(); selectProject(id); break;
    case 'open-demo': {
      const board=demoProject();
      state.projects.push(board);dialog.close();selectProject(board.id);pendingSave();
      break;
    }
    case 'remove-project-confirm': confirmRemove('Delete storyboard?',`Remove the local project “${project().title}”?`,'remove-project'); break;
    case 'remove-project': {
      state.projects=state.projects.filter(item=>item.id!==state.active);
      if (!state.projects.length) state.projects.push(newProject());
      dialog.close();selectProject(state.projects[0].id);pendingSave();break;
    }
    default: if (action.startsWith('download-') || action==='script-export') void download(action,button);
  }
}
function submitDialog(event) {
  event.preventDefault();
  const action=event.submitter?.dataset.submit;
  if (!action || (roomReadOnly && action!=='download-scene')) return;
  const data=formData();
  const title=String(data.get('title') || '').trim().slice(0,120);
  if (action==='download-scene') {void downloadScene(data);return;}
  if (action==='apply-script') {
    const source=String(data.get('script') || '').trim();
    if (!source) {toast('Enter or open a script to import.');return;}
    reviewScript(parseFountain(source));return;
  }
  if (action==='draft-idea') {void buildDraft(data,event.submitter).catch(()=>toast('The draft could not be created.'));return;}
  if (action==='add-spoken-line') {
    const line=String(data.get('text')||'').trim().slice(0,750);
    if (!line) return;
    const speaker=String(data.get('speaker')||'').trim();
    commit(()=>{
      const shot=current().shot;
      const blocks=clone(blocksFor(shot));
      if (!blocks.some(block=>block.type==='dialogue'&&block.text.trim()===line)) {
        if (speaker) blocks.push({type:'cue',text:speaker});
        blocks.push({type:'dialogue',text:line});
        applyScriptBlocks(shot,blocks);
      }
      shot.dialogueEnabled=true;
      (project().video ||= {}).speakDialogue=true;
      state.videoPanel='dialogue';state.mode='video';
    });
    dialog.close();return;
  }
  if (action==='download-portfolio') {void downloadPortfolio(title || 'Storyboard portfolio',new Set(data.getAll('board')),event.submitter);return;}
  if (action==='confirm-script') {
    if (!pendingScript) return;
    const checked=new Set(data.getAll('scene'));
    if (!checked.size) {toast('Select at least one scene.');return;}
    const board=pendingScript;
    board.scenes=board.scenes.filter(scene=>checked.has(scene.id));
    board.title=title || board.title;
    if (data.has('illustrate')) draftScenes(board);
    try {state.projects.push(validateProject(board));} catch(error) {toast(error.message);return;}
    selectProject(state.projects.at(-1).id);pendingSave();pendingScript=null;dialog.close();toast('Script imported as a storyboard');return;
  }
  if (['create-project','update-project'].includes(action)) {
    const [width,height]=String(data.get('format')).split('×').map(Number);
    const look=String(data.get('look'));
    if (action==='create-project') {
      const board=newProject(title || 'Untitled storyboard');
      Object.assign(board,{width,height,look});state.projects.push(board);selectProject(board.id);pendingSave();
    } else {
      commit(()=>{
        const board=project(),scaleX=width/board.width,scaleY=height/board.height;
        for (const {shot} of shotEntries()) for (const layer of shot.layers) {
          layer.x=round(layer.x*scaleX);layer.y=round(layer.y*scaleY);
          layer.height=round(layer.height*scaleY);layer.width=round(layer.width*scaleX);
          if (layer.fontSize) layer.fontSize=round(layer.fontSize*Math.min(scaleX,scaleY));
        }
        Object.assign(board,{title:title || 'Untitled storyboard',width,height,look});
      });
    }
  } else if (action==='update-shot') {
    commit(()=>{
      const shot=current().shot;
      const notes=data.get('notes').slice(0,6000),dialogue=data.get('dialogue').slice(0,6000);
      if (notes!==shot.notes || dialogue!==shot.dialogue) {
        const preserved=blocksFor(shot).filter(block=>['caption','note','transition','lyrics'].includes(block.type));
        shot.blocks=[...blocksFor({notes,dialogue}),...preserved];
      }
      Object.assign(shot,{title:title || 'Untitled shot',camera:data.get('camera'),angle:data.get('angle'),location:data.get('location').slice(0,120),
        duration:bounded(data.get('duration'),.5,120,3),notes,dialogue});
    });
  } else if (action==='update-scene') {
    const scene=project().scenes.find(item=>item.id===event.submitter.dataset.id);
    if (scene) commit(()=>{scene.title=title || 'Untitled scene';});
  } else if (action==='add-to-cast') {
    const layer=getLayer();
    if (layer?.type==='character') {
      commit(()=>{(project().cast ||= []).unshift({id:uid(),name:title || layer.name,asset:layer.asset,options:clone(layer.options || {})});});
      toast('Character saved to the Cast library');
    }
  } else if (action==='save-column' && title) {
    commit(()=>{(project().customColumns ||= []).push({id:uid(),name:title});});
  } else if (action==='save-cover') {
    commit(()=>{Object.assign(project().bible ||= {},{cover:data.get('cover'),color:data.get('color')});});
  } else if (action==='save-script-details') {
    commit(()=>{project().scriptMeta=Object.fromEntries(['author','credit','draft','contact'].map(key=>[key,String(data.get(key)||'')]));});
  }
  dialog.close();
}

$('projects-button').addEventListener('click',projectList);
$('project-name').addEventListener('click',()=>{if(!roomReadOnly && project()) projectSettings();});
document.querySelectorAll('[data-icon]').forEach(element=>{element.innerHTML=icon(element.dataset.icon,17);});
document.addEventListener('click',(event)=>{
  const button=event.target.closest('button[data-action]');
  if (button && !button.disabled) {
    if (button.dataset.action==='select-layer' && event.shiftKey && project()) selectLayer(layerById(button.dataset.id),true);
    else actionRouter(button.dataset.action,button.dataset.id,button);
  }
});
dialog.addEventListener('submit',submitDialog);
dialog.addEventListener('change',event=>{if (event.target.closest('#scene-export-form')) sceneExportFields();});
dialog.addEventListener('close',()=>{clearPlayback();videoExport?.abort();});
document.addEventListener('visibilitychange',()=>{if (document.hidden && saveTimer) void flushSave();});
dialog.addEventListener('click',(event)=>{
  if(event.target===dialog) {
    const box=dialog.getBoundingClientRect();
    if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
  }
});
workspace.addEventListener('input',(event)=>{
  const field=event.target;
  if (field.id==='asset-query') {
    state.query=field.value;
    renderAssetContent();
    $('shelf-content').scrollTop=0;
  }
});
workspace.addEventListener('change',(event)=>{
  const field=event.target;
  if (roomReadOnly && field.id!=='asset-category') {render();return;}
  if (field.id==='asset-category') {
    state.category=field.value; renderAssetContent(); $('shelf-content').scrollTop=0;
  } else if (field.matches('[data-layer-edit]')) {
    changeLayer(field.dataset.layerEdit,field.value);
  } else if (field.matches('[data-canvas-color]')) {
    backgroundColor(field.value);
  } else if (field.matches('[data-background-fit]')) {
    commit(()=>{current().shot.backgroundFit=field.value;});
  } else if (field.matches('[data-shot-look]')) {
    commit(()=>{current().shot.look=field.value;});
  } else if (field.matches('[data-block-key]')) {
    const entry=locateShot(field.dataset.blockShot);
    if (!entry) return;
    const blocks=clone(blocksFor(entry.shot));
    const item=blocks[Number(field.dataset.blockIndex)];
    if (!item) return;
    item[field.dataset.blockKey]=field.value.slice(0,8000);
    if (field.dataset.blockKey==='type') commit(()=>applyScriptBlocks(entry.shot,blocks));
    else {remember();applyScriptBlocks(entry.shot,blocks);pendingSave();document.querySelector('.rail-bottom [data-action="undo"]').disabled=false;}
  } else if (field.id==='bible-synopsis' || field.matches('[data-bible-element]')) {
    remember();
    const bible=project().bible ||= {};
    if (field.id==='bible-synopsis') bible.synopsis=field.value.slice(0,5000);
    else (bible.notes ||= {})[field.dataset.bibleElement]=field.value.slice(0,1200);
    pendingSave();document.querySelector('.rail-bottom [data-action="undo"]').disabled=false;
  } else if (field.matches('[data-pen]')) {
    if (field.name==='penColor') state.pen=field.value;
    else { state.penSize=bounded(field.value,1,50,5);field.value=state.penSize; }
  } else if (field.matches('[data-edit-shot]')) {
    const entry=locateShot(field.dataset.editShot);
    if (!entry) return;
    const {shot}=entry, key=field.dataset.field;
    if (key==='property') {
      remember();(shot.properties ||= {})[field.dataset.column]=field.value.slice(0,400);pendingSave();
      document.querySelector('.rail-bottom [data-action="undo"]').disabled=false;return;
    }
    const value=key==='duration'?bounded(field.value,.5,120,shot.duration):key==='title'?field.value.trim().slice(0,120)||'Untitled shot':field.value.slice(0,key==='location'?120:6000);
    if (value!==shot[key]) {
      remember();shot[key]=value;pendingSave();
      document.querySelector('.rail-bottom [data-action="undo"]').disabled=false;
      document.querySelector('.rail-bottom [data-action="redo"]').disabled=true;
    }
    field.value=value;
  }
});
workspace.addEventListener('submit',(event)=>{
  if (event.target.id==='shot-search') {
    event.preventDefault();state.shotFilter=String(new FormData(event.target).get('query') || '').trim().slice(0,180);renderAlternate();
  }
});
for (const [type,handler] of [['pointerdown',beginPointer],['pointermove',movePointer],['pointerup',finishPointer],['pointercancel',(event)=>finishPointer(event,true)]]) {
  stageViewport.addEventListener(type,handler);
}
stageViewport.addEventListener('dblclick',(event)=>{
  if (event.target.closest('[data-layer]') && getLayer()) {
    state.shelf='inspector';renderShelf();$('shelf-content').querySelector('textarea, select')?.focus();
  }
});
new ResizeObserver(sizeArtboard).observe(stageSpace);
document.addEventListener('keydown',(event)=>{
  if (!project() || dialog.open || event.target.matches('input,textarea,select,[contenteditable]')) return;
  const key=event.key.toLowerCase();
  const command=event.metaKey || event.ctrlKey;
  if (command && key==='c' && state.mode==='canvas' && !window.getSelection()?.toString() && chosenLayers().length) {
    event.preventDefault();state.clipboard=clone(chosenLayers());toast('Layers copied in Panelcraft');return;
  }
  if (command && key==='v' && !roomReadOnly && state.mode==='canvas' && state.clipboard.length) {
    event.preventDefault();pasteLayers(state.clipboard);return;
  }
  if (command && key==='z') { event.preventDefault(); history(event.shiftKey?'redo':'undo'); return; }
  if (command && key==='y') { event.preventDefault(); history('redo'); return; }
  if (command && key==='d' && state.mode==='canvas' && getLayer()) { event.preventDefault();cloneLayer();return; }
  if (command || event.altKey || event.repeat && !key.startsWith('arrow')) return;
  if (event.key==='Escape' && state.layerId) { clearSelection();render();return; }
  const tool=rails.find(row=>row && row[3].toLowerCase()===key);
  if (tool) { if (!roomReadOnly || ['select','background','character','prop'].includes(tool[0])) toolAction(tool[0]); return; }
  const layer=getLayer();
  if (!layer || layer.locked || state.mode!=='canvas') return;
  if (['delete','backspace'].includes(key)) {event.preventDefault();deleteLayer();return;}
  const amount=event.shiftKey?10:1;
  const nudges={arrowleft:[-amount,0],arrowright:[amount,0],arrowup:[0,-amount],arrowdown:[0,amount]};
  if (nudges[key]) {
    event.preventDefault();
    const [dx,dy]=nudges[key];
    commit(()=>{for(const item of chosenLayers().filter(item=>!item.locked)) {item.x+=dx;item.y+=dy;}});
  }
});
workspace.addEventListener('dragstart',(event)=>{
  if (roomReadOnly) {event.preventDefault();return;}
  const card=event.target.closest('.shot-card');
  if (!card) return;
  dragShot=card.dataset.id;event.dataTransfer.setData('text/plain',dragShot);event.dataTransfer.effectAllowed='move';
});
workspace.addEventListener('dragover',(event)=>{
  if (!dragShot) return;
  const target=event.target.closest('.shot-card,[data-scene-drop]');
  if (!target) return;
  event.preventDefault();event.dataTransfer.dropEffect='move';
  workspace.querySelectorAll('.drop-target').forEach(node=>node.classList.remove('drop-target'));
  target.classList.add('drop-target');
});
function clearDrag() {
  dragShot=null;
  workspace.querySelectorAll('.drop-target').forEach(node=>node.classList.remove('drop-target'));
}
workspace.addEventListener('dragend',clearDrag);
workspace.addEventListener('drop',(event)=>{
  if (!dragShot) return;
  event.preventDefault();
  const from=locateShot(dragShot);
  const after=locateShot(event.target.closest('.shot-card')?.dataset.id);
  const sceneId=event.target.closest('[data-scene-drop]')?.dataset.sceneDrop;
  const to=after?.scene || project().scenes.find(scene=>scene.id===sceneId);
  clearDrag();
  if (!from || !to || from.shot===after?.shot) return;
  if (from.scene!==to && from.scene.shots.length===1) {toast('Keep at least one shot in the original scene.');return;}
  commit(()=>{
    from.scene.shots.splice(from.scene.shots.indexOf(from.shot),1);
    const at=after ? to.shots.indexOf(after.shot)+(from.scene===to && from.shotIndex<after.shotIndex?1:0) : to.shots.length;
    to.shots.splice(at,0,from.shot);
  });
});

$('import-board').addEventListener('change',async(event)=>{
  const file=event.target.files[0];event.target.value='';
  if (!file) return;
  try {
    if (file.size>175*1024*1024) throw new Error('Choose a project backup smaller than 175 MB.');
    const board=validateProject(JSON.parse(await file.text()));
    if (state.projects.some(item=>item.id===board.id)) board.id=uid();
    state.projects.push(board);selectProject(board.id);pendingSave();
    if(dialog.open) dialog.close();
    toast('Project imported');
  } catch (error) { toast(error instanceof SyntaxError?'Choose a valid Panelcraft project file.':error.message); }
});
$('import-script').addEventListener('change',async(event)=>{
  const file=event.target.files[0];event.target.value='';
  if (!file) return;
  try {reviewScript(await importScreenplay(file));}
  catch (error) {toast(error.message || 'The script file could not be opened.');}
});
$('font-upload').addEventListener('change',async(event)=>{
  const input=event.target, file=input.files[0];input.value='';
  if (!file) return;
  const assetId=state.layerId,boardId=state.active;
  try {
    const font=await readFont(file,uid());
    if (state.active!==boardId || roomReadOnly) return;
    installFonts([font]);
    commit(()=>{
      (project().fonts ||= []).push(font);
      const layer=layerById(assetId);
      if (layer && ['text','bubble'].includes(layer.type)) layer.font=font.id;
    });
    await document.fonts.ready;
    if (state.active===boardId) render();
    toast('Font added to the storyboard');
  } catch(error) {toast(error.message || 'The font could not be opened.');}
});
$('upload').addEventListener('change',async(event)=>{
  const file=event.target.files[0];event.target.value='';
  if (!file) return;
  if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type) || file.size>15*1024*1024) {
    toast('Choose a PNG, JPEG, WebP, GIF, or AVIF image up to 15 MB.');return;
  }
  const url=URL.createObjectURL(file);
  try {
    const uploaded=new Image();
    uploaded.src=url;
    await uploaded.decode();
    const canvas=document.createElement('canvas');
    const factor=Math.min(1,1200/Math.max(uploaded.naturalWidth,uploaded.naturalHeight));
    canvas.width=Math.max(1,Math.round(uploaded.naturalWidth*factor));
    canvas.height=Math.max(1,Math.round(uploaded.naturalHeight*factor));
    canvas.getContext('2d').drawImage(uploaded,0,0,canvas.width,canvas.height);
    const dataUrl=canvas.toDataURL('image/webp',.89);
    const {width,height}=project();
    const display=Math.min(width*.68/canvas.width,height*.68/canvas.height);
    addAsset('image','',{src:dataUrl,name:file.name.slice(0,100),width:round(canvas.width*display),height:round(canvas.height*display)});
  } catch { toast('The image could not be opened.'); }
  finally { URL.revokeObjectURL(url); }
});

$('custom-asset-upload').addEventListener('change',async(event)=>{
  const input=event.target,file=input.files[0];input.value='';
  const request=customUploadRequest;customUploadRequest=null;
  if (!file || !request || roomReadOnly) return;
  const {kind,assetId,boardId,shotId}=request;
  try {
    const record=await readCustomAsset(file,kind==='mouth'?'character':kind,uid());
    if (state.active!==boardId || roomReadOnly || !locateShot(shotId)) return;
    if (kind==='mouth') {
      const original=findCustomAsset(project(),assetId,'character');
      if (!original) return toast('Select the uploaded character before adding a mouth image.');
      const updated={...original,mouthSrc:record.src};
      if (!canStoreMedia(project().media || [],[updated])) return;
      commit(()=>storeMedia(updated));
      toast('Open-mouth artwork saved');
      return;
    }
    if (!canStoreMedia(project().media || [],[record])) return;
    commit(()=>{
      storeMedia(record);
      state.mode='canvas';state.shotId=shotId;state.tool=kind;state.shelf='assets';state.assetKind=kind;
      state.query='';state.category='';state.favoritesOnly=false;
      clearSelection();
      const {shot}=current();
      if (kind==='background') {shot.background='blank';shot.backgroundAsset=record.id;shot.backgroundFit=undefined;}
      else {const layer=makeLayer('character',record.id);shot.layers.push(layer);state.layerId=layer.id;}
    });
    toast(kind==='background'?'Background uploaded and applied':'Character uploaded and added to this shot');
  } catch(error) {toast(error.message || 'The uploaded artwork could not be opened.');}
});

async function init() {
  if (location.hash.startsWith('#review=') && await renderSharedReview({toast})) return;
  if ('serviceWorker' in navigator && location.protocol==='https:') void navigator.serviceWorker.register('./offline.js').catch(()=>{});
  try { state.projects=await loadProjects(); }
  catch { state.projects=[demoProject()]; toast('Local storage is unavailable. Export a backup before closing.'); }
  if (!Array.isArray(state.projects) || !state.projects.length) state.projects=[demoProject()];
  state.projects.forEach(upgradeMidnightTrain);
  const query=new URLSearchParams(location.search);
  let last;
  try {last=localStorage.getItem('panelcraft-active');} catch {}
  if (query.get('demo')==='midnight-train') {
    let demo=state.projects.find(isMidnightTrain);
    if (!demo) {demo=demoProject();state.projects.push(demo);}
    last=demo.id;
  }
  selectProject(state.projects.some(item=>item.id===last)?last:state.projects[0].id);
  if (query.get('view')==='timeline' || location.hash==='#timeline') {state.mode='video';render();}
  await flushSave();
}
void init();
