// Decode a chosen or captured photo once, with EXIF orientation applied, into pixels for analysis.
export const MAX_FILE_BYTES = 40 * 1024 * 1024;
export const MAX_SIDE = 4032; // keeps memory reasonable on phones; points are kept in these pixels

export class ImageError extends Error { constructor(code) { super(code); this.code = code; } }

export async function decodeFile(file) {
  if (!file) throw new ImageError('no_file');
  if (file.size > MAX_FILE_BYTES) throw new ImageError('file_too_large');
  const isHeic = /heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '');
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    try { bmp = await viaImgTag(file); } catch { throw new ImageError(isHeic ? 'heic_unsupported' : 'cannot_decode'); }
  }
  return fromSource(bmp, bmp.width, bmp.height);
}

function viaImgTag(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); };
    im.src = url;
  });
}

/** From a video frame, bitmap or image. Returns { width, height, canvas, data: ImageData }. */
export function fromSource(src, w, h) {
  if (!(w > 0 && h > 0)) throw new ImageError('empty_image');
  if (w * h > 60e6) throw new ImageError('image_too_large');
  const s = Math.min(1, MAX_SIDE / Math.max(w, h)), W = Math.round(w * s), H = Math.round(h * s);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, W, H);
  if (src.close) try { src.close(); } catch { /* ignore */ }
  let data;
  try { data = ctx.getImageData(0, 0, W, H); } catch { throw new ImageError('memory'); }
  return { width: W, height: H, canvas, data, scaledFrom: [w, h] };
}

/** Release pixel memory. */
export function releaseImage(img) { if (!img) return; if (img.canvas) { img.canvas.width = 1; img.canvas.height = 1; } img.data = null; }
