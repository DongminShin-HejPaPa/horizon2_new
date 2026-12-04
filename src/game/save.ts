import { G, setGame } from './store';
import type { GameState } from './types';
import { decodeFog, encodeFog } from './systems/fog';
import { HERO } from './data/people';
import { fmtDate } from './data/world';
import { PORT } from './data/ports';
import { migrateStory } from './systems/story';

const KEY = 'horizon.save.v1';

/** Called after every local save (the cloud module subscribes). */
let onSaved: (() => void) | null = null;
export function onSave(f: () => void) { onSaved = f; }

export function save() {
  if (!G) return;
  try {
    G.fog = encodeFog();
    localStorage.setItem(KEY, JSON.stringify(G));
  } catch { /* storage full or disabled */ }
  onSaved?.();
}

/** The stored save as text, or null. */
export function readRaw(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
/** Replace the stored save with text from elsewhere (the cloud). */
export function writeRaw(raw: string) {
  try { localStorage.setItem(KEY, raw); return true; } catch { return false; }
}

/** Summary of a save text for "which one?" choices. */
export function summarize(raw: string | null) {
  if (!raw) return null;
  try {
    const g = JSON.parse(raw) as GameState;
    const where = g.at.port ? PORT[g.at.port]?.name : '항해 중';
    return { hero: HERO[g.hero]?.name ?? g.name, date: fmtDate(g.day), where, gold: g.gold, day: g.day };
  } catch { return null; }
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

export function saveInfo() {
  return summarize(readRaw());
}

export function load(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const g = JSON.parse(raw) as GameState;
    decodeFog(g.fog);
    migrateStory(g);
    if (g.auto?.on) g.auto.hold = true; // a resumed game waits for the captain before sailing on
    setGame(g);
    return true;
  } catch { return false; }
}

export function wipe() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
