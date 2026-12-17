// Rule 2 "Span": every row and every column holds exactly two knots joined by a
// rope; an edge number is the rope's length (tiles strictly between the knots).
// Knots never sit side by side (orthogonally).
import { type PatternConstraint, type Rng, atMostOne, countSolutions, exactCount, logicSolve } from '../engine/patterns';

export interface SpanClue {
  axis: 'row' | 'col';
  index: number;
  gap: number;
}
export interface SpanPuzzle {
  rule: 'span';
  n: number;
  clues: SpanClue[];
  solution: number[];
  tier2: number;
}

const line = (n: number, axis: 'row' | 'col', i: number) =>
  [...Array(n).keys()].map((k) => (axis === 'row' ? i * n + k : k * n + i));

export function spanConstraints(n: number, clues: SpanClue[]): PatternConstraint[] {
  const cons: PatternConstraint[] = [];
  for (let i = 0; i < n; i++) {
    cons.push(exactCount(line(n, 'row', i), 2));
    cons.push(exactCount(line(n, 'col', i), 2));
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (x + 1 < n) cons.push(atMostOne([y * n + x, y * n + x + 1]));
      if (y + 1 < n) cons.push(atMostOne([y * n + x, (y + 1) * n + x]));
    }
  for (const c of clues) {
    const patterns: Uint8Array[] = [];
    for (let a = 0; a + c.gap + 1 < n; a++) {
      const p = new Uint8Array(n);
      p[a] = 1;
      p[a + c.gap + 1] = 1;
      patterns.push(p);
    }
    cons.push({ cells: line(n, c.axis, c.index), patterns });
  }
  return cons;
}

function randomSolution(n: number, rng: Rng): number[] | null {
  // Search for a 2-per-line placement with no touching knots.
  const grid = new Array<number>(n * n).fill(0);
  const colCount = new Array<number>(n).fill(0);
  const ok = (y: number, x: number) => {
    return y === 0 || !grid[(y - 1) * n + x];
  };
  let budget = 20000;
  const rec = (y: number): boolean => {
    if (--budget < 0) return false;
    if (y === n) return colCount.every((c) => c === 2);
    const pairs: [number, number][] = [];
    for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b++) pairs.push([a, b]);
    for (const [a, b] of rng.shuffle(pairs)) {
      if (colCount[a] >= 2 || colCount[b] >= 2 || !ok(y, a) || !ok(y, b)) continue;
      grid[y * n + a] = grid[y * n + b] = 1;
      colCount[a]++;
      colCount[b]++;
      const left = n - y - 1;
      if (colCount.every((c) => 2 - c <= left) && rec(y + 1)) return true;
      grid[y * n + a] = grid[y * n + b] = 0;
      colCount[a]--;
      colCount[b]--;
    }
    return false;
  };
  return rec(0) ? grid : null;
}

export function generateSpan(n: number, rng: Rng, target: 'easy' | 'hard'): SpanPuzzle | null {
  const solution = randomSolution(n, rng);
  if (!solution) return null;
  let clues: SpanClue[] = [];
  for (const axis of ['row', 'col'] as const)
    for (let i = 0; i < n; i++) {
      const cells = line(n, axis, i).filter((c) => solution[c]);
      const [a, b] = cells.map((c) => (axis === 'row' ? c % n : Math.floor(c / n)));
      clues.push({ axis, index: i, gap: b - a - 1 });
    }
  if (!logicSolve(n * n, spanConstraints(n, clues)).solved) return null;
  for (const c of rng.shuffle([...clues])) {
    const fewer = clues.filter((x) => x !== c);
    const res = logicSolve(n * n, spanConstraints(n, fewer));
    if (!res.solved) continue;
    if (target === 'easy' && res.tier2Steps > 0) continue;
    clues = fewer;
  }
  const res = logicSolve(n * n, spanConstraints(n, clues));
  return { rule: 'span', n, clues, solution, tier2: res.tier2Steps };
}

export function verifySpan(p: SpanPuzzle): number {
  return countSolutions(p.n * p.n, spanConstraints(p.n, p.clues));
}
