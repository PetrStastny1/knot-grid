import type { Puzzle } from '../game/logic/torchlight.ts';
import data from './levels.json' with { type: 'json' };

export interface ChamberLevels {
  id: string;
  levels: Puzzle[];
}

export const campaign = (data as { chambers: ChamberLevels[] }).chambers;
