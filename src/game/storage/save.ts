// Versioned save on top of the adapter's KeyValueStore. Stored data is untrusted:
// anything that does not match the schema is replaced by defaults, never thrown.
import { type Progress, newProgress } from '../logic/progress.ts';
import type { KeyValueStore } from '../../platform/types.ts';

export const SAVE_KEY = 'save';
export const SAVE_VERSION = 1;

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

function parseProgress(v: unknown): Progress | null {
  if (!isObject(v) || !isObject(v.daily) || !isObject(v.solved) || !Array.isArray(v.relics)) return null;
  const { daily } = v;
  if (!isCount(v.coins) || !isCount(v.hints)) return null;
  if (!Object.values(v.solved).every((f) => f === 0 || f === 1 || f === 2 || f === 3)) return null;
  if (!v.relics.every((r) => typeof r === 'string')) return null;
  if (!(daily.last === null || isDate(daily.last)) || !isCount(daily.streak) || !isCount(daily.best) || !isCount(daily.total)) return null;
  return {
    coins: v.coins,
    hints: v.hints,
    solved: v.solved as Progress['solved'],
    relics: v.relics as string[],
    daily: { last: daily.last, streak: daily.streak, best: daily.best, total: daily.total },
  };
}

function parseBoards(v: unknown): Record<string, BoardState> {
  if (!isObject(v)) return {};
  const out: Record<string, BoardState> = {};
  for (const [key, b] of Object.entries(v))
    if (isObject(b) && isCellList(b.seals) && isCellList(b.marks) && typeof b.hinted === 'boolean' && isCount(b.shadows))
      out[key] = { seals: b.seals, marks: b.marks, hinted: b.hinted, shadows: b.shadows, charged: isCellList(b.charged) ? b.charged.filter((c) => (b.seals as number[]).includes(c)) : [] };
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
  if (!isObject(data) || data.v !== SAVE_VERSION) return newSave();
  const progress = parseProgress(data.progress);
  if (!progress) return newSave();
  return { v: SAVE_VERSION, progress, boards: parseBoards(data.boards), settings: parseSettings(data.settings), onboarded: data.onboarded === true };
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
