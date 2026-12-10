import { backgrounds } from './backgrounds.js';
import { characters, props } from './cast.js';
import { newProject, newShot, uid } from './project.js';

const stopWords=new Set(['the','from','with','while','into','will','where','that','through','there','just','them','and','are','they','this','then','for','have','when','shot','scene','medium','wide']);
const draftPoses=['standing','walking','thinking','pointing'];
const presets=[
  [/train|metro|station|platform/, 'midnight-platform'],[/carriage|subway|tram/, 'night-carriage'],
  [/street|avenue|neon|traffic/, 'neon-crossing'],[/cafe|coffee/, 'corner-cafe'],
  [/forest|woods|pine|path/, 'forest-track'],[/apartment|living room|home/, 'evening-apartment'],
  [/mountain|ridge|trail/, 'sunset-ridge'],[/sunset|desert|cactus|dune/, 'ochre-desert'],
  [/space|orbit|astronaut|moon/, 'moon-base'],[/lake|cabin|boat/, 'alpine-lake'],
  [/beach|coast|shore|seaside/, 'quiet-beach'],[/school|teacher|class/, 'school-classroom'],
  [/desk|office|meeting|workplace/, 'glass-office'],[/clinic|nurse|doctor|hospital/, 'hospital-room'],
  [/castle|palace|knight/, 'twilight-castle'],[/museum|gallery|exhibit/, 'art-museum'],
  [/library|bookshelf|archive/, 'city-library'],[/kitchen|cooking|bake/, 'family-kitchen']
];

function tokens(text) {
  return new Set((String(text).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[a-z0-9]{3,}/g) || []).filter(token=>!stopWords.has(token)));
}
function assetMatches(asset, words) {
  let score=0;
  for (const keyword of tokens(`${asset.name} ${asset.tags || ''}`)) if (words.has(keyword) || words.has(keyword+'s')) score++;
  return score;
}
function asTitle(text) {
  const first=String(text).split(/\n|[.!?]\s/)[0].trim().replace(/^#+\s*/,'');
  return (first.length>66?first.slice(0,63).replace(/\s+\S*$/,'')+'…':first) || 'New storyboard';
}
export function chooseBackdrop(text) {
  const guessed=presets.find(([pattern])=>pattern.test(text.toLowerCase()))?.[1];
  const words=tokens(text);
  let best=null,max=0;
  for (const asset of backgrounds) {
    const score=assetMatches(asset,words);
    if (score>max) {max=score;best=asset.id;}
  }
  return guessed || best || 'evening-apartment';
}
function characterNames(context) {
  return Array.from(String(context).matchAll(/(?:^|\n)([\p{Lu}][\p{L} .’'-]{0,34}):\s|\b(?:named|called)\s+([\p{Lu}][\p{L}’'-]{1,24})/gmu),match=>(match[1]||match[2]).trim());
}

export function planComposition(project,scene,shot,index=0,description='') {
  const context=[scene.title,shot.title,shot.location,shot.notes,shot.dialogue,description].filter(Boolean).join('\n');
  const known=(project.cast||[]).filter(member=>context.toLowerCase().includes(member.name.toLowerCase()));
  const named=[...new Set(characterNames(context))];
  const members=known.length?known.slice(0,3):named.slice(0,3).map((name,position)=>{
    const found=characters.find(item=>item.name.toLowerCase()===name.toLowerCase()) || characters[position % characters.length];
    const existing=project.cast?.find(member=>member.name.toLowerCase()===name.toLowerCase());
    if (existing) return existing;
    const member={id:uid(),name,asset:found.id,options:{pose:'standing',expression:'neutral'}};
    (project.cast||=[]).push(member);
    return member;
  });
  if (!members.length && !/\b(empty|establishing|no people|landscape|scenery)\b/i.test(context)) {
    const selected=characters.find(item=>context.toLowerCase().includes(item.name.toLowerCase())) || characters[0];
    members.push({name:selected.name,asset:selected.id,options:{}});
  }
  const size=shot.camera||'';
  const {width,height}=project;
  const framing=/close-up/i.test(size)?1.38:/wide/i.test(size)?.60:.8;
  const layers=[];
  function layer(type,name,x,y,w,h,extra) {
    layers.push({id:uid(),type,name,x,y,width:w,height:h,rotation:0,opacity:1,locked:false,hidden:false,...extra});
  }
  const words=tokens(context);
  const propsToUse=props.map(prop=>({prop,score:assetMatches(prop,words)})).filter(item=>item.score>=2 || words.has(item.prop.name.toLowerCase())).sort((a,b)=>b.score-a.score).slice(0,2);
  for (const [i,item] of propsToUse.entries()) {
    const dimension=height*.23;
    layer('prop',item.prop.name,width*(i?.78:.18),height*.79,dimension,dimension,{asset:item.prop.id});
  }
  for (const [i,member] of members.entries()) {
    const y=height*(framing>1?1.03:1-framing*.49),h=height*framing;
    const pose=/\b(run|runs|sprints|chase)\b/i.test(context)?'running':/\b(sits|seated)\b/i.test(context)?'sitting':/\b(walk|walks|approaches)\b/i.test(context)?'walking':draftPoses[(index+i)%draftPoses.length];
    const expression=/\b(laugh|smiles?|happy|grins?)\b/i.test(context)?'happy':/\b(angry|furious|shouts?)\b/i.test(context)?'angry':/\b(scared|shocked|surprised)\b/i.test(context)?'surprised':'neutral';
    layer('character',member.name,width*(.51+(i-(members.length-1)/2)*.23),y,h*220/340,h,{asset:member.asset,options:{...member.options,pose,expression},flipX:i%2===1});
  }
  const dialogue=shot.dialogue.split('\n').find(Boolean)?.replace(/^[^\n:]{1,40}:\s+/,'').slice(0,125);
  if (dialogue) layer('bubble','Dialogue',width*.31,height*.19,width*.38,height*.22,{text:dialogue,fill:'#fff6e6',color:'#2a2044',fontSize:Math.round(height*.04),style:'speech',align:'center'});
  return {background:chooseBackdrop(context),layers};
}

export function draftScenes(project,{replace=false}={}) {
  let index=0;
  for (const scene of project.scenes) for (const shot of scene.shots) {
    const planned=planComposition(project,scene,shot,index++);
    if (replace || (!shot.backgroundAsset && shot.background==='blank')) {
      shot.background=planned.background;
      if (replace) {shot.backgroundAsset=undefined;shot.backgroundFit=undefined;}
    }
    if (replace || !shot.layers.length) shot.layers=planned.layers;
  }
  return project;
}

export function draftFromIdea(description,look='original') {
  const project=newProject(asTitle(description));
  project.look=look;
  project.bible={synopsis:description.trim()};
  const beats=description.trim().split(/\n+|(?<=[.!?])\s+(?=[\p{L}\p{N}])/u).map(line=>line.trim()).filter(Boolean).slice(0,24);
  const shots=[];
  for (const [index,beat] of beats.entries()) {
    const stage=newShot(asTitle(beat));
    stage.notes=beat;
    stage.camera=index===0?'Wide shot':index%3===2?'Close-up':'Medium shot';
    shots.push(stage);
  }
  if (shots.length===1) {
    const establishing=newShot('Establish the location');
    establishing.camera='Wide shot';
    establishing.notes=`Establishing view. ${beats[0]}`;
    const reaction=newShot('Hold on the reaction');
    reaction.notes=`Hold on the characters’ reaction. ${beats[0]}`;
    reaction.camera='Close-up';
    shots.unshift(establishing);
    shots.push(reaction);
  }
  if (!shots.length) return project;
  project.scenes=[{id:uid(),title:'Scene 1',shots}];
  return draftScenes(project);
}

export async function onDeviceDraft(description,look) {
  const api=globalThis.LanguageModel;
  if (!api || await api.availability()!=='available') return null;
  const session=await api.create({initialPrompts:[{role:'system',content:'You are a screenwriting assistant. Write a short original screenplay from the user’s idea as plain Fountain. Use INT. or EXT. scene headings, concise visual action, uppercase character cues, and short dialogue. Use at most 3 short scenes. Give screenplay only.'}]});
  try {
    const response=await session.prompt(description.slice(0,3000));
    const {parseFountain}=await import('./screenplay.js');
    const draft=parseFountain(String(response).replace(/^\s*```(?:fountain|text)?\s*|\s*```\s*$/gi,''));
    draft.title=asTitle(description);
    draft.look=look;
    draft.bible={synopsis:description.trim()};
    return draftScenes(draft);
  } finally {session.destroy();}
}
