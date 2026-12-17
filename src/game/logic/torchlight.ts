// The Torchlight rule: place one seal in every zone; seals never touch, not
// even diagonally; torches on the edge shine straight in and a seal stops the
// light; mirrors turn a beam by 90 degrees. Every tile that is not a seal or a
// mirror must stay lit. Some torches show their reach: how many tiles they light.
import {
  type Cell,
  type Constraint,
  type Rng,
  atMostOne,
  countSolutions,
  exactCount,
  lit,
  logicSolve,
} from './engine.ts';

export type Side = 'L' | 'R' | 'T' | 'B';
export type MirrorKind = '/' | '\\';

export interface Torch {
  side: Side;
  index: number;
  /** How many tiles this torch lights. Absent on plain torches. */
  reach?: number;
}

export interface Mirror {
  cell: number;
  kind: MirrorKind;
}

export interface Puzzle {
  n: number;
  /** Zone id per cell, -1 on mirrors. */
  zones: number[];
  torches: Torch[];
  mirrors: Mirror[];
  /** The seal cells of the only solution, one per zone, sorted. */
  seals: number[];
  /** One-step trial deductions the logic solver needed (0 = direct deductions only). */
  tier2: number;
}

const STEP: Record<Side, [number, number]> = { L: [1, 0], R: [-1, 0], T: [0, 1], B: [0, -1] };

function entry(n: number, side: Side, index: number): [number, number] {
  if (side === 'L') return [0, index];
  if (side === 'R') return [n - 1, index];
  if (side === 'T') return [index, 0];
  return [index, n - 1];
}

export interface BeamCell {
  cell: number;
  /** Direction the light travels through this cell. */
  dx: number;
  dy: number;
}

/**
 * Every cell the beam of a torch passes until it leaves the board, ignoring seals,
 * in travel order. Mirror cells are included so the view can draw the turn.
 */
export function tracePath(n: number, torch: Torch, mirrors: Mirror[]): BeamCell[] {
  const kindAt = new Map(mirrors.map((m) => [m.cell, m.kind]));
  let [x, y] = entry(n, torch.side, torch.index);
  let [dx, dy] = STEP[torch.side];
  const out: BeamCell[] = [];
  // A beam from the edge can never loop, but it may cross itself; the bound is a safety net for malformed data.
  for (let guard = 0; guard < 4 * n * n && x >= 0 && y >= 0 && x < n && y < n; guard++) {
    const cell = y * n + x;
    const kind = kindAt.get(cell);
    if (kind === '/') [dx, dy] = [-dy, -dx];
    if (kind === '\\') [dx, dy] = [dy, dx];
    out.push({ cell, dx, dy });
    x += dx;
    y += dy;
  }
  return out;
}

/** The tiles a torch can light, in order, without mirrors and without repeats. */
export function beamTiles(n: number, torch: Torch, mirrors: Mirror[]): number[] {
  const mirrorCells = new Set(mirrors.map((m) => m.cell));
  const seen = new Set<number>();
  const out: number[] = [];
  for (const { cell } of tracePath(n, torch, mirrors)) {
    if (mirrorCells.has(cell) || seen.has(cell)) continue;
    seen.add(cell);
    out.push(cell);
  }
  return out;
}

/** How many tiles the torch lights for a given seal layout. */
export function reachOf(tiles: number[], sealed: (cell: number) => boolean): number {
  const stop = tiles.findIndex(sealed);
  return stop < 0 ? tiles.length : stop;
}

export function constraintsFor(p: Pick<Puzzle, 'n' | 'zones' | 'torches' | 'mirrors'>): Constraint[] {
  const { n, zones, torches, mirrors } = p;
  const cons: Constraint[] = [];
  const zoneCount = Math.max(...zones) + 1;
  for (let z = 0; z < zoneCount; z++) cons.push(exactCount(zones.flatMap((id, c) => (id === z ? [c] : [])), 1));
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) cons.push(atMostOne([y * n + x, y * n + x + 1, (y + 1) * n + x, (y + 1) * n + x + 1]));
  for (const m of mirrors) cons.push({ cells: [m.cell], patterns: [Uint8Array.of(0)] });
  const tilesPerTorch = torches.map((t) => beamTiles(n, t, mirrors));
  for (let c = 0; c < n * n; c++) {
    if (zones[c] < 0) continue;
    const paths: number[][] = [];
    for (const tiles of tilesPerTorch) {
      const at = tiles.indexOf(c);
      if (at >= 0) paths.push(tiles.slice(0, at));
    }
    cons.push(lit(c, paths));
  }
  torches.forEach((t, i) => {
    if (t.reach === undefined) return;
    const tiles = tilesPerTorch[i];
    const cells = tiles.slice(0, Math.min(tiles.length, t.reach + 1));
    const pattern = new Uint8Array(cells.length);
    if (t.reach < tiles.length) pattern[t.reach] = 1;
    cons.push({ cells, patterns: [pattern] });
  });
  return cons;
}

export function countPuzzleSolutions(p: Puzzle, limit = 2): number {
  return countSolutions(p.n * p.n, constraintsFor(p), limit);
}

export function solveLogically(p: Puzzle, given?: Cell[]) {
  return logicSolve(p.n * p.n, constraintsFor(p), given);
}

// ---------------------------------------------------------------------------
// Board evaluation for play

export interface Evaluation {
  /** Tiles reached by at least one beam. */
  lit: boolean[];
  /** Non-seal, non-mirror tiles no beam reaches. */
  dark: boolean[];
  /** Seals that break a rule (share a zone or touch another seal). */
  clashing: Set<number>;
  /** Per torch: undefined without a reach number, else 'under' | 'exact' | 'over' for the lit count. */
  torchState: ('under' | 'exact' | 'over' | undefined)[];
  /** Zones that hold exactly one seal. */
  sealedZones: Set<number>;
  solved: boolean;
}

export function evaluate(p: Puzzle, sealCells: ReadonlySet<number>): Evaluation {
  const { n, zones, torches, mirrors } = p;
  const lit = new Array<boolean>(n * n).fill(false);
  const sealed = (c: number) => sealCells.has(c);
  const torchState = torches.map((t) => {
    const tiles = beamTiles(n, t, mirrors);
    const reach = reachOf(tiles, sealed);
    for (let k = 0; k < reach; k++) lit[tiles[k]] = true;
    if (t.reach === undefined) return undefined;
    return reach < t.reach ? 'under' : reach === t.reach ? 'exact' : 'over';
  });
  const clashing = new Set<number>();
  const perZone = new Map<number, number[]>();
  for (const c of sealCells) perZone.set(zones[c], [...(perZone.get(zones[c]) ?? []), c]);
  for (const cells of perZone.values()) if (cells.length > 1) cells.forEach((c) => clashing.add(c));
  for (const c of sealCells) {
    const x = c % n;
    const y = Math.floor(c / n);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if ((dx || dy) && xx >= 0 && yy >= 0 && xx < n && yy < n && sealCells.has(yy * n + xx)) clashing.add(c);
      }
  }
  const dark = lit.map((l, c) => !l && zones[c] >= 0 && !sealCells.has(c));
  const sealedZones = new Set([...perZone].filter(([, cells]) => cells.length === 1).map(([z]) => z));
  const zoneCount = Math.max(...zones) + 1;
  const solved =
    clashing.size === 0 && sealedZones.size === zoneCount && !dark.includes(true) && torchState.every((s) => s === undefined || s === 'exact');
  return { lit, dark, clashing, torchState, sealedZones, solved };
}

// ---------------------------------------------------------------------------
// Generation

export interface GenerateOptions {
  n: number;
  /** 'easy' keeps the puzzle solvable by direct deductions only. */
  target: 'easy' | 'hard';
  mirrors?: number;
}

function placeMirrors(n: number, count: number, rng: Rng): Mirror[] {
  const out: Mirror[] = [];
  const taken = new Set<number>();
  for (const c of rng.shuffle([...Array(n * n).keys()])) {
    if (out.length === count) break;
    const x = c % n;
    const y = Math.floor(c / n);
    // Keep mirrors off the rim and apart so every zone can grow around them.
    if (x === 0 || y === 0 || x === n - 1 || y === n - 1) continue;
    if ([...taken].some((o) => Math.abs((o % n) - x) <= 1 && Math.abs(Math.floor(o / n) - y) <= 1)) continue;
    taken.add(c);
    out.push({ cell: c, kind: rng.int(2) ? '/' : '\\' });
  }
  return out.length === count ? out : [];
}

function placeSeals(n: number, blockedCells: Set<number>, rng: Rng): number[] | null {
  const seals: number[] = [];
  const blocked = new Uint8Array(n * n);
  blockedCells.forEach((c) => (blocked[c] = 1));
  for (const c of rng.shuffle([...Array(n * n).keys()])) {
    if (seals.length === n) break;
    if (blocked[c]) continue;
    seals.push(c);
    const x = c % n;
    const y = Math.floor(c / n);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < n && yy < n) blocked[yy * n + xx] = 1;
      }
  }
  return seals.length === n ? seals.sort((a, b) => a - b) : null;
}

function growZones(n: number, seals: number[], mirrorCells: Set<number>, rng: Rng): number[] | null {
  const zones = new Array<number>(n * n).fill(-1);
  seals.forEach((c, z) => (zones[c] = z));
  let left = n * n - seals.length - mirrorCells.size;
  let stalls = 0;
  while (left > 0) {
    if (stalls > 50 * n) return null;
    const z = rng.int(seals.length);
    const frontier: number[] = [];
    zones.forEach((id, c) => {
      if (id !== z) return;
      const x = c % n;
      const y = Math.floor(c / n);
      for (const [xx, yy] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        const o = yy * n + xx;
        if (xx >= 0 && yy >= 0 && xx < n && yy < n && zones[o] === -1 && !mirrorCells.has(o)) frontier.push(o);
      }
    });
    if (!frontier.length) {
      stalls++;
      continue;
    }
    stalls = 0;
    zones[frontier[rng.int(frontier.length)]] = z;
    left--;
  }
  return zones;
}

export function generatePuzzle({ n, target, mirrors: mirrorCount = 0 }: GenerateOptions, rng: Rng): Puzzle | null {
  const mirrors = mirrorCount ? placeMirrors(n, mirrorCount, rng) : [];
  if (mirrors.length !== mirrorCount) return null;
  const mirrorCells = new Set(mirrors.map((m) => m.cell));
  const seals = placeSeals(n, mirrorCells, rng);
  if (!seals) return null;
  const zones = growZones(n, seals, mirrorCells, rng);
  if (!zones) return null;
  const sealSet = new Set(seals);
  const sealed = (c: number) => sealSet.has(c);
  const base = { n, zones, mirrors };
  const allLit = (ts: Torch[]) => {
    const lit = new Set<number>();
    for (const t of ts) {
      const tiles = beamTiles(n, t, mirrors);
      tiles.slice(0, reachOf(tiles, sealed)).forEach((c) => lit.add(c));
    }
    return zones.every((z, c) => z < 0 || sealed(c) || lit.has(c));
  };
  let torches: Torch[] = [];
  for (const side of ['L', 'R', 'T', 'B'] as Side[]) for (let i = 0; i < n; i++) torches.push({ side, index: i });
  if (!allLit(torches)) return null;
  // Every torch we remove adds darkness pressure, which is information.
  for (const t of rng.shuffle([...torches])) {
    const fewer = torches.filter((x) => x !== t);
    if (allLit(fewer)) torches = fewer;
  }
  // Mirrors mean nothing to the player unless at least one remaining beam turns on one.
  if (mirrors.length) {
    const turned = new Set(torches.flatMap((t) => tracePath(n, t, mirrors).map((b) => b.cell)).filter((c) => mirrorCells.has(c)));
    if (turned.size < mirrors.length) return null;
  }
  const reach = (t: Torch) => reachOf(beamTiles(n, t, mirrors), sealed);
  const solve = (ts: Torch[]) => logicSolve(n * n, constraintsFor({ ...base, torches: ts }));
  const good = (ts: Torch[]) => {
    const r = solve(ts);
    return r.solved && (target === 'hard' || r.tier2Steps === 0);
  };
  for (const i of rng.shuffle([...torches.keys()])) {
    if (good(torches)) break;
    torches = torches.map((t, k) => (k === i ? { ...t, reach: reach(t) } : t));
  }
  if (!good(torches)) return null;
  for (const i of rng.shuffle([...torches.keys()])) {
    if (torches[i].reach === undefined) continue;
    const fewer = torches.map((t, k) => (k === i ? { side: t.side, index: t.index } : t));
    if (good(fewer)) torches = fewer;
  }
  const order: Side[] = ['T', 'R', 'B', 'L'];
  torches.sort((a, b) => order.indexOf(a.side) - order.indexOf(b.side) || a.index - b.index);
  return { ...base, torches, seals, tier2: solve(torches).tier2Steps };
}
