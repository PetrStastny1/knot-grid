import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMBERS } from './campaign.ts';
import {
  HINT_PRICE,
  REWARD,
  START_HINTS,
  buyHint,
  chamberUnlocked,
  completeDaily,
  completeLevel,
  currentStreak,
  levelUnlocked,
  newProgress,
  nextLevel,
  spendHint,
} from './progress.ts';

const solveChamber = (p = newProgress(), chamber = 0, hinted = false) => {
  let progress = p;
  for (let level = 0; level < CHAMBERS[chamber].slots.length; level++) progress = completeLevel(progress, { chamber, level }, hinted).progress;
  return progress;
};

test('a first solve pays coins, a gold (no hint) solve pays a bonus, a replay pays nothing', () => {
  const first = completeLevel(newProgress(), { chamber: 0, level: 0 }, true);
  assert.equal(first.reward.coins, REWARD.solve);
  assert.equal(first.reward.gold, false);
  const upgrade = completeLevel(first.progress, { chamber: 0, level: 0 }, false);
  assert.equal(upgrade.reward.coins, REWARD.gold, 'solving again without a hint earns the gold edition');
  assert.equal(upgrade.progress.solved['antechamber/0'], true);
  const replay = completeLevel(upgrade.progress, { chamber: 0, level: 0 }, true);
  assert.equal(replay.reward.coins, 0);
  assert.equal(replay.progress.solved['antechamber/0'], true, 'gold is never lost');
});

test('levels unlock in order and completing a chamber gives its relic, a hint and coins once', () => {
  const p = newProgress();
  assert.ok(levelUnlocked(p, { chamber: 0, level: 0 }));
  assert.ok(!levelUnlocked(p, { chamber: 0, level: 1 }));
  assert.ok(!chamberUnlocked(p, 1));
  const done = solveChamber();
  assert.deepEqual(done.relics, [CHAMBERS[0].relic]);
  assert.equal(done.hints, START_HINTS + REWARD.chamberHints);
  assert.ok(chamberUnlocked(done, 1));
  assert.deepEqual(nextLevel(done), { chamber: 1, level: 0 });
  const again = completeLevel(done, { chamber: 0, level: 3 }, false);
  assert.equal(again.reward.relic, null);
});

test('the Grand Vault opens after four chambers', () => {
  const vault = CHAMBERS.findIndex((c) => c.largeBoard);
  let p = newProgress();
  for (let c = 0; c < 3; c++) p = solveChamber(p, c);
  assert.ok(!chamberUnlocked(p, vault));
  p = solveChamber(p, 3);
  assert.ok(chamberUnlocked(p, vault));
});

test('the daily streak grows on consecutive UTC days, resets after a gap and pays once per day', () => {
  let p = newProgress();
  for (const d of ['2027-01-01', '2027-01-02', '2027-01-03']) p = completeDaily(p, d, false).progress;
  assert.equal(p.daily.streak, 3);
  assert.ok(p.relics.includes('sparkles'), 'three days in a row earns the first streak relic');
  const twice = completeDaily(p, '2027-01-03', false);
  assert.equal(twice.reward.counted, false);
  assert.equal(twice.progress.coins, p.coins);
  assert.equal(currentStreak(p, '2027-01-04'), 3);
  assert.equal(currentStreak(p, '2027-01-05'), 0);
  const gap = completeDaily(p, '2027-01-05', true);
  assert.equal(gap.reward.streak, 1);
  assert.equal(gap.reward.coins, REWARD.daily);
  assert.equal(gap.progress.daily.best, 3);
});

test('hints are spent, bought for coins and never go negative', () => {
  let p = newProgress();
  for (let k = 0; k < START_HINTS; k++) p = spendHint(p) ?? assert.fail('hint available');
  assert.equal(spendHint(p), null);
  assert.equal(buyHint(p), null, 'not enough coins');
  const rich = buyHint({ ...p, coins: HINT_PRICE });
  assert.equal(rich?.coins, 0);
  assert.equal(rich?.hints, 1);
});
