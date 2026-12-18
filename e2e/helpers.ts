import { type Page, expect } from '@playwright/test';
import data from '../src/content/levels.json' with { type: 'json' };

export const levels = data.chambers;

/** Fails the test on any console error or uncaught exception. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export async function solve(page: Page, chamber: number, level: number) {
  for (const c of levels[chamber].levels[level].seals) await page.locator(`.tile[data-cell="${c}"]`).click();
}

export async function seedSave(page: Page, save: object) {
  await page.addInitScript((s) => localStorage.setItem('knot-grid:save', s), JSON.stringify(save));
}

export function saveWith(solvedChambers: number[], extra: Record<string, unknown> = {}) {
  const solved: Record<string, number> = {};
  for (const ci of solvedChambers) levels[ci].levels.forEach((_, l) => (solved[`${levels[ci].id}/${l}`] = 3));
  return {
    v: 1,
    onboarded: true,
    boards: {},
    settings: { sound: false, language: 'en', reducedMotion: true },
    progress: { coins: 0, hints: 3, solved, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } },
    ...extra,
  };
}

export async function expectNoErrors(errors: string[]) {
  expect(errors, errors.join('\n')).toEqual([]);
}
