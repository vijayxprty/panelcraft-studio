import { makeZip, svgToCanvas } from './project.js';
import { fileSlug, shotSvg } from './renderer.js';

const formats={
  png:{mime:'image/png',label:'PNG'},
  jpg:{mime:'image/jpeg',label:'JPG'},
};
const maximumSide=3840;

function canvas(w,h) {
  const target=document.createElement('canvas');
  target.width=Math.max(1,Math.round(w));
  target.height=Math.max(1,Math.round(h));
  return target;
}

async function raster(project,shot,seconds,maximum=maximumSide) {
  const {width,height}=project;
  const max=Math.max(width,height);
  const multiplier=Math.min(2,maximum/max);
  const animated=shot.keyframes?.length || (shot.motion?.strength && shot.motion.type!=='none') ||
    shot.layers.some(layer=>layer.keyframes?.length || (layer.motion?.strength && layer.motion.type!=='none'));
  if (!animated) return svgToCanvas(shotSvg(shot,project),width,height,multiplier);
  const {prepareMotionShot,renderMotionShot}=await import('./motion.js');
  const art=await prepareMotionShot(shot,project,{maxSide:maximum});
  const surface=canvas(width*multiplier,height*multiplier);
  const time=Math.max(0,Math.min(shot.duration,seconds));
  renderMotionShot(surface.getContext('2d'),shot,project,art,time,{duration:shot.duration});
  return surface;
}

function encodedPicture(source, format) {
  const {mime,label}=formats[format];
  let result=source;
  if (format==='jpg') {
    result=canvas(source.width,source.height);
    const ctx=result.getContext('2d',{alpha:false});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,result.width,result.height);
    ctx.drawImage(source,0,0);
  }
  return new Promise((resolve,reject)=>result.toBlob(blob=>{
    if (blob?.type===mime) resolve(blob);
    else reject(new Error(`This browser could not create the ${label} file.`));
  },mime,.94));
}

function fitText(ctx,value,space) {
  if (ctx.measureText(value).width<=space) return value;
  const chars=Array.from(value);
  while (chars.length>1 && ctx.measureText(chars.join('')+'…').width>space) chars.pop();
  return chars.join('')+'…';
}

async function contactSheet(project,scene,signal,onProgress) {
  const width=project.width,height=project.height;
  const ratio=Math.max(.55,Math.min(width/height,2.35));
  const count=scene.shots.length;
  const columns=Math.min(8,Math.ceil(Math.sqrt(count*1.4/ratio)));
  const rows=Math.ceil(count/columns);
  const margin=32,gap=18,heading=99,tileWidth=460,tileHeight=Math.round(tileWidth/ratio);
  const rowHeight=tileHeight+35;
  const sheetWidth=margin*2+columns*tileWidth+(columns-1)*gap;
  const sheetHeight=heading+rows*rowHeight+(rows-1)*gap+margin;
  const scale=Math.min(1,7500/Math.max(sheetWidth,sheetHeight),Math.sqrt(18_000_000/(sheetWidth*sheetHeight)));
  const target=canvas(sheetWidth*scale,sheetHeight*scale);
  const ctx=target.getContext('2d',{alpha:false});
  ctx.scale(scale,scale);
  ctx.fillStyle='#f5effa';ctx.fillRect(0,0,sheetWidth,sheetHeight);
  ctx.fillStyle='#281d3b';ctx.font='700 28px sans-serif';
  ctx.fillText(fitText(ctx,scene.title,sheetWidth-margin*2),margin,45);
  ctx.fillStyle='#6a5b7d';ctx.font='15px sans-serif';
  ctx.fillText(fitText(ctx,`${project.title}  /  ${count} ${count===1?'shot':'shots'}`,sheetWidth-margin*2),margin,70);
  for (const [index,shot] of scene.shots.entries()) {
    signal?.throwIfAborted();
    const frame=await raster(project,shot,0,Math.max(tileWidth,tileHeight)*1.5);
    const x=margin+(index%columns)*(tileWidth+gap);
    const y=heading+Math.floor(index/columns)*(rowHeight+gap);
    ctx.fillStyle='#242038';ctx.fillRect(x,y,tileWidth,tileHeight);
    const factor=Math.min(tileWidth/frame.width,tileHeight/frame.height);
    const scaledW=frame.width*factor,scaledH=frame.height*factor;
    ctx.drawImage(frame,x+(tileWidth-scaledW)/2,y+(tileHeight-scaledH)/2,scaledW,scaledH);
    ctx.fillStyle='#281d3b';ctx.font='600 14px sans-serif';
    const caption=`${String(index+1).padStart(2,'0')}  ${shot.title}`;
    ctx.fillText(fitText(ctx,caption,tileWidth),x,y+tileHeight+22);
    onProgress?.((index+1)/count);
  }
  return target;
}

export async function exportSceneImages(project,sceneId,{format='png',layout='frame',shotId,time=0,signal,onProgress}={}) {
  const scene=project.scenes.find(item=>item.id===sceneId);
  if (!scene?.shots.length) throw new Error('Choose a scene with at least one shot.');
  if (!Object.hasOwn(formats,format)) throw new Error('Choose PNG or JPG for still images.');
  signal?.throwIfAborted();
  const prefix=`${fileSlug(project.title)}-${fileSlug(scene.title)}`;
  if (layout==='contact') {
    const surface=await contactSheet(project,scene,signal,onProgress);
    return {blob:await encodedPicture(surface,format),filename:`${prefix}-contact-sheet.${format}`};
  }
  if (layout==='sequence') {
    const files=[];
    for (const [index,shot] of scene.shots.entries()) {
      signal?.throwIfAborted();
      const data=await encodedPicture(await raster(project,shot,0),format);
      const name=`${String(index+1).padStart(2,'0')}-${fileSlug(shot.title)}.${format}`;
      files.push({name,data});
      onProgress?.((index+1)/scene.shots.length);
    }
    signal?.throwIfAborted();
    return {blob:await makeZip(files),filename:`${prefix}-${format}-frames.zip`};
  }
  const shot=scene.shots.find(item=>item.id===shotId) || scene.shots[0];
  const surface=await raster(project,shot,Number.isFinite(time)?time:0);
  signal?.throwIfAborted();
  const tag=String(scene.shots.indexOf(shot)+1).padStart(2,'0');
  return {blob:await encodedPicture(surface,format),filename:`${prefix}-${tag}-${fileSlug(shot.title)}.${format}`};
}
