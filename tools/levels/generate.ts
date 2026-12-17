// Generates src/content/levels.json from the campaign recipe. Deterministic:
// the same recipe always yields the same levels. Run: npm run levels
import { writeFileSync } from 'node:fs';
import { CHAMBERS, type Slot } from '../../src/game/logic/campaign.ts';
import { createRng } from '../../src/game/logic/engine.ts';
import { type Puzzle, beamTiles, generatePuzzle } from '../../src/game/logic/torchlight.ts';

/** Tiles no torch reaches on the empty board: the wordless first hint ("darkness = seal"). */
export function initialDark(p: Puzzle): number {
  const lit = new Set(p.torches.flatMap((t) => beamTiles(p.n, t, p.mirrors)));
  return p.zones.filter((z, c) => z >= 0 && !lit.has(c)).length;
}

const clues = (p: Puzzle) => p.torches.filter((t) => t.reach !== undefined).length;
const key = (p: Puzzle) => JSON.stringify([p.zones, p.torches, p.mirrors]);

function find(slot: Slot, seedBase: number, used: Set<string>, extra: (p: Puzzle) => boolean): Puzzle {
  for (let s = 0; s < 20000; s++) {
    const p = generatePuzzle(slot, createRng(seedBase + s));
    if (!p || used.has(key(p))) continue;
    if (p.tier2 < slot.tier2[0] || p.tier2 > slot.tier2[1] || !extra(p)) continue;
    used.add(key(p));
    return p;
  }
  throw new Error(`No level for ${JSON.stringify(slot)}`);
}

const used = new Set<string>();
const chambers = CHAMBERS.map((chamber, ci) => {
  const levels = chamber.slots.map((slot, si) => {
    // The first three levels teach without words: no numbers, darkness shows where seals go.
    const tutorial = ci === 0 && si < 3;
    return find(slot, (ci + 1) * 1_000_000 + si * 10_000, used, (p) =>
      tutorial ? clues(p) === 0 && initialDark(p) >= 4 - si && p.torches.length <= 4 + si : true,
    );
  });
  const order = (p: Puzzle) => [p.n, p.mirrors.length, p.tier2, clues(p), -initialDark(p)];
  const head = ci === 0 ? levels.slice(0, 3) : [];
  const rest = (ci === 0 ? levels.slice(3) : levels).sort((a, b) => {
    const [x, y] = [order(a), order(b)];
    for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] - y[k];
    return 0;
  });
  return { id: chamber.id, levels: [...head, ...rest] };
});

writeFileSync(new URL('../../src/content/levels.json', import.meta.url), JSON.stringify({ chambers }) + '\n');
for (const c of chambers)
  console.log(c.id.padEnd(12), c.levels.map((p) => `${p.n}${p.mirrors.length ? 'm' + p.mirrors.length : ''}:${p.tier2}`).join(' '));
