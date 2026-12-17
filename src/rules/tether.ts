// Rule 3 "Tether": every numbered peg casts one straight rope of exactly its
// number of tiles in one of four directions; ropes never cross pegs or each
// other, and together they cover every free tile.
import type { Rng } from '../engine/patterns';

export interface Peg {
  cell: number;
  /** 0 = hidden number ("?"): any length from 1 up. */
  len: number;
}
export interface TetherPuzzle {
  rule: 'tether';
  n: number;
  pegs: Peg[];
  solution: number[]; // direction per peg: 0 up, 1 right, 2 down, 3 left
  lengths: number[]; // true rope length per peg
  tier2: number;
}

export const DIRS: [number, number][] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

export function ropeCells(n: number, peg: Peg, dir: number, len = peg.len): number[] | null {
  const y0 = Math.floor(peg.cell / n);
  const x0 = peg.cell % n;
  const out: number[] = [];
  for (let k = 1; k <= len; k++) {
    const y = y0 + DIRS[dir][0] * k;
    const x = x0 + DIRS[dir][1] * k;
    if (y < 0 || y >= n || x < 0 || x >= n) return null;
    out.push(y * n + x);
  }
  return out;
}

interface Model {
  n: number;
  pegs: Peg[];
  options: { dir: number; len: number; cells: number[] }[][];
}

function buildModel(n: number, pegs: Peg[]): Model {
  const isPeg = new Set(pegs.map((p) => p.cell));
  const options = pegs.map((p) =>
    [0, 1, 2, 3].flatMap((dir) =>
      (p.len ? [p.len] : [...Array(n - 1).keys()].map((k) => k + 1)).flatMap((len) => {
        const cells = ropeCells(n, p, dir, len);
        return cells && !cells.some((c) => isPeg.has(c)) ? [{ dir, len, cells }] : [];
      }),
    ),
  );
  return { n, pegs, options };
}

type Domains = number[][]; // per peg: indices into model.options[peg]

function propagate(m: Model, dom: Domains): boolean {
  const isPeg = new Set(m.pegs.map((p) => p.cell));
  for (let changed = true; changed; ) {
    changed = false;
    const covered = new Map<number, number>();
    for (let p = 0; p < dom.length; p++) {
      if (dom[p].length === 0) return false;
      if (dom[p].length === 1)
        for (const c of m.options[p][dom[p][0]].cells) {
          if (covered.has(c)) return false;
          covered.set(c, p);
        }
    }
    for (let p = 0; p < dom.length; p++) {
      if (dom[p].length === 1) continue;
      const keep = dom[p].filter((o) => m.options[p][o].cells.every((c) => !covered.has(c)));
      if (keep.length !== dom[p].length) {
        dom[p] = keep;
        changed = true;
        if (!keep.length) return false;
      }
    }
    for (let c = 0; c < m.n * m.n; c++) {
      if (isPeg.has(c) || covered.has(c)) continue;
      const by = new Map<number, number[]>();
      for (let p = 0; p < dom.length; p++)
        for (const o of dom[p]) if (m.options[p][o].cells.includes(c)) by.set(p, [...(by.get(p) ?? []), o]);
      if (by.size === 0) return false;
      if (by.size === 1) {
        const [p, opts] = [...by.entries()][0];
        if (opts.length !== dom[p].length) {
          dom[p] = opts;
          changed = true;
        }
      }
    }
  }
  return true;
}

export function logicSolveTether(
  n: number,
  pegs: Peg[],
): { solved: boolean; tier2: number; dirs: number[]; lengths: number[] } {
  const m = buildModel(n, pegs);
  let dom: Domains = m.options.map((o) => o.map((_, i) => i));
  if (!propagate(m, dom)) return { solved: false, tier2: 0, dirs: [], lengths: [] };
  let tier2 = 0;
  for (;;) {
    if (dom.every((d) => d.length === 1))
      return {
        solved: true,
        tier2,
        dirs: dom.map((d, p) => m.options[p][d[0]].dir),
        lengths: dom.map((d, p) => m.options[p][d[0]].len),
      };
    let progressed = false;
    for (let p = 0; p < dom.length && !progressed; p++) {
      if (dom[p].length < 2) continue;
      for (const o of dom[p]) {
        const trial = dom.map((d) => [...d]);
        trial[p] = [o];
        if (!propagate(m, trial)) {
          dom[p] = dom[p].filter((x) => x !== o);
          if (!propagate(m, dom)) return { solved: false, tier2, dirs: [], lengths: [] };
          tier2++;
          progressed = true;
          break;
        }
      }
    }
    if (!progressed) return { solved: false, tier2, dirs: [], lengths: [] };
    dom = dom.map((d) => [...d]);
  }
}

export function countTether(n: number, pegs: Peg[], limit = 2): number {
  const m = buildModel(n, pegs);
  let count = 0;
  const rec = (dom: Domains) => {
    if (count >= limit || !propagate(m, dom)) return;
    const p = dom.findIndex((d) => d.length > 1);
    if (p < 0) {
      count++;
      return;
    }
    for (const o of dom[p]) {
      const next = dom.map((d) => [...d]);
      next[p] = [o];
      rec(next);
    }
  };
  rec(m.options.map((o) => o.map((_, i) => i)));
  return count;
}

function tile(n: number, rng: Rng, maxLen: number): Peg[] | null {
  const used = new Uint8Array(n * n);
  const pegs: Peg[] = [];
  const rec = (start: number): boolean => {
    let c = start;
    while (c < n * n && used[c]) c++;
    if (c === n * n) return true;
    const y = Math.floor(c / n);
    const x = c % n;
    const choices: [number, number][] = [];
    for (const dir of [1, 2])
      for (let L = 2; L <= maxLen + 1; L++) choices.push([dir, L]);
    for (const [dir, L] of rng.shuffle(choices)) {
      const cells: number[] = [];
      for (let k = 0; k < L; k++) {
        const yy = y + DIRS[dir][0] * k;
        const xx = x + DIRS[dir][1] * k;
        if (yy >= n || xx >= n || used[yy * n + xx]) break;
        cells.push(yy * n + xx);
      }
      if (cells.length !== L) continue;
      cells.forEach((cc) => (used[cc] = 1));
      const pegAtStart = rng.next() < 0.5;
      pegs.push({ cell: pegAtStart ? cells[0] : cells[L - 1], len: L - 1 });
      if (rec(c + 1)) return true;
      pegs.pop();
      cells.forEach((cc) => (used[cc] = 0));
    }
    return false;
  };
  return rec(0) ? pegs : null;
}

export function generateTether(n: number, rng: Rng, target: 'easy' | 'hard'): TetherPuzzle | null {
  const tiled = tile(n, rng, Math.min(n - 1, 5));
  if (!tiled) return null;
  let pegs: Peg[] = tiled;
  let res = logicSolveTether(n, pegs);
  if (!res.solved) return null;
  const lengths = res.lengths;
  if (target === 'hard') {
    // Hide numbers ("?") while the puzzle stays solvable by deduction.
    for (const i of rng.shuffle([...pegs.keys()])) {
      const fewer: Peg[] = pegs.map((p, k) => (k === i ? { ...p, len: 0 } : p));
      const r = logicSolveTether(n, fewer);
      if (r.solved) {
        pegs = fewer;
        res = r;
      }
    }
  }
  return { rule: 'tether', n, pegs, solution: res.dirs, lengths, tier2: res.tier2 };
}
