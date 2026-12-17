// Rule 1 "Torchlight": place one seal in every zone; seals never touch (not
// even diagonally); torches on the edge shine straight in and a seal stops the
// light. Every tile that is not a seal must stay lit by at least one torch.
import {
  type Constraint,
  type Rng,
  atMostOne,
  countSolutions,
  exactCount,
  lit,
  logicSolve,
} from '../engine/patterns';

export type Side = 'L' | 'R' | 'T' | 'B';
export interface Torch {
  side: Side;
  index: number;
  /** Optional: how many tiles this torch lights (n = whole line). */
  value?: number;
}
export interface BeamPuzzle {
  rule: 'beam';
  n: number;
  regions: number[];
  torches: Torch[];
  solution: number[];
  tier2: number;
}

export function lineFrom(n: number, side: Side, index: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    if (side === 'L') out.push(index * n + k);
    if (side === 'R') out.push(index * n + (n - 1 - k));
    if (side === 'T') out.push(k * n + index);
    if (side === 'B') out.push((n - 1 - k) * n + index);
  }
  return out;
}

/** For each torch reaching `cell`, the cells between the torch and `cell`. */
function pathsTo(n: number, cell: number, torches: Torch[]): number[][] {
  const y = Math.floor(cell / n);
  const x = cell % n;
  const out: number[][] = [];
  for (const t of torches) {
    const onLine = t.side === 'L' || t.side === 'R' ? t.index === y : t.index === x;
    if (!onLine) continue;
    const line = lineFrom(n, t.side, t.index);
    out.push(line.slice(0, line.indexOf(cell)));
  }
  return out;
}

export function beamConstraints(n: number, regions: number[], torches: Torch[]): Constraint[] {
  const cons: Constraint[] = [];
  for (let r = 0; r < n; r++) cons.push(exactCount(regions.flatMap((id, i) => (id === r ? [i] : [])), 1));
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) cons.push(atMostOne([y * n + x, y * n + x + 1, (y + 1) * n + x, (y + 1) * n + x + 1]));
  for (let c = 0; c < n * n; c++) cons.push(lit(c, pathsTo(n, c, torches)));
  for (const t of torches) {
    if (t.value === undefined) continue;
    const cells = lineFrom(n, t.side, t.index).slice(0, Math.min(n, t.value + 1));
    const p = new Uint8Array(cells.length);
    if (t.value < n) p[t.value] = 1;
    cons.push({ cells, patterns: [p] });
  }
  return cons;
}

/** Which tiles are lit for a given seal layout (seals are never lit). */
export function litMap(n: number, seals: number[], torches: Torch[]): boolean[] {
  const out = new Array<boolean>(n * n).fill(false);
  for (const t of torches)
    for (const c of lineFrom(n, t.side, t.index)) {
      if (seals[c]) break;
      out[c] = true;
    }
  return out;
}

function placeSeals(n: number, rng: Rng): number[] | null {
  const seals: number[] = [];
  const blocked = new Uint8Array(n * n);
  for (const c of rng.shuffle([...Array(n * n).keys()])) {
    if (seals.length === n) break;
    if (blocked[c]) continue;
    seals.push(c);
    const y = Math.floor(c / n);
    const x = c % n;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy;
        const xx = x + dx;
        if (yy >= 0 && yy < n && xx >= 0 && xx < n) blocked[yy * n + xx] = 1;
      }
  }
  return seals.length === n ? seals : null;
}

function growRegions(n: number, seals: number[], rng: Rng): number[] {
  const regions = new Array<number>(n * n).fill(-1);
  seals.forEach((c, r) => (regions[c] = r));
  let left = n * n - n;
  while (left > 0) {
    const r = rng.int(n);
    const frontier: number[] = [];
    regions.forEach((id, c) => {
      if (id !== r) return;
      const y = Math.floor(c / n);
      const x = c % n;
      for (const [yy, xx] of [
        [y - 1, x],
        [y + 1, x],
        [y, x - 1],
        [y, x + 1],
      ])
        if (yy >= 0 && yy < n && xx >= 0 && xx < n && regions[yy * n + xx] === -1) frontier.push(yy * n + xx);
    });
    if (!frontier.length) continue;
    regions[frontier[rng.int(frontier.length)]] = r;
    left--;
  }
  return regions;
}

export function generateBeam(n: number, rng: Rng, target: 'easy' | 'hard'): BeamPuzzle | null {
  const seals = placeSeals(n, rng);
  if (!seals) return null;
  const regions = growRegions(n, seals, rng);
  const solution = new Array<number>(n * n).fill(0);
  seals.forEach((c) => (solution[c] = 1));
  const allLit = (ts: Torch[]) => litMap(n, solution, ts).every((v, c) => v || solution[c] === 1);
  let torches: Torch[] = [];
  for (const side of ['L', 'R', 'T', 'B'] as Side[]) for (let i = 0; i < n; i++) torches.push({ side, index: i });
  if (!allLit(torches)) return null;
  // Fewer torches = more darkness pressure = more information. Remove torches
  // while the intended layout stays fully lit.
  const solve = (ts: Torch[]) => logicSolve(n * n, beamConstraints(n, regions, ts));
  for (const t of rng.shuffle([...torches])) {
    const fewer = torches.filter((x) => x !== t);
    if (allLit(fewer)) torches = fewer;
  }
  // Darkness alone rarely pins a 6x6+ layout; give some torches their reach.
  const reach = (t: Torch) => {
    const d = lineFrom(n, t.side, t.index).findIndex((c) => solution[c] === 1);
    return d < 0 ? n : d;
  };
  const good = (ts: Torch[]) => {
    const r = solve(ts);
    return r.solved && (target === 'hard' || r.tier2Steps === 0);
  };
  for (const i of rng.shuffle([...torches.keys()])) {
    if (good(torches)) break;
    torches = torches.map((t, k) => (k === i ? { ...t, value: reach(t) } : t));
  }
  if (!good(torches)) return null;
  for (const i of rng.shuffle([...torches.keys()])) {
    if (torches[i].value === undefined) continue;
    const fewer = torches.map((t, k) => (k === i ? { side: t.side, index: t.index } : t));
    if (good(fewer)) torches = fewer;
  }
  return { rule: 'beam', n, regions, torches, solution, tier2: solve(torches).tier2Steps };
}

export function verifyBeam(p: BeamPuzzle): number {
  return countSolutions(p.n * p.n, beamConstraints(p.n, p.regions, p.torches));
}
