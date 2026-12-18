import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMBERS } from './campaign.ts';
import {
  HINT_PRICE,
  REWARD,
  START_HINTS,
  flamesFor,
  chargeSlips,
  dailyUnlocked,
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

const solveChamber = (p = newProgress(), chamber = 0) => {
  let progress = p;
  for (let level = 0; level < CHAMBERS[chamber].slots.length; level++) progress = completeLevel(progress, { chamber, level }, 3).progress;
  return progress;
};

test('flames are a score: every slip costs one, down to none; a hint caps at two', () => {
  assert.equal(flamesFor(0, false), 3);
  assert.equal(flamesFor(1, false), 2);
  assert.equal(flamesFor(2, false), 1);
  assert.equal(flamesFor(3, false), 0);
  assert.equal(flamesFor(9, false), 0, 'trial taps keep costing after two mistakes');
  assert.equal(flamesFor(0, true), 2);
  assert.equal(flamesFor(2, true), 1);
});

test('a wrong seal costs one flame when it casts a shadow, and not again when taken back', () => {
  const solution = [1, 8];
  const s0 = { count: 0, charged: [] };
  const placed = chargeSlips(solution, new Set([1]), new Set([1, 5]), true, s0);
  assert.deepEqual(placed, { count: 1, charged: [5] });
  const removed = chargeSlips(solution, new Set([1, 5]), new Set([1]), false, placed);
  assert.deepEqual(removed, { count: 1, charged: [] });
});

test('a wrong seal the board does not expose still costs a flame when it leaves', () => {
  const solution = [1, 8];
  const quiet = chargeSlips(solution, new Set(), new Set([5]), false, { count: 0, charged: [] });
  assert.equal(quiet.count, 0, 'no flame is lost while the mistake stays hidden');
  assert.equal(chargeSlips(solution, new Set([5]), new Set(), false, quiet).count, 1);
});

test('placing and taking back the same wrong seal costs every time; correct seals never cost', () => {
  const solution = [1, 8];
  let s = { count: 0, charged: [] as number[] };
  for (let k = 0; k < 4; k++) {
    s = chargeSlips(solution, new Set(), new Set([5]), false, s);
    s = chargeSlips(solution, new Set([5]), new Set(), false, s);
  }
  assert.equal(s.count, 4);
  assert.equal(flamesFor(s.count, false), 0);
  const right = chargeSlips(solution, new Set([1]), new Set(), false, { count: 0, charged: [] });
  assert.equal(right.count, 0);
});

test('a clean solve with zero flames still counts, pays no flame coins and is not gold', () => {
  const r = completeLevel(newProgress(), { chamber: 0, level: 0 }, 0);
  assert.equal(r.reward.coins, REWARD.solve);
  assert.equal(r.progress.solved['antechamber/0'], 0);
  assert.ok(nextLevel(r.progress)!.level === 1);
});

test('the daily treasure opens after the first chamber, and stays open once played', () => {
  const p = newProgress();
  assert.ok(!dailyUnlocked(p));
  let partial = p;
  for (let level = 0; level < CHAMBERS[0].slots.length - 1; level++) partial = completeLevel(partial, { chamber: 0, level }, 3).progress;
  assert.ok(!dailyUnlocked(partial), 'not before the chamber is complete');
  assert.ok(dailyUnlocked(solveChamber()));
  assert.ok(dailyUnlocked({ ...p, daily: { last: '2026-12-01', streak: 1, best: 1, total: 1 } }), 'older saves that played it keep it');
});

test('a first solve pays coins plus flames, a better replay pays the difference, a worse one nothing', () => {
  const first = completeLevel(newProgress(), { chamber: 0, level: 0 }, 1);
  assert.equal(first.reward.coins, REWARD.solve + REWARD.flame);
  const upgrade = completeLevel(first.progress, { chamber: 0, level: 0 }, 3);
  assert.equal(upgrade.reward.coins, 2 * REWARD.flame);
  assert.equal(upgrade.progress.solved['antechamber/0'], 3);
  const replay = completeLevel(upgrade.progress, { chamber: 0, level: 0 }, 1);
  assert.equal(replay.reward.coins, 0);
  assert.equal(replay.progress.solved['antechamber/0'], 3, 'the best result is kept');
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
  const again = completeLevel(done, { chamber: 0, level: 3 }, 3);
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
  for (const d of ['2027-01-01', '2027-01-02', '2027-01-03']) p = completeDaily(p, d, 3).progress;
  assert.equal(p.daily.streak, 3);
  assert.ok(p.relics.includes('sparkles'), 'three days in a row earns the first streak relic');
  const twice = completeDaily(p, '2027-01-03', 3);
  assert.equal(twice.reward.counted, false);
  assert.equal(twice.progress.coins, p.coins);
  assert.equal(currentStreak(p, '2027-01-04'), 3);
  assert.equal(currentStreak(p, '2027-01-05'), 0);
  const gap = completeDaily(p, '2027-01-05', 1);
  assert.equal(gap.reward.streak, 1);
  assert.equal(gap.reward.coins, REWARD.daily + REWARD.dailyFlame);
  assert.equal(gap.progress.daily.best, 3);
});

test('an older daily date than the last claim pays nothing (clock set back, then restored)', () => {
  let p = completeDaily(newProgress(), '2027-01-03', 3).progress;
  const back = completeDaily(p, '2027-01-02', 3);
  assert.equal(back.reward.counted, false);
  assert.deepEqual(back.progress, p, 'the claim keeps its date, so restoring the clock cannot repeat days');
  p = back.progress;
  assert.equal(completeDaily(p, '2027-01-03', 3).reward.counted, false);
  assert.equal(completeDaily(p, '2027-01-04', 3).reward.streak, 2);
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
