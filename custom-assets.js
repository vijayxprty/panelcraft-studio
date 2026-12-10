const imageLimits = { background: 2048, character: 1400 };
const thumbLimits = { background: 384, character: 270 };
const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const MAX_INPUT_PIXELS = 40_000_000;
const MAX_INPUT_EDGE = 16_384;

export const customMediaLimits = {
  maxAssets: 64,
  maxAssetBytes: 1_800_000,
  maxThumbBytes: 120_000,
  maxEncodedLength: 48_000_000,
};

const validId = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
const mimePrefix = /^data:image\/(?:png|jpeg|webp);base64,/i;
const encodedImage = /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/]+={0,2})$/i;
const jpegFrames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function inspectJpeg(bytes, view) {
  let cursor = 2;
  while (cursor + 4 <= bytes.length && bytes[cursor] === 0xff) {
    while (bytes[cursor] === 0xff) cursor++;
    const marker = bytes[cursor++];
    if (marker === 0xda || marker === 0xd9 || cursor + 2 > bytes.length) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const size = view.getUint16(cursor);
    if (size < 2 || cursor + size > bytes.length) break;
    if (jpegFrames.has(marker) && size >= 8) {
      return { mime: 'image/jpeg', width: view.getUint16(cursor + 5), height: view.getUint16(cursor + 3) };
    }
    cursor += size;
  }
  return null;
}

function inspectWebp(bytes, view) {
  const kind = String.fromCharCode(...bytes.subarray(12, 16));
  const uint24 = offset => bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
  if (kind === 'VP8X' && bytes.length >= 30 && view.getUint32(16, true) === 10) {
    return { mime: 'image/webp', width: uint24(24) + 1, height: uint24(27) + 1 };
  }
  if (kind === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
    const packed = view.getUint32(21, true);
    return { mime: 'image/webp', width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
  }
  if (kind === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) {
    return {
      mime: 'image/webp',
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
    };
  }
  return null;
}

function inspectRaster(bytes) {
  if (bytes.length < 24) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a &&
      view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452) {
    return { mime: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (view.getUint16(0) === 0xffd8) return inspectJpeg(bytes, view);
  if (view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57454250) return inspectWebp(bytes, view);
  return null;
}

function decodePrefix(base64, size) {
  return Uint8Array.from(atob(base64.slice(0, size)), character => character.charCodeAt(0));
}

function imageSource(value, limit, maxBytes = customMediaLimits.maxAssetBytes) {
  if (typeof value !== 'string' || value.length > Math.ceil(maxBytes / 3) * 4 + 32) return null;
  const match = encodedImage.exec(value);
  if (!match || match[2].length % 4 !== 0) return null;
  const mime = match[1].toLowerCase();
  const payload = match[2];
  const bytes = payload.length / 4 * 3 - (payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0);
  if (bytes > maxBytes) return null;
  try {
    // The canvas encoder writes its dimensions near the start of each file.
    const raster = inspectRaster(decodePrefix(payload, 4096)) ??
      (mime === 'image/jpeg' ? inspectRaster(decodePrefix(payload, payload.length)) : null);
    if (!raster || raster.mime !== mime || Math.min(raster.width, raster.height) < 1 ||
        Math.max(raster.width, raster.height) > limit) return null;
    return { src: `data:${mime};base64,${payload}`, width: raster.width, height: raster.height };
  } catch {
    return null;
  }
}

function assetName(value, kind) {
  const plain = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 100) : '';
  return plain || (kind === 'background' ? 'Uploaded background' : 'Uploaded character');
}

export function sanitizeCustomMedia(input) {
  if (!Array.isArray(input)) return [];
  const found = new Set();
  const result = [];
  let encodedLength = 0;
  for (const raw of input.slice(0, customMediaLimits.maxAssets)) {
    const limit = Object.hasOwn(imageLimits, raw?.kind) ? imageLimits[raw.kind] : 0;
    if (!limit || typeof raw.id !== 'string' || !validId.test(raw.id) || found.has(raw.id)) continue;
    const image = imageSource(raw.src, limit);
    if (!image || encodedLength + image.src.length > customMediaLimits.maxEncodedLength) continue;
    const fit = raw.fit === 'contain' || raw.fit === 'cover' ? raw.fit : raw.kind === 'background' ? 'cover' : 'contain';
    const asset = { id: raw.id, name: assetName(raw.name, raw.kind), kind: raw.kind, ...image, fit };
    encodedLength += image.src.length;
    if (raw.kind === 'character' && raw.mouthSrc) {
      const mouth = imageSource(raw.mouthSrc, limit);
      if (mouth && encodedLength + mouth.src.length <= customMediaLimits.maxEncodedLength) {
        asset.mouthSrc = mouth.src;
        encodedLength += mouth.src.length;
      }
    }
    if (raw.thumb) {
      const thumb = imageSource(raw.thumb, thumbLimits[raw.kind], customMediaLimits.maxThumbBytes);
      if (thumb && encodedLength + thumb.src.length <= customMediaLimits.maxEncodedLength) {
        asset.thumb = thumb.src;
        encodedLength += thumb.src.length;
      }
    }
    found.add(raw.id);
    result.push(asset);
  }
  return result;
}

export function isCustomImageSource(source) {
  return typeof source === 'string' && mimePrefix.test(source);
}

export function findCustomAsset(project, id, kind) {
  if (typeof id !== 'string' || !Array.isArray(project?.media)) return undefined;
  return project.media.find(asset => asset?.id === id && (!kind || asset.kind === kind) &&
    isCustomImageSource(asset.src));
}

async function decodeImportedImage(file, mime) {
  const source = new Blob([file], { type: mime });
  if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(source);
      return { image, width: image.width, height: image.height, close: () => image.close() };
    } catch {
      // Some browser releases can display image formats their bitmap API rejects.
    }
  }
  const url = URL.createObjectURL(source);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('The image is damaged or could not be decoded.');
  }
}

function canvasBlob(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

async function encodedCanvas(canvas, opaque, quality) {
  const webp = await canvasBlob(canvas, 'image/webp', quality);
  if (webp?.type === 'image/webp') return webp;
  if (!opaque) return webp ?? canvasBlob(canvas, 'image/png');
  return await canvasBlob(canvas, 'image/jpeg', quality) ?? webp;
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The resized image could not be read.'));
    reader.readAsDataURL(blob);
  });
}

async function optimizeImport(decoded, mime, maxEdge, maxBytes = customMediaLimits.maxAssetBytes) {
  const { image, width, height } = decoded;
  const canvas = document.createElement('canvas');
  let scale = Math.min(1, maxEdge / Math.max(width, height));
  for (let attempt = 0; attempt < 5; attempt++) {
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image uploads need a browser with Canvas support.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let blob = await encodedCanvas(canvas, mime === 'image/jpeg', .93);
    if (blob?.size > maxBytes && blob.type !== 'image/png') {
      blob = await encodedCanvas(canvas, mime === 'image/jpeg', .79);
    }
    if (blob && blob.size <= maxBytes) {
      return { src: await dataUrl(blob), width: canvas.width, height: canvas.height };
    }
    scale *= .76;
  }
  throw new Error('The image could not be reduced to the storyboard storage limit.');
}

export async function readCustomAsset(file, kind, id) {
  if (!Object.hasOwn(imageLimits, kind) || typeof id !== 'string' || !validId.test(id)) {
    throw new Error('Choose a valid character or background asset.');
  }
  if (!file || typeof file.arrayBuffer !== 'function' || file.size < 24 || file.size > MAX_INPUT_BYTES) {
    throw new Error('Choose a PNG, JPEG, or WebP image up to 15 MB.');
  }
  const raster = inspectRaster(new Uint8Array(await file.arrayBuffer()));
  if (!raster || Math.min(raster.width, raster.height) < 1) {
    throw new Error('Choose a valid PNG, JPEG, or WebP image.');
  }
  if (Math.max(raster.width, raster.height) > MAX_INPUT_EDGE || raster.width * raster.height > MAX_INPUT_PIXELS) {
    throw new Error('Choose an image under 40 megapixels with sides no longer than 16,384 pixels.');
  }
  const decoded = await decodeImportedImage(file, raster.mime);
  try {
    if (!decoded.width || !decoded.height) throw new Error('The image has no readable artwork.');
    const [image, thumb] = await Promise.all([
      optimizeImport(decoded, raster.mime, imageLimits[kind]),
      Math.max(decoded.width, decoded.height) > thumbLimits[kind]
        ? optimizeImport(decoded, raster.mime, thumbLimits[kind], customMediaLimits.maxThumbBytes).catch(() => null)
        : null,
    ]);
    return {
      id,
      name: assetName(file.name?.replace(/\.(?:png|jpe?g|webp)$/i, ''), kind),
      kind,
      ...image,
      fit: kind === 'background' ? 'cover' : 'contain',
      ...(thumb ? { thumb: thumb.src } : {}),
    };
  } finally {
    decoded.close();
  }
}
