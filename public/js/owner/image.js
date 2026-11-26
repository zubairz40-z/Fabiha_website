/* =========================================================
   Preparing photographs in the browser before upload:
   - turns phone photos the right way up,
   - shrinks them (longest side 2400px) so uploads are quick,
   - saves as JPEG (WebP/PNG kept if already small),
   - removes hidden camera/location data (re-drawing does that).
   ========================================================= */
import { api } from './api.js';

const MAX_SIDE = 2400;
const MAX_INPUT_BYTES = 40 * 1024 * 1024; // refuse anything absurd before reading it
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', ''];

async function decode(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* try the <img> way */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Returns a smaller JPEG Blob ready to upload. */
export async function prepareImage(file) {
  if (!file) throw new Error('No photo was chosen.');
  if (!ACCEPTED.includes(file.type) && !file.type.startsWith('image/')) {
    throw new Error('Please choose a photo (JPEG, PNG or WebP).');
  }
  if (file.size > MAX_INPUT_BYTES) throw new Error('This photo is too large to use (over 40 MB).');

  let source;
  try {
    source = await decode(file);
  } catch {
    throw new Error('This photo format could not be opened. Please choose a JPEG or PNG photo.');
  }
  const width = source.width || source.naturalWidth;
  const height = source.height || source.naturalHeight;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbf8f3'; // ivory behind transparent PNGs
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  if (source.close) source.close();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) throw new Error('This photo could not be prepared. Please try another one.');
  return blob;
}

/** Shrink + upload. Returns { asset, url, width, height }. */
export async function uploadPhoto(file, onStatus = () => {}) {
  onStatus('Preparing photo…');
  const blob = await prepareImage(file);
  onStatus('Uploading photo (' + Math.max(1, Math.round(blob.size / 1024)) + ' KB)…');
  const name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
  return api.uploadImage(blob, name);
}
