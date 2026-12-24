import { unzipSync } from 'fflate';
import { parseAgs, type BoreholeLog } from '../engine/ags';
import { parseFeatureInfo, type BgsUnit } from '../engine/bgs50k';
import type { MacroColumnUnit, MacroMapUnit, RawData } from '../engine/build';
import { distance, inBritainBox } from '../engine/geo';
import { lexiconThicknessText, thicknessRange } from '../engine/lexicon';
import type { NearbyBorehole, Range } from '../engine/types';
import { landCover } from './landcover';
import { getBytes, getJson, getText } from './http';
import { urls } from './urls';

export function agsFromZip(bytes: Uint8Array): string[] {
  if (!bytes.length) return [];
  const files = unzipSync(bytes, { filter: x => x.name.toLowerCase().endsWith('.ags') && x.originalSize < 8e6 });
  return Object.values(files).map(b => new TextDecoder().decode(b));
}

/** 422 is how this service says "no boreholes here". */
export async function boreholeLogs(lat: number, lng: number): Promise<BoreholeLog[]> {
  return agsFromZip(await getBytes(urls.agsLogs(lat, lng), { service: 'BGS borehole logs', emptyOn: [404, 422], timeout: 9000 })).flatMap(parseAgs);
}

interface IndexFeature { properties: { reference: string; name: string; length: number | null; year_known: string | null; scan_url: string | null; ags_log_url: string | null }; geometry: { coordinates: [number, number] } }
export function parseBoreholeIndex(json: { features: IndexFeature[] }, lat: number, lng: number): NearbyBorehole[] {
  return json.features.map(({ properties: p, geometry: g }) => ({
    name: p.name, reference: p.reference, depth: p.length && p.length > 0 ? p.length : null, year: p.year_known || null,
    distance: Math.round(distance({ lat, lng }, { lng: g.coordinates[0], lat: g.coordinates[1] })), scanUrl: p.scan_url, digital: !!p.ags_log_url,
  })).sort((a, b) => a.distance - b.distance);
}

export const parseElevation = (j: { results?: { elevation: number | null }[] }) => j.results?.[0]?.elevation ?? null;
export const parseCrust = (t: string) => { const v = Math.abs(parseFloat(t)); return v > 1000 && v < 90000 ? v : null; };

const settle = async <T>(p: Promise<T>): Promise<T | null> => p.catch(() => null);

export async function gather(lat: number, lng: number): Promise<RawData> {
  const gb = inBritainBox(lat, lng);
  const [logs, boreholeIndex, bgs, macroMap, macroColumn, elevation, crust, surface] = await Promise.all([
    gb ? settle(boreholeLogs(lat, lng)) : [],
    gb ? settle(getJson<{ features: IndexFeature[] }>(urls.boreholeIndex(lat, lng), { service: 'BGS borehole index', timeout: 9000 }).then(j => parseBoreholeIndex(j, lat, lng))) : [],
    gb ? settle(getText(urls.bgsMap(lat, lng), { service: 'BGS map' }).then(parseFeatureInfo)) : [],
    settle(getJson<{ success: { data: MacroMapUnit[] } }>(urls.macroMap(lat, lng), { service: 'Macrostrat' }).then(j => j.success.data)),
    settle(getJson<{ success: { data: MacroColumnUnit[] } }>(urls.macroColumn(lat, lng), { service: 'Macrostrat' }).then(j => j.success.data)),
    settle(getJson<{ results: { elevation: number }[] }>(urls.elevation(lat, lng), { service: 'Sea depth' }).then(parseElevation)),
    settle(getText(urls.crust(lat, lng), { service: 'Crust model' }).then(parseCrust)),
    settle(landCover(lat, lng)),
  ]);
  return { lat, lng, logs, boreholeIndex, bgs, macroMap, macroColumn, elevation, crust, surface, thickness: await thicknesses(bgs ?? []) };
}

async function thicknesses(units: BgsUnit[]): Promise<Record<string, Range | null>> {
  const codes = [...new Set(units.map(u => u.code).filter(c => /^[A-Z0-9]{2,8}$/.test(c)))];
  return Object.fromEntries(await Promise.all(codes.map(async c => [c, await settle(getText(urls.lexicon(c), { service: 'BGS Lexicon', timeout: 5000, ttl: 7 * 864e5 }).then(h => thicknessRange(lexiconThicknessText(h))))] as const)));
}
