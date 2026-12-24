/** Phone-sized screenshots of the running app. Usage: tsx scripts/shoot.ts <place name|-> <prefix> <beat|beat:t>… */
import { chromium, type Page } from 'playwright';
const [place, prefix, ...stops] = process.argv.slice(2), wide = process.env.WIDE;
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: wide ? { width: 1280, height: 800 } : { width: 390, height: 844 }, deviceScaleFactor: wide ? 1 : 2, isMobile: !wide, hasTouch: !wide });
const said = new Set<string>(), say = (t: string) => { if (!said.has(t)) { said.add(t); console.log(t); } };
async function open(): Promise<Page> {
  const p = await ctx.newPage();
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) say(`${m.type()} ${m.text().slice(0, 1200)}`); }); p.on('pageerror', e => say(`PAGEERROR ${e.message}`));
  await p.goto(process.env.URL ?? 'http://localhost:3000');
  if (place !== '-') { await p.getByRole('button', { name: 'Choose a place' }).click(); await p.locator('.places').getByRole('button', { name: place }).click(); await p.locator('.strip').waitFor({ timeout: 30000 }); }
  await p.waitForTimeout(900);
  return p;
}
// Three tabs share the stops: quicker, without swamping the graphics card.
let next = 0;
if (!stops.length) await (await open()).screenshot({ path: `${prefix}.png` });
await Promise.all(Array.from({ length: Math.min(3, stops.length) }, async () => {
  const p = await open();
  while (next < stops.length) {
    const s = stops[next++], [n, t = '0.5'] = s.split(':');
    await p.bringToFront();
    await p.evaluate(([n, t]) => { const x = document.querySelectorAll<HTMLElement>('.tube b')[+n]; if (!x) return; const total = document.documentElement.scrollHeight - innerHeight; scrollTo(0, (parseFloat(x.style.top) + parseFloat(x.style.height) * +t) / 100 * total); }, [n, t]);
    await p.waitForTimeout(1100); await p.screenshot({ path: `${prefix}-${n}${s.includes(':') ? '-' + t : ''}.png` });
  }
}));
await b.close();
