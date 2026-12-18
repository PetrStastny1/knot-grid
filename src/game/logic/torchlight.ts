// The light-and-seals rule: place one seal in every zone; seals never touch, not
// even diagonally; torches on the edge shine straight in and a seal stops the
// light. Every floor tile that is not a seal must stay lit.
// Fixtures add to it over the campaign: mirrors turn a beam by 90 degrees, a
// pillar stops it, a prism splits it into the two side directions. An altar is a
// floor tile that holds no seal and needs light from two beams. Some torches
// show their reach: how many tiles they light.
import type { Element } from './campaign.ts';
import { type Cell, type Constraint, type Rng, atMostOne, countSolutions, exactCount, lit, logicSolve } from './engine.ts';

export type Side = 'L' | 'R' | 'T' | 'B';
export type FixtureKind = '/' | '\\' | 'pillar' | 'prism';

export interface Torch {
  side: Side;
  index: number;
  /** How many tiles this torch lights. Absent on plain torches. */
  reach?: number;
}

export interface Fixture {
  cell: number;
  kind: FixtureKind;
}

export interface Puzzle {
  n: number;
  /** Zone id per cell, -1 on fixtures. */
  zones: number[];
  torches: Torch[];
  fixtures: Fixture[];
  /** Floor tiles that hold no seal and need two beams. */
  altars: number[];
  /** The seal cells of the only solution, one per zone, sorted. */
  seals: number[];
  /** One-step trial deductions the logic solver needed (0 = direct deductions only). */
  tier2: number;
  /**
   * The first lessons teach the rule in layers: 'zones' = only one seal per zone,
   * 'touch' = that plus seals never touch. Absent = the full rule with light.
   */
  rules?: LessonRules;
}

export type LessonRules = 'zones' | 'touch';

/** Whether seals may not touch on this board (every board but the first lesson). */
export const usesTouch = (p: Pick<Puzzle, 'rules'>) => p.rules !== 'zones';
/** Whether the light rule applies (every board after the first two lessons). */
export const usesLight = (p: Pick<Puzzle, 'rules'>) => p.rules === undefined;

const STEP: Record<Side, [number, number]> = { L: [1, 0], R: [-1, 0], T: [0, 1], B: [0, -1] };

function entry(n: number, side: Side, index: number): [number, number] {
  if (side === 'L') return [0, index];
  if (side === 'R') return [n - 1, index];
  if (side === 'T') return [index, 0];
  return [index, n - 1];
}

/** One visit of the light to a cell. */
export interface LightNode {
  cell: number;
  /** Direction the light travels when it enters the cell. */
  dx: number;
  dy: number;
  /** Index of the node the light came from, -1 at the torch. */
  parent: number;
}

/**
 * Every visit of a torch's light to a cell, ignoring seals, parents before children.
 * Fixture cells are included so the view can draw turns and splits; a pillar ends its branch.
 */
export function lightTree(n: number, torch: Torch, fixtures: readonly Fixture[]): LightNode[] {
  const kindAt = new Map(fixtures.map((f) => [f.cell, f.kind]));
  const nodes: LightNode[] = [];
  const seen = new Set<string>();
  const [sx, sy] = entry(n, torch.side, torch.index);
  const [sdx, sdy] = STEP[torch.side];
  const queue: [number, number, number, number, number][] = [[sx, sy, sdx, sdy, -1]];
  while (queue.length) {
    const [x0, y0, dx0, dy0, parent0] = queue.shift()!;
    let [x, y, dx, dy, parent] = [x0, y0, dx0, dy0, parent0];
    while (x >= 0 && y >= 0 && x < n && y < n) {
      const key = `${x},${y},${dx},${dy}`;
      // A ray that repeats a cell and direction would loop forever.
      if (seen.has(key)) break;
      seen.add(key);
      const cell = y * n + x;
      nodes.push({ cell, dx, dy, parent });
      parent = nodes.length - 1;
      const kind = kindAt.get(cell);
      if (kind === 'pillar') break;
      if (kind === '/') [dx, dy] = [-dy, -dx];
      if (kind === '\\') [dx, dy] = [dy, dx];
      if (kind === 'prism') {
        queue.push([x + dy, y + dx, dy, dx, parent], [x - dy, y - dx, -dy, -dx, parent]);
        break;
      }
      x += dx;
      y += dy;
    }
  }
  return nodes;
}

/** Floor cells between the torch and this node (exclusive), the ones a seal could block. */
export function pathTo(nodes: readonly LightNode[], index: number, isFixture: (cell: number) => boolean): number[] {
  const out: number[] = [];
  for (let k = nodes[index].parent; k >= 0; k = nodes[k].parent) if (!isFixture(nodes[k].cell)) out.push(nodes[k].cell);
  return out.reverse();
}

const splits = (nodes: readonly LightNode[], fixtures: readonly Fixture[]) => {
  const prisms = new Set(fixtures.filter((f) => f.kind === 'prism').map((f) => f.cell));
  return nodes.some((node) => prisms.has(node.cell));
};

/** The floor tiles a straight (prism-free) torch can light, in order, without repeats. */
export function chainTiles(n: number, torch: Torch, fixtures: readonly Fixture[]): number[] {
  const fixed = new Set(fixtures.map((f) => f.cell));
  const out: number[] = [];
  for (const { cell } of lightTree(n, torch, fixtures)) if (!fixed.has(cell) && !out.includes(cell)) out.push(cell);
  return out;
}

/** Whether a torch may carry a reach number: only straight beams that a seal really stops. */
export function canShowReach(n: number, torch: Torch, fixtures: readonly Fixture[]): boolean {
  return !splits(lightTree(n, torch, fixtures), fixtures);
}

/** Lit floor tiles of one torch for a seal layout. */
function litBy(n: number, torch: Torch, fixtures: readonly Fixture[], sealed: (c: number) => boolean): Set<number> {
  const nodes = lightTree(n, torch, fixtures);
  const blocked = new Uint8Array(nodes.length);
  const fixed = new Set(fixtures.map((f) => f.cell));
  const out = new Set<number>();
  nodes.forEach((node, i) => {
    if ((node.parent >= 0 && blocked[node.parent]) || sealed(node.cell)) {
      blocked[i] = 1;
      return;
    }
    if (!fixed.has(node.cell)) out.add(node.cell);
  });
  return out;
}

/** How many tiles a straight torch lights for a seal layout. */
export function reachOf(tiles: number[], sealed: (cell: number) => boolean): number {
  const stop = tiles.findIndex(sealed);
  return stop < 0 ? tiles.length : stop;
}

export function constraintsFor(p: Pick<Puzzle, 'n' | 'zones' | 'torches' | 'fixtures' | 'altars' | 'rules'>): Constraint[] {
  const { n, zones, torches, fixtures, altars } = p;
  const cons: Constraint[] = [];
  const zoneCount = Math.max(...zones) + 1;
  const fixed = new Set(fixtures.map((f) => f.cell));
  const isFixture = (c: number) => fixed.has(c);
  for (let z = 0; z < zoneCount; z++) cons.push(exactCount(zones.flatMap((id, c) => (id === z && !altars.includes(c) ? [c] : [])), 1));
  if (usesTouch(p))
    for (let y = 0; y < n - 1; y++)
      for (let x = 0; x < n - 1; x++) cons.push(atMostOne([y * n + x, y * n + x + 1, (y + 1) * n + x, (y + 1) * n + x + 1]));
  for (const c of [...fixed, ...altars]) cons.push({ cells: [c], patterns: [Uint8Array.of(0)] });
  if (!usesLight(p)) return cons;
  const paths: number[][][] = Array.from({ length: n * n }, () => []);
  for (const t of torches) {
    const nodes = lightTree(n, t, fixtures);
    nodes.forEach((node, i) => {
      if (!isFixture(node.cell)) paths[node.cell].push(pathTo(nodes, i, isFixture));
    });
  }
  for (let c = 0; c < n * n; c++) if (zones[c] >= 0) cons.push(lit(c, paths[c], altars.includes(c) ? 2 : 1));
  for (const t of torches) {
    if (t.reach === undefined) continue;
    const tiles = chainTiles(n, t, fixtures);
    const cells = tiles.slice(0, Math.min(tiles.length, t.reach + 1));
    const pattern = new Uint8Array(cells.length);
    if (t.reach < tiles.length) pattern[t.reach] = 1;
    cons.push({ cells, patterns: [pattern] });
  }
  return cons;
}

export function countPuzzleSolutions(p: Puzzle, limit = 2): number {
  return countSolutions(p.n * p.n, constraintsFor(p), limit);
}

export function solveLogically(p: Puzzle, given?: Cell[]) {
  return logicSolve(p.n * p.n, constraintsFor(p), given);
}

/** The campaign elements a puzzle uses (reach numbers and fixtures). */
export function elementsOf(p: Pick<Puzzle, 'torches' | 'fixtures' | 'altars'>): Element[] {
  const out: Element[] = [];
  if (p.torches.some((x) => x.reach !== undefined)) out.push('reach');
  if (p.fixtures.some((f) => f.kind === '/' || f.kind === '\\')) out.push('mirror');
  if (p.fixtures.some((f) => f.kind === 'pillar')) out.push('pillar');
  if (p.fixtures.some((f) => f.kind === 'prism')) out.push('prism');
  if (p.altars.length) out.push('altar');
  return out;
}

/**
 * One of the eight turns and mirror images of a puzzle (0 = unchanged). The rules do not
 * care about orientation, so the transformed puzzle keeps its single solution.
 */
export function transformPuzzle(p: Puzzle, k: number): Puzzle {
  const { n } = p;
  const flip = k >= 4;
  const turns = k % 4;
  const point = (x: number, y: number): [number, number] => {
    let [a, b] = flip ? [n - 1 - x, y] : [x, y];
    for (let r = 0; r < turns; r++) [a, b] = [n - 1 - b, a];
    return [a, b];
  };
  const dir = (dx: number, dy: number): [number, number] => {
    let [a, b] = flip ? [-dx, dy] : [dx, dy];
    for (let r = 0; r < turns; r++) [a, b] = [-b, a];
    return [a, b];
  };
  const cell = (c: number) => {
    const [x, y] = point(c % n, Math.floor(c / n));
    return y * n + x;
  };
  const zones = Array.from<number>({ length: n * n });
  p.zones.forEach((z, c) => (zones[cell(c)] = z));
  // Every turn or flip swaps the two mirror diagonals once.
  const swap = (turns + (flip ? 1 : 0)) % 2 === 1;
  const fixtures = p.fixtures
    .map((f) => ({ cell: cell(f.cell), kind: swap && f.kind === '/' ? '\\' : swap && f.kind === '\\' ? '/' : f.kind }) as Fixture)
    .sort((a, b) => a.cell - b.cell);
  const order: Side[] = ['T', 'R', 'B', 'L'];
  const torches = p.torches
    .map((t) => {
      const [x0, y0] = entry(n, t.side, t.index);
      const [x, y] = point(x0, y0);
      const [dx, dy] = dir(...STEP[t.side]);
      const side: Side = dx === 1 ? 'L' : dx === -1 ? 'R' : dy === 1 ? 'T' : 'B';
      const moved: Torch = { side, index: side === 'L' || side === 'R' ? y : x };
      if (t.reach !== undefined) moved.reach = t.reach;
      return moved;
    })
    .sort((a, b) => order.indexOf(a.side) - order.indexOf(b.side) || a.index - b.index);
  const sorted = (cells: number[]) => cells.map(cell).sort((a, b) => a - b);
  return { n, zones, torches, fixtures, altars: sorted(p.altars), seals: sorted(p.seals), tier2: p.tier2 };
}

// ---------------------------------------------------------------------------
// Board evaluation for play

export interface Evaluation {
  /** Beams reaching each tile. */
  light: number[];
  /** Floor tiles that hold no seal and have less light than they need. */
  dark: boolean[];
  /** Seals that break a rule (share a zone, touch another seal, or stand on an altar). */
  clashing: Set<number>;
  /** Per torch: undefined without a reach number, else how the lit count compares. */
  torchState: ('under' | 'exact' | 'over' | undefined)[];
  /** Seals that touch another seal (part of `clashing`). */
  touching: Set<number>;
  /** Zones that hold two or more seals. */
  crowdedZones: Set<number>;
  /** Zones that hold exactly one seal. */
  sealedZones: Set<number>;
  /** Dark tiles that can no longer take a seal: a sure sign of a wrong seal. */
  doomed: Set<number>;
  solved: boolean;
}

export function evaluate(p: Puzzle, sealCells: ReadonlySet<number>): Evaluation {
  const { n, zones, torches, fixtures, altars } = p;
  const light = Array.from<number>({ length: n * n }).fill(0);
  const sealed = (c: number) => sealCells.has(c);
  const torchState = torches.map((t) => {
    litBy(n, t, fixtures, sealed).forEach((c) => light[c]++);
    if (t.reach === undefined) return undefined;
    const reach = reachOf(chainTiles(n, t, fixtures), sealed);
    return reach < t.reach ? 'under' : reach === t.reach ? 'exact' : 'over';
  });
  const near = (a: number, b: number) => Math.abs((a % n) - (b % n)) <= 1 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1;
  const clashing = new Set<number>();
  const perZone = new Map<number, number[]>();
  for (const c of sealCells) perZone.set(zones[c], [...(perZone.get(zones[c]) ?? []), c]);
  for (const cells of perZone.values()) if (cells.length > 1) cells.forEach((c) => clashing.add(c));
  const touching = new Set<number>();
  for (const c of sealCells) {
    if (altars.includes(c)) clashing.add(c);
    if (usesTouch(p)) for (const o of sealCells) if (o !== c && near(o, c)) touching.add(c);
  }
  touching.forEach((c) => clashing.add(c));
  const need = (c: number) => (altars.includes(c) ? 2 : 1);
  const dark = light.map((l, c) => usesLight(p) && zones[c] >= 0 && !sealCells.has(c) && l < need(c));
  const doomed = new Set<number>();
  dark.forEach((d, c) => {
    if (!d) return;
    if (altars.includes(c) || perZone.has(zones[c]) || [...sealCells].some((s) => near(s, c))) doomed.add(c);
  });
  const sealedZones = new Set([...perZone].filter(([, cells]) => cells.length === 1).map(([z]) => z));
  const zoneCount = Math.max(...zones) + 1;
  const solved =
    clashing.size === 0 && sealedZones.size === zoneCount && !dark.includes(true) && torchState.every((s) => s === undefined || s === 'exact');
  const crowdedZones = new Set([...perZone].filter(([, cells]) => cells.length > 1).map(([z]) => z));
  return { light, dark, clashing, touching, crowdedZones, torchState, sealedZones, doomed, solved };
}

// ---------------------------------------------------------------------------
// Generation

export interface GenerateOptions {
  n: number;
  /** 'easy' keeps the puzzle solvable by direct deductions only. */
  target: 'easy' | 'hard';
  mirrors?: number;
  pillars?: number;
  prisms?: number;
  altars?: number;
  /** Allow torches with reach numbers. */
  reach?: boolean;
  /**
   * Most seals the opening board may give away: seals on tiles no torch reaches plus
   * seals a reach number pins down directly. Unlimited when absent.
   */
  maxGiven?: number;
}

/**
 * Seals the player gets without any deduction: tiles that are dark on the empty board
 * (only a seal can be there) and the tile right after a numbered torch's lit run.
 */
export function givenSeals(p: Pick<Puzzle, 'n' | 'zones' | 'torches' | 'fixtures' | 'seals'>): number[] {
  const solution = new Set(p.seals);
  const reached = new Set(p.torches.flatMap((t) => lightTree(p.n, t, p.fixtures).map((node) => node.cell)));
  const out = new Set(p.seals.filter((c) => !reached.has(c)));
  for (const t of p.torches) {
    if (t.reach === undefined) continue;
    const cell = chainTiles(p.n, t, p.fixtures)[t.reach];
    if (cell !== undefined && solution.has(cell)) out.add(cell);
  }
  return [...out].sort((a, b) => a - b);
}

function placeFixtures(n: number, kinds: FixtureKind[], rng: Rng): Fixture[] {
  const out: Fixture[] = [];
  for (const c of rng.shuffle([...Array(n * n).keys()])) {
    if (out.length === kinds.length) break;
    const x = c % n;
    const y = Math.floor(c / n);
    // Keep fixtures off the rim and apart so every zone can grow around them.
    if (x === 0 || y === 0 || x === n - 1 || y === n - 1) continue;
    if (out.some((o) => Math.abs((o.cell % n) - x) <= 1 && Math.abs(Math.floor(o.cell / n) - y) <= 1)) continue;
    out.push({ cell: c, kind: kinds[out.length] });
  }
  return out.length === kinds.length ? out : [];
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

function growZones(n: number, seals: number[], fixed: Set<number>, rng: Rng): number[] | null {
  const zones = Array.from<number>({ length: n * n }).fill(-1);
  seals.forEach((c, z) => (zones[c] = z));
  let left = n * n - seals.length - fixed.size;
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
        if (xx >= 0 && yy >= 0 && xx < n && yy < n && zones[o] === -1 && !fixed.has(o)) frontier.push(o);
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

export function generatePuzzle(o: GenerateOptions, rng: Rng): Puzzle | null {
  const { n, target, mirrors = 0, pillars = 0, prisms = 0, altars: altarCount = 0, reach: allowReach = true, maxGiven = Infinity } = o;
  const kinds: FixtureKind[] = [
    ...Array.from({ length: mirrors }, (): FixtureKind => (rng.int(2) ? '/' : '\\')),
    ...Array.from({ length: pillars }, (): FixtureKind => 'pillar'),
    ...Array.from({ length: prisms }, (): FixtureKind => 'prism'),
  ];
  const fixtures = kinds.length ? placeFixtures(n, kinds, rng) : [];
  if (fixtures.length !== kinds.length) return null;
  const fixed = new Set(fixtures.map((f) => f.cell));
  const seals = placeSeals(n, fixed, rng);
  if (!seals) return null;
  const zones = growZones(n, seals, fixed, rng);
  if (!zones) return null;
  const sealSet = new Set(seals);
  const sealed = (c: number) => sealSet.has(c);
  let torches: Torch[] = [];
  for (const side of ['L', 'R', 'T', 'B'] as Side[]) for (let i = 0; i < n; i++) torches.push({ side, index: i });
  const lightCount = (ts: Torch[]) => {
    const light = Array.from<number>({ length: n * n }).fill(0);
    for (const t of ts) litBy(n, t, fixtures, sealed).forEach((c) => light[c]++);
    return light;
  };
  // Altars go where the full set of torches gives two beams.
  const full = lightCount(torches);
  const altars = rng
    .shuffle(zones.flatMap((z, c) => (z >= 0 && !sealed(c) && full[c] >= 2 ? [c] : [])))
    .slice(0, altarCount)
    .sort((a, b) => a - b);
  if (altars.length !== altarCount) return null;
  const allLit = (ts: Torch[]) => {
    const light = lightCount(ts);
    return zones.every((z, c) => z < 0 || sealed(c) || light[c] >= (altars.includes(c) ? 2 : 1));
  };
  if (!allLit(torches)) return null;
  // Every torch we remove adds darkness pressure, which is information. (A seal that no
  // torch reaches at all is a free answer; maxGiven below keeps those few.)
  for (const t of rng.shuffle([...torches])) {
    const fewer = torches.filter((x) => x !== t);
    if (allLit(fewer)) torches = fewer;
  }
  // Numbers only add free answers, so too many unreached seals already rule the layout out.
  const reached = new Set(torches.flatMap((t) => lightTree(n, t, fixtures).map((node) => node.cell)));
  if (seals.filter((c) => !reached.has(c)).length > maxGiven) return null;
  // A fixture means nothing to the player unless a remaining beam reaches it.
  if (fixtures.length) {
    const touched = new Set(torches.flatMap((t) => lightTree(n, t, fixtures).map((b) => b.cell)));
    if (fixtures.some((f) => !touched.has(f.cell))) return null;
  }
  const base = { n, zones, fixtures, altars };
  const reachValue = (t: Torch) => reachOf(chainTiles(n, t, fixtures), sealed);
  // A number is only worth showing when a seal really stops the beam.
  const numberable = (t: Torch) => allowReach && canShowReach(n, t, fixtures) && reachValue(t) < chainTiles(n, t, fixtures).length;
  const solve = (ts: Torch[]) => logicSolve(n * n, constraintsFor({ ...base, torches: ts }));
  const good = (ts: Torch[]) => {
    const r = solve(ts);
    return r.solved && (target === 'hard' || r.tier2Steps === 0);
  };
  for (const i of rng.shuffle([...torches.keys()])) {
    if (good(torches)) break;
    if (numberable(torches[i])) torches = torches.map((t, k) => (k === i ? { ...t, reach: reachValue(t) } : t));
  }
  if (!good(torches)) return null;
  for (const i of rng.shuffle([...torches.keys()])) {
    if (torches[i].reach === undefined) continue;
    const fewer = torches.map((t, k) => (k === i ? { side: t.side, index: t.index } : t));
    if (good(fewer)) torches = fewer;
  }
  // Too many free answers (unreached seals plus numbers) leave too little to deduce.
  if (givenSeals({ n, zones, torches, fixtures, seals }).length > maxGiven) return null;
  const order: Side[] = ['T', 'R', 'B', 'L'];
  torches.sort((a, b) => order.indexOf(a.side) - order.indexOf(b.side) || a.index - b.index);
  return { ...base, torches, seals, tier2: solve(torches).tier2Steps };
}

/**
 * A lesson board without torches. 'zones' teaches only "one seal per zone", so any
 * layout with one seal in every zone wins and the stored seals are just one example.
 * 'touch' adds "never touching" and must have exactly one solution, found without guessing.
 */
export function generateLesson(n: number, rules: LessonRules, rng: Rng): Puzzle | null {
  const seals = placeSeals(n, new Set(), rng);
  if (!seals) return null;
  const zones = growZones(n, seals, new Set(), rng);
  if (!zones) return null;
  const p: Puzzle = { n, zones, torches: [], fixtures: [], altars: [], seals, tier2: 0, rules };
  if (rules === 'zones') return p;
  if (countPuzzleSolutions(p) !== 1) return null;
  const r = solveLogically(p);
  return r.solved ? { ...p, tier2: r.tier2Steps } : null;
}

/** Floor cells where a seal is never a mistake on its own: every tile in the zones lesson, else the solution. */
export function rightCells(p: Puzzle): number[] {
  return p.rules === 'zones' ? p.zones.flatMap((z, c) => (z >= 0 ? [c] : [])) : p.seals;
}
