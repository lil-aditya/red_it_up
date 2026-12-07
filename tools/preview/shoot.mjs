// Usage: node tools/preview/shoot.mjs <outDir> [name=url@WxH ...]
import { chromium } from 'playwright-core';

const [outDir, ...shots] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
for (const shot of shots) {
  const name = shot.slice(0, shot.indexOf('='));
  const rest = shot.slice(shot.indexOf('=') + 1);
  const url = rest.slice(0, rest.lastIndexOf('@'));
  const size = rest.slice(rest.lastIndexOf('@') + 1);
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  page.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console:`, m.text()));
  page.on('pageerror', (e) => console.log(`[${name}] pageerror:`, e.message));
  await page.goto(`http://localhost:5200/${url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log('saved', name);
  await page.close();
}
await browser.close();
