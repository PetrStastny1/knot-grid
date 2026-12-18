// Player progress and rewards. Pure: every function returns a new Progress.
import { CHAMBERS, STREAK_RELICS } from './campaign.ts';
import { daysBetween } from './daily.ts';

export interface LevelRef {
  chamber: number;
  level: number;
}

export interface Progress {
  coins: number;
  hints: number;
  /** "chamberId/level" of every solved level with its best flames (0-3); 3 = gold edition. */
  solved: Record<string, Flames>;
  /** Relic ids in the order they were found. */
  relics: string[];
  daily: { last: string | null; streak: number; best: number; total: number };
}

export type Flames = 0 | 1 | 2 | 3;

/**
 * Flames are the score of a solve. Every slip (a seal that is not part of the solution)
 * costs one flame, down to none; a hint caps the result at two. Gold edition = 3.
 */
export function flamesFor(slips: number, usedHint: boolean): Flames {
  const f = Math.max(0, 3 - slips);
  return (usedHint ? Math.min(f, 2) : f) as Flames;
}

export interface Slips {
  /** Flames lost so far on this board. */
  count: number;
  /** Wrong seals on the board that were already paid for. */
  charged: number[];
}

/**
 * Charges slips after one move (tap, undo, hint). A wrong seal costs one flame, once per
 * placement: as soon as it visibly breaks a rule, or when it leaves the board unseen.
 * So trial and error always costs, even when the board never showed the mistake.
 */
export function chargeSlips(solution: readonly number[], before: ReadonlySet<number>, after: ReadonlySet<number>, faultsRose: boolean, s: Slips): Slips {
  const right = new Set(solution);
  const charged = new Set(s.charged);
  let count = s.count;
  for (const c of before) {
    if (after.has(c) || right.has(c)) continue;
    if (!charged.has(c)) count++;
    charged.delete(c);
  }
  if (faultsRose)
    for (const c of after)
      if (!right.has(c) && !charged.has(c)) {
        count++;
        charged.add(c);
      }
  for (const c of charged) if (!after.has(c)) charged.delete(c);
  return { count, charged: [...charged].sort((a, b) => a - b) };
}

export const START_HINTS = 3;
export const HINT_PRICE = 60;
export const REWARD = { solve: 10, flame: 5, chamber: 50, chamberHints: 1, daily: 30, dailyFlame: 10 } as const;
/** The Grand Vault opens once this many chambers are complete. */
export const VAULT_AFTER = 4;

export function newProgress(): Progress {
  return { coins: 0, hints: START_HINTS, solved: {}, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } };
}

export const levelKey = ({ chamber, level }: LevelRef) => `${CHAMBERS[chamber].id}/${level}`;

export function levelCount(chamber: number): number {
  return CHAMBERS[chamber].slots.length;
}

export function chamberSolvedCount(p: Progress, chamber: number): number {
  let k = 0;
  for (let level = 0; level < levelCount(chamber); level++) if (levelKey({ chamber, level }) in p.solved) k++;
  return k;
}

export function chamberGoldCount(p: Progress, chamber: number): number {
  let k = 0;
  for (let level = 0; level < levelCount(chamber); level++) if (p.solved[levelKey({ chamber, level })] === 3) k++;
  return k;
}

export const chamberComplete = (p: Progress, chamber: number) => chamberSolvedCount(p, chamber) === levelCount(chamber);

const mainChambers = () => CHAMBERS.flatMap((c, i) => (c.largeBoard ? [] : [i]));

/** The daily treasure opens once the first chamber taught the basics and the numbers. */
export function dailyUnlocked(p: Progress): boolean {
  return chamberComplete(p, 0) || p.daily.total > 0;
}

export function chamberUnlocked(p: Progress, chamber: number): boolean {
  if (CHAMBERS[chamber].largeBoard) return mainChambers().filter((i) => chamberComplete(p, i)).length >= VAULT_AFTER;
  const order = mainChambers();
  const at = order.indexOf(chamber);
  return at === 0 || chamberComplete(p, order[at - 1]);
}

export function levelUnlocked(p: Progress, ref: LevelRef): boolean {
  if (!chamberUnlocked(p, ref.chamber)) return false;
  return ref.level === 0 || levelKey({ chamber: ref.chamber, level: ref.level - 1 }) in p.solved;
}

/** The first unsolved level of the main campaign, or null when everything is solved. */
export function nextLevel(p: Progress): LevelRef | null {
  for (const chamber of mainChambers())
    for (let level = 0; level < levelCount(chamber); level++)
      if (!(levelKey({ chamber, level }) in p.solved)) return { chamber, level };
  return null;
}

export interface LevelReward {
  coins: number;
  flames: Flames;
  firstSolve: boolean;
  /** Set when this solve completed the chamber for the first time. */
  relic: string | null;
  hints: number;
}

export function completeLevel(p: Progress, ref: LevelRef, flames: Flames): { progress: Progress; reward: LevelReward } {
  const key = levelKey(ref);
  const before = p.solved[key];
  const firstSolve = before === undefined;
  const best = Math.max(before ?? 0, flames) as Flames;
  let coins = (firstSolve ? REWARD.solve : 0) + REWARD.flame * (best - (before ?? 0));
  let progress: Progress = { ...p, solved: { ...p.solved, [key]: best }, coins: p.coins + coins };
  let relic: string | null = null;
  let hints = 0;
  const relicId = CHAMBERS[ref.chamber].relic;
  if (firstSolve && chamberComplete(progress, ref.chamber) && !p.relics.includes(relicId)) {
    relic = relicId;
    hints = REWARD.chamberHints;
    coins += REWARD.chamber;
    progress = { ...progress, coins: progress.coins + REWARD.chamber, hints: progress.hints + hints, relics: [...p.relics, relicId] };
  }
  return { progress, reward: { coins, flames, firstSolve, relic, hints } };
}

export interface DailyReward {
  coins: number;
  streak: number;
  relic: string | null;
  /** False when this date, or a later one, was already claimed. */
  counted: boolean;
}

export function completeDaily(p: Progress, utcDate: string, flames: Flames): { progress: Progress; reward: DailyReward } {
  const { last, streak, best, total } = p.daily;
  // An older date than the last claim only comes from a clock set back; claiming it would let the
  // same days pay twice once the clock is restored.
  if (last !== null && utcDate <= last) return { progress: p, reward: { coins: 0, streak, relic: null, counted: false } };
  const nextStreak = last !== null && daysBetween(last, utcDate) === 1 ? streak + 1 : 1;
  const coins = REWARD.daily + REWARD.dailyFlame * flames;
  const milestone = STREAK_RELICS.find((s) => s.days === nextStreak && !p.relics.includes(s.relic));
  const relic = milestone?.relic ?? null;
  return {
    progress: {
      ...p,
      coins: p.coins + coins,
      relics: relic ? [...p.relics, relic] : p.relics,
      daily: { last: utcDate, streak: nextStreak, best: Math.max(best, nextStreak), total: total + 1 },
    },
    reward: { coins, streak: nextStreak, relic, counted: true },
  };
}

/** The streak as it stands today: it is lost once a whole UTC day was missed. */
export function currentStreak(p: Progress, today: string): number {
  const { last, streak } = p.daily;
  if (last === null) return 0;
  return daysBetween(last, today) <= 1 ? streak : 0;
}

export function spendHint(p: Progress): Progress | null {
  return p.hints > 0 ? { ...p, hints: p.hints - 1 } : null;
}

export function buyHint(p: Progress): Progress | null {
  return p.coins >= HINT_PRICE ? { ...p, coins: p.coins - HINT_PRICE, hints: p.hints + 1 } : null;
}

export function grantHint(p: Progress): Progress {
  return { ...p, hints: p.hints + 1 };
}
