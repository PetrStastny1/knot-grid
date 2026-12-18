// Shared staging for store art: opens a real campaign level in the built game and lifts its live
// board into a cover layout (temple backdrop, halo, title only). Used by covers.mjs and video.mjs.
import { readFileSync } from 'node:fs';

export const levels = JSON.parse(readFileSync(new URL('../../src/content/levels.json', import.meta.url), 'utf8')).chambers;

/** The board on every cover and in the video: Masks 8 (6x6, two mirrors, no torch numbers, so the only text is the title). */
export const COVER_LEVEL = { chamber: 2, level: 7 };
/** The seal left out on the covers: its tile is the one still waiting in the dark. */
export const COVER_OPEN_SEAL = 2;

export const LAYOUTS = {
  landscape: { width: 1920, height: 1080, title: { x: 470, y: 540, size: 118, align: 'center' }, board: { cx: 1380, cy: 540, size: 960 } },
  portrait: { width: 800, height: 1200, title: { x: 400, y: 205, size: 104, align: 'center' }, board: { cx: 400, cy: 715, size: 770 } },
  square: { width: 800, height: 800, title: { x: 400, y: 92, size: 84, align: 'center' }, board: { cx: 400, cy: 470, size: 650 } },
};

export function saveWithAllChambers() {
  const solved = {};
  levels.forEach((c) => c.levels.forEach((_, l) => (solved[`${c.id}/${l}`] = 3)));
  return JSON.stringify({
    v: 1, onboarded: true, boards: {},
    settings: { sound: false, music: false, language: 'en', reducedMotion: false },
    progress: { coins: 0, hints: 3, solved, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } },
  });
}

export async function openLevel(page, base, { chamber, level }) {
  await page.addInitScript((s) => localStorage.setItem('knot-grid:save', s), saveWithAllChambers());
  await page.goto(base);
  await page.locator('[data-act=chambers]').click();
  await page.locator(`[data-chamber="${chamber}"]`).click();
  await page.locator(`[data-level="${level}"]`).click();
  await page.waitForTimeout(700);
  if (await page.locator('.sheet.intro').isVisible()) await page.locator('.sheet.intro [data-act=close]').click();
}

export async function placeSeals(page, cells, gap = 60) {
  for (const c of cells) {
    await page.locator(`.tile[data-cell="${c}"]`).click();
    await page.waitForTimeout(gap);
  }
}

/** Moves the live board into a full-bleed cover layout and hides the rest of the game UI. */
export async function stageCover(page, layout) {
  await page.evaluate((L) => {
    const board = document.querySelector('.board');
    const n = Number(getComputedStyle(board).getPropertyValue('--n'));
    const rim = Number(getComputedStyle(board).getPropertyValue('--rim'));
    const cell = L.board.size / (n + 2 * rim);
    const style = document.createElement('style');
    style.textContent = `
      .screen, .layer, .spark, .coin-fly { display: none !important; }
      .cover-host { position: fixed; inset: 0; z-index: 10; pointer-events: none; }
      .cover-host .board { position: absolute; left: ${L.board.cx}px; top: ${L.board.cy}px; translate: -50% -50%; --cell: ${cell}px !important; }
      .cover-host .halo { position: absolute; left: ${L.board.cx}px; top: ${L.board.cy}px; width: ${L.board.size * 1.7}px; height: ${L.board.size * 1.7}px;
        translate: -50% -50%; border-radius: 50%;
        background: radial-gradient(circle, rgba(255, 196, 110, 0.42) 0%, rgba(255, 160, 70, 0.18) 38%, transparent 68%); }
      .cover-host .logo { position: absolute; left: ${L.title.x}px; top: ${L.title.y}px; translate: -50% -50%; white-space: nowrap; }
      .cover-host .logo h1 { font-size: ${L.title.size}px; filter: drop-shadow(0 4px 0 rgba(0, 0, 0, 0.75)) drop-shadow(0 0 34px rgba(255, 180, 80, 0.45)); }
      html.idle * { animation-play-state: running !important; }`;
    document.head.append(style);
    const host = document.createElement('div');
    host.className = 'cover-host';
    const halo = document.createElement('div');
    halo.className = 'halo';
    const logo = document.createElement('div');
    logo.className = 'logo';
    logo.innerHTML = '<h1>Lightlock</h1>';
    host.append(halo, board, logo);
    document.getElementById('app').append(host);
    document.querySelector('.tile:focus')?.blur();
  }, layout);
}
