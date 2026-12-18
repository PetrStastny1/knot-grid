import cs from './cs.json';
import en from './en.json';

export type Language = 'en' | 'cs';
type Dictionary = typeof en;
export type TextKey = { [K in keyof Dictionary]: Dictionary[K] extends string ? K : never }[keyof Dictionary];

const dictionaries: Record<Language, Dictionary> = { en, cs };
let current: Language = 'en';

/** Portal locale first, then the browser; English for everything else. */
export function detectLanguage(portalLocale: string | null, browser: readonly string[]): Language {
  const first = portalLocale ?? browser[0] ?? 'en';
  return first.toLowerCase().startsWith('cs') ? 'cs' : 'en';
}

export function setLanguage(language: Language): void {
  current = language;
  document.documentElement.lang = language;
}

export const language = () => current;

export function t(key: TextKey, vars: Record<string, string | number> = {}): string {
  return dictionaries[current][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));
}

export const relicName = (id: string) => (dictionaries[current].relicNames as Record<string, string>)[id] ?? id;
export const chamberName = (id: string) => (dictionaries[current].chamberNames as Record<string, string>)[id] ?? id;
