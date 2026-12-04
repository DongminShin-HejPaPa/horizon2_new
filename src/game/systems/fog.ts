// Fog of war on a 0.5° grid. 255 = unknown, 0 = charted.
import { LAT_TOP, LAT_BOTTOM } from '../../map/geo';

export const FW = 720;
export const FH = Math.round((LAT_TOP - LAT_BOTTOM) * 2);
export let fog = new Uint8Array(FW * FH).fill(255);
export let fogVersion = 1;

export function resetFog() { fog = new Uint8Array(FW * FH).fill(255); fogVersion++; }

export function reveal(lon: number, lat: number, r: number) {
  const cx = (((lon + 180) % 360) + 360) % 360 * 2;
  const cy = (LAT_TOP - lat) * 2;
  const R = r * 2 + 1.5;
  const cos = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const rx = R / cos;
  let changed = false;
  for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) {
    if (y < 0 || y >= FH) continue;
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const xx = ((x % FW) + FW) % FW;
      const dx = (x + 0.5 - cx) * cos, dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const a = d <= r * 2 ? 0 : d >= R ? 255 : Math.round(((d - r * 2) / (R - r * 2)) * 255);
      const k = y * FW + xx;
      if (a < fog[k]) { fog[k] = a; changed = true; }
    }
  }
  if (changed) fogVersion++;
  return changed;
}

export function revealRect(w: number, n: number, e: number, s: number) {
  for (let lat = s; lat <= n; lat += 0.5) for (let lon = w; lon <= e; lon += 0.5) {
    const x = ((Math.floor((lon + 180) * 2) % FW) + FW) % FW, y = Math.floor((LAT_TOP - lat) * 2);
    if (y >= 0 && y < FH) fog[y * FW + x] = 0;
  }
  fogVersion++;
}

export function isCharted(lon: number, lat: number) {
  const x = ((Math.floor((lon + 180) * 2) % FW) + FW) % FW, y = Math.floor((LAT_TOP - lat) * 2);
  if (y < 0 || y >= FH) return false;
  return fog[y * FW + x] < 140;
}

export function chartedRatio() {
  let n = 0;
  for (let i = 0; i < fog.length; i++) if (fog[i] < 128) n++;
  return n / fog.length;
}

// RLE + base64 for saves
export function encodeFog(): string {
  const out: number[] = [];
  let i = 0;
  while (i < fog.length) {
    const v = fog[i] < 128 ? 0 : 255;
    let n = 1;
    while (i + n < fog.length && (fog[i + n] < 128 ? 0 : 255) === v && n < 65535) n++;
    out.push(v ? 1 : 0, n >> 8, n & 255);
    i += n;
  }
  let s = '';
  const bytes = new Uint8Array(out);
  for (let k = 0; k < bytes.length; k += 4096) s += String.fromCharCode(...bytes.subarray(k, k + 4096));
  return btoa(s);
}
export function decodeFog(b64: string) {
  resetFog();
  if (!b64) return;
  const s = atob(b64);
  let i = 0;
  for (let k = 0; k + 2 < s.length; k += 3) {
    const v = s.charCodeAt(k) ? 255 : 0;
    const n = (s.charCodeAt(k + 1) << 8) | s.charCodeAt(k + 2);
    if (!v) fog.fill(0, i, i + n);
    i += n;
  }
  fogVersion++;
}
