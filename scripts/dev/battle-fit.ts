// Collects features and outcomes of many auto-battles, to calibrate the strength estimate.
const realSetTimeout = globalThis.setTimeout;
(globalThis as unknown as { setTimeout: unknown }).setTimeout = ((f: () => void) => realSetTimeout(f, 0)) as unknown;
import { writeFileSync } from 'node:fs';
import { loadWorld } from '../../src/map/geo';
import { G } from '../../src/game/store';
import { newGame, makeShip } from '../../src/game/game';
import { spawnFleet } from '../../src/game/systems/npc';
import { SHIP, CANNON } from '../../src/game/data/ships';
import { duty } from '../../src/game/rules';
import * as battle from '../../src/battle/engine';
import type { HeroId } from '../../src/game/types';

const heroes: HeroId[] = ['elena', 'thomas', 'rafael'];
const types = ['caravel', 'redonda', 'pinnace', 'nau', 'carrack', 'galleon', 'cog'];
const rows: unknown[] = [];
await loadWorld();
for (let i = 0; i < Number(process.argv[2] ?? 300); i++) {
  const hero = heroes[i % 3];
  newGame(hero);
  // vary the player's fleet
  const extra = Math.floor(Math.random() * 3);
  for (let k = 0; k < extra; k++) { const t = types[Math.floor(Math.random() * types.length)]; G.fleet.push(makeShip(t, `X${k}`, Math.floor(SHIP[t].guns * (0.4 + Math.random() * 0.6)), ['falconet', 'saker', 'culverin'][Math.floor(Math.random() * 3)])); }
  G.crew = Math.round(G.fleet.reduce((a, s) => a + SHIP[s.type].crewMax, 0) * (0.5 + Math.random() * 0.5));
  G.at.port = null; G.at.lon = -15; G.at.lat = 30;
  const level = 1 + Math.floor(Math.random() * 6);
  const f = spawnFleet('pirate', -15, 30, { lon: -15.3, lat: 30, level }, 1 + Math.floor(Math.random() * 3))!;
  const side = (ships: { guns: number; cannon: string; crew?: number; hp: number }[], gun: number, valor: number, crewTotal?: number) => ({
    fire: ships.reduce((a, s) => a + s.guns * CANNON[s.cannon].dmg, 0) * (0.5 + gun * 0.0075),
    board: (crewTotal ?? ships.reduce((a, s) => a + (s.crew ?? 0), 0)) * (0.55 + valor / 110),
    hp: ships.reduce((a, s) => a + s.hp, 0), flagHp: ships[0].hp, n: ships.length,
  });
  const me = side(G.fleet, duty('gun'), Math.max(duty('valor'), duty('lead')), G.crew);
  const en = side(f.ships, 38 + level * 5, 40 + level * 5);
  battle.startBattle(f.id);
  battle.B!.auto = true;
  await battle.autoPlayer();
  for (let k = 0; k < 6000 && battle.B && battle.B.phase !== 'over'; k++) await new Promise((r) => realSetTimeout(r, 0));
  const r = battle.B!.result!;
  rows.push({ me, en, win: r.win ? 1 : 0, fled: r.fled ? 1 : 0 });
  battle.leaveBattle();
}
writeFileSync('/tmp/claude-0/s/322625697339/scratchpad/battles.json', JSON.stringify(rows));
console.log('rows', rows.length);
process.exit(0);
