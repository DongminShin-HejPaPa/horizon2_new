// Best trade loops from a hero's start: profit per day for one-way legs and round trips between known ports.
//   npx tsx scripts/dev/econ.ts elena [gold] [shipType]
import { loadWorld } from '../../src/map/geo';
import { G } from '../../src/game/store';
import { PORT } from '../../src/game/data/ports';
import { GOOD } from '../../src/game/data/goods';
import { newGame, makeShip } from '../../src/game/game';
import { planBuys } from '../../src/game/systems/traderoute';
import { cruiseKmPerDay } from '../../src/game/systems/sailing';
import { seaKm } from '../../src/game/data/seadist';
import { fleetCap } from '../../src/game/rules';
import type { HeroId } from '../../src/game/types';

const hero = (process.argv[2] ?? 'elena') as HeroId;
async function main() {
  await loadWorld();
  newGame(hero);
  if (process.argv[3]) G.gold = Number(process.argv[3]);
  if (process.argv[4]) { G.fleet = [makeShip(process.argv[4], 'x')]; G.crew = Math.round(G.fleet[0] ? 40 : 30); }
  const ports = G.knownPorts.filter((id) => PORT[id].kind === 'port');
  const speed = cruiseKmPerDay();
  const supplyPerDay = Math.max(1, G.crew) * 0.04;
  const rows: { a: string; b: string; days: number; p: number; pd: number; what: string }[] = [];
  for (const a of ports) for (const b of ports) {
    if (a === b) continue;
    const d = seaKm(a, b) / speed;
    if (d > 40) continue;
    const sup = supplyPerDay * (d * 1.3 + 5);
    const ab = planBuys(a, b, 'auto', G.gold - 200, fleetCap() - sup);
    const ba = planBuys(b, a, 'auto', G.gold - 200, fleetCap() - sup);
    const p = ab.reduce((x, k) => x + k.profit, 0) + ba.reduce((x, k) => x + k.profit, 0);
    const days = d * 2 + 2;
    rows.push({ a, b, days, p, pd: p / days, what: ab.map((k) => `${GOOD[k.gid].name}${k.n}`).join('+') + ' / ' + ba.map((k) => `${GOOD[k.gid].name}${k.n}`).join('+') });
  }
  rows.sort((x, y) => y.pd - x.pd);
  console.log(`${hero} gold ${G.gold} cap ${fleetCap()} speed ${speed.toFixed(0)}km/d crew ${G.crew} start ${G.at.port} known ${ports.length}`);
  const start = G.at.port!;
  for (const r of rows.slice(0, 12)) console.log(`${PORT[r.a].name}⇄${PORT[r.b].name} ${r.days.toFixed(0)}d profit ${Math.round(r.p)} → ${r.pd.toFixed(0)}/day  ${r.what}`);
  console.log('-- from start port:');
  for (const r of rows.filter((x) => x.a === start).slice(0, 6)) console.log(`${PORT[r.a].name}⇄${PORT[r.b].name} ${r.days.toFixed(0)}d profit ${Math.round(r.p)} → ${r.pd.toFixed(0)}/day  ${r.what}`);
}
main();
