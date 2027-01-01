// One reversible coordinate pipeline: original image pixels <-> analysis pixels <-> screen (CSS px) <-> canvas backing px.
// Points are always stored in original image pixels (after EXIF orientation is applied once at decode).

export class ImageView {
  constructor(imgW, imgH, boxW, boxH, dpr = 1) { this.imgW = imgW; this.imgH = imgH; this.dpr = dpr; this.zoom = 1; this.cx = imgW / 2; this.cy = imgH / 2; this.resize(boxW, boxH); }
  resize(boxW, boxH) { this.boxW = boxW; this.boxH = boxH; this.fit = Math.min(boxW / this.imgW, boxH / this.imgH); }
  get scale() { return this.fit * this.zoom; }
  /** image px -> CSS px inside the box (object-fit: contain, then zoom about the view centre) */
  toScreen([x, y]) { const s = this.scale; return [this.boxW / 2 + (x - this.cx) * s, this.boxH / 2 + (y - this.cy) * s]; }
  toImage([sx, sy]) { const s = this.scale; return [this.cx + (sx - this.boxW / 2) / s, this.cy + (sy - this.boxH / 2) / s]; }
  toBacking(p) { const q = this.toScreen(p); return [q[0] * this.dpr, q[1] * this.dpr]; }
  setZoom(z, anchorScreen) {
    const before = anchorScreen ? this.toImage(anchorScreen) : null;
    this.zoom = Math.max(1, Math.min(12, z));
    if (before) { const after = this.toImage(anchorScreen); this.cx += before[0] - after[0]; this.cy += before[1] - after[1]; }
    this.clamp();
  }
  pan(dxScreen, dyScreen) { this.cx -= dxScreen / this.scale; this.cy -= dyScreen / this.scale; this.clamp(); }
  clamp() {
    const hw = this.boxW / 2 / this.scale, hh = this.boxH / 2 / this.scale;
    this.cx = hw * 2 >= this.imgW ? this.imgW / 2 : Math.max(hw, Math.min(this.imgW - hw, this.cx));
    this.cy = hh * 2 >= this.imgH ? this.imgH / 2 : Math.max(hh, Math.min(this.imgH - hh, this.cy));
  }
}

/** Analysis images are downsampled copies. a = scale factor (analysis/original). */
export const toAnalysis = (p, a) => [p[0] * a, p[1] * a];
export const fromAnalysis = (p, a) => [p[0] / a, p[1] / a];

/** Rotate a point with the image by 90 degrees clockwise (w, h are the size before rotation). */
export const rotatePoint90 = ([x, y], w, h) => [h - y, x];
