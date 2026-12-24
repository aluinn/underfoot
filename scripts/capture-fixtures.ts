/** Saves one real response per service per test place. Run: npm run fixtures [place…] */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inBritainBox } from '../src/lib/engine/geo';
import { parseFeatureInfo } from '../src/lib/engine/bgs50k';
import { testPlaces } from '../src/lib/places';
import { getBytes, type Options } from '../src/lib/server/http';
import { agsFromZip } from '../src/lib/server/sources';
import { landCover } from '../src/lib/server/landcover';
import { urls } from '../src/lib/server/urls';

const root = new URL('../tests/fixtures/', import.meta.url).pathname;
const only = process.argv.slice(2);
const file = `${root}report.json`;
const report: Record<string, Record<string, string>> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).report : {};
const codes = new Set<string>();

async function save(place: string, file: string, url: string, o: Options, turn?: (b: Uint8Array) => string) {
  const t = Date.now();
  let note: string;
  try {
    const b = await getBytes(url, { timeout: 30000, ...o });
    const s = turn ? turn(b) : new TextDecoder().decode(b);
    writeFileSync(`${root}${place}/${file}`, s);
    note = `ok ${s.length}b ${Date.now() - t}ms`;
    if (file === 'bgs-map.xml') for (const u of parseFeatureInfo(s)) codes.add(u.code);
  } catch (e) { note = `FAILED ${(e as Error).message}`; }
  (report[place] ??= {})[file] = note;
}

const jobs = testPlaces.filter(p => !only.length || only.includes(p.id)).map(p => async () => {
  mkdirSync(root + p.id, { recursive: true });
  const gb = inBritainBox(p.lat, p.lng), a = [p.lat, p.lng] as const;
  await Promise.all([
    landCover(...a).then(s => { writeFileSync(`${root}${p.id}/surface.txt`, s ?? ''); (report[p.id] ??= {})['surface.txt'] = `ok ${s}`; }, e => { (report[p.id] ??= {})['surface.txt'] = `FAILED ${e.message}`; }),
    ...(gb ? [
      save(p.id, 'logs.ags', urls.agsLogs(...a), { service: 'ags', emptyOn: [404, 422] }, b => agsFromZip(b).join('\n')),
      save(p.id, 'borehole-index.json', urls.boreholeIndex(...a), { service: 'index' }),
      save(p.id, 'bgs-map.xml', urls.bgsMap(...a), { service: 'bgs' }),
    ] : []),
    save(p.id, 'macrostrat-map.json', urls.macroMap(...a), { service: 'macrostrat' }),
    save(p.id, 'macrostrat-column.json', urls.macroColumn(...a), { service: 'macrostrat' }),
    save(p.id, 'elevation.json', urls.elevation(...a), { service: 'gebco' }),
    save(p.id, 'crust.txt', urls.crust(...a), { service: 'crust' }),
    save(p.id, 'ancient-100.json', urls.ancient(...a, 100), { service: 'gplates' }),
    save(p.id, 'wikipedia.json', urls.wikiNearby(...a), { service: 'wikipedia' }),
    save(p.id, 'fossils.json', urls.fossils(...a), { service: 'pbdb' }),
  ]);
});
let next = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (next < jobs.length) await jobs[next++](); }));
mkdirSync(root + 'lexicon', { recursive: true });
await Promise.all([...codes].filter(Boolean).map(c => save('lexicon', `${c}.html`, urls.lexicon(c), { service: 'lexicon' })));
writeFileSync(file, JSON.stringify({ captured: new Date().toISOString().slice(0, 10), report }, null, 1));
for (const [p, r] of Object.entries(report)) console.log(p, Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(' | '));
