import type { Puzzle } from '../game/logic/torchlight.ts';
import data from './levels.json' with { type: 'json' };

export interface ChamberLevels {
  id: string;
  levels: Puzzle[];
}

export const campaign = (data as { chambers: ChamberLevels[] }).chambers;

import daily from './daily.json' with { type: 'json' };

/** Pre-generated daily treasures, by pool id (see DAILY_POOLS). */
export const dailyPools = (daily as { pools: Record<string, Puzzle[]> }).pools;
