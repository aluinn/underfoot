/** Scrolls steadily and reports frame times. Usage: tsx scripts/fps.ts <place>. SLOW=4 slows the processor fourfold, roughly a mid-range phone. */
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: !process.env.SHOW, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await p.goto(process.env.URL ?? 'http://localhost:3000');
await p.getByRole('button', { name: 'Choose a place' }).click(); await p.locator('.places').getByRole('button', { name: process.argv[2] ?? 'Bank' }).click(); await p.locator('.strip').waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
if (process.env.SLOW) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
const r = await p.evaluate<number[]>(`new Promise(done => { const t = [], end = document.documentElement.scrollHeight - innerHeight, start = performance.now(); let last = start; requestAnimationFrame(function f(n) { t.push(n - last); last = n; scrollTo(0, (n - start) / 12000 * end); if (n - start < 12000) requestAnimationFrame(f); else done(t); }); })`);
const s = r.slice(2).sort((a, c) => a - c), q = (k: number) => s[Math.floor(s.length * k)].toFixed(1);
console.log(`${process.argv[2]} slow×${process.env.SLOW ?? 1}: ${(1000 / (r.reduce((a, c) => a + c) / r.length)).toFixed(0)} fps average; frame ms median ${q(0.5)}, 95% ${q(0.95)}, worst ${s.at(-1)!.toFixed(0)}; over 50 ms: ${s.filter(x => x > 50).length} of ${s.length}`);
await b.close();
