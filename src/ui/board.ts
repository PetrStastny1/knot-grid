// Accessible DOM board: tiles are buttons; beams and torches are decorative layers
// whose lengths animate with CSS transitions when seals change.
import type { Evaluation, FixtureKind, Puzzle, Torch } from '../game/logic/torchlight.ts';
import { lightTree } from '../game/logic/torchlight.ts';
import { t } from '../i18n/index.ts';
import { icon } from './icons.ts';

/** Width of the torch rim around the tiles, in cells. Small enough for 7x7 at 44 px on a 390 px phone. */
export const RIM = 0.56;
const TORCH_GAP = RIM / 2 + 0.5;
const ZONE_TONES = 8;
/** Where a beam stops in front of a seal, from the seal's centre, in cells. */
const SEAL_FACE = 0.34;

export interface BoardView {
  seals: ReadonlySet<number>;
  marks: ReadonlySet<number>;
  evaluation: Evaluation;
}

/** A straight stretch of light between the torch, turns, splits and the board edge. */
interface Run {
  el: HTMLElement;
  /** Node indices in travel order. */
  nodes: number[];
  /** Run index this run continues from, -1 at the torch. */
  parent: number;
  /** Distance from the run start to the centre of nodes[0]. */
  lead: number;
  /** Full length when nothing blocks it. */
  full: number;
  /** Path distance from the torch to the run start (animation delay). */
  offset: number;
}

interface TorchBeam {
  torch: Torch;
  cells: number[];
  runs: Run[];
  el: HTMLElement;
}

export interface Board {
  readonly element: HTMLElement;
  update(view: BoardView, changed?: number): void;
  /** Fits the board into a box; returns the cell size in px. */
  layout(maxWidth: number, maxHeight: number): number;
  focusCell(cell: number): void;
  focusedCell(): number;
  ignite(): void;
  celebrate(): void;
  /** 'slip' marks a wrong seal that just cost a flame. */
  flash(cell: number, kind: 'hint' | 'remove' | 'slip'): void;
  teach(cell: number | null): void;
}

export function boardFitsCells(n: number, maxWidth: number, maxHeight: number): number {
  return Math.floor(Math.min(maxWidth, maxHeight) / (n + 2 * RIM));
}

const FIXTURE_CLASS: Record<FixtureKind, string> = { '/': 'mirror mirror-up', '\\': 'mirror mirror-down', pillar: 'pillar', prism: 'prism' };
const FIXTURE_LABEL: Record<FixtureKind, 'a11yMirror' | 'a11yPillar' | 'a11yPrism'> = { '/': 'a11yMirror', '\\': 'a11yMirror', pillar: 'a11yPillar', prism: 'a11yPrism' };

export function createBoard(puzzle: Puzzle, onTile: (cell: number, alt: boolean) => void): Board {
  const { n, zones, torches, fixtures, altars } = puzzle;
  const col = (c: number) => c % n;
  const root = document.createElement('div');
  root.className = 'board';
  root.style.setProperty('--n', String(n));
  root.style.setProperty('--rim', String(RIM));
  const plate = document.createElement('div');
  plate.className = 'board-plate';
  const tilesEl = document.createElement('div');
  tilesEl.className = 'tiles';
  tilesEl.setAttribute('role', 'group');
  const beamsEl = document.createElement('div');
  beamsEl.className = 'beams';
  beamsEl.setAttribute('aria-hidden', 'true');
  const torchesEl = document.createElement('div');
  torchesEl.className = 'torches';
  const hand = document.createElement('div');
  hand.className = 'teach-hand';
  hand.setAttribute('aria-hidden', 'true');
  // A finger above the tap ring, so the first tap reads as "touch here".
  hand.innerHTML = `<span class="teach-ring"></span><span class="teach-finger">${icon('pointer')}</span>`;
  // The first two lessons have no torches: zones show in full colour.
  if (puzzle.rules) root.classList.add('no-light');
  root.append(plate, tilesEl, beamsEl, torchesEl, hand);

  const fixtureAt = new Map(fixtures.map((f) => [f.cell, f.kind]));
  const altarSet = new Set(altars);
  // Zone patterns: neighbouring zones get different stones where possible.
  const tone = new Map<number, number>();
  const zoneCount = Math.max(...zones) + 1;
  for (let z = 0; z < zoneCount; z++) {
    const near = new Set<number>();
    zones.forEach((id, c) => {
      if (id !== z) return;
      for (const o of [c - 1, c + 1, c - n, c + n]) {
        const sameRow = Math.abs((o % n) - (c % n)) <= 1;
        if (o >= 0 && o < n * n && sameRow && zones[o] !== z && tone.has(zones[o])) near.add(tone.get(zones[o])!);
      }
    });
    let pick = z % ZONE_TONES;
    for (let k = 0; k < ZONE_TONES && near.has(pick); k++) pick = (pick + 1) % ZONE_TONES;
    tone.set(z, pick);
  }

  const tiles: HTMLButtonElement[] = [];
  for (let c = 0; c < n * n; c++) {
    const x = c % n;
    const y = Math.floor(c / n);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.dataset.cell = String(c);
    b.tabIndex = c === 0 ? 0 : -1;
    b.style.setProperty('--d', String(x + y));
    const kind = fixtureAt.get(c);
    if (kind) {
      b.className = `tile fixture ${FIXTURE_CLASS[kind]}`;
      b.disabled = true;
      b.innerHTML = '<span class="fx"></span>';
    } else {
      const zt = tone.get(zones[c])!;
      b.classList.add(`zt${zt}`);
      b.style.setProperty('--zone', `var(--zone-${zt})`);
      const edge = (o: number, ok: boolean) => !ok || zones[o] !== zones[c];
      b.classList.toggle('et', edge(c - n, y > 0));
      b.classList.toggle('eb', edge(c + n, y < n - 1));
      b.classList.toggle('el', edge(c - 1, x > 0));
      b.classList.toggle('er', edge(c + 1, x < n - 1));
      if (altarSet.has(c)) b.classList.add('altar');
    }
    tiles.push(b);
  }
  tilesEl.append(...tiles);

  let pressTimer = 0;
  let longPressed = false;
  tilesEl.addEventListener('pointerdown', (e) => {
    const tile = (e.target as HTMLElement).closest<HTMLButtonElement>('.tile');
    if (!tile || tile.disabled || e.pointerType === 'mouse') return;
    longPressed = false;
    window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      longPressed = true;
      onTile(Number(tile.dataset.cell), true);
    }, 420);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) tilesEl.addEventListener(type, () => window.clearTimeout(pressTimer));
  tilesEl.addEventListener('click', (e) => {
    const tile = (e.target as HTMLElement).closest<HTMLButtonElement>('.tile');
    if (!tile || tile.disabled) return;
    if (longPressed) {
      longPressed = false;
      return;
    }
    focusCell(Number(tile.dataset.cell), false);
    onTile(Number(tile.dataset.cell), false);
  });
  tilesEl.addEventListener('contextmenu', (e) => {
    const tile = (e.target as HTMLElement).closest<HTMLButtonElement>('.tile');
    e.preventDefault();
    if (!tile || tile.disabled || longPressed) return;
    onTile(Number(tile.dataset.cell), true);
  });

  // Beams: static geometry per torch, split into straight runs; only visible lengths change.
  const center = (c: number): [number, number] => [RIM + (c % n) + 0.5, RIM + Math.floor(c / n) + 0.5];
  const beams: TorchBeam[] = torches.map((torch, i) => {
    const nodes = lightTree(n, torch, fixtures);
    const runs: Run[] = [];
    const runOf = new Map<number, number>();
    let start: [number, number] = [0, 0];
    const addRun = (from: [number, number], first: number, parent: number, lead: number, offset: number) => {
      const el = document.createElement('div');
      el.className = 'beam off';
      el.style.setProperty('--x', String(from[0]));
      el.style.setProperty('--y', String(from[1]));
      el.style.setProperty('--a', `${Math.atan2(nodes[first].dy, nodes[first].dx)}rad`);
      el.style.setProperty('--len', '0');
      beamsEl.append(el);
      runs.push({ el, nodes: [], parent, lead, full: 0, offset });
      return runs.length - 1;
    };
    nodes.forEach((node, k) => {
      const prev = node.parent >= 0 ? nodes[node.parent] : null;
      let r: number;
      if (!prev) {
        const [cx, cy] = center(node.cell);
        start = [cx - node.dx * TORCH_GAP, cy - node.dy * TORCH_GAP];
        r = addRun(start, k, -1, TORCH_GAP, 0);
      } else if (prev.dx === node.dx && prev.dy === node.dy && !fixtureAt.has(prev.cell)) r = runOf.get(node.parent)!;
      else {
        const pr = runOf.get(node.parent)!;
        const parentRun = runs[pr];
        r = addRun(center(prev.cell), k, pr, 1, parentRun.offset + parentRun.lead + parentRun.nodes.length - 1);
      }
      runOf.set(k, r);
      runs[r].nodes.push(k);
    });
    for (const run of runs) {
      const last = nodes[run.nodes[run.nodes.length - 1]];
      const lastDist = run.lead + run.nodes.length - 1;
      const kind = fixtureAt.get(last.cell);
      run.full = kind === 'pillar' ? lastDist - 0.5 : kind ? lastDist : lastDist + 0.5;
    }
    const torchEl = document.createElement('div');
    torchEl.className = 'torch';
    torchEl.style.setProperty('--x', String(start[0]));
    torchEl.style.setProperty('--y', String(start[1]));
    torchEl.style.setProperty('--i', String(i));
    torchEl.setAttribute('role', 'img');
    if (torch.reach === undefined) {
      torchEl.innerHTML = `<span class="torch-glow"></span><span class="torch-cup">${icon('flame', 'ic flame')}</span>`;
      torchEl.setAttribute('aria-label', t('a11yTorch'));
    } else {
      torchEl.classList.add('numbered');
      torchEl.innerHTML = `<span class="torch-glow"></span><span class="torch-cup"><b>${torch.reach}</b></span>`;
      torchEl.setAttribute('aria-label', t('a11yTorchReach', { n: torch.reach }));
    }
    torchesEl.append(torchEl);
    return { torch, cells: nodes.map((node) => node.cell), runs, el: torchEl };
  });

  const fxEl = document.createElement('div');
  fxEl.className = 'board-fx';
  fxEl.setAttribute('aria-hidden', 'true');
  root.append(fxEl);
  const calm = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** A ring of gold sparks where a seal lands. Few nodes, CSS only, removed when done. */
  function sparks(c: number) {
    if (calm()) return;
    const [x, y] = center(c);
    for (let k = 0; k < 10; k++) {
      const p = document.createElement('i');
      const a = (k / 10) * Math.PI * 2 + (k % 2) * 0.3;
      const d = 0.55 + (k % 3) * 0.18;
      p.style.setProperty('--x', String(x));
      p.style.setProperty('--y', String(y));
      p.style.setProperty('--tx', (Math.cos(a) * d).toFixed(3));
      p.style.setProperty('--ty', (Math.sin(a) * d).toFixed(3));
      p.addEventListener('animationend', () => p.remove());
      fxEl.append(p);
    }
  }

  let current: BoardView | null = null;
  let focused = 0;
  let ignited = false;

  function drawBeams(seals: ReadonlySet<number>) {
    for (const beam of beams) {
      const reached: boolean[] = [];
      beam.runs.forEach((run, r) => {
        const open = ignited && (run.parent < 0 || reached[run.parent]);
        const stop = run.nodes.findIndex((k) => seals.has(beam.cells[k]));
        reached[r] = open && stop < 0;
        const len = !open ? 0 : stop < 0 ? run.full : Math.max(0, run.lead + stop - SEAL_FACE);
        run.el.style.setProperty('--len', len.toFixed(3));
        // Runs after a turn start later, so the light visibly travels around it.
        run.el.style.setProperty('--delay', `${Math.round(run.offset * 26)}ms`);
        run.el.classList.toggle('off', len <= 0.001);
      });
    }
  }

  function tileLabel(c: number, view: BoardView): string {
    const parts = [t('a11yTile', { row: Math.floor(c / n) + 1, col: (c % n) + 1 })];
    const kind = fixtureAt.get(c);
    if (kind) parts.push(t(FIXTURE_LABEL[kind]));
    else if (view.seals.has(c)) parts.push(t('a11ySeal'));
    else if (view.marks.has(c)) parts.push(t('a11yMark'));
    if (altarSet.has(c)) parts.push(t('a11yAltar'));
    if (view.evaluation.dark[c]) parts.push(t('a11yDark'));
    return parts.join(', ');
  }

  function focusCell(c: number, moveFocus = true) {
    tiles[focused].tabIndex = -1;
    focused = c;
    tiles[c].tabIndex = 0;
    if (moveFocus) tiles[c].focus({ preventScroll: true });
  }

  return {
    element: root,
    update(view, changed) {
      const prevSeals = current ? new Set(current.seals) : null;
      const prevLit = current ? current.evaluation.light.map((l, c) => l > 0 && !current!.seals.has(c) && !current!.evaluation.dark[c]) : null;
      current = { ...view, seals: new Set(view.seals), marks: new Set(view.marks) };
      const ev = view.evaluation;
      for (let c = 0; c < n * n; c++) {
        if (fixtureAt.has(c)) continue;
        const tile = tiles[c];
        const seal = view.seals.has(c);
        const wasSeal = prevSeals?.has(c) ?? false;
        const isLit = ev.light[c] > 0 && !seal && !ev.dark[c];
        tile.classList.toggle('lit', isLit);
        // A tile the light just reached kindles; one that just lost it gutters. Timed to the beam.
        if (prevLit && ignited && isLit !== prevLit[c] && !seal) {
          const from = changed ?? c;
          const dist = Math.abs((from % n) - col(c)) + Math.abs(Math.floor(from / n) - Math.floor(c / n));
          tile.style.setProperty('--kd', `${dist * 26 + 60}ms`);
          tile.classList.remove('kindle', 'douse');
          void tile.offsetWidth;
          tile.classList.add(isLit ? 'kindle' : 'douse');
        }
        tile.classList.toggle('dark', ev.dark[c]);
        tile.classList.toggle('doomed', ev.doomed.has(c));
        tile.classList.toggle('seal', seal);
        tile.classList.toggle('mark', view.marks.has(c));
        tile.classList.toggle('clash', ev.clashing.has(c));
        tile.classList.toggle('zone-done', ev.sealedZones.has(zones[c]));
        if (altarSet.has(c)) tile.dataset.beams = String(Math.min(2, ev.light[c]));
        if (seal !== wasSeal || !prevSeals)
          tile.innerHTML = `${seal ? '<span class="medal"><i></i></span>' : ''}${altarSet.has(c) ? '<span class="altar-mark"></span>' : ''}<span class="ember"></span>`;
        if (seal && !wasSeal && changed === c) {
          tile.classList.remove('thud');
          void tile.offsetWidth;
          tile.classList.add('thud');
          sparks(c);
          root.classList.remove('thump');
          void root.offsetWidth;
          root.classList.add('thump');
        }
        tile.setAttribute('aria-label', tileLabel(c, view));
      }
      ev.torchState.forEach((s, i) => {
        beams[i].el.classList.toggle('exact', s === 'exact');
        beams[i].el.classList.toggle('under', s === 'under');
      });
      drawBeams(view.seals);
    },
    layout(maxWidth, maxHeight) {
      const cell = Math.max(24, Math.min(96, boardFitsCells(n, maxWidth, maxHeight)));
      root.style.setProperty('--cell', `${cell}px`);
      return cell;
    },
    focusCell,
    focusedCell: () => focused,
    ignite() {
      ignited = true;
      root.classList.add('ignited');
      if (current) drawBeams(current.seals);
    },
    celebrate() {
      root.classList.add('solved');
    },
    flash(cell, kind) {
      const tile = tiles[cell];
      tile.classList.remove('flash-hint', 'flash-remove', 'flash-slip');
      void tile.offsetWidth;
      tile.classList.add(`flash-${kind}`);
    },
    teach(cell) {
      root.classList.toggle('teaching', cell !== null);
      if (cell === null) return;
      const [x, y] = center(cell);
      hand.style.setProperty('--x', String(x));
      hand.style.setProperty('--y', String(y));
    },
  };
}
