// Same job through the Gemini API instead of the web page: steadier, no browser, a few cents a picture.
//   1) Make a key at https://aistudio.google.com/apikey
//   2) GEMINI_API_KEY=... node gemini-api.mjs            (Windows PowerShell: $env:GEMINI_API_KEY="..."; node gemini-api.mjs)
//      node gemini-api.mjs 10 12                          only numbers 10 to 12
//   GEMINI_IMAGE_MODEL picks another image model if this one is retired.
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { style, people } = JSON.parse(readFileSync(join(here, 'prompts.json'), 'utf8'));
const OUT = join(here, 'out');
mkdirSync(OUT, { recursive: true });
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) { console.error('Set GEMINI_API_KEY first.'); process.exit(1); }
const MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
const [from = 0, to = 999] = process.argv.slice(2).map(Number);

for (const p of people) {
  if (p.no < from || p.no > to) continue;
  const file = join(OUT, `${String(p.no).padStart(2, '0')}-${p.id}.png`);
  if (existsSync(file)) { console.log(`${p.no} ${p.name}: already saved`); continue; }
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: `${style}. ${p.prompt}` }] }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error?.message ?? res.status);
    const img = j.candidates?.[0]?.content?.parts?.find((x) => x.inlineData)?.inlineData;
    if (!img) throw new Error('no image in the answer');
    writeFileSync(file, Buffer.from(img.data, 'base64'));
    console.log(`${p.no} ${p.name}: saved`);
  } catch (e) {
    console.log(`${p.no} ${p.name}: FAILED - ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 2000));
}
