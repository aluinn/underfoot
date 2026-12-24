/** Walks a fake GPS across a rock boundary and photographs each step. Usage: tsx scripts/walk.ts <folder> */
import { chromium } from 'playwright';
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['geolocation'], geolocation: { latitude: 51.4735, longitude: -0.9125, accuracy: 9 } }), p = await c.newPage();
p.on('console', m => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); p.on('pageerror', e => console.log('PAGEERROR', e.message));
const seen = new Set<string>(); p.on('request', r => { const u = new URL(r.url()); if (!u.host.startsWith('localhost')) seen.add(u.host); else if (/lat|lng|51\.4/.test(u.search)) console.log('LOCATION IN URL', r.url()); });
await p.goto(process.env.URL ?? 'http://localhost:3000');
await p.getByRole('button', { name: 'Dig where I am' }).click(); await p.screenshot({ path: `${out}/walk-0-why.png` });
await p.getByRole('button', { name: 'Share my location' }).click(); await p.locator('.strip').waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'Walk', exact: true }).click(); await p.locator('.past li').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/walk-1.png` });
const h = () => p.locator('.under h2').innerText(); console.log('start:', await h());
for (const [i, [lat, lng]] of [[51.4715, -0.9080], [51.4690, -0.9020], [51.4650, -0.8960]].entries()) { await c.setGeolocation({ latitude: lat, longitude: lng, accuracy: 9 }); await p.waitForTimeout(3500); const x = await p.locator('.crossing').count(); console.log(`step ${i + 1}:`, await h(), x ? '(signal shown)' : ''); if (x) await p.screenshot({ path: `${out}/walk-2-crossing.png` }); }
await c.setGeolocation({ latitude: 51.4651, longitude: -0.8961, accuracy: 240 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/walk-3-poor.png` });
console.log('hosts the phone talked to directly:', [...seen].join(', ')); await b.close();
