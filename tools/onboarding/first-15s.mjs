// Simulates a first-time phone player (390x844) for the first 15 seconds and records what
// is on screen: the goal line, the checklist and what a tap changed. The player only uses
// what the screen shows: tap where the hand points, then one tile in every zone still empty;
// in lesson 2 a tap that turns "No touching" red is undone and the next tile tried.
// Run with the dev server up: node tools/onboarding/first-15s.mjs http://127.0.0.1:4611/ /tmp/out
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [url = 'http://127.0.0.1:4611/', out = '/tmp/lightlock-first-15s'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const t0 = Date.now();
const log = [];
const at = () => ((Date.now() - t0) / 1000).toFixed(1);
async function record(name) {
  const state = await page.evaluate(() => ({
    title: document.querySelector('.bar .mid span')?.textContent ?? '',
    eyebrow: document.querySelector('.goal-eyebrow')?.textContent ?? '',
    goal: document.querySelector('.goal-text')?.textContent ?? '',
    checks: [...document.querySelectorAll('[data-check]')].map((el) => `${el.textContent}${el.classList.contains('ok') ? ' [ok]' : el.classList.contains('bad') ? ' [bad]' : ''}`),
    hand: !!document.querySelector('.board.teaching'),
    torches: document.querySelectorAll('.torch').length,
    dark: document.querySelectorAll('.tile.dark').length,
    solved: !!document.querySelector('.sheet.solved'),
  }));
  await page.screenshot({ path: `${out}/${name}.png` });
  log.push({ t: at(), name, ...state });
}
async function zonesOf() {
  return page.evaluate(() => [...document.querySelectorAll('.tile:not(.fixture)')].map((el) => [Number(el.dataset.cell), [...el.classList].find((c) => /^zt\d$/.test(c)), el.classList.contains('seal'), el.classList.contains('zone-done')]));
}
/** One tile in every zone that has no seal yet; undo when the checklist turns red. */
async function fillZones() {
  for (let guard = 0; guard < 30; guard++) {
    if (await page.locator('.sheet.solved').isVisible()) return;
    const tiles = await zonesOf();
    const open = tiles.find(([, , seal, done]) => !seal && !done);
    if (!open) return;
    const tried = new Set();
    let placed = false;
    for (const [cell, tone] of tiles.filter(([, t, s, d]) => t === open[1] && !s && !d)) {
      if (tried.has(cell)) continue;
      tried.add(cell);
      await page.locator(`.tile[data-cell="${cell}"]`).click();
      await page.waitForTimeout(350);
      if (await page.locator('.sheet.solved').isVisible()) return;
      if ((await page.locator('.check.bad').count()) === 0) {
        placed = true;
        break;
      }
      await page.locator('.tool[data-act=undo]:visible').click();
      void tone;
    }
    if (!placed) return;
  }
}

await page.goto(url);
await page.waitForTimeout(1000);
await record('00-landing');
await page.waitForTimeout(1500); // reads the goal
const hand = await page.evaluate(() => {
  const h = document.querySelector('.board.teaching .teach-hand');
  if (!h) return null;
  const r = h.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
});
if (hand) await page.mouse.click(hand[0], hand[1]);
await page.waitForTimeout(500);
await record('01-first-tap');
await fillZones();
await page.waitForTimeout(1600);
await record('02-lesson1-solved');
await page.locator('[data-act=next]').click();
await page.waitForTimeout(1500);
await record('03-lesson2');
await fillZones();
await page.waitForTimeout(1600);
await record('04-lesson2-end');
if (await page.locator('[data-act=next]').isVisible()) await page.locator('[data-act=next]').click();
await page.waitForTimeout(1500);
await record('05-lesson3');
writeFileSync(`${out}/log.json`, JSON.stringify(log, null, 2));
console.log(JSON.stringify(log, null, 1));
await browser.close();
