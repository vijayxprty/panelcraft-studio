import { makeZip, makeScreenplayPdf, newProject, newShot, uid } from './project.js';

export const blockTypes = ['action','cue','dialogue','parenthetical','transition','caption','note','lyrics'];
const wordTypes = ['title','author','heading','split',...blockTypes];
const fdxTypes = {action:'Action',cue:'Character',dialogue:'Dialogue',parenthetical:'Parenthetical',
  transition:'Transition',caption:'Action',note:'ScriptNote',lyrics:'Lyrics'};
const encoder=new TextEncoder();
const decoder=new TextDecoder();
const xml=(value)=>String(value??'').replace(/[<>&"'\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,(symbol)=>({
  '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;'
}[symbol]||''));
const heading = /^(?:\.?((?:INT|EXT)(?:\.\s*\/\s*(?:INT|EXT))?|I\/E|EST)\.)\s+/i;
const markedHeading=/^\.(?!\.)\S/;
const cueName=/^[\p{Lu}\p{N}][\p{Lu}\p{M}\p{N} .’'()/_-]{0,47}\^?$/u;
const shotBreaksMarker='/* Panelcraft shot breaks */';
const metadataKeys=new Map([['title','title'],['credit','credit'],['author','author'],['authors','author'],['draft date','draft'],['contact','contact']]);

export function blocksFor(shot) {
  if (Array.isArray(shot.blocks) && shot.blocks.length) return shot.blocks;
  const blocks=[];
  if (shot.notes) blocks.push({type:'action',text:shot.notes});
  if (shot.dialogue) {
    shot.dialogue.split(/\n(?=[^\n:]{1,40}: )/).forEach(line=>{
      const match=/^([^\n:]{1,40}):[ \t]+([\s\S]+)$/.exec(line);
      if (match) {
        blocks.push({type:'cue',text:match[1]});
        blocks.push({type:'dialogue',text:match[2]});
      } else blocks.push({type:'dialogue',text:line});
    });
  }
  return blocks;
}

export function applyScriptBlocks(shot, blocks) {
  shot.blocks=blocks;
  shot.notes=blocks.filter(block=>['action','caption','note','transition'].includes(block.type)).map(block=>block.text).join('\n\n');
  const dialogue=[];
  let pendingCue='';
  for (const block of blocks) {
    if (block.type==='cue') pendingCue=block.text.trim();
    if (['dialogue','lyrics','parenthetical'].includes(block.type)) {
      dialogue.push((pendingCue?`${pendingCue}: `:'')+block.text);
      pendingCue='';
    }
  }
  shot.dialogue=dialogue.join('\n');
}

function fromLines(records, meta={}) {
  const project=newProject(meta.title || 'Imported screenplay');
  project.scriptMeta={ ...meta };
  project.scenes=[];
  let scene, shot, boundary=false;
  const startScene=(text)=>{
    scene={id:uid(),title:text || 'Scene 1',shots:[]};
    project.scenes.push(scene);
    shot=null;
    boundary=false;
  };
  for (const record of records) {
    if (record.type==='heading') {startScene(record.text);continue;}
    if (!scene) startScene('Scene 1');
    if (record.type==='split') { boundary=true; continue; }
    if (!shot || boundary) {
      shot=newShot(`Shot ${scene.shots.length+1}`);
      shot.blocks=[];
      shot.location=scene.title.replace(heading,'').replace(/\s+[-–—]\s+[^-–—]+$/,'').slice(0,150);
      scene.shots.push(shot);
      boundary=false;
    }
    shot.blocks.push({type:record.type,text:record.text});
  }
  if (!project.scenes.length) startScene('Scene 1');
  for (const item of project.scenes) {
    if (!item.shots.length) item.shots.push(newShot('Shot 1'));
    for (const frame of item.shots) if (frame.blocks) applyScriptBlocks(frame,frame.blocks);
  }
  return project;
}

function readFountainNote(lines, start) {
  const parts=[lines[start].trimStart().slice(2)];
  let end=start;
  while (true) {
    const last=parts.at(-1);
    const closing=last.indexOf(']]');
    if (closing>=0) {
      if (last.slice(closing+2).trim()) return null;
      parts[parts.length-1]=last.slice(0,closing);
      return {text:parts.join('\n'),end};
    }
    const next=lines[++end];
    if (next===undefined || next.trimStart().startsWith('[[')) return null;
    parts.push(next);
  }
}

export function parseFountain(source) {
  const normalized=String(source).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const keepShotBreaks=normalized.split('\n').some(line=>line.trim()===shotBreaksMarker);
  let text=normalized.replace(/\/\*[\s\S]*?\*\//g,'').trim();
  const meta={};
  const front=text.split(/\n\s*\n/,1)[0];
  if (front && front.split('\n').every(line=>/^\s|^([a-z ]+):\s*/i.test(line)) &&
    front.split('\n').some(line=>metadataKeys.has(line.split(':')[0].toLowerCase()))) {
    let active='';
    for (const line of front.split('\n')) {
      const match=/^([a-z ]+):\s*(.*)$/i.exec(line);
      if (match) { active=metadataKeys.get(match[1].toLowerCase());if (active) meta[active]=match[2]; }
      else if (active) meta[active]+=(meta[active]?'\n':'')+line.trim();
    }
    text=text.slice(front.length).trimStart();
  }
  const records=[];
  const lines=text.split('\n');
  let paragraph=[], dialogue=false;
  const flush=()=>{
    if (paragraph.length) records.push({type:dialogue?'dialogue':'action',text:paragraph.join('\n')});
    paragraph=[];
  };
  for (let index=0;index<lines.length;index++) {
    const line=lines[index].trim();
    const previous=lines[index-1]?.trim();
    const next=lines[index+1]?.trim();
    if (!line) { flush(); dialogue=false; continue; }
    const isHeading=heading.test(line)||markedHeading.test(line);
    const isTransition=/^>[^<]+$|^[A-Z ]{3,} TO:$/.test(line);
    const isCue=Boolean(next) && (line.startsWith('@') || ((!previous || heading.test(previous) || markedHeading.test(previous)) &&
      cueName.test(line) && /\p{Lu}/u.test(line)));
    let record=null;
    if (isHeading) record={type:'heading',text:line.replace(/^\.(?!\.)/,'').replace(/\s+#([^#]+)#$/,'')};
    else if (/^={3,}$/.test(line)) record={type:'split'};
    else if (line.startsWith('[[')) {
      const note=readFountainNote(lines,index);
      if (note) {
        record={type:'note',text:note.text};
        index=note.end;
      }
    } else if (line.startsWith('~')) {
      const verses=[line.slice(1).trimStart()];
      while (lines[index+1]?.trimStart().startsWith('~')) {
        verses.push(lines[++index].trimStart().slice(1).trimStart());
      }
      record={type:'lyrics',text:verses.join('\n')};
    }
    else if (/^>.*<$/.test(line)) record={type:'caption',text:line.slice(1,-1).trim()};
    else if (isTransition) record={type:'transition',text:line.replace(/^>\s*/,'')};
    else if (isCue) record={type:'cue',text:line.replace(/^@/,'').replace(/\^$/,'').trim()};
    else if (dialogue && /^\(.*\)$/.test(line)) record={type:'parenthetical',text:line};
    else if (/^[#=]{1,6}\s/.test(line)) record={type:'note',text:line.replace(/^[#=]+\s*/,'')};
    else if (!keepShotBreaks && !dialogue && !previous && records.at(-1) && !['heading','split'].includes(records.at(-1).type)) {
      records.push({type:'split'});
    }
    if (record) {
      flush();
      if (record.type==='cue') dialogue=true;
      else if (['heading','split','transition'].includes(record.type)) dialogue=false;
      records.push(record);
    } else paragraph.push(line.replace(/^!(?=.)/,''));
  }
  flush();
  return fromLines(records,meta);
}

function dom(xmlSource) {
  const document=new DOMParser().parseFromString(xmlSource,'application/xml');
  if (document.querySelector('parsererror') || document.doctype) throw new Error('This file has invalid screenplay XML.');
  return document;
}

export function parseFinalDraft(source) {
  const document=dom(source);
  if (document.documentElement.localName!=='FinalDraft') throw new Error('Choose a Final Draft screenplay file.');
  const byType={'scene heading':'heading',character:'cue',scriptnote:'note','script note':'note'};
  const records=[];
  const content=Array.from(document.documentElement.children).find(element=>element.localName==='Content');
  for (const paragraph of Array.from(content?.children || []).filter(element=>element.localName==='Paragraph')) {
    const rawType=paragraph.getAttribute('Type')?.toLowerCase() || 'action';
    const text=Array.from(paragraph.children).filter(element=>element.localName==='Text').map(element=>element.textContent).join('');
    if (!text.trim()) continue;
    if (text==='[Panelcraft shot break]' && ['scriptnote','script note'].includes(rawType)) records.push({type:'split'});
    else {
      const centered=['action','general'].includes(rawType) && paragraph.getAttribute('Alignment')?.toLowerCase()==='center';
      records.push({type:centered?'caption':byType[rawType] || (blockTypes.includes(rawType)?rawType:'action'),text});
    }
  }
  if (!records.length) throw new Error('No screenplay content was found in this Final Draft file.');
  const titlePage=document.querySelector('TitlePage');
  const firstTitle=titlePage?.querySelector('Paragraph Text')?.textContent;
  const secondTitle=titlePage?.querySelectorAll('Paragraph')[1]?.textContent;
  return fromLines(records,firstTitle?{title:firstTitle,author:secondTitle||''}:{});
}

async function readWordDocument(input) {
  const data=input instanceof Uint8Array?input:new Uint8Array(input);
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  let eocd=-1;
  for (let at=data.length-22;at>=Math.max(0,data.length-65557);at--) {
    if (view.getUint32(at,true)===0x06054b50) { eocd=at;break; }
  }
  if (eocd<0) throw new Error('Choose a valid Word .docx file.');
  let at=view.getUint32(eocd+16,true);
  const length=view.getUint16(eocd+10,true);
  for (let entry=0;entry<length && at+46<=data.length;entry++) {
    if (view.getUint32(at,true)!==0x02014b50) break;
    const nameSize=view.getUint16(at+28,true), extraSize=view.getUint16(at+30,true), commentSize=view.getUint16(at+32,true);
    const name=decoder.decode(data.subarray(at+46,at+46+nameSize));
    if (name==='word/document.xml') {
      const packing=view.getUint16(at+10,true), size=view.getUint32(at+20,true), expanded=view.getUint32(at+24,true);
      const local=view.getUint32(at+42,true);
      if (expanded>6_000_000 || local+30>data.length || view.getUint32(local,true)!==0x04034b50) throw new Error('The Word screenplay is too large or damaged.');
      const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
      if (start+size>data.length) throw new Error('The Word screenplay is incomplete.');
      const packed=data.subarray(start,start+size);
      if (packing===0 && size===expanded) return decoder.decode(packed);
      if (packing!==8 || !globalThis.DecompressionStream) throw new Error('This browser cannot open this compressed Word document.');
      const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader=stream.getReader();
      const chunks=[];
      let total=0;
      while (true) {
        const {done,value}=await reader.read();
        if (done) break;
        total+=value.length;
        if (total>expanded || total>6_000_000) {await reader.cancel();throw new Error('The Word screenplay expands beyond the supported size.');}
        chunks.push(value);
      }
      if (total!==expanded) throw new Error('The Word screenplay is incomplete.');
      return new Blob(chunks).text();
    }
    at+=46+nameSize+extraSize+commentSize;
  }
  throw new Error('No screenplay text was found in the Word document.');
}

function wordText(paragraph, namespace) {
  const parts=[];
  for (const run of paragraph.getElementsByTagNameNS(namespace,'*')) {
    if (run.localName==='t') parts.push(run.textContent);
    else if (run.localName==='br' || run.localName==='cr') parts.push('\n');
    else if (run.localName==='tab') parts.push('\t');
  }
  return parts.join('');
}

function wordFountain(paragraphs) {
  const hasHeadings=paragraphs.some(text=>heading.test(text.trim()));
  if (!hasHeadings) return paragraphs.join('\n');
  return paragraphs.map((text,index)=>{
    const name=text.trim();
    const next=paragraphs[index+1]?.trim();
    // Word's paragraph spacing can replace the blank lines that identify Fountain cues.
    if (next && !heading.test(next) && !heading.test(name) && cueName.test(name) && /\p{Lu}/u.test(name)) {
      return '@'+name;
    }
    return text;
  }).join('\n');
}

function wordStyleType(style) {
  const name=style.toLowerCase().replace(/[\s_-]/g,'').replace(/^(?:panelcraft|pc)/,'');
  if (/^heading\d+$/.test(name) || name==='sceneheading' || name==='slugline') return 'heading';
  if (name==='character' || name==='charactercue') return 'cue';
  return wordTypes.includes(name)?name:'';
}

export async function importScreenplay(file) {
  if (!file || file.size>12_000_000) throw new Error('Choose a script file smaller than 12 MB.');
  const extension=file.name.toLowerCase().split('.').at(-1);
  if (extension==='fdx') return parseFinalDraft(await file.text());
  if (extension==='docx') {
    const document=dom(await readWordDocument(await file.arrayBuffer()));
    const namespace='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const paragraphs=Array.from(document.getElementsByTagNameNS(namespace,'p'),paragraph=>{
      const text=wordText(paragraph,namespace);
      const style=paragraph.getElementsByTagNameNS(namespace,'pStyle')[0]?.getAttributeNS(namespace,'val') || '';
      return {text, style, type:wordStyleType(style)};
    });
    if (!paragraphs.some(({text})=>text.trim())) throw new Error('No screenplay text was found in the Word document.');
    const seen=new Set(paragraphs.map(({type})=>type));
    const typed=paragraphs.some(({style,type})=>type && /^(?:panelcraft|pc)/i.test(style)) || seen.has('cue') && seen.has('dialogue');
    if (!typed) return parseFountain(wordFountain(paragraphs.map(({text})=>text)));
    const records=[], meta={};
    for (const {text,type} of paragraphs) {
      if (!text.trim()) continue;
      if (type==='title' || type==='author') {
        meta[type]=text;
      } else if (type==='split' && text.trim()!=='[Panelcraft shot break]') {
        records.push({type:'action',text});
      } else {
        records.push({type:type || (heading.test(text)?'heading':'action'),text});
      }
    }
    return fromLines(records,meta);
  }
  return parseFountain(await file.text());
}

function rows(project) {
  return project.scenes.flatMap(scene=>[
    {type:'heading',text:scene.title},
    ...scene.shots.flatMap((shot,index)=>[...(index?[{type:'split',text:'[Panelcraft shot break]'}]:[]),...blocksFor(shot)])
  ]);
}

function fountainRow(block) {
  const {type,text}=block;
  if (type==='heading') return heading.test(text)?text.toUpperCase():'.'+text;
  if (type==='split') return '===';
  if (type==='cue') return '@'+text.toUpperCase();
  if (type==='transition') return '> '+text.toUpperCase();
  if (type==='caption') return '> '+text+' <';
  if (type==='note') return '[['+text.replace(/\]\]/g,'] ]')+']]';
  if (type==='lyrics') return text.split('\n').map(line=>'~'+line).join('\n');
  return text;
}
function toFountain(project) {
  let body='';
  for (const block of rows(project)) {
    const spacing=body && ['dialogue','parenthetical'].includes(block.type)?'\n':'\n\n';
    body+=spacing+fountainRow(block);
  }
  const {author,credit,draft,contact}=project.scriptMeta || {};
  const metadata=[`Title: ${project.title}`,credit&&`Credit: ${credit}`,author&&`Author: ${author}`,draft&&`Draft date: ${draft}`,contact&&`Contact: ${contact}`].filter(Boolean).join('\n');
  return metadata+'\n\n'+shotBreaksMarker+body+'\n';
}
function finalDraft(project) {
  const paragraphs=rows(project).map(block=>{
    const type=block.type==='heading'?'Scene Heading':block.type==='split'?'ScriptNote':fdxTypes[block.type];
    const alignment=block.type==='caption'?' Alignment="Center"':'';
    return `<Paragraph Type="${type}"${alignment}><Text>${xml(block.text)}</Text></Paragraph>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><FinalDraft DocumentType="Script" Template="No" Version="1"><Content>${paragraphs}</Content><TitlePage><Content><Paragraph Alignment="Center"><Text>${xml(project.title)}</Text></Paragraph><Paragraph Alignment="Center"><Text>${xml(project.scriptMeta?.author || '')}</Text></Paragraph></Content></TitlePage></FinalDraft>`;
}
function wordParagraph(type,text) {
  const style='PC'+type.charAt(0).toUpperCase()+type.slice(1);
  const visibility=type==='split'?'<w:rPr><w:vanish/></w:rPr>':'';
  const runs=String(text).split('\n').map(line=>`<w:r>${visibility}<w:t xml:space="preserve">${xml(line)}</w:t></w:r>`).join('<w:r><w:br/></w:r>');
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${runs}</w:p>`;
}
async function wordDocument(project) {
  const body=wordParagraph('title',project.title)+(project.scriptMeta?.author?wordParagraph('author',project.scriptMeta.author):'')+'<w:p><w:r><w:br w:type="page"/></w:r></w:p>'+
    rows(project).map(block=>wordParagraph(block.type,block.text)).join('');
  const styles=wordTypes.map(type=>{
    const name='PC'+type.charAt(0).toUpperCase()+type.slice(1);
    const inset={cue:2900,dialogue:1450,parenthetical:2200,lyrics:1450}[type]||0;
    const alignment={title:'center',author:'center',caption:'center',transition:'right'}[type];
    const after=type==='split'?0:150;
    return `<w:style w:type="paragraph" w:styleId="${name}"><w:name w:val="Panelcraft ${type}"/><w:pPr><w:spacing w:after="${after}" w:line="240"/>${inset?`<w:ind w:left="${inset}"/>`:''}${alignment?`<w:jc w:val="${alignment}"/>`:''}</w:pPr><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="24"/>${['title','heading','cue'].includes(type)?'<w:b/>':''}</w:rPr></w:style>`;
  }).join('');
  const contentTypes='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>';
  const rel=(type,target)=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`;
  const namespace='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const zip=await makeZip([
    {name:'[Content_Types].xml',data:contentTypes},{name:'_rels/.rels',data:rel('officeDocument','word/document.xml')},
    {name:'word/_rels/document.xml.rels',data:rel('styles','styles.xml')},
    {name:'word/document.xml',data:`<w:document ${namespace}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="2160"/></w:sectPr></w:body></w:document>`},
    {name:'word/styles.xml',data:`<w:styles ${namespace}>${styles}</w:styles>`}
  ]);
  return new Blob([zip],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}

export async function exportScreenplay(project,format) {
  if (format==='pdf') return makeScreenplayPdf(project.title,project.scriptMeta?.author,rows(project));
  if (format==='docx') return wordDocument(project);
  if (format==='fdx') return new Blob([finalDraft(project)],{type:'application/xml'});
  if (format==='fountain') return new Blob([toFountain(project)],{type:'text/plain;charset=utf-8'});
  const text=[project.title,project.scriptMeta?.author,...rows(project).filter(row=>row.type!=='split').map(row=>row.text)].filter(Boolean).join('\n\n');
  return new Blob([encoder.encode(text)],{type:'text/plain;charset=utf-8'});
}
