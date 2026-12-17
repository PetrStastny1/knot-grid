// Shared shell for the three rule prototypes: header, rule strip, board host,
// undo/restart, level dots and the solved sheet. Neutral styling on purpose.
import undoIcon from 'lucide-static/icons/undo-2.svg?raw';
import restartIcon from 'lucide-static/icons/rotate-ccw.svg?raw';
import backIcon from 'lucide-static/icons/chevron-left.svg?raw';
import nextIcon from 'lucide-static/icons/chevron-right.svg?raw';
import './proto.css';

export interface RuleGame<S> {
  title: string;
  /** One short line, max ~8 words. */
  ruleLine: string;
  /** Inline SVG markup of an animated mini example. */
  ruleDemo: string;
  levelCount: number;
  init(level: number): S;
  render(host: HTMLElement, state: S, act: (next: S) => void): void;
  solved(state: S): boolean;
}

export function mount<S>(game: RuleGame<S>): void {
  const app = document.getElementById('app')!;
  app.innerHTML = `
    <header class="bar">
      <a class="icon-btn" href="../index.html" aria-label="All rules">${backIcon}</a>
      <div class="title"><strong>${game.title}</strong><span class="dots" role="tablist"></span></div>
      <span class="spacer"></span>
    </header>
    <section class="rule" aria-label="Rule">
      <div class="demo">${game.ruleDemo}</div>
      <p>${game.ruleLine}</p>
    </section>
    <main class="board-wrap"><div class="board" id="board"></div></main>
    <footer class="bar bottom">
      <button class="icon-btn" id="undo" aria-label="Undo">${undoIcon}</button>
      <button class="icon-btn" id="restart" aria-label="Restart">${restartIcon}</button>
    </footer>
    <div class="sheet" id="sheet" hidden>
      <div class="sheet-card">
        <p class="sheet-title">Solved</p>
        <p class="sheet-sub" id="sheet-sub"></p>
        <button class="primary" id="next">Next level ${nextIcon}</button>
      </div>
    </div>`;
  const board = document.getElementById('board')!;
  const dots = app.querySelector('.dots')!;
  const sheet = document.getElementById('sheet')!;
  const params = new URLSearchParams(location.search);
  let level = Math.min(game.levelCount - 1, Math.max(0, Number(params.get('level') ?? 1) - 1));
  let history: S[] = [];
  let state = game.init(level);
  const started = { at: performance.now() };

  const draw = () => {
    dots.innerHTML = [...Array(game.levelCount).keys()]
      .map((i) => `<button class="dot ${i === level ? 'on' : ''}" data-l="${i}" aria-label="Level ${i + 1}"></button>`)
      .join('');
    game.render(board, state, act);
    board.classList.toggle('done', game.solved(state));
  };
  const act = (next: S) => {
    if (game.solved(state)) return;
    history.push(state);
    state = next;
    draw();
    if (game.solved(state)) {
      const s = Math.round((performance.now() - started.at) / 1000);
      document.getElementById('sheet-sub')!.textContent = `Level ${level + 1} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      (document.getElementById('next') as HTMLButtonElement).hidden = level === game.levelCount - 1;
      setTimeout(() => (sheet.hidden = false), 650);
    }
  };
  const load = (l: number) => {
    level = l;
    history = [];
    state = game.init(level);
    started.at = performance.now();
    sheet.hidden = true;
    history.length = 0;
    draw();
  };
  dots.addEventListener('click', (e) => {
    const l = (e.target as HTMLElement).dataset.l;
    if (l !== undefined) load(Number(l));
  });
  document.getElementById('undo')!.onclick = () => {
    const prev = history.pop();
    if (prev === undefined) return;
    state = prev;
    sheet.hidden = true;
    draw();
  };
  document.getElementById('restart')!.onclick = () => load(level);
  document.getElementById('next')!.onclick = () => load(level + 1);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.hidden = true;
  });
  addEventListener('resize', draw);
  draw();
}

/** Board pixel geometry: square cells sized to the viewport, with gutters (in cells). */
export function geometry(n: number, gutter: { l: number; r: number; t: number; b: number }) {
  const wrap = document.querySelector('.board-wrap') as HTMLElement;
  const availW = wrap.clientWidth - 24;
  const availH = wrap.clientHeight - 24;
  const cols = n + gutter.l + gutter.r;
  const rows = n + gutter.t + gutter.b;
  const cell = Math.floor(Math.min(availW / cols, availH / rows, 72));
  return { cell, width: cell * cols, height: cell * rows, ox: gutter.l * cell, oy: gutter.t * cell };
}

export const svgNS = 'http://www.w3.org/2000/svg';
