// Versioned save on top of the adapter's KeyValueStore. Stored data is untrusted:
// anything that does not match the schema is replaced by defaults, never thrown.
import { type Flames, type Progress, newProgress } from '../logic/progress.ts';
import type { KeyValueStore } from '../../platform/types.ts';

export const SAVE_KEY = 'save';
/**
 * 2: same shape as late v1, bumped so the v1 era (two shapes under one number) is migrated explicitly.
 * v1 saves of commit 4981457 stored solved levels as booleans (true = solved without a hint) and boards
 * without slips; later v1 builds already stored flames.
 */
export const SAVE_VERSION = 2;

/** An unfinished board, so a reload continues where the player left. */
export interface BoardState {
  seals: number[];
  marks: number[];
  hinted: boolean;
  /** Flames lost on this board (see chargeSlips). */
  shadows: number;
  /** Wrong seals on the board that were already paid for. */
  charged: number[];
}

export interface Settings {
  sound: boolean;
  /** Quiet temple music under the sounds. */
  music: boolean;
  /** null = follow the portal or browser language. */
  language: 'en' | 'cs' | null;
  reducedMotion: boolean;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  progress: Progress;
  /** Keyed by level key, or "daily/<date>". */
  boards: Record<string, BoardState>;
  settings: Settings;
  /** False until the first level was solved; a new player lands straight in level 1. */
  onboarded: boolean;
}

export function newSave(): SaveData {
  return { v: SAVE_VERSION, progress: newProgress(), boards: {}, settings: { sound: true, music: true, language: null, reducedMotion: false }, onboarded: false };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isCellList = (v: unknown): v is number[] => Array.isArray(v) && v.length <= 64 && v.every((c) => Number.isInteger(c) && c >= 0 && c < 64);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

const isFlames = (v: unknown): v is Flames => v === 0 || v === 1 || v === 2 || v === 3;

/** v1 booleans: true was the gold edition (3 flames); false meant a hint was used, which now caps at 2. */
const flamesOfV1 = (v: unknown): unknown => (v === true ? 3 : v === false ? 2 : v);

function parseProgress(v: unknown, version: number): Progress | null {
  if (!isObject(v) || !isObject(v.daily) || !isObject(v.solved) || !Array.isArray(v.relics)) return null;
  const { daily } = v;
  if (!isCount(v.coins) || !isCount(v.hints)) return null;
  const solved = version === 1 ? Object.fromEntries(Object.entries(v.solved).map(([k, f]) => [k, flamesOfV1(f)])) : v.solved;
  if (!Object.values(solved).every(isFlames)) return null;
  if (!v.relics.every((r) => typeof r === 'string')) return null;
  if (!(daily.last === null || isDate(daily.last)) || !isCount(daily.streak) || !isCount(daily.best) || !isCount(daily.total)) return null;
  return {
    coins: v.coins,
    hints: v.hints,
    solved: solved as Progress['solved'],
    relics: v.relics as string[],
    daily: { last: daily.last, streak: daily.streak, best: daily.best, total: daily.total },
  };
}

function parseBoards(v: unknown, version: number): Record<string, BoardState> {
  if (!isObject(v)) return {};
  const out: Record<string, BoardState> = {};
  for (const [key, b] of Object.entries(v)) {
    if (!isObject(b) || !isCellList(b.seals) || !isCellList(b.marks) || typeof b.hinted !== 'boolean') continue;
    const { seals } = b;
    // A 4981457 board had no slips. Its seals were placed before flames existed (and the campaign
    // was regenerated since), so they count as already paid: taking them back costs nothing.
    if (version === 1 && b.shadows === undefined) out[key] = { seals, marks: b.marks, hinted: b.hinted, shadows: 0, charged: [...seals].sort((a, c) => a - c) };
    else if (isCount(b.shadows)) out[key] = { seals, marks: b.marks, hinted: b.hinted, shadows: b.shadows, charged: isCellList(b.charged) ? b.charged.filter((c) => seals.includes(c)) : [] };
  }
  return out;
}

function parseSettings(v: unknown): Settings {
  const d = newSave().settings;
  if (!isObject(v)) return d;
  return {
    sound: typeof v.sound === 'boolean' ? v.sound : d.sound,
    music: typeof v.music === 'boolean' ? v.music : d.music,
    language: v.language === 'en' || v.language === 'cs' ? v.language : null,
    reducedMotion: typeof v.reducedMotion === 'boolean' ? v.reducedMotion : d.reducedMotion,
  };
}

export function parseSave(raw: string | null): SaveData {
  if (raw === null) return newSave();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return newSave();
  }
  if (!isObject(data) || (data.v !== 1 && data.v !== SAVE_VERSION)) return newSave();
  const progress = parseProgress(data.progress, data.v);
  if (!progress) return newSave();
  return { v: SAVE_VERSION, progress, boards: parseBoards(data.boards, data.v), settings: parseSettings(data.settings), onboarded: data.onboarded === true };
}

/**
 * Reads once and writes on every change. When the store throws (private mode, blocked
 * site data), the game keeps playing from memory and `persistent` turns false.
 */
export function openSave(store: KeyValueStore) {
  let persistent = true;
  let raw: string | null = null;
  try {
    raw = store.read(SAVE_KEY);
  } catch {
    persistent = false;
  }
  let data = parseSave(raw);
  return {
    get: () => data,
    isPersistent: () => persistent,
    set(next: SaveData) {
      data = next;
      if (!persistent) return;
      try {
        store.write(SAVE_KEY, JSON.stringify(next));
      } catch {
        persistent = false;
      }
    },
  };
}

export type SaveHandle = ReturnType<typeof openSave>;
