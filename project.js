import { hairStyles, tops, headAngles, bodyAngles, gestures, stances, accessoryStates } from './cast.js';
import { normalizeFonts } from './font-library.js';
import { sanitizeCustomMedia } from './custom-assets.js';
import { cleanKeyframes } from './custom-keyframes.js';
import { normalizeVoiceEffects } from './voice-effects.js';

const DATABASE_NAME = 'panelcraft-studio'
const DATABASE_STORE = 'workspace'
const PROJECTS_KEY = 'projects'
const FALLBACK_KEY = 'panelcraft-projects'
const DEFAULT_COLOR = '#eeeaf6'

export function uid() {
  return globalThis.crypto?.randomUUID?.() ??
    `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

export function newShot(name = 'Untitled shot') {
  return {
    id: uid(),
    title: name,
    notes: '',
    dialogue: '',
    camera: 'Medium shot',
    angle: 'Eye level',
    location: '',
    duration: 3,
    background: 'blank',
    color: DEFAULT_COLOR,
    layers: [],
  }
}

export function newProject(name = 'Untitled storyboard') {
  return {
    id: uid(),
    title: name,
    width: 960,
    height: 540,
    cast: [],
    scenes: [{ id: uid(), title: 'Scene 1', shots: [newShot()] }],
  }
}

function layer(type, name, x, y, width, height, content) {
  return { id: uid(), type, name, x, y, width, height, rotation: 0, opacity: 1, hidden: false, locked: false, ...content }
}

function character(asset, name, x, y, height, pose, expression, flipX = false) {
  return layer('character', name, x, y, Math.round(height * 220 / 340), height, {
    asset,
    options: { pose, expression },
    flipX,
  })
}

function prop(asset, name, x, y, size, rotation = 0) {
  return layer('prop', name, x, y, size, size, { asset, rotation })
}

function speech(text, x, y, width, height, style = 'speech') {
  return layer('bubble', 'Dialogue', x, y, width, height, {
    text, fill: '#fff4d9', color: '#282037', stroke: '#282037', fontSize: 21, style, align: 'center',
  })
}

export function demoProject() {
  const project = newProject('The Midnight Train')
  project.starter='midnight-train'
  project.cast = [
    { id: uid(), name: 'Mara', asset: 'mara', options: { pose: 'standing', expression: 'neutral' } },
    { id: uid(), name: 'Jules', asset: 'jules', options: { pose: 'standing', expression: 'neutral' } },
  ]
  project.scenes = [
    {
      id: uid(),
      title: 'The last platform',
      shots: [
        {
          ...newShot('An unscheduled arrival'),
          notes: 'Mara and Jules wait at the last open platform. A train rolls out of the tunnel with every carriage lit.',
          dialogue: 'Mara: That train isn’t on the schedule.',
          camera: 'Wide shot',
          location: 'East Junction',
          duration: 4,
          background: 'midnight-platform',
          layers: [
            character('jules', 'Jules', 631, 401, 273, 'standing', 'surprised', true),
            character('mara', 'Mara', 466, 368, 353, 'standing', 'neutral'),
            speech('That train isn’t on the schedule.', 267, 126, 300, 99),
          ],
        },
        {
          ...newShot('A ticket for two'),
          notes: 'Mara studies the paper ticket a stranger left on the bench. The date is tomorrow.',
          camera: 'Close-up',
          location: 'East Junction',
          duration: 3,
          background: 'midnight-platform',
          layers: [
            character('mara', 'Mara', 512, 481, 696, 'thinking', 'surprised'),
            prop('suitcase', 'Leather suitcase', 735, 465, 119, -7),
            speech('Tomorrow?', 712, 140, 191, 87, 'thought'),
          ],
        },
        {
          ...newShot('Mind the gap'),
          notes: 'The whistle breaks the silence. Jules steps forward and holds out a hand.',
          dialogue: 'Jules: We can still turn around.',
          camera: 'Medium shot',
          angle: 'Low angle',
          location: 'East Junction',
          duration: 4,
          background: 'midnight-platform',
          layers: [
            character('mara', 'Mara', 312, 389, 305, 'walking', 'neutral'),
            character('jules', 'Jules', 591, 375, 342, 'pointing', 'neutral', true),
            speech('We can still turn around.', 660, 112, 280, 93),
          ],
        },
      ],
    },
    {
      id: uid(),
      title: 'Beyond the station',
      shots: [
        {
          ...newShot('The empty carriage'),
          notes: 'The doors close behind them. At the far end of the carriage, a light flickers three times.',
          dialogue: 'Jules: Did you see that?',
          camera: 'Wide shot',
          location: 'Train carriage',
          duration: 5,
          background: 'night-carriage',
          layers: [
            character('mara', 'Mara', 403, 399, 279, 'walking', 'surprised'),
            character('jules', 'Jules', 574, 408, 261, 'pointing', 'surprised'),
            prop('suitcase', 'Leather suitcase', 679, 454, 116, 6),
            speech('Did you see that?', 693, 150, 238, 92),
          ],
        },
        {
          ...newShot('A city out of time'),
          notes: 'Outside the windows, the city is upside down. Across the river, dawn has already arrived.',
          camera: 'Establishing shot',
          angle: 'High angle',
          location: 'Across the river',
          duration: 6,
          background: 'neon-crossing',
          layers: [],
        },
      ],
    },
  ]
  upgradeMidnightTrain(project)
  return project
}

const midnightMotion={
  'An unscheduled arrival':['push-in',.65,{mara:['float',.17],jules:['drift',.2]}],
  'A ticket for two':['push-in',.5,{}],
  'Mind the gap':['pan-right',.38,{mara:['walk-right',.66]}],
  'The empty carriage':['pull-out',.62,{mara:['walk-right',.45],jules:['float',.2]}],
  'A city out of time':['pan-left',.64,{}],
};

export function isMidnightTrain(project) {
  return project?.starter==='midnight-train' || (project?.title==='The Midnight Train' && project.scenes?.some(scene=>
    scene.title==='The last platform' && scene.shots?.some(shot=>shot.title==='An unscheduled arrival' && shot.background==='midnight-platform')));
}

export function upgradeMidnightTrain(project) {
  if (!isMidnightTrain(project) || project.video?.motionSample===true) return;
  project.starter='midnight-train';
  const video=project.video ||= {};
  video.motionSample=true;
  if (video.speakDialogue===undefined) video.speakDialogue=true;
  for (const scene of project.scenes) for (const shot of scene.shots) {
    const motion=Object.hasOwn(midnightMotion,shot.title)?midnightMotion[shot.title]:null;
    if (!motion) continue;
    const [type,strength,layers]=motion;
    shot.motion ||= {type,strength};
    for (const layer of shot.layers) {
      const rule=layer.type==='character' && Object.hasOwn(layers,layer.asset) && layers[layer.asset];
      if (rule) layer.motion ||= {type:rule[0],strength:rule[1]};
    }
  }
}

const validTypes = new Set(['character', 'prop', 'image', 'bubble', 'text', 'shape', 'drawing'])
const validShapes = new Set(['rect', 'ellipse', 'arrow', 'star', 'line'])
const validPoses = new Set(['standing', 'walking', 'waving', 'sitting', 'running', 'pointing', 'thinking'])
const validExpressions = new Set(['neutral', 'happy', 'sad', 'angry', 'surprised'])
const validAlignments = new Set(['left', 'center', 'right'])
const characterChoices = {hairStyle:hairStyles,top:tops,headAngle:headAngles,bodyAngle:bodyAngles,gesture:gestures,stance:stances,glasses:accessoryStates,beard:accessoryStates}
const validBlocks = new Set(['action','cue','dialogue','parenthetical','transition','caption','note','lyrics'])
export const looks = [['original','Original'],['noir','Silver nitrate'],['sepia','Warm archive'],['blue','Blue hour'],['pastel','Soft color'],['punch','High contrast']]
const validTransitions = new Set(['cut','crossfade','fade-black','wipe-left','wipe-right','slide-left','zoom'])
const cameraMotionTypes=new Set(['none','push-in','pull-out','pan-left','pan-right','pan-up','pan-down','handheld'])
const layerMotionTypes=new Set(['none','walk-left','walk-right','drift','float','bounce','enter-left','enter-right','rise','pulse'])

function cleanMotion(value, choices) {
  return choices.has(value?.type)?{type:value.type,strength:numberBetween(value.strength,0,1,.5)}:undefined;
}

function cleanText(value, length, fallback = '') {
  return typeof value === 'string' ? value.replace(/\u0000/g, '').slice(0, length) : fallback
}

function title(value, fallback) {
  return cleanText(value, 150).trim() || fallback
}

function numberBetween(value, min, max, fallback) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback
}

function identifier(value, fallback = '') {
  return typeof value === 'string' && /^[\w-]{1,100}$/.test(value) ? value : fallback
}

function colorValue(value, fallback, transparent = false) {
  if (transparent && value === 'none') return value
  return typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)
    ? value : fallback
}

function list(value, max, message) {
  if (!Array.isArray(value) || value.length > max) throw new Error(message)
  return value
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function characterOptions(value) {
  const input = isObject(value) ? value : {}
  const output = {
    pose: validPoses.has(input.pose) ? input.pose : 'standing',
    expression: validExpressions.has(input.expression) ? input.expression : 'neutral',
  }
  for (const choice of ['skin', 'outfit', 'hair']) {
    const color = colorValue(input[choice], '')
    if (color) output[choice] = color
  }
  for (const [choice,values] of Object.entries(characterChoices)) if (values.includes(input[choice])) output[choice]=input[choice]
  return output
}

function cleanAudio(value) {
  if (!isObject(value)) return null
  if (typeof value.src !== 'string' || value.src.length > 11_300_000 ||
    !/^data:(?:audio\/(?:webm|ogg|mpeg|mp3|wav|x-wav|mp4|aac|x-m4a|flac|x-flac|aiff|x-aiff)|video\/webm)(?:;codecs=[a-z0-9,._ -]+)?;base64,[a-z0-9+/]+={0,2}$/i.test(value.src)) return null
  return {name:title(value.name,'Audio track'),src:value.src,volume:numberBetween(value.volume,0,1,1),start:numberBetween(value.start,0,3600,0),muted:value.muted===true}
}

function cleanProperties(value, allowed) {
  const result={}
  if (!isObject(value)) return result
  for (const [key,content] of Object.entries(value)) if (allowed.has(key)) result[key]=cleanText(content,400)
  return result
}

function rasterUrl(value) {
  if (typeof value !== 'string' || value.length > 22_000_000) return ''
  const match = /^data:image\/(png|jpe?g|webp|gif|avif);base64,([\da-z+/]+={0,2})$/i.exec(value)
  if (!match || match[2].length % 4 !== 0) return ''
  const [, subtype, payload] = match
  const kind = subtype.toLowerCase()
  const header = atob(payload.slice(0, 32))
  const matchesType = {
    png: header.startsWith('\x89PNG\r\n\x1a\n'),
    jpeg: header.startsWith('\xff\xd8\xff'),
    jpg: header.startsWith('\xff\xd8\xff'),
    webp: header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP',
    gif: /^GIF8[79]a/.test(header),
    avif: header.slice(4, 8) === 'ftyp' && /avi[fs]/.test(header.slice(8)),
  }
  return matchesType[kind] ? `data:image/${kind === 'jpg' ? 'jpeg' : kind};base64,${payload}` : ''
}

function cleanLayer(input, uniqueId) {
  if (!isObject(input) || !validTypes.has(input.type)) throw new Error('A shot contains an unsupported layer.')
  const { type } = input
  const output = {
    id: uniqueId(input.id),
    type,
    name: title(input.name, 'Layer'),
    x: numberBetween(input.x, -8000, 12000, 480),
    y: numberBetween(input.y, -8000, 12000, 270),
    width: numberBetween(input.width, 1, 8000, 120),
    height: numberBetween(input.height, 1, 8000, 120),
    rotation: numberBetween(input.rotation, -36000, 36000, 0) % 360,
    opacity: numberBetween(input.opacity, 0, 1, 1),
    hidden: input.hidden === true,
    locked: input.locked === true,
    flipX: input.flipX === true,
    group: identifier(input.group),
    motion: cleanMotion(input.motion,layerMotionTypes),
    keyframes: cleanKeyframes(input.keyframes,'layer'),
  }
  switch (type) {
    case 'character':
      return { ...output, asset: identifier(input.asset, 'mara'), options: characterOptions(input.options) }
    case 'prop':
      return { ...output, asset: identifier(input.asset) }
    case 'image': {
      const src = rasterUrl(input.src)
      if (!src) throw new Error('A layer has an invalid image. Import a PNG, JPEG, WebP, GIF, or AVIF under 16 MB.')
      return { ...output, src, brightness:numberBetween(input.brightness,20,200,100), contrast:numberBetween(input.contrast,0,200,100),
        saturation:numberBetween(input.saturation,0,200,100), exposure:numberBetween(input.exposure,-100,100,0), grayscale:input.grayscale===true,
        crop:numberBetween(input.crop,100,300,100),cropX:numberBetween(input.cropX,-100,100,0),cropY:numberBetween(input.cropY,-100,100,0),
        erasures:Array.isArray(input.erasures)?input.erasures.slice(0,100).filter(isObject).map(stroke=>({
          width:numberBetween(stroke.width,.005,.5,.06),points:Array.isArray(stroke.points)?stroke.points.slice(0,1500).filter(point=>Array.isArray(point)&&point.length===2)
            .map(([x,y])=>[numberBetween(x,0,1,0),numberBetween(y,0,1,0)]):[]
        })):[] }
    }
    case 'bubble':
    case 'text':
      return {
        ...output,
        text: cleanText(input.text, 8000),
        fill: colorValue(input.fill, type === 'bubble' ? '#fff4d9' : 'none', true),
        color: colorValue(input.color, '#282037'),
        stroke: colorValue(input.stroke, '#282037', true),
        fontSize: numberBetween(input.fontSize, 4, 350, 22),
        style: identifier(input.style, type === 'bubble' ? 'speech' : 'plain'),
        align: validAlignments.has(input.align) ? input.align : 'center',
        font: identifier(input.font,'sans'),
      }
    case 'shape':
      return {
        ...output,
        shape: validShapes.has(input.shape) ? input.shape : 'rect',
        fill: colorValue(input.fill, '#efac71', true),
        stroke: colorValue(input.stroke, '#282037', true),
        widthPx: numberBetween(input.widthPx, 0, 72, 3),
      }
    case 'drawing':
      return {
        ...output,
        stroke: colorValue(input.stroke, '#282037'),
        widthPx: numberBetween(input.widthPx, 1, 72, 4),
        points: list(input.points, 20_000, 'A freehand layer contains too many points or is damaged.')
          .filter(point => Array.isArray(point) && point.length === 2)
          .map(([x, y]) => [numberBetween(x, 0, 1, 0), numberBetween(y, 0, 1, 0)]),
      }
  }
}

export function validateProject(input) {
  if (!isObject(input)) throw new Error('Choose a Panelcraft project JSON file.')
  const scenes = list(input.scenes, 100, 'A project must contain a scenes list with at most 100 scenes.')
  const ids = new Set()
  const uniqueId = value => {
    let id = identifier(value)
    while (!id || ids.has(id)) id = uid()
    ids.add(id)
    return id
  }
  const id = uniqueId(input.id)
  const cast = list(input.cast ?? [], 300, 'The project has an invalid cast list.').map(member => {
    if (!isObject(member)) throw new Error('The project has an invalid cast member.')
    return {
      id: uniqueId(member.id),
      name: title(member.name, 'Character'),
      asset: identifier(member.asset, 'mara'),
      options: characterOptions(member.options),
    }
  })
  let shotCount = 0
  let layerCount = 0
  let imageLength = 0
  const customColumns=Array.isArray(input.customColumns)?input.customColumns.slice(0,12).filter(isObject).map(column=>({
    id:uniqueId(column.id),name:title(column.name,'Property')
  })):[]
  const propertyKeys=new Set(customColumns.map(column=>column.id))
  const originalKeys=new Set(Array.isArray(input.customColumns)?input.customColumns.map(column=>column?.id).filter(key=>propertyKeys.has(key)):[])
  const scriptMeta=isObject(input.scriptMeta)?input.scriptMeta:{}
  const bible=isObject(input.bible)?input.bible:{}
  const media=sanitizeCustomMedia(input.media)
  const backgrounds=new Set(media.filter(asset=>asset.kind==='background').map(asset=>asset.id))
  const voice=cleanAudio(input.video?.voice)
  if (voice) voice.effects=normalizeVoiceEffects(input.video.voice.effects)
  return {
    id,
    title: title(input.title, 'Untitled storyboard'),
    starter: input.starter==='midnight-train'?'midnight-train':undefined,
    width: Math.round(numberBetween(input.width, 120, 3840, 960)),
    height: Math.round(numberBetween(input.height, 120, 3840, 540)),
    cast,
    media,
    customColumns,
    fonts:normalizeFonts(input.fonts),
    look:looks.some(([key])=>key===input.look)?input.look:'original',
    scriptMeta:Object.fromEntries(['title','credit','author','draft','contact'].map(key=>[key,cleanText(scriptMeta[key],350)])),
    bible:{synopsis:cleanText(bible.synopsis,5000),cover:identifier(bible.cover),color:colorValue(bible.color,'#26203d'),
      notes:Object.fromEntries(Object.entries(isObject(bible.notes)?bible.notes:{}).slice(0,300).filter(([key])=>/^[a-z0-9-]{1,120}$/i.test(key)).map(([key,value])=>[key,cleanText(value,1200)]))},
    video:{music:cleanAudio(input.video?.music),voice,motionSample:input.video?.motionSample===true || undefined,
      speakDialogue:typeof input.video?.speakDialogue==='boolean'?input.video.speakDialogue:undefined},
    scenes: scenes.length ? scenes.map((scene, index) => {
      if (!isObject(scene)) throw new Error('The project has an invalid scene.')
      const sceneId = uniqueId(scene.id)
      const shots = list(scene.shots, 500, 'A scene must contain a shots list with at most 500 shots.')
      shotCount += shots.length
      if (shotCount > 1000) throw new Error('One project can contain up to 1,000 shots.')
      return {
        id: sceneId,
        title: title(scene.title, `Scene ${index + 1}`),
        shots: shots.length ? shots.map(shot => {
          if (!isObject(shot)) throw new Error('The project has an invalid shot.')
          const layers = list(shot.layers ?? [], 500, 'A shot can contain up to 500 layers.')
          layerCount += layers.length
          if (layerCount > 20_000) throw new Error('This project has too many layers.')
          return {
            id: uniqueId(shot.id),
            title: title(shot.title, 'Untitled shot'),
            notes: cleanText(shot.notes, 8000),
            dialogue: cleanText(shot.dialogue, 8000),
            camera: cleanText(shot.camera, 100, 'Medium shot'),
            angle: cleanText(shot.angle, 100, 'Eye level'),
            location: cleanText(shot.location, 150),
            duration: numberBetween(shot.duration, 0.25, 600, 3),
            background: identifier(shot.background, 'blank'),
            backgroundAsset: backgrounds.has(shot.backgroundAsset)?shot.backgroundAsset:undefined,
            backgroundFit:['cover','contain'].includes(shot.backgroundFit)?shot.backgroundFit:undefined,
            color: colorValue(shot.color, DEFAULT_COLOR),
            look:looks.some(([key])=>key===shot.look)?shot.look:'',
            transition:validTransitions.has(shot.transition?.type)?{type:shot.transition.type,duration:numberBetween(shot.transition.duration,.1,3,.5)}:undefined,
            motion:cleanMotion(shot.motion,cameraMotionTypes),
            keyframes:cleanKeyframes(shot.keyframes,'camera'),
            voice:['warm','bright','deep'].includes(shot.voice)?shot.voice:undefined,
            dialogueEnabled:typeof shot.dialogueEnabled==='boolean'?shot.dialogueEnabled:undefined,
            properties:cleanProperties(shot.properties,originalKeys),
            blocks:Array.isArray(shot.blocks)?shot.blocks.slice(0,200).filter(block=>validBlocks.has(block?.type)&&typeof block.text==='string').map(block=>({type:block.type,text:cleanText(block.text,8000)})):undefined,
            layers: layers.map(value => {
              const clean = cleanLayer(value, uniqueId)
              imageLength += clean.src?.length ?? 0
              if (imageLength > 100_000_000) throw new Error('This project contains more than 75 MB of images.')
              return clean
            }),
          }
        }) : [newShot()],
      }
    }) : [{ id: uid(), title: 'Scene 1', shots: [newShot()] }],
  }
}

let databasePromise
let pendingSave = Promise.resolve()
let lastSavedAt = 0

function database() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(DATABASE_STORE)
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Another tab is blocking project storage.'))
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          databasePromise = undefined
        }
        resolve(db)
      }
    }).catch(error => {
      databasePromise = undefined
      throw error
    })
  }
  return databasePromise
}

async function transaction(mode, operation) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DATABASE_STORE, mode)
    const request = operation(tx.objectStore(DATABASE_STORE))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error ?? new Error('Project storage was interrupted.'))
    tx.onerror = () => reject(tx.error ?? request.error)
  })
}

function fallbackWorkspace() {
  try {
    return JSON.parse(localStorage.getItem(FALLBACK_KEY))
  } catch {
    return null
  }
}

function usableWorkspace(workspace) {
  return isObject(workspace) && Array.isArray(workspace.projects) && workspace.projects.length > 0
}

export async function loadProjects() {
  await pendingSave
  const stored = await transaction('readonly', store => store.get(PROJECTS_KEY)).catch(() => null)
  const backup = fallbackWorkspace()
  lastSavedAt = Math.max(lastSavedAt, Number(stored?.savedAt) || 0, Number(backup?.savedAt) || 0)
  if (usableWorkspace(backup) && (!usableWorkspace(stored) || backup.savedAt > stored.savedAt)) return backup.projects
  if (usableWorkspace(stored)) return stored.projects
  return [demoProject()]
}

export function saveProjects(projects) {
  lastSavedAt = Math.max(Date.now(), lastSavedAt + 1)
  const workspace = { savedAt: lastSavedAt, projects: structuredClone(projects) }
  const result = pendingSave.then(async () => {
    try {
      await transaction('readwrite', store => store.put(workspace, PROJECTS_KEY))
    } catch {
      try {
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(workspace))
      } catch {
        throw new Error('Browser storage is full or unavailable. Export your project to keep your changes.')
      }
    }
  })
  pendingSave = result.catch(() => undefined)
  return result
}

export function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function svgToCanvas(svgMarkup, width, height, multiplier = 1) {
  const canvas = document.createElement('canvas')
  const scale = numberBetween(multiplier, 0.1, 4, 1)
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  if (canvas.width > 8192 || canvas.height > 8192 || canvas.width * canvas.height > 32_000_000) {
    throw new Error('This image size exceeds the browser export limit. Select a lower resolution.')
  }

  const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('The shot could not be rendered for export.'))
      image.src = url
    })
    const drawing = canvas.getContext('2d')
    if (!drawing) throw new Error('Image export is unavailable in this browser.')
    drawing.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

function csvCell(value) {
  const text = String(value ?? '')
  const safe = typeof value !== 'number' && /^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export function shotListCsv(project) {
  const custom=project.customColumns || []
  const columns = ['Scene number', 'Scene', 'Shot number', 'Shot', 'Size', 'Angle', 'Location', 'Duration (seconds)', 'Dialogue', 'Notes','Cast',...custom.map(column=>column.name)]
  const rows = project.scenes.flatMap((scene, sceneIndex) => scene.shots.map((shot, shotIndex) => [
    sceneIndex + 1, scene.title, shotIndex + 1, shot.title, shot.camera, shot.angle, shot.location, shot.duration, shot.dialogue, shot.notes,
    [...new Set(shot.layers.filter(layer=>layer.type==='character'&&!layer.hidden).map(layer=>layer.name))].join(', '),...custom.map(column=>shot.properties?.[column.id]),
  ]))
  return [columns, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

const bytes = new TextEncoder()

const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let remainder = byte
  for (let bit = 0; bit < 8; bit += 1) {
    remainder = (remainder >>> 1) ^ ((remainder & 1) ? 0xedb88320 : 0)
  }
  return remainder >>> 0
})

function crc32(data) {
  let remainder = 0xffffffff
  for (const octet of data) remainder = (remainder >>> 8) ^ crcTable[(remainder ^ octet) & 0xff]
  return (remainder ^ 0xffffffff) >>> 0
}

async function fileBytes(data) {
  if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer())
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  if (typeof data === 'string') return bytes.encode(data)
  throw new Error('An export file contains an unsupported data format.')
}

export async function makeZip(files) {
  if (!files.length || files.length >= 65535) throw new Error('Choose between 1 and 65,534 files to export.')
  const parts = []
  const directory = []
  const names = new Set()
  const now = new Date()
  const dosDate = ((Math.max(1980, Math.min(now.getFullYear(), 2107)) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  let offset = 0
  let directoryLength = 0

  for (const file of files) {
    const name = file.name.replace(/\\/g, '/')
    const encodedName = bytes.encode(name)
    if (!name || /[\u0000:]/.test(name) || name.split('/').some(part => !part || part === '.' || part === '..') ||
      names.has(name) || encodedName.length > 65535) {
      throw new Error('An export has a duplicate or invalid filename.')
    }
    names.add(name)
    const data = await fileBytes(file.data)
    const checksum = crc32(data)
    if (offset + 30 + encodedName.length + data.length >= 0xffffffff) {
      throw new Error('This export exceeds the 4 GB ZIP limit.')
    }

    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x800, true)
    local.setUint16(10, dosTime, true)
    local.setUint16(12, dosDate, true)
    local.setUint32(14, checksum, true)
    local.setUint32(18, data.length, true)
    local.setUint32(22, data.length, true)
    local.setUint16(26, encodedName.length, true)
    parts.push(local.buffer, encodedName, data)

    const central = new DataView(new ArrayBuffer(46))
    central.setUint32(0, 0x02014b50, true)
    central.setUint16(4, 20, true)
    central.setUint16(6, 20, true)
    central.setUint16(8, 0x800, true)
    central.setUint16(12, dosTime, true)
    central.setUint16(14, dosDate, true)
    central.setUint32(16, checksum, true)
    central.setUint32(20, data.length, true)
    central.setUint32(24, data.length, true)
    central.setUint16(28, encodedName.length, true)
    central.setUint32(42, offset, true)
    directory.push(central.buffer, encodedName)
    offset += local.byteLength + encodedName.length + data.length
    directoryLength += central.byteLength + encodedName.length
  }

  if (offset + directoryLength + 22 >= 0xffffffff) throw new Error('This export exceeds the 4 GB ZIP limit.')
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, directoryLength, true)
  end.setUint32(16, offset, true)
  return new Blob([...parts, ...directory, end.buffer], { type: 'application/zip' })
}

const winAnsi = new Map(
  Array.from('€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ',
    (character, index) => [character, 0x80 + index]).filter(([character]) => character !== '\u0000'),
)

function pdfText(text) {
  const result = []
  for (const character of text) {
    const code = character.codePointAt(0)
    const byte = (code >= 32 && code < 127) || (code >= 160 && code <= 255)
      ? code : winAnsi.get(character)
    if (byte === undefined) return null
    result.push(byte.toString(16).padStart(2, '0'))
  }
  return `<${result.join('')}>`
}

function wrapText(value, width, measure) {
  const lines = []
  for (const paragraph of value.split(/\r\n|\n|\r/)) {
    let line = ''
    for (const word of paragraph.trim().split(/[\t ]+/)) {
      const candidate = line ? `${line} ${word}` : word
      if (measure(candidate).width <= width) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      line = ''
      if (measure(word).width <= width) {
        line = word
        continue
      }
      for (const character of word) {
        if (line && measure(line + character).width > width) {
          lines.push(line)
          line = ''
        }
        line += character
      }
    }
    lines.push(line)
  }
  return lines
}

function pdfNumber(value) {
  return String(Math.round(value * 100) / 100)
}

function newCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('PDF export is unavailable in this browser.')
  return { canvas, context }
}

async function jpeg(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.93))
  if (!blob) throw new Error('The browser could not prepare a PDF image.')
  return new Uint8Array(await blob.arrayBuffer())
}

async function pdfImage(source) {
  const scale = Math.min(1, 1600 / Math.max(source.width, source.height))
  const { canvas, context } = newCanvas(source.width * scale, source.height * scale)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return { data: await jpeg(canvas), width: canvas.width, height: canvas.height }
}

function pdfStream(data, extra = '') {
  const payload = typeof data === 'string' ? bytes.encode(data) : data
  return [`<< /Length ${payload.byteLength}${extra} >>\nstream\n`, payload, '\nendstream']
}

function jpegStream(image) {
  const { width, height, data } = image
  return pdfStream(data, ` /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`)
}

function placeImage(name, x, y, width, height) {
  return `q ${pdfNumber(width)} 0 0 ${pdfNumber(height)} ${pdfNumber(x)} ${pdfNumber(y)} cm /${name} Do Q\n`
}

function pageLabels(labels, height) {
  const encoded = labels.map(label => pdfText(label.text))
  if (encoded.includes(null)) return null
  return labels.map(({ x, y, size, bold, color }, index) =>
    `BT /${bold ? 'Bold' : 'Regular'} ${size} Tf ${color.join(' ')} rg 1 0 0 1 ${x} ${pdfNumber(height - y)} Tm ${encoded[index]} Tj ET\n`).join('')
}

async function rasterLabels(labels, width, height) {
  const { canvas, context } = newCanvas(width * 2, height * 2)
  context.scale(2, 2)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  for (const { text, x, y, size, bold, color } of labels) {
    context.fillStyle = `rgb(${color.map(channel => Math.round(channel * 255)).join(',')})`
    context.font = `${bold ? 'bold ' : ''}${size}px ${labels[0]?.font || 'Arial, sans-serif'}`
    context.fillText(text, x, y)
  }
  return { data: await jpeg(canvas), width: canvas.width, height: canvas.height }
}

function buildPdf(objects) {
  const header = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 226, 227, 207, 211, 10])
  const parts = [header]
  const offsets = [0]
  let offset = header.byteLength
  for (let index = 1; index < objects.length; index += 1) {
    offsets.push(offset)
    for (const part of [`${index} 0 obj\n`, ...objects[index], '\nendobj\n']) {
      const encoded = typeof part === 'string' ? bytes.encode(part) : part
      parts.push(encoded)
      offset += encoded.byteLength
    }
  }
  const lines = offsets.slice(1).map(position => `${String(position).padStart(10, '0')} 00000 n \n`)
  parts.push(`xref\n0 ${objects.length}\n0000000000 65535 f \n`, ...lines,
    `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

export async function makeStoryboardPdf(pages) {
  if (!Array.isArray(pages) || !pages.length) throw new Error('Add a shot before exporting a PDF.')
  const objects = [null, ['<< /Type /Catalog /Pages 2 0 R >>'], null]
  const add = body => objects.push(Array.isArray(body) ? body : [body]) - 1
  const regular = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  const pageIds = []
  const { context } = newCanvas(1, 1)
  const ink = [0.16, 0.13, 0.21]
  const secondary = [0.35, 0.32, 0.41]
  const margin = 36

  for (const [index, page] of pages.entries()) {
    const portrait = page.canvas.height > page.canvas.width
    const width = portrait ? 612 : 792
    const height = portrait ? 792 : 612
    const lineWidth = width - 2 * margin - 6
    const title = String(page.title || `Shot ${index + 1}`)
    const meta = Array.isArray(page.meta) ? page.meta.filter(Boolean).join('  /  ') : String(page.meta ?? '')
    const textRows = []
    context.font = '11px Arial, sans-serif'
    for (const [heading, content] of [['Dialogue', page.dialogue], ['Shot notes', page.notes]]) {
      if (!content?.trim()) continue
      textRows.push({ text: heading, size: 10, bold: true, step: 17, gap: textRows.length ? 8 : 0 })
      for (const text of wrapText(content.trim(), lineWidth, context.measureText.bind(context))) {
        textRows.push({ text, size: 11, bold: false, step: 15, gap: 0 })
      }
    }

    const artImage = add(jpegStream(await pdfImage(page.canvas)))
    const titleRows = []
    context.font = 'bold 23px Arial, sans-serif'
    for (const text of wrapText(title, lineWidth, context.measureText.bind(context))) {
      titleRows.push({ text, size: 23, bold: true, step: 27, gap: 0 })
    }
    if (meta) {
      context.font = '11px Arial, sans-serif'
      for (const text of wrapText(meta, lineWidth, context.measureText.bind(context))) {
        titleRows.push({ text, size: 11, bold: false, step: 15, gap: 0 })
      }
    }

    let rowIndex = 0
    let continued = false
    do {
      let y = 49
      const labels = []
      const headerRows = continued ? [
        { text: `Shot ${index + 1} • continued`, size: 17, bold: true, step: 27, gap: 0 },
      ] : titleRows
      for (const row of headerRows) {
        labels.push({ text: row.text, x: margin, y, size: row.size, bold: row.bold, color: row.bold ? ink : secondary })
        y += row.step
      }

      let artCommand = ''
      const resources = []
      if (!continued) {
        const textHeight = Math.min(124, textRows.reduce((total, row) => total + row.step + row.gap, 0))
        const scale = Math.max(0.01, Math.min((width - 2 * margin) / page.canvas.width,
          (height - y - 2 * margin - textHeight) / page.canvas.height))
        const artWidth = page.canvas.width * scale
        const artHeight = page.canvas.height * scale
        const x = (width - artWidth) / 2
        artCommand = placeImage('Artwork', x, height - y - artHeight, artWidth, artHeight)
        resources.push(`/Artwork ${artImage} 0 R`)
        y += artHeight + 25
      }

      while (rowIndex < textRows.length) {
        const row = textRows[rowIndex]
        if (y + row.gap > height - margin - (row.bold ? 25 : 9)) break
        y += row.gap
        labels.push({ text: row.text, x: margin, y, size: row.size, bold: row.bold, color: ink })
        y += row.step
        rowIndex += 1
      }
      labels.push({ text: `Shot ${index + 1} of ${pages.length}`, x: margin, y: height - 21, size: 9, bold: false, color: secondary })

      let labelsCommand = pageLabels(labels, height)
      if (labelsCommand === null) {
        const labelsImage = add(jpegStream(await rasterLabels(labels, width, height)))
        labelsCommand = placeImage('Labels', 0, 0, width, height)
        resources.push(`/Labels ${labelsImage} 0 R`)
      }
      const stream = add(pdfStream(labelsCommand + artCommand))
      pageIds.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${stream} 0 R /Resources << /Font << /Regular ${regular} 0 R /Bold ${bold} 0 R >> /XObject << ${resources.join(' ')} >> >> >>`))
      continued = true
    } while (rowIndex < textRows.length)
  }
  objects[2] = [`<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`]
  return buildPdf(objects)
}

export async function makeScreenplayPdf(title, author, rows) {
  const objects=[null,['<< /Type /Catalog /Pages 2 0 R >>'],null];
  const add=body=>objects.push(Array.isArray(body)?body:[body])-1;
  const regular=add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  const bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');
  const pages=[];
  const {context}=newCanvas(1,1);
  const width=612,height=792,font='Courier New, monospace',ink=[0.1,0.1,0.1];
  const makeLabel=(text,x,y,bold=false)=>({text,x,y,size:12,color:ink,bold,font});
  async function addPage(labels) {
    let command=pageLabels(labels,height), art='';
    if (command===null) {
      const artwork=add(jpegStream(await rasterLabels(labels,width,height)));
      command=placeImage('Artwork',0,0,width,height);
      art=` /XObject << /Artwork ${artwork} 0 R >>`;
    }
    const stream=add(pdfStream(command));
    pages.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${stream} 0 R /Resources << /Font << /Regular ${regular} 0 R /Bold ${bold} 0 R >>${art} >> >>`));
  }
  const centered=(text,y,bold)=>makeLabel(text,(width-context.measureText(text).width)/2,y,bold);
  context.font=`12px ${font}`;
  const cover=wrapText(String(title).toUpperCase(),420,context.measureText.bind(context)).map((line,index)=>centered(line,332+index*16,true));
  if (author) cover.push(centered(String(author).slice(0,75),365+cover.length*16,false));
  await addPage(cover);
  let labels=[],y=77;
  async function flush() {
    if (!labels.length) return;
    labels.push(makeLabel(`${pages.length}.`,526,39));
    await addPage(labels);
    labels=[];y=77;
  }
  const indents={cue:[297,213],dialogue:[180,250],parenthetical:[217,220],lyrics:[180,250],transition:[345,170],caption:[144,330]};
  for (const row of rows) {
    if (['split','note'].includes(row.type)) continue;
    const [x,lineWidth]=indents[row.type]||[108,420];
    const upper=['heading','cue','transition'].includes(row.type);
    const lines=wrapText(upper?row.text.toUpperCase():row.text,lineWidth,context.measureText.bind(context));
    if (row.type==='cue' && y>676) await flush();
    for (const line of lines) {
      if (y>718) await flush();
      labels.push(makeLabel(line,x,y,row.type==='heading'));
      y+=14;
    }
    if (!['cue','parenthetical'].includes(row.type)) y+=14;
  }
  await flush();
  objects[2]=[`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(id=>`${id} 0 R`).join(' ')}] >>`];
  return buildPdf(objects);
}
