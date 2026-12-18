import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMBERS, givenBudget } from '../game/logic/campaign.ts';
import { countPuzzleSolutions, evaluate, givenSeals, solveLogically } from '../game/logic/torchlight.ts';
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

test('phone-sized chambers stay at 7x7 or less; new elements arrive on schedule', () => {
  campaign.forEach((c, i) => {
    const max = Math.max(...c.levels.map((p) => p.n));
    assert.ok(CHAMBERS[i].largeBoard ? max === 8 : max <= 7, c.id);
  });
  const flat = campaign.filter((_, i) => !CHAMBERS[i].largeBoard).flatMap((c) => c.levels);
  const first = (has: (p: (typeof flat)[number]) => boolean) => flat.findIndex(has) + 1;
  assert.ok(flat.slice(0, 10).filter((p) => p.n === 4).length <= 3, 'at most three 4x4 levels');
  assert.ok(first((p) => p.tier2 >= 1) <= 10, 'a real deduction by level 10');
  const mirror = first((p) => p.fixtures.some((f) => f.kind === '/' || f.kind === '\\'));
  assert.ok(mirror >= 12 && mirror <= 15, `first mirror at level ${mirror}`);
  const pillar = first((p) => p.fixtures.some((f) => f.kind === 'pillar'));
  const prism = first((p) => p.fixtures.some((f) => f.kind === 'prism'));
  const altar = first((p) => p.altars.length > 0);
  for (const [a, b] of [[mirror, pillar], [pillar, prism], [prism, altar]]) assert.ok(b - a >= 15 && b - a <= 20, `${a} -> ${b}`);
});

test('the first level is a small board with no numbers', () => {
  const first = campaign[0].levels[0];
  assert.equal(first.n, 4);
  assert.ok(first.torches.every((t) => t.reach === undefined));
});

test('after the three lessons, most seals need a deduction: darkness and numbers give away at most 30%', () => {
  campaign.forEach((chamber, ci) =>
    chamber.levels.forEach((p, i) => {
      if (ci === 0 && i < 3) return;
      const given = givenSeals(p).length;
      assert.ok(given <= givenBudget(p.n), `${chamber.id} level ${i + 1} gives away ${given} of ${p.seals.length}`);
    }),
  );
});
