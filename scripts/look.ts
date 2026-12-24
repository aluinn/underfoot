/** Opens Look Down with a stand-in camera and a phone tilted by hand. Usage: tsx scripts/look.ts <place> <prefix> [nocam] */
import { chromium } from 'playwright';
const [place, prefix, nocam] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: nocam ? [] : ['camera', 'accelerometer', 'gyroscope', 'magnetometer'] }), p = await c.newPage();
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 700))); p.on('pageerror', e => console.log('PAGEERROR', e.message));
await p.goto(process.env.URL ?? 'http://localhost:3000');
await p.getByRole('button', { name: 'Choose a place' }).click(); await p.locator('.places').getByRole('button', { name: place }).click(); await p.locator('.strip').waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'Look down' }).click(); await p.screenshot({ path: `${prefix}-ask.png` });
const cdp = await c.newCDPSession(p), tilt = (alpha: number, beta: number, gamma: number) => cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha, beta, gamma });
if (!nocam) await tilt(40, 42, 0);
await p.getByRole('button', { name: nocam ? 'Go without the camera' : 'Open the ground' }).click(); await p.waitForTimeout(3500); await p.screenshot({ path: `${prefix}-1.png` });
if (!nocam) for (const [i, a] of [[40, 22, 0], [25, 40, 12]].entries()) { await tilt(...(a as [number, number, number])); await p.waitForTimeout(900); await p.screenshot({ path: `${prefix}-${i + 2}.png` }); }
await b.close();
