import { type Cell, propagate } from './engine.ts';
import { type Puzzle, constraintsFor } from './torchlight.ts';

export type Hint = { kind: 'remove'; cell: number } | { kind: 'place'; cell: number };

/**
 * The next helpful step: first take away a seal that is not in the solution,
 * otherwise place the seal that follows most directly from the correct ones.
 * In the zones lesson any seal is right until a zone holds two.
 */
export function nextHint(p: Puzzle, seals: ReadonlySet<number>): Hint | null {
  if (p.rules === 'zones') {
    const seen = new Set<number>();
    for (const c of seals) {
      if (seen.has(p.zones[c])) return { kind: 'remove', cell: c };
      seen.add(p.zones[c]);
    }
    const cell = p.seals.find((c) => !seen.has(p.zones[c]));
    return cell === undefined ? null : { kind: 'place', cell };
  }
  const solution = new Set(p.seals);
  const wrong = [...seals].find((c) => !solution.has(c));
  if (wrong !== undefined) return { kind: 'remove', cell: wrong };
  const missing = p.seals.filter((c) => !seals.has(c));
  if (!missing.length) return null;
  const state: Cell[] = Array.from<Cell>({ length: p.n * p.n }).fill(-1);
  seals.forEach((c) => (state[c] = 1));
  propagate(state, constraintsFor(p));
  const forced = missing.find((c) => state[c] === 1);
  return { kind: 'place', cell: forced ?? missing[0] };
}
