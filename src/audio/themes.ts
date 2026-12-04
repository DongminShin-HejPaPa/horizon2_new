// Original compositions for Horizon. Each theme is a melody, a chord progression and an
// accompaniment style; the engine voices them and varies every pass (instrument, harmony, rests).
// Notation: pitch:beats ("F#5:2"), "r" is a rest, "|" marks bars for the eye only.
// For 6/8 and 12/8 themes the beat is the eighth note.

export type Inst =
  | 'harp' | 'lute' | 'guitar' | 'oud' | 'sitar' | 'tanpura' | 'koto' | 'kora' | 'charango'
  | 'recorder' | 'flute' | 'ney' | 'bansuri' | 'shakuhachi' | 'panpipe' | 'shawm'
  | 'viol' | 'strings';

export interface Accomp { style: 'arp' | 'roll' | 'strum' | 'pulse' | 'kora' | 'tanpura' | 'pad' | 'drone'; inst: Inst; oct: number; vel: number; step: number; pan?: number; seq?: number[] }
export interface Theme {
  name: string;
  bpm: number;
  meter: number; // beats per bar
  tonic?: number; // pitch class for drones
  chords: string;
  lead: { inst: Inst[]; notes: string; vel: number; pan?: number; shift?: number };
  harmony?: { inst: Inst; vel: number; pan?: number };
  accomp: Accomp[];
  drums?: { patterns: string[]; fill?: string; step: number; vel: number }[];
  sparse?: boolean;
  /** Chords of an opening played once before the first pass, accompaniment only. */
  intro?: string;
  introAccomp?: Accomp[];
  waves?: number;
  gain?: number;
  drumGain?: number;
}

export const THEMES: Record<string, Theme> = {
  // ---------------------------------------------------------------- title: the open horizon
  title: {
    name: '수평선', bpm: 64, meter: 3,
    intro: 'D G D A',
    introAccomp: [{ style: 'roll', inst: 'harp', oct: 3, vel: 0.7, step: 3, pan: -0.1 }],
    chords: 'D A Bm G | D G A A | D A Bm F#m | G D A D | Bm F#m G D | Em Bm A A',
    lead: {
      inst: ['recorder', 'viol'], vel: 0.9,
      notes: `F#5:2 E5 | D5:2 C#5 | B4:2 D5 | G5:3 |
              F#5:2 A5 | B5:2 G5 | A5 G5 F#5 | E5:3 |
              F#5:2 E5 | C#5 D5 E5 | F#5:2 D5 | C#5:2 A4 |
              B4 D5 G5 | F#5:2 D5 | E5:2 C#5 | D5:3 |
              D5:2 B4 | C#5:2 A4 | B4 D5 G5 | F#5:3 |
              G5:2 E5 | F#5 D5 B4 | C#5:2 E5 | A5:3`,
    },
    harmony: { inst: 'viol', vel: 0.5 },
    accomp: [
      { style: 'arp', inst: 'harp', oct: 3, vel: 0.6, step: 0.5, pan: -0.2 },
      { style: 'pad', inst: 'strings', oct: 3, vel: 0.8, step: 3, pan: 0.15 },
      { style: 'pulse', inst: 'lute', oct: 2, vel: 0.35, step: 3, pan: 0.25 },
    ],
  },

  // ---------------------------------------------------------------- open sea: 6/8, A dorian
  sea: {
    name: '바다', bpm: 138, meter: 6, sparse: true, waves: 0.55, gain: 0.85,
    chords: 'Am D Am G | C G Am Em | F C G Am | F G Em Am',
    lead: {
      inst: ['flute', 'lute', 'recorder'], vel: 0.85,
      notes: `E5:3 A4:2 B4 | C5:3 A4:2 F#4 | E4:2 A4 C5:2 B4 | G4:6 |
              E5:3 G5:2 E5 | D5:3 B4:2 G4 | A4:2 C5 B4:2 G4 | A4:6 |
              A5:3 G5:2 F5 | E5:3 C5:2 E5 | D5:2 B4 G4:2 B4 | A4:3 E5:3 |
              F5:3 E5:2 D5 | D5:2 E5 D5:2 B4 | G4:3 B4:2 G4 | A4:6`,
    },
    harmony: { inst: 'viol', vel: 0.45 },
    accomp: [
      { style: 'arp', inst: 'lute', oct: 3, vel: 0.55, step: 1, pan: -0.25, seq: [0, 2, 4, 3, 4, 2] },
      { style: 'pad', inst: 'strings', oct: 3, vel: 0.55, step: 6, pan: 0.2 },
    ],
  },

  // ---------------------------------------------------------------- battle: D minor, driving
  battle: {
    name: '포연', bpm: 128, meter: 4, gain: 1.2, drumGain: 1,
    chords: 'Dm Dm C Dm | Bb C A A | Dm F C Dm | Bb Gm A Dm',
    lead: {
      inst: ['shawm', 'viol'], vel: 0.9,
      notes: `D5 D5:0.5 E5:0.5 F5 D5 | A5:2 G5 F5 | E5 E5:0.5 F5:0.5 G5 E5 | D5:3 r |
              F5 G5 A5 Bb5 | G5:2 E5 C5 | A5:1.5 G5:0.5 F5 E5 | A4:3 r |
              D5 F5 A5:1.5 G5:0.5 | F5 E5 D5 C5 | E5 G5 C6:1.5 Bb5:0.5 | A5:3 r |
              Bb5 A5 G5 F5 | G5 F5 E5 D5 | E5 C#5 E5 A5 | D5:3 r`,
    },
    harmony: { inst: 'viol', vel: 0.5 },
    accomp: [
      { style: 'pulse', inst: 'viol', oct: 2, vel: 0.75, step: 0.5, pan: -0.15 },
      { style: 'pad', inst: 'strings', oct: 3, vel: 0.7, step: 4, pan: 0.2 },
    ],
    drums: [{ step: 0.5, vel: 0.9, patterns: ['K.tKk.t.', 'K.tK.kt.'], fill: 'KtKtKKKK' }],
  },

  // ---------------------------------------------------------------- Venice: a barcarolle in G minor
  VEN: {
    name: '석호의 노래', bpm: 132, meter: 6,
    chords: 'Gm F Gm D | Eb Bb Cm D | Gm F Bb F | Eb Cm D Gm',
    lead: {
      inst: ['recorder', 'lute'], vel: 0.85,
      notes: `D5:3 Bb4:2 C5 | D5:2 C5 A4:3 | Bb4:2 C5 D5:2 G5 | F#5:6 |
              G5:3 Eb5:2 F5 | F5:2 D5 Bb4:3 | C5:2 Eb5 G5:2 F5 | D5:6 |
              G5:3 A5:2 Bb5 | A5:2 G5 F5:3 | D5:2 F5 Bb5:2 A5 | A5:3 F5:3 |
              G5:2 F5 Eb5:2 D5 | C5:2 D5 Eb5:3 | D5:2 C5 A4:2 F#4 | G4:6`,
    },
    harmony: { inst: 'viol', vel: 0.45 },
    accomp: [{ style: 'arp', inst: 'lute', oct: 3, vel: 0.6, step: 1, pan: -0.2, seq: [0, 2, 4, 3, 4, 2] }],
    drums: [{ step: 1, vel: 0.35, patterns: ['s..s..'] }],
  },

  // ---------------------------------------------------------------- England: a ballad in F
  ENG: {
    name: '템스의 노래', bpm: 84, meter: 4,
    chords: 'F C Dm Bb | F C Bb:2 C:2 F | Dm Am Bb F | Gm C Bb:2 C:2 F',
    lead: {
      inst: ['recorder', 'viol'], vel: 0.85,
      notes: `A4 C5 F5:1.5 E5:0.5 | D5 C5 G4:2 | A4 D5 F5 E5 | D5:3 r |
              C5 F5 A5:1.5 G5:0.5 | F5 E5 C5:2 | D5 Bb4 G4 E4 | F4:3 r |
              F5:1.5 E5:0.5 D5 A4 | C5 E5 A5:2 | G5 F5 D5 Bb4 | C5:3 r |
              Bb4 D5 G5:1.5 F5:0.5 | E5 G5 C5:2 | D5:1.5 C5:0.5 Bb4 G4 | F4:3 r`,
    },
    harmony: { inst: 'harp', vel: 0.5 },
    accomp: [
      { style: 'arp', inst: 'harp', oct: 3, vel: 0.55, step: 0.5, pan: -0.2, seq: [0, 2, 4, 5, 4, 2, 3, 2] },
      { style: 'drone', inst: 'strings', oct: 2, vel: 0.5, step: 4 },
    ],
    tonic: 5,
  },

  // ---------------------------------------------------------------- Portugal: a fado in A minor
  POR: {
    name: '테주의 그리움', bpm: 68, meter: 4, gain: 1.6,
    chords: 'Am Am Dm E | Am Dm:2 G:2 C E | F C Dm Am | Dm E Am:2 E:2 Am',
    lead: {
      inst: ['viol', 'recorder'], vel: 0.85,
      notes: `E5:1.5 D5:0.5 C5 B4 | A4 C5 E5:2 | F5:1.5 E5:0.5 D5 C5 | B4 G#4 E4:2 |
              A4 B4 C5 E5 | F5 D5 G5 F5 | E5:2 C5:2 | B4:3 r |
              A5:1.5 G5:0.5 F5 E5 | G5 E5 C5:2 | D5 F5 A5 G5 | E5:3 r |
              F5 E5 D5 F5 | E5 D5 C5 B4 | C5 B4 A4 G#4 | A4:3 r`,
    },
    harmony: { inst: 'guitar', vel: 0.5 },
    accomp: [{ style: 'arp', inst: 'guitar', oct: 3, vel: 0.6, step: 0.5, pan: -0.2, seq: [0, 2, 3, 4, 3, 2, 3, 2] }],
  },

  // ---------------------------------------------------------------- Spain: Andalusian cadence, 3/4
  ESP: {
    name: '세비야의 저녁', bpm: 100, meter: 3, gain: 1.5,
    chords: 'Am G F E | Am G F E | Dm Am Dm E | F E Dm:2 E:1 Am',
    lead: {
      inst: ['guitar', 'recorder'], vel: 0.9,
      notes: `E5 A5 G5 | F5 E5 D5 | C5 D5 E5 | G#4 B4 E5 |
              C5 E5 A5 | B5 A5 G5 | A5:1.5 G5:0.5 F5 | E5:3 |
              F5 A5 F5 | E5 C5 A4 | D5 F5 A5 | G#5:2 E5 |
              A5 G5 F5 | G#5 F5 E5 | D5 C5 B4 | A4:3`,
    },
    harmony: { inst: 'recorder', vel: 0.4 },
    accomp: [{ style: 'strum', inst: 'guitar', oct: 3, vel: 0.42, step: 1, pan: -0.15 }],
    drums: [{ step: 0.5, vel: 0.45, patterns: ['c.cc.c', 'c.c.cc'] }],
  },

  // ---------------------------------------------------------------- France: a courtly dance in G
  FRA: {
    name: '궁정의 춤', bpm: 96, meter: 4,
    chords: 'G C G D | G C D G | Em Am D G | C G Am:2 D:2 G',
    lead: {
      inst: ['recorder', 'lute'], vel: 0.85,
      notes: `B4 D5 G5 F#5 | E5 G5 E5 C5 | D5:1.5 C5:0.5 B4 G4 | A4:3 r |
              B4 C5 D5 G5 | E5:1.5 D5:0.5 C5 E5 | D5 C5 B4 A4 | G4:3 r |
              G5 F#5 E5 B4 | C5 E5 A5:2 | F#5 E5 D5 A4 | B4:3 r |
              C5 E5 G5:1.5 F#5:0.5 | G5 D5 B4:2 | C5 A4 D5 F#4 | G4:3 r`,
    },
    harmony: { inst: 'viol', vel: 0.45 },
    accomp: [{ style: 'arp', inst: 'lute', oct: 3, vel: 0.55, step: 1, pan: -0.2, seq: [0, 2, 4, 2] }],
    drums: [{ step: 1, vel: 0.5, patterns: ['D.t.', 'D.tt'] }],
  },

  // ---------------------------------------------------------------- Hansa & the north: D dorian, pipes and drone
  HAN: {
    name: '북해의 노래', bpm: 100, meter: 4, tonic: 2, gain: 1.8,
    chords: 'Dm C Dm Am | Dm C Bb:2 C:2 Dm | F C Dm Am | Bb C Am Dm',
    lead: {
      inst: ['shawm', 'recorder'], vel: 0.8,
      notes: `D5 D5 A4 D5 | E5 G5 E5 C5 | F5 E5 D5 F5 | E5:3 r |
              A5 G5 F5 D5 | E5 C5 G4:2 | F4 G4 A4 C5 | D5:3 r |
              F5 A5 C6:1.5 A5:0.5 | G5 E5 C5:2 | D5 F5 A5 F5 | E5:3 r |
              F5 D5 Bb4 D5 | E5 G5 E5 C5 | C5 B4 A4 C5 | D5:3 r`,
    },
    harmony: { inst: 'recorder', vel: 0.4 },
    accomp: [
      { style: 'drone', inst: 'strings', oct: 2, vel: 0.6, step: 4 },
      { style: 'pulse', inst: 'lute', oct: 2, vel: 0.5, step: 1, pan: -0.2 },
    ],
    drums: [{ step: 0.5, vel: 0.55, patterns: ['D..tD.t.'] }],
  },

  // ---------------------------------------------------------------- Ottoman & the Arab world: hijaz on D
  OTT: {
    name: '보스포루스의 밤', bpm: 92, meter: 4,
    chords: 'D D Gm D | Gm D Cm D | D Gm D Cm | Gm D Cm:2 D:2 D',
    lead: {
      inst: ['ney', 'oud'], vel: 0.85,
      notes: `D5 Eb5:0.5 F#5:0.5 G5 F#5 | Eb5 D5 C5:2 | Bb4 C5 D5 Eb5 | D5:3 r |
              G5:1.5 A5:0.5 Bb5 A5 | G5 F#5 Eb5 D5 | C5 Eb5 D5 C5 | D5:3 r |
              A5 Bb5:0.5 A5:0.5 G5 F#5 | G5 Bb5 A5 G5 | F#5 G5 Eb5 D5 | C5:3 r |
              Bb4 D5 G5 F#5 | Eb5:1.5 F#5:0.5 Eb5 D5 | C5 Bb4 C5 Eb5 | D5:3 r`,
    },
    accomp: [{ style: 'pulse', inst: 'oud', oct: 3, vel: 0.6, step: 1, pan: -0.2 }],
    drums: [{ step: 0.5, vel: 0.6, patterns: ['Dt.tD.t.'], fill: 'Dt.tDtDt' }],
  },

  // ---------------------------------------------------------------- Africa: kora ostinato, F pentatonic, 12/8
  africa: {
    name: '강가의 코라', bpm: 210, meter: 12,
    chords: 'F C Bb F | F C Bb:6 C:6 F',
    lead: {
      inst: ['flute', 'kora'], vel: 0.8,
      notes: `C5:2 A4 C5:2 F5 A5:3 G5:3 | E5:2 C5 D5:2 E5 G5:6 | F5:2 D5 F5:2 G5 F5:3 D5:3 | C5:6 A4:6 |
              A5:2 G5 A5:2 C6 A5:3 F5:3 | G5:2 E5 C5:3 E5:3 G5:3 | D5:3 F5:3 E5:3 G5:3 | F5:12`,
    },
    accomp: [{ style: 'kora', inst: 'kora', oct: 3, vel: 0.55, step: 1 }],
    drums: [{ step: 1, vel: 0.5, patterns: ['D.s.ss.sD.s.'] }],
  },

  // ---------------------------------------------------------------- India & the Indian Ocean: bhairav on D, drone
  india: {
    name: '계절풍', bpm: 64, meter: 4, tonic: 2,
    chords: 'D5 D5 D5 D5 | D5 D5 D5 D5 | D5 D5 D5 D5 | D5 D5 D5 D5',
    lead: {
      inst: ['bansuri', 'sitar'], vel: 0.85,
      notes: `A4:2 Bb4 A4 | F#4 G4 A4:2 | D5:1.5 C#5:0.5 D5 Eb5 | D5:4 |
              A5:2 G5 F#5 | G5 F#5 Eb5 D5 | C#5 D5 Bb4 A4 | A4:4 |
              D5 Eb5 F#5 G5 | A5:2 Bb5 A5 | G5:1.5 F#5:0.5 Eb5 D5 | C#5:2 D5:2 |
              Bb4 A4 G4 F#4 | G4 A4 Bb4 A4 | F#4 Eb4 F#4 G4 | D4:4`,
    },
    accomp: [{ style: 'tanpura', inst: 'tanpura', oct: 3, vel: 0.7, step: 1 }],
    drums: [{ step: 0.5, vel: 0.45, patterns: ['D..nD.n.', 'D.nnD.n.'] }],
  },

  // ---------------------------------------------------------------- Asia: A minor pentatonic, koto and bamboo flute
  asia: {
    name: '동방의 바람', bpm: 70, meter: 4,
    chords: 'A5 G5 A5 E5 | D5 A5 G5 A5 | D5 A5 G5 E5 | D5 A5 E5 A5',
    lead: {
      inst: ['shakuhachi', 'koto'], vel: 0.85,
      notes: `E5 G5 A5:2 | G5 E5 D5:2 | C5 D5 E5 G5 | E5:4 |
              D5:1.5 E5:0.5 D5 C5 | A4:2 C5:2 | D5 E5 G5 E5 | A5:4 |
              A5 G5 E5 D5 | E5:2 A4:2 | C5 D5 E5 D5 | E5:4 |
              G5:1.5 E5:0.5 D5 C5 | D5 C5 A4:2 | G4 A4 C5 D5 | A4:4`,
    },
    accomp: [{ style: 'arp', inst: 'koto', oct: 3, vel: 0.55, step: 1, pan: -0.2, seq: [0, 1, 2, 3] }],
  },

  // ---------------------------------------------------------------- the New World: panpipes, E minor pentatonic
  americas: {
    name: '안데스의 바람', bpm: 88, meter: 4, gain: 1.2,
    chords: 'Em G D Em | C G D Em',
    lead: {
      inst: ['panpipe', 'charango'], vel: 0.85,
      notes: `E5:1.5 G5:0.5 B5 A5 | G5 E5 D5:2 | D5:1.5 E5:0.5 G5 E5 | E5:4 |
              G5 A5 B5:1.5 A5:0.5 | G5 E5 D5 B4 | A4 B4 D5 E5 | E5:4`,
    },
    accomp: [{ style: 'strum', inst: 'charango', oct: 4, vel: 0.35, step: 0.5, pan: -0.2 }],
    drums: [{ step: 0.5, vel: 0.55, patterns: ['D..D.t..'] }],
  },
};
