/** Lays screenshots side by side for review. Usage: tsx scripts/contact.ts out.png a.png b.png… */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [out, ...files] = process.argv.slice(2), h = Number(process.env.H ?? 760);
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 2400, height: h } });
await p.setContent(`<body style="margin:0;background:#888;display:inline-flex;gap:8px">${files.map(f => `<img style="height:${h}px" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}`);
await p.locator('body').screenshot({ path: out }); await b.close();
