/**
 * Builds src/data/london.json from public sources. Run by hand: npx tsx scripts/build-london.ts
 * Only named passenger lines and named rivers are kept: no sidings, no utilities.
 */
import { writeFileSync } from 'node:fs';
const ua = { 'User-Agent': 'Underfoot/0.1 (geology web app)', Accept: '*/*' };
const query = `[out:json][timeout:90];(way["railway"="subway"]["tunnel"](51.45,-0.30,51.62,0.02);way["waterway"]["name"~"Fleet|Tyburn|Walbrook",i](51.48,-0.20,51.58,-0.06);node["railway"="station"]["station"="subway"](51.40,-0.62,51.71,0.26););out tags geom;`;
interface El { type: string; tags: Record<string, string>; geometry?: { lat: number; lon: number }[]; lat?: number; lon?: number }
const [osm, csv] = await Promise.all([
  fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: ua, body: new URLSearchParams({ data: query }) }).then(r => r.json() as Promise<{ elements: El[] }>),
  fetch('https://foi.tfl.gov.uk/FOI-0493-2223/Copy%20of%20Station%20depths.csv', { headers: ua }).then(r => r.text()),
]);
const lines = ['Bakerloo', 'Central', 'District', 'Hammersmith & City', 'Jubilee', 'Metropolitan', 'Northern', 'Piccadilly', 'Victoria', 'Waterloo & City'];
const known = [...lines, 'Circle'], round = (n: number) => +n.toFixed(5);
/** Drops points that sit within about 6 m of a straight line. */
function thin(p: [number, number][]): [number, number][] {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)!], k = Math.cos(51.5 * Math.PI / 180), X = (b[1] - a[1]) * k, Y = b[0] - a[0], L = Math.hypot(X, Y) || 1e-9;
  let far = 0, at = 0; p.forEach((q, i) => { const d = Math.abs(((q[1] - a[1]) * k) * Y - (q[0] - a[0]) * X) / L; if (d > far) { far = d; at = i; } });
  return far < 6 / 111320 ? [a, b] : [...thin(p.slice(0, at + 1)).slice(0, -1), ...thin(p.slice(at))];
}
const path = (e: El) => thin(e.geometry!.map(g => [round(g.lat), round(g.lon)] as [number, number]));
const tube: Record<string, [number, number][][]> = {}, rivers: Record<string, [number, number][][]> = {}, stations: { name: string; lat: number; lng: number; depths: Record<string, number> }[] = [];
for (const e of osm.elements) {
  const t = e.tags;
  if (t.railway === 'subway' && t.tunnel === 'yes' && !/siding|loop|depot|disused/i.test(`${t.name} ${t.service ?? ''}`) && !t.service) for (const l of known.filter(l => `${t.line ?? ''} ${t.name ?? ''}`.includes(l))) (tube[l] ??= []).push(path(e));
  if (t.waterway && /yes|culvert/.test(t.tunnel ?? '')) { const n = /fleet/i.test(t.name) ? 'Fleet' : /tyburn/i.test(t.name) ? 'Tyburn' : 'Walbrook'; (rivers[n] ??= []).push(path(e)); }
  if (t.waterway && /walbrook/i.test(t.name) && !t.tunnel) (rivers.Walbrook ??= []).push(path(e));
}
const plain = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/\(.*?\)|station|underground|[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const where = new Map(osm.elements.filter(e => e.type === 'node').map(e => [plain(e.tags.name), e]));
for (const row of csv.split(/\r?\n/).map(r => r.split(','))) {
  const ground = parseFloat(row[1]), at = where.get(plain(row[0] ?? ''));
  if (!isFinite(ground) || !at) continue;
  const depths: Record<string, number> = {};
  // TfL records rail levels 100 m above their height over the sea, so numbers stay positive.
  lines.forEach((l, i) => { const v = [row[2 + i * 2], row[3 + i * 2]].map(parseFloat).filter(isFinite); if (v.length) { const d = ground + 100 - v.reduce((a, b) => a + b) / v.length; if (d > 3) depths[l] = Math.round(d); } });
  if (Object.keys(depths).length) stations.push({ name: row[0].trim(), lat: round(at.lat!), lng: round(at.lon!), depths });
}
writeFileSync(new URL('../src/data/london.json', import.meta.url), JSON.stringify({ licence: 'Tube tunnels, stations and rivers: © OpenStreetMap contributors, Open Database Licence 1.0. Platform depths: worked out from Transport for London FOI-0493-2223.', built: new Date().toISOString().slice(0, 10), tube, rivers, stations }));
console.log(Object.entries(tube).map(([l, p]) => `${l} ${p.length}`).join(', '), '|', Object.entries(rivers).map(([l, p]) => `${l} ${p.length}`).join(', '), '|', stations.length, 'stations;', stations.filter(s => /Hampstead|Bank|King|Greenwich/.test(s.name)).map(s => s.name + JSON.stringify(s.depths)).join(' '));
