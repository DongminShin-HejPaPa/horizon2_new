// World geometry: coastline rings, navigation grid, distances.
// World coordinates are degrees: x = longitude (unwrapped allowed), y = latitude.

export const RES = 0.2;
export const LAT_TOP = 80;
export const LAT_BOTTOM = -64;
export const GW = Math.round(360 / RES); // 1800
export const GH = Math.round((LAT_TOP - LAT_BOTTOM) / RES); // 720

export interface Ring {
  pts: Float32Array; // lon,lat pairs
  minX: number; maxX: number; minY: number; maxY: number;
}

export interface World {
  rings: Ring[];
  land: Uint8Array; // 1 = land, per grid cell
  coast: Uint8Array; // distance to land in cells (0 land, 1..4 near, 255 far)
}

let world: World | null = null;
let loading: Promise<World> | null = null;

export function getWorld(): World | null { return world; }

export function loadWorld(): Promise<World> {
  if (world) return Promise.resolve(world);
  if (!loading) {
    loading = import('../data/land.json').then((m) => {
      const data = (m.default ?? m) as { q: number; r: number[][] };
      const rings = decode(data);
      const land = rasterize(rings);
      carve(land);
      const coast = coastDistance(land);
      world = { rings, land, coast };
      return world;
    });
  }
  return loading;
}

function decode(data: { q: number; r: number[][] }): Ring[] {
  const out: Ring[] = [];
  const q = data.q;
  for (const enc of data.r) {
    const n = enc.length / 2;
    const pts = new Float32Array(n * 2);
    let x = 0, y = 0;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < n; i++) {
      if (i === 0) { x = enc[0]; y = enc[1]; } else { x += enc[i * 2]; y += enc[i * 2 + 1]; }
      const lx = x / q, ly = y / q;
      pts[i * 2] = lx; pts[i * 2 + 1] = ly;
      if (lx < minX) minX = lx; if (lx > maxX) maxX = lx;
      if (ly < minY) minY = ly; if (ly > maxY) maxY = ly;
    }
    out.push({ pts, minX, maxX, minY, maxY });
  }
  return out;
}

// Even-odd scanline fill sampled at cell centres.
function rasterize(rings: Ring[]): Uint8Array {
  const land = new Uint8Array(GW * GH);
  const rows: number[][] = Array.from({ length: GH }, () => []);
  for (const r of rings) {
    const p = r.pts, n = p.length / 2;
    for (let i = 0; i < n; i++) {
      const x1 = p[i * 2], y1 = p[i * 2 + 1];
      const j = (i + 1) % n;
      const x2 = p[j * 2], y2 = p[j * 2 + 1];
      if (y1 === y2) continue;
      const yMin = Math.min(y1, y2), yMax = Math.max(y1, y2);
      // rows whose centre lat lies in [yMin, yMax)
      const rTop = Math.max(0, Math.ceil((LAT_TOP - yMax) / RES - 0.5));
      const rBot = Math.min(GH - 1, Math.floor((LAT_TOP - yMin) / RES - 0.5));
      for (let row = rTop; row <= rBot; row++) {
        const cy = LAT_TOP - (row + 0.5) * RES;
        if (cy < yMin || cy >= yMax) continue;
        const t = (cy - y1) / (y2 - y1);
        rows[row].push(x1 + t * (x2 - x1));
      }
    }
  }
  for (let row = 0; row < GH; row++) {
    const xs = rows[row];
    if (!xs.length) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.ceil((xs[k] + 180) / RES - 0.5);
      const c1 = Math.floor((xs[k + 1] + 180) / RES - 0.5);
      for (let c = Math.max(0, c0); c <= Math.min(GW - 1, c1); c++) land[row * GW + c] ^= 1;
    }
  }
  return land;
}

// Narrow straits that the grid would otherwise close.
const STRAITS: number[][][] = [
  [[-6.6, 35.95], [-5.6, 35.98], [-4.8, 36.08]], // Gibraltar
  [[26.1, 40.0], [26.45, 40.25], [26.7, 40.42], [27.1, 40.5]], // Dardanelles
  [[28.9, 40.9], [29.02, 41.05], [29.08, 41.2], [29.15, 41.35]], // Bosporus
  [[12.7, 55.35], [12.62, 55.7], [12.6, 56.1], [12.4, 56.3]], // Øresund
  [[15.55, 37.95], [15.62, 38.2], [15.68, 38.35]], // Messina
  [[43.1, 12.4], [43.4, 12.65], [43.6, 12.8]], // Bab-el-Mandeb
  [[103.3, 1.15], [103.8, 1.18], [104.4, 1.28]], // Singapore
  [[105.75, -5.8], [105.85, -6.15], [105.6, -6.6]], // Sunda
  [[-68.3, -52.35], [-69.4, -52.5], [-70.3, -52.95], [-70.85, -53.6], [-71.3, -53.95], [-72.2, -53.7], [-73.2, -53.05], [-74.6, -52.7]], // Magellan
  [[12.25, 45.35], [12.45, 45.3], [12.6, 45.25]], // Venice lagoon mouth
  [[-9.4, 38.65], [-9.15, 38.69]], // Tagus
  [[-6.45, 36.8], [-6.33, 36.85]], // Guadalquivir
  [[0.9, 51.45], [0.5, 51.5]], // Thames
  [[4.4, 51.9], [4.0, 52.0]], // Rhine mouth
  [[8.7, 53.9], [9.4, 53.8]], // Elbe
  [[-3.4, 51.38], [-3.0, 51.45], [-2.7, 51.5]], // Severn to Avonmouth
];

function carve(land: Uint8Array) {
  for (const line of STRAITS) {
    for (let k = 0; k + 1 < line.length; k++) {
      const [x1, y1] = line[k], [x2, y2] = line[k + 1];
      const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (RES * 0.3));
      for (let s = 0; s <= steps; s++) {
        const x = x1 + ((x2 - x1) * s) / steps, y = y1 + ((y2 - y1) * s) / steps;
        const i = cellX(x), j = cellY(y);
        if (j >= 0 && j < GH) land[j * GW + i] = 0;
      }
    }
  }
}

function coastDistance(land: Uint8Array): Uint8Array {
  const d = new Uint8Array(GW * GH).fill(255);
  let frontier: number[] = [];
  for (let k = 0; k < land.length; k++) if (land[k]) { d[k] = 0; frontier.push(k); }
  for (let step = 1; step <= 4; step++) {
    const next: number[] = [];
    for (const k of frontier) {
      const j = (k / GW) | 0, i = k - j * GW;
      for (let dj = -1; dj <= 1; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= GH) continue;
        for (let di = -1; di <= 1; di++) {
          const ii = (i + di + GW) % GW;
          const kk = jj * GW + ii;
          if (d[kk] === 255) { d[kk] = step; next.push(kk); }
        }
      }
    }
    frontier = next;
  }
  return d;
}

export function wrapLon(x: number) { return ((((x + 180) % 360) + 360) % 360) - 180; }
export function cellX(lon: number) { const i = Math.floor((wrapLon(lon) + 180) / RES); return Math.min(GW - 1, Math.max(0, i)); }
export function cellY(lat: number) { return Math.floor((LAT_TOP - lat) / RES); }
export function cellLon(i: number) { return -180 + (i + 0.5) * RES; }
export function cellLat(j: number) { return LAT_TOP - (j + 0.5) * RES; }

export function isLand(lon: number, lat: number): boolean {
  if (!world) return false;
  const j = cellY(lat);
  if (j < 0 || j >= GH) return true;
  return world.land[j * GW + cellX(lon)] === 1;
}

export function nearestSea(lon: number, lat: number, maxR = 12): [number, number] | null {
  if (!world) return null;
  const ci = cellX(lon), cj = cellY(lat);
  for (let r = 0; r <= maxR; r++) {
    let best: [number, number] | null = null, bd = 1e9;
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const j = cj + dj;
        if (j < 1 || j >= GH - 1) continue;
        const i = (ci + di + GW) % GW;
        if (world.land[j * GW + i]) continue;
        const dd = di * di + dj * dj;
        if (dd < bd) { bd = dd; best = [i, j]; }
      }
    }
    if (best) return [lon + ((((cellLon(best[0]) - lon) % 360) + 540) % 360) - 180, cellLat(best[1])];
  }
  return null;
}

// Approximate distance in km between two points (unwrapped deltas handled).
export function distKm(lon1: number, lat1: number, lon2: number, lat2: number) {
  let dx = lon2 - lon1;
  dx = ((dx + 540) % 360) - 180;
  const dy = lat2 - lat1;
  const c = Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot(dx * c * 111.32, dy * 110.57);
}

// Compass bearing (deg, 0 = north, 90 = east) from p1 to p2.
export function bearing(lon1: number, lat1: number, lon2: number, lat2: number) {
  let dx = lon2 - lon1;
  dx = ((dx + 540) % 360) - 180;
  const c = Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  const a = (Math.atan2(dx * c, lat2 - lat1) * 180) / Math.PI;
  return (a + 360) % 360;
}
