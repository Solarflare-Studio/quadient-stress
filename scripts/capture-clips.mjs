// Records 16:9 case-study clips of the live dashboard via Playwright.
// Run dev server first: npx vite --host 127.0.0.1 --port 5179
// Then: node scripts/capture-clips.mjs
import { chromium } from 'playwright';
import { mkdir, rename, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const URL = 'http://127.0.0.1:5179/?showcase';
const OUT = resolve('case-study-clips');
const VIEWPORT = { width: 1920, height: 1080 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function recordClip(name, durationMs, sequence) {
  const tmp = resolve(OUT, `_tmp_${name}`);
  await mkdir(tmp, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    recordVideo: { dir: tmp, size: VIEWPORT },
  });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await wait(800);
  await sequence(page);
  await wait(durationMs);
  await page.close();
  await ctx.close();
  await browser.close();

  const files = (await readdir(tmp)).filter((f) => f.endsWith('.webm'));
  if (files[0]) await rename(resolve(tmp, files[0]), resolve(OUT, `${name}.webm`));
  console.log(`✓ ${name}.webm`);
}

async function startSession(page) {
  await page.keyboard.press('1');
  await wait(800);
}

async function main() {
  await mkdir(OUT, { recursive: true });

  // Clip 1 — Heart rate monitor: idle → start session → composed/aware BPM
  await recordClip('01-heart-rate-monitor', 18000, async (page) => {
    await wait(2500); // show idle screen briefly
    await startSession(page);
    // Hold in composed/aware zones — 65–80 BPM
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('ArrowUp');
      await wait(400);
    }
  });

  // Clip 2 — Zone outputs: ramp through tense → stressed → overloaded → recovery
  await recordClip('02-zone-outputs', 28000, async (page) => {
    await startSession(page);
    await wait(1500);
    // Push BPM up through every zone
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('ArrowUp');
      await wait(700);
    }
    await wait(4000); // dwell in red zone
    // Recovery descent
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('ArrowDown');
      await wait(500);
    }
  });

  // Clip 3 — Next participant: end session → completed summary → reset to idle (next participant screen)
  await recordClip('03-next-participant', 20000, async (page) => {
    await startSession(page);
    await wait(2000);
    // Get some session data
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('ArrowUp');
      await wait(300);
    }
    await wait(3000);
    // End session — completed summary screen
    await page.keyboard.press('3');
    await wait(6000);
    // Reset → next participant idle screen
    await page.keyboard.press('4');
    await wait(5000);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
