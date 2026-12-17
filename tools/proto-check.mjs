// Plays level 1 of each prototype by clicking the generator's solution and
// screenshots level 1 and 5 on phone and desktop.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const levels = JSON.parse(readFileSync('proto/levels.json', 'utf8'));
const base = process.env.BASE ?? 'http://localhost:4317';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errors = [];
for (const [vp, size] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: vp === 'phone' ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [rule, key] of [['torchlight', 'beam'], ['span', 'span'], ['tether', 'tether']]) {
    for (const lvl of [1, 5]) {
      await page.goto(`${base}/${rule}/index.html?level=${lvl}`);
      await page.waitForSelector('#board svg');
      const p = levels[key][lvl - 1];
      if (lvl === 1 || process.env.ALL) {
        if (key === 'tether') {
          for (let i = 0; i < p.pegs.length; i++) {
            // tap until the direction matches
            for (let k = 0; k < 6; k++) {
              const dir = await page.evaluate(() => 0);
              void dir;
              break;
            }
            const peg = p.pegs[i];
            const n = p.n;
            const D = [[-1, 0], [0, 1], [1, 0], [0, -1]][p.solution[i]];
            const len = p.lengths[i];
            const sy = Math.floor(peg.cell / n), sx = peg.cell % n;
            const target = (sy + D[0] * len) * n + (sx + D[1] * len);
            const a = await page.locator(`rect.cell[data-c="${peg.cell}"]`).last().boundingBox();
            const b = await page.locator(`rect.cell[data-c="${target}"]`).first().boundingBox();
            await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
            await page.mouse.down();
            await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
            await page.mouse.up();
          }
        } else {
          for (let c = 0; c < p.solution.length; c++)
            if (p.solution[c]) await page.locator(`rect.cell[data-c="${c}"]`).click();
        }
        await page.waitForTimeout(900);
        const won = await page.locator('#sheet').isVisible();
        console.log(`${vp} ${rule} L${lvl} solved-sheet=${won}`);
        await page.screenshot({ path: `shots/proto-${rule}-${vp}-L${lvl}-won.png` });
        await page.goto(`${base}/${rule}/index.html?level=${lvl}`);
        await page.waitForSelector('#board svg');
      }
      await page.screenshot({ path: `shots/proto-${rule}-${vp}-L${lvl}.png` });
    }
  }
  await page.close();
}
await browser.close();
console.log('page errors:', errors.length ? errors : 'none');
