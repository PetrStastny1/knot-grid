// Real game screenshots to set beside the covers: node tools/store/game-shots.mjs <baseUrl> <outDir>
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { COVER_LEVEL, COVER_OPEN_SEAL, levels, openLevel, placeSeals, saveWithAllChambers } from './stage.mjs';

const [base = 'http://127.0.0.1:4455/', out = 'submission/screenshots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/usr/bin/google-chrome' });
const devices = {
  desktop: { viewport: { width: 1920, height: 1080 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const cover = levels[COVER_LEVEL.chamber].levels[COVER_LEVEL.level];
const shots = {
  'cover-level': async (page) => {
    await openLevel(page, base, COVER_LEVEL);
    await placeSeals(page, cover.seals.filter((_, i) => i !== COVER_OPEN_SEAL));
  },
  'first-level': async (page) => {
    await page.goto(base);
    await page.waitForTimeout(600);
    await placeSeals(page, levels[0].levels[0].seals.slice(0, 2), 120);
  },
  home: async (page) => {
    await page.addInitScript((s) => localStorage.setItem('knot-grid:save', s), saveWithAllChambers().replace('"relics":[]', '"relics":["amphora","eye","key-round"]'));
    await page.goto(base);
  },
};
for (const [device, opts] of Object.entries(devices)) {
  for (const [name, run] of Object.entries(shots)) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    await run(page);
    await page.mouse.move(-10, -10);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${device}-${name}.png` });
    await ctx.close();
  }
}
await browser.close();
