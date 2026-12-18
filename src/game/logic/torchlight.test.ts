import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from './engine.ts';
import { type Puzzle, chainTiles, countPuzzleSolutions, evaluate, generatePuzzle, lightTree, solveLogically } from './torchlight.ts';

test('a beam turns on mirrors: "/" sends a rightward beam up, "\\" sends it down', () => {
  const up = lightTree(4, { side: 'L', index: 2 }, [{ cell: 2 * 4 + 1, kind: '/' }]).map((b) => b.cell);
  assert.deepEqual(up, [8, 9, 5, 1]);
  const down = lightTree(4, { side: 'L', index: 1 }, [{ cell: 1 * 4 + 2, kind: '\\' }]).map((b) => b.cell);
  assert.deepEqual(down, [4, 5, 6, 10, 14]);
  assert.deepEqual(chainTiles(4, { side: 'L', index: 1 }, [{ cell: 6, kind: '\\' }]), [4, 5, 10, 14]);
});

test('a pillar stops the light and a prism splits it to both sides', () => {
  assert.deepEqual(lightTree(4, { side: 'L', index: 1 }, [{ cell: 6, kind: 'pillar' }]).map((b) => b.cell), [4, 5, 6]);
  const split = lightTree(5, { side: 'T', index: 2 }, [{ cell: 12, kind: 'prism' }]);
  assert.deepEqual(new Set(split.map((b) => b.cell)), new Set([2, 7, 12, 13, 14, 11, 10]));
});

test('an altar needs two beams and never takes a seal', () => {
  const p: Puzzle = {
    n: 4,
    zones: [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3],
    torches: [{ side: 'L', index: 1 }, { side: 'T', index: 1 }],
    fixtures: [],
    altars: [5],
    seals: [],
    tier2: 0,
  };
  assert.equal(evaluate(p, new Set()).dark[5], false, 'two beams cross on the altar');
  assert.equal(evaluate(p, new Set([1])).dark[5], true, 'one beam is not enough');
  assert.ok(evaluate(p, new Set([5])).clashing.has(5));
});

// 4x4, zones by quadrant rows: one seal per row-zone at 1, 7, 8, 14 does not touch.
const tiny: Puzzle = {
  n: 4,
  zones: [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3],
  torches: [
    { side: 'L', index: 0 },
    { side: 'R', index: 0 },
    { side: 'T', index: 0 },
    { side: 'T', index: 2 },
    { side: 'T', index: 3, reach: 1 },
  ],
  fixtures: [],
  altars: [],
  seals: [1, 7, 8, 14],
  tier2: 0,
};

test('evaluate reports darkness, clashes, torch reach and the solved state', () => {
  const empty = evaluate(tiny, new Set());
  assert.equal(empty.solved, false);
  assert.equal(empty.torchState[4], 'over');
  const touching = evaluate(tiny, new Set([0, 5]));
  assert.deepEqual([...touching.clashing].sort(), [0, 5]);
  const sameZone = evaluate(tiny, new Set([0, 2]));
  assert.deepEqual([...sameZone.clashing].sort(), [0, 2]);
  const blocked = evaluate(tiny, new Set([4]));
  assert.equal(blocked.dark[4], false, 'a seal is never dark');
  assert.ok(evaluate(tiny, new Set([1, 6])).doomed.size > 0 || evaluate(tiny, new Set([1, 6])).clashing.size > 0);
});

test('generated puzzles have exactly one solution, found without guessing', () => {
  for (const extra of [{ n: 4 }, { n: 5, mirrors: 1 }, { n: 6, pillars: 1, prisms: 1 }, { n: 7, mirrors: 1, altars: 2 }]) {
    let made = 0;
    const n = extra.n;
    for (let s = 0; made < 5 && s < 400; s++) {
      const p = generatePuzzle({ target: 'hard', ...extra }, createRng(s * 31 + n));
      if (!p) continue;
      made++;
      assert.equal(countPuzzleSolutions(p), 1);
      const solved = solveLogically(p);
      assert.ok(solved.solved);
      const seals = new Set(p.seals);
      assert.ok(evaluate(p, seals).solved, 'the stored solution satisfies every rule');
      assert.deepEqual(solved.state.flatMap((v, c) => (v === 1 ? [c] : [])), p.seals);
    }
    assert.equal(made, 5, `generator produced puzzles for ${n}x${n}`);
  }
});
