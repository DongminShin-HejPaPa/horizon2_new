// Win rate of auto-battles between the player's fleet and NPC fleets of a given power ratio.
const realSetTimeout = globalThis.setTimeout;
(globalThis as unknown as { setTimeout: unknown }).setTimeout = ((f: () => void) => realSetTimeout(f, 0)) as unknown;
import { loadWorld } from '../../src/map/geo';
import { G } from '../../src/game/store';
import { newGame } from '../../src/game/game';
import { spawnFleet, fleetPower, playerPower } from '../../src/game/systems/npc';
import * as battle from '../../src/battle/engine';
import type { HeroId } from '../../src/game/types';

async function one(hero: HeroId, level: number, count: number) {
  newGame(hero);
  G.at.port = null; G.at.lon = -15; G.at.lat = 30;
  const f = spawnFleet('pirate', -15, 30, { lon: -15.3, lat: 30, level }, count)!;
  const ratio = fleetPower(f.ships) / playerPower();
  battle.startBattle(f.id);
  battle.B!.auto = true;
  const off = battle.onBattle(() => { if (battle.B?.duel) battle.resolveDuel(Math.random() < 0.5); });
  await battle.autoPlayer();
  for (let k = 0; k < 5000 && battle.B && battle.B.phase !== 'over'; k++) await new Promise((r) => realSetTimeout(r, 0));
  off();
  const r = battle.B!.result!;
  const turns = battle.B!.turn;
  battle.leaveBattle();
  return { win: r.win, fled: !!r.fled, ratio, turns };
}

await loadWorld();
for (const hero of ['rafael', 'elena'] as HeroId[]) {
  for (const [level, count] of [[1, 1], [2, 1], [2, 2], [3, 2]] as const) {
    let w = 0, fl = 0, n = 30, rs = 0, tu = 0;
    for (let i = 0; i < n; i++) { const r = await one(hero, level, count); if (r.win) w++; if (r.fled) fl++; rs += r.ratio; tu += r.turns; }
    console.log(`${hero} vs pirate L${level}x${count}: power ratio ${(rs / n).toFixed(2)}  win ${w}/${n}  draw/flee ${fl}  avg turns ${(tu / n).toFixed(1)}`);
  }
}
process.exit(0);
