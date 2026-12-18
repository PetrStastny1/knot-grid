// Binary-cell constraint engine shared by the cell-placement rules.
// A constraint is a list of cells plus every allowed 0/1 pattern over them.
// Tier 1 = generalised arc consistency over patterns; tier 2 = one-level trial
// (assume a value, run tier 1, eliminate on contradiction).

export type Cell = -1 | 0 | 1;

export interface PatternConstraint {
  cells: number[];
  patterns: Uint8Array[];
}

/** "Tile `target` is a seal, or at least `need` of `paths` are free of seals." */
export interface LitConstraint {
  kind: 'lit';
  target: number;
  paths: number[][];
  need: number;
  cells: number[];
}

export type Constraint = PatternConstraint | LitConstraint;

export function lit(target: number, paths: number[][], need = 1): LitConstraint {
  return { kind: 'lit', target, paths, need, cells: [target, ...new Set(paths.flat())] };
}

/** Returns cells it fixed, or null on contradiction. */
function propagateLit(state: Cell[], c: LitConstraint): number[] | null {
  const t = state[c.target];
  if (t === 1) return [];
  const open = c.paths.filter((p) => p.every((x) => state[x] !== 1));
  if (open.length < c.need) {
    if (t === 0) return null;
    state[c.target] = 1;
    return [c.target];
  }
  if (t === 0 && open.length === c.need) {
    const fixed = [...new Set(open.flat())].filter((x) => state[x] === -1);
    fixed.forEach((x) => (state[x] = 0));
    return fixed;
  }
  return [];
}

export interface Rng {
  next(): number;
  int(n: number): number;
  shuffle<T>(a: T[]): T[];
}

export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n: number) => Math.floor(next() * n);
  const shuffle = <T>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return { next, int, shuffle };
}

export function exactCount(cells: number[], k: number): PatternConstraint {
  const patterns: Uint8Array[] = [];
  const m = cells.length;
  const rec = (i: number, left: number, cur: number[]) => {
    if (left < 0 || m - i < left) return;
    if (i === m) {
      patterns.push(Uint8Array.from(cur));
      return;
    }
    cur.push(1);
    rec(i + 1, left - 1, cur);
    cur.pop();
    cur.push(0);
    rec(i + 1, left, cur);
    cur.pop();
  };
  rec(0, k, []);
  return { cells, patterns };
}

export function atMostOne(cells: number[]): PatternConstraint {
  const patterns = [new Uint8Array(cells.length)];
  cells.forEach((_, i) => {
    const p = new Uint8Array(cells.length);
    p[i] = 1;
    patterns.push(p);
  });
  return { cells, patterns };
}

/** Tier 1. Mutates state. Returns false on contradiction. */
export function propagate(state: Cell[], cons: Constraint[]): boolean {
  const byCell: number[][] = state.map(() => []);
  cons.forEach((c, i) => c.cells.forEach((cell) => byCell[cell].push(i)));
  const queue = cons.map((_, i) => i);
  const queued = new Uint8Array(cons.length).fill(1);
  while (queue.length) {
    const ci = queue.pop()!;
    queued[ci] = 0;
    const c = cons[ci];
    if ('kind' in c) {
      const fixed = propagateLit(state, c);
      if (!fixed) return false;
      for (const cell of fixed)
        for (const other of byCell[cell])
          if (!queued[other]) {
            queued[other] = 1;
            queue.push(other);
          }
      continue;
    }
    let first: Uint8Array | null = null;
    const agree = new Uint8Array(c.cells.length).fill(1);
    let any = false;
    for (const p of c.patterns) {
      let ok = true;
      for (let k = 0; k < c.cells.length; k++) {
        const v = state[c.cells[k]];
        if (v !== -1 && v !== p[k]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      any = true;
      if (!first) first = p;
      else for (let k = 0; k < c.cells.length; k++) if (p[k] !== first[k]) agree[k] = 0;
    }
    if (!any || !first) return false;
    for (let k = 0; k < c.cells.length; k++) {
      const cell = c.cells[k];
      if (agree[k] && state[cell] === -1) {
        state[cell] = first[k] as Cell;
        for (const other of byCell[cell]) {
          if (!queued[other]) {
            queued[other] = 1;
            queue.push(other);
          }
        }
      }
    }
  }
  return true;
}

export interface LogicResult {
  solved: boolean;
  tier2Steps: number;
  state: Cell[];
}

/** Human-style solve: tier 1 to fixpoint, then single trials. No guessing. */
export function logicSolve(size: number, cons: Constraint[], given?: Cell[]): LogicResult {
  const state: Cell[] = given ? [...given] : Array.from<Cell>({ length: size }).fill(-1);
  if (!propagate(state, cons)) return { solved: false, tier2Steps: 0, state };
  let tier2Steps = 0;
  for (;;) {
    if (!state.includes(-1)) return { solved: true, tier2Steps, state };
    let progressed = false;
    for (let i = 0; i < size && !progressed; i++) {
      if (state[i] !== -1) continue;
      for (const v of [1, 0] as Cell[]) {
        const trial = [...state];
        trial[i] = v;
        if (!propagate(trial, cons)) {
          state[i] = (1 - v) as Cell;
          if (!propagate(state, cons)) return { solved: false, tier2Steps, state };
          tier2Steps++;
          progressed = true;
          break;
        }
      }
    }
    if (!progressed) return { solved: false, tier2Steps, state };
  }
}

/** Counts solutions up to `limit` by search with propagation. */
export function countSolutions(size: number, cons: Constraint[], limit = 2): number {
  let count = 0;
  const rec = (state: Cell[]) => {
    if (count >= limit) return;
    if (!propagate(state, cons)) return;
    const i = state.indexOf(-1);
    if (i < 0) {
      count++;
      return;
    }
    for (const v of [1, 0] as Cell[]) {
      const next = [...state];
      next[i] = v;
      rec(next);
    }
  };
  rec(Array.from<Cell>({ length: size }).fill(-1));
  return count;
}
