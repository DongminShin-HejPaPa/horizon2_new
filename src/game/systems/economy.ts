import { G, emit } from '../store';
import { GOOD } from '../data/goods';
import { PORT } from '../data/ports';
import { REGION_DIST, REGION_TASTE } from '../data/world';
import { clamp, duty, isFriendlyPort, portEco } from '../rules';
import { addXp, addFame, log } from './progress';

const DIST_MULT = [0.6, 1.0, 1.34, 1.7, 2.1, 2.55, 2.95];
/** How strongly distance moves a good's price: spices are the great prize, bullion travels flat. */
const CAT_K: Partial<Record<string, number>> = { spice: 1.5, luxury: 1.15, metal: 0.75 };
const PRECIOUS_K: Record<string, number> = { gold: 0.6, silver: 0.7 };
function kOf(gid: string) { return PRECIOUS_K[gid] ?? CAT_K[GOOD[gid].cat] ?? 1; }
/** Selling-price multiplier at hop distance d from the good's home. */
function sellMult(gid: string, d: number) { return 1 + (DIST_MULT[Math.min(d, 6)] - 1) * kOf(gid); }

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
/** Smooth market drift, changes slowly over weeks. */
function drift(pid: string, gid: string, day: number) {
  const w = day / 9;
  const k = Math.floor(w), f = w - k;
  const a = hash(`${pid}:${gid}:${k}`), b = hash(`${pid}:${gid}:${k + 1}`);
  const t = f * f * (3 - 2 * f);
  return (a + (b - a) * t - 0.5) * 0.18; // ±9%
}

function goodDist(region: number, gid: string) {
  const g = GOOD[gid];
  let d = 99;
  for (const h of g.homes) d = Math.min(d, REGION_DIST[region][h]);
  return d;
}

/** Market pressure state for a port, decayed to today. */
export function market(pid: string) {
  let m = G.market[pid];
  const today = Math.floor(G.day);
  if (!m) { m = G.market[pid] = { p: {}, d: today }; }
  if (m.d !== today) {
    const days = today - m.d;
    const decay = Math.pow(0.965, days);
    for (const k in m.p) {
      m.p[k] *= decay;
      if (Math.abs(m.p[k]) < 0.004) delete m.p[k];
    }
    m.d = today;
  }
  return m;
}

function skillBuy() { return 1.07 - (duty('trade') / 100) * 0.14; }
function skillSell() { return 0.93 + (duty('trade') / 100) * 0.14; }
function friendBuy(pid: string) { return isFriendlyPort(pid) ? 0.96 : 1; }
function friendSell(pid: string) { return isFriendlyPort(pid) ? 1.04 : 1; }

export function volumeK(pid: string) { const s = PORT[pid].size; return 0.3 / (s * 150 + 90); }

/** Unit price to buy at this port (only goods the port sells). */
export function buyPrice(pid: string, gid: string) {
  const p = PORT[pid];
  const d = goodDist(p.region, gid);
  const m = market(pid).p[gid] ?? 0;
  // At the source a good is cheap; anywhere else it is re-sold at close to the local selling price,
  // so profit comes from carrying goods out of their home region, not from hopping between neighbours.
  const k = kOf(gid);
  const mult = d === 0 ? 1 - 0.38 * k : d === 1 ? 1 - 0.16 * k : sellMult(gid, d) * 0.86 * 0.97;
  const base = GOOD[gid].base * mult;
  const eco = 1.04 - portEco(pid) * 0.008;
  return Math.max(1, base * eco * (1 + drift(pid, gid, G.day)) * (1 + m) * skillBuy() * friendBuy(pid));
}

/** Unit price this port pays for a good. */
export function sellPrice(pid: string, gid: string) {
  const p = PORT[pid];
  const g = GOOD[gid];
  const d = goodDist(p.region, gid);
  const taste = REGION_TASTE[p.region]?.[g.cat] ?? 1;
  const m = market(pid).p[gid] ?? 0;
  const eco = 0.9 + portEco(pid) * 0.022;
  const base = g.base * sellMult(gid, d) * taste * 0.86;
  return Math.max(1, base * eco * (1 + drift(pid, `s${gid}`, G.day)) * (1 + m) * skillSell() * friendSell(pid));
}

export function quoteBuy(pid: string, gid: string, n: number) {
  if (n <= 0) return 0;
  const unit = buyPrice(pid, gid);
  const m = market(pid).p[gid] ?? 0;
  const k = volumeK(pid);
  return Math.round((unit / (1 + m)) * (n * (1 + m) + (k * n * (n - 1)) / 2));
}
export function quoteSell(pid: string, gid: string, n: number) {
  if (n <= 0) return 0;
  const unit = sellPrice(pid, gid);
  const m = market(pid).p[gid] ?? 0;
  const k = volumeK(pid);
  const floor = -0.55;
  // price falls per unit, but never below the floor
  const room = Math.max(0, Math.floor((m - floor) / k));
  const n1 = Math.min(n, room), n2 = n - n1;
  const base = unit / (1 + m);
  return Math.round(base * (n1 * (1 + m) - (k * n1 * (n1 - 1)) / 2) + base * (1 + floor) * n2);
}

/** Max units purchasable before the price cap. */
export function buyRoom(pid: string, gid: string) {
  const m = market(pid).p[gid] ?? 0;
  return Math.max(0, Math.floor((0.9 - m) / volumeK(pid)));
}

export function buy(pid: string, gid: string, n: number) {
  const cost = quoteBuy(pid, gid, n);
  if (n <= 0 || cost > G.gold) return false;
  G.gold -= cost;
  const lot = G.cargo[gid] ?? { qty: 0, cost: 0 };
  lot.cost = (lot.cost * lot.qty + cost) / (lot.qty + n);
  lot.qty += n;
  G.cargo[gid] = lot;
  const mk = market(pid);
  mk.p[gid] = clamp((mk.p[gid] ?? 0) + volumeK(pid) * n, -0.55, 0.9);
  addXp('trade', Math.round(cost / 400));
  log(`${PORT[pid].name}에서 ${GOOD[gid].name} ${n}개를 ${cost.toLocaleString()} 두카트에 샀다.`, 'trade');
  emit();
  return true;
}

export function sell(pid: string, gid: string, n: number) {
  const lot = G.cargo[gid];
  if (!lot || n <= 0) return 0;
  n = Math.min(n, lot.qty);
  const rev = quoteSell(pid, gid, n);
  const profit = rev - lot.cost * n;
  G.gold += rev;
  lot.qty -= n;
  if (lot.qty <= 0) delete G.cargo[gid];
  const mk = market(pid);
  mk.p[gid] = clamp((mk.p[gid] ?? 0) - volumeK(pid) * n, -0.55, 0.9);
  G.tally.profit += Math.max(0, profit);
  if (profit > 0) {
    addXp('trade', Math.round(profit / 120) + 2);
    addFame('trade', Math.round(profit / 900));
  }
  // influence: trade nudges the port toward your nation
  const ps = (G.ports[pid] ??= { eco: 0, inf: {} });
  ps.inf[G.nation] = (ps.inf[G.nation] ?? 0) + Math.round(rev / 80);
  if (gid === 'clove' && pid === 'venice') G.flags.cloveVenice = ((G.flags.cloveVenice as number) || 0) + n;
  log(`${PORT[pid].name}에서 ${GOOD[gid].name} ${n}개를 ${rev.toLocaleString()} 두카트에 팔았다. (${profit >= 0 ? '이익' : '손실'} ${Math.abs(Math.round(profit)).toLocaleString()})`, 'trade');
  emit();
  return profit;
}

/** Best known selling port for a good among visited ports (for the trade hint). */
export function bestKnownSell(gid: string) {
  let best: { pid: string; price: number } | null = null;
  for (const pid of G.tally.visited) {
    if (pid === G.at.port) continue;
    const p = PORT[pid];
    if (!p || p.kind !== 'port') continue;
    const pr = sellPrice(pid, gid);
    if (!best || pr > best.price) best = { pid, price: pr };
  }
  return best;
}

export const WATER_PRICE = 0.6;
export const FOOD_PRICE = 1.4;
