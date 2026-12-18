import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMBERS, givenBudget } from '../game/logic/campaign.ts';
import { createRng } from '../game/logic/engine.ts';
import { type Puzzle, chainTiles, countPuzzleSolutions, evaluate, givenSeals, lightTree, solveLogically } from '../game/logic/torchlight.ts';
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
      // The zones lesson has no deduction to make: any seal in every zone wins.
      if (p.rules === 'zones') return assert.ok(evaluate(p, new Set(p.seals)).solved, where);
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
  assert.ok(flat.slice(0, 10).filter((p) => p.n <= 4).length <= 3, 'at most three lesson-sized levels');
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
  assert.equal(first.n, 3);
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

/**
 * An independent referee for the win: walks every beam itself instead of using evaluate().
 * A win needs one seal per zone, no touching (from lesson 2), every non-seal floor tile lit
 * by enough beams (from lesson 3; altars need two) and every torch number met.
 */
function referee(p: Puzzle, seals: ReadonlySet<number>): boolean {
  const { n } = p;
  const zoneCount = Math.max(...p.zones) + 1;
  for (let z = 0; z < zoneCount; z++) if ([...seals].filter((c) => p.zones[c] === z).length !== 1) return false;
  if ([...seals].some((c) => p.zones[c] < 0 || p.altars.includes(c))) return false;
  if (p.rules !== 'zones')
    for (const a of seals)
      for (const b of seals)
        if (a !== b && Math.abs((a % n) - (b % n)) <= 1 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1) return false;
  if (p.rules !== undefined) return true;
  const fixtures = new Set(p.fixtures.map((f) => f.cell));
  const light = Array.from<number>({ length: n * n }).fill(0);
  for (const t of p.torches) {
    const nodes = lightTree(n, t, p.fixtures);
    const blocked = nodes.map(() => false);
    const lit = new Set<number>();
    nodes.forEach((node, i) => {
      blocked[i] = (node.parent >= 0 && blocked[node.parent]) || seals.has(node.cell);
      if (!blocked[i] && !fixtures.has(node.cell)) lit.add(node.cell);
    });
    lit.forEach((c) => light[c]++);
    if (t.reach !== undefined) {
      const tiles = chainTiles(n, t, p.fixtures);
      const stop = tiles.findIndex((c) => seals.has(c));
      if ((stop < 0 ? tiles.length : stop) !== t.reach) return false;
    }
  }
  return p.zones.every((z, c) => z < 0 || seals.has(c) || light[c] >= (p.altars.includes(c) ? 2 : 1));
}

test('a win needs every rule really met: the game agrees with an independent referee', () => {
  const rng = createRng(7);
  for (const chamber of campaign)
    chamber.levels.forEach((p, i) => {
      const where = `${chamber.id} level ${i + 1}`;
      assert.ok(referee(p, new Set(p.seals)), `${where}: stored solution`);
      // Random layouts with one seal per zone, plus the solution with one seal moved.
      const zoneCells = Array.from({ length: Math.max(...p.zones) + 1 }, (_, z) => p.zones.flatMap((id, c) => (id === z && !p.altars.includes(c) ? [c] : [])));
      const layouts: Set<number>[] = [];
      for (let k = 0; k < 40; k++) layouts.push(new Set(zoneCells.map((cells) => cells[rng.int(cells.length)])));
      p.seals.forEach((s, k) => {
        const others = zoneCells[p.zones[s]].filter((c) => c !== s);
        if (others.length) layouts.push(new Set(p.seals.map((x, j) => (j === k ? others[rng.int(others.length)] : x))));
      });
      layouts.push(new Set(p.seals.slice(1)));
      for (const seals of layouts) assert.equal(evaluate(p, seals).solved, referee(p, seals), `${where}: ${[...seals]}`);
      // With the full rule the only win is the stored solution; a dark empty tile never passes.
      if (p.rules === undefined) for (const seals of layouts) if (referee(p, seals)) assert.deepEqual([...seals].sort((a, b) => a - b), p.seals, where);
    });
});

test('the lessons add one rule each and never give the answer away as dark markers', () => {
  const [l1, l2, l3] = campaign[0].levels;
  assert.equal(l1.rules, 'zones');
  assert.equal(l1.torches.length, 0);
  assert.equal(l2.rules, 'touch');
  assert.equal(l2.torches.length, 0);
  assert.equal(l3.rules, undefined);
  // On the empty light lesson at most half of the seals sit on dark tiles (the old lesson marked all four).
  const dark = evaluate(l3, new Set()).dark.filter(Boolean).length;
  assert.ok(dark >= 1 && dark <= l3.seals.length / 2, `${dark} dark tiles`);
  // The zones lesson takes any seal in every zone, even touching ones.
  const anyLayout = new Set(Array.from({ length: Math.max(...l1.zones) + 1 }, (_, z) => l1.zones.lastIndexOf(z)));
  assert.ok(evaluate(l1, anyLayout).solved);
});
