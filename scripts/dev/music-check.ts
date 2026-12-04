// Validates every theme: each bar of the melody fills the meter, melody and chords have the same length.
import { THEMES } from '../../src/audio/themes';
import { parseNotes, parseChords, buildLoop } from '../../src/audio/engine';
let bad = 0;
for (const [id, th] of Object.entries(THEMES)) {
  const bars = th.lead.notes.split('|').map((b) => b.trim()).filter(Boolean);
  bars.forEach((b, i) => {
    const sum = parseNotes(b).reduce((a, n) => a + n.d, 0);
    if (Math.abs(sum - th.meter) > 1e-6) { bad++; console.log(`${id} bar ${i + 1}: ${sum} beats, want ${th.meter}  "${b}"`); }
  });
  const mel = parseNotes(th.lead.notes).reduce((a, n) => a + n.d, 0);
  const ch = parseChords(th.chords, th.meter).reduce((a, c) => a + c.d, 0);
  if (Math.abs(mel - ch) > 1e-6) { bad++; console.log(`${id}: melody ${mel} beats, chords ${ch}`); }
  const l = buildLoop(th, 1);
  console.log(`${id.padEnd(9)} ${th.name.padEnd(8)} ${bars.length} bars, ${l.len.toFixed(1)}s per pass, ${l.evs.length} notes`);
}
console.log(bad ? `${bad} problems` : 'all scores valid');
