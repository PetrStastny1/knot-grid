import { expect, test } from '@playwright/test';
import { type Puzzle, evaluate } from '../src/game/logic/torchlight.ts';
import historicalV1 from '../src/game/storage/fixtures/save-v1-4981457.json' with { type: 'json' };
import { expectNoErrors, levels, saveWith, seedSave, solve, watchConsole } from './helpers.ts';

test('a new player lands in lesson 1 with a one-line goal, a checklist and a hand on the first tap', async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto('./');
  await expect(page.locator('.board')).toBeVisible();
  await expect(page.locator('.screen.play.lesson')).toBeVisible();
  const first = levels[0].levels[0];
  await expect(page.locator('.goal-text')).toHaveText('Place one seal in every coloured zone.');
  await expect(page.locator('[data-check=zones]')).toContainText('Zones 0/3');
  await expect(page.locator('[data-check]')).toHaveCount(1);
  // No torches and no darkness in the zones lesson: nothing marks the answer.
  await expect(page.locator('.torch')).toHaveCount(0);
  await expect(page.locator('.tile.dark')).toHaveCount(0);
  await expect(page.locator('.board.teaching')).toBeVisible();
  await page.locator(`.tile[data-cell="${first.seals[0]}"]`).click();
  await expect(page.locator('[data-check=zones]')).toContainText('Zones 1/3');
  await expect(page.locator('.board.teaching')).toHaveCount(0);
  await page.locator(`.tile[data-cell="${first.seals[0]}"]`).click();
  const started = Date.now();
  await solve(page, 0, 0);
  await expect(page.locator('.sheet.solved')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(30_000);
  await expect(page.locator('.flames-big .fl.on')).toHaveCount(3);
  await page.locator('[data-act=next]').click();
  await expect(page.locator('.bar .mid span')).toContainText('2');
  await expect(page.locator('[data-check]')).toHaveCount(2);
  await solve(page, 0, 1);
  await page.locator('[data-act=next]').click();
  await expect(page.locator('[data-check=lit]')).toBeVisible();
  await expect(page.locator('.torch').first()).toBeVisible();
  await expectNoErrors(errors);
});

test('the zones lesson takes any seal per zone; lesson 2 flags touching seals', async ({ page }) => {
  await page.goto('./');
  const [l1, l2] = [levels[0].levels[0], levels[0].levels[1]];
  // The last tile of every zone, not the stored example.
  for (let z = 0; z <= Math.max(...l1.zones); z++) await page.locator(`.tile[data-cell="${l1.zones.lastIndexOf(z)}"]`).click();
  await expect(page.locator('.sheet.solved')).toBeVisible();
  await expect(page.locator('.flames-big .fl.on')).toHaveCount(3);
  await page.locator('[data-act=next]').click();
  const a = l2.seals[0];
  const touching = l2.zones.findIndex((z, c) => z >= 0 && z !== l2.zones[a] && Math.abs((c % 4) - (a % 4)) <= 1 && Math.abs(Math.floor(c / 4) - Math.floor(a / 4)) <= 1);
  await page.locator(`.tile[data-cell="${a}"]`).click();
  await page.locator(`.tile[data-cell="${touching}"]`).click();
  await expect(page.locator('[data-check=touch]')).toHaveClass(/bad/);
  await page.locator(`.tile[data-cell="${touching}"]`).click();
  for (const c of l2.seals.slice(1)) await page.locator(`.tile[data-cell="${c}"]`).click();
  // Trying in a lesson is free.
  await expect(page.locator('.flames-big .fl.on')).toHaveCount(3);
});

for (const width of [390, 360])
  test(`cells are at least 44 px on a 7x7 board (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 360 ? 740 : 844 });
    await seedSave(page, saveWith([0, 1]));
    await page.goto('./');
    await page.locator('[data-act=daily]').click();
    await expect(page.locator('.tile')).toHaveCount(49);
    const box = await page.locator('.tile').first().boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
  });

test('a wrong seal the board does not reveal still costs a flame when it is taken back', async ({ page }) => {
  // The first campaign level with a wrong tile whose seal breaks no visible rule.
  const quietTile = (p: Puzzle) =>
    p.zones.findIndex((z, c) => {
      if (z < 0 || p.seals.includes(c)) return false;
      const ev = evaluate(p, new Set([c]));
      return ev.clashing.size === 0 && ev.doomed.size === 0 && ev.torchState.every((s) => s !== 'under');
    });
  // The zones lesson has no wrong seal at all, so it is skipped.
  // The three lessons cost nothing for trying, so the search starts after them.
  const level = levels[0].levels.findIndex((p, i) => i >= 3 && quietTile(p as Puzzle) >= 0);
  expect(level).toBeGreaterThanOrEqual(0);
  const quiet = quietTile(levels[0].levels[level] as Puzzle);
  const seeded = saveWith([]);
  for (let l = 0; l < level; l++) (seeded.progress.solved as Record<string, number>)[`antechamber/${l}`] = 3;
  await seedSave(page, seeded);
  await page.goto('./');
  await page.locator('[data-act=continue]').click();
  await expect(page.locator('.screen.play')).toBeVisible();
  if (await page.locator('.sheet.intro').isVisible()) await page.locator('.sheet.intro [data-act=close]').click();
  const tile = page.locator(`.tile[data-cell="${quiet}"]`);
  await tile.click();
  await expect(tile).toHaveClass(/seal/);
  await expect(page.locator('.flames-chip .fl.on')).toHaveCount(3);
  await tile.click();
  await expect(page.locator('.flames-chip .fl.on')).toHaveCount(2);
  // Trial and error keeps costing: no floor at one flame.
  for (let k = 0; k < 3; k++) {
    await tile.click();
    await tile.click();
  }
  await expect(page.locator('.flames-chip .fl.on')).toHaveCount(0);
  await solve(page, 0, level);
  await expect(page.locator('.sheet.solved')).toBeVisible();
  await expect(page.locator('.edition')).not.toHaveClass(/gold/);
  await expect(page.locator('.edition')).toContainText('4 slips');
});

test('a wrong seal costs a flame and undo restores the board but not the flame', async ({ page }) => {
  // After the three lessons (where trying is free) the first full level.
  const seeded = saveWith([]);
  for (let l = 0; l < 3; l++) (seeded.progress.solved as Record<string, number>)[`antechamber/${l}`] = 3;
  await seedSave(page, seeded);
  await page.goto('./');
  await page.locator('[data-act=continue]').click();
  const first = levels[0].levels[3];
  const n = first.n;
  const wrong = first.zones.findIndex((z, c) => z >= 0 && !first.seals.includes(c) && Math.abs((c % n) - (first.seals[0] % n)) <= 1 && Math.abs(Math.floor(c / n) - Math.floor(first.seals[0] / n)) <= 1);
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

test('a save from the first build (commit 4981457) keeps its progress and is backed up', async ({ page }) => {
  const errors = watchConsole(page);
  await seedSave(page, historicalV1);
  await page.goto('./');
  await expect(page.locator('[data-act=continue]')).toContainText('3/10');
  await expect(page.locator('[data-coins]:visible').first()).toContainText('310');
  expect(await page.evaluate(() => localStorage.getItem('knot-grid:save.backup'))).toBe(JSON.stringify(historicalV1));
  await expectNoErrors(errors);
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
