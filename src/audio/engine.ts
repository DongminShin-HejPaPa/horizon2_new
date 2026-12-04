// Music engine: original compositions played live by small synthesized instruments.
// Plucked strings use Karplus–Strong, winds and bowed strings use oscillators, everything goes
// through one hall reverb. Nothing is downloaded; this module itself loads only after the first tap.
import { THEMES, type Inst, type Theme } from './themes';

type Ctx = BaseAudioContext;

// ------------------------------------------------------------------ instruments
interface Pluck { bright: number; decay: number; len: number; lp: number; gain: number }
const PLUCK: Partial<Record<Inst, Pluck>> = {
  harp: { bright: 0.55, decay: 0.998, len: 3.2, lp: 5200, gain: 0.85 },
  lute: { bright: 0.32, decay: 0.996, len: 2.2, lp: 2600, gain: 0.95 },
  guitar: { bright: 0.42, decay: 0.997, len: 2.6, lp: 3400, gain: 0.9 },
  oud: { bright: 0.38, decay: 0.9955, len: 2.0, lp: 2400, gain: 1.0 },
  sitar: { bright: 0.85, decay: 0.998, len: 3.2, lp: 6500, gain: 0.7 },
  tanpura: { bright: 0.7, decay: 0.9992, len: 4.5, lp: 4000, gain: 0.45 },
  koto: { bright: 0.62, decay: 0.997, len: 2.8, lp: 4600, gain: 0.85 },
  kora: { bright: 0.5, decay: 0.9975, len: 2.4, lp: 4000, gain: 0.8 },
  charango: { bright: 0.75, decay: 0.994, len: 1.3, lp: 6000, gain: 0.75 },
};
interface Wind { wave: OscillatorType; h2: number; h3: number; breath: number; vib: number; attack: number; release: number; gain: number; nasal?: number; scoop?: number }
const WIND: Partial<Record<Inst, Wind>> = {
  recorder: { wave: 'sine', h2: 0.08, h3: 0.05, breath: 0.05, vib: 0.004, attack: 0.06, release: 0.12, gain: 0.32 },
  flute: { wave: 'sine', h2: 0.04, h3: 0.1, breath: 0.09, vib: 0.005, attack: 0.09, release: 0.18, gain: 0.32 },
  ney: { wave: 'sine', h2: 0.06, h3: 0.03, breath: 0.2, vib: 0.006, attack: 0.12, release: 0.22, gain: 0.3 },
  bansuri: { wave: 'sine', h2: 0.1, h3: 0.03, breath: 0.14, vib: 0.006, attack: 0.1, release: 0.2, gain: 0.3, scoop: 1 },
  shakuhachi: { wave: 'sine', h2: 0.05, h3: 0.02, breath: 0.26, vib: 0.004, attack: 0.16, release: 0.25, gain: 0.3, scoop: 0.6 },
  panpipe: { wave: 'sine', h2: 0.03, h3: 0.02, breath: 0.3, vib: 0.002, attack: 0.04, release: 0.15, gain: 0.3 },
  shawm: { wave: 'sawtooth', h2: 0, h3: 0, breath: 0.02, vib: 0.003, attack: 0.04, release: 0.1, gain: 0.16, nasal: 1150 },
};

let noise: AudioBuffer | null = null;
const ksCache = new Map<string, { buf: AudioBuffer; f0: number }>();
const waveCache = new Map<string, PeriodicWave>();
const panCache = new WeakMap<AudioNode, Map<number, AudioNode>>();

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function noiseBuf(c: Ctx) {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const len = c.sampleRate * 2;
  noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** Shared stereo position buses: one panner per position, not one per note. */
function panned(c: Ctx, out: AudioNode, pan: number) {
  if (!pan || !c.createStereoPanner) return out;
  let m = panCache.get(out);
  if (!m) { m = new Map(); panCache.set(out, m); }
  const key = Math.round(pan * 20) / 20;
  let p = m.get(key);
  if (!p) { const sp = c.createStereoPanner(); sp.pan.value = key; sp.connect(out); p = sp; m.set(key, p); }
  return p;
}

/** A waveform with its overtones baked in, so a voice needs one oscillator and no filter. */
function wave(c: Ctx, key: string, amps: number[]) {
  const k = `${key}:${c.sampleRate}`;
  let w = waveCache.get(k);
  if (!w) {
    const real = new Float32Array(amps.length + 1), imag = new Float32Array(amps.length + 1);
    amps.forEach((a, i) => { imag[i + 1] = a; });
    w = c.createPeriodicWave(real, imag);
    waveCache.set(k, w);
  }
  return w;
}
const SHAWM = [1, 0.75, 0.9, 0.65, 0.5, 0.34, 0.22, 0.14, 0.08, 0.05];
const BOWED = [1, 0.48, 0.3, 0.2, 0.13, 0.09, 0.06, 0.04, 0.025, 0.015];

/** Karplus–Strong string, computed once per instrument and pitch, its body filter baked in. */
function ks(c: Ctx, inst: Inst, midi: number) {
  const key = `${inst}:${midi}:${c.sampleRate}`;
  const hit = ksCache.get(key);
  if (hit) return hit;
  const p = PLUCK[inst]!;
  const sr = c.sampleRate, f = mtof(midi);
  const N = Math.max(2, Math.floor(sr / f));
  const len = Math.floor(sr * p.len);
  const ring = new Float32Array(N);
  let y = 0, mean = 0;
  for (let i = 0; i < N; i++) { y += (Math.random() * 2 - 1 - y) * p.bright; ring[i] = y; mean += y; }
  mean /= N;
  for (let i = 0; i < N; i++) ring[i] -= mean;
  const buf = c.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const a = Math.exp((-2 * Math.PI * p.lp) / sr); // one-pole low-pass: the instrument's body
  let idx = 0, peak = 1e-6, lp = 0;
  for (let i = 0; i < len; i++) {
    const nxt = idx + 1 === N ? 0 : idx + 1;
    const cur = ring[idx];
    lp = cur + (lp - cur) * a;
    out[i] = lp;
    ring[idx] = p.decay * 0.5 * (cur + ring[nxt]);
    idx = nxt;
    const ab = lp < 0 ? -lp : lp;
    if (ab > peak) peak = ab;
  }
  const fadeFrom = Math.floor(len * 0.75);
  for (let i = 0; i < len; i++) out[i] = (out[i] / peak) * (i > fadeFrom ? 1 - (i - fadeFrom) / (len - fadeFrom) : 1);
  const r = { buf, f0: sr / (N + 0.5) }; // the averaging filter adds half a sample of delay
  ksCache.set(key, r);
  return r;
}

function pluck(c: Ctx, out: AudioNode, inst: Inst, midi: number, t: number, vel: number, pan: number) {
  const p = PLUCK[inst]!;
  const { buf, f0 } = ks(c, inst, midi);
  const s = c.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = mtof(midi) / f0;
  const g = c.createGain();
  g.gain.value = vel * p.gain * 0.5;
  s.connect(g); g.connect(panned(c, out, pan));
  s.start(t);
  s.stop(t + p.len + 0.05);
}

function wind(c: Ctx, out: AudioNode, inst: Inst, midi: number, t: number, dur: number, vel: number, pan: number) {
  const w = WIND[inst]!;
  const f = mtof(midi);
  const end = t + dur + w.release;
  const env = c.createGain();
  const level = vel * w.gain * (w.nasal ? 0.75 : 1);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + w.attack);
  env.gain.setValueAtTime(level * 0.92, Math.max(t + w.attack, t + dur - 0.02));
  env.gain.linearRampToValueAtTime(0, end);
  env.connect(panned(c, out, pan));
  const o = c.createOscillator();
  o.setPeriodicWave(w.nasal ? wave(c, 'shawm', SHAWM) : wave(c, inst, [1, w.h2, w.h3]));
  o.frequency.setValueAtTime(w.scoop ? f * Math.pow(2, -w.scoop / 12) : f, t);
  if (w.scoop) o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
  o.connect(env);
  o.start(t); o.stop(end + 0.02);
  // vibrato that blooms after the attack, only on notes long enough to hear it
  if (dur > 0.35) {
    const lfo = c.createOscillator(); lfo.frequency.value = 5 + Math.random() * 0.6;
    const depth = c.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * w.vib, t + Math.min(0.45, dur * 0.6));
    lfo.connect(depth); depth.connect(o.frequency);
    lfo.start(t); lfo.stop(end + 0.02);
  }
  if (w.breath >= 0.05) {
    const n = c.createBufferSource(); n.buffer = noiseBuf(c); n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(6000, f * 2); bp.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(w.breath * 1.8, t + 0.03); // the chiff of the attack
    g.gain.linearRampToValueAtTime(w.breath * 0.6, t + 0.12);
    g.gain.setValueAtTime(w.breath * 0.6, Math.max(t + 0.12, t + dur - 0.02));
    g.gain.linearRampToValueAtTime(0, end);
    n.connect(bp); bp.connect(g); g.connect(env);
    n.start(t, Math.random() * 1.5); n.stop(end + 0.02);
  }
}

function bowed(c: Ctx, out: AudioNode, midi: number, t: number, dur: number, vel: number, pan: number, pad: boolean) {
  const f = mtof(midi);
  const short = !pad && dur < 0.6;
  const attack = pad ? 0.7 : short ? 0.04 : 0.16, release = pad ? 0.9 : short ? 0.12 : 0.3;
  const end = t + dur + release;
  const env = c.createGain();
  const level = vel * (pad ? 0.08 : 0.13);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + attack);
  env.gain.setValueAtTime(level, Math.max(t + attack, t + dur));
  env.gain.linearRampToValueAtTime(0, end);
  env.connect(panned(c, out, pan));
  const w = wave(c, 'bowed', BOWED);
  const oscs: OscillatorNode[] = [];
  for (const cents of short ? [0] : [-6, 6]) {
    const o = c.createOscillator(); o.setPeriodicWave(w);
    o.frequency.value = f * Math.pow(2, cents / 1200);
    o.connect(env); o.start(t); o.stop(end + 0.02);
    oscs.push(o);
  }
  if (!pad && !short) {
    const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
    const depth = c.createGain();
    depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.005, t + 0.5);
    lfo.connect(depth); for (const o of oscs) depth.connect(o.frequency);
    lfo.start(t); lfo.stop(end + 0.02);
  }
}

function drum(c: Ctx, out: AudioNode, kind: string, t: number, vel: number) {
  const g = c.createGain();
  g.connect(out);
  const n = (len: number, type: BiquadFilterType, freq: number, q: number, amp: number) => {
    const s = c.createBufferSource(); s.buffer = noiseBuf(c);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const e = c.createGain();
    e.gain.setValueAtTime(amp, t); e.gain.exponentialRampToValueAtTime(0.0005, t + len);
    s.connect(f); f.connect(e); e.connect(g);
    s.start(t, Math.random()); s.stop(t + len + 0.02);
  };
  const tone = (f0: number, f1: number, len: number, amp: number) => {
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.5);
    const e = c.createGain();
    e.gain.setValueAtTime(amp, t); e.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(e); e.connect(g);
    o.start(t); o.stop(t + len + 0.02);
  };
  g.gain.value = vel;
  switch (kind) {
    case 'D': tone(120, 62, 0.45, 0.55); n(0.05, 'lowpass', 900, 0.7, 0.18); break; // frame drum, open
    case 'd': tone(110, 64, 0.25, 0.3); break; // frame drum, soft
    case 't': n(0.07, 'bandpass', 2600, 1.2, 0.32); break; // rim
    case 'K': tone(95, 46, 0.6, 0.7); n(0.08, 'lowpass', 600, 0.6, 0.3); break; // war drum
    case 'k': tone(90, 50, 0.3, 0.35); break;
    case 's': n(0.05, 'highpass', 6500, 0.7, 0.16); break; // shaker
    case 'c': n(0.03, 'bandpass', 3600, 3, 0.35); break; // castanets
    case 'n': tone(420, 380, 0.35, 0.22); n(0.02, 'bandpass', 3000, 2, 0.1); break; // tabla, ringing
  }
}

export function note(c: Ctx, out: AudioNode, inst: Inst, midi: number, t: number, dur: number, vel: number, pan = 0) {
  if (PLUCK[inst]) pluck(c, out, inst, midi, t, vel, pan);
  else if (WIND[inst]) wind(c, out, inst, midi, t, dur, vel, pan);
  else if (inst === 'viol') bowed(c, out, midi, t, dur, vel, pan, false);
  else if (inst === 'strings') bowed(c, out, midi, t, dur, vel, pan, true);
}

// ------------------------------------------------------------------ scores
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function pitch(s: string) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(s);
  if (!m) throw new Error(`bad pitch ${s}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
interface N { t: number; d: number; m: number | null }
export function parseNotes(src: string): N[] {
  const out: N[] = [];
  let t = 0;
  for (const tok of src.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [p, d] = tok.split(':');
    const dur = d ? Number(d) : 1;
    out.push({ t, d: dur, m: p === 'r' ? null : pitch(p) });
    t += dur;
  }
  return out;
}
interface Ch { t: number; d: number; root: number; tones: number[] }
const QUAL: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], '5': [0, 7], '7': [0, 4, 7, 10] };
export function parseChords(src: string, meter: number): Ch[] {
  const out: Ch[] = [];
  let t = 0;
  for (const tok of src.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [name, d] = tok.split(':');
    const m = /^([A-G])(#|b)?(m|dim|5|7)?$/.exec(name);
    if (!m) throw new Error(`bad chord ${name}`);
    const root = PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    const dur = d ? Number(d) : meter;
    out.push({ t, d: dur, root: (root + 12) % 12, tones: QUAL[m[3] ?? ''] });
    t += dur;
  }
  return out;
}
const chordAt = (chs: Ch[], t: number) => chs.find((c) => t >= c.t && t < c.t + c.d) ?? chs[chs.length - 1];
const inOct = (pc: number, oct: number) => 12 * (oct + 1) + pc;

/** A consonant chord tone a third to a sixth below the melody note, or none. */
function under(m: number, ch: Ch): number | null {
  for (const gap of [3, 4, 8, 9, 5]) {
    const x = m - gap;
    if (ch.tones.some((iv) => (((x - ch.root - iv) % 12) + 12) % 12 === 0)) return x;
  }
  return null;
}

export interface Ev { t: number; inst: Inst | 'drum'; m: number; d: number; v: number; pan: number; kind?: string }

/** One pass through a theme, with the variations of the given loop. */
export function buildLoop(th: Theme, loop: number, intro = false): { evs: Ev[]; len: number } {
  if (intro) th = { ...th, chords: th.intro!, lead: { ...th.lead, notes: '' }, harmony: undefined, drums: undefined, accomp: th.introAccomp ?? th.accomp.slice(0, 1) };
  const spb = 60 / th.bpm;
  const chords = parseChords(th.chords, th.meter);
  const lead = parseNotes(th.lead.notes);
  const total = chords.reduce((a, c) => a + c.d, 0);
  const evs: Ev[] = [];
  const hum = () => (Math.random() - 0.5) * 0.024;
  const push = (beat: number, inst: Inst | 'drum', m: number, dBeats: number, v: number, pan: number, kind?: string) =>
    evs.push({ t: Math.max(0, beat * spb + hum()), inst, m, d: dBeats * spb, v: v * (0.88 + Math.random() * 0.2), pan, kind });

  // melody: rests every third loop of the sparser themes, alternates its instrument
  const leadOn = !(th.sparse && loop % 3 === 2);
  if (leadOn) {
    const inst = th.lead.inst[loop % th.lead.inst.length];
    for (const n of lead) {
      if (n.m === null) continue;
      const accent = Math.abs(n.t % th.meter) < 1e-6 ? 1.08 : 1;
      push(n.t, inst, n.m + (th.lead.shift ?? 0), n.d * (PLUCK[inst] ? 1 : 0.96), th.lead.vel * accent, th.lead.pan ?? 0);
      // the second time through, a voice joins a third or sixth below
      if (th.harmony && loop % 2 === 1 && n.d >= 1) {
        const h = under(n.m, chordAt(chords, n.t));
        if (h !== null) push(n.t, th.harmony.inst, h + (th.lead.shift ?? 0), n.d * 0.96, th.harmony.vel, th.harmony.pan ?? -0.25);
      }
    }
  }
  // accompaniment from the chords
  for (const a of th.accomp) {
    for (const ch of chords) {
      const bass = inOct(ch.root, a.oct);
      const up = (k: number) => { const iv = ch.tones; return bass + 12 * Math.floor(k / iv.length) + iv[k % iv.length]; };
      if (a.style === 'arp') {
        const seq = a.seq ?? [0, 2, 4, 3, 4, 2];
        let i = 0;
        for (let b = 0; b < ch.d - 1e-6; b += a.step) {
          const k = seq[i++ % seq.length];
          push(ch.t + b, a.inst, k === 0 ? bass - 12 : up(k), a.step, a.vel * (b === 0 ? 1.15 : 0.85), a.pan ?? 0);
        }
      } else if (a.style === 'roll') {
        const tones = [bass - 12, up(1), up(2), up(3), up(4)];
        tones.forEach((m, k) => push(ch.t + k * 0.06 / spb, a.inst, m, ch.d, a.vel * (k ? 0.8 : 1), a.pan ?? 0));
        if (ch.d >= 3) [up(2), up(3), up(4)].forEach((m, k) => push(ch.t + ch.d / 2 + k * 0.05 / spb, a.inst, m, ch.d / 2, a.vel * 0.6, a.pan ?? 0));
      } else if (a.style === 'strum') {
        for (let b = 0; b < ch.d - 1e-6; b += a.step) {
          const strong = Math.abs((ch.t + b) % th.meter) < 1e-6;
          [bass, up(1), up(2), up(3), up(4)].forEach((m, k) => {
            if (!strong && k === 0) return;
            push(ch.t + b + k * 0.016 / spb, a.inst, m, a.step, a.vel * (strong ? 1 : 0.7), a.pan ?? 0);
          });
        }
      } else if (a.style === 'pulse') {
        for (let b = 0; b < ch.d - 1e-6; b += a.step) {
          const k = Math.round(b / a.step) % 2;
          push(ch.t + b, a.inst, k ? bass + 7 : bass, a.step, a.vel * (k ? 0.75 : 1), a.pan ?? 0); // root, fifth, root…
        }
      } else if (a.style === 'kora') {
        const seq = [0, 4, 2, 5, 3, 4];
        let i = 0;
        for (let b = 0; b < ch.d - 1e-6; b += a.step) {
          const k = seq[i++ % seq.length];
          push(ch.t + b, a.inst, k === 0 ? bass : up(k), a.step, a.vel * (k === 0 ? 1.1 : 0.8), (i % 2 ? -1 : 1) * 0.25);
        }
      } else if (a.style === 'tanpura') {
        const seq = [bass + 7, bass + 12, bass + 12, bass];
        for (let b = 0, i = 0; b < ch.d - 1e-6; b += a.step, i++) push(ch.t + b, a.inst, seq[i % 4], a.step * 2, a.vel, a.pan ?? 0);
      } else if (a.style === 'pad') {
        [bass, up(1), up(2)].forEach((m) => push(ch.t, a.inst, m, ch.d, a.vel, a.pan ?? 0));
      } else if (a.style === 'drone') {
        push(ch.t, a.inst, inOct(th.tonic ?? ch.root, a.oct), ch.d, a.vel, a.pan ?? 0);
        push(ch.t, a.inst, inOct(th.tonic ?? ch.root, a.oct) + 7, ch.d, a.vel * 0.8, a.pan ?? 0);
      }
    }
  }
  // percussion: one pattern per bar, the last bar of the loop can take a fill
  for (const dr of th.drums ?? []) {
    const bars = Math.round(total / th.meter);
    for (let bar = 0; bar < bars; bar++) {
      const pat = bar === bars - 1 && dr.fill ? dr.fill : dr.patterns[bar % dr.patterns.length];
      [...pat].forEach((ch, i) => { if (ch !== '.') push(bar * th.meter + i * dr.step, 'drum', 0, dr.step, dr.vel * (i === 0 ? 1.1 : 1), 0, ch); });
    }
  }
  evs.sort((a, b) => a.t - b.t);
  return { evs, len: total * spb };
}

function play1(c: Ctx, out: AudioNode, drums: AudioNode, e: Ev, t0: number) {
  if (e.inst === 'drum') drum(c, drums, e.kind!, t0 + e.t, e.v);
  else note(c, out, e.inst, e.m, t0 + e.t, e.d, e.v, e.pan);
}

// ------------------------------------------------------------------ mixing
interface Graph { input: GainNode; master: GainNode; send: GainNode; waves: GainNode }

function makeGraph(c: Ctx): Graph {
  const master = c.createGain(); master.gain.value = 0.62;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 4; comp.knee.value = 10; comp.attack.value = 0.006; comp.release.value = 0.3;
  master.connect(comp); comp.connect(c.destination);
  // hall reverb from a decaying, darkened noise impulse
  const conv = c.createConvolver();
  const len = Math.floor(c.sampleRate * 2.2);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let y = 0;
    for (let i = 0; i < len; i++) { y += (Math.random() * 2 - 1 - y) * 0.32; d[i] = y * Math.pow(1 - i / len, 2.8); }
  }
  conv.buffer = ir;
  const send = c.createGain(); send.gain.value = 0.32;
  send.connect(conv); conv.connect(master);
  const input = c.createGain();
  input.connect(master); input.connect(send);
  // the sea: two layers of filtered noise breathing at different rates
  const waves = c.createGain(); waves.gain.value = 0;
  waves.connect(master);
  for (const [freq, q, rate, amp] of [[380, 0.6, 0.075, 0.5], [1600, 0.4, 0.13, 0.12]] as const) {
    const s = c.createBufferSource(); s.buffer = noiseBuf(c); s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
    const a = c.createGain(); a.gain.value = amp * 0.6;
    const lfo = c.createOscillator(); lfo.frequency.value = rate;
    const depth = c.createGain(); depth.gain.value = amp * 0.45;
    lfo.connect(depth); depth.connect(a.gain);
    s.connect(f); f.connect(a); a.connect(waves);
    s.start(); lfo.start();
  }
  return { input, master, send, waves };
}

// ------------------------------------------------------------------ live player
const LOOKAHEAD = 0.45;
class Player {
  out: GainNode; drums: GainNode; loop = 0; t0 = 0; evs: Ev[] = []; i = 0; len = 0; dead = false;
  constructor(public c: AudioContext, dest: AudioNode, public th: Theme) {
    this.out = c.createGain(); this.out.gain.value = 0;
    this.drums = c.createGain(); this.drums.gain.value = th.drumGain ?? 0.8;
    this.out.connect(dest); this.drums.connect(this.out);
  }
  intro = false;
  start(at: number) {
    this.out.gain.setValueAtTime(0, at);
    this.out.gain.linearRampToValueAtTime(this.th.gain ?? 1, at + 1.8);
    this.t0 = at + 0.1;
    this.intro = !!this.th.intro; // the opening solo plays once, before the first pass
    this.next(true);
  }
  private next(first = false) {
    if (!first) { this.t0 += this.len; if (this.intro) this.intro = false; else this.loop++; }
    const b = buildLoop(this.th, this.loop, first && this.intro);
    this.evs = b.evs; this.len = b.len; this.i = 0;
  }
  pump(now: number) {
    if (this.dead) return;
    for (let guard = 0; guard < 400; guard++) {
      if (this.i >= this.evs.length) {
        if (this.t0 + this.len > now + LOOKAHEAD) return;
        this.next();
        continue;
      }
      const e = this.evs[this.i];
      if (this.t0 + e.t > now + LOOKAHEAD) return;
      if (this.t0 + e.t >= now - 0.05) play1(this.c, this.out, this.drums, e, this.t0);
      this.i++;
    }
  }
  stop(at: number) {
    this.dead = true;
    this.out.gain.cancelScheduledValues(at);
    this.out.gain.setValueAtTime(this.out.gain.value, at);
    this.out.gain.linearRampToValueAtTime(0, at + 1.4);
    setTimeout(() => { try { this.out.disconnect(); } catch { /* gone */ } }, 4500);
  }
}

let ctx: AudioContext | null = null;
let graph: Graph | null = null;
let cur: Player | null = null;
let curId = '';
let timer = 0;
let enabled = true;

export function init(c: AudioContext) {
  if (ctx) return;
  ctx = c;
  graph = makeGraph(c);
  timer = window.setInterval(() => { if (ctx && cur && ctx.state === 'running') cur.pump(ctx.currentTime); }, 110);
}

export function play(id: string) {
  if (!ctx || !graph || id === curId) return;
  const th = THEMES[id];
  if (!th) return;
  curId = id;
  const now = ctx.currentTime;
  cur?.stop(now);
  cur = new Player(ctx, graph.input, th);
  cur.start(now + 0.05);
  cur.pump(ctx.currentTime);
  graph.waves.gain.setTargetAtTime(th.waves ?? 0, now, 1.2);
}

export function setEnabled(on: boolean) {
  enabled = on;
  if (!ctx || !graph) return;
  const now = ctx.currentTime;
  graph.master.gain.cancelScheduledValues(now);
  graph.master.gain.setTargetAtTime(on ? 0.62 : 0, now, 0.25);
  if (on && ctx.state === 'suspended') void ctx.resume();
  if (!on) setTimeout(() => { if (!enabled && ctx?.state === 'running') void ctx.suspend(); }, 1200);
}

export function pause(hidden: boolean) {
  if (!ctx) return;
  if (hidden) void ctx.suspend();
  else if (enabled) void ctx.resume();
}

export function dispose() { clearInterval(timer); }

/** For tests: what is playing and whether the audio clock runs. */
export function status() { return { theme: curId, state: ctx?.state ?? 'none', enabled, time: ctx?.currentTime ?? 0 }; }

/** Render a theme offline (for tests): returns peak and RMS of the mix. */
export async function renderTest(id: string, seconds: number, rate = 22050, skip = '') {
  const off = new OfflineAudioContext(2, Math.floor(rate * seconds), rate);
  const g = makeGraph(off);
  if (skip.includes('rev')) g.send.disconnect();
  const th = THEMES[id];
  const out = off.createGain(); out.gain.value = th.gain ?? 1;
  const drums = off.createGain(); drums.gain.value = th.drumGain ?? 0.8;
  out.connect(g.input); drums.connect(out);
  g.waves.gain.value = th.waves ?? 0;
  let t0 = 0.05, loop = 0, events = 0, intro = !!th.intro;
  while (t0 < seconds) {
    const b = intro ? buildLoop(th, 0, true) : buildLoop(th, loop++);
    intro = false;
    for (const e of b.evs) if (t0 + e.t < seconds && !(skip.includes(e.inst)) && !(skip.includes('drum') && e.inst === 'drum')) { play1(off, out, drums, e, t0); events++; }
    t0 += b.len;
  }
  const buf = await off.startRendering();
  let peak = 0, sum = 0, nan = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) { nan++; continue; } const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; }
  }
  return { peak, rms: Math.sqrt(sum / (buf.length * 2)), nan, events, loopSec: buildLoop(th, 0).len };
}
