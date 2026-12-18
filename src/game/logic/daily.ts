// "Treasure of the day": one puzzle per UTC date.
// The treasure follows the player: it only uses elements they have met in the campaign,
// so players at the same stage share the same treasure. Puzzles come from pools that
// tools/levels/generate.ts fills ahead of time (searching for one with few free answers
// takes seconds, too long for a slow phone); the date picks a pool, a puzzle and one of
// the eight turns and mirror images of the board.
import { type Element, givenBudget } from './campaign.ts';
import { type GenerateOptions, type Puzzle, transformPuzzle } from './torchlight.ts';

const DAY_MS = 86_400_000;

export interface DailyPool {
  id: string;
  /** Elements a player must know for this pool, besides the numbers. */
  needs: Element[];
  /** Stage: 0 = after the first chamber, 1 = mirrors known, 2 = pillars known. */
  stage: 0 | 1 | 2;
  options: GenerateOptions;
  tier2: [number, number];
}

type Extra = Omit<GenerateOptions, 'n' | 'target'>;
const pool = (id: string, stage: 0 | 1 | 2, extra: Extra, needs: Element[]): DailyPool => {
  const n = stage === 0 ? 6 : 7;
  return { id, needs, stage, options: { n, target: 'hard', ...extra, maxGiven: givenBudget(n) }, tier2: stage === 2 ? [1, 4] : [1, 2] };
};

/** Every pool the generator fills. Players at stage 2 rotate through the six temple recipes. */
export const DAILY_POOLS: DailyPool[] = [
  pool('first', 0, {}, []),
  pool('light', 1, {}, []),
  pool('light-m', 1, { mirrors: 1 }, ['mirror']),
  pool('m', 2, { mirrors: 1 }, ['mirror']),
  pool('mp', 2, { mirrors: 1, pillars: 1 }, ['mirror', 'pillar']),
  pool('z', 2, { prisms: 1 }, ['prism']),
  pool('am', 2, { altars: 1, mirrors: 1 }, ['altar', 'mirror']),
  pool('plain', 2, {}, []),
  pool('pz', 2, { pillars: 1, prisms: 1 }, ['pillar', 'prism']),
];

export const DAILY_POOL_SIZE = 30;

const ORDER: Element[] = ['reach', 'mirror', 'pillar', 'prism', 'altar'];

/** Short id of a set of known elements, e.g. "rm" for reach + mirror. Part of the board key. */
export function dailyVariant(known: Iterable<Element>): string {
  const set = new Set(known);
  return (
    ORDER.filter((e) => set.has(e))
      .map((e) => e[0] + (e === 'prism' ? 'z' : ''))
      .join('') || '-'
  );
}

/** The pools a player who knows `known` can get. */
export function poolsFor(known: Iterable<Element>): DailyPool[] {
  const set = new Set(known);
  const stage = set.has('pillar') ? 2 : set.has('mirror') ? 1 : 0;
  return DAILY_POOLS.filter((p) => p.stage === stage && p.needs.every((e) => set.has(e)));
}

/** YYYY-MM-DD of the UTC day that contains `ms`. */
export function utcDateOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function msUntilNextUtcDay(ms: number): number {
  return DAY_MS - (ms % DAY_MS);
}

/** Whole days from `from` to `to` (YYYY-MM-DD, UTC). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** The treasure of `utcDate` for a player who knows `known`, from the generated pools. */
export function dailyPuzzle(utcDate: string, known: Iterable<Element>, pools: Readonly<Record<string, Puzzle[]>>): Puzzle {
  const options = poolsFor(known);
  const variant = dailyVariant(known);
  // The day decides the temple elements, so every weekday feels a little different.
  const chosen = options[hash(`torch:${utcDate}`) % options.length];
  const list = pools[chosen.id];
  const pick = hash(`pick:${utcDate}:${variant}`);
  return transformPuzzle(list[pick % list.length], hash(`turn:${utcDate}`) % 8);
}
