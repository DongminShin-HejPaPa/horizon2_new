// Standing trade routes: the fleet works a loop of ports on its own — selling, buying for the
// next leg, taking on supplies, repairing and hiring — until the captain stops it or trouble does.
import { G, emit, setUI, toast } from '../store';
import type { AutoRoute, AutoStop } from '../types';
import { PORT } from '../data/ports';
import { GOOD } from '../data/goods';
import { OFFICER } from '../data/people';
import { seaKm } from '../data/seadist';
import { buy, quoteBuy, quoteSell, sell, buyRoom } from './economy';
import { cruiseKmPerDay, setRoute } from './sailing';
import { turnIn } from './quests';
import { log } from './progress';
import { buySupplies, depart, enterPort, hireCrew, repairAll, repairCost, supplyCostFor } from '../game';
import { canEnter, crewMin, fleetCap, fmt, freeCap } from '../rules';
import { findPath } from '../../map/path';
import { distKm } from '../../map/geo';
import { save } from '../save';
import { storyGoods } from './story';
import { jo } from '../josa';

export const MAX_STOPS = 6;

export function route(): AutoRoute {
  return (G.auto ??= { stops: [], i: 0, on: false, hold: false, loops: 0, legs: 0, profit: 0 });
}
export const autoOn = () => !!G?.auto?.on;

// ---------------------------------------------------------------- editing
export function addStop(pid: string) {
  const r = route();
  if (r.stops.length >= MAX_STOPS) return;
  r.stops.push({ port: pid, buy: 'auto', sell: 'profit' });
  emit();
}
export function removeStop(k: number) {
  const r = route();
  r.stops.splice(k, 1);
  if (r.i >= r.stops.length) r.i = 0;
  if (r.on && r.stops.length < 2) stopAuto('기항지가 둘보다 적어 자동 운항을 멈췄다.');
  emit();
}
export function moveStop(k: number, dir: -1 | 1) {
  const r = route();
  const j = k + dir;
  if (j < 0 || j >= r.stops.length) return;
  [r.stops[k], r.stops[j]] = [r.stops[j], r.stops[k]];
  emit();
}
export function setStop(k: number, patch: Partial<AutoStop>) {
  Object.assign(route().stops[k], patch);
  emit();
}
export function clearRoute() {
  const r = route();
  if (r.on) stopAuto();
  r.stops = []; r.i = 0; r.loops = 0; r.legs = 0; r.profit = 0;
  emit();
}

/** Why the route cannot run, or null. */
export function routeProblem(): string | null {
  const s = G.auto?.stops ?? [];
  if (s.length < 2) return '기항지를 둘 이상 정하세요.';
  for (let k = 0; k < s.length; k++) {
    if (s[k].port === s[(k + 1) % s.length].port) return `${jo(PORT[s[k].port].name, '이')} 연달아 있습니다.`;
    if (!canEnter(s[k].port)) return `${jo(PORT[s[k].port].name, '은')} 지금 입항을 받아 주지 않습니다.`;
  }
  return null;
}

// ---------------------------------------------------------------- planning
export const legDays = (a: string, b: string) => seaKm(a, b) / cruiseKmPerDay();
const supplyDaysFor = (a: string, b: string) => Math.ceil(legDays(a, b) * 1.5 + 8);

function reserve() {
  let wages = 0;
  for (const o of G.officers) wages += OFFICER[o.id].wage;
  return Math.max(300, wages * 2);
}

/** Units of a good that maximise profit from `at` to `next`, within money and hold space. */
function bestQty(at: string, next: string, gid: string, money: number, cap: number) {
  let hi = Math.min(cap, buyRoom(at, gid));
  // money bound
  let lo = 0;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (quoteBuy(at, gid, m) <= money) lo = m; else hi = m - 1; }
  const max = lo;
  const gain = (n: number) => quoteSell(next, gid, n) - quoteBuy(at, gid, n);
  // profit is concave in n: ternary search
  let a = 0, b = max;
  while (b - a > 3) {
    const m1 = a + Math.floor((b - a) / 3), m2 = b - Math.floor((b - a) / 3);
    if (gain(m1) < gain(m2)) a = m1; else b = m2;
  }
  let n = a, g = gain(a);
  for (let x = a + 1; x <= b; x++) { const v = gain(x); if (v > g) { g = v; n = x; } }
  return { n, profit: g, cost: quoteBuy(at, gid, n) };
}

export interface Pick { gid: string; n: number; cost: number; profit: number }

/** What to load at `at` for sale at `next`. */
export function planBuys(at: string, next: string, mode: string, money: number, cap: number): Pick[] {
  const p = PORT[at];
  if (mode === 'none' || p.kind !== 'port') return [];
  const pool = mode === 'auto' ? p.sells : p.sells.filter((g) => g === mode);
  const out: Pick[] = [];
  const left = new Set(pool);
  while (left.size && cap > 0 && money > 50) {
    let best: Pick | null = null;
    for (const gid of left) {
      const q = bestQty(at, next, gid, money, cap);
      if (q.n <= 0) continue;
      // a chosen good is loaded even on a thin margin; the automatic pick wants a real one
      if (mode === 'auto' && q.profit < q.cost * 0.06) continue;
      if (!best || q.profit > best.profit) best = { gid, n: q.n, cost: q.cost, profit: q.profit };
    }
    if (!best) break;
    out.push(best);
    left.delete(best.gid);
    money -= best.cost;
    cap -= best.n;
  }
  return out;
}

export interface LegPlan { from: string; to: string; days: number; picks: Pick[]; profit: number }

/** Rough plan for one lap at today's prices, starting with today's purse and an empty hold. */
export function lapEstimate(): { legs: LegPlan[]; days: number; profit: number } {
  const s = G.auto?.stops ?? [];
  const legs: LegPlan[] = [];
  if (s.length < 2) return { legs, days: 0, profit: 0 };
  let money = Math.max(0, G.gold - reserve());
  let days = 0, profit = 0;
  for (let k = 0; k < s.length; k++) {
    const a = s[k].port, b = s[(k + 1) % s.length].port;
    const d = legDays(a, b);
    const supplies = Math.max(1, G.crew) * 0.02 * supplyDaysFor(a, b) * 2;
    const picks = planBuys(a, b, s[k].buy, money, Math.max(0, fleetCap() - supplies));
    const pr = picks.reduce((x, p) => x + p.profit, 0);
    legs.push({ from: a, to: b, days: d, picks, profit: pr });
    days += d; profit += pr;
    money += pr;
  }
  return { legs, days, profit };
}

// ---------------------------------------------------------------- running
export function stopAuto(msg?: string) {
  const r = G.auto;
  if (!r || !r.on) return;
  r.on = false; r.hold = false;
  if (msg) toast(msg, 'bad');
  log(`교역 항로 자동 운항을 마쳤다. (${r.loops}바퀴, 이익 ${fmt(r.profit)})`, 'trade');
  emit();
}

export function holdAuto(hold: boolean) {
  const r = G.auto;
  if (!r?.on) return;
  r.hold = hold;
  setUI({ paused: hold });
}

/** Start working the route from wherever the fleet is. Returns false with a toast when it cannot. */
export function startAuto(): boolean {
  const problem = routeProblem();
  if (problem) { toast(problem, 'bad'); return false; }
  const r = route();
  r.on = true; r.hold = false; r.loops = 0; r.legs = 0; r.profit = 0;
  log('교역 항로 자동 운항을 시작했다.', 'trade');
  if (G.at.port) {
    const k = r.stops.findIndex((s) => s.port === G.at.port);
    if (k >= 0) { r.i = k; return callAt(G.at.port); }
    // leave for the nearest stop on the route
    const from = G.at.port;
    r.i = nearestStop((s) => seaKm(from, s));
    if (!provision(from, r.stops[r.i].port)) return false;
    return sailTo(r.stops[r.i].port);
  }
  r.i = nearestStop((s) => distKm(G.at.lon, G.at.lat, PORT[s].lon, PORT[s].lat));
  return sailTo(r.stops[r.i].port);
}

/** Already lying off the port: make the call instead of plotting a course to it. */
function offPort(pid: string) {
  const p = PORT[pid];
  return !G.at.port && distKm(G.at.lon, G.at.lat, p.lon, p.lat) < 75;
}

function nearestStop(dist: (pid: string) => number) {
  const s = G.auto!.stops;
  let best = 0;
  for (let k = 1; k < s.length; k++) if (dist(s[k].port) < dist(s[best].port)) best = k;
  return best;
}

/** Called from arrival at sea. True when the route took over the port call. */
export function autoArrive(dest: string): boolean {
  const r = G.auto;
  if (!r?.on) return false;
  const k = r.stops.findIndex((s) => s.port === dest);
  if (k < 0) { stopAuto(); return false; }
  r.i = k;
  enterPort(dest);
  return callAt(dest);
}

/** Do business at a stop and sail on. */
function callAt(pid: string): boolean {
  const r = G.auto!;
  const stop = r.stops[r.i];
  const nextK = (r.i + 1) % r.stops.length;
  const next = r.stops[nextK].port;
  const p = PORT[pid];
  turnIn(pid);

  // sell
  let revenue = 0, gain = 0;
  if (stop.sell !== 'none') {
    const keep = new Set([...G.quests.filter((q) => q.kind === 'procure').map((q) => q.good), ...storyGoods().filter((x) => !(x === 'clove' && pid === 'venice'))]);
    for (const gid of Object.keys(G.cargo)) {
      if (keep.has(gid)) continue;
      const lot = G.cargo[gid];
      let n = lot.qty;
      if (stop.sell === 'profit') {
        // the most units whose average price still clears what they cost
        let lo = 0, hi = lot.qty;
        while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (quoteSell(pid, gid, m) >= lot.cost * m) lo = m; else hi = m - 1; }
        n = lo;
      }
      if (n <= 0) continue;
      revenue += quoteSell(pid, gid, n);
      gain += sell(pid, gid, n);
    }
  }
  r.profit += Math.round(gain);

  // crew, repairs, supplies
  if (p.kind === 'port' && G.crew < crewMin()) hireCrew(crewMin() - G.crew);
  const damaged = G.fleet.some((s) => s.hp < s.maxHp * 0.7);
  if (p.kind === 'port' && damaged) {
    const cost = G.fleet.reduce((a, s) => a + repairCost(s), 0);
    if (cost <= G.gold - reserve()) repairAll();
  }
  if (!provision(pid, next)) return false;

  // buy for the next leg
  const picks = planBuys(pid, next, stop.buy, Math.max(0, G.gold - reserve()), freeCap());
  const bought: string[] = [];
  for (const pk of picks) if (buy(pid, pk.gid, pk.n)) bought.push(`${GOOD[pk.gid].name} ${pk.n}`);

  r.legs++;
  if (nextK === 0) r.loops++;
  r.i = nextK;
  const parts = [`${p.name} 기항`];
  if (revenue) parts.push(`매각 ${fmt(revenue)}`);
  if (bought.length) parts.push(`매입 ${bought.join(', ')}`);
  toast(parts.join(' · '), gain >= 0 ? 'good' : undefined);
  return sailTo(next);
}

/** Take on supplies for the leg ahead. */
function provision(from: string, to: string) {
  const c = supplyCostFor(supplyDaysFor(from, to));
  if (!c.w && !c.f) return true;
  if (c.w + c.f > freeCap()) { stopAuto('선창이 차서 다음 항해에 필요한 보급을 싣지 못했다.'); return false; }
  if (c.cost > G.gold) { stopAuto('보급을 살 돈이 모자라 자동 운항을 멈췄다.'); return false; }
  return buySupplies(c.w, c.f);
}

function sailTo(pid: string): boolean {
  const r = G.auto!;
  const wasAtSea = !G.at.port;
  if (G.at.port && !depart()) { stopAuto('출항하지 못해 자동 운항을 멈췄다.'); setUI({ screen: 'port' }); return false; }
  const p = PORT[pid];
  // only when the route is picked up at sea: right after a call this could bounce between two close ports
  if (wasAtSea && offPort(pid)) { G.route = null; enterPort(pid); return callAt(pid); }
  const pts = findPath(G.at.lon, G.at.lat, p.lon, p.lat);
  if (!pts || pts.length < 2) { stopAuto(`${jo(p.name, '으로')} 가는 바닷길을 찾지 못했다.`); setUI({ screen: 'sea', paused: true }); return false; }
  setRoute(pts, pid);
  setUI({ screen: 'sea', panel: null, paused: r.hold });
  save();
  emit();
  return true;
}
