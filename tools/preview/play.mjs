// Plays a night through the preview: node tools/preview/play.mjs <outDir> <query> <WxH> [best|greedy]
import { chromium } from 'playwright-core';

const [outDir, query, size, how = 'best'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('console:', m.text()));
await page.goto(`http://localhost:5200/game.html?${query}`, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(700);

const dbg = await page.evaluate(() => fetch('/api/debug-solution').then((r) => r.json()));
const box = await page.locator('svg.wk-board').boundingBox();
const scale = box.width / (dbg.w * 100 + 32);
const at = (cell) => ({
  x: box.x + (16 + (cell % dbg.w) * 100 + 50) * scale,
  y: box.y + (16 + Math.floor(cell / dbg.w) * 100 + 50) * scale,
});
const shot = (name) => page.screenshot({ path: `${outDir}/${name}.png` });
await shot('w0-start');

// pick strikes: the solver's best, or the lantern with the most paper neighbours each time
const strikes = how === 'best' ? dbg.solution : dbg.solution.slice().reverse();
for (const [i, cell] of strikes.entries()) {
  const p = at(cell);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(250);
  if (i === 0) await shot('w1-selected');
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(340);
  if (i === 0) await shot('w2-cascade');
  await page.waitForTimeout(2400);
  if (i === 0) await shot('w3-after-first');
}
await page.waitForTimeout(800);
await shot('w4-night-over');
const btn = page.getByRole('button', { name: 'See the festival' });
if (await btn.count()) {
  await btn.click();
  await page.waitForTimeout(1500);
  await shot('w5-results');
  await page.evaluate(() => document.querySelector('.overflow-y-auto')?.scrollTo(0, 99999));
  await page.waitForTimeout(300);
  await shot('w6-results-bottom');
} else {
  console.log('no night-over sheet');
}
await browser.close();
