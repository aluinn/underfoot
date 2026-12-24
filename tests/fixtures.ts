import { existsSync, readFileSync } from 'node:fs';
import { parseAgs } from '../src/lib/engine/ags';
import { parseFeatureInfo } from '../src/lib/engine/bgs50k';
import type { RawData } from '../src/lib/engine/build';
import { lexiconThicknessText, thicknessRange } from '../src/lib/engine/lexicon';
import { testPlaces } from '../src/lib/places';
import { parseBoreholeIndex, parseCrust, parseElevation } from '../src/lib/server/sources';

const root = new URL('./fixtures/', import.meta.url).pathname;
export const read = (path: string) => (existsSync(root + path) ? readFileSync(root + path, 'utf8') : '');

/** Rebuilds what the server would have gathered, from saved real responses. */
export function rawFor(id: string): RawData {
  const p = testPlaces.find(x => x.id === id)!;
  const json = (f: string) => { const t = read(`${id}/${f}`); return t ? JSON.parse(t) : null; };
  const bgs = read(`${id}/bgs-map.xml`) ? parseFeatureInfo(read(`${id}/bgs-map.xml`)) : [];
  return {
    lat: p.lat, lng: p.lng, logs: parseAgs(read(`${id}/logs.ags`)), bgs,
    boreholeIndex: json('borehole-index.json') ? parseBoreholeIndex(json('borehole-index.json'), p.lat, p.lng) : [],
    thickness: Object.fromEntries(bgs.map(u => [u.code, thicknessRange(lexiconThicknessText(read(`lexicon/${u.code}.html`)))])),
    macroMap: json('macrostrat-map.json').success.data, macroColumn: json('macrostrat-column.json').success.data,
    elevation: parseElevation(json('elevation.json')), crust: parseCrust(read(`${id}/crust.txt`)), surface: (read(`${id}/surface.txt`) || null) as RawData['surface'],
  };
}
