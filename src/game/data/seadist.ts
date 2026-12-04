// Sea-route distance between two ports, precomputed by scripts/build-seadist.ts.
import table from '../../data/seadist.json';
import { PORT } from './ports';
import { distKm } from '../../map/geo';

const idx = new Map<string, number>(table.ids.map((id: string, i: number) => [id, i]));
const N = table.ids.length;

/** Route length in km between two ports (falls back to a padded great-circle guess). */
export function seaKm(a: string, b: string): number {
  if (a === b) return 0;
  let i = idx.get(a), j = idx.get(b);
  if (i !== undefined && j !== undefined) {
    if (i > j) [i, j] = [j, i];
    const k = i * N - (i * (i + 1)) / 2 + (j - i - 1);
    const v = table.km10[k];
    if (v >= 0) return v * 10;
  }
  const p = PORT[a], q = PORT[b];
  return distKm(p.lon, p.lat, q.lon, q.lat) * 1.35;
}
