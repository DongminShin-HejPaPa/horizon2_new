import type { NationId } from '../types';

export const NATIONS: Record<NationId, { name: string; short: string; color: string; capital: string }> = {
  POR: { name: '포르투갈 왕국', short: '포르투갈', color: '#2f6a4a', capital: 'lisbon' },
  ESP: { name: '에스파냐 왕국', short: '에스파냐', color: '#b8860b', capital: 'seville' },
  ENG: { name: '잉글랜드 왕국', short: '잉글랜드', color: '#a8322a', capital: 'london' },
  FRA: { name: '프랑스 왕국', short: '프랑스', color: '#2d4f8a', capital: 'havre' },
  VEN: { name: '베네치아 공화국', short: '베네치아', color: '#7a2b4e', capital: 'venice' },
  OTT: { name: '오스만 제국', short: '오스만', color: '#4b6b2a', capital: 'istanbul' },
  HAN: { name: '한자 동맹', short: '한자', color: '#5b4a3a', capital: 'lubeck' },
};
export const NATION_IDS = Object.keys(NATIONS) as NationId[];

export const REGIONS = [
  { name: '북유럽', latin: 'Mare Germanicum' },
  { name: '서유럽·대서양', latin: 'Oceanus Occidentalis' },
  { name: '서지중해', latin: 'Mare Internum' },
  { name: '동지중해', latin: 'Mare Levantinum' },
  { name: '서아프리카', latin: 'Guinea' },
  { name: '동아프리카', latin: 'Zanguebar' },
  { name: '아라비아', latin: 'Arabia' },
  { name: '인도', latin: 'India' },
  { name: '동남아시아', latin: 'Aurea Chersonesus' },
  { name: '향료 제도', latin: 'Moluccae' },
  { name: '동아시아', latin: 'Cathay' },
  { name: '카리브', latin: 'Antillae' },
  { name: '남아메리카', latin: 'Terra Brasilis' },
  { name: '태평양 연안', latin: 'Mare Pacificum' },
];

const EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [1, 4], [2, 4], [4, 5], [3, 6], [5, 6], [5, 7], [6, 7], [7, 8], [8, 9], [8, 10], [9, 10],
  [1, 11], [4, 11], [4, 12], [11, 12], [11, 13], [12, 13],
];

// region-to-region hop distance (BFS)
export const REGION_DIST: number[][] = (() => {
  const n = REGIONS.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of EDGES) { adj[a].push(b); adj[b].push(a); }
  return Array.from({ length: n }, (_, s) => {
    const d = new Array(n).fill(99);
    d[s] = 0;
    const q = [s];
    while (q.length) { const u = q.shift()!; for (const v of adj[u]) if (d[v] > d[u] + 1) { d[v] = d[u] + 1; q.push(v); } }
    return d;
  });
})();

// Per-region thirst for categories (multiplier on top of distance pricing)
export const REGION_TASTE: Record<number, Partial<Record<string, number>>> = {
  0: { spice: 1.15, drink: 1.12, luxury: 1.08 },
  1: { spice: 1.1, textile: 1.05 },
  2: { spice: 1.08, craft: 1.05 },
  3: { spice: 1.05, textile: 1.08 },
  4: { metal: 1.15, textile: 1.12, drink: 1.1 },
  5: { textile: 1.15, metal: 1.08 },
  6: { textile: 1.1, metal: 1.1 },
  7: { metal: 1.2, luxury: 1.05 },
  8: { metal: 1.15, textile: 1.1 },
  9: { textile: 1.2, metal: 1.1, food: 1.1 },
  10: { metal: 1.25, spice: 1.1 },
  11: { food: 1.12, drink: 1.15, metal: 1.05, textile: 1.08 },
  12: { food: 1.1, metal: 1.12 },
  13: { drink: 1.2, textile: 1.12, craft: 1.1 },
};

// Pirate pressure per region 0..1
export const PIRACY = [0.18, 0.22, 0.5, 0.32, 0.3, 0.3, 0.42, 0.4, 0.5, 0.32, 0.5, 0.48, 0.18, 0.12];

export const TITLES = [
  { name: '평민', fame: 0, ships: 3, stipend: 0 },
  { name: '기사', fame: 600, ships: 4, stipend: 150 },
  { name: '남작', fame: 1800, ships: 5, stipend: 400 },
  { name: '자작', fame: 4000, ships: 5, stipend: 800 },
  { name: '백작', fame: 8000, ships: 5, stipend: 1500 },
  { name: '후작', fame: 15000, ships: 5, stipend: 2500 },
  { name: '공작', fame: 28000, ships: 5, stipend: 4000 },
];

/** Who rules at home: a crown confers titles at its palace; the Venetian Republic elects to offices at the Doge's palace. */
export interface Court { palace: string; palaceLatin: string; ruler: string; rank: string; titles?: string[]; grant: (t: string) => string; envoy: string; marque: string }
const CROWN: Court = {
  palace: '왕궁', palaceLatin: 'Regia', ruler: '국왕', rank: '작위',
  grant: (t) => `국왕께서 그대의 공을 치하하여 ${t}의 작위를 내리셨다.`, envoy: '국왕의 사절', marque: '왕실',
};
export const COURTS: Record<NationId, Court> = {
  POR: CROWN, ESP: CROWN, ENG: CROWN, FRA: CROWN,
  VEN: {
    palace: '총독궁', palaceLatin: 'Palatium Ducale', ruler: '도제', rank: '지위',
    titles: ['시민', '산 마르코 기사', '대평의회 의원', '40인회 의원', '원로원 의원', '십인 위원', '산 마르코 행정관'],
    grant: (t) => `도제와 대평의회가 그대의 공을 기려 ${t}의 자리를 주었다.`, envoy: '공화국의 사절', marque: '공화국',
  },
  OTT: { ...CROWN, palace: '궁정', palaceLatin: 'Saray', ruler: '술탄' },
  HAN: { ...CROWN, palace: '시청', palaceLatin: 'Curia', ruler: '시 참사회' },
};
export function titleName(rank: number, nation: NationId) { return COURTS[nation].titles?.[rank] ?? TITLES[rank].name; }

export const START_DAY = 0; // 1522-01-01
const MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function dateOf(day: number) {
  let d = Math.floor(day);
  let y = 1522;
  for (;;) {
    const len = y % 4 === 0 ? 366 : 365;
    if (d < len) break;
    d -= len; y++;
  }
  let m = 0;
  for (; m < 12; m++) {
    const len = MONTHS[m] + (m === 1 && y % 4 === 0 ? 1 : 0);
    if (d < len) break;
    d -= len;
  }
  return { y, m: m + 1, d: d + 1 };
}
function dayOfYear(day: number) {
  let d = Math.floor(day), y = 1522;
  for (;;) { const len = y % 4 === 0 ? 366 : 365; if (d < len) return d; d -= len; y++; }
}
export function doy(day: number) { return dayOfYear(day); }
export function fmtDate(day: number) { const t = dateOf(day); return `${t.y}년 ${t.m}월 ${t.d}일`; }
export function fmtDateShort(day: number) { const t = dateOf(day); return `${t.y}.${String(t.m).padStart(2, '0')}.${String(t.d).padStart(2, '0')}`; }
export function dayFromDate(y: number, m: number, d: number) {
  let day = 0;
  for (let yy = 1522; yy < y; yy++) day += yy % 4 === 0 ? 366 : 365;
  for (let mm = 1; mm < m; mm++) day += MONTHS[mm - 1] + (mm === 2 && y % 4 === 0 ? 1 : 0);
  return day + d - 1;
}
