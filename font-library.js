const installed = new Map();
const prefix='PanelcraftFont-';
const encodedFont=/^data:font\/woff2;base64,([a-z0-9+/]+={0,2})$/i;
const keyPattern=/^[a-z0-9-]{1,100}$/i;

export function normalizeFonts(input) {
  if (!Array.isArray(input)) return [];
  const result=[];
  const seen=new Set();
  for (const font of input.slice(0,8)) {
    if (!font || !keyPattern.test(font.id) || seen.has(font.id) || typeof font.name!=='string' || typeof font.data!=='string' || font.data.length>2_800_000) continue;
    const match=encodedFont.exec(font.data);
    if (!match || match[1].length%4!==0 || !atob(match[1].slice(0,8)).startsWith('wOF2')) continue;
    seen.add(font.id);
    result.push({id:font.id,name:font.name.slice(0,60),data:font.data});
  }
  return result;
}
export const customTypeface=(id)=>`${prefix}${id}`;
export function fontFor(project,layer) {
  return project.fonts?.find(font=>font.id===layer.font);
}
export function svgFonts(project,layers) {
  const used = new Set(layers.map(layer=>layer.font));
  return normalizeFonts(project.fonts).filter(font=>used.has(font.id)).map(font=>
    `@font-face{font-family:${customTypeface(font.id)};src:url(${font.data}) format("woff2");font-weight:100 900}`).join('');
}
export function installFonts(source) {
  if (!source?.some(font=>font && installed.get(customTypeface(font.id))!==font.data)) return;
  for (const font of normalizeFonts(source)) {
    const family=customTypeface(font.id);
    if (installed.get(family)===font.data) continue;
    try {
      const face=new FontFace(family,`url(${font.data}) format("woff2")`);
      document.fonts.add(face);
      installed.set(family,font.data);
      void face.load().catch(()=>{document.fonts.delete(face);});
    } catch {}
  }
}
export async function readFont(file,id) {
  if (!file || file.size>2_000_000) throw new Error('Choose a WOFF2 font smaller than 2 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if (bytes.length<48 || String.fromCharCode(...bytes.subarray(0,4))!=='wOF2') throw new Error('Choose a valid WOFF2 font.');
  const name=file.name.replace(/\.woff2$/i,'').trim().slice(0,60) || 'Uploaded font';
  let binary='';
  for (let offset=0;offset<bytes.length;offset+=8192) binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  const font={id,name,data:`data:font/woff2;base64,${btoa(binary)}`};
  await new FontFace(customTypeface(id),bytes).load();
  return font;
}
