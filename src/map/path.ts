// A* route finding over the navigation grid, with wrap-around longitude
// and a mild penalty for hugging the coast so routes read like sailing lines.
import { GW, GH, RES, cellX, cellY, cellLon, cellLat, getWorld, nearestSea, distKm, wrapLon } from './geo';

const N = GW * GH;
let g: Float32Array | null = null;
let came: Int32Array | null = null;
let state: Uint8Array | null = null; // 0 untouched, 1 open, 2 closed
let touched: Int32Array | null = null;
let heapIdx = new Int32Array(1 << 16);
let heapF = new Float32Array(1 << 16);
let heapN = 0;

function push(i: number, f: number) {
  if (heapN >= heapIdx.length) {
    const ni = new Int32Array(heapIdx.length * 2); ni.set(heapIdx); heapIdx = ni;
    const nf = new Float32Array(heapF.length * 2); nf.set(heapF); heapF = nf;
  }
  let k = heapN++;
  while (k > 0) {
    const p = (k - 1) >> 1;
    if (heapF[p] <= f) break;
    heapIdx[k] = heapIdx[p]; heapF[k] = heapF[p]; k = p;
  }
  heapIdx[k] = i; heapF[k] = f;
}
function pop(): number {
  const top = heapIdx[0];
  const li = heapIdx[--heapN], lf = heapF[heapN];
  let k = 0;
  for (;;) {
    let c = k * 2 + 1;
    if (c >= heapN) break;
    if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++;
    if (heapF[c] >= lf) break;
    heapIdx[k] = heapIdx[c]; heapF[k] = heapF[c]; k = c;
  }
  heapIdx[k] = li; heapF[k] = lf;
  return top;
}

const COS = new Float32Array(GH);
for (let j = 0; j < GH; j++) COS[j] = Math.max(0.05, Math.cos((cellLat(j) * Math.PI) / 180));
const PEN = [0, 0.9, 0.35, 0.12, 0.04];

export type Pt = [number, number];

export function findPath(fromLon: number, fromLat: number, toLon: number, toLat: number): Pt[] | null {
  const w = getWorld();
  if (!w) return null;
  const s = nearestSea(fromLon, fromLat, 6);
  const t = nearestSea(toLon, toLat, 10);
  if (!s || !t) return null;
  if (!g) { g = new Float32Array(N); came = new Int32Array(N); state = new Uint8Array(N); touched = new Int32Array(N); }
  const G = g!, C = came!, S = state!, T = touched!;
  let nt = 0;
  const si = cellY(s[1]) * GW + cellX(s[0]);
  const ti = cellY(t[1]) * GW + cellX(t[0]);
  const tx = ti % GW, ty = (ti / GW) | 0;
  const land = w.land, coast = w.coast;
  const h = (i: number, j: number) => {
    let dx = Math.abs(i - tx); if (dx > GW / 2) dx = GW - dx;
    const dy = Math.abs(j - ty);
    const c = COS[(j + ty) >> 1];
    return Math.hypot(dx * c * 111.32, dy * 110.57) * RES * 1.12;
  };
  heapN = 0;
  G[si] = 0; S[si] = 1; C[si] = -1; T[nt++] = si;
  push(si, h(si % GW, (si / GW) | 0));
  let found = false, expanded = 0;
  while (heapN > 0) {
    const cur = pop();
    if (S[cur] === 2) continue;
    S[cur] = 2;
    if (cur === ti) { found = true; break; }
    if (++expanded > 1_200_000) break;
    const cj = (cur / GW) | 0, ci = cur - cj * GW;
    const gc = G[cur];
    for (let dj = -1; dj <= 1; dj++) {
      const nj = cj + dj;
      if (nj < 1 || nj >= GH - 1) continue;
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = (ci + di + GW) % GW;
        const nk = nj * GW + ni;
        if (land[nk] || S[nk] === 2) continue;
        if (di && dj) {
          if (land[cj * GW + ni] || land[nj * GW + ci]) continue;
        }
        const c = COS[nj];
        const step = Math.hypot(di * c * 111.32, dj * 110.57) * RES;
        const cd = coast[nk];
        const cost = gc + step * (1 + (cd < 5 ? PEN[cd] : 0));
        if (S[nk] === 0) { T[nt++] = nk; S[nk] = 1; G[nk] = cost; C[nk] = cur; push(nk, cost + h(ni, nj)); }
        else if (cost < G[nk]) { G[nk] = cost; C[nk] = cur; push(nk, cost + h(ni, nj)); }
      }
    }
  }
  let result: Pt[] | null = null;
  if (found) {
    const cells: number[] = [];
    for (let k = ti; k !== -1; k = C[k]) cells.push(k);
    cells.reverse();
    const raw: Pt[] = [];
    let px = s[0];
    for (const k of cells) {
      const j = (k / GW) | 0, i = k - j * GW;
      const lon = cellLon(i);
      const d = ((((lon - px) % 360) + 540) % 360) - 180;
      px = px + d;
      raw.push([px, cellLat(j)]);
    }
    raw[0] = [fromLon, fromLat];
    // finish at the exact requested sea point when it is the snapped target
    const endUnwrapped = raw[raw.length - 1][0] + (((((t[0] - raw[raw.length - 1][0]) % 360) + 540) % 360) - 180);
    raw[raw.length - 1] = [endUnwrapped, t[1]];
    result = smooth(raw);
  }
  for (let k = 0; k < nt; k++) S[T[k]] = 0;
  return result;
}

export function lineClear(x1: number, y1: number, x2: number, y2: number): boolean {
  const w = getWorld();
  if (!w) return true;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(len / (RES * 0.45)));
  for (let s = 1; s < steps; s++) {
    const x = x1 + ((x2 - x1) * s) / steps, y = y1 + ((y2 - y1) * s) / steps;
    const j = cellY(y);
    if (j < 0 || j >= GH) return false;
    if (w.land[j * GW + cellX(wrapLon(x))]) return false;
  }
  return true;
}

function smooth(p: Pt[]): Pt[] {
  if (p.length <= 2) return p;
  const out: Pt[] = [p[0]];
  let a = 0;
  while (a < p.length - 1) {
    let best = a + 1;
    const limit = Math.min(p.length - 1, a + 500);
    for (let k = a + 2; k <= limit; k += 2) {
      if (lineClear(p[a][0], p[a][1], p[k][0], p[k][1])) best = k; else if (k - best > 24) break;
    }
    if (best < p.length - 1 && limit === p.length - 1 && lineClear(p[a][0], p[a][1], p[limit][0], p[limit][1])) best = limit;
    out.push(p[best]);
    a = best;
  }
  return out;
}

export function pathLengthKm(p: Pt[]): number {
  let d = 0;
  for (let i = 1; i < p.length; i++) d += distKm(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]);
  return d;
}
