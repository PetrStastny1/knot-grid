// CrazyGames gameplay videos from the real build, no sound:
//   node tools/store/video.mjs <baseUrl> <coversDir> <outDir>
// The video opens on the static cover, then a new player's first solve, the cover board lighting up
// and the first chamber opening. Frames come from Chrome's screencast at real speed (no fast-forward).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { COVER_LEVEL, COVER_OPEN_SEAL, levels, openLevel, placeSeals } from './stage.mjs';

const [base = 'http://127.0.0.1:4455/', covers = 'submission/covers', out = 'submission/video'] = process.argv.slice(2);
const FORMATS = {
  // Device pixels match the output; CSS viewport is smaller so the board reads at video size.
  landscape: { viewport: { width: 1280, height: 720 }, scale: 1.5, size: [1920, 1080], cover: 'lightlock-landscape-1920x1080.png' },
  portrait: { viewport: { width: 540, height: 810 }, scale: 2, size: [1080, 1620], cover: 'lightlock-portrait-800x1200.png' },
};
const FPS = 30;
/** Mean luma (0-255) under which a frame counts as a black transition. */
const DARK_LUMA = Number(process.env.DARK_LUMA ?? 22);
const tmp = `${out}/.frames`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/usr/bin/google-chrome' });

/** A soft ring where the player taps; the default mouse cursor is not allowed in portal videos. */
const tapRing = () => {
  const style = document.createElement('style');
  style.textContent = `.tap-ring { position: fixed; z-index: 99; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; pointer-events: none;
    border: 3px solid rgba(255, 236, 190, 0.95); box-shadow: 0 0 18px rgba(255, 200, 110, 0.8); animation: tap-ring 520ms ease-out forwards; }
    @keyframes tap-ring { from { transform: scale(0.45); opacity: 1; } to { transform: scale(1.25); opacity: 0; } }`;
  document.addEventListener('DOMContentLoaded', () => document.head.append(style));
  document.addEventListener('pointerdown', (e) => {
    const ring = document.createElement('i');
    ring.className = 'tap-ring';
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    document.body.append(ring);
    setTimeout(() => ring.remove(), 600);
  }, true);
};

/** Records one scene: setup runs off camera, act runs on camera. Returns an MP4 path. */
async function scene(format, name, setup, act) {
  const F = FORMATS[format];
  const ctx = await browser.newContext({ viewport: F.viewport, deviceScaleFactor: F.scale, isMobile: format === 'portrait', hasTouch: format === 'portrait' });
  const page = await ctx.newPage();
  await page.addInitScript(tapRing);
  await setup(page);
  await page.mouse.move(-20, -20);
  await page.waitForTimeout(400);
  const dir = `${tmp}/${format}-${name}`;
  mkdirSync(dir, { recursive: true });
  const frames = [];
  const cdp = await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame', async (f) => {
    const file = `${dir}/${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  const start = Date.now() / 1000;
  await act(page);
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await ctx.close();
  // The win doors close over the whole screen for a moment; portal videos must not show black
  // transitions, so those near-black frames are cut (a cut, not a speed-up: the rest keeps real timing).
  const stats = `${dir}/yavg.txt`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%05d.jpg`, '-vf', `scale=96:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=${stats}`, '-f', 'null', '-']);
  const luma = readFileSync(stats, 'utf8').split('\n').filter((l) => l.startsWith('lavfi')).map((l) => Number(l.split('=')[1]));
  const kept = frames.map((f, i) => ({ ...f, next: i + 1 < frames.length ? frames[i + 1].t : end, from: i === 0 ? start : f.t, luma: luma[i] }))
    .filter((f) => f.luma >= DARK_LUMA);
  const sorted = [...luma].sort((a, b) => a - b);
  console.log(`${format}/${name}: ${frames.length} frames, cut ${frames.length - kept.length} dark (luma min ${sorted[0]?.toFixed(1)}, median ${sorted[sorted.length >> 1]?.toFixed(1)})`);
  // Variable frame timing from the screencast becomes a constant-rate clip.
  const list = ['ffconcat version 1.0'];
  kept.forEach((f) => list.push(`file '${f.file.split('/').pop()}'`, `duration ${Math.max(0.001, f.next - f.from).toFixed(4)}`));
  list.push(`file '${kept.at(-1).file.split('/').pop()}'`);
  writeFileSync(`${dir}/list.txt`, list.join('\n'));
  const clip = `${tmp}/${format}-${name}.mp4`;
  const [w, h] = F.size;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`,
    '-vf', `scale=${w}:${h}:flags=lanczos,fps=${FPS},format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-an', clip]);
  return clip;
}

function coverClip(format, seconds) {
  const F = FORMATS[format];
  const [w, h] = F.size;
  const clip = `${tmp}/${format}-cover.mp4`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-t', String(seconds), '-i', `${covers}/${F.cover}`,
    '-vf', `scale=${w}:${h}:flags=lanczos,fps=${FPS},format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-an', clip]);
  return clip;
}

const firstLevel = levels[0].levels[0];
const coverPuzzle = levels[COVER_LEVEL.chamber].levels[COVER_LEVEL.level];
const lastAntechamber = levels[0].levels[9];
const antechamberSave = () => {
  const solved = {};
  levels[0].levels.slice(0, 9).forEach((_, l) => (solved[`${levels[0].id}/${l}`] = 3));
  return JSON.stringify({ v: 1, onboarded: true, boards: {}, settings: { sound: false, music: false, language: 'en', reducedMotion: false },
    progress: { coins: 240, hints: 3, solved, relics: [], daily: { last: null, streak: 0, best: 0, total: 0 } } });
};

for (const format of Object.keys(FORMATS)) {
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const clips = [coverClip(format, 1.8)];
  // A new player lands in level 1 and seals the four dark tiles.
  clips.push(await scene(format, 'first', async (page) => {
    await page.goto(base);
    await page.waitForTimeout(1200);
  }, async (page) => {
    await page.waitForTimeout(500);
    for (const c of firstLevel.seals) {
      await page.locator(`.tile[data-cell="${c}"]`).click();
      await page.waitForTimeout(480);
    }
    await page.waitForTimeout(2300);
  }));
  // The cover board: the last two seals stop their beams and the whole chamber lights up.
  clips.push(await scene(format, 'cover-board', async (page) => {
    await openLevel(page, base, COVER_LEVEL);
    const rest = coverPuzzle.seals.filter((_, i) => i !== COVER_OPEN_SEAL);
    await placeSeals(page, rest.slice(0, -1), 40);
    await page.waitForTimeout(900);
  }, async (page) => {
    await page.waitForTimeout(400);
    const rest = coverPuzzle.seals.filter((_, i) => i !== COVER_OPEN_SEAL);
    await placeSeals(page, [rest.at(-1), coverPuzzle.seals[COVER_OPEN_SEAL]], 650);
    await page.waitForTimeout(1900);
  }));
  // The tenth seal of the Antechamber opens the chamber and reveals its relic.
  clips.push(await scene(format, 'chamber', async (page) => {
    await page.addInitScript((s) => localStorage.setItem('knot-grid:save', s), antechamberSave());
    await page.goto(base);
    await page.locator('[data-act=chambers]').click();
    await page.locator('[data-chamber="0"]').click();
    await page.locator('[data-level="9"]').click();
    await page.waitForTimeout(600);
    await placeSeals(page, lastAntechamber.seals.slice(0, -1), 40);
    await page.waitForTimeout(900);
  }, async (page) => {
    await page.waitForTimeout(400);
    await placeSeals(page, lastAntechamber.seals.slice(-1));
    await page.waitForTimeout(4200);
  }));
  const list = `${tmp}/all.txt`;
  writeFileSync(list, clips.map((c) => `file '${c.split('/').pop()}'`).join('\n'));
  const [w, h] = FORMATS[format].size;
  const file = `${out}/lightlock-gameplay-${format}-${w}x${h}.mp4`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19',
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', '-an', '-t', '20', file]);
  console.log(file);
}
rmSync(tmp, { recursive: true, force: true });
await browser.close();
