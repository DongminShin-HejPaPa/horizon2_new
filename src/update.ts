// New versions for the home-screen app. iPhone keeps an installed web app alive in memory and serves it from the
// offline cache, so a new version used to need the app closed by hand. Here the app asks the server which edition
// is current (a tiny version.json, never cached); when it differs, the next tap on the title (or the banner during
// play) fetches the new files while the crew keeps busy on screen, then reloads into the new version.
import { useEffect, useState } from 'preact/hooks';

const ON = import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && 'serviceWorker' in navigator;
const MINE = __EDITION__.commit;
const TRIED = 'horizon.update.tried';

export interface Edition { commit: string; time: string }
let pending: Edition | null = null;
let busy = false;
let prog: [number, number] = [0, 0]; // files fetched, files in all
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());

let lastCheck = 0;
export async function checkUpdate() {
  if (!ON || busy || Date.now() - lastCheck < 30_000) return;
  lastCheck = Date.now();
  try {
    const r = await fetch(`./version.json?ts=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.json()) as Edition;
    // a reload that did not take (a cache on the way still had the old page) is not retried on every tap
    let tried = '';
    try { tried = sessionStorage.getItem(TRIED) ?? ''; } catch { /* private mode */ }
    if (v.commit && v.commit !== MINE && v.commit !== tried) { pending = v; ping(); }
  } catch { /* offline: play on */ }
}

export function useUpdate() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return { pending, busy, prog };
}

/** Bring in the new version: the new service worker, the new page and its files, then reload into it. */
export async function applyUpdate() {
  const step = (d: number, t: number) => { prog = [d, t]; ping(); };
  if (!pending || busy) return;
  busy = true; ping();
  const target = pending.commit;
  try { sessionStorage.setItem(TRIED, target); } catch { /* ignore */ }
  const started = Date.now();
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    await Promise.race([reg?.update(), wait(6000)]);
    // the new page, past every cache, and the files it names
    const html = await (await fetch(`./?v=${target}`, { cache: 'reload' })).text();
    const files = [...new Set([...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => `./${m[1]}`))];
    let done = 0;
    step(0, files.length);
    await Promise.all(files.map((f) => fetch(f).then(() => step(++done, files.length), () => step(++done, files.length))));
    // old code and styles are dropped from the offline store (pictures stay: their names do not change)
    const keep = new Set(files.map((f) => new URL(f, location.href).pathname));
    for (const name of await caches.keys()) {
      const c = await caches.open(name);
      for (const req of await c.keys()) {
        const u = new URL(req.url);
        if (/\/assets\/.*\.(js|css)$/.test(u.pathname) && !keep.has(u.pathname)) await c.delete(req);
      }
    }
  } catch { /* whatever failed, the reload below still brings the new page */ }
  // let the crew's message be read
  const left = 2200 - (Date.now() - started);
  if (left > 0) await wait(left);
  location.replace(`./?v=${target}`);
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

if (ON) {
  // a fresh page after an update: drop the ?v= from the address
  if (location.search.includes('v=')) history.replaceState(null, '', location.pathname);
  void checkUpdate();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkUpdate(); });
}
