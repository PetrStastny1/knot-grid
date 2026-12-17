import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyPuzzle, daysBetween, msUntilNextUtcDay, utcDateOf } from './daily.ts';
import { countPuzzleSolutions, solveLogically } from './torchlight.ts';

test('the UTC date decides the day, not the local clock', () => {
  assert.equal(utcDateOf(Date.parse('2027-01-10T23:59:59Z')), '2027-01-10');
  assert.equal(utcDateOf(Date.parse('2027-01-11T00:00:00Z')), '2027-01-11');
  assert.equal(msUntilNextUtcDay(Date.parse('2027-01-10T23:59:00Z')), 60_000);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(daysBetween('2027-02-28', '2027-03-01'), 1);
});

test('the daily puzzle is the same for the same date and differs between dates', () => {
  const a = dailyPuzzle('2027-01-10');
  assert.deepEqual(dailyPuzzle('2027-01-10'), a);
  assert.notDeepEqual(dailyPuzzle('2027-01-11').zones, a.zones);
});

test('daily puzzles for 45 days each have exactly one solution', () => {
  for (let d = 0; d < 45; d++) {
    const date = utcDateOf(Date.parse('2027-01-01T00:00:00Z') + d * 86_400_000);
    const p = dailyPuzzle(date);
    assert.equal(p.n, 7, date);
    assert.equal(countPuzzleSolutions(p, 3), 1, date);
    assert.ok(solveLogically(p).solved, date);
  }
});
