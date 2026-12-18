// The campaign: temple chambers of ten levels each, plus the desktop-only Grand
// Vault of 8x8 levels. The recipe drives tools/levels/generate.ts.
// Curve: three lessons that add one rule each (zones on 3x3, no touching on 4x4, light
// on 4x4, the way Queens players already think), reach numbers at level 6, the first real deduction
// by level 8, then a new element about every 20 levels (mirror 12, pillar 31,
// prism 51, altar 71), each first alone on a small board.
import type { GenerateOptions, LessonRules } from './torchlight.ts';

export interface Slot extends GenerateOptions {
  /** Accepted range of one-step trial deductions. */
  tier2: [number, number];
  /** A lesson board without torches that teaches only part of the rule. */
  lesson?: LessonRules;
}

export type Element = 'reach' | 'mirror' | 'pillar' | 'prism' | 'altar';

export interface Chamber {
  id: string;
  /** Relic awarded when the chamber is completed. Lucide icon name. */
  relic: string;
  /** The element this chamber introduces. */
  introduces?: Element;
  /** Only shown where an 8x8 board fits with 44 px cells. */
  largeBoard?: boolean;
  slots: Slot[];
}

type Extra = Omit<GenerateOptions, 'n' | 'target'>;
const easy = (n: number, extra: Extra = {}): Slot => ({ n, target: 'easy', tier2: [0, 0], ...extra });
const hard = (n: number, lo: number, hi: number, extra: Extra = {}): Slot => ({ n, target: 'hard', tier2: [lo, hi], ...extra });
const times = (k: number, slot: Slot): Slot[] => Array.from({ length: k }, () => slot);
const plain = { reach: false };
const lesson = (n: number, rules: LessonRules): Slot => ({ n, target: 'easy', tier2: [0, 0], reach: false, lesson: rules });

export const CHAMBERS: Chamber[] = [
  {
    id: 'antechamber',
    relic: 'amphora',
    introduces: 'reach',
    slots: [lesson(3, 'zones'), lesson(4, 'touch'), easy(4, plain), ...times(2, easy(5, plain)), ...times(2, easy(5)), ...times(3, hard(5, 1, 2))],
  },
  {
    id: 'echoes',
    relic: 'compass',
    introduces: 'mirror',
    slots: [hard(5, 1, 3), ...times(2, easy(5, { mirrors: 1 })), ...times(2, hard(5, 1, 3, { mirrors: 1 })), easy(6, { mirrors: 1 }), ...times(4, hard(6, 1, 3, { mirrors: 1 }))],
  },
  { id: 'masks', relic: 'eye', slots: [...times(5, hard(6, 1, 4, { mirrors: 1 })), ...times(5, hard(6, 2, 5, { mirrors: 2 }))] },
  {
    id: 'pillars',
    relic: 'shield',
    introduces: 'pillar',
    slots: [...times(2, easy(5, { pillars: 1 })), easy(6, { pillars: 2 }), ...times(4, hard(6, 1, 3, { pillars: 1 })), ...times(3, hard(6, 1, 4, { pillars: 1, mirrors: 1 }))],
  },
  { id: 'serpent', relic: 'feather', slots: [...times(4, hard(6, 2, 5, { pillars: 1, mirrors: 2 })), ...times(6, hard(7, 1, 4, { pillars: 1, mirrors: 1 }))] },
  {
    id: 'prisms',
    relic: 'sparkle',
    introduces: 'prism',
    slots: [...times(2, easy(5, { prisms: 1 })), easy(6, { prisms: 1 }), ...times(4, hard(6, 1, 3, { prisms: 1 })), ...times(3, hard(7, 1, 4, { prisms: 1, mirrors: 1 }))],
  },
  { id: 'library', relic: 'scroll-text', slots: [...times(5, hard(7, 2, 5, { prisms: 1, pillars: 1 })), ...times(5, hard(7, 2, 6, { prisms: 1, mirrors: 2 }))] },
  {
    id: 'altars',
    relic: 'flame',
    introduces: 'altar',
    slots: [...times(2, easy(5, { altars: 1 })), easy(6, { altars: 1 }), ...times(4, hard(6, 1, 3, { altars: 1 })), ...times(3, hard(7, 1, 4, { altars: 2, mirrors: 1 }))],
  },
  { id: 'obsidian', relic: 'hourglass', slots: [...times(5, hard(7, 2, 5, { altars: 1, pillars: 1, mirrors: 1 })), ...times(5, hard(7, 2, 6, { altars: 1, prisms: 1 }))] },
  { id: 'starwell', relic: 'moon-star', slots: [...times(5, hard(7, 3, 7, { mirrors: 2 })), ...times(5, hard(7, 3, 8, { prisms: 1, pillars: 1 }))] },
  { id: 'ash', relic: 'crown', slots: [...times(5, hard(7, 3, 8, { mirrors: 2, altars: 1 })), ...times(5, hard(7, 3, 9, { prisms: 1, mirrors: 1, altars: 1 }))] },
  { id: 'heart', relic: 'sun', slots: [...times(5, hard(7, 4, 20, { mirrors: 1, pillars: 1, prisms: 1 })), ...times(5, hard(7, 5, 20, { mirrors: 2, altars: 2 }))] },
  {
    id: 'vault',
    relic: 'gem',
    largeBoard: true,
    slots: [...times(6, hard(8, 2, 6, { mirrors: 1, pillars: 1 })), ...times(6, hard(8, 3, 20, { mirrors: 2, prisms: 1, altars: 1 }))],
  },
];

/**
 * Most seals a level may give away for free (darkness on the empty board or a reach
 * number), so most seals need a deduction. The first three lessons are exempt.
 */
export const givenBudget = (n: number) => Math.floor(n * 0.3);

/** Streak relics of the daily treasure. */
export const STREAK_RELICS: { days: number; relic: string }[] = [
  { days: 3, relic: 'sparkles' },
  { days: 7, relic: 'medal' },
  { days: 14, relic: 'castle' },
  { days: 30, relic: 'trophy' },
];
