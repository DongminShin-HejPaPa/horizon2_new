// Other fleets on the world map: merchants, navies and pirates.
import { G, openModal, setUI, ui } from '../store';
import type { NationId, NpcFleet, NpcShip } from '../types';
import { SHIP, CANNONS } from '../data/ships';
import { PIRATE_NAMES } from '../data/people';
import { NATIONS, PIRACY } from '../data/world';
import { PORT } from '../data/ports';
import { GOODS } from '../data/goods';
import { isLand, distKm, bearing } from '../../map/geo';
import { levelOf, pick, regionAt, rint, rnd, clamp } from '../rules';
import { fleetSpeed } from './sailing';

const POOLS: Record<string, string[]> = {
  eu: ['barca', 'caravel', 'redonda', 'pinnace', 'cog', 'nau', 'carrack', 'galleon'],
  med: ['barca', 'galley', 'caravel', 'redonda', 'nau', 'galleass', 'carrack'],
  ind: ['dhow', 'dhow', 'baghla', 'baghla', 'nau'],
  east: ['junk', 'junk', 'fuchuan', 'fuchuan'],
  atl: ['barca', 'caravel', 'redonda', 'nau', 'galleon', 'carrack'],
};
function poolFor(region: number) {
  if (region <= 1) return POOLS.eu;
  if (region <= 3) return POOLS.med;
  if (region <= 7 && region >= 5) return POOLS.ind;
  if (region >= 8 && region <= 10) return POOLS.east;
  return POOLS.atl;
}
const REGION_NATIONS: Record<number, NationId[]> = {
  0: ['ENG', 'HAN', 'FRA', 'ESP'], 1: ['POR', 'ESP', 'FRA', 'ENG'], 2: ['ESP', 'FRA', 'OTT', 'VEN'], 3: ['VEN', 'OTT'],
  4: ['POR', 'ESP'], 5: ['POR'], 6: ['POR', 'OTT'], 7: ['POR'], 8: ['POR'], 11: ['ESP'], 12: ['POR', 'ESP'], 13: ['ESP'],
};

export function npcLevel(region: number) {
  const bl = levelOf(G.xp.battle);
  const far = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 2, 2, 3][region] ?? 1;
  return clamp(Math.round(bl * 0.6 + far + G.fleet.length * 0.4 + rnd(-0.6, 0.9)), 1, 9);
}

export function makeShips(level: number, region: number, n: number, kind: NpcFleet['kind']): NpcShip[] {
  const pool = poolFor(region);
  const out: NpcShip[] = [];
  for (let i = 0; i < n; i++) {
    const tier = clamp(Math.round(level * 0.7 + rnd(-1, 1) + (i === 0 ? 0.8 : 0) + (kind === 'navy' ? 1 : 0)), 0, pool.length - 1);
    const t = SHIP[pool[Math.min(pool.length - 1, Math.floor(tier * pool.length / 7))]];
    const guns = Math.round(t.guns * (kind === 'merchant' ? rnd(0.3, 0.55) : rnd(0.65, 1)));
    const cannon = CANNONS[clamp(Math.floor(level / 3 + rnd(0, 1.4)), 0, 3)].id;
    const crew = Math.round(t.crewMax * (kind === 'merchant' ? rnd(0.35, 0.55) : rnd(0.7, 1)));
    out.push({ type: t.id, hp: t.hp, maxHp: t.hp, crew, guns, cannon, name: t.name });
  }
  return out;
}

function seaPointNear(lon: number, lat: number, minD: number, maxD: number): [number, number] | null {
  for (let k = 0; k < 14; k++) {
    const a = Math.random() * Math.PI * 2, d = rnd(minD, maxD);
    const x = lon + (Math.cos(a) * d) / Math.max(0.3, Math.cos((lat * Math.PI) / 180)), y = clamp(lat + Math.sin(a) * d, -60, 75);
    if (!isLand(x, y)) return [x, y];
  }
  return null;
}

export function spawnFleet(kind: NpcFleet['kind'], lon: number, lat: number, opts: Partial<NpcFleet> = {}): NpcFleet | null {
  const pt = opts.lon !== undefined ? [opts.lon, opts.lat!] as [number, number] : seaPointNear(lon, lat, 4, 7.5);
  if (!pt) return null;
  const region = regionAt(pt[0], pt[1]);
  const level = opts.level ?? npcLevel(region);
  const n = kind === 'merchant' ? rint(1, 3) : kind === 'navy' ? rint(2, 4) : clamp(rint(1, 1 + Math.ceil(level / 2)), 1, 5);
  const nations = REGION_NATIONS[region] ?? [];
  const nation = kind === 'pirate' || kind === 'boss' ? null : (nations.length ? pick(nations) : null);
  const name = kind === 'pirate' ? pick(PIRATE_NAMES) : kind === 'merchant' ? `${nation ? NATIONS[nation].short : '현지'} 상선대` : `${nation ? NATIONS[nation].short : ''} 해군 소함대`;
  const cargo: Record<string, number> = {};
  if (kind !== 'navy') for (let i = 0; i < rint(1, 3); i++) { const g = pick(GOODS); cargo[g.id] = (cargo[g.id] ?? 0) + rint(10, 40) * (kind === 'merchant' ? 2 : 1); }
  const f: NpcFleet = {
    id: G.nextNpc++, kind, nation, name, captain: kind === 'pirate' ? name : '', lon: pt[0], lat: pt[1], heading: rnd(0, 360),
    dest: seaPointNear(pt[0], pt[1], 8, 16), ships: makeShips(level, region, n, kind), speed: rnd(130, 200), aware: 0, cargo, level, cooldown: 0,
    ...opts,
  };
  if (opts.lon !== undefined) { f.lon = pt[0]; f.lat = pt[1]; }
  G.npc.push(f);
  return f;
}

export function isHostile(f: NpcFleet) {
  if (f.kind === 'pirate' || f.kind === 'boss') return true;
  if (f.nation && G.relations[f.nation] <= -30) return f.kind === 'navy';
  return false;
}

export function fleetPower(ships: { guns: number; crew: number; hp: number }[]) {
  return ships.reduce((a, s) => a + s.guns * 3 + s.crew * 0.8 + s.hp * 0.5, 0);
}
export function playerPower() {
  return G.fleet.reduce((a, s) => a + s.guns * 3 + s.hp * 0.5, 0) + G.crew * 0.8;
}

export function npcDaily() {
  // despawn far fleets
  G.npc = G.npc.filter((f) => f.kind === 'boss' || f.questId || distKm(f.lon, f.lat, G.at.lon, G.at.lat) < 1600);
  const region = regionAt(G.at.lon, G.at.lat);
  const roaming = G.npc.filter((f) => !f.questId && f.kind !== 'boss').length;
  if (roaming < 6 && Math.random() < 0.42) {
    const r = Math.random();
    const pirateP = PIRACY[region] * 0.75;
    const kind = r < pirateP ? 'pirate' : r < pirateP + 0.42 ? 'merchant' : 'navy';
    spawnFleet(kind, G.at.lon, G.at.lat);
  }
  for (const f of G.npc) if (f.cooldown > 0) f.cooldown--;
}

export function npcTick(dt: number) {
  const pSpeed = fleetSpeed(G.at.heading);
  for (const f of G.npc) {
    const dPlayer = distKm(f.lon, f.lat, G.at.lon, G.at.lat);
    const hostile = isHostile(f);
    const strong = fleetPower(f.ships) > playerPower() * 0.55;
    if (hostile && dPlayer < 260 && f.cooldown <= 0 && (strong || f.kind === 'boss')) { f.aware = 1; f.dest = [G.at.lon, G.at.lat]; }
    else if (f.aware && dPlayer > 420) { f.aware = 0; f.dest = null; }
    if (!f.dest || distKm(f.lon, f.lat, f.dest[0], f.dest[1]) < 30) {
      if (f.questId || f.kind === 'boss') {
        const home = (f as NpcFleet & { home?: [number, number] }).home;
        f.dest = home ? seaPointNear(home[0], home[1], 0.5, 3) : seaPointNear(f.lon, f.lat, 2, 5);
      } else f.dest = seaPointNear(f.lon, f.lat, 8, 16);
      if (!f.dest) continue;
    }
    const h = bearing(f.lon, f.lat, f.dest[0], f.dest[1]);
    const sp = f.aware ? Math.max(f.speed, pSpeed * 0.96) : f.speed;
    const km = sp * dt;
    let moved = false;
    for (const off of [0, 30, -30, 60, -60, 100, -100]) {
      const hd = ((h + off) * Math.PI) / 180;
      const nlat = f.lat + (km * Math.cos(hd)) / 110.57;
      const nlon = f.lon + (km * Math.sin(hd)) / (111.32 * Math.max(0.1, Math.cos((f.lat * Math.PI) / 180)));
      if (!isLand(nlon, nlat)) { f.lon = ((nlon + 540) % 360) - 180; f.lat = nlat; f.heading = (h + off + 360) % 360; moved = true; break; }
    }
    if (!moved) f.dest = null;
    if (hostile && f.aware && f.cooldown <= 0 && distKm(f.lon, f.lat, G.at.lon, G.at.lat) < 45 && !ui.modal) {
      f.cooldown = 2;
      setUI({ paused: true });
      openModal('encounter', { id: f.id, approach: true });
    }
  }
}

export function npcById(id: number) { return G.npc.find((f) => f.id === id); }

export function tryEscape(f: NpcFleet) {
  const mine = fleetSpeed(G.at.heading);
  const ratio = mine / Math.max(60, f.speed);
  const p = clamp(0.25 + (ratio - 0.8) * 0.9 + (G.stats.sea - 50) / 200, 0.1, 0.9);
  const ok = Math.random() < p;
  f.cooldown = ok ? 4 : 0;
  if (ok) { f.aware = 0; f.dest = null; }
  return ok;
}

export function tribute(f: NpcFleet) {
  return Math.max(200, Math.round(G.gold * 0.18 + fleetPower(f.ships) * 2));
}

export function portNation(pid: string) { return PORT[pid].nation; }
