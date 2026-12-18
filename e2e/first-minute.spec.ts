import { expect, test } from '@playwright/test';
import { expectNoErrors, levels, solve, watchConsole } from './helpers.ts';

test('a new player lands in level 1, sees darkness, solves it and moves on', async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto('./');
  await expect(page.locator('.board')).toBeVisible();
  await expect(page.locator('.screen.play')).toBeVisible();
  const first = levels[0].levels[0];
  // Wordless onboarding: the tiles that need seals are dark and one is pointed at.
  await expect(page.locator('.tile.dark')).toHaveCount(first.seals.length);
  await expect(page.locator('.board.teaching')).toBeVisible();
  const started = Date.now();
  await solve(page, 0, 0);
  await expect(page.locator('.sheet.solved')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(30_000);
  await expect(page.locator('.flames-big .fl.on')).toHaveCount(3);
  await page.locator('[data-act=next]').click();
  await expect(page.locator('.bar .mid span')).toContainText('2');
  await expectNoErrors(errors);
});

test('cells are at least 44 px on a 7x7 board', async ({ page }) => {
  const seeded = { v: 1, onboarded: true, boards: {}, settings: { sound: false, language: 'en', reducedMotion: true },
    progress: { coins: 0, hints: 3, solved: {}, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } } };
  await page.addInitScript((s) => localStorage.setItem('knot-grid:save', s), JSON.stringify(seeded));
  await page.goto('./');
  await page.locator('[data-act=daily]').click();
  const box = await page.locator('.tile').first().boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
});

test('a wrong seal costs a flame and undo restores the board but not the flame', async ({ page }) => {
  await page.goto('./');
  const first = levels[0].levels[0];
  const wrong = first.zones.findIndex((z, c) => z >= 0 && !first.seals.includes(c) && Math.abs((c % 4) - (first.seals[0] % 4)) <= 1 && Math.abs(Math.floor(c / 4) - Math.floor(first.seals[0] / 4)) <= 1);
  await page.locator(`.tile[data-cell="${first.seals[0]}"]`).click();
  await page.locator(`.tile[data-cell="${wrong}"]`).click();
  await expect(page.locator('.flames-chip .fl.on')).toHaveCount(2);
  await page.locator('.tool[data-act=undo]:visible').click();
  await expect(page.locator(`.tile[data-cell="${wrong}"]`)).not.toHaveClass(/seal/);
  await expect(page.locator('.flames-chip .fl.on')).toHaveCount(2);
});

test('progress survives a reload', async ({ page }) => {
  await page.goto('./');
  await solve(page, 0, 0);
  await expect(page.locator('.sheet.solved')).toBeVisible();
  await page.reload();
  await expect(page.locator('.screen.home')).toBeVisible();
  await expect(page.locator('[data-act=continue]')).toContainText('2/10');
});

test('the game runs when storage is blocked', async ({ page }) => {
  const errors = watchConsole(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto('./');
  await solve(page, 0, 0);
  await expect(page.locator('.sheet.solved')).toBeVisible();
  await expectNoErrors(errors);
});
