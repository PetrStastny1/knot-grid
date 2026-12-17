import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from './engine.ts';
import { type Puzzle, beamTiles, countPuzzleSolutions, evaluate, generatePuzzle, solveLogically, tracePath } from './torchlight.ts';

test('a beam turns on mirrors: "/" sends a rightward beam up, "\\" sends it down', () => {
  const up = tracePath(4, { side: 'L', index: 2 }, [{ cell: 2 * 4 + 1, kind: '/' }]).map((b) => b.cell);
  assert.deepEqual(up, [8, 9, 5, 1]);
  const down = tracePath(4, { side: 'L', index: 1 }, [{ cell: 1 * 4 + 2, kind: '\\' }]).map((b) => b.cell);
  assert.deepEqual(down, [4, 5, 6, 10, 14]);
  assert.deepEqual(beamTiles(4, { side: 'L', index: 1 }, [{ cell: 6, kind: '\\' }]), [4, 5, 10, 14]);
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
  mirrors: [],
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
});

test('generated puzzles have exactly one solution, found without guessing', () => {
  for (const [n, mirrors] of [
    [4, 0],
    [5, 1],
    [6, 2],
    [7, 2],
  ]) {
    let made = 0;
    for (let s = 0; made < 5 && s < 200; s++) {
      const p = generatePuzzle({ n, target: 'hard', mirrors }, createRng(s * 31 + n));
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
