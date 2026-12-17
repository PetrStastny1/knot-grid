import { type RuleGame, geometry, mount } from '../shared';
import levels from '../levels.json';
import { type BeamPuzzle, type Torch, lineFrom, litMap } from '../../src/rules/beam';

type Mark = 0 | 1 | 2; // empty, seal, dot
interface S {
  p: BeamPuzzle;
  marks: Mark[];
}
const puzzles = levels.beam as BeamPuzzle[];
const ZONE = ['#cfc6ee', '#bfe3cb', '#f3d2a8', '#b9d4f1', '#f1bfcb', '#dfe6b0', '#d4d4d8', '#b5e3e1'];

function check(s: S) {
  const { n, regions, torches } = s.p;
  const seals = s.marks.map((m) => (m === 1 ? 1 : 0));
  const lit = litMap(n, seals, torches);
  const bad = new Set<number>();
  const perZone = new Map<number, number[]>();
  seals.forEach((v, c) => v && perZone.set(regions[c], [...(perZone.get(regions[c]) ?? []), c]));
  perZone.forEach((cs) => cs.length > 1 && cs.forEach((c) => bad.add(c)));
  seals.forEach((v, c) => {
    if (!v) return;
    const y = Math.floor(c / n);
    const x = c % n;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy;
        const xx = x + dx;
        if ((dy || dx) && yy >= 0 && yy < n && xx >= 0 && xx < n && seals[yy * n + xx]) bad.add(c);
      }
  });
  const reach = (t: Torch) => {
    const d = lineFrom(n, t.side, t.index).findIndex((c) => seals[c]);
    return d < 0 ? n : d;
  };
  const torchOk = torches.map((t) => t.value === undefined || reach(t) === t.value);
  const torchBad = torches.map((t) => t.value !== undefined && reach(t) < t.value);
  const dark = lit.map((l, c) => !l && !seals[c]);
  const solved =
    bad.size === 0 && perZone.size === n && [...perZone.values()].every((cs) => cs.length === 1) && !dark.includes(true) && torchOk.every(Boolean);
  return { lit, bad, dark, torchOk, torchBad, solved };
}

const game: RuleGame<S> = {
  title: 'Torchlight',
  ruleLine: 'One seal per zone. Seals block light. No tile may stay dark.',
  ruleDemo: `<svg viewBox="0 0 132 56" aria-hidden="true">
    <rect x="2" y="16" width="20" height="24" rx="5" fill="#f0b43c"/>
    <rect x="28" y="12" width="100" height="32" rx="6" fill="#fff" stroke="#d6d6dc"/>
    <rect x="28" y="12" width="100" height="32" rx="6" fill="#ffe7a3">
      <animate attributeName="width" values="100;50;50;100" keyTimes="0;.3;.85;1" dur="3s" repeatCount="indefinite"/>
    </rect>
    <rect x="80" y="18" width="20" height="20" rx="4" fill="#1c1c1e" opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.3;.85;1" dur="3s" repeatCount="indefinite"/>
    </rect>
    <rect x="104" y="12" width="24" height="32" rx="0" fill="#3a3a40" opacity="0">
      <animate attributeName="opacity" values="0;.55;.55;0" keyTimes="0;.3;.85;1" dur="3s" repeatCount="indefinite"/>
    </rect>
  </svg>`,
  levelCount: puzzles.length,
  init: (l) => ({ p: puzzles[l], marks: new Array<Mark>(puzzles[l].n ** 2).fill(0) }),
  solved: (s) => check(s).solved,
  render(host, s, act) {
    const { n, regions, torches } = s.p;
    const g = geometry(n, { l: 0.8, r: 0.8, t: 0.8, b: 0.8 });
    const { cell, ox, oy } = g;
    const r = check(s);
    const at = (c: number) => [ox + (c % n) * cell, oy + Math.floor(c / n) * cell];
    let out = `<svg width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}">`;
    out += `<rect x="${ox - 2}" y="${oy - 2}" width="${n * cell + 4}" height="${n * cell + 4}" rx="8" fill="#1c1c1e"/>`;
    for (let c = 0; c < n * n; c++) {
      const [x, y] = at(c);
      out += `<rect class="cell" data-c="${c}" x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="${ZONE[regions[c] % ZONE.length]}"/>`;
      if (r.dark[c]) out += `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="#2a2a30" opacity=".62" pointer-events="none"/>`;
    }
    // zone borders
    for (let c = 0; c < n * n; c++) {
      const [x, y] = at(c);
      const cx = c % n;
      const cy = Math.floor(c / n);
      if (cx < n - 1 && regions[c] !== regions[c + 1]) out += `<line x1="${x + cell}" y1="${y}" x2="${x + cell}" y2="${y + cell}" stroke="#1c1c1e" stroke-width="3"/>`;
      if (cy < n - 1 && regions[c] !== regions[c + n]) out += `<line x1="${x}" y1="${y + cell}" x2="${x + cell}" y2="${y + cell}" stroke="#1c1c1e" stroke-width="3"/>`;
    }
    const seals = s.marks.map((m) => (m === 1 ? 1 : 0));
    for (const t of torches) {
      const line = lineFrom(n, t.side, t.index);
      const stop = line.findIndex((c) => seals[c]);
      const lastCell = line[(stop < 0 ? n : stop) - 1];
      if (lastCell === undefined) continue;
      const [ax, ay] = at(line[0]).map((v) => v + cell / 2);
      const [bx, by] = at(lastCell).map((v) => v + cell / 2);
      const ext = stop < 0 ? cell / 2 : cell * 0.3;
      const ux = Math.sign(bx - ax || (t.side === 'L' ? 1 : t.side === 'R' ? -1 : 0));
      const uy = Math.sign(by - ay || (t.side === 'T' ? 1 : t.side === 'B' ? -1 : 0));
      out += `<line x1="${ax - ux * cell * 0.6}" y1="${ay - uy * cell * 0.6}" x2="${bx + ux * ext}" y2="${by + uy * ext}" stroke="#ffc928" stroke-width="${cell * 0.16}" stroke-linecap="round" opacity=".85" pointer-events="none"/>`;
    }
    for (let c = 0; c < n * n; c++) {
      const [x, y] = at(c);
      const m = s.marks[c];
      if (m === 1) {
        const bad = r.bad.has(c);
        out += `<rect x="${x + cell * 0.2}" y="${y + cell * 0.2}" width="${cell * 0.6}" height="${cell * 0.6}" rx="${cell * 0.12}" fill="${bad ? '#d23c3c' : '#1c1c1e'}" pointer-events="none"/>`;
        out += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.12}" fill="none" stroke="#f0b43c" stroke-width="2" pointer-events="none"/>`;
      }
      if (m === 2) out += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.07}" fill="#6b6b72" pointer-events="none"/>`;
    }
    torches.forEach((t, i) => {
      const k = t.index;
      let x = 0;
      let y = 0;
      if (t.side === 'L') [x, y] = [ox - cell * 0.42, oy + k * cell + cell / 2];
      if (t.side === 'R') [x, y] = [ox + n * cell + cell * 0.42, oy + k * cell + cell / 2];
      if (t.side === 'T') [x, y] = [ox + k * cell + cell / 2, oy - cell * 0.42];
      if (t.side === 'B') [x, y] = [ox + k * cell + cell / 2, oy + n * cell + cell * 0.42];
      const fill = r.torchBad[i] ? '#d23c3c' : t.value !== undefined && r.torchOk[i] ? '#2e8b57' : '#f0b43c';
      out += `<circle cx="${x}" cy="${y}" r="${cell * 0.3}" fill="${fill}"/>`;
      if (t.value !== undefined)
        out += `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" font-size="${cell * 0.34}" font-weight="700" fill="#1c1c1e">${t.value}</text>`;
    });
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
