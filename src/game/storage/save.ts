// Versioned save on top of the adapter's KeyValueStore. Stored data is untrusted: each value that
// does not match the schema is replaced by its default on its own, never thrown, and the original
// is kept under BACKUP_KEY before anything overwrites it.
import { type Flames, type Progress, newProgress } from '../logic/progress.ts';
import type { KeyValueStore } from '../../platform/types.ts';

export const SAVE_KEY = 'save';
/** The stored save as it was before the last migration or recovery replaced it. */
export const BACKUP_KEY = 'save.backup';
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

/** Collects whether recovery had to drop or replace anything the player stored. */
interface Recovery {
  lost: boolean;
}

function field<T>(r: Recovery, value: unknown, ok: (v: unknown) => v is T, fallback: T): T {
  if (ok(value)) return value;
  r.lost = true;
  return fallback;
}

const isDailyLast = (v: unknown): v is string | null => v === null || isDate(v);

/** Every field is recovered on its own: one bad value never takes the rest of the progress with it. */
function parseProgress(r: Recovery, v: unknown, version: number): Progress {
  const d = newProgress();
  if (!isObject(v)) {
    r.lost = true;
    return d;
  }
  const solved: Progress['solved'] = {};
  if (isObject(v.solved))
    for (const [key, f] of Object.entries(v.solved)) {
      const flames = version === 1 ? flamesOfV1(f) : f;
      if (isFlames(flames)) solved[key] = flames;
      else r.lost = true;
    }
  else r.lost = true;
  const relics: string[] = [];
  if (Array.isArray(v.relics))
    for (const relic of v.relics) {
      if (typeof relic === 'string' && !relics.includes(relic)) relics.push(relic);
      else r.lost = true;
    }
  else r.lost = true;
  if (!isObject(v.daily)) r.lost = true;
  const daily: Record<string, unknown> = isObject(v.daily) ? v.daily : {};
  return {
    coins: field(r, v.coins, isCount, d.coins),
    hints: field(r, v.hints, isCount, d.hints),
    solved,
    relics,
    daily: {
      last: field(r, daily.last, isDailyLast, d.daily.last),
      streak: field(r, daily.streak, isCount, d.daily.streak),
      best: field(r, daily.best, isCount, d.daily.best),
      total: field(r, daily.total, isCount, d.daily.total),
    },
  };
}

function parseBoards(r: Recovery, v: unknown, version: number): Record<string, BoardState> {
  const out: Record<string, BoardState> = {};
  if (v === undefined) return out;
  if (!isObject(v)) {
    r.lost = true;
    return out;
  }
  for (const [key, b] of Object.entries(v)) {
    if (!isObject(b) || !isCellList(b.seals) || !isCellList(b.marks) || typeof b.hinted !== 'boolean') {
      r.lost = true;
      continue;
    }
    const { seals } = b;
    // A 4981457 board had no slips. Its seals were placed before flames existed (and the campaign
    // was regenerated since), so they count as already paid: taking them back costs nothing.
    if (version === 1 && b.shadows === undefined) out[key] = { seals, marks: b.marks, hinted: b.hinted, shadows: 0, charged: [...seals].sort((a, c) => a - c) };
    else if (isCount(b.shadows)) {
      if (b.charged !== undefined && !isCellList(b.charged)) r.lost = true;
      out[key] = { seals, marks: b.marks, hinted: b.hinted, shadows: b.shadows, charged: isCellList(b.charged) ? b.charged.filter((c) => seals.includes(c)) : [] };
    } else r.lost = true;
  }
  return out;
}

const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isLanguage = (v: unknown): v is Settings['language'] => v === 'en' || v === 'cs' || v === null;

/** A setting missing in an older save takes its default without counting as a loss. */
function setting<T>(r: Recovery, value: unknown, ok: (v: unknown) => v is T, fallback: T): T {
  return value === undefined ? fallback : field(r, value, ok, fallback);
}

function parseSettings(r: Recovery, v: unknown): Settings {
  const d = newSave().settings;
  if (v === undefined) return d;
  if (!isObject(v)) {
    r.lost = true;
    return d;
  }
  return {
    sound: setting(r, v.sound, isBoolean, d.sound),
    music: setting(r, v.music, isBoolean, d.music),
    language: setting(r, v.language, isLanguage, d.language),
    reducedMotion: setting(r, v.reducedMotion, isBoolean, d.reducedMotion),
  };
}

export interface ReadResult {
  data: SaveData;
  /**
   * True when the stored save is not kept as it was: it was migrated, or something in it was
   * unreadable and replaced by defaults. The original then goes to the backup before it is overwritten.
   */
  changed: boolean;
}

export function readSave(raw: string | null): ReadResult {
  if (raw === null) return { data: newSave(), changed: false };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { data: newSave(), changed: true };
  }
  // An unknown version may come from a newer build: nothing in it can be trusted to mean the same.
  if (!isObject(data) || (data.v !== 1 && data.v !== SAVE_VERSION)) return { data: newSave(), changed: true };
  const r: Recovery = { lost: false };
  const save: SaveData = {
    v: SAVE_VERSION,
    progress: parseProgress(r, data.progress, data.v),
    boards: parseBoards(r, data.boards, data.v),
    settings: parseSettings(r, data.settings),
    onboarded: setting(r, data.onboarded, isBoolean, false),
  };
  return { data: save, changed: r.lost || data.v !== SAVE_VERSION };
}

export const parseSave = (raw: string | null): SaveData => readSave(raw).data;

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
  const read = readSave(raw);
  let data = read.data;
  if (persistent && read.changed && raw !== null) {
    try {
      if (store.read(BACKUP_KEY) !== raw) store.write(BACKUP_KEY, raw);
    } catch {
      // Without a backup the original must not be overwritten: play from memory instead.
      persistent = false;
    }
  }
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
