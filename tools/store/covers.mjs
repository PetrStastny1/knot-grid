// CrazyGames covers from the real build: node tools/store/covers.mjs <baseUrl> <outDir>
// Renders at 2x, then ffmpeg scales each cover to the exact portal size (PNG and JPG).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { COVER_LEVEL, COVER_OPEN_SEAL, LAYOUTS, levels, openLevel, placeSeals, stageCover } from './stage.mjs';

const [base = 'http://127.0.0.1:4455/', out = 'submission/covers'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/usr/bin/google-chrome' });
const puzzle = levels[COVER_LEVEL.chamber].levels[COVER_LEVEL.level];
for (const [name, L] of Object.entries(LAYOUTS)) {
  const ctx = await browser.newContext({ viewport: { width: L.width, height: L.height }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await openLevel(page, base, COVER_LEVEL);
  // Every seal but the last: beams cross the board and one tile still waits in the dark.
  await placeSeals(page, puzzle.seals.filter((_, i) => i !== COVER_OPEN_SEAL));
  await stageCover(page, L);
  await page.mouse.move(-10, -10);
  await page.waitForTimeout(1200);
  const raw = `${out}/.${name}@2x.png`;
  await page.screenshot({ path: raw, animations: 'disabled' });
  const file = `${out}/lightlock-${name}-${L.width}x${L.height}`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', `scale=${L.width}:${L.height}:flags=lanczos`, `${file}.png`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${file}.png`, '-q:v', '2', `${file}.jpg`]);
  rmSync(raw);
  console.log(file);
  await ctx.close();
}
await browser.close();
