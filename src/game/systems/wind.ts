// Prevailing winds by latitude band, with seasonal monsoons and slow variation.
// dir = compass bearing the wind blows TOWARD (deg); str 0..1
import { doy } from '../data/world';
import type { Rig } from '../types';

export interface Wind { dir: number; str: number }

function n1(x: number) { return Math.sin(x) * 0.5 + Math.sin(x * 2.31 + 1.7) * 0.3 + Math.sin(x * 0.53 + 4.1) * 0.2; }

export function windAt(lon: number, lat: number, day: number): Wind {
  const t = doy(day); // 0..365
  const season = Math.sin(((t - 80) / 365) * Math.PI * 2); // +1 ~ late June, -1 ~ late Dec
  const itcz = 5 + season * 6; // doldrum belt shifts north in boreal summer
  const rel = lat - itcz;
  let dir: number, str: number;
  const a = Math.abs(lat);

  if (Math.abs(rel) < 4) { dir = 270; str = 0.18; } // doldrums
  else if (rel > 0 && lat < 30) { dir = 225; str = 0.72; } // NE trades
  else if (rel < 0 && lat > -30) { dir = 315; str = 0.72; } // SE trades
  else if (a < 35) { dir = lat > 0 ? 180 : 0; str = 0.32; } // horse latitudes
  else if (a < 62) { dir = lat > 0 ? 70 : 100; str = lat < -38 ? 1.0 : 0.82; } // westerlies / roaring forties
  else { dir = 250; str = 0.55; } // polar easterlies

  // Indian Ocean & South China Sea monsoons
  const indian = lon > 40 && lon < 100 && lat > -8 && lat < 28;
  const china = lon >= 100 && lon < 135 && lat > -5 && lat < 38;
  if (indian || china) {
    if (season > 0.25) { dir = 45; str = 0.6 + season * 0.4; } // SW monsoon blowing NE
    else if (season < -0.25) { dir = 225; str = 0.5 - season * 0.25; } // NE monsoon blowing SW
    else { dir = 300; str = 0.25; }
  }
  // Mediterranean: northerlies with variation
  if (lon > -5 && lon < 37 && lat > 30 && lat < 46) { dir = 150; str = 0.48 + Math.max(0, season) * 0.25; }

  const v = n1(day * 0.21 + lon * 0.07 + lat * 0.05);
  dir = (dir + v * 38 + 360) % 360;
  str = Math.max(0.08, Math.min(1, str + n1(day * 0.17 + lon * 0.03 + 2) * 0.16));
  return { dir, str };
}

/** Sail efficiency for a heading, given wind and rig. */
export function sailFactor(heading: number, w: Wind, rig: Rig) {
  let d = Math.abs(((heading - w.dir + 540) % 360) - 180); // 0 = wind astern, 180 = head-on
  d = Math.min(180, d);
  const sq = d < 60 ? 1.12 - d * 0.001 : d < 100 ? 1.06 - (d - 60) * 0.006 : d < 140 ? 0.82 - (d - 100) * 0.011 : 0.38;
  const lt = d < 50 ? 0.92 + d * 0.003 : d < 110 ? 1.07 + (d - 50) * 0.001 : d < 150 ? 1.13 - (d - 110) * 0.012 : 0.65 - (d - 150) * 0.006;
  const wf = 0.45 + w.str * 0.75;
  if (rig === 'square') return sq * wf;
  if (rig === 'lateen') return lt * wf;
  if (rig === 'mixed') return ((sq + lt) / 2 + 0.03) * wf;
  return 0.86 + lt * wf * 0.18; // oars
}

export function windName(dir: number) {
  const from = (dir + 180) % 360;
  const names = ['북풍', '북동풍', '동풍', '남동풍', '남풍', '남서풍', '서풍', '북서풍'];
  return names[Math.round(from / 45) % 8];
}
export function windStrName(s: number) { return s < 0.25 ? '미풍' : s < 0.5 ? '약풍' : s < 0.8 ? '순풍' : '강풍'; }
