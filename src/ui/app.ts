// Screens and flow: home, play (campaign and daily), chambers, relics, settings.
import { CHAMBERS, type Element, STREAK_RELICS } from '../game/logic/campaign.ts';
import { dailyPuzzle, dailyVariant, msUntilNextUtcDay, utcDateOf } from '../game/logic/daily.ts';
import { nextHint } from '../game/logic/hint.ts';
import {
  HINT_PRICE,
  REWARD,
  VAULT_AFTER,
  buyHint,
  chargeSlips,
  chamberComplete,
  chamberGoldCount,
  chamberSolvedCount,
  chamberUnlocked,
  completeDaily,
  completeLevel,
  dailyUnlocked,
  flamesFor,
  type Flames,
  currentStreak,
  grantHint,
  levelCount,
  levelKey,
  levelUnlocked,
  nextLevel,
  spendHint,
  type LevelRef,
  type Progress,
  type Slips,
} from '../game/logic/progress.ts';
import { type Puzzle, elementsOf, evaluate, rightCells, usesLight, usesTouch } from '../game/logic/torchlight.ts';
import type { Audio } from '../game/feedback/audio.ts';
import type { SaveData, SaveHandle } from '../game/storage/save.ts';
import { campaign, dailyPools } from '../content/levels.ts';
import { chamberName, detectLanguage, relicName, setLanguage, t } from '../i18n/index.ts';
import type { PlatformAdapter } from '../platform/types.ts';
import { type Board, RIM, createBoard } from './board.ts';
import { icon } from './icons.ts';

const ALL_RELICS = [...CHAMBERS.map((c) => c.relic), ...STREAK_RELICS.map((s) => s.relic)];
const IDLE_MS = 5000;
const DESKTOP_QUERY = '(min-width: 1000px) and (min-height: 560px)';

type Mode = { kind: 'level'; ref: LevelRef } | { kind: 'daily'; date: string; known: Element[] };

interface Play {
  mode: Mode;
  puzzle: Puzzle;
  board: Board;
  seals: Set<number>;
  marks: Set<number>;
  history: { seals: number[]; marks: number[] }[];
  hinted: boolean;
  slips: Slips;
  startedAt: number;
  tool: 'seal' | 'mark';
  done: boolean;
  started: boolean;
}

export interface AppDeps {
  root: HTMLElement;
  platform: PlatformAdapter;
  save: SaveHandle;
  audio: Audio;
  now: () => number;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

function formatCountdown(ms: number): string {
  const s = Math.floor(ms / 1000);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function startApp({ root, platform, save, audio, now }: AppDeps) {
  let play: Play | null = null;
  let clock = 0;
  const screen = document.createElement('main');
  screen.className = 'screen';
  const layer = document.createElement('div');
  layer.className = 'layer';
  root.append(screen, layer);

  // Ambient loops (torch flicker, beam glint, embers) hold still after a short idle,
  // so a board nobody touches does not keep repainting. See .idle in app.css.
  let idleTimer = 0;
  const wake = () => {
    document.documentElement.classList.remove('idle');
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => document.documentElement.classList.add('idle'), IDLE_MS);
  };
  for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, wake, { capture: true, passive: true });
  wake();

  const data = () => save.get();
  const progress = () => data().progress;
  const update = (patch: Partial<SaveData>) => save.set({ ...data(), ...patch });
  const setProgress = (p: Progress) => update({ progress: p });
  const reducedMotion = () => data().settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => platform.deviceType() === 'desktop' || matchMedia(DESKTOP_QUERY).matches;

  function applySettings() {
    const s = data().settings;
    setLanguage(s.language ?? detectLanguage(platform.locale(), navigator.languages));
    document.documentElement.classList.toggle('reduce-motion', reducedMotion());
    audio.setEnabled(s.sound && !platform.portalMuted() && !adPlaying);
    audio.setMusic(s.music);
    document.title = t('title');
  }
  let adPlaying = false;
  platform.onPortalMutedChange(applySettings);

  /** Large boards only where 8x8 keeps 44 px cells. */
  const largeBoardFits = () => isDesktop() || Math.min(innerWidth - 24, innerHeight - 300) >= Math.ceil((8 + 2 * RIM) * 44);

  const dailyCache = new Map<string, Puzzle>();
  function puzzleOf(mode: Mode): Puzzle {
    if (mode.kind === 'level') return campaign[mode.ref.chamber].levels[mode.ref.level];
    const key = boardKey(mode);
    if (!dailyCache.has(key)) dailyCache.set(key, dailyPuzzle(mode.date, mode.known, dailyPools));
    return dailyCache.get(key)!;
  }
  const boardKey = (mode: Mode) => (mode.kind === 'daily' ? `daily/${mode.date}/${dailyVariant(mode.known)}` : levelKey(mode.ref));

  /** Elements the player has met: everything in the levels they solved. */
  function knownElements(): Element[] {
    const solved = progress().solved;
    const known = new Set<Element>();
    campaign.forEach((c, chamber) => c.levels.forEach((q, level) => levelKey({ chamber, level }) in solved && elementsOf(q).forEach((e) => known.add(e))));
    return [...known];
  }
  const todaysDaily = (): Mode => ({ kind: 'daily', date: utcDateOf(now()), known: knownElements() });

  function coinChip() {
    return `<span class="chip coins" data-coins>${icon('coins')}<b>${progress().coins}</b></span>`;
  }

  function leavePlay() {
    stageObserver.disconnect();
    if (!play) return;
    platform.gameplayStop();
    play = null;
  }

  function closeLayer() {
    layer.replaceChildren();
    layer.className = 'layer';
  }

  // ----------------------------------------------------------------- home
  function showHome() {
    leavePlay();
    closeLayer();
    wake();
    const p = progress();
    const next = nextLevel(p);
    const today = utcDateOf(now());
    const dailyDone = p.daily.last === today;
    const dailyOpen = dailyUnlocked(p);
    const streak = currentStreak(p, today);
    const found = p.relics.length;
    screen.className = 'screen home';
    screen.innerHTML = `
      <header class="home-top">
        ${coinChip()}
        <button class="round" data-act="settings" aria-label="${t('settings')}">${icon('settings')}</button>
      </header>
      <section class="home-hero">
        <div class="logo">
          <h1>${t('title')}</h1>
          <p>${t('tagline')}</p>
        </div>
        <div class="door-art" aria-hidden="true">
          <div class="door-halo"></div>
          <div class="door-ring"><div class="door-runes"></div></div>
          <div class="door-mini"></div>
        </div>
      </section>
      <nav class="home-actions">
        <div class="logo logo-desk" aria-hidden="true"><h1>${t('title')}</h1><p>${t('tagline')}</p></div>
        <button class="play-medal" data-act="continue">
          <span class="pm-face">${icon('play', 'ic pm-ico')}<strong>${next ? t('continue') : t('chambers')}</strong></span>
          ${next ? `<small>${esc(chamberName(CHAMBERS[next.chamber].id))} ${next.level + 1}/${levelCount(next.chamber)}</small>` : ''}
        </button>
        ${
          dailyOpen
            ? `<button class="daily-card ${dailyDone ? 'done' : 'fresh'}" data-act="daily">
          <span class="medal-ico">${icon(dailyDone ? 'check' : 'diamond')}</span>
          <span class="txt"><strong>${t('daily')}</strong>
            <span data-countdown="${dailyDone ? 'solved' : 'ready'}">${dailyDone ? t('dailySolved', { time: formatCountdown(msUntilNextUtcDay(now())) }) : t('dailyReady')}${streak ? ` · ${t('streak', { n: streak })}` : ''}</span>
          </span>
          ${icon('chevron-right', 'ic go')}
        </button>`
            : `<button class="daily-card locked" data-act="daily" disabled>
          <span class="medal-ico">${icon('lock')}</span>
          <span class="txt"><strong>${t('daily')}</strong><span>${t('dailyLocked', { chamber: chamberName(CHAMBERS[0].id) })}</span></span>
        </button>`
        }
        <div class="row2">
          <button class="tile-btn" data-act="chambers">${icon('map')}<span>${t('chambers')}</span></button>
          <button class="tile-btn" data-act="relics" aria-label="${t('relics')} · ${t('relicsCount', { n: found, total: ALL_RELICS.length })}">${icon('amphora')}<span>${t('relics')}</span><em class="badge">${found}/${ALL_RELICS.length}</em></button>
        </div>
        ${save.isPersistent() ? '' : `<p class="note">${t('progressNotSaved')}</p>`}
      </nav>`;
    drawDoorMini(screen.querySelector('.door-mini')!);
    screen.querySelector('[data-act=continue]')!.addEventListener('click', () => {
      audio.play('tap');
      if (next) startLevel(next);
      else showChambers();
    });
    screen.querySelector('[data-act=daily]')!.addEventListener('click', () => {
      if (!dailyUnlocked(progress())) return;
      audio.play('tap');
      startPlay(todaysDaily());
    });
    screen.querySelector('[data-act=chambers]')!.addEventListener('click', () => (audio.play('tap'), showChambers()));
    screen.querySelector('[data-act=relics]')!.addEventListener('click', () => (audio.play('tap'), showRelics()));
    screen.querySelector('[data-act=settings]')!.addEventListener('click', () => showSettings());
    tickClock();
  }

  /** A decorative, solved board inside the temple door on the home screen. */
  function drawDoorMini(host: HTMLElement) {
    const p = campaign[1].levels[3];
    const board = createBoard(p, () => undefined);
    board.element.classList.add('static');
    board.element.inert = true;
    host.append(board.element);
    const seals = new Set(p.seals);
    board.update({ seals, marks: new Set(), evaluation: evaluate(p, seals) });
    const fit = () => board.layout(host.clientWidth, host.clientHeight);
    fit();
    requestAnimationFrame(() => {
      fit();
      board.ignite();
    });
  }

  function tickClock() {
    window.clearInterval(clock);
    clock = window.setInterval(() => {
      const el = screen.querySelector<HTMLElement>('[data-countdown=solved]');
      if (!el) return;
      const today = utcDateOf(now());
      if (progress().daily.last !== today) return showHome();
      el.textContent = `${t('dailySolved', { time: formatCountdown(msUntilNextUtcDay(now())) })} · ${t('streak', { n: currentStreak(progress(), today) })}`;
    }, 1000);
  }

  // ------------------------------------------------------------- chambers
  function showChambers() {
    leavePlay();
    closeLayer();
    const p = progress();
    screen.className = 'screen list';
    screen.innerHTML = `
      <header class="bar">
        <button class="round" data-act="home" aria-label="${t('back')}">${icon('chevron-left')}</button>
        <div class="mid"><strong>${t('chambers')}</strong></div>
        ${coinChip()}
      </header>
      <div class="map-scroll"><svg class="map-path" aria-hidden="true"><path d=""/><path class="done" d=""/></svg>
      <ol class="chamber-list chamber-map">${CHAMBERS.map((c, i) => {
        const open = chamberUnlocked(p, i);
        const tooSmall = c.largeBoard && !largeBoardFits();
        const solvedCount = chamberSolvedCount(p, i);
        const total = levelCount(i);
        const gold = chamberGoldCount(p, i);
        const note = !open ? (c.largeBoard ? t('lockedVault', { n: VAULT_AFTER }) : t('locked')) : tooSmall ? t('largeScreen') : `${solvedCount}/${total}`;
        const current = open && !tooSmall && !chamberComplete(p, i) && !c.largeBoard;
        return `<li class="${i % 2 ? 'right' : 'left'}"><button class="chamber ${open && !tooSmall ? '' : 'locked'} ${chamberComplete(p, i) ? 'complete' : ''} ${current ? 'current' : ''}" data-chamber="${i}" ${open && !tooSmall ? '' : 'disabled'}>
          <span class="chamber-relic">${icon(open ? c.relic : 'lock')}${c.largeBoard ? '' : `<em>${i + 1}</em>`}</span>
          <span class="chamber-txt"><strong>${esc(chamberName(c.id))}</strong><span>${note}${gold && gold === total ? ` · ${t('allGold')}` : ''}</span>
          <span class="chamber-bar"><i style="width:${(solvedCount / total) * 100}%"></i></span></span>
        </button></li>`;
      }).join('')}</ol></div>`;
    screen.querySelector('[data-act=home]')!.addEventListener('click', showHome);
    drawMapPath();
    screen.querySelector('.chamber.current')?.scrollIntoView({ block: 'center' });
    screen.querySelectorAll<HTMLButtonElement>('[data-chamber]').forEach((b) =>
      b.addEventListener('click', () => {
        audio.play('tap');
        showLevels(Number(b.dataset.chamber));
      }),
    );
  }

  /** The dashed path that winds through the chamber medallions; the walked part is gold. */
  function drawMapPath() {
    const scroll = screen.querySelector<HTMLElement>('.map-scroll');
    const svg = scroll?.querySelector<SVGSVGElement>('.map-path');
    if (!scroll || !svg) return;
    const box = scroll.getBoundingClientRect();
    const pts = [...scroll.querySelectorAll<HTMLElement>('.chamber-relic')].map((el) => {
      const r = el.getBoundingClientRect();
      return [r.left - box.left + r.width / 2, r.top - box.top + scroll.scrollTop + r.height / 2, el.closest('.chamber')!.classList.contains('complete') ? 1 : 0] as const;
    });
    svg.setAttribute('width', String(scroll.scrollWidth));
    svg.setAttribute('height', String(scroll.scrollHeight));
    const seg = (a: (typeof pts)[number], b: (typeof pts)[number]) => {
      const my = (a[1] + b[1]) / 2;
      return `M${a[0]} ${a[1]} C${a[0]} ${my} ${b[0]} ${my} ${b[0]} ${b[1]}`;
    };
    const all = pts.slice(1).map((b, k) => seg(pts[k], b)).join(' ');
    const walked = pts.slice(1).flatMap((b, k) => (pts[k][2] ? [seg(pts[k], b)] : [])).join(' ');
    const [base, done] = svg.querySelectorAll('path');
    base.setAttribute('d', all);
    done.setAttribute('d', walked);
  }

  function showLevels(chamber: number) {
    const p = progress();
    const c = CHAMBERS[chamber];
    layer.className = 'layer open';
    layer.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(chamberName(c.id))}">
      <header class="sheet-head"><h2>${esc(chamberName(c.id))}</h2>
        <button class="round" data-act="close" aria-label="${t('close')}">${icon('x')}</button></header>
      <div class="level-grid">${Array.from({ length: levelCount(chamber) }, (_, level) => {
        const key = levelKey({ chamber, level });
        const solved = key in p.solved;
        const open = levelUnlocked(p, { chamber, level });
        return `<button class="level ${solved ? (p.solved[key] === 3 ? 'gold' : 'solved') : ''}" data-level="${level}" ${open ? '' : 'disabled'} aria-label="${level + 1}">
          ${open ? `<b>${level + 1}</b>` : icon('lock')}${solved ? `<i class="lv-flames">${flameRow(p.solved[key])}</i>` : ''}</button>`;
      }).join('')}</div></div>`;
    layer.querySelector('[data-act=close]')!.addEventListener('click', closeLayer);
    layer.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) =>
      b.addEventListener('click', () => {
        audio.play('tap');
        startLevel({ chamber, level: Number(b.dataset.level) });
      }),
    );
  }

  // --------------------------------------------------------------- relics
  function showRelics() {
    leavePlay();
    closeLayer();
    const p = progress();
    screen.className = 'screen list';
    screen.innerHTML = `
      <header class="bar">
        <button class="round" data-act="home" aria-label="${t('back')}">${icon('chevron-left')}</button>
        <div class="mid"><strong>${t('relics')}</strong><span>${t('relicsCount', { n: p.relics.length, total: ALL_RELICS.length })}</span></div>
        ${coinChip()}
      </header>
      <div class="album">${ALL_RELICS.map((r) => {
        const owned = p.relics.includes(r);
        const chamber = CHAMBERS.find((c) => c.relic === r);
        const streak = STREAK_RELICS.find((s) => s.relic === r);
        const gilded = chamber && chamberGoldCount(p, CHAMBERS.indexOf(chamber)) === chamber.slots.length;
        const source = chamber ? chamberName(chamber.id) : t('streakRelic', { n: streak!.days });
        return `<div class="relic-card ${owned ? 'owned' : ''} ${gilded ? 'gilded' : ''}">
          <span class="relic-ico ${owned ? 'owned' : ''}">${icon(owned ? r : 'lock')}</span>
          <strong>${owned ? esc(relicName(r)) : '?'}</strong><span>${esc(source)}</span></div>`;
      }).join('')}</div>`;
    screen.querySelector('[data-act=home]')!.addEventListener('click', showHome);
  }

  // ------------------------------------------------------------- settings
  function showSettings() {
    const s = data().settings;
    const inPlay = play !== null && !play.done;
    layer.className = 'layer open';
    const toggle = (key: string, on: boolean, label: string) =>
      `<button class="toggle" data-set="${key}" role="switch" aria-checked="${on}"><span>${label}</span><i></i></button>`;
    layer.innerHTML = `<div class="sheet small" role="dialog" aria-modal="true" aria-label="${t('settings')}">
      <header class="sheet-head"><h2>${t('settings')}</h2><button class="round" data-act="close" aria-label="${t('close')}">${icon('x')}</button></header>
      ${toggle('sound', s.sound, t('sound'))}
      ${toggle('music', s.music, t('music'))}
      ${toggle('reducedMotion', s.reducedMotion, t('reducedMotion'))}
      <div class="seg" role="radiogroup" aria-label="${t('language')}">
        <span>${t('language')}</span>
        ${(['auto', 'en', 'cs'] as const)
          .map((l) => `<button role="radio" data-lang="${l}" aria-checked="${(s.language ?? 'auto') === l}">${l === 'auto' ? t('languageAuto') : l.toUpperCase()}</button>`)
          .join('')}
      </div>
      ${inPlay ? `<button class="btn-ghost wide" data-act="restart">${icon('rotate-ccw')}${t('restart')}</button>` : ''}
      ${inPlay ? `<button class="btn-ghost wide" data-act="home">${icon('chevron-left')}${t('home')}</button>` : ''}
    </div>`;
    platform.gameplayStop();
    const close = () => {
      closeLayer();
      if (play?.started && !play.done) platform.gameplayStart();
    };
    layer.querySelector('[data-act=close]')!.addEventListener('click', close);
    layer.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((b) =>
      b.addEventListener('click', () => {
        const key = b.dataset.set as 'sound' | 'music' | 'reducedMotion';
        update({ settings: { ...data().settings, [key]: !data().settings[key] } });
        applySettings();
        b.setAttribute('aria-checked', String(data().settings[key]));
        audio.play('tap');
      }),
    );
    layer.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        const l = b.dataset.lang;
        update({ settings: { ...data().settings, language: l === 'en' || l === 'cs' ? l : null } });
        applySettings();
        closeLayer();
        if (play) startPlay(play.mode);
        else showHome();
      }),
    );
    layer.querySelector('[data-act=restart]')?.addEventListener('click', () => {
      if (!play) return;
      const { mode } = play;
      const boards = { ...data().boards };
      delete boards[boardKey(mode)];
      update({ boards });
      closeLayer();
      startPlay(mode);
    });
    layer.querySelector('[data-act=home]')?.addEventListener('click', showHome);
  }

  // ----------------------------------------------------------------- play
  function startLevel(ref: LevelRef) {
    startPlay({ kind: 'level', ref });
  }

  function startPlay(mode: Mode) {
    leavePlay();
    closeLayer();
    wake();
    // Coins still flying from the last win would cross the next screen (or its element card).
    document.querySelectorAll('.flying-coin').forEach((coin) => coin.remove());
    const puzzle = puzzleOf(mode);
    const saved = data().boards[boardKey(mode)];
    const board = createBoard(puzzle, (cell, alt) => onTile(cell, alt));
    play = {
      mode,
      puzzle,
      board,
      seals: new Set(saved?.seals.filter((c) => puzzle.zones[c] >= 0) ?? []),
      marks: new Set(saved?.marks.filter((c) => puzzle.zones[c] >= 0) ?? []),
      history: [],
      hinted: saved?.hinted ?? false,
      slips: { count: saved?.shadows ?? 0, charged: saved?.charged ?? [] },
      startedAt: 0,
      tool: 'seal',
      done: false,
      started: false,
    };
    const isDaily = mode.kind === 'daily';
    const chamber = mode.kind === 'level' ? CHAMBERS[mode.ref.chamber] : null;
    const title = isDaily ? t('daily') : esc(chamberName(chamber!.id));
    const sub = mode.kind === 'level' ? t('levelOf', { n: mode.ref.level + 1, total: levelCount(mode.ref.chamber) }) : mode.date;
    const extras = elementsOf(puzzle);
    const goal = goalOf(mode);
    const lessonNo = lessonOf(mode);
    const ruleText = lessonNo ? t(goal!) : [t('rule'), ...elementsOf(puzzle).map((e) => t(ELEMENT_TEXT[e]))].join(' ');
    const p = progress();
    screen.className = `screen play ${isDaily ? 'is-daily' : ''} ${goal ? 'has-goal' : ''} ${lessonNo ? 'lesson' : ''}`;
    screen.innerHTML = `
      <aside class="side side-left">
        <section class="panel">
          <p class="eyebrow">${isDaily ? esc(mode.date) : `${t('chamberN', { n: mode.ref.chamber + 1 })}`}</p>
          <h3>${title}</h3>
          <p>${esc(ruleText)}</p>
          ${lessonNo && lessonNo < 3 ? '' : `<div class="rule-art">${ruleArt()}</div>`}
        </section>
        ${mode.kind === 'level' ? `<section class="panel" data-chamber-progress>${chamberProgress(mode.ref)}</section>` : ''}
      </aside>
      <section class="main">
        <header class="bar">
          <button class="round" data-act="home" aria-label="${t('back')}">${icon('chevron-left')}</button>
          <div class="mid"><strong>${title}</strong><span>${sub}</span></div>
          <span class="chip flames-chip" data-flames title="${t('flamesHelp')}"></span>
          <button class="round" data-act="settings" aria-label="${t('settings')}">${icon('settings')}</button>
        </header>
        <div class="stage-wrap">
          ${
            goal
              ? `<section class="goal" data-goal>
            ${lessonNo ? `<p class="goal-eyebrow">${lessonNo === 1 && !data().onboarded ? `${t('title')} · ${t('welcome')}` : t('lessonN', { n: lessonNo })}</p>` : ''}
            <p class="goal-text">${esc(t(goal))}</p>
            <ul class="checklist" data-checklist aria-live="polite"></ul>
          </section>`
              : ''
          }
          <div class="stage" data-stage></div>
          <div class="status">
            <span class="chip seals-chip"><span class="seal-dot"></span><b data-seal-count></b><span class="pips" data-pips></span></span>
            ${coinChip()}
          </div>
          ${mode.kind === 'level' ? `<div class="descent mini" aria-hidden="true" data-descent-mini>${descent(mode.ref)}</div>` : `<p class="daily-note">${icon('flame')}${currentStreak(p, mode.date) ? t('streak', { n: currentStreak(p, mode.date) }) : t('streakStart')}</p>`}
        </div>
        <button class="rule-strip" data-act="rules" ${lessonNo ? 'hidden' : ''}><span class="rule-art">${ruleArt()}</span><p>${esc(t('ruleShort'))}</p>${extras.length ? `<span class="more">${esc(t('moreRules', { n: extras.length }))}</span>` : ''}</button>
        <div class="tools" data-tools-phone></div>
      </section>
      <aside class="side side-right">
        <section class="panel"><p class="eyebrow">${t('seal')} · ${t('mark')}</p><div class="tools" data-tools-desk></div>
          <p class="kbd">${icon('keyboard')} ${t('keys')}</p></section>
        ${chamber ? `<section class="panel relic-panel"><p class="eyebrow">${t('relics')}</p><div class="relic-row"><span class="relic-ico ${p.relics.includes(chamber.relic) ? 'owned' : ''}">${icon(chamber.relic)}</span><strong>${esc(relicName(chamber.relic))}</strong></div></section>` : ''}
      </aside>`;
    const toolsHtml = `
      <button class="tool" data-act="undo">${icon('undo-2')}<span>${t('undo')}</span></button>
      <button class="tool" data-tool="seal">${icon('circle-dot')}<span>${t('seal')}</span></button>
      <button class="tool" data-tool="mark">${icon('x')}<span>${t('mark')}</span></button>
      <button class="tool" data-act="hint">${icon('lightbulb')}<span>${t('hint')}</span><em class="badge" data-hints></em></button>`;
    screen.querySelector('[data-tools-phone]')!.innerHTML = toolsHtml;
    screen.querySelector('[data-tools-desk]')!.innerHTML = toolsHtml;
    screen.querySelector('[data-stage]')!.append(board.element);
    screen.querySelectorAll('[data-act=home]').forEach((b) => b.addEventListener('click', showHome));
    screen.querySelector('[data-act=settings]')!.addEventListener('click', showSettings);
    screen.querySelector('[data-act=rules]')!.addEventListener('click', () => showRules(puzzle));
    screen.querySelectorAll('[data-act=undo]').forEach((b) => b.addEventListener('click', undo));
    screen.querySelectorAll('[data-act=hint]').forEach((b) => b.addEventListener('click', hint));
    screen.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!play) return;
        play.tool = b.dataset.tool as 'seal' | 'mark';
        audio.play('tap');
        refreshPlay();
      }),
    );
    if (reducedMotion()) screen.querySelectorAll('svg.rule-svg').forEach((s) => (s as SVGSVGElement).pauseAnimations());
    fitBoard();
    stageObserver.disconnect();
    stageObserver.observe(screen.querySelector('.stage-wrap')!);
    refreshPlay();
    const known = new Set(knownElements());
    const fresh = elementsOf(puzzle).find((e) => !known.has(e));
    if (fresh && !saved) showIntro(fresh);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        board.ignite();
        audio.play('ignite');
      }),
    );
  }

  function chamberProgress(ref: LevelRef): string {
    const n = chamberSolvedCount(progress(), ref.chamber);
    return `<p class="eyebrow">${t('chamberProgress', { n, total: levelCount(ref.chamber) })}</p><div class="descent">${descent(ref)}</div>`;
  }

  function descent(ref: LevelRef): string {
    const p = progress();
    return Array.from({ length: levelCount(ref.chamber) }, (_, l) => {
      const key = levelKey({ chamber: ref.chamber, level: l });
      const state = key in p.solved ? (p.solved[key] === 3 ? 'gold' : 'done') : levelUnlocked(p, { chamber: ref.chamber, level: l }) ? '' : 'lock';
      return `<i class="${l === ref.level ? `now ${state}` : state}">${l + 1}</i>`;
    }).join('');
  }

  function showRules(puzzle: Puzzle) {
    platform.gameplayStop();
    layer.className = 'layer open';
    layer.innerHTML = `<div class="sheet small" role="dialog" aria-modal="true" aria-label="${t('rulesTitle')}">
      <header class="sheet-head"><h2>${t('rulesTitle')}</h2><button class="round" data-act="close" aria-label="${t('close')}">${icon('x')}</button></header>
      <div class="rules-list">
        <div class="rule-item"><span class="rule-art">${ruleArt()}</span><p>${t('rule')}</p></div>
        ${elementsOf(puzzle).map((e) => `<div class="rule-item"><span class="rule-art">${elementArt(e)}</span><p>${t(ELEMENT_TEXT[e])}</p></div>`).join('')}
        <div class="rule-item"><span class="flames-chip chip">${flameRow(3)}</span><p>${t('flamesHelp')}</p></div>
      </div></div>`;
    layer.querySelector('[data-act=close]')!.addEventListener('click', () => {
      closeLayer();
      if (play?.started && !play.done) platform.gameplayStart();
    });
  }

  function showIntro(element: Element) {
    layer.className = 'layer open';
    layer.innerHTML = `<div class="sheet small center intro" role="dialog" aria-modal="true" aria-label="${t(ELEMENT_NAME[element])}">
      <p class="eyebrow">${t('newElement')}</p>
      <div class="intro-art">${elementArt(element)}</div>
      <h2>${t(ELEMENT_NAME[element])}</h2><p>${t(ELEMENT_TEXT[element])}</p>
      <button class="btn-primary" data-act="close">${t('gotIt')}</button></div>`;
    const button = layer.querySelector<HTMLButtonElement>('[data-act=close]')!;
    button.focus({ preventScroll: true });
    button.addEventListener('click', () => {
      audio.play('tap');
      closeLayer();
    });
  }

  function fitBoard() {
    if (!play) return;
    const wrap = screen.querySelector<HTMLElement>('.stage-wrap');
    const stage = screen.querySelector<HTMLElement>('[data-stage]');
    if (!wrap || !stage) return;
    // In the short landscape layout the stage is its own grid cell; elsewhere it shares the column.
    if (getComputedStyle(wrap).display === 'contents') {
      play.board.layout(stage.clientWidth, stage.clientHeight);
      return;
    }
    const others = [...wrap.children].filter((el) => el !== stage) as HTMLElement[];
    const used = others.reduce((h, el) => h + el.offsetHeight, 0) + 14 * others.length;
    // The stage may bleed into the screen padding on phones (see .play .stage in app.css).
    play.board.layout(Math.max(wrap.clientWidth, stage.clientWidth), wrap.clientHeight - used);
  }

  /**
   * The hand shows the first tap: in lesson 1 on a tile of the first zone, in the light
   * lesson on a dark tile (only a seal can stand in the dark). It goes after the first seal.
   */
  function teachingCell(): number | null {
    if (!play || play.done || play.seals.size > 0) return null;
    const lesson = lessonOf(play.mode);
    if (lesson === 1) return play.puzzle.seals[0];
    if (lesson !== 3) return null;
    const ev = evaluate(play.puzzle, play.seals);
    return play.puzzle.seals.find((c) => ev.dark[c]) ?? null;
  }

  /** The visible goal checklist: zones filled, no touching, all lit (only the rules this board uses). */
  function drawChecklist(ev: ReturnType<typeof evaluate>) {
    const list = screen.querySelector<HTMLElement>('[data-checklist]');
    if (!list || !play) return;
    const p = play.puzzle;
    const zoneCount = Math.max(...p.zones) + 1;
    const darkCount = ev.dark.filter(Boolean).length;
    const items: { key: string; ok: boolean; bad: boolean; text: string }[] = [
      { key: 'zones', ok: ev.sealedZones.size === zoneCount && ev.crowdedZones.size === 0, bad: ev.crowdedZones.size > 0, text: t('checkZones', { n: ev.sealedZones.size, total: zoneCount }) },
    ];
    if (usesTouch(p)) items.push({ key: 'touch', ok: ev.touching.size === 0, bad: ev.touching.size > 0, text: t('checkTouch') });
    if (usesLight(p)) items.push({ key: 'lit', ok: darkCount === 0, bad: false, text: darkCount ? `${t('checkLit')} · ${t('checkDark', { n: darkCount })}` : t('checkLit') });
    const html = items
      .map((i) => `<li class="check ${i.ok ? 'ok' : ''} ${i.bad ? 'bad' : ''}" data-check="${i.key}">${icon(i.ok ? 'check' : i.bad ? 'x' : 'circle')}<span>${esc(i.text)}</span></li>`)
      .join('');
    if (list.innerHTML === html) return;
    const before = new Map([...list.querySelectorAll<HTMLElement>('[data-check]')].map((el) => [el.dataset.check, el.textContent]));
    list.innerHTML = html;
    list.querySelectorAll<HTMLElement>('[data-check]').forEach((el) => {
      if (before.size && before.get(el.dataset.check) !== el.textContent) el.classList.add('bump');
    });
  }

  function refreshPlay(changed?: number) {
    if (!play) return;
    const ev = evaluate(play.puzzle, play.seals);
    play.board.update({ seals: play.seals, marks: play.marks, evaluation: ev }, changed);
    play.board.teach(teachingCell());
    drawChecklist(ev);
    const zoneCount = Math.max(...play.puzzle.zones) + 1;
    screen.querySelector('[data-seal-count]')!.textContent = `${play.seals.size}/${zoneCount}`;
    screen.querySelector('[data-pips]')!.innerHTML = Array.from({ length: zoneCount }, (_, i) => `<i class="${i < ev.sealedZones.size ? 'on' : ''}"></i>`).join('');
    screen.querySelectorAll<HTMLElement>('[data-hints]').forEach((b) => (b.textContent = String(progress().hints)));
    const flames = screen.querySelector<HTMLElement>('[data-flames]');
    if (flames) {
      const f = flamesFor(play.slips.count, play.hinted);
      flames.innerHTML = flameRow(f);
      flames.setAttribute('aria-label', t('flamesLeft', { n: f }));
    }
    screen.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === play!.tool));
    screen.querySelectorAll<HTMLButtonElement>('[data-act=undo]').forEach((b) => (b.disabled = play!.history.length === 0 || play!.done));
    screen.querySelectorAll<HTMLElement>('[data-coins] b').forEach((b) => (b.textContent = String(progress().coins)));
    return ev;
  }

  function persistBoard() {
    if (!play) return;
    update({
      boards: { ...data().boards, [boardKey(play.mode)]: { seals: [...play.seals], marks: [...play.marks], hinted: play.hinted, shadows: play.slips.count, charged: play.slips.charged } },
    });
  }

  function pushHistory() {
    play!.history.push({ seals: [...play!.seals], marks: [...play!.marks] });
    if (play!.history.length > 200) play!.history.shift();
  }

  function beginGameplay() {
    if (!play || play.started) return;
    play.started = true;
    play.startedAt = now();
    platform.gameplayStart();
  }

  function onTile(cell: number, alt: boolean) {
    if (!play || play.done) return;
    beginGameplay();
    pushHistory();
    const before = faults(evaluate(play.puzzle, play.seals));
    const sealsBefore = new Set(play.seals);
    const markMode = alt || play.tool === 'mark';
    let placed = false;
    if (markMode) {
      if (play.marks.has(cell)) play.marks.delete(cell);
      else {
        play.seals.delete(cell);
        play.marks.add(cell);
      }
      audio.play('mark');
    } else if (play.seals.has(cell)) {
      play.seals.delete(cell);
      audio.play('unseal');
    } else {
      play.marks.delete(cell);
      play.seals.add(cell);
      placed = true;
    }
    const ev = refreshPlay(placed ? cell : undefined);
    const shadow = !!ev && faults(ev) > before;
    if (placed) {
      audio.play(shadow ? 'clash' : 'seal');
      if (!shadow) navigator.vibrate?.(12);
    }
    settleSlips(sealsBefore, shadow);
    persistBoard();
    if (ev?.solved) solved();
  }

  /** Charges the flames for wrong seals after a move, and shows which seal cost them. */
  function settleSlips(before: ReadonlySet<number>, faultsRose: boolean) {
    if (!play) return;
    const was = play.slips;
    // The three lessons are for learning the rule: trying costs nothing there (flames are hidden too).
    const rightList = lessonOf(play.mode) ? play.puzzle.zones.flatMap((z, c) => (z >= 0 ? [c] : [])) : rightCells(play.puzzle);
    play.slips = chargeSlips(rightList, before, play.seals, faultsRose, was);
    if (play.slips.count === was.count) return;
    refreshPlay();
    const right = new Set(rightList);
    const takenBack = [...before].filter((c) => !play!.seals.has(c) && !right.has(c) && !was.charged.includes(c));
    const exposed = play.slips.charged.filter((c) => !was.charged.includes(c));
    for (const c of [...takenBack, ...exposed]) play.board.flash(c, 'slip');
    const chip = screen.querySelector<HTMLElement>('[data-flames]');
    chip?.classList.remove('lost');
    void chip?.offsetWidth;
    chip?.classList.add('lost');
  }

  function undo() {
    if (!play || play.done) return;
    const last = play.history.pop();
    if (!last) return;
    const before = faults(evaluate(play.puzzle, play.seals));
    const sealsBefore = new Set(play.seals);
    play.seals = new Set(last.seals);
    play.marks = new Set(last.marks);
    audio.play('unseal');
    const ev = refreshPlay();
    settleSlips(sealsBefore, !!ev && faults(ev) > before);
    persistBoard();
  }

  function hint() {
    if (!play || play.done) return;
    const spent = spendHint(progress());
    if (!spent) return showHintSheet();
    const h = nextHint(play.puzzle, play.seals);
    if (!h) return;
    beginGameplay();
    setProgress(spent);
    pushHistory();
    play.hinted = true;
    const sealsBefore = new Set(play.seals);
    if (h.kind === 'remove') play.seals.delete(h.cell);
    else {
      play.marks.delete(h.cell);
      play.seals.add(h.cell);
    }
    audio.play('hint');
    const ev = refreshPlay(h.kind === 'place' ? h.cell : undefined);
    play.board.flash(h.cell, h.kind === 'place' ? 'hint' : 'remove');
    settleSlips(sealsBefore, false);
    persistBoard();
    if (ev?.solved) solved();
  }

  function showHintSheet() {
    const canBuy = progress().coins >= HINT_PRICE;
    const ads = platform.rewardedAdsOffered();
    platform.gameplayStop();
    const resume = () => {
      if (play?.started && !play.done) platform.gameplayStart();
    };
    layer.className = 'layer open';
    layer.innerHTML = `<div class="sheet small center" role="dialog" aria-modal="true" aria-label="${t('noHintsTitle')}">
      <span class="sheet-ico">${icon('lightbulb')}</span>
      <h2>${t('noHintsTitle')}</h2><p>${t('noHintsBody')}</p>
      <button class="btn-primary" data-act="buy" ${canBuy ? '' : 'disabled'}>${icon('coins')}${t('buyHint', { price: HINT_PRICE })}</button>
      ${ads ? `<button class="btn-ghost" data-act="ad">${icon('film')}${t('watchAd')}</button>` : ''}
      <button class="btn-ghost" data-act="close">${t('notNow')}</button></div>`;
    layer.querySelector('[data-act=close]')!.addEventListener('click', () => {
      closeLayer();
      resume();
    });
    layer.querySelector('[data-act=buy]')!.addEventListener('click', () => {
      const bought = buyHint(progress());
      if (!bought) return;
      setProgress(bought);
      audio.play('coin');
      closeLayer();
      resume();
      hint();
    });
    layer.querySelector('[data-act=ad]')?.addEventListener('click', async () => {
      closeLayer();
      const requestedOn = play;
      // The hint belongs to the board it was asked on. After leaving that board it stays banked.
      // A late reward (the ad outlived the adapter's limit) also waits in the bank while a sheet is open.
      const reward = (late: boolean) => {
        setProgress(grantHint(progress()));
        if (play && play === requestedOn && !play.done && !(late && layer.classList.contains('open'))) {
          refreshPlay();
          hint();
        } else screen.querySelectorAll<HTMLElement>('[data-hints]').forEach((b) => (b.textContent = String(progress().hints)));
      };
      const completed = await platform.rewardedAd(
        () => {
          adPlaying = true;
          applySettings();
        },
        () => reward(true),
      );
      adPlaying = false;
      applySettings();
      resume();
      if (completed) reward(false);
    });
  }

  function solved() {
    if (!play) return;
    const current = play;
    current.done = true;
    platform.gameplayStop();
    const boards = { ...data().boards };
    delete boards[boardKey(current.mode)];
    update({ boards, onboarded: true });
    current.board.celebrate();
    sparkBurst(current.board.element);
    audio.play('solve');
    navigator.vibrate?.([20, 40, 30]);
    refreshPlay();
    const delay = reducedMotion() ? 150 : 1100;
    if (current.mode.kind === 'daily') {
      const flames = flamesFor(current.slips.count, current.hinted);
      const { progress: p, reward } = completeDaily(progress(), current.mode.date, flames);
      setProgress(p);
      if (flames === 3 && reward.counted) platform.happytime();
      const seconds = Math.round((now() - (current.startedAt || now())) / 1000);
      window.setTimeout(() => showSolved({ coins: reward.coins, flames, slips: current.slips.count, relic: reward.relic, hints: 0, daily: reward.streak, seconds }), delay);
      return;
    }
    const ref = current.mode.ref;
    const flames = flamesFor(current.slips.count, current.hinted);
    const { progress: p, reward } = completeLevel(progress(), ref, flames);
    setProgress(p);
    const panel = screen.querySelector<HTMLElement>('[data-chamber-progress]');
    if (panel) panel.innerHTML = chamberProgress(ref);
    const mini = screen.querySelector<HTMLElement>('[data-descent-mini]');
    if (mini) mini.innerHTML = descent(ref);
    if (reward.relic) platform.happytime();
    window.setTimeout(() => showSolved({ coins: reward.coins, flames, slips: current.slips.count, relic: reward.relic, hints: reward.hints, daily: null, ref }), delay);
  }

  function showSolved(r: { coins: number; flames: Flames; slips: number; relic: string | null; hints: number; daily: number | null; ref?: LevelRef; seconds?: number }) {
    if (!play) return;
    const ref = r.ref;
    const chamberDone = ref !== undefined && r.relic !== null;
    const next = ref ? followUp(ref) : null;
    layer.className = `layer open solved-layer ${r.relic ? 'with-relic' : ''}`;
    const relicBlock = r.relic
      ? `<div class="relic-reveal"><div class="rays"></div><span class="relic-ico big owned">${icon(r.relic)}</span></div>
         <p class="eyebrow">${chamberDone ? t('chamberOpened') : t('relicFound')}</p><h2>${esc(relicName(r.relic))}</h2>
         ${chamberDone ? `<p class="bonus">${t('relicBonus', { coins: REWARD.chamber, hints: r.hints })}</p>` : ''}`
      : `<div class="burst-wrap"><div class="rays"></div><div class="seal-burst">${icon('sun', 'ic burst')}</div></div><h2>${r.daily !== null ? t('dailyDone') : t('solvedTitle')}</h2>`;
    layer.innerHTML = `<div class="doors" aria-hidden="true"><i class="door-l"></i><i class="door-r"></i><i class="door-light"></i></div>
      <div class="sheet solved center" role="dialog" aria-modal="true">
        ${relicBlock}
        <div class="flames-big" aria-label="${t('flamesLeft', { n: r.flames })}">${flameRow(r.flames)}</div>
        <p class="edition ${r.flames === 3 ? 'gold' : ''}">${editionText(r.flames, r.slips)}</p>
        ${r.coins ? `<p class="reward" data-reward>${icon('coins')}<b>${t('coinsPlus', { n: r.coins })}</b></p>` : ''}
        ${r.daily !== null ? `<p class="streak-line">${icon('flame')}${t('streakDays', { n: r.daily })} · ${t('comeBack', { time: formatCountdown(msUntilNextUtcDay(now())) })}</p>
          <button class="btn-ghost slim" data-act="copy">${icon('copy')}<span>${t('copyResult')}</span></button>` : dailyStrip()}
        <div class="solved-actions">
          ${next ? `<button class="btn-primary" data-act="next">${t('next')}${icon('chevron-right')}</button>` : ''}
          <button class="btn-ghost" data-act="${r.daily !== null ? 'home' : 'chambers'}">${r.daily !== null ? t('home') : t('toChambers')}</button>
        </div>
      </div>`;
    if (r.relic) window.setTimeout(() => audio.play('relic'), reducedMotion() ? 0 : 450);
    flyCoins(r.coins);
    const nextBtn = layer.querySelector<HTMLButtonElement>('[data-act=next]');
    nextBtn?.focus({ preventScroll: true });
    nextBtn?.addEventListener('click', async () => {
      if (!next) return;
      nextBtn.disabled = true;
      // A midgame break only between chambers, never inside one.
      if (chamberDone) {
        await platform.midgameAd(() => {
          adPlaying = true;
          applySettings();
        });
        adPlaying = false;
        applySettings();
      }
      startLevel(next);
    });
    layer.querySelector('[data-act=chambers]')?.addEventListener('click', showChambers);
    layer.querySelector('[data-act=home]')?.addEventListener('click', showHome);
    layer.querySelector('[data-act=daily]')?.addEventListener('click', () => startPlay(todaysDaily()));
    const copy = layer.querySelector<HTMLButtonElement>('[data-act=copy]');
    copy?.addEventListener('click', async () => {
      const mm = Math.floor((r.seconds ?? 0) / 60);
      const ss = String((r.seconds ?? 0) % 60).padStart(2, '0');
      const text = `${t('title')} · ${t('daily')} ${utcDateOf(now())} · ${'🔥'.repeat(r.flames)}${'▫️'.repeat(3 - r.flames)} · ${mm}:${ss} · ${t('streak', { n: r.daily ?? 0 })}`;
      try {
        await navigator.clipboard.writeText(text);
        copy.querySelector('span')!.textContent = t('copied');
      } catch {
        // Clipboard access can be refused inside a portal iframe; show the text so it can be copied by hand.
        copy.outerHTML = `<p class="copy-text">${esc(text)}</p>`;
      }
    });
  }

  /** The daily treasure and streak, shown after every campaign win (no notifications on web portals). */
  function dailyStrip(): string {
    const today = utcDateOf(now());
    const done = progress().daily.last === today;
    const streak = currentStreak(progress(), today);
    if (!dailyUnlocked(progress()))
      return `<p class="daily-mini locked">${icon('lock')}<span>${t('daily')} · ${t('dailyLocked', { chamber: chamberName(CHAMBERS[0].id) })}</span></p>`;
    return `<button class="daily-mini ${done ? 'done' : ''}" data-act="${done ? 'none' : 'daily'}" ${done ? 'disabled' : ''}>
      <span class="medal-ico sm">${icon(done ? 'check' : 'diamond')}</span>
      <span>${t('daily')} · ${done ? t('dailySolved', { time: formatCountdown(msUntilNextUtcDay(now())) }) : t('dailyReady')}${streak ? ` · ${t('streak', { n: streak })}` : ''}</span></button>`;
  }

  function followUp(ref: LevelRef): LevelRef | null {
    const p = progress();
    if (ref.level + 1 < levelCount(ref.chamber)) return { chamber: ref.chamber, level: ref.level + 1 };
    if (CHAMBERS[ref.chamber].largeBoard) return null;
    return nextLevel(p);
  }

  /** Golden sparks fly out of the board when the light holds. */
  function sparkBurst(from: HTMLElement) {
    if (reducedMotion()) return;
    const box = from.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    for (let i = 0; i < 36; i++) {
      const spark = document.createElement('i');
      spark.className = 'spark';
      spark.style.left = `${cx}px`;
      spark.style.top = `${cy}px`;
      document.body.append(spark);
      const angle = (i / 36) * Math.PI * 2 + (i % 3) * 0.2;
      const dist = box.width * (0.35 + ((i * 37) % 23) / 40);
      const anim = spark.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist + 40}px)) scale(.2)`, opacity: 0 },
        ],
        { duration: 900 + (i % 5) * 120, easing: 'cubic-bezier(.2,.7,.3,1)', delay: 120 + (i % 4) * 40 },
      );
      anim.onfinish = () => spark.remove();
    }
  }

  function flyCoins(amount: number) {
    const from = layer.querySelector<HTMLElement>('[data-reward]');
    const to = screen.querySelector<HTMLElement>('[data-coins]');
    if (!amount || !from || !to || reducedMotion()) return;
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const count = Math.min(8, 3 + Math.floor(amount / 10));
    to.querySelector('b')!.textContent = String(progress().coins - amount);
    for (let i = 0; i < count; i++) {
      const coin = document.createElement('i');
      coin.className = 'flying-coin';
      document.body.append(coin);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      coin.style.left = `${a.left + a.width / 2}px`;
      coin.style.top = `${a.top + a.height / 2}px`;
      const wobble = (i - count / 2) * 14;
      const anim = coin.animate(
        [
          { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
          { transform: `translate(calc(-50% + ${wobble}px), calc(-50% - 40px)) scale(1)`, opacity: 1, offset: 0.25 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7)`, opacity: 1 },
        ],
        { duration: 900, delay: 500 + i * 70, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' },
      );
      anim.onfinish = () => {
        coin.remove();
        if (i === count - 1) to.querySelector('b')!.textContent = String(progress().coins);
        audio.play('coin');
        to.classList.remove('bump');
        void to.offsetWidth;
        to.classList.add('bump');
      };
    }
  }

  // ------------------------------------------------------------- keyboard
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Keys the game owns must never scroll the portal page around the iframe.
    if (e.key === ' ' || e.key.startsWith('Arrow')) {
      if (!(document.activeElement instanceof HTMLButtonElement) || e.key !== ' ' || document.activeElement.classList.contains('tile')) e.preventDefault();
    }
    if (layer.classList.contains('open')) return;
    if (!play || play.done) return;
    const board = play.board;
    const n = play.puzzle.n;
    const c = board.focusedCell();
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
    if (e.key in moves) {
      e.preventDefault();
      const x = c % n;
      let next = c + moves[e.key];
      if ((e.key === 'ArrowLeft' && x === 0) || (e.key === 'ArrowRight' && x === n - 1)) next = c;
      if (next < 0 || next >= n * n) next = c;
      board.focusCell(next);
      return;
    }
    const key = e.key.toLowerCase();
    if (key === ' ' || key === 'enter' || key === 's') {
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && !active.classList.contains('tile')) return;
      e.preventDefault();
      if (play.puzzle.zones[c] >= 0) onTile(c, false);
    } else if (key === 'x' || key === 'm') {
      e.preventDefault();
      if (play.puzzle.zones[c] >= 0) onTile(c, true);
    } else if (key === 'z' || key === 'backspace' || key === 'u') {
      e.preventDefault();
      undo();
    } else if (key === 'h') {
      e.preventDefault();
      hint();
    }
  });

  const stageObserver = new ResizeObserver(() => fitBoard());
  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      fitBoard();
      drawMapPath();
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (!play?.started || play.done) return;
    if (document.hidden) platform.gameplayStop();
    else if (!layer.classList.contains('open')) platform.gameplayStart();
  });

  // Unfinished boards of past daily treasures can never be finished; drop them.
  const today = `daily/${utcDateOf(now())}/`;
  const boards = Object.fromEntries(Object.entries(data().boards).filter(([key]) => !key.startsWith('daily/') || key.startsWith(today)));
  if (Object.keys(boards).length !== Object.keys(data().boards).length) update({ boards });

  applySettings();
  // A new player lands straight in the first level; everyone else on the home screen.
  if (!data().onboarded) startLevel({ chamber: 0, level: 0 });
  else showHome();
}

/** Lesson number (1-3) of the first three levels, else 0. */
function lessonOf(mode: Mode): number {
  return mode.kind === 'level' && mode.ref.chamber === 0 && mode.ref.level < 3 ? mode.ref.level + 1 : 0;
}

/** The one-line goal shown above the board through the first chamber. */
function goalOf(mode: Mode): 'goalZones' | 'goalTouch' | 'goalLight' | 'goalFull' | null {
  if (mode.kind !== 'level' || mode.ref.chamber !== 0) return null;
  return (['goalZones', 'goalTouch', 'goalLight'] as const)[mode.ref.level] ?? 'goalFull';
}

const ELEMENT_TEXT = { reach: 'ruleReach', mirror: 'ruleMirror', pillar: 'rulePillar', prism: 'rulePrism', altar: 'ruleAltar' } as const;
const ELEMENT_NAME = { reach: 'elReach', mirror: 'elMirror', pillar: 'elPillar', prism: 'elPrism', altar: 'elAltar' } as const;

/** The result line: gold, or what the flames went on. */
function editionText(flames: Flames, slips: number): string {
  if (flames === 3) return t('goldEdition');
  if (slips === 0) return t('flamesHint');
  return t('flamesSlips', { n: flames, slips });
}

/** Visible faults: clashing seals, torches starved below their number, dark tiles that can no longer be sealed. */
function faults(ev: ReturnType<typeof evaluate>): number {
  return ev.clashing.size + ev.torchState.filter((s) => s === 'under').length + ev.doomed.size;
}

function flameRow(flames: number): string {
  return [1, 2, 3].map((k) => `<span class="fl ${k <= flames ? 'on' : ''}">${icon('flame')}</span>`).join('');
}

/** Wordless pictograms for each new element. */
function elementArt(e: Element): string {
  const torch = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="10" fill="#2a2119" stroke="#d9b26a" stroke-width="1.5"/><path d="M${x} ${y - 7}c3 4 4 5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 2 2 2 0-2-1-4 0-6z" fill="#ffc15e"/>`;
  const tile = (x: number, y: number, fill = '#6e5a43') => `<rect x="${x}" y="${y}" width="30" height="30" rx="5" fill="${fill}"/>`;
  const beam = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffe2a0" stroke-width="5" stroke-linecap="round" filter="url(#glow)"/>`;
  const defs = '<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
  const seal = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="11" fill="#e8c27a" stroke="#7a5524" stroke-width="2"/><path d="M${x} ${y - 6}l5 6-5 6-5-6z" fill="#7a5524"/>`;
  const wrap = (body: string) => `<svg viewBox="0 0 200 110" class="el-svg" aria-hidden="true">${defs}${body}</svg>`;
  if (e === 'reach')
    return wrap(`${torch(18, 55)}${tile(36, 40)}${tile(70, 40)}${tile(104, 40, '#5a4a38')}${tile(138, 40, '#100c09')}${beam(28, 55, 108, 55)}${seal(119, 55)}
      <text x="18" y="30" text-anchor="middle" font-size="18" font-weight="700" fill="#f6dba0">2</text>`);
  if (e === 'mirror')
    return wrap(`${torch(18, 80)}${tile(36, 65)}${tile(70, 65)}${tile(104, 65, '#3a3838')}${tile(104, 31)}${tile(104, 0)}
      <line x1="108" y1="91" x2="130" y2="69" stroke="#e9f1ff" stroke-width="4"/>${beam(28, 80, 119, 80)}${beam(119, 80, 119, 4)}`);
  if (e === 'pillar')
    return wrap(`${torch(18, 55)}${tile(36, 40)}${tile(70, 40)}<rect x="104" y="40" width="30" height="30" rx="5" fill="#5b5550" stroke="#2a2725" stroke-width="3"/>${tile(138, 40, '#100c09')}${beam(28, 55, 100, 55)}`);
  if (e === 'prism')
    return wrap(`${torch(18, 55)}${tile(36, 40)}${tile(70, 40)}${tile(104, 40, '#3a3838')}${tile(104, 6)}${tile(104, 74)}
      <path d="M119 45l10 18h-20z" fill="#bfe3ff" stroke="#fff" stroke-width="1.5"/>${beam(28, 55, 119, 55)}${beam(119, 55, 119, 8)}${beam(119, 55, 119, 102)}`);
  return wrap(`${torch(18, 55)}${torch(119, 10)}${tile(36, 40)}${tile(70, 40)}${tile(104, 40, '#8a6a3a')}${tile(104, 74)}${tile(138, 40)}
    <circle cx="119" cy="55" r="9" fill="none" stroke="#f6dba0" stroke-width="2.5"/>${beam(28, 55, 166, 55)}${beam(119, 20, 119, 102)}`);
}

/** The animated rule pictogram: torch, beam, a seal stops it, the tile behind goes dark. */
function ruleArt(): string {
  return `<svg class="rule-svg" viewBox="0 0 168 48" aria-hidden="true">
    <defs><linearGradient id="rb" x1="0" x2="1"><stop offset="0" stop-color="#ffe3a3"/><stop offset="1" stop-color="#ffb84d"/></linearGradient></defs>
    <circle cx="14" cy="24" r="11" fill="#2a2119" stroke="#d9b26a" stroke-width="1.5"/>
    <path d="M14 15c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8z" fill="#ffc15e"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${32 + i * 34}" y="8" width="30" height="32" rx="5" fill="#6e5a43"/>`).join('')}
    <rect x="100" y="8" width="64" height="32" rx="5" fill="#120e0b" opacity="0">
      <animate attributeName="opacity" values="0;0;.85;.85;0" keyTimes="0;.32;.4;.9;1" dur="3.6s" repeatCount="indefinite"/>
    </rect>
    <rect x="26" y="21" height="6" rx="3" fill="url(#rb)" width="138">
      <animate attributeName="width" values="138;138;68;68;138" keyTimes="0;.3;.38;.9;1" dur="3.6s" repeatCount="indefinite"/>
    </rect>
    <g opacity="0">
      <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.28;.32;.9;1" dur="3.6s" repeatCount="indefinite"/>
      <circle cx="81" cy="24" r="11" fill="#e8c27a" stroke="#7a5524" stroke-width="2"/><path d="M81 18l5 6-5 6-5-6z" fill="#7a5524"/>
    </g>
  </svg>`;
}
