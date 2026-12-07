// Strength of the story fleets against a few player fleets (with each hero's own skills).
import { loadWorld } from '../../src/map/geo';
import { G } from '../../src/game/store';
import { newGame, makeShip } from '../../src/game/game';
import { storyFleetFor } from '../../src/game/systems/story';
import { fleetPower, playerPower } from '../../src/game/systems/npc';
import { SHIP } from '../../src/game/data/ships';
import { crewMax } from '../../src/game/rules';
import type { HeroId } from '../../src/game/types';
async function main() {
  await loadWorld();
  const fleets: Record<string, string[]> = {
    start: [], '2 redonda': ['redonda', 'redonda'], '3 redonda': ['redonda', 'redonda', 'redonda'], 'nau+2 redonda': ['nau', 'redonda', 'redonda'],
    '3 nau': ['nau', 'nau', 'nau'], 'nau+nau+2 redonda': ['nau', 'nau', 'redonda', 'redonda'], 'galleon+2 nau': ['galleon', 'nau', 'nau'], 'galleon+carrack+2nau': ['galleon', 'carrack', 'nau', 'nau'],
  };
  for (const [hero, tags] of [['rafael', ['adriatic', 'lope', 'bartel']], ['elena', ['carbone']]] as [HeroId, string[]][]) {
    newGame(hero);
    const start = G.fleet.map((s) => s.type);
    for (const tag of tags) {
      const f = storyFleetFor(tag)!;
      const row: string[] = [];
      for (const [name, types0] of Object.entries(fleets)) for (const gun of ['saker', 'culverin']) {
        const types = types0.length ? types0 : start;
        G.fleet = types.map((t) => makeShip(t, 'x', Math.floor(SHIP[t].guns * 0.85), gun));
        G.crew = Math.round(crewMax() * 0.9);
        row.push(`${name}/${gun[0]}:${(fleetPower(f) / playerPower()).toFixed(2)}`);
      }
      console.log(hero, tag, 'power', Math.round(fleetPower(f)), f.ships.map((s) => s.type).join('+'), '\n  ', row.join('  '));
      G.npc = [];
    }
  }
}
main();
