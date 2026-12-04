import { G, setGame } from './store';
import type { GameState } from './types';
import { decodeFog, encodeFog } from './systems/fog';
import { HERO } from './data/people';
import { fmtDate } from './data/world';
import { PORT } from './data/ports';

const KEY = 'horizon.save.v1';

export function save() {
  if (!G) return;
  try {
    G.fog = encodeFog();
    localStorage.setItem(KEY, JSON.stringify(G));
  } catch { /* storage full or disabled */ }
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

export function saveInfo() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as GameState;
    const where = g.at.port ? PORT[g.at.port]?.name : '항해 중';
    return { hero: HERO[g.hero]?.name ?? g.name, date: fmtDate(g.day), where, gold: g.gold };
  } catch { return null; }
}

export function load(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const g = JSON.parse(raw) as GameState;
    decodeFog(g.fog);
    if (g.auto?.on) g.auto.hold = true; // a resumed game waits for the captain before sailing on
    setGame(g);
    return true;
  } catch { return false; }
}

export function wipe() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
