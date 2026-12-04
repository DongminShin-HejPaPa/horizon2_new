// Prints the best trade runs between known ports at game start (sanity check for the economy).
import { newGame } from '../../src/game/game';
import { G } from '../../src/game/store';
import { PORTS, PORT } from '../../src/game/data/ports';
import { GOOD } from '../../src/game/data/goods';
import { buyPrice, sellPrice, quoteBuy, quoteSell } from '../../src/game/systems/economy';
import { seaKm } from '../../src/game/data/seadist';

newGame('rafael');
const known = PORTS.filter((p) => p.kind === 'port');
const runs: { a: string; b: string; g: string; buy: number; sell: number; km: number; profit100: number; perDay: number }[] = [];
for (const a of known) for (const gid of a.sells) for (const b of known) {
  if (a.id === b.id) continue;
  const km = seaKm(a.id, b.id);
  const days = km / 140 + 2;
  const n = Number(process.env.N ?? 100);
  const profit = quoteSell(b.id, gid, n) - quoteBuy(a.id, gid, n);
  runs.push({ a: a.name, b: b.name, g: GOOD[gid].name, buy: Math.round(buyPrice(a.id, gid)), sell: Math.round(sellPrice(b.id, gid)), km: Math.round(km), profit100: profit, perDay: Math.round(profit / days) });
}
const eu = (s: string) => runs.filter((r) => PORTS.find((p) => p.name === r.a)!.known && PORTS.find((p) => p.name === r.b)!.known);
console.log('Top known-port runs by profit/day (100 units):');
for (const r of eu('').sort((x, y) => y.perDay - x.perDay).slice(0, 12)) console.log(r);
console.log('\nTop runs overall by profit/day:');
for (const r of runs.sort((x, y) => y.perDay - x.perDay).slice(0, 8)) console.log(r);
console.log('\nCheap starter runs (buy ≤ 40) between known ports, by profit/day:');
for (const r of eu('').filter((r) => r.buy <= 40).sort((x, y) => y.perDay - x.perDay).slice(0, 10)) console.log(r);
const show = (a: string, b: string, g: string) => { const r = runs.find((x) => x.a === PORT[a].name && x.b === PORT[b].name && x.g === GOOD[g].name); console.log('long-haul', r); };
show('calicut', 'lisbon', 'pepper'); show('calicut', 'venice', 'pepper'); show('malacca', 'lisbon', 'pepper'); show('lisbon', 'london', 'sugar'); show('london', 'lisbon', 'woolcloth');
console.log('\nLisbon goods:', PORT.lisbon.sells.map((g) => `${GOOD[g].name}:${Math.round(buyPrice('lisbon', g))}`).join(' '));
void G;
