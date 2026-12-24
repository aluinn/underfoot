/** Opens every test place in the running app, reads what it says and photographs three depths. Usage: tsx scripts/places.ts <folder> */
import { chromium } from 'playwright';
import { testPlaces } from '../src/lib/places';
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
const lines: string[] = []; let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (next < testPlaces.length) {
  const at = testPlaces[next++], p = await c.newPage(), bad: string[] = [];
  p.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 200))); p.on('pageerror', e => bad.push(e.message));
  let col: any = null; p.on('response', async r => { if (r.url().endsWith('/api/column')) col = await r.json().catch(() => null); });
  const t = Date.now(); await p.goto(process.env.URL ?? 'http://localhost:3000'); await p.getByRole('button', { name: 'Choose a place' }).click(); await p.locator('.places').getByRole('button', { name: at.name, exact: true }).click();
  await p.locator('.strip').waitFor({ timeout: 40000 }).catch(() => bad.push('NO LAYERS')); const took = Date.now() - t; await p.waitForTimeout(900);
  const n = await p.locator('.tube b').count(), go = async (f: number, tag: string) => { await p.bringToFront(); await p.evaluate(`scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*${f})`); await p.waitForTimeout(1000); await p.screenshot({ path: `${out}/${at.id}-${tag}.png` }); };
  await go(0, 'a'); await go(Math.min(0.5, 2.1 / n + 0.02), 'b'); await go(0.4, 'c');
  lines.push(`## ${at.name} (${took} ms) ${col?.surface ?? 'no cover data'}\n   ${col?.knowledge?.text} ${col?.problems?.join(' ') ?? ''}\n   ${col?.layers?.slice(0, 11).map((l: any) => `${l.name} [${l.kind === 'unknown' ? '?' : l.confidence.slice(0, 4)} ${l.top === null ? '?' : Math.round(l.top)}–${l.base === null ? '?' : Math.round(l.base)}]`).join(' > ')}${bad.length ? `\n   PROBLEM ${bad.join(' | ')}` : ''}`); await p.close();
} }));
console.log(lines.join('\n')); await b.close();
