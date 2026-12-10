import { makeZip, svgToCanvas, validateProject } from './project.js';
import { escapeHtml, shotSvg } from './renderer.js';

const MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const packageNS = 'http://schemas.openxmlformats.org/package/2006';
const officeNS = 'http://schemas.openxmlformats.org/officeDocument/2006';
const drawingNS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const slideNS = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const namespaces = `xmlns:p="${slideNS}" xmlns:a="${drawingNS}" xmlns:r="${officeNS}/relationships"`;
const contentsNS = 'application/vnd.openxmlformats-officedocument';
const presentationType = `${contentsNS}.presentationml`;
const artNew = '28203E';
const artPaper = 'F6F3FB';
const artInk = '302743';
const artViolet = '69499C';
const lineColor = 'E2DAEE';
const inch = value => Math.round(value * 914400);
const xml = value => escapeHtml(String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/\r\n?/g, '\n'));
const solid = value => `<a:solidFill><a:srgbClr val="${value}"/></a:solidFill>`;
const noLine = '<a:ln><a:noFill/></a:ln>';
const geometry = preset => `<a:prstGeom prst="${preset}"><a:avLst/></a:prstGeom>`;
const position = (x, y, w, h) =>
  `<a:xfrm><a:off x="${inch(x)}" y="${inch(y)}"/><a:ext cx="${inch(w)}" cy="${inch(h)}"/></a:xfrm>`;

const groupStart = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
  + '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const colorMap = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const masterMap = '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
const emptyShapeTree = `<p:spTree>${groupStart}</p:spTree>`;
const emptySlide = `<p:cSld>${emptyShapeTree}</p:cSld>`;

function relationships(items) {
  return `${xmlHeader}<Relationships xmlns="${packageNS}/relationships">${items.map(([id, relation, target]) =>
    `<Relationship Id="${id}" Type="${relation.startsWith('http') ? relation : `${officeNS}/relationships/${relation}`}" Target="${target}"/>`).join('')}</Relationships>`;
}

function paragraphs(text, options) {
  const { size = 14, color = artInk, bold = false, font = 'Aptos', align = 'l' } = options;
  const run = `lang="en-US" sz="${Math.round(size * 100)}" b="${bold ? 1 : 0}"`;
  const textStyle = `${solid(color)}<a:latin typeface="${font}"/>`;
  return String(text ?? '').replace(/\r\n?/g, '\n').split('\n').map(line =>
    `<a:p><a:pPr algn="${align}"><a:lnSpc><a:spcPct val="112000"/></a:lnSpc><a:spcAft><a:spcPts val="180"/></a:spcAft><a:defRPr ${run}>${textStyle}</a:defRPr></a:pPr>`
    + (line ? `<a:r><a:rPr ${run}>${textStyle}</a:rPr><a:t xml:space="preserve">${xml(line)}</a:t></a:r>` : '')
    + `<a:endParaRPr ${run}/></a:p>`
  ).join('');
}

function textBox(id, name, x, y, w, h, text, options = {}) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xml(name)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>`
    + `<p:spPr>${position(x, y, w, h)}${geometry('rect')}<a:noFill/>${noLine}</p:spPr>`
    + `<p:txBody><a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0" wrap="square" anchor="t"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs(text, options)}</p:txBody></p:sp>`;
}

function shape(id, name, x, y, w, h, color, preset = 'rect') {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xml(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>`
    + `<p:spPr>${position(x, y, w, h)}${geometry(preset)}${solid(color)}${noLine}</p:spPr></p:sp>`;
}

function picture(id, title, { x, y, width, height }) {
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Storyboard frame" descr="${xml(title)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>`
    + `<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${position(x, y, width, height)}${geometry('rect')}</p:spPr></p:pic>`;
}

function slide(title, background, body) {
  return `${xmlHeader}<p:sld ${namespaces}><p:cSld name="${xml(title)}"><p:bg><p:bgPr>${solid(background)}<a:effectLst/></p:bgPr></p:bg>`
    + `<p:spTree>${groupStart}${body}</p:spTree></p:cSld>${masterMap}</p:sld>`;
}

function fitArtwork(width, height) {
  const well = { x: .61, y: 1.66, width: 7.45, height: 5.13 };
  const scale = Math.min((well.width - .16) / width, (well.height - .16) / height);
  return { x: well.x + (well.width - width * scale) / 2, y: well.y + (well.height - height * scale) / 2,
    width: width * scale, height: height * scale };
}

function cover(project, count) {
  return slide(project.title, artNew,
    shape(2, 'Left panel', 0, 0, .16, 7.5, 'AB90E5')
    + shape(3, 'Cover accent', 8.52, .8, 4.06, 5.9, '36294E', 'roundRect')
    + shape(4, 'Illustration mat', 9.00, 1.40, 3.1, 4.70, '493664', 'roundRect')
    + shape(5, 'Frame 1', 9.37, 1.9, 2.36, .93, 'A78AD5', 'roundRect')
    + shape(6, 'Frame 2', 9.37, 3.25, 2.36, .93, 'C8AEEF', 'roundRect')
    + shape(7, 'Frame 3', 9.37, 4.6, 2.36, .93, '9573C5', 'roundRect')
    + textBox(8, 'Format', .71, 1.5, 7.01, .29, 'Storyboard', { size: 15, bold: true, color: 'DCC9FF' })
    + textBox(9, 'Project title', .66, 2.0, 7.51, 2.2, project.title, { size: 52, bold: true, color: 'FFFFFF', font: 'Aptos Display' })
    + textBox(10, 'Frame counts', .73, 5.62, 7, .36, `${project.scenes.length} ${project.scenes.length === 1 ? 'scene' : 'scenes'}  /  ${count} ${count === 1 ? 'shot' : 'shots'}`, { size: 17, color: 'E1D0F8' })
    + textBox(11, 'App', .73, 6.73, 7, .27, 'Panelcraft Studio', { size: 11, color: 'BAAACE' })
  );
}

function inSlide(raw, limit) {
  const content = String(raw || '').trim();
  const chars = Array.from(content);
  if (chars.length <= limit) return { text: content, shortened: false };
  const stem = chars.slice(0, limit).join('');
  const boundary = stem.lastIndexOf(' ');
  return { text: `${(boundary > stem.length * .75 ? stem.slice(0, boundary) : stem).trimEnd()}…`, shortened: true };
}

function shotSlide(frame, project, index, total) {
  const { scene, shot, sceneIndex, shotIndex } = frame;
  const seq = `${sceneIndex + 1}.${shotIndex + 1}`;
  const copy = [
    ['Action', shot.notes],
    ['Dialogue', shot.dialogue],
  ].filter(([, text]) => text.trim());
  const fields = copy.map(([key, text]) => ({ key, ...inSlide(text, copy.length > 1 ? 270 : 580) }));
  const showFullText = fields.some(field => field.shortened);
  const square = fields.length > 1 ? 1.43 : 2.95;
  const body = fields.map((field, pos) => {
    const y = 3.30 + pos * 1.56;
    return textBox(15 + pos * 2, `${field.key} label`, 8.49, y, 4.0, .26, field.key, { color: artViolet, size: 12, bold: true })
      + textBox(16 + pos * 2, field.key, 8.49, y + .28, 3.98, square - .33, field.text, { size: 12 });
  }).join('');
  const metadata = [
    ['Camera', [shot.camera, shot.angle].filter(Boolean).join(' / ')],
    ['Location', shot.location],
    ['Duration', `${shot.duration}s`],
  ].filter(([, value]) => value);
  const facts = metadata.map(([label, value], row) => {
    const y = 2.03 + row * .30;
    return textBox(8 + row * 2, `${label} label`, 8.49, y, .84, .26, label, { size: 11, color: artViolet, bold: true })
      + textBox(9 + row * 2, label, 9.40, y, 3.06, .28, value, { size: 11 });
  }).join('');
  return slide(shot.title, artPaper,
    shape(2, 'Header', 0, 0, 13.334, 1.45, artNew)
    + textBox(3, 'Scene and shot', .61, .27, 12.05, .27, `${scene.title} / Shot ${seq}`, { size: 12, color: 'DBC7FA', bold: true })
    + textBox(4, 'Shot title', .60, .59, 12.08, .65, shot.title, { size: 32, color: 'FFFFFF', bold: true, font: 'Aptos Display' })
    + shape(5, 'Image mat', .61, 1.66, 7.45, 5.13, '322846', 'roundRect')
    + picture(6, shot.title, fitArtwork(project.width, project.height))
    + shape(7, 'Shot information panel', 8.24, 1.66, 4.48, 5.13, 'FFFFFF', 'roundRect')
    + facts
    + shape(14, 'Details divider', 8.49, 3.04, 3.99, .013, lineColor)
    + body
    + (showFullText ? textBox(19, 'Presenter notes reference', 8.49, 6.45, 3.98, .22, 'Full text is in the speaker notes.', { size: 10, color: artViolet }) : '')
    + shape(20, 'Footer divider', .61, 7.02, 12.1, .013, lineColor)
    + textBox(21, 'Storyboard title', .62, 7.11, 9.7, .22, project.title, { size: 10, color: '62576F' })
    + textBox(22, 'Frame number', 10.49, 7.11, 2.2, .22, `Frame ${index + 1} of ${total}`, { size: 10, color: '62576F', align: 'r' })
  );
}

function notePlaceholder(id, name, type, body) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr><p:ph type="${type}"${type === 'body' ? ' idx="1"' : ''}/></p:nvPr></p:nvSpPr><p:spPr/>`
    + (body === undefined ? '' : `<p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs(body, { size: 11 })}</p:txBody>`)
    + '</p:sp>';
}

const notesMaster = `${xmlHeader}<p:notesMaster ${namespaces}><p:cSld><p:spTree>${groupStart}`
  + notePlaceholder(2, 'Slide image', 'sldImg') + notePlaceholder(3, 'Notes placeholder', 'body', '')
  + `</p:spTree></p:cSld>${colorMap}<p:notesStyle/></p:notesMaster>`;

function speakerNotes({ scene, shot, sceneIndex, shotIndex }) {
  const content = [
    `${scene.title} / Shot ${sceneIndex + 1}.${shotIndex + 1}`,
    shot.title,
    shot.camera && `Camera: ${shot.camera}`,
    shot.angle && `Angle: ${shot.angle}`,
    shot.location && `Location: ${shot.location}`,
    `Duration: ${shot.duration}s`,
    shot.notes && `\nAction\n${shot.notes}`,
    shot.dialogue && `\nDialogue\n${shot.dialogue}`,
  ].filter(Boolean).join('\n');
  return `${xmlHeader}<p:notes ${namespaces}><p:cSld><p:spTree>${groupStart}`
    + notePlaceholder(2, 'Slide image', 'sldImg') + notePlaceholder(3, 'Speaker notes', 'body', content)
    + `</p:spTree></p:cSld>${masterMap}</p:notes>`;
}

function theme() {
  const palette = {
    dk1: artInk, lt1: 'FFFFFF', dk2: artNew, lt2: artPaper, accent1: artViolet, accent2: '9977CF',
    accent3: 'C88C8E', accent4: '81A69C', accent5: 'D9A36D', accent6: '788AAB', hlink: '5D419D', folHlink: '876996',
  };
  const scheme = Object.entries(palette).map(([key, color]) => `<a:${key}><a:srgbClr val="${color}"/></a:${key}>`).join('');
  const mainFill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const mainLine = width => `<a:ln w="${width}" cap="flat" cmpd="sng" algn="ctr">${mainFill}<a:prstDash val="solid"/><a:miter lim="800000"/><a:headEnd type="none" w="med" len="med"/><a:tailEnd type="none" w="med" len="med"/></a:ln>`;
  return `${xmlHeader}<a:theme xmlns:a="${drawingNS}" name="Panelcraft"><a:themeElements><a:clrScheme name="Panelcraft">${scheme}</a:clrScheme>`
    + '<a:fontScheme name="Panelcraft"><a:majorFont><a:latin typeface="Aptos Display"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>'
    + '<a:minorFont><a:latin typeface="Aptos"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>'
    + `<a:fmtScheme name="Panelcraft"><a:fillStyleLst>${mainFill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${[6350, 12700, 19050].map(mainLine).join('')}</a:lnStyleLst>`
    + `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${mainFill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>`
    + '</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
}

function contentTypes(total) {
  const fixed = [
    ['/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml'],
    ['/docProps/app.xml', `${contentsNS}.extended-properties+xml`],
    ['/ppt/presentation.xml', `${presentationType}.presentation.main+xml`],
    ['/ppt/slideMasters/slideMaster1.xml', `${presentationType}.slideMaster+xml`],
    ['/ppt/slideLayouts/slideLayout1.xml', `${presentationType}.slideLayout+xml`],
    ['/ppt/theme/theme1.xml', `${contentsNS}.theme+xml`],
    ['/ppt/notesMasters/notesMaster1.xml', `${presentationType}.notesMaster+xml`],
  ];
  const dynamic = [];
  for (let i = 1; i <= total; i++) {
    dynamic.push([`/ppt/slides/slide${i}.xml`, `${presentationType}.slide+xml`]);
    if (i > 1) dynamic.push([`/ppt/notesSlides/notesSlide${i}.xml`, `${presentationType}.notesSlide+xml`]);
  }
  const overrides = fixed.concat(dynamic).map(([part, type]) => `<Override PartName="${part}" ContentType="${type}"/>`).join('');
  return `${xmlHeader}<Types xmlns="${packageNS}/content-types">`
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + `<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${overrides}</Types>`;
}

function documentParts(project, total) {
  const date = new Date().toISOString();
  const slideReferences = Array.from({ length: total }, (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('');
  const slideRelations = Array.from({ length: total }, (_, i) => [`rId${i + 3}`, 'slide', `slides/slide${i + 1}.xml`]);
  const parts = [
    ['[Content_Types].xml', contentTypes(total)],
    ['_rels/.rels', relationships([
      ['rId1', 'officeDocument', 'ppt/presentation.xml'],
      ['rId2', `${packageNS}/relationships/metadata/core-properties`, 'docProps/core.xml'],
      ['rId3', 'extended-properties', 'docProps/app.xml'],
    ])],
    ['docProps/core.xml', `${xmlHeader}<cp:coreProperties xmlns:cp="${packageNS}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`
      + `<dc:title>${xml(project.title)}</dc:title><dc:creator>Panelcraft Studio</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${date}</dcterms:created></cp:coreProperties>`],
    ['docProps/app.xml', `${xmlHeader}<Properties xmlns="${officeNS}/extended-properties"><Application>Panelcraft Studio</Application><PresentationFormat>Widescreen</PresentationFormat><Slides>${total}</Slides><Notes>${total - 1}</Notes></Properties>`],
    ['ppt/presentation.xml', `${xmlHeader}<p:presentation ${namespaces}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>`
      + `<p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${slideReferences}</p:sldIdLst>`
      + '<p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/>'
      + '<p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr></p:defaultTextStyle></p:presentation>'],
    ['ppt/_rels/presentation.xml.rels', relationships([
      ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'notesMaster', 'notesMasters/notesMaster1.xml'], ...slideRelations,
    ])],
    ['ppt/slideMasters/slideMaster1.xml', `${xmlHeader}<p:sldMaster ${namespaces}>${emptySlide}${colorMap}`
      + '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>'],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', relationships([
      ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml'],
    ])],
    ['ppt/slideLayouts/slideLayout1.xml', `${xmlHeader}<p:sldLayout ${namespaces} type="blank" preserve="1">${emptySlide}${masterMap}</p:sldLayout>`],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', relationships([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])],
    ['ppt/theme/theme1.xml', theme()],
    ['ppt/notesMasters/notesMaster1.xml', notesMaster],
    ['ppt/notesMasters/_rels/notesMaster1.xml.rels', relationships([['rId1', 'theme', '../theme/theme1.xml']])],
    ['ppt/slides/slide1.xml', cover(project, total - 1)],
    ['ppt/slides/_rels/slide1.xml.rels', relationships([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']])],
  ];
  return parts.map(([name, data]) => ({ name, data }));
}

async function renderPng(project, shot) {
  const scale = Math.min(2, 1500 / Math.max(project.width, project.height));
  const canvas = await svgToCanvas(shotSvg(shot, project), project.width, project.height, scale);
  try {
    return await new Promise((resolve, reject) => canvas.toBlob(
      png => png ? resolve(png) : reject(new Error(`Could not render “${shot.title}” for PowerPoint.`)), 'image/png',
    ));
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}

/** Build a widescreen PowerPoint with native slide text and one image per shot. */
export async function makeStoryboardDeck(project, { onProgress } = {}) {
  const copy = validateProject(project);
  const frames = copy.scenes.flatMap((scene, sceneIndex) =>
    scene.shots.map((shot, shotIndex) => ({ scene, shot, sceneIndex, shotIndex })));
  const files = documentParts(copy, frames.length + 1);

  for (const [index, frame] of frames.entries()) {
    const slideNumber = index + 2;
    const png = await renderPng(copy, frame.shot);
    files.push(
      { name: `ppt/media/frame${slideNumber}.png`, data: png },
      { name: `ppt/slides/slide${slideNumber}.xml`, data: shotSlide(frame, copy, index, frames.length) },
      { name: `ppt/slides/_rels/slide${slideNumber}.xml.rels`, data: relationships([
        ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
        ['rId2', 'image', `../media/frame${slideNumber}.png`],
        ['rId3', 'notesSlide', `../notesSlides/notesSlide${slideNumber}.xml`],
      ]) },
      { name: `ppt/notesSlides/notesSlide${slideNumber}.xml`, data: speakerNotes(frame) },
      { name: `ppt/notesSlides/_rels/notesSlide${slideNumber}.xml.rels`, data: relationships([
        ['rId1', 'notesMaster', '../notesMasters/notesMaster1.xml'],
        ['rId2', 'slide', `../slides/slide${slideNumber}.xml`],
      ]) },
    );
    onProgress?.(index + 1, frames.length);
  }
  const zip = await makeZip(files);
  return new Blob([zip], { type: MIME });
}
