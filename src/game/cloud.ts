// Cloud saves keyed by captain name. The device keeps the save it always did; the cloud holds a copy
// that follows the captain to any device. No password: the name itself is the key, so it should be one
// nobody else would guess. All traffic runs in the background and never blocks play.
import { useEffect, useState } from 'preact/hooks';
import { CLOUD_URL } from '../config';
import { G, openModal, toast, ui } from './store';
import { onSave, readRaw, save, summarize, writeRaw } from './save';

export const cloudOn = !!CLOUD_URL;
const PKEY = 'horizon.captain.v1';

export interface Profile {
  name: string;
  rev: number; // server revision this device last matched
  dirty: boolean; // local save changed since then
  sent: number; // hash of the last save text handed to the server
  /** Hashes of saves this device itself sent or took in: a cloud copy matching one is ours, not another device's. */
  mine?: number[];
  syncedAt: number;
}
export type CloudStatus = 'idle' | 'saving' | 'ok' | 'error' | 'conflict';

let profile: Profile | null = (() => {
  try { const p = JSON.parse(localStorage.getItem(PKEY) || 'null'); return p && typeof p.name === 'string' ? p : null; } catch { return null; }
})();
let status: CloudStatus = 'idle';
const subs = new Set<() => void>();
function changed() { subs.forEach((f) => f()); }
function remember(h: number) {
  if (!profile || !h) return;
  const m = (profile.mine ??= []);
  if (!m.includes(h)) { m.push(h); if (m.length > 40) m.splice(0, m.length - 40); }
}
const isMine = (h: number) => !!profile && (h === profile.sent || !!profile.mine?.includes(h));

function persist() {
  try { if (profile) localStorage.setItem(PKEY, JSON.stringify(profile)); else localStorage.removeItem(PKEY); } catch { /* private mode */ }
  changed();
}
function setStatus(s: CloudStatus) { status = s; changed(); }

export function captain() { return profile; }
export function cloudStatus() { return status; }
/** Re-render on any cloud change. */
export function useCloud() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((v) => v + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return { profile, status };
}

// ---------------------------------------------------------------- names
const ALLOWED = /^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ ·._-]+$/;
export function cleanName(s: string) { return s.normalize('NFC').replace(/\s+/g, ' ').trim(); }
export function nameProblem(s: string): string | null {
  const n = cleanName(s);
  if (n.length < 2) return '두 글자 이상으로 정하세요.';
  if (n.length > 16) return '열여섯 글자까지 쓸 수 있습니다.';
  if (!ALLOWED.test(n)) return '한글, 영문, 숫자와 - _ · . 만 쓸 수 있습니다.';
  return null;
}
const ADJ = ['푸른', '검은', '붉은', '은빛', '고요한', '거친', '늙은', '외눈', '젖은', '느린', '먼', '흰'];
const NOUN = ['돛', '닻', '파도', '갈매기', '나침반', '물살', '등대', '고래', '해류', '돌고래', '항구', '키잡이'];
/** A name that is easy to read aloud and hard to guess: 은빛갈매기-4821 */
export function suggestName() {
  const r = (n: number) => Math.floor(Math.random() * n);
  return `${ADJ[r(ADJ.length)]}${NOUN[r(NOUN.length)]}-${1000 + r(9000)}`;
}

// ---------------------------------------------------------------- wire
interface Reply { ok?: boolean; error?: string; rev?: number; data?: string; updated?: string; exists?: boolean }

async function call(body: Record<string, unknown>): Promise<Reply> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    // text/plain keeps this a "simple" request: no CORS preflight, which Apps Script cannot answer
    const res = await fetch(CLOUD_URL, { method: 'POST', body: JSON.stringify({ v: 1, ...body }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`http ${res.status}`);
    return (await res.json()) as Reply;
  } finally { clearTimeout(t); }
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

async function pack(raw: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') return 'j1:' + raw;
  try {
    const buf = await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return 'g1:' + btoa(bin);
  } catch { return 'j1:' + raw; }
}
async function unpack(data: string): Promise<string> {
  if (data.startsWith('j1:')) return data.slice(3);
  if (data.startsWith('g1:')) {
    const bin = atob(data.slice(3));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  throw new Error('unknown format');
}

// ---------------------------------------------------------------- captain
export type Outcome = 'ok' | 'taken' | 'notfound' | 'empty' | 'unreadable' | 'error';

/** Claim a new captain name; the current local save (if any) goes up right away. */
export async function register(name: string): Promise<Outcome> {
  const n = cleanName(name);
  try {
    const r = await call({ op: 'register', name: n });
    if (r.error === 'taken') return 'taken';
    if (!r.ok) return 'error';
    profile = { name: n, rev: r.rev ?? 0, dirty: !!readRaw(), sent: 0, syncedAt: Date.now() };
    persist();
    if (profile.dirty) void push();
    return 'ok';
  } catch { return 'error'; }
}

/** Take up an existing captain name, replacing this device's save with the cloud one. */
export async function claim(name: string): Promise<Outcome> {
  const n = cleanName(name);
  try {
    const r = await call({ op: 'load', name: n });
    if (r.error === 'notfound') return 'notfound';
    if (!r.ok) return 'error';
    if (!r.data) {
      profile = { name: n, rev: r.rev ?? 0, dirty: !!readRaw(), sent: 0, syncedAt: Date.now() };
      persist();
      if (profile.dirty) void push();
      return 'empty';
    }
    let raw: string;
    try { raw = await unpack(r.data); } catch { return 'unreadable'; }
    if (!summarize(raw)) return 'unreadable'; // never overwrite this device's save with something it cannot read
    writeRaw(raw);
    profile = { name: n, rev: r.rev ?? 0, dirty: false, sent: hash(raw), mine: [hash(raw)], syncedAt: Date.now() };
    persist();
    return 'ok';
  } catch { return 'error'; }
}

/** Stop using the name on this device (the cloud copy stays). */
export function forget() { profile = null; persist(); }

// ---------------------------------------------------------------- sync
let timer = 0, firstDirty = 0, inflight: Promise<boolean> | null = null, again = false, retryMs = 0;
const DEBOUNCE = 10_000, MAX_WAIT = 90_000;

function markDirty() {
  if (!profile) return;
  // a save identical to what the cloud already holds is not a change (leaving the app re-saves too)
  if (hash(readRaw() ?? '') === profile.sent) {
    if (profile.dirty) { profile.dirty = false; persist(); }
    return;
  }
  if (!profile.dirty) { profile.dirty = true; persist(); }
  const now = Date.now();
  if (!firstDirty) firstDirty = now;
  clearTimeout(timer);
  timer = window.setTimeout(() => void push(), Math.max(0, Math.min(DEBOUNCE, firstDirty + MAX_WAIT - now)));
}

/** Send the local save. manual: the captain pressed the button (always sends, reports the result). */
export async function push(manual = false, force = false): Promise<boolean> {
  if (!cloudOn || !profile) return false;
  if (inflight) { again = true; return inflight; }
  clearTimeout(timer); firstDirty = 0;
  const raw = readRaw();
  if (!raw) return true;
  if (!manual && !force && !profile.dirty) return true;
  const h = hash(raw);
  setStatus('saving');
  inflight = (async () => {
    try {
      const r = await call({ op: 'save', name: profile!.name, data: await pack(raw), base: profile!.rev, force });
      if (r.ok) {
        profile!.rev = r.rev ?? profile!.rev + 1;
        profile!.sent = h; remember(h);
        profile!.dirty = hash(readRaw() ?? '') !== h;
        profile!.syncedAt = Date.now();
        persist();
        retryMs = 0;
        setStatus('ok');
        if (manual) toast('클라우드에 저장했다.', 'good');
        return true;
      }
      if (r.error === 'conflict' && r.data) {
        const cloudRaw = await unpack(r.data);
        if (hash(cloudRaw) === h) {
          // the server already holds exactly this save (an exit beacon got there first)
          profile!.rev = r.rev ?? profile!.rev; profile!.sent = h; profile!.dirty = false; profile!.syncedAt = Date.now();
          persist(); setStatus('ok');
          if (manual) toast('클라우드에 저장했다.', 'good');
          return true;
        }
        if (isMine(hash(cloudRaw))) {
          // the server holds one of this device's own earlier saves (an exit save whose answer we never
          // saw): this device is simply ahead, so catch up and send again; no question to ask
          profile!.rev = r.rev ?? profile!.rev; persist();
          again = true;
          return true;
        }
        setStatus('conflict');
        openModal('cloud-conflict', { cloudRaw, rev: r.rev ?? 0 }, true);
        return false;
      }
      throw new Error(r.error || 'failed');
    } catch {
      setStatus('error');
      if (manual) toast('클라우드에 닿지 못했다. 잠시 뒤 다시 시도한다.', 'bad');
      retryMs = Math.min(300_000, retryMs ? retryMs * 2 : 30_000);
      clearTimeout(timer);
      timer = window.setTimeout(() => void push(), retryMs);
      return false;
    } finally {
      inflight = null;
      if (again) { again = false; setTimeout(() => void push(), 50); }
    }
  })();
  return inflight;
}

/** Leaving the app: save locally, then hand the save to the browser to deliver even as the page closes. */
let beaconed = 0;
function flushOnHide() {
  if (G && ui.screen !== 'title' && ui.screen !== 'newgame') save();
  if (!cloudOn || !profile || !profile.dirty) return;
  const raw = readRaw();
  if (!raw) return;
  const h = hash(raw);
  if (h === beaconed) return; // visibilitychange and pagehide both fire
  if (raw.length > 45000 || !navigator.sendBeacon) { void push(); return; }
  const body = JSON.stringify({ v: 1, op: 'save', name: profile.name, data: 'j1:' + raw, base: profile.rev });
  if (navigator.sendBeacon(CLOUD_URL, new Blob([body], { type: 'text/plain;charset=utf-8' }))) {
    beaconed = h;
    profile.sent = h; remember(h);
    persist();
  }
}

/** On launch: bring in progress made on another device, or send what this one has. */
export async function startupSync(): Promise<void> {
  if (!cloudOn || !profile) return;
  try {
    const r = await call({ op: 'load', name: profile.name });
    if (r.error === 'notfound') { // the cloud lost the name: claim it again and resend
      const re = await call({ op: 'register', name: profile.name });
      if (re.ok) { profile.rev = re.rev ?? 0; profile.dirty = true; persist(); void push(); }
      return;
    }
    if (!r.ok) throw new Error(r.error);
    const rev = r.rev ?? 0;
    if (!r.data || rev === profile.rev) { setStatus('ok'); if (profile.dirty) void push(); return; }
    const cloudRaw = await unpack(r.data);
    const local = readRaw();
    if (isMine(hash(cloudRaw)) || (local && hash(cloudRaw) === hash(local))) {
      profile.rev = rev;
      profile.dirty = !!local && hash(local) !== hash(cloudRaw);
      persist(); setStatus('ok');
      if (profile.dirty) void push();
      return;
    }
    if (!local || !profile.dirty) {
      writeRaw(cloudRaw);
      profile.rev = rev; profile.sent = hash(cloudRaw); remember(profile.sent); profile.dirty = false; profile.syncedAt = Date.now();
      persist(); setStatus('ok');
      if (local) toast('다른 기기에서 이어 간 항해를 불러왔다.', 'good');
      return;
    }
    setStatus('conflict');
    openModal('cloud-conflict', { cloudRaw, rev }, true);
  } catch { setStatus('error'); }
}

/** The captain chose which of two diverged saves to keep. */
export async function resolveConflict(keep: 'local' | 'cloud', cloudRaw: string, rev: number) {
  if (!profile) return;
  if (keep === 'cloud') {
    writeRaw(cloudRaw);
    profile.rev = rev; profile.sent = hash(cloudRaw); remember(profile.sent); profile.dirty = false; profile.syncedAt = Date.now();
    persist(); setStatus('ok');
  } else {
    profile.dirty = true; persist();
    await push(true, true);
  }
}

// Another tab of the game in this browser changed the captain record: adopt it, so a stale tab never writes old state back.
window.addEventListener('storage', (e) => {
  if (e.key !== PKEY) return;
  try { const p = JSON.parse(e.newValue || 'null'); profile = p && typeof p.name === 'string' ? p : null; } catch { profile = null; }
  changed();
});

// Saving on the way out also protects local-only play: trades made in port are kept even if the app is swiped away.
if (cloudOn) onSave(markDirty);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushOnHide(); });
window.addEventListener('pagehide', flushOnHide);
