// Text templates: `{n}` inserts a value, `{n:one|few|many}` picks a plural form.
export type Language = 'en' | 'cs';

/** Index of the plural form: English one/other, Czech one/few (2-4)/many. */
export function pluralIndex(language: Language, n: number): number {
  if (n === 1) return 0;
  if (language === 'cs') return n >= 2 && n <= 4 ? 1 : 2;
  return 1;
}

/** `{n}` inserts a value; `{n:den|dny|dní}` picks the plural form for it. */
export function format(language: Language, text: string, vars: Record<string, string | number> = {}): string {
  return text
    .replace(/\{(\w+):([^}]*)\}/g, (_, name: string, forms: string) => {
      const list = forms.split('|');
      return list[Math.min(pluralIndex(language, Number(vars[name] ?? 0)), list.length - 1)];
    })
    .replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));
}
