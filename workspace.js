import { backgrounds } from './backgrounds.js';
import { characters, props } from './cast.js';
import { assetSvg, escapeHtml as esc, icon } from './renderer.js';
import { blocksFor, blockTypes } from './screenplay.js';
import { findCustomAsset } from './custom-assets.js';

const blockLabels = {cue:'Character cue',dialogue:'Dialogue',action:'Action',parenthetical:'Parenthetical',transition:'Transition',caption:'Caption',note:'Note',lyrics:'Lyrics'};

function button(action,text,glyph,attributes='',style='quiet') {
  return `<button type="button" data-action="${action}" class="${style}" ${attributes}>${glyph?icon(glyph,15):''}${esc(text)}</button>`;
}
function selectType(value,id,index) {
  return `<select aria-label="Block type" data-block-shot="${esc(id)}" data-block-index="${index}" data-block-key="type">${blockTypes.map(type=>
    `<option value="${type}"${type===value?' selected':''}>${blockLabels[type]}</option>`).join('')}</select>`;
}
export function scriptWorkspace(project) {
  return `<header class="page-header"><h1>Script</h1><div class="button-row">
    ${button('script-details','Title page','edit')}${button('script-import','Import script','upload')}${button('script-formats','Export script','export','','soft-button')}</div></header>
  <div class="screenplay expanded-script"><header class="screenplay-title"><h2>${esc(project.title)}</h2>${project.scriptMeta?.author?`<p>${esc(project.scriptMeta.author)}</p>`:''}</header>
  ${project.scenes.map((scene,i)=>`<section><h2>${i+1}. ${esc(scene.title)}</h2>${scene.shots.map((shot,j)=>{
    const id=esc(shot.id);
    return `<article><div class="script-shot"><h3>${j+1}. ${esc(shot.title)}</h3>${button('shot','Open shot','cursor',`data-id="${id}"`)}</div>
    ${blocksFor(shot).map((block,index)=>`<div class="script-block script-block--${block.type}">
      <div class="script-tools">${selectType(block.type,id,index)}${button('block-up','Move up','arrowUp',`data-id="${id}" data-index="${index}"`)}
      ${button('block-down','Move down','arrowDown',`data-id="${id}" data-index="${index}"`)}
      ${button('remove-block','Remove block','trash',`data-id="${id}" data-index="${index}"`)}</div>
      <textarea aria-label="${blockLabels[block.type] || 'Block content'}" rows="${Math.min(7,Math.max(1,Math.ceil(block.text.length/60),block.text.split('\n').length))}"
        data-block-shot="${id}" data-block-index="${index}" data-block-key="text" maxlength="8000" placeholder="${blockLabels[block.type] || 'Write a line'}">${esc(block.text)}</textarea></div>`).join('')}
      <div class="button-row">${button('add-block','Add block','plus',`data-id="${id}"`)}${button('script-draft-shot','Illustrate shot','landscape',`data-id="${id}"`)}</div></article>`;
  }).join('')}</section>`).join('')}</div>`;
}

function artIndex(values) { return new Map(values.map(item=>[item.id,item])); }
export function projectElements(project) {
  const people=artIndex(characters), places=artIndex(backgrounds), objects=artIndex(props);
  const map=new Map();
  const track=(kind,asset,name,options,shot)=>{
    const key=`${kind}-${asset}`;
    const selected=findCustomAsset(project,asset,kind) || (kind==='character'?people.get(asset):kind==='background'?places.get(asset):objects.get(asset));
    if (!selected) return;
    if (!map.has(key)) {
      map.set(key,{...selected,key,kind,asset,name:name||selected.name,options,art:kind==='character'&&options?'':selected.art,shots:new Set()});
    }
    if (shot) map.get(key).shots.add(shot);
  };
  for (const scene of project.scenes) for (const shot of scene.shots) {
    if (shot.backgroundAsset || shot.background!=='blank') track('background',shot.backgroundAsset || shot.background,'',null,shot.id);
    for (const layer of shot.layers) {
      if (!layer.hidden && ['character','prop'].includes(layer.type)) track(layer.type,layer.asset,layer.name,layer.options,shot.id);
    }
  }
  for (const member of project.cast || []) track('character',member.asset,member.name,member.options,null);
  return [...map.values()];
}

export function bibleWorkspace(project) {
  const bible=project.bible || {};
  const elements=projectElements(project);
  const settings=['#26203d','#422639','#213844','#204039','#503c23'];
  const color=settings.includes(bible.color)?bible.color:'#26203d';
  const opening=project.scenes[0]?.shots[0];
  const backdrop=(bible.cover ? null : findCustomAsset(project,opening?.backgroundAsset,'background')) || backgrounds.find(item=>item.id===(bible.cover || opening?.background));
  return `<header class="page-header"><h1>Story bible</h1><div class="button-row">${button('reuse-elements','Reuse art','collection')}${button('cover-settings','Edit cover','edit','','soft-button')}</div></header>
  <div class="bible-cover" style="background:${color}">${backdrop?`<div class="bible-cover-art">${assetSvg(backdrop,'background')}</div>`:''}
    <div><h2>${esc(project.title)}</h2>${project.scriptMeta?.author?`<p>By ${esc(project.scriptMeta.author)}</p>`:''}</div></div>
  <label class="field bible-synopsis">Synopsis<textarea rows="4" id="bible-synopsis" maxlength="5000" placeholder="Describe the story…">${esc(bible.synopsis)}</textarea></label>
  ${[['character','Cast'],['background','Locations'],['prop','Props']].map(([kind,title])=>{
    const entries=elements.filter(item=>item.kind===kind);
    return `<section class="bible-section"><h2>${title}</h2><div class="bible-grid">${entries.map(item=>`<article class="bible-card"><div class="bible-card-art ${kind}">${assetSvg(item,item.kind)}</div>
      <div><h3>${esc(item.name)}</h3><span class="small-meta">${item.shots.size} ${item.shots.size===1?'shot':'shots'}</span></div>
      <label class="field">Notes<textarea data-bible-element="${esc(item.key)}" maxlength="1200" rows="2">${esc(bible.notes?.[item.key])}</textarea></label></article>`).join('') || '<p class="small-meta">Add artwork to a shot to see it here.</p>'}</div></section>`;
  }).join('')}`;
}
