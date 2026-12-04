// Music control. Tiny and always loaded: picks the theme for the scene and starts the engine
// (a separate chunk) on the first tap, as browsers only allow sound after a gesture.
import { useEffect, useState } from 'preact/hooks';
import { PORT } from '../game/data/ports';

const KEY = 'horizon.music';
type Engine = typeof import('./engine');

let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
let eng: Engine | null = null;
let ctx: AudioContext | null = null;
let scene = 'title';
let unlocked = false;
const subs = new Set<() => void>();
const supported = typeof window !== 'undefined' && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);

/** True while the first screen should wait for a tap so its music can begin with the title. */
export function needsTap() { return on && supported && !unlocked; }

export function musicOn() { return on; }
/** For tests. */
export function musicStatus() { return eng ? eng.status() : { theme: '', state: ctx?.state ?? 'none', enabled: on, time: 0 }; }
export function setMusic(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode */ }
  if (v) start(); else eng?.setEnabled(false);
  if (v) eng?.setEnabled(true);
  subs.forEach((f) => f());
}
export function useMusic() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return on;
}

/** The theme for where the captain is now. */
export function setScene(id: string) {
  scene = id;
  eng?.play(id);
}

/** Port music follows the flag over the harbour; free ports follow their part of the world. */
export function themeForPort(pid: string) {
  const p = PORT[pid];
  if (!p || p.kind === 'anchorage') return 'sea';
  if (p.nation) return p.nation;
  const r = p.region;
  if (r === 0) return 'HAN';
  if (r === 2 || r === 3) return p.culture === '북아프리카' ? 'OTT' : 'VEN';
  if (r === 4 || r === 5) return 'africa';
  if (r === 6) return 'OTT';
  if (r === 7) return 'india';
  if (r >= 8 && r <= 10) return 'asia';
  return 'americas';
}

/** Must run inside a user gesture: creates or wakes the audio context there, then loads the engine. */
function start() {
  if (!on) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    try { ctx = new AC({ latencyHint: 'playback' }); } catch { return; }
  }
  const c0 = ctx;
  const done = () => { if (!unlocked && c0.state === 'running') { unlocked = true; subs.forEach((f) => f()); } };
  if (c0.state === 'suspended') void c0.resume().then(done, () => {}); else done();
  if (!eng) {
    const c = ctx;
    void import('./engine').then((m) => {
      eng = m;
      m.init(c);
      m.setEnabled(on);
      m.play(scene);
    });
  }
}

// iOS grants audio on some of these and not others depending on the version: listen to all of them
const unlock = () => start();
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, unlock, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => eng?.pause(document.visibilityState === 'hidden'));
