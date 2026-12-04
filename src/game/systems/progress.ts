import { G, toast } from '../store';
import type { LogEntry } from '../types';
import { levelOf, totalFame } from '../rules';
import { TITLES } from '../data/world';

const GAINS: Record<'trade' | 'explore' | 'battle', [keyof typeof G.stats, number][]> = {
  trade: [['trade', 2], ['know', 1], ['lead', 1]],
  explore: [['sea', 2], ['know', 2]],
  battle: [['valor', 2], ['gun', 2], ['lead', 1]],
};
const TRACK = { trade: '교역', explore: '모험', battle: '전투' };

export function addXp(track: 'trade' | 'explore' | 'battle', n: number) {
  if (n <= 0) return;
  const before = levelOf(G.xp[track]);
  G.xp[track] += n;
  const after = levelOf(G.xp[track]);
  if (after > before) {
    for (let l = before; l < after; l++) {
      for (const [k, v] of GAINS[track]) G.stats[k] = Math.min(99, G.stats[k] + v);
    }
    toast(`${TRACK[track]} 숙련도 Lv.${after}`, 'good');
    log(`${TRACK[track]} 숙련도가 ${after}단계가 되었다.`);
  }
}

export function addFame(track: 'trade' | 'explore' | 'battle', n: number) {
  if (n <= 0) return;
  G.fame[track] += n;
}

/** Titles are conferred at the palace; returns the next attainable rank or -1. */
export function nextRank() {
  const f = totalFame();
  const nr = G.rank + 1;
  if (nr < TITLES.length && f >= TITLES[nr].fame) return nr;
  return -1;
}

export function log(t: string, k?: LogEntry['k']) {
  G.log.unshift({ d: Math.floor(G.day), t, k });
  if (G.log.length > 160) G.log.length = 160;
}
