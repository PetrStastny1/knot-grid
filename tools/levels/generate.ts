// Generates src/content/levels.json from the campaign recipe. Deterministic:
// the same recipe always yields the same levels. Run: npm run levels
// Chambers are cached per recipe, so a long run can be split and resumed:
//   node tools/levels/generate.ts 4 5   (only chambers 4 and 5, into the cache)
//   npm run levels                      (all chambers, cached ones reused)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CHAMBERS, type Slot } from '../../src/game/logic/campaign.ts';
import { createRng } from '../../src/game/logic/engine.ts';
import { type Puzzle, generateLesson, generatePuzzle, givenSeals, lightTree } from '../../src/game/logic/torchlight.ts';
import { givenBudget } from '../../src/game/logic/campaign.ts';
import { DAILY_POOLS, DAILY_POOL_SIZE, type DailyPool } from '../../src/game/logic/daily.ts';

/** Tiles no torch reaches on the empty board: the wordless first hint ("darkness = seal"). */
function initialDark(p: Puzzle): number {
  const lit = new Set(p.torches.flatMap((t) => lightTree(p.n, t, p.fixtures).map((node) => node.cell)));
  return p.zones.filter((z, c) => z >= 0 && !lit.has(c)).length;
}

const clues = (p: Puzzle) => p.torches.filter((t) => t.reach !== undefined).length;
const key = (p: Puzzle) => JSON.stringify([p.zones, p.torches, p.fixtures]);

function find(slot: Slot, seedBase: number, used: Set<string>, maxGiven: number, extra: (p: Puzzle) => boolean): Puzzle {
  for (let s = 0; s < 40000; s++) {
    const rng = createRng(seedBase + s);
    const p = slot.lesson ? generateLesson(slot.n, slot.lesson, rng) : generatePuzzle({ ...slot, maxGiven }, rng);
    if (!p || used.has(key(p))) continue;
    if (p.tier2 < slot.tier2[0] || p.tier2 > slot.tier2[1] || !extra(p)) continue;
    // Easy reach levels exist to teach the number, so they must show one.
    if (slot.reach !== false && slot.target === 'easy' && !p.fixtures.length && !p.altars.length && clues(p) === 0) continue;
    used.add(key(p));
    process.stderr.write(`  ${JSON.stringify(slot)} seed+${s}\n`);
    return p;
  }
  throw new Error(`No level for ${JSON.stringify(slot)}`);
}

const used = new Set<string>();
const cacheDir = new URL('../../node_modules/.cache/levels/', import.meta.url);
mkdirSync(cacheDir, { recursive: true });
const only = process.argv.slice(2).map(Number);
const recipeKey = (ci: number) => JSON.stringify([CHAMBERS[ci], givenBudget(5), givenBudget(6), givenBudget(7), givenBudget(8), generatePuzzle.toString().length]);

function buildChamber(ci: number): { id: string; levels: Puzzle[] } {
  const chamber = CHAMBERS[ci];
  const cache = new URL(`${ci}.json`, cacheDir);
  if (existsSync(cache)) {
    const hit = JSON.parse(readFileSync(cache, 'utf8')) as { key: string; levels: Puzzle[] };
    if (hit.key === recipeKey(ci)) {
      hit.levels.forEach((p) => used.add(key(p)));
      return { id: chamber.id, levels: hit.levels };
    }
  }
  process.stderr.write(`${chamber.id}\n`);
  const levels = chamber.slots.map((slot, si) => {
    // The three lessons: zones, then no touching (both without torches), then the light.
    // The light lesson shows one or two dark tiles (a dark tile must take the seal), not
    // all of them, so the player still has to read the beams.
    const tutorial = ci === 0 && si < 3;
    const lightLesson = (p: Puzzle) => !slot.lesson && initialDark(p) >= 1 && initialDark(p) <= 2 && p.torches.length <= 5;
    return find(slot, (ci + 1) * 1_000_000 + si * 20_000, used, tutorial ? Infinity : givenBudget(slot.n), (p) => (tutorial && !slot.lesson ? lightLesson(p) : true));
  });
  // Within a run of identical recipe slots, easier levels come first.
  const order = (p: Puzzle) => [p.tier2, clues(p), -initialDark(p)];
  const sorted: Puzzle[] = [];
  let start = 0;
  for (let i = 1; i <= levels.length; i++) {
    if (i < levels.length && JSON.stringify(chamber.slots[i]) === JSON.stringify(chamber.slots[start])) continue;
    const run = levels.slice(start, i);
    if (!(ci === 0 && start === 0))
      run.sort((a, b) => {
        const [x, y] = [order(a), order(b)];
        for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] - y[k];
        return 0;
      });
    sorted.push(...run);
    start = i;
  }
  writeFileSync(cache, JSON.stringify({ key: recipeKey(ci), levels: sorted }));
  return { id: chamber.id, levels: sorted };
}

/** A pool of daily treasures; ids 100+ in the cache and on the command line. */
function buildPool(pi: number): Puzzle[] {
  const spec: DailyPool = DAILY_POOLS[pi];
  const cache = new URL(`daily-${spec.id}.json`, cacheDir);
  const cacheKey = JSON.stringify([spec, DAILY_POOL_SIZE, generatePuzzle.toString().length]);
  if (existsSync(cache)) {
    const hit = JSON.parse(readFileSync(cache, 'utf8')) as { key: string; levels: Puzzle[] };
    if (hit.key === cacheKey) return hit.levels;
  }
  process.stderr.write(`daily ${spec.id}\n`);
  const seen = new Set<string>();
  const out: Puzzle[] = [];
  for (let s = 0; out.length < DAILY_POOL_SIZE; s++) {
    if (s > 200_000) throw new Error(`Daily pool ${spec.id} stays short`);
    const p = generatePuzzle(spec.options, createRng(50_000_000 + pi * 1_000_000 + s));
    if (!p || p.tier2 < spec.tier2[0] || p.tier2 > spec.tier2[1] || seen.has(key(p))) continue;
    seen.add(key(p));
    out.push(p);
  }
  writeFileSync(cache, JSON.stringify({ key: cacheKey, levels: out }));
  return out;
}

if (only.length) {
  for (const i of only) if (i >= 100) buildPool(i - 100);
  else buildChamber(i);
  process.exit(0);
}
const chambers = CHAMBERS.map((_, ci) => buildChamber(ci));
const pools = Object.fromEntries(DAILY_POOLS.map((spec, pi) => [spec.id, buildPool(pi)]));
writeFileSync(new URL('../../src/content/daily.json', import.meta.url), JSON.stringify({ pools }) + '\n');

writeFileSync(new URL('../../src/content/levels.json', import.meta.url), JSON.stringify({ chambers }) + '\n');
const tag = (p: Puzzle) => {
  const k = (kind: string) => p.fixtures.filter((f) => (kind === 'm' ? f.kind === '/' || f.kind === '\\' : f.kind === kind)).length;
  return `${p.n}${k('m') ? 'm' + k('m') : ''}${k('pillar') ? 'p' + k('pillar') : ''}${k('prism') ? 'z' + k('prism') : ''}${p.altars.length ? 'a' + p.altars.length : ''}${clues(p) ? '#' : ''}:${p.tier2}`;
};
for (const c of chambers) {
  const given = c.levels.reduce((k, p) => k + givenSeals(p).length, 0);
  const seals = c.levels.reduce((k, p) => k + p.seals.length, 0);
  console.log(c.id.padEnd(12), c.levels.map(tag).join(' '), ` given ${Math.round((100 * given) / seals)}%`);
}
