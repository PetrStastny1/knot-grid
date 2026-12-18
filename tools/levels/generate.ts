// Generates src/content/levels.json from the campaign recipe. Deterministic:
// the same recipe always yields the same levels. Run: npm run levels
import { writeFileSync } from 'node:fs';
import { CHAMBERS, type Slot } from '../../src/game/logic/campaign.ts';
import { createRng } from '../../src/game/logic/engine.ts';
import { type Puzzle, generatePuzzle, lightTree } from '../../src/game/logic/torchlight.ts';

/** Tiles no torch reaches on the empty board: the wordless first hint ("darkness = seal"). */
function initialDark(p: Puzzle): number {
  const lit = new Set(p.torches.flatMap((t) => lightTree(p.n, t, p.fixtures).map((node) => node.cell)));
  return p.zones.filter((z, c) => z >= 0 && !lit.has(c)).length;
}

const clues = (p: Puzzle) => p.torches.filter((t) => t.reach !== undefined).length;
const key = (p: Puzzle) => JSON.stringify([p.zones, p.torches, p.fixtures]);

function find(slot: Slot, seedBase: number, used: Set<string>, extra: (p: Puzzle) => boolean): Puzzle {
  for (let s = 0; s < 40000; s++) {
    const p = generatePuzzle(slot, createRng(seedBase + s));
    if (!p || used.has(key(p))) continue;
    if (p.tier2 < slot.tier2[0] || p.tier2 > slot.tier2[1] || !extra(p)) continue;
    // Easy reach levels exist to teach the number, so they must show one.
    if (slot.reach !== false && slot.target === 'easy' && !p.fixtures.length && !p.altars.length && clues(p) === 0) continue;
    used.add(key(p));
    return p;
  }
  throw new Error(`No level for ${JSON.stringify(slot)}`);
}

const used = new Set<string>();
const chambers = CHAMBERS.map((chamber, ci) => {
  const levels = chamber.slots.map((slot, si) => {
    // The first three levels teach without words: darkness shows where seals go.
    const tutorial = ci === 0 && si < 3;
    return find(slot, (ci + 1) * 1_000_000 + si * 20_000, used, (p) => (tutorial ? initialDark(p) >= 4 - si && p.torches.length <= 4 + si : true));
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
  return { id: chamber.id, levels: sorted };
});

writeFileSync(new URL('../../src/content/levels.json', import.meta.url), JSON.stringify({ chambers }) + '\n');
const tag = (p: Puzzle) => {
  const k = (kind: string) => p.fixtures.filter((f) => (kind === 'm' ? f.kind === '/' || f.kind === '\\' : f.kind === kind)).length;
  return `${p.n}${k('m') ? 'm' + k('m') : ''}${k('pillar') ? 'p' + k('pillar') : ''}${k('prism') ? 'z' + k('prism') : ''}${p.altars.length ? 'a' + p.altars.length : ''}${clues(p) ? '#' : ''}:${p.tier2}`;
};
for (const c of chambers) console.log(c.id.padEnd(12), c.levels.map(tag).join(' '));
