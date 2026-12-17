import { type RuleGame, geometry, mount } from '../shared';
import levels from '../levels.json';
import type { SpanPuzzle } from '../../src/rules/twin';

type Mark = 0 | 1 | 2; // empty, knot, dot
interface S {
  p: SpanPuzzle;
  marks: Mark[];
}
const puzzles = levels.span as SpanPuzzle[];

function lineCells(n: number, axis: 'row' | 'col', i: number) {
  return [...Array(n).keys()].map((k) => (axis === 'row' ? i * n + k : k * n + i));
}

function check(s: S) {
  const { n, clues } = s.p;
  const bad = new Set<number>();
  const lineState = (axis: 'row' | 'col', i: number) => {
    const knots = lineCells(n, axis, i).filter((c) => s.marks[c] === 1);
    const clue = clues.find((c) => c.axis === axis && c.index === i);
    const pos = knots.map((c) => (axis === 'row' ? c % n : Math.floor(c / n)));
    const gapOk = knots.length === 2 && (!clue || pos[1] - pos[0] - 1 === clue.gap);
    if (knots.length > 2 || (knots.length === 2 && !gapOk)) knots.forEach((c) => bad.add(c));
    return { knots, clue, ok: knots.length === 2 && gapOk };
  };
  const rows = [...Array(n).keys()].map((i) => lineState('row', i));
  const cols = [...Array(n).keys()].map((i) => lineState('col', i));
  s.marks.forEach((m, c) => {
    if (m !== 1) return;
    if (c % n < n - 1 && s.marks[c + 1] === 1) [c, c + 1].forEach((x) => bad.add(x));
    if (c + n < n * n && s.marks[c + n] === 1) [c, c + n].forEach((x) => bad.add(x));
  });
  return { rows, cols, bad, solved: bad.size === 0 && rows.every((r) => r.ok) && cols.every((c) => c.ok) };
}

const game: RuleGame<S> = {
  title: 'Span',
  ruleLine: 'Two knots in every row and column. The number is the rope between them.',
  ruleDemo: `<svg viewBox="0 0 132 56" aria-hidden="true">
    <text x="10" y="34" font-size="18" font-weight="700" fill="#1c1c1e">3</text>
    <g fill="#fff" stroke="#d6d6dc">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${26 + i * 17}" y="19" width="15" height="18" rx="3"/>`).join('')}</g>
    <line x1="${26 + 8}" y1="28" x2="${26 + 4 * 17 + 7}" y2="28" stroke="#b07a3c" stroke-width="4" stroke-linecap="round" opacity="0">
      <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.35;.45;.9;1" dur="3s" repeatCount="indefinite"/>
    </line>
    <circle cx="${26 + 7}" cy="28" r="6" fill="#1c1c1e"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.9;1" dur="3s" repeatCount="indefinite"/></circle>
    <circle cx="${26 + 4 * 17 + 7}" cy="28" r="6" fill="#1c1c1e"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.3;.35;.9;1" dur="3s" repeatCount="indefinite"/></circle>
  </svg>`,
  levelCount: puzzles.length,
  init: (l) => ({ p: puzzles[l], marks: new Array<Mark>(puzzles[l].n ** 2).fill(0) }),
  solved: (s) => check(s).solved,
  render(host, s, act) {
    const { n } = s.p;
    const g = geometry(n, { l: 0.9, r: 0.2, t: 0.9, b: 0.2 });
    const { cell, ox, oy } = g;
    const r = check(s);
    const at = (c: number) => [ox + (c % n) * cell, oy + Math.floor(c / n) * cell];
    let out = `<svg width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}">`;
    for (let c = 0; c < n * n; c++) {
      const [x, y] = at(c);
      out += `<rect class="cell" data-c="${c}" x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="5" fill="#fff" stroke="#d6d6dc"/>`;
    }
    const rope = (cs: number[], ok: boolean) => {
      const [a, b] = cs.map((c) => at(c).map((v) => v + cell / 2));
      return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${ok ? '#b07a3c' : '#c9b9a6'}" stroke-width="${cell * 0.12}" stroke-linecap="round" pointer-events="none"/>`;
    };
    [...r.rows, ...r.cols].forEach((l) => l.knots.length === 2 && (out += rope(l.knots, l.ok)));
    for (let c = 0; c < n * n; c++) {
      const [x, y] = at(c);
      if (s.marks[c] === 1)
        out += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.26}" fill="${r.bad.has(c) ? '#d23c3c' : '#1c1c1e'}" pointer-events="none"/>`;
      if (s.marks[c] === 2) out += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.07}" fill="#6b6b72" pointer-events="none"/>`;
    }
    for (const c of s.p.clues) {
      const ok = (c.axis === 'row' ? r.rows : r.cols)[c.index].ok;
      const x = c.axis === 'row' ? ox - cell * 0.45 : ox + c.index * cell + cell / 2;
      const y = c.axis === 'row' ? oy + c.index * cell + cell / 2 : oy - cell * 0.45;
      out += `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" font-size="${cell * 0.42}" font-weight="700" fill="${ok ? '#2e8b57' : '#1c1c1e'}">${c.gap}</text>`;
    }
    out += '</svg>';
    host.innerHTML = out;
    host.style.width = `${g.width}px`;
    host.onclick = (e) => {
      const c = (e.target as SVGElement).dataset?.c;
      if (c === undefined) return;
      const marks = [...s.marks];
      marks[+c] = ((marks[+c] + 1) % 3) as Mark;
      act({ ...s, marks });
    };
  },
};
mount(game);
