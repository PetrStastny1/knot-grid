import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMBERS } from '../game/logic/campaign.ts';
import { countPuzzleSolutions, evaluate, solveLogically } from '../game/logic/torchlight.ts';
import { campaign } from './levels.ts';

test('the campaign has 120+ levels in the chamber order of the recipe', () => {
  assert.deepEqual(
    campaign.map((c) => c.id),
    CHAMBERS.map((c) => c.id),
  );
  const total = campaign.reduce((k, c) => k + c.levels.length, 0);
  assert.ok(total >= 120, `${total} levels`);
  campaign.forEach((c, i) => assert.equal(c.levels.length, CHAMBERS[i].slots.length));
});

test('every shipped level has exactly one solution, reachable by deduction', () => {
  for (const chamber of campaign)
    chamber.levels.forEach((p, i) => {
      const where = `${chamber.id} level ${i + 1}`;
      assert.equal(countPuzzleSolutions(p, 3), 1, where);
      assert.ok(solveLogically(p).solved, where);
      assert.ok(evaluate(p, new Set(p.seals)).solved, where);
    });
});

test('phone-sized chambers stay at 7x7 or less; the mirror arrives around level 30', () => {
  campaign.forEach((c, i) => {
    const max = Math.max(...c.levels.map((p) => p.n));
    assert.ok(CHAMBERS[i].largeBoard ? max === 8 : max <= 7, c.id);
  });
  const flat = campaign.filter((_, i) => !CHAMBERS[i].largeBoard).flatMap((c) => c.levels);
  const firstMirror = flat.findIndex((p) => p.mirrors.length > 0);
  assert.ok(firstMirror >= 28 && firstMirror <= 32, `first mirror at level ${firstMirror + 1}`);
});

test('the first level is a small board with no numbers', () => {
  const first = campaign[0].levels[0];
  assert.equal(first.n, 4);
  assert.ok(first.torches.every((t) => t.reach === undefined));
});
