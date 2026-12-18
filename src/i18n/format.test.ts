import assert from 'node:assert/strict';
import { test } from 'node:test';
import cs from './cs.json' with { type: 'json' };
import { format } from './format.ts';

test('Czech plural forms: 1 den, 2 dny, 5 dní', () => {
  assert.equal(format('cs', cs.streakDays, { n: 1 }), 'Série 1 den');
  assert.equal(format('cs', cs.streakDays, { n: 3 }), 'Série 3 dny');
  assert.equal(format('cs', cs.streakDays, { n: 5 }), 'Série 5 dní');
  assert.equal(format('cs', cs.moreRules, { n: 2 }), '+2 pravidla');
});

test('English plural forms and plain values', () => {
  assert.equal(format('en', '{slips} {slips:slip|slips}', { slips: 1 }), '1 slip');
  assert.equal(format('en', '{slips} {slips:slip|slips}', { slips: 4 }), '4 slips');
});
