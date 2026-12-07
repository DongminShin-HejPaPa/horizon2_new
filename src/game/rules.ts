// Derived values and small helpers shared by systems and UI.
import { G } from './store';
import type { GameState, Role, Ship, StatKey } from './types';
import { SHIP, CANNON } from './data/ships';
import { OFFICER, ROLE_STAT } from './data/people';
import { TITLES, REGION_DIST, COURTS, titleName } from './data/world';
import { PORT, PORTS } from './data/ports';
import { distKm, wrapLon } from '../map/geo';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const rint = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR');

export function shipCapUsedByGuns(s: Ship) { return s.guns * (CANNON[s.cannon]?.weight ?? 1); }
export function fleetCap(g: GameState = G) {
  let c = 0;
  for (const s of g.fleet) c += Math.max(0, SHIP[s.type].cap - shipCapUsedByGuns(s));
  return c;
}
export function consignUnits(g: GameState = G) {
  let n = 0;
  for (const q of g.quests) if (q.kind === 'deliver' && q.qty) n += q.qty;
  return n;
}
export function cargoUnits(g: GameState = G) {
  let n = 0;
  for (const k in g.cargo) n += g.cargo[k].qty;
  return n;
}
export function usedCap(g: GameState = G) { return cargoUnits(g) + Math.ceil(g.water) + Math.ceil(g.food) + consignUnits(g); }
export function freeCap(g: GameState = G) { return Math.max(0, fleetCap(g) - usedCap(g)); }
export function crewMax(g: GameState = G) { return g.fleet.reduce((a, s) => a + SHIP[s.type].crewMax, 0); }
export function crewMin(g: GameState = G) { return g.fleet.reduce((a, s) => a + SHIP[s.type].crewMin, 0); }

export function officerIn(role: Role, g: GameState = G) {
  const o = g.officers.find((x) => x.role === role);
  return o ? OFFICER[o.id] : null;
}
/** Effective stat for a duty: best of captain and the officer assigned to that role. */
export function duty(stat: StatKey, g: GameState = G) {
  let v = g.stats[stat];
  for (const o of g.officers) {
    if (!o.role) continue;
    if (ROLE_STAT[o.role] === stat) v = Math.max(v, OFFICER[o.id].stats[stat]);
  }
  return v;
}

export function totalFame(g: GameState = G) { return g.fame.trade + g.fame.explore + g.fame.battle; }
export function titleOf(g: GameState = G) { return { ...TITLES[g.rank], name: titleName(g.rank, g.nation) }; }
/** The captain's own court: palace, ruler and the word for rank. */
export function court(g: GameState = G) { return COURTS[g.nation]; }
export function maxShips(g: GameState = G) { return TITLES[g.rank].ships; }

export function levelOf(xp: number) { return Math.floor(Math.sqrt(xp / 60)) + 1; }
export function xpFor(level: number) { return (level - 1) * (level - 1) * 60; }

export const DAILY_RATION = 0.02; // per crew, per day, each of water & food
export function supplyDays(g: GameState = G) {
  const need = Math.max(1, g.crew) * DAILY_RATION;
  return Math.floor(Math.min(g.water, g.food) / need);
}

export function nearestPort(lon: number, lat: number, filter?: (id: string) => boolean) {
  let best = PORTS[0], bd = 1e9;
  for (const p of PORTS) {
    if (filter && !filter(p.id)) continue;
    const d = distKm(lon, lat, p.lon, p.lat);
    if (d < bd) { bd = d; best = p; }
  }
  return { port: best, km: bd };
}

const regionCache = new Map<number, number>();
export function regionAt(lon: number, lat: number) {
  const key = Math.round(wrapLon(lon) / 2) * 1000 + Math.round(lat / 2);
  let r = regionCache.get(key);
  if (r === undefined) { r = nearestPort(lon, lat).port.region; regionCache.set(key, r); }
  return r;
}

export function regionDist(a: number, b: number) { return REGION_DIST[a][b]; }

export function portEco(pid: string, g: GameState = G) {
  const p = PORT[pid];
  const base = p.kind === 'anchorage' ? 1 : p.size === 3 ? 7 : p.size === 2 ? 5 : 3;
  return clamp(base + (g.ports[pid]?.eco ?? 0), 1, 12);
}

export function shipName(s: Ship) { return `${SHIP[s.type].name} ${s.name}`; }

export function nationShare(pid: string, g: GameState = G) {
  const inf = g.ports[pid]?.inf ?? {};
  const tot = Object.values(inf).reduce((a, b) => a + (b ?? 0), 0);
  return tot > 0 ? (inf[g.nation] ?? 0) / tot : 0;
}
export function isFriendlyPort(pid: string, g: GameState = G) {
  const p = PORT[pid];
  if (p.nation === g.nation) return true;
  if (p.nation && g.relations[p.nation] >= 50) return true; // a friendly nation treats you as its own
  if (!p.nation && nationShare(pid, g) > 0.5 && (g.ports[pid]?.inf?.[g.nation] ?? 0) >= 3000) return true;
  return false;
}
export function canEnter(pid: string, g: GameState = G) {
  const p = PORT[pid];
  if (!p.nation || p.nation === g.nation) return true;
  return g.relations[p.nation] > -40;
}
