import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaign } from '../../content/levels.ts';
import { nextHint } from './hint.ts';
import { evaluate } from './torchlight.ts';

test('hints remove a wrong seal first, then lead to the solution step by step', () => {
  for (const p of [campaign[0].levels[0], campaign[5].levels[4], campaign[11].levels[9]]) {
    const wrong = [...Array(p.n * p.n).keys()].find((c) => !p.seals.includes(c) && p.zones[c] >= 0)!;
    const seals = new Set([wrong]);
    assert.deepEqual(nextHint(p, seals), { kind: 'remove', cell: wrong });
    seals.clear();
    for (let k = 0; k < p.seals.length; k++) {
      const h = nextHint(p, seals);
      assert.equal(h?.kind, 'place');
      assert.ok(p.seals.includes(h!.cell));
      seals.add(h!.cell);
    }
    assert.ok(evaluate(p, seals).solved);
    assert.equal(nextHint(p, seals), null);
  }
});
