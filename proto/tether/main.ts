import { type RuleGame, geometry, mount } from '../shared';
import levels from '../levels.json';
import { type TetherPuzzle, ropeCells } from '../../src/rules/tether';

type Place = { dir: number; len: number } | null;
interface S {
  p: TetherPuzzle;
  place: Place[];
}
const puzzles = levels.tether as TetherPuzzle[];
const HUES = ['#7aa6d8', '#8cc4a0', '#e0a97a', '#b59ad6', '#d98f9f', '#9cc2c4', '#c9b56d', '#a3a3ad'];

function cover(s: S) {
  const { n, pegs } = s.p;
  const owner = new Array<number[]>(n * n).fill([]).map(() => [] as number[]);
  s.place.forEach((pl, i) => {
    if (!pl) return;
    for (const c of ropeCells(n, pegs[i], pl.dir, pl.len) ?? []) owner[c].push(i);
  });
  const pegCells = new Set(pegs.map((p) => p.cell));
  const solved = owner.every((o, c) => pegCells.has(c) || o.length === 1);
  return { owner, solved };
}

/** Longest legal rope from a peg in a direction (stops at the edge or a peg). */
function maxLen(s: S, i: number, dir: number) {
  const { n, pegs } = s.p;
  const pegCells = new Set(pegs.map((p) => p.cell));
  let k = 0;
  for (;;) {
    const cells = ropeCells(n, pegs[i], dir, k + 1);
    if (!cells || pegCells.has(cells[k])) return k;
    k++;
  }
}

const game: RuleGame<S> = {
  title: 'Tether',
  ruleLine: 'Each peg casts one straight rope of its length. Cover every tile.',
  ruleDemo: `<svg viewBox="0 0 132 56" aria-hidden="true">
    <g fill="#fff" stroke="#d6d6dc">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${12 + i * 19}" y="18" width="17" height="20" rx="3"/>`).join('')}</g>
    <rect x="12" y="18" width="17" height="20" rx="3" fill="#7aa6d8"/>
    <text x="20.5" y="32" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">3</text>
    <rect x="31" y="22" width="0" height="12" rx="6" fill="#7aa6d8">
      <animate attributeName="width" values="0;55;55;0" keyTimes="0;.35;.85;1" dur="3s" repeatCount="indefinite"/>
    </rect>
  </svg>`,
  levelCount: puzzles.length,
  init: (l) => ({ p: puzzles[l], place: puzzles[l].pegs.map(() => null) }),
  solved: (s) => cover(s).solved,
  render(host, s, act) {
    const { n, pegs } = s.p;
    const g = geometry(n, { l: 0.15, r: 0.15, t: 0.15, b: 0.15 });
    const { cell, ox, oy } = g;
    const { owner } = cover(s);
    const pegAt = new Map(pegs.map((p, i) => [p.cell, i]));
    const at = (c: number) => [ox + (c % n) * cell, oy + Math.floor(c / n) * cell];
    let out = `<svg width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}">`;
    for (let c = 0; c < n * n; c++) {
      const [x, y] = at(c);
      const o = owner[c];
      const fill = o.length > 1 ? '#f3c2c2' : '#fff';
      out += `<rect class="cell" data-c="${c}" x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="5" fill="${fill}" stroke="#d6d6dc"/>`;
    }
    s.place.forEach((pl, i) => {
      if (!pl) return;
      const cells = ropeCells(n, pegs[i], pl.dir, pl.len) ?? [];
      const [px, py] = at(pegs[i].cell);
      const [ex, ey] = at(cells[cells.length - 1]);
      const x1 = Math.min(px, ex) + cell * 0.22;
      const y1 = Math.min(py, ey) + cell * 0.22;
      const w = Math.abs(ex - px) + cell * 0.56;
      const h = Math.abs(ey - py) + cell * 0.56;
      out += `<rect x="${x1}" y="${y1}" width="${w}" height="${h}" rx="${cell * 0.28}" fill="${HUES[i % HUES.length]}" opacity=".9" pointer-events="none"/>`;
    });
    pegs.forEach((p, i) => {
      const [x, y] = at(p.cell);
      const done = s.place[i] !== null;
      out += `<rect class="cell" data-c="${p.cell}" x="${x + cell * 0.1}" y="${y + cell * 0.1}" width="${cell * 0.8}" height="${cell * 0.8}" rx="${cell * 0.2}" fill="${done ? HUES[i % HUES.length] : '#1c1c1e'}"/>`;
      out += `<text x="${x + cell / 2}" y="${y + cell / 2}" dy=".35em" text-anchor="middle" font-size="${cell * 0.42}" font-weight="700" fill="#fff" pointer-events="none">${p.len || '?'}</text>`;
    });
    out += '</svg>';
    host.innerHTML = out;
    host.style.width = `${g.width}px`;

    const cellFrom = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left - ox) / cell);
      const y = Math.floor((e.clientY - rect.top - oy) / cell);
      return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
    };
    let start = -1;
    host.onpointerdown = (e) => {
      start = cellFrom(e);
    };
    host.onpointerup = (e) => {
      const end = cellFrom(e);
      const from = start;
      start = -1;
      if (from < 0 || end < 0) return;
      const place = [...s.place];
      // Tap on a rope tile clears that rope.
      if (!pegAt.has(from) && from === end) {
        const own = owner[from];
        if (!own.length) return;
        own.forEach((i) => (place[i] = null));
        return act({ ...s, place });
      }
      const i = pegAt.get(from);
      if (i === undefined) return;
      const peg = pegs[i];
      if (from === end) {
        // Tap: next direction that fits.
        const cur = s.place[i];
        const startDir = cur ? cur.dir + 1 : 0;
        for (let k = 0; k < 5; k++) {
          const dir = startDir + k;
          if (dir >= 4) break;
          const len = peg.len || Math.max(1, cur?.len ?? 1);
          if (maxLen(s, i, dir) >= len) {
            place[i] = { dir, len };
            return act({ ...s, place });
          }
        }
        place[i] = null;
        return act({ ...s, place });
      }
      // Drag: direction from the larger axis delta, length from distance (for "?").
      const dy = Math.floor(end / n) - Math.floor(from / n);
      const dx = (end % n) - (from % n);
      const dir = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 0 : 2) : dx > 0 ? 1 : 3;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      const len = peg.len || Math.min(dist, maxLen(s, i, dir));
      if (len < 1 || maxLen(s, i, dir) < len) return;
      place[i] = { dir, len };
      act({ ...s, place });
    };
  },
};
mount(game);
