// Music control: picks the theme for the scene and starts the engine on the first tap, as browsers only
// allow sound after a gesture. The engine is part of the main bundle (about 7 KB compressed) so the music
// starts inside the tap itself; fetching it on demand left the first tap after an update silent on iPhone.
import { useEffect, useState } from 'preact/hooks';
import { PORT } from '../game/data/ports';
import * as Engine from './engine';

const KEY = 'horizon.music';
type Engine = typeof Engine;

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

function begin(m: Engine, c: AudioContext) {
  if (eng) return;
  eng = m;
  m.init(c);
  m.setEnabled(on);
  m.play(scene);
  subs.forEach((f) => f());
}

/** Must run inside a user gesture (a tap's release, a click or a key): creates or wakes the audio
 *  there, plays one silent sample (Safari unlocks output only for a sound started in the gesture),
 *  then starts the engine. Safe to call on every gesture until the music really plays. */
export function start() {
  if (!on) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    try { ctx = new AC({ latencyHint: 'playback' }); } catch { try { ctx = new AC(); } catch { return; } }
  }
  const c0 = ctx;
  try {
    const b = c0.createBuffer(1, 1, c0.sampleRate);
    const s = c0.createBufferSource();
    s.buffer = b; s.connect(c0.destination); s.start(0);
  } catch { /* not yet allowed */ }
  const done = () => { if (!unlocked && c0.state === 'running') { unlocked = true; subs.forEach((f) => f()); } };
  if (c0.state !== 'running') void c0.resume().then(done, () => {}); else done();
  begin(Engine, c0);
}

// Gestures that count for sound: the release of a touch, a click, a key. (A touch's start does not,
// and an audio context made there stays silent on iPhone.)
const unlock = () => { if (!unlocked || !eng || ctx?.state !== 'running') start(); };
for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(ev, unlock, { capture: true });
document.addEventListener('visibilitychange', () => {
  const hidden = document.visibilityState === 'hidden';
  eng?.pause(hidden);
  // Safari can leave the audio "interrupted" after a call or another app: wake it on return
  if (!hidden && on && ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
});
