// The campaign: temple chambers of ten levels each, plus the desktop-only Grand
// Vault of 8x8 levels. The recipe drives tools/levels/generate.ts; the game only
// reads the chamber metadata and the generated levels.

export interface Slot {
  n: number;
  target: 'easy' | 'hard';
  mirrors: number;
  /** Accepted range of one-step trial deductions. */
  tier2: [number, number];
}

export interface Chamber {
  id: string;
  /** Relic awarded when the chamber is completed. Lucide icon name. */
  relic: string;
  /** Only shown where an 8x8 board fits with 44 px cells. */
  largeBoard?: boolean;
  slots: Slot[];
}

const easy = (n: number, mirrors = 0): Slot => ({ n, target: 'easy', mirrors, tier2: [0, 0] });
const hard = (n: number, mirrors: number, lo: number, hi: number): Slot => ({ n, target: 'hard', mirrors, tier2: [lo, hi] });
const times = (k: number, slot: Slot): Slot[] => Array.from({ length: k }, () => slot);

export const CHAMBERS: Chamber[] = [
  { id: 'antechamber', relic: 'amphora', slots: times(10, easy(4)) },
  { id: 'echoes', relic: 'key-round', slots: times(10, easy(5)) },
  { id: 'masks', relic: 'eye', slots: [...times(4, easy(5)), ...times(3, hard(5, 0, 1, 3)), ...times(3, easy(6))] },
  // The mirror is the second element, introduced alone on small boards first.
  { id: 'mirrors', relic: 'compass', slots: [...times(4, easy(5, 1)), ...times(4, easy(6, 1)), ...times(2, easy(6, 2))] },
  { id: 'serpent', relic: 'feather', slots: [...times(6, hard(6, 0, 1, 3)), ...times(4, hard(6, 1, 1, 3))] },
  { id: 'library', relic: 'scroll-text', slots: [...times(5, hard(6, 1, 2, 5)), ...times(5, hard(6, 2, 2, 6))] },
  { id: 'pillars', relic: 'shield', slots: [...times(6, easy(7)), ...times(4, easy(7, 2))] },
  { id: 'embers', relic: 'flame', slots: [...times(5, hard(7, 0, 1, 3)), ...times(5, hard(7, 1, 1, 3))] },
  { id: 'obsidian', relic: 'hourglass', slots: times(10, hard(7, 2, 1, 4)) },
  { id: 'starwell', relic: 'moon-star', slots: times(10, hard(7, 0, 3, 7)) },
  { id: 'ash', relic: 'crown', slots: [...times(5, hard(7, 2, 3, 8)), ...times(5, hard(7, 3, 3, 8))] },
  { id: 'heart', relic: 'sun', slots: [...times(5, hard(7, 1, 5, 20)), ...times(5, hard(7, 2, 4, 20))] },
  { id: 'vault', relic: 'gem', largeBoard: true, slots: [...times(6, hard(8, 1, 2, 6)), ...times(6, hard(8, 2, 3, 20))] },
];

/** Streak relics of the daily treasure. */
export const STREAK_RELICS: { days: number; relic: string }[] = [
  { days: 3, relic: 'sparkles' },
  { days: 7, relic: 'medal' },
  { days: 14, relic: 'castle' },
  { days: 30, relic: 'trophy' },
];
