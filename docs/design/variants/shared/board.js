// Mockup-only board renderer (not production code). Draws a real Torchlight
// 7x7 level (generator seed, 11 torches, unique solution) in a mid-game state.
export const LEVEL = {
  n: 7,
  regions: [0,0,0,0,0,0,0,5,0,6,0,0,6,3,5,6,6,6,6,6,3,5,1,6,6,6,6,3,4,1,1,1,1,1,3,4,4,4,2,2,1,3,4,4,4,2,2,1,3],
  torches: [
    { side: 'L', index: 5 }, { side: 'R', index: 1 }, { side: 'T', index: 0, value: 1 }, { side: 'T', index: 1 },
    { side: 'T', index: 3, value: 5 }, { side: 'T', index: 4 }, { side: 'T', index: 5 }, { side: 'T', index: 6 },
    { side: 'B', index: 0 }, { side: 'B', index: 2 }, { side: 'B', index: 3 },
  ],
  solution: [0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
};
// Mid-game: 4 of 7 seals placed, a few dot marks, last tap highlighted.
const PLACED = [7, 16, 38, 48];
const DOTS = [0, 1, 8, 14, 15, 21, 22];
const LAST = 38;

function lineFrom(n, side, index) {
  const out = [];
  for (let k = 0; k < n; k++) {
    if (side === 'L') out.push(index * n + k);
    if (side === 'R') out.push(index * n + (n - 1 - k));
    if (side === 'T') out.push(k * n + index);
    if (side === 'B') out.push((n - 1 - k) * n + index);
  }
  return out;
}

/**
 * theme: { defs, frame(w,h,ox,oy,size), zone(i), zoneBorder, gap, radius, beam(x1,y1,x2,y2,cell),
 *          dark, seal(x,y,cell,last), dot(x,y,cell), torch(x,y,cell,value,side), tileExtra?(x,y,cell,zone) }
 */
export function boardSVG(theme, cell, opts = {}) {
  const { n, regions, torches } = LEVEL;
  const g = opts.gutter ?? 0.72;
  const ox = g * cell;
  const oy = g * cell;
  const W = (n + 2 * g) * cell;
  const seals = new Array(n * n).fill(0);
  (opts.placed ?? PLACED).forEach((c) => (seals[c] = 1));
  const lit = new Array(n * n).fill(false);
  const beams = [];
  for (const t of torches) {
    const line = lineFrom(n, t.side, t.index);
    let stop = line.findIndex((c) => seals[c]);
    if (stop < 0) stop = n;
    line.slice(0, stop).forEach((c) => (lit[c] = true));
    beams.push({ t, line, stop });
  }
  const at = (c) => [ox + (c % n) * cell, oy + Math.floor(c / n) * cell];
  const gap = theme.gap ?? 2;
  let s = `<svg class="board-svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" xmlns="http://www.w3.org/2000/svg"><defs>${theme.defs ?? ''}</defs>`;
  s += theme.frame(W, W, ox, oy, n * cell);
  for (let c = 0; c < n * n; c++) {
    const [x, y] = at(c);
    s += `<rect x="${x + gap / 2}" y="${y + gap / 2}" width="${cell - gap}" height="${cell - gap}" rx="${theme.radius}" fill="${theme.zone(regions[c])}"/>`;
    if (theme.tileExtra) s += theme.tileExtra(x + gap / 2, y + gap / 2, cell - gap, regions[c]);
  }
  for (let c = 0; c < n * n; c++) {
    const [x, y] = at(c);
    if (c % n < n - 1 && regions[c] !== regions[c + 1]) s += `<line x1="${x + cell}" y1="${y - 0.5}" x2="${x + cell}" y2="${y + cell + 0.5}" ${theme.zoneBorder}/>`;
    if (Math.floor(c / n) < n - 1 && regions[c] !== regions[c + n]) s += `<line x1="${x - 0.5}" y1="${y + cell}" x2="${x + cell + 0.5}" y2="${y + cell}" ${theme.zoneBorder}/>`;
  }
  for (const b of beams) {
    if (b.stop === 0) continue;
    const [ax, ay] = at(b.line[0]).map((v) => v + cell / 2);
    const [bx, by] = at(b.line[b.stop - 1]).map((v) => v + cell / 2);
    const dir = { L: [1, 0], R: [-1, 0], T: [0, 1], B: [0, -1] }[b.t.side];
    const end = b.stop === n ? cell * 0.5 : cell * 0.34;
    s += theme.beam(ax - dir[0] * cell * 0.62, ay - dir[1] * cell * 0.62, bx + dir[0] * end, by + dir[1] * end, cell);
  }
  for (let c = 0; c < n * n; c++) {
    const [x, y] = at(c);
    if (!lit[c] && !seals[c]) s += `<rect x="${x + gap / 2}" y="${y + gap / 2}" width="${cell - gap}" height="${cell - gap}" rx="${theme.radius}" ${theme.dark}/>`;
    if (seals[c]) s += theme.seal(x, y, cell, c === LAST);
    if ((opts.dots ?? DOTS).includes(c) && !seals[c]) s += theme.dot(x, y, cell);
  }
  for (const t of torches) {
    const k = t.index;
    const d = cell * 0.38;
    let x;
    let y;
    if (t.side === 'L') [x, y] = [ox - d, oy + k * cell + cell / 2];
    if (t.side === 'R') [x, y] = [ox + n * cell + d, oy + k * cell + cell / 2];
    if (t.side === 'T') [x, y] = [ox + k * cell + cell / 2, oy - d];
    if (t.side === 'B') [x, y] = [ox + k * cell + cell / 2, oy + n * cell + d];
    s += theme.torch(x, y, cell, t.value, t.side);
  }
  return s + '</svg>';
}
