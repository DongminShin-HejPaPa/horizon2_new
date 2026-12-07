// Generates the 40 portraits in prompts.json through the Gemini web app, driving YOUR OWN Chrome
// (already signed in to Google), and saves them as out/NN-id.png. Run it on your computer.
//
// 1) Quit Chrome completely, then start it with a debugging port and a separate profile:
//      macOS:   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --user-data-dir="$HOME/.gemini-portraits"
//      Windows: "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="%USERPROFILE%\.gemini-portraits"
// 2) In that window, sign in at https://gemini.google.com once.
// 3) In this folder:   npm i --no-save playwright   then   node gemini-web.mjs
//      node gemini-web.mjs 10 12     only numbers 10 to 12
//
// Already saved numbers are skipped, so it can be stopped and run again. Gemini's page changes from
// time to time: if a step stops working, the selectors are together in SEL below.
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { style, people } = JSON.parse(readFileSync(join(here, 'prompts.json'), 'utf8'));
const OUT = join(here, 'out');
mkdirSync(OUT, { recursive: true });

const [from = 0, to = 999] = process.argv.slice(2).map(Number);
const SEL = {
  input: 'rich-textarea div[contenteditable="true"], div[contenteditable="true"][role="textbox"]',
  // generated pictures are served from googleusercontent; skip small icons and avatars
  image: 'model-response img, message-content img, img[src*="googleusercontent"]',
};
const WAIT_MS = 180_000; // one picture can take a while
const PAUSE_MS = 8_000; // between requests, to stay polite with the rate limit
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.connectOverCDP('http://localhost:9222');
const ctx = browser.contexts()[0];
const page = await ctx.newPage();

async function bigImages() {
  return page.$$eval(SEL.image, (els) => els
    .filter((e) => e.complete && e.naturalWidth >= 512)
    .map((e) => e.currentSrc || e.src));
}

async function save(src, file) {
  if (src.startsWith('data:')) { writeFileSync(file, Buffer.from(src.split(',')[1], 'base64')); return; }
  if (src.startsWith('blob:')) {
    const b64 = await page.evaluate(async (u) => {
      const buf = await (await fetch(u)).arrayBuffer();
      let s = ''; const a = new Uint8Array(buf);
      for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000));
      return btoa(s);
    }, src);
    writeFileSync(file, Buffer.from(b64, 'base64'));
    return;
  }
  // full size if the URL carries a size suffix (=s1024, =w512-h512 …)
  const full = src.replace(/=[swh]\d+[^/]*$/, '=s2048');
  const res = await ctx.request.get(full).catch(() => null) ?? await ctx.request.get(src);
  if (!res.ok()) throw new Error(`download ${res.status()}`);
  writeFileSync(file, await res.body());
}

let done = 0, failed = [];
for (const p of people) {
  if (p.no < from || p.no > to) continue;
  const file = join(OUT, `${String(p.no).padStart(2, '0')}-${p.id}.png`);
  if (existsSync(file)) { console.log(`${p.no} ${p.name}: already saved`); continue; }
  try {
    await page.goto('https://gemini.google.com/app', { waitUntil: 'domcontentloaded' });
    const box = page.locator(SEL.input).first();
    await box.waitFor({ timeout: 30_000 });
    const before = new Set(await bigImages());
    await box.click();
    await page.keyboard.insertText(`Generate an image. ${style}. ${p.prompt}`);
    await page.keyboard.press('Enter');
    const t0 = Date.now();
    let src = null;
    while (Date.now() - t0 < WAIT_MS) {
      await sleep(3000);
      src = (await bigImages()).find((s) => !before.has(s));
      if (src) break;
    }
    if (!src) throw new Error('no picture appeared (limit reached, or the page changed)');
    await sleep(1500); // let the full-size picture settle
    await save(src, file);
    done++;
    console.log(`${p.no} ${p.name}: saved ${file}`);
  } catch (e) {
    failed.push(p.no);
    console.log(`${p.no} ${p.name}: FAILED - ${e.message}`);
  }
  await sleep(PAUSE_MS);
}
console.log(`\nsaved ${done}${failed.length ? `, failed: ${failed.join(', ')} (run again to retry)` : ''}`);
await page.close();
await browser.close(); // disconnects; your Chrome stays open
