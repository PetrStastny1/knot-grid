// "Treasure of the day": one puzzle per UTC date, the same for every player.
import { createRng } from './engine.ts';
import { type GenerateOptions, type Puzzle, generatePuzzle } from './torchlight.ts';

const DAY_MS = 86_400_000;

const DAILY_RECIPES: Omit<GenerateOptions, 'n' | 'target'>[] = [
  { mirrors: 1 },
  { mirrors: 1, pillars: 1 },
  { prisms: 1 },
  { altars: 1, mirrors: 1 },
  {},
  { pillars: 1, prisms: 1 },
];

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

function seedOf(utcDate: string): number {
  let h = 2166136261;
  for (const ch of `torch:${utcDate}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function dailyPuzzle(utcDate: string): Puzzle {
  const seed = seedOf(utcDate);
  // The day decides the temple elements, so every weekday feels a little different.
  const recipe = DAILY_RECIPES[seed % DAILY_RECIPES.length];
  let fallback: Puzzle | null = null;
  for (let s = 0; ; s++) {
    const p = generatePuzzle({ n: 7, target: 'hard', ...recipe }, createRng(seed + s * 7919));
    if (!p) continue;
    if (p.tier2 >= 1 && p.tier2 <= 4) return p;
    fallback ??= p;
    if (s >= 300) return fallback;
  }
}
