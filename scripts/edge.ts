/** Tries the awkward cases against a running app: refusals, dead services, keyboard, reduced motion. Usage: tsx scripts/edge.ts <folder> */
import { chromium, type BrowserContextOptions, type Page } from 'playwright';
const url = process.env.URL ?? 'http://localhost:3000', out = process.argv[2], b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const phone: BrowserContextOptions = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true };
const say = (n: string, good: boolean, more = '') => console.log(good ? 'ok  ' : 'BAD ', n, more);
async function run(name: string, o: BrowserContextOptions, f: (p: Page) => Promise<void>) {
  const c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => say(`${name}: page error`, false, e.message));
  try { await p.goto(url); await f(p); } catch (e) { say(name, false, (e as Error).message.split('\n')[0]); } await p.screenshot({ path: `${out}/${name}.png` }).catch(() => {}); await c.close();
}
const pick = async (p: Page, n: string) => { await p.getByRole('button', { name: 'Choose a place' }).first().click(); await p.locator('.places').getByRole('button', { name: n }).click(); };
const text = (p: Page) => p.locator('body').innerText();
await Promise.all([
  run('refused', { ...phone, permissions: [] }, async p => { await p.getByRole('button', { name: 'Dig where I am' }).click(); const t = await text(p); say('explains before asking', /rounded to about 100 metres/.test(t)); await p.getByRole('button', { name: 'Share my location' }).click(); await p.getByText('No location was shared').first().waitFor(); say('location refused: offers places', await p.locator('.places button').count() > 5); }),
  run('dead', phone, async p => { await p.route('**/api/column', r => r.abort()); await pick(p, 'Sonning'); await p.getByText('Try again').waitFor(); say('services dead: says so', true, (await p.locator('.warn').first().innerText()).replace(/\n/g, ' ')); }),
  run('offline', phone, async p => { await pick(p, 'Sonning'); await p.locator('.strip').waitFor(); await p.context().setOffline(true); await p.getByRole('button', { name: 'Menu' }).click(); await p.getByRole('button', { name: 'All layers' }).click(); say('offline after loading: layers still there', /Chalk/.test(await text(p))); }),
]);
await Promise.all([
  run('still', { ...phone, reducedMotion: 'reduce' }, async p => { await pick(p, 'Bank'); await p.locator('.strip').waitFor(); await p.getByRole('button', { name: 'Dig down' }).click(); await p.waitForTimeout(300); const y = await p.evaluate('scrollY') as number; await p.waitForTimeout(500); say('reduced motion: jumps, no glide', y > 100 && y === await p.evaluate('scrollY')); }),
  run('keys', { viewport: { width: 1440, height: 900 } }, async p => {
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); const seen = await p.evaluate(`(()=>{const e=document.activeElement,s=getComputedStyle(e);return e.textContent.slice(0,30)+' | '+s.outlineStyle+' '+s.outlineWidth})()`); say('keyboard focus shows', /solid|auto/.test(String(seen)), String(seen));
    await pick(p, 'Bank'); await p.locator('.strip').waitFor(); await p.locator('.strip').focus(); for (let i = 0; i < 6; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(250); } await p.waitForTimeout(900); say('arrow keys dig', (await p.evaluate('scrollY') as number) > 300, String(await p.locator('.strip').getAttribute('aria-valuetext')));
    await p.getByRole('button', { name: 'Menu' }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(300); say('Escape closes the menu', await p.locator('dialog[open], [role=dialog]').count() === 0); }),
  run('skip', phone, async p => { await pick(p, 'Sonning'); await p.locator('.strip').waitFor(); const n = await p.evaluate('document.documentElement.scrollHeight') as number; for (let y = 0; y < n && !(await p.getByRole('button', { name: 'Skip ahead' }).count()); y += 300) { await p.evaluate(`scrollTo(0,${y})`); await p.waitForTimeout(60); } await p.waitForTimeout(500); const a = await p.evaluate('scrollY') as number; await p.getByRole('button', { name: 'Skip ahead' }).click(); await p.waitForTimeout(1500); say('missing time can be skipped', (await p.evaluate('scrollY') as number) > a + 100 && !(await p.getByRole('button', { name: 'Skip ahead' }).count())); }),
  run('nocamera', phone, async p => { await pick(p, 'Bank'); await p.locator('.strip').waitFor(); await p.getByRole('button', { name: 'Look down' }).click(); say('camera: explains first', /stop walking|stand still/i.test(await text(p))); await p.getByRole('button', { name: 'Open the ground' }).click(); await p.locator('.lookbar').waitFor(); await p.waitForTimeout(1200); say('camera refused: hole still drawn', await p.locator('canvas').count() > 0, (await text(p)).match(/[^\n]*camera[^\n]*/i)?.[0] ?? ''); }),
]);
await b.close();
