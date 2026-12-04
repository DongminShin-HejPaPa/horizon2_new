// Builds the compact coastline data used by the game map.
// Source: Natural Earth 1:50m land (public domain) via the world-atlas package.
// Output: src/data/land.json  { q: units-per-degree, r: [[x0,y0,dx1,dy1,...], ...] }
import fs from 'node:fs';
import { feature } from 'topojson-client';

const Q = 25;            // 1 unit = 0.04 deg
const TOL = 0.05;         // simplification tolerance (deg)
const MIN_AREA = 0.02;    // drop islands smaller than this (deg^2) unless whitelisted
const LAT_MIN = -64, LAT_MAX = 80;

// Small islands that matter to the game (ports, discoveries, waypoints).
const KEEP = [
  [-25.8, 37.8], [-27.2, 38.7], [-16.9, 32.7], [-15.4, 28.1], [-16.6, 28.3], [-23.6, 14.9],
  [-5.7, -15.95], [6.7, 0.3], [127.4, 0.8], [129.9, -4.5], [128.2, -3.7], [57.5, -20.3],
  [39.2, -6.1], [54.0, 12.5], [56.4, 27.1], [127.7, 26.2], [144.8, 13.4], [-90.3, -0.7],
  [-109.35, -27.1], [14.4, 35.9], [15.2, 38.8], [-81.2, 19.3], [119.45, -8.55], [126.5, 33.4],
  [132.3, 34.3], [-61.6, 16.2], [-61.0, 14.6], [-64.8, 32.3],
];

function area(r) {
  let a = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
}

function dp(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
    let max = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function inside(pt, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json', 'utf8'));
const land = feature(topo, topo.objects.land);
const out = [];
let total = 0;
for (const f of land.features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const poly of polys) {
    for (const ring of poly) {
      const maxLat = Math.max(...ring.map((p) => p[1]));
      if (maxLat < LAT_MIN) continue;
      const a = area(ring);
      if (a < MIN_AREA && !KEEP.some((k) => inside(k, ring) || ring.some((p) => Math.hypot(p[0] - k[0], p[1] - k[1]) < 0.35))) continue;
      const tol = a < 0.5 ? TOL * 0.5 : TOL;
      const mid = Math.floor(ring.length / 2);
      let s = dp(ring.slice(0, mid + 1), tol).concat(dp(ring.slice(mid), tol).slice(1));
      if (s.length < 4) s = ring;
      const enc = [];
      let px = 0, py = 0;
      for (let i = 0; i < s.length; i++) {
        const x = Math.round(s[i][0] * Q), y = Math.round(Math.max(LAT_MIN - 2, s[i][1]) * Q);
        if (i > 0 && x === px && y === py) continue;
        if (i === 0) enc.push(x, y); else enc.push(x - px, y - py);
        px = x; py = y;
      }
      if (enc.length >= 8) { out.push(enc); total += enc.length / 2; }
    }
  }
}
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/land.json', JSON.stringify({ q: Q, r: out }));
console.log(`rings ${out.length}, points ${total}, bytes ${fs.statSync('src/data/land.json').size}`);
