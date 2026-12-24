/** Saves a core and keeps the exported picture. Usage: tsx scripts/share.ts <place> <prefix> */
import { chromium } from 'playwright';
const [place, prefix] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true }), p = await c.newPage();
p.on('console', m => m.type() === 'error' && console.log('error', m.text().slice(0, 400))); p.on('pageerror', e => console.log('PAGEERROR', e.message));
await p.goto(process.env.URL ?? 'http://localhost:3000');
await p.getByRole('button', { name: 'Choose a place' }).click(); await p.locator('.places').getByRole('button', { name: place }).click(); await p.locator('.strip').waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'Menu' }).click(); await p.screenshot({ path: `${prefix}-menu.png` });
await p.getByRole('button', { name: 'Save this core' }).click(); await p.locator('.preview img').waitFor({ timeout: 20000 }); await p.waitForTimeout(400); await p.screenshot({ path: `${prefix}-sheet.png` });
const [d] = await Promise.all([p.waitForEvent('download'), p.getByText('Save picture').click()]); await d.saveAs(`${prefix}-picture.png`); console.log('file name:', d.suggestedFilename());
await p.reload(); await p.getByRole('button', { name: 'Menu' }).click(); await p.getByRole('button', { name: 'Saved cores' }).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${prefix}-saved.png` });
console.log('still saved after reload:', await p.locator('.cores li').count()); await b.close();
