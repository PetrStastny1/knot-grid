import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyPools } from '../../content/levels.ts';
import { type Element, givenBudget } from './campaign.ts';
import { DAILY_POOLS, DAILY_POOL_SIZE, dailyPuzzle, dailyVariant, daysBetween, msUntilNextUtcDay, poolsFor, utcDateOf } from './daily.ts';
import { countPuzzleSolutions, elementsOf, evaluate, givenSeals, solveLogically, transformPuzzle } from './torchlight.ts';

const dateAt = (d: number) => utcDateOf(Date.parse('2027-01-01T00:00:00Z') + d * 86_400_000);
const STAGES: Element[][] = [['reach'], ['reach', 'mirror'], ['reach', 'mirror', 'pillar'], ['reach', 'mirror', 'pillar', 'prism'], ['reach', 'mirror', 'pillar', 'prism', 'altar']];

test('the UTC date decides the day, not the local clock', () => {
  assert.equal(utcDateOf(Date.parse('2027-01-10T23:59:59Z')), '2027-01-10');
  assert.equal(utcDateOf(Date.parse('2027-01-11T00:00:00Z')), '2027-01-11');
  assert.equal(msUntilNextUtcDay(Date.parse('2027-01-10T23:59:00Z')), 60_000);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(daysBetween('2027-02-28', '2027-03-01'), 1);
});

test('every pool is full, and every pooled treasure has one solution, reachable by deduction, with few free answers', () => {
  for (const spec of DAILY_POOLS) {
    const list = dailyPools[spec.id];
    assert.equal(list?.length, DAILY_POOL_SIZE, spec.id);
    list.forEach((p, i) => {
      const where = `${spec.id} #${i}`;
      assert.equal(p.n, spec.options.n, where);
      assert.equal(countPuzzleSolutions(p, 3), 1, where);
      assert.ok(solveLogically(p).solved, where);
      assert.ok(p.tier2 >= spec.tier2[0] && p.tier2 <= spec.tier2[1], where);
      assert.ok(givenSeals(p).length <= givenBudget(p.n), `${where} gives away ${givenSeals(p).length}`);
      assert.ok(elementsOf(p).every((e) => e === 'reach' || spec.needs.includes(e)), where);
    });
  }
});

test('turned and mirrored treasures keep their single solution', () => {
  for (const spec of DAILY_POOLS) {
    const p = dailyPools[spec.id][0];
    for (let k = 0; k < 8; k++) {
      const q = transformPuzzle(p, k);
      assert.ok(evaluate(q, new Set(q.seals)).solved, `${spec.id} turn ${k}`);
      assert.equal(countPuzzleSolutions(q, 3), 1, `${spec.id} turn ${k}`);
      assert.equal(givenSeals(q).length, givenSeals(p).length, `${spec.id} turn ${k}`);
    }
  }
});

test('the treasure only uses elements the player has met, and grows with their progress', () => {
  for (let d = 0; d < 40; d++)
    for (const known of STAGES) {
      const p = dailyPuzzle(dateAt(d), known, dailyPools);
      const where = `${dateAt(d)} ${dailyVariant(known)}`;
      assert.ok(elementsOf(p).every((e) => known.includes(e)), `${where}: ${elementsOf(p)}`);
      assert.equal(p.n, known.includes('mirror') ? 7 : 6, where);
      if (!known.includes('pillar')) assert.ok(p.tier2 <= 2, `${where}: a lighter treasure first`);
      assert.ok(evaluate(p, new Set(p.seals)).solved, where);
    }
});

test('the same date and stage give the same treasure; dates differ; the variant names the stage', () => {
  const known: Element[] = ['reach', 'mirror', 'pillar'];
  assert.deepEqual(dailyPuzzle('2027-03-05', known, dailyPools), dailyPuzzle('2027-03-05', known, dailyPools));
  assert.notDeepEqual(dailyPuzzle('2027-03-05', known, dailyPools).zones, dailyPuzzle('2027-03-06', known, dailyPools).zones);
  assert.equal(dailyVariant(['mirror', 'reach']), 'rm');
  assert.notEqual(dailyVariant(['reach', 'pillar']), dailyVariant(['reach', 'prism']));
  assert.ok(STAGES.every((k) => poolsFor(k).length > 0));
});
