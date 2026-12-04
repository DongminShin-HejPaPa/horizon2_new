export type NationId = 'POR' | 'ESP' | 'ENG' | 'FRA' | 'VEN' | 'OTT' | 'HAN';
export type HeroId = 'elena' | 'thomas' | 'rafael';
export type Rig = 'square' | 'lateen' | 'mixed' | 'oar';
export type GoodCat = 'food' | 'drink' | 'spice' | 'textile' | 'craft' | 'luxury' | 'metal' | 'raw';

export interface Stats { lead: number; sea: number; trade: number; know: number; valor: number; gun: number }
export type StatKey = keyof Stats;

export interface Good { id: string; name: string; cat: GoodCat; base: number; homes: number[]; note?: string }

export interface PortDef {
  id: string; name: string; latin: string; lat: number; lon: number;
  nation: NationId | null; culture: string; region: number; size: 1 | 2 | 3;
  kind: 'port' | 'anchorage';
  sells: string[];
  capital?: boolean; known?: boolean; desc: string;
}

export interface ShipType {
  id: string; name: string; latin: string; hp: number; crewMin: number; crewMax: number; cap: number; guns: number;
  speed: number; agility: number; rig: Rig; price: number; regions: number[]; minSize: 1 | 2 | 3; desc: string; only?: string[];
}

export interface CannonType { id: string; name: string; dmg: number; range: number; price: number; weight: number }

export interface Ship {
  uid: number; type: string; name: string; hp: number; maxHp: number; guns: number; cannon: string;
}

export interface OfficerDef { id: string; name: string; latin: string; nation: NationId | null; port: string; stats: Stats; wage: number; fame: number; bio: string }
export type Role = 'mate' | 'navigator' | 'purser' | 'gunner';

export interface Discovery { id: string; name: string; cat: string; lat: number; lon: number; reward: number; fame: number; desc: string; inland?: string; hint: string }

export interface ItemDef { id: string; name: string; price: number; desc: string; regions: number[]; kind: 'tool' | 'chart' | 'arms' | 'charm' }

export interface CargoLot { qty: number; cost: number }

export interface Quest {
  id: number; kind: 'deliver' | 'procure' | 'bounty' | 'survey';
  from: string; to?: string; good?: string; qty?: number; reward: number; due: number; title: string; text: string;
  target?: { lon: number; lat: number; fleet?: number }; discovery?: string; fame: number;
}

export interface NpcShip { type: string; hp: number; maxHp: number; crew: number; guns: number; cannon: string; name: string }
export interface NpcFleet {
  id: number; kind: 'merchant' | 'navy' | 'pirate' | 'boss';
  nation: NationId | null; name: string; captain: string; lon: number; lat: number; heading: number;
  dest: [number, number] | null; ships: NpcShip[]; speed: number; aware: number; cargo?: Record<string, number>;
  questId?: number; level: number; flee?: boolean; cooldown: number;
  /** A fleet the story needs; beating it sets flags.beat_<story>. */
  story?: string;
  /** Waters it keeps to (quest and story fleets). */
  home?: [number, number];
}

export interface LogEntry { d: number; t: string; k?: 'trade' | 'sea' | 'battle' | 'find' | 'story' }

/** One port of call on a standing trade route. buy: 'auto' (most profitable for the next leg), 'none', or a good id. */
export interface AutoStop { port: string; buy: string; sell: 'profit' | 'all' | 'none' }
export interface AutoRoute {
  stops: AutoStop[];
  i: number; // index of the stop being sailed to
  on: boolean;
  hold: boolean; // paused by the captain; do not resume by itself
  loops: number;
  legs: number;
  profit: number;
}

export interface GameState {
  v: number;
  hero: HeroId;
  name: string;
  nation: NationId;
  day: number; // days since 1522-01-01 (float while sailing)
  gold: number;
  deposit: number;
  loan: number;
  loanDue: number;
  stats: Stats;
  xp: { trade: number; explore: number; battle: number };
  fame: { trade: number; explore: number; battle: number };
  rank: number;
  fleet: Ship[];
  nextUid: number;
  crew: number;
  morale: number;
  cargo: Record<string, CargoLot>;
  water: number;
  food: number;
  officers: { id: string; role: Role | null; hiredDay: number }[];
  items: string[];
  at: { port: string | null; lon: number; lat: number; heading: number };
  route: { pts: [number, number][]; i: number; dest: string | null } | null;
  daysAtSea: number;
  sinceFresh: number;
  lastPort: string;
  knownPorts: string[];
  fog: string; // base64 of Uint8Array
  found: Record<string, { d: number; reported: boolean }>;
  hints: string[];
  market: Record<string, { p: Record<string, number>; d: number }>;
  ports: Record<string, { eco: number; inf: Partial<Record<NationId, number>> }>;
  relations: Record<NationId, number>;
  quests: Quest[];
  board: Record<string, { d: number; list: Quest[] }>;
  nextQuest: number;
  flags: Record<string, number | string | boolean>;
  chapter: number;
  log: LogEntry[];
  npc: NpcFleet[];
  nextNpc: number;
  tally: { profit: number; sunk: number; captured: number; pirates: number; won: number; voyages: number; maxDays: number; visited: string[] };
  calm: number;
  ended?: boolean;
  auto?: AutoRoute;
}
