// Antique-chart renderer: cached raster tiles of coast, ripple water-lines,
// portolan rhumb lines and compass roses, plus a fog-of-war layer.
import { ICE, LAT_TOP, LAT_BOTTOM, getWorld, type Ring } from './geo';

export const C = {
  sea: '#c7ccb6',
  seaDeep: '#bcc4ae',
  land: '#e9dbb7',
  landEdge: 'rgba(140, 98, 48, 0.30)',
  ink: '#33281d',
  ripple: 'rgba(52, 70, 60, 0.30)',
  fog: [239, 229, 204] as [number, number, number],
  rubric: '#8e2c1f',
  verd: '#3e6a60',
  gold: '#a88438',
};

const TS = 512;
/** Tile span in degrees for a level: divides 360 exactly so tiles wrap seamlessly at the antimeridian. */
const tileDeg = (level: number) => 360 / Math.max(1, Math.round((360 * level) / TS));
const tilePx = (level: number) => Math.ceil(tileDeg(level) * level);
const LEVELS = [5, 10, 20, 40, 80, 160];

interface Tile { cv: HTMLCanvasElement; used: number; born?: number }

export interface Camera { x: number; y: number; ppd: number }

let noiseCanvas: HTMLCanvasElement | null = null;
export function paperNoise(): HTMLCanvasElement {
  if (noiseCanvas) return noiseCanvas;
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  // value noise: blend fine grain with soft blotches
  const coarse = new Float32Array(17 * 17).map(() => Math.random());
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const gx = (x / s) * 16, gy = (y / s) * 16;
      const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
      const a = coarse[iy * 17 + ix], b = coarse[iy * 17 + ix + 1], c = coarse[(iy + 1) * 17 + ix], d = coarse[(iy + 1) * 17 + ix + 1];
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const blot = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
      const grain = Math.random();
      const v = 255 - (blot * 26 + grain * 22);
      const k = (y * s + x) * 4;
      img.data[k] = v; img.data[k + 1] = v - 4; img.data[k + 2] = v - 14; img.data[k + 3] = 255;
    }
  }
  // make edges tile seamlessly by mirroring the coarse lattice border
  ctx.putImageData(img, 0, 0);
  noiseCanvas = cv;
  return cv;
}

// Portolan-style wind roses placed in open ocean.
const ROSES: [number, number, number][] = [
  [-36, 33, 1], [-28, -18, 0.8], [68, -14, 1], [-140, 12, 1], [165, 28, 0.8], [-58, 52, 0.7], [18, 36.2, 0.55], [140, -30, 0.7],
];
const RHUMB_COLORS = ['rgba(142,44,31,0.30)', 'rgba(62,106,96,0.30)', 'rgba(51,40,29,0.22)'];

function ringPath(r: Ring, off: number): Path2D {
  const p = new Path2D();
  const a = r.pts;
  p.moveTo(a[0] + off, a[1]);
  for (let i = 2; i < a.length; i += 2) p.lineTo(a[i] + off, a[i + 1]);
  // fills close every subpath anyway; leaving a seam piece open keeps the coast ink off the date line
  if (!r.seam) p.closePath();
  return p;
}

export class MapRenderer {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w = 0; h = 0; dpr = 1;
  cam: Camera = { x: -9, y: 38, ppd: 22 };
  private tiles = new Map<string, Tile>();
  private frame = 0;
  private overview: HTMLCanvasElement | null = null;
  private ringPaths: Path2D[] = [];
  private pattern: CanvasPattern | null = null;
  fogCanvas: HTMLCanvasElement | null = null;
  fogVersion = 0;
  private fogDrawn = -1;
  private fogScaled: HTMLCanvasElement | null = null;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    this.ctx = cv.getContext('2d', { alpha: false })!;
    this.resize();
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.cv.width = Math.round(this.w * this.dpr);
    this.cv.height = Math.round(this.h * this.dpr);
  }

  ready() { return !!getWorld(); }

  private ensurePaths() {
    const w = getWorld();
    if (!w || this.ringPaths.length) return;
    this.ringPaths = w.rings.map((r) => ringPath(r, 0));
  }

  toScreen(lon: number, lat: number): [number, number] {
    let dx = lon - this.cam.x;
    dx = ((dx + 540) % 360) - 180;
    return [dx * this.cam.ppd + this.w / 2, (this.cam.y - lat) * this.cam.ppd + this.h / 2];
  }
  toWorld(sx: number, sy: number): [number, number] {
    return [this.cam.x + (sx - this.w / 2) / this.cam.ppd, this.cam.y - (sy - this.h / 2) / this.cam.ppd];
  }

  clampCam() {
    const c = this.cam;
    c.ppd = Math.max(Math.max(4, this.h / (LAT_TOP - LAT_BOTTOM)), Math.min(110, c.ppd));
    const halfH = this.h / 2 / c.ppd;
    c.y = Math.min(LAT_TOP - halfH, Math.max(LAT_BOTTOM + halfH, c.y));
    if (c.x > 180) c.x -= 360; if (c.x < -180) c.x += 360;
  }

  // ---------- tiles ----------
  private level() {
    const dev = this.cam.ppd * this.dpr;
    for (const l of LEVELS) if (l >= dev * 0.85) return l;
    return LEVELS[LEVELS.length - 1];
  }

  private renderTile(level: number, tx: number, ty: number): HTMLCanvasElement {
    const D = tileDeg(level);
    const x0 = -180 + tx * D, y0 = LAT_TOP - ty * D;
    const cv = document.createElement('canvas');
    cv.width = cv.height = tilePx(level);
    paintRegion(cv.getContext('2d')!, x0, y0, D, D, level, this.ringPaths, this.pat(cv.getContext('2d')!));
    return cv;
  }

  private pat(ctx: CanvasRenderingContext2D) {
    if (!this.pattern) this.pattern = ctx.createPattern(paperNoise(), 'repeat');
    return this.pattern;
  }

  private buildOverview() {
    const lvl = 4;
    const cv = document.createElement('canvas');
    cv.width = 360 * lvl; cv.height = (LAT_TOP - LAT_BOTTOM) * lvl;
    paintRegion(cv.getContext('2d')!, -180, LAT_TOP, 360, LAT_TOP - LAT_BOTTOM, lvl, this.ringPaths, this.pat(cv.getContext('2d')!));
    this.overview = cv;
  }

  /** Draws base map. Returns true if more tiles are pending. */
  drawBase(budgetTiles = 3): boolean {
    const ctx = this.ctx;
    this.frame++;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#efe5cc';
    ctx.fillRect(0, 0, this.w, this.h);
    if (!this.ready()) return true;
    this.ensurePaths();
    if (!this.overview) this.buildOverview();
    const c = this.cam;
    const left = c.x - this.w / 2 / c.ppd, top = c.y + this.h / 2 / c.ppd;
    // overview backdrop (wrapped)
    const ov = this.overview!;
    const ovScale = c.ppd / 4;
    for (const off of [-360, 0, 360]) {
      const sx = (-180 + off - left) * c.ppd, sy = (top - LAT_TOP) * c.ppd;
      const wpx = ov.width * ovScale;
      if (sx > this.w || sx + wpx < 0) continue;
      ctx.drawImage(ov, sx, sy, wpx, ov.height * ovScale);
    }
    const level = this.level();
    const D = tileDeg(level);
    const tpx = Math.ceil(D * c.ppd) + 1; // css px a tile covers on screen
    const txa = Math.floor((left + 180) / D), txb = Math.floor((left + this.w / c.ppd + 180) / D);
    const tya = Math.max(0, Math.floor((LAT_TOP - top) / D)), tyb = Math.floor((LAT_TOP - (top - this.h / c.ppd)) / D);
    let pending = false;
    let made = 0, visible = 0;
    for (let ty = tya; ty <= tyb; ty++) {
      if (LAT_TOP - ty * D <= LAT_BOTTOM) continue;
      for (let tx = txa; tx <= txb; tx++) {
        const span = Math.round(360 / D);
        const ktx = ((tx % span) + span) % span;
        const key = `${level}:${ktx}:${ty}`;
        let t = this.tiles.get(key);
        if (!t) {
          if (made >= budgetTiles) { pending = true; continue; }
          t = { cv: this.renderTile(level, ktx, ty), used: this.frame, born: performance.now() };
          this.tiles.set(key, t);
          made++;
        }
        t.used = this.frame;
        visible++;
        const wx = -180 + tx * D, wy = LAT_TOP - ty * D;
        const sx = (wx - left) * c.ppd, sy = (top - wy) * c.ppd;
        // a new tile fades in over the backdrop instead of popping
        const age = (performance.now() - (t.born ?? 0)) / 280;
        if (age < 1) { ctx.globalAlpha = Math.max(0.05, age); pending = true; }
        ctx.drawImage(t.cv, 0, 0, D * level, D * level, Math.floor(sx), Math.floor(sy), tpx, tpx);
        ctx.globalAlpha = 1;
      }
    }
    // keep every tile on screen plus a margin: evicting visible tiles made big screens redraw them forever
    const keep = Math.max(30, visible * 2 + 8);
    if (this.tiles.size > keep + 4) {
      const arr = [...this.tiles.entries()].sort((a, b) => a[1].used - b[1].used);
      for (let i = 0; i < arr.length - keep; i++) if (arr[i][1].used !== this.frame) this.tiles.delete(arr[i][0]);
    }
    return pending;
  }

  /** Fog: 0.5 degree cells, alpha = unexplored. */
  drawFog(fog: Uint8Array | null) {
    if (!fog) return;
    const FW = 720, FH = Math.round((LAT_TOP - LAT_BOTTOM) * 2);
    if (!this.fogCanvas) {
      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = FW; this.fogCanvas.height = FH;
    }
    if (this.fogDrawn !== this.fogVersion) {
      const ctx = this.fogCanvas.getContext('2d')!;
      const img = ctx.createImageData(FW, FH);
      const [r, g, b] = C.fog;
      for (let k = 0; k < FW * FH; k++) {
        const a = fog[k];
        const o = k * 4;
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = a;
      }
      ctx.putImageData(img, 0, 0);
      // soften with a blurred, upscaled copy for organic edges
      if (!this.fogScaled) { this.fogScaled = document.createElement('canvas'); this.fogScaled.width = FW * 2; this.fogScaled.height = FH * 2; }
      const sctx = this.fogScaled.getContext('2d')!;
      sctx.clearRect(0, 0, FW * 2, FH * 2);
      sctx.filter = 'blur(2px)';
      sctx.drawImage(this.fogCanvas, 0, 0, FW * 2, FH * 2);
      sctx.filter = 'none';
      this.fogDrawn = this.fogVersion;
    }
    const ctx = this.ctx, c = this.cam;
    const left = c.x - this.w / 2 / c.ppd, top = c.y + this.h / 2 / c.ppd;
    ctx.imageSmoothingEnabled = true;
    for (const off of [-360, 0, 360]) {
      const sx = (-180 + off - left) * c.ppd, sy = (top - LAT_TOP) * c.ppd;
      const wpx = 360 * c.ppd;
      if (sx > this.w || sx + wpx < 0) continue;
      ctx.drawImage(this.fogScaled!, sx, sy, wpx, (LAT_TOP - LAT_BOTTOM) * c.ppd);
    }
  }

  invalidate() { this.tiles.clear(); this.overview = null; }
}

function paintRegion(ctx: CanvasRenderingContext2D, x0: number, y0: number, dw: number, dh: number, ppd: number, rings: Path2D[], pattern: CanvasPattern | null) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = C.sea;
  ctx.fillRect(0, 0, W, H);
  const world = getWorld()!;
  const margin = 30 / ppd;
  const path = new Path2D();
  let any = false;
  for (const off of [-360, 0, 360]) {
    const minX = x0 - off - margin, maxX = x0 + dw - off + margin;
    const maxY = y0 + margin, minY = y0 - dh - margin;
    for (let i = 0; i < world.rings.length; i++) {
      const r = world.rings[i];
      if (r.maxX < minX || r.minX > maxX || r.maxY < minY || r.minY > maxY) continue;
      if (off === 0) path.addPath(rings[i]);
      else path.addPath(rings[i], new DOMMatrix([1, 0, 0, 1, off, 0]));
      any = true;
    }
  }
  const setWorld = () => ctx.setTransform(ppd, 0, 0, -ppd, -x0 * ppd, y0 * ppd);
  const px = (n: number) => n / ppd;

  // graticule
  setWorld();
  ctx.lineWidth = px(0.7);
  ctx.strokeStyle = 'rgba(51,40,29,0.10)';
  ctx.beginPath();
  const step = ppd < 8 ? 30 : 10;
  for (let lon = Math.ceil(x0 / step) * step; lon <= x0 + dw; lon += step) { ctx.moveTo(lon, y0); ctx.lineTo(lon, y0 - dh); }
  for (let lat = Math.ceil((y0 - dh) / step) * step; lat <= y0; lat += step) { ctx.moveTo(x0, lat); ctx.lineTo(x0 + dw, lat); }
  ctx.stroke();
  // equator & tropics accent
  ctx.strokeStyle = 'rgba(142,44,31,0.22)';
  ctx.setLineDash([px(6), px(4)]);
  ctx.beginPath();
  for (const lat of [0, 23.44, -23.44]) { ctx.moveTo(x0, lat); ctx.lineTo(x0 + dw, lat); }
  ctx.stroke();
  ctx.setLineDash([]);

  // rhumb lines
  if (ppd >= 5) {
    ctx.lineWidth = px(0.8);
    for (const [rx, ry, s] of ROSES) {
      for (const off of [-360, 0, 360]) {
        const cx = rx + off;
        const reach = 70;
        if (cx + reach < x0 || cx - reach > x0 + dw || ry + reach < y0 - dh || ry - reach > y0) continue;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          ctx.strokeStyle = RHUMB_COLORS[k % 2 === 0 ? (k % 4 === 0 ? 2 : 0) : 1];
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 1.2 * s, ry + Math.sin(a) * 1.2 * s);
          ctx.lineTo(cx + Math.cos(a) * reach, ry + Math.sin(a) * reach);
          ctx.stroke();
        }
      }
    }
  }

  // pack ice: pale, cross-hatched, so it reads as closed water
  setWorld();
  for (const [w, n, e, s] of ICE) {
    const l = Math.max(w, x0), rr = Math.min(e, x0 + dw), t = Math.min(n, y0), b = Math.max(s, y0 - dh);
    if (l >= rr || b >= t) continue;
    ctx.fillStyle = 'rgba(236,241,240,0.78)';
    ctx.fillRect(l, b, rr - l, t - b);
    ctx.strokeStyle = 'rgba(92,118,124,0.22)';
    ctx.lineWidth = px(0.8);
    const stepI = px(7);
    ctx.save(); ctx.beginPath(); ctx.rect(l, b, rr - l, t - b); ctx.clip();
    ctx.beginPath();
    for (let x = Math.floor((l - (t - b)) / stepI) * stepI; x < rr; x += stepI) { ctx.moveTo(x, b); ctx.lineTo(x + (t - b), t); }
    ctx.stroke();
    ctx.restore();
  }

  if (any) {
    // ripple water-lines: concentric strokes outward from the coast
    const ripples = ppd >= 30 ? [16, 10, 5.5] : ppd >= 12 ? [10, 6, 3.2] : [5, 2.6];
    for (const r of ripples) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = C.ripple;
      ctx.lineWidth = px(r * 2);
      ctx.stroke(path);
      ctx.strokeStyle = C.sea;
      ctx.lineWidth = px(r * 2 - 1.1);
      ctx.stroke(path);
    }
    ctx.fillStyle = C.land;
    ctx.fill(path, 'evenodd');
    // inner relief edge
    ctx.save();
    ctx.clip(path, 'evenodd');
    ctx.strokeStyle = C.landEdge;
    ctx.lineWidth = px(ppd >= 20 ? 9 : 5);
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(140, 98, 48, 0.16)';
    ctx.lineWidth = px(ppd >= 20 ? 22 : 11);
    ctx.stroke(path);
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = px(ppd >= 20 ? 1.2 : 0.9);
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  }

  // wind roses on top of the sea
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (ppd >= 5) {
    for (const [rx, ry, s] of ROSES) {
      for (const off of [-360, 0, 360]) {
        const sx = (rx + off - x0) * ppd, sy = (y0 - ry) * ppd;
        const R = Math.min(140, Math.max(26, ppd * 3.2)) * s;
        if (sx + R < 0 || sx - R > W || sy + R < 0 || sy - R > H) continue;
        drawRose(ctx, sx, sy, R);
      }
    }
  }

  // paper texture
  if (pattern) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

export function drawRose(ctx: CanvasRenderingContext2D, x: number, y: number, R: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(51,40,29,0.55)';
  ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * 0.56, 0, Math.PI * 2); ctx.stroke();
  // ticks
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    const r1 = R * 0.56, r2 = R * (k % 4 === 0 ? 0.68 : 0.62);
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
  }
  const star = (n: number, rOut: number, rIn: number, rot: number, fillA: string, fillB: string) => {
    for (let k = 0; k < n; k++) {
      const a = rot + (k / n) * Math.PI * 2 - Math.PI / 2;
      const aL = a - Math.PI / n, aR = a + Math.PI / n;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut); ctx.lineTo(Math.cos(aL) * rIn, Math.sin(aL) * rIn); ctx.closePath();
      ctx.fillStyle = fillA; ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut); ctx.lineTo(Math.cos(aR) * rIn, Math.sin(aR) * rIn); ctx.closePath();
      ctx.fillStyle = fillB; ctx.fill(); ctx.stroke();
    }
  };
  ctx.lineWidth = 0.7;
  star(8, R * 0.5, R * 0.1, Math.PI / 8, 'rgba(62,106,96,0.75)', 'rgba(233,219,183,0.95)');
  star(4, R * 0.78, R * 0.13, 0, 'rgba(142,44,31,0.85)', 'rgba(233,219,183,0.95)');
  // fleur at north
  ctx.fillStyle = 'rgba(51,40,29,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -R * 0.98); ctx.quadraticCurveTo(R * 0.09, -R * 0.86, 0, -R * 0.8); ctx.quadraticCurveTo(-R * 0.09, -R * 0.86, 0, -R * 0.98);
  ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R * 0.05, 0, Math.PI * 2); ctx.fillStyle = '#e9dbb7'; ctx.fill(); ctx.stroke();
  ctx.restore();
}
