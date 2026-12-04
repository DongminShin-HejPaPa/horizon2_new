// Precomputes sea-route distances (km) between every pair of ports, so harbour
// listings and guild contracts use honest voyage lengths without running A* on the device.
//   npx tsx scripts/build-seadist.ts            → recompute everything (~3 min)
//   npx tsx scripts/build-seadist.ts bristol    → keep the table, redo pairs touching these ports
// Output: src/data/seadist.json  { ids, km10 } — upper triangle, km / 10, −1 = no route.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadWorld } from '../src/map/geo';
import { findPath, pathLengthKm } from '../src/map/path';
import { PORTS } from '../src/game/data/ports';

const out = new URL('../src/data/seadist.json', import.meta.url);
await loadWorld();
const ids = PORTS.map((p) => p.id);
const n = ids.length;
const only = new Set(process.argv.slice(2));
let prev: { ids: string[]; km10: number[] } | null = null;
if (only.size && existsSync(out)) prev = JSON.parse(readFileSync(out, 'utf8'));
const prevIdx = new Map(prev?.ids.map((id, i) => [id, i]) ?? []);
const old = (a: string, b: string) => {
  if (!prev) return undefined;
  let i = prevIdx.get(a), j = prevIdx.get(b);
  if (i === undefined || j === undefined) return undefined;
  if (i > j) [i, j] = [j, i];
  const N = prev.ids.length;
  return prev.km10[i * N - (i * (i + 1)) / 2 + (j - i - 1)];
};

const km: number[] = [];
const t0 = Date.now();
let redone = 0;
for (let i = 0; i < n; i++) {
  for (let j = i + 1; j < n; j++) {
    const a = PORTS[i], b = PORTS[j];
    const keep = only.size && !only.has(a.id) && !only.has(b.id) ? old(a.id, b.id) : undefined;
    if (keep !== undefined && keep >= 0) { km.push(keep); continue; }
    const p = findPath(a.lon, a.lat, b.lon, b.lat);
    km.push(p ? Math.round(pathLengthKm(p) / 10) : -1);
    redone++;
  }
}
writeFileSync(out, JSON.stringify({ ids, km10: km }));
const bad = km.filter((x) => x < 0).length;
console.log(`pairs ${km.length}, recomputed ${redone}, unreachable ${bad}, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
