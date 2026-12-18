import { expect, test } from '@playwright/test';
import { expectNoErrors, levels, saveWith, seedSave, solve, watchConsole } from './helpers.ts';

test('home shows the daily treasure; it plays, pays and starts a streak', async ({ page }) => {
  const errors = watchConsole(page);
  const seeded = saveWith([0]);
  await seedSave(page, { ...seeded, progress: { ...seeded.progress, hints: 9 } });
  await page.goto('./');
  await expect(page.locator('.daily-card')).toContainText(/Treasure of the day/);
  await page.locator('[data-act=daily]').click();
  await expect(page.locator('.screen.play.is-daily')).toBeVisible();
  const hint = page.locator('.tool[data-act=hint]:visible');
  // As many hints as the board has seals (the treasure's size depends on the date).
  const seals = Math.sqrt(await page.locator('.tile').count());
  for (let k = 0; k < seals; k++) await hint.click();
  await expect(page.locator('.sheet.solved')).toBeVisible();
  await expect(page.locator('.streak-line')).toContainText('1');
  await expect(page.locator('[data-act=copy]')).toBeVisible();
  await page.locator('.solved-actions [data-act=home]').click();
  await expect(page.locator('.daily-card')).toContainText(/streak 1/);
  await expectNoErrors(errors);
});

test('a new player cannot open the daily treasure before the first chamber', async ({ page }) => {
  const errors = watchConsole(page);
  await seedSave(page, saveWith([]));
  await page.goto('./');
  const card = page.locator('.daily-card');
  await expect(card).toHaveClass(/locked/);
  await expect(card).toBeDisabled();
  await expect(card).toContainText(/Opens after the Antechamber/);
  await page.locator('[data-act=continue]').click();
  await expect(page.locator('.screen.play')).toBeVisible();
  await expectNoErrors(errors);
});

test('after the first chamber the treasure is a 6x6 with only numbers, no unseen elements', async ({ page }) => {
  await seedSave(page, saveWith([0]));
  await page.goto('./');
  await page.locator('[data-act=daily]').click();
  await expect(page.locator('.screen.play.is-daily')).toBeVisible();
  await expect(page.locator('.tile')).toHaveCount(36);
  await expect(page.locator('.tile.fixture')).toHaveCount(0);
  await expect(page.locator('.tile.altar')).toHaveCount(0);
  await expect(page.locator('.intro')).toHaveCount(0);
});

test('chambers, levels, relics and settings open and close', async ({ page }) => {
  const errors = watchConsole(page);
  await seedSave(page, saveWith([0, 1]));
  await page.goto('./');
  await page.locator('[data-act=chambers]').click();
  await expect(page.locator('.chamber')).toHaveCount(13);
  await expect(page.locator('.chamber[data-chamber="3"]')).toBeDisabled();
  await page.locator('.chamber[data-chamber="2"]').click();
  await expect(page.locator('.level')).toHaveCount(10);
  await page.locator('[data-act=close]').click();
  await page.locator('.bar [data-act=home]').click();
  await page.locator('[data-act=relics]').click();
  await expect(page.locator('.relic-card')).toHaveCount(17);
  await page.locator('.bar [data-act=home]').click();
  await page.locator('[data-act=settings]').click();
  await page.locator('[data-lang=cs]').click();
  await expect(page.locator('[data-act=continue]')).toContainText('Pokračovat');
  await expectNoErrors(errors);
});

test('a new element is introduced before its first level', async ({ page }) => {
  await seedSave(page, saveWith([0]));
  await page.goto('./');
  await page.locator('[data-act=chambers]').click();
  await page.locator('.chamber[data-chamber="1"]').click();
  // Level 12 (index 1 of chamber 2) is the first mirror level; unlock it by solving level 11.
  await page.locator('[data-level="0"]').click();
  await solve(page, 1, 0);
  await page.locator('[data-act=next]').click();
  await expect(page.locator('.sheet.intro')).toBeVisible();
  await page.locator('.sheet.intro [data-act=close]').click();
  await expect(page.locator('.tile.mirror')).toHaveCount(1);
});

test('completing a chamber reveals its relic and continues to the next chamber', async ({ page }) => {
  const save = saveWith([0]);
  delete (save.progress.solved as Record<string, number>)['antechamber/9'];
  await seedSave(page, save);
  await page.goto('./');
  await page.locator('[data-act=continue]').click();
  await solve(page, 0, 9);
  await expect(page.locator('.relic-reveal')).toBeVisible();
  await expect(page.locator('.sheet.solved')).toContainText('Ember amphora');
  await page.locator('[data-act=next]').click();
  await expect(page.locator('.bar .mid strong')).toContainText('Hall of Mirrors');
});

test('hints: a hint places a correct seal; without hints the shop sheet offers coins and a way out', async ({ page }) => {
  await seedSave(page, saveWith([], { progress: { coins: 100, hints: 1, solved: {}, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } } }));
  await page.goto('./');
  await page.locator('[data-act=continue]').click();
  await page.locator('.tool[data-act=hint]:visible').click();
  await expect(page.locator('.tile.seal')).toHaveCount(1);
  await page.locator('.tool[data-act=hint]:visible').click();
  await expect(page.locator('.sheet')).toContainText('Out of hints');
  await page.locator('[data-act=buy]').click();
  await expect(page.locator('.tile.seal')).toHaveCount(2);
});

test('a rewarded hint lands on the board it was asked on, or stays banked after leaving it', async ({ page }) => {
  const errors = watchConsole(page);
  const solved = { 'antechamber/0': 3, 'antechamber/1': 3, 'antechamber/2': 3 };
  await seedSave(page, saveWith([], { progress: { coins: 0, hints: 0, solved, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } } }));
  await page.goto('./?ads=1');
  await page.locator('[data-act=continue]').click();
  const hint = page.locator('.tool[data-act=hint]:visible');
  // Same board: the reward is used right away.
  await hint.click();
  await page.locator('[data-act=ad]').click();
  await expect(page.locator('.fake-ad')).toHaveCount(0);
  await expect(page.locator('.tile.seal')).toHaveCount(1);
  // Leaving while the ad runs: the new board stays untouched and the hint is banked.
  await hint.click();
  await page.locator('[data-act=ad]').click();
  await expect(page.locator('.fake-ad')).toBeVisible();
  await page.evaluate(() => {
    const click = (selector: string) => (document.querySelector(selector) as HTMLElement).click();
    click('.screen.play [data-act=home]');
    click('[data-act=chambers]');
    click('.chamber[data-chamber="0"]');
    click('.level[data-level="0"]');
  });
  await expect(page.locator('.fake-ad')).toHaveCount(0);
  await expect(page.locator('.screen.play')).toBeVisible();
  await expect(page.locator('.tile.seal')).toHaveCount(0);
  await expect(page.locator('[data-hints]:visible').first()).toHaveText('1');
  await expectNoErrors(errors);
});

test('desktop: the chamber progress panel counts the level just solved', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the side panel is desktop only');
  await page.goto('./');
  await expect(page.locator('[data-chamber-progress] .eyebrow')).toContainText('0/10');
  await solve(page, 0, 0);
  await expect(page.locator('[data-chamber-progress] .eyebrow')).toContainText('1/10');
  await expect(page.locator('[data-chamber-progress] .descent i').first()).toHaveClass(/gold/);
});

test('an altar shows how many of its two beams reach it', async ({ page }) => {
  await seedSave(page, saveWith([0, 1, 2, 3, 4, 5, 6, 7]));
  await page.goto('./');
  await page.locator('[data-act=chambers]').click();
  await page.locator('.chamber[data-chamber="8"]').click();
  await page.locator('[data-level="0"]').click();
  const altar = page.locator(`.tile[data-cell="${levels[8].levels[0].altars[0]}"]`);
  await expect(altar.locator('.altar-mark')).toBeVisible();
  await solve(page, 8, 0);
  await expect(altar).toHaveAttribute('data-beams', '2');
});
