// Screenshots of the visual-direction mockups (phone 390x844 @2x, desktop 1440x900 @1x).
import { chromium } from 'playwright-core';
const base = process.env.BASE ?? 'http://localhost:4318/docs/design/variants';
const only = process.env.ONLY ? process.env.ONLY.split(',') : ['a', 'b', 'c'];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const v of only)
  for (const [vp, size, dpr] of [['phone', { width: 390, height: 844 }, 2], ['desktop', { width: 1440, height: 900 }, 1]]) {
    const page = await browser.newPage({ viewport: size, deviceScaleFactor: dpr });
    page.on('pageerror', (e) => console.log('ERR', v, String(e)));
    for (const screen of ['title', 'play']) {
      await page.goto(`${base}/${v}/index.html?screen=${screen}`);
      await page.waitForSelector('.board-svg', { state: 'attached' });
      await page.waitForTimeout(150);
      await page.screenshot({ path: `docs/design/variants/${v}/${screen}-${vp}.png` });
    }
    await page.close();
  }
await browser.close();
