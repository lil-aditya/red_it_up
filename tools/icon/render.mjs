import { chromium } from 'playwright-core';
const out = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
await page.goto(new URL('./icon.html', import.meta.url).href);
await page.locator('svg').screenshot({ path: out });
await browser.close();
console.log('wrote', out);
