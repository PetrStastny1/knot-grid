import { expect, test } from '@playwright/test';
import { levels } from './helpers.ts';

test('desktop: the board is fully playable with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard controls are a desktop feature');
  await page.goto('./');
  await page.locator('.tile').first().focus();
  const n = levels[0].levels[0].n;
  let at = 0;
  for (const target of levels[0].levels[0].seals) {
    const [tx, ty] = [target % n, Math.floor(target / n)];
    const [x, y] = [at % n, Math.floor(at / n)];
    for (let k = 0; k < Math.abs(tx - x); k++) await page.keyboard.press(tx > x ? 'ArrowRight' : 'ArrowLeft');
    for (let k = 0; k < Math.abs(ty - y); k++) await page.keyboard.press(ty > y ? 'ArrowDown' : 'ArrowUp');
    await page.keyboard.press('Space');
    at = target;
  }
  await expect(page.locator('.sheet.solved')).toBeVisible();
});

test('desktop: keyboard help is shown', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('./');
  await expect(page.locator('.kbd')).toBeVisible();
});
