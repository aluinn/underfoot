import data from '../../data/london.json';
import { distance } from './geo';
import type { Human } from './types';

type Path = number[][];
const osm = { name: 'OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL 1.0' };
const tfl = 'https://tfl.gov.uk/corporate/transparency/freedom-of-information/foi-request-detail?referenceId=FOI-0493-2223';

/**
 * Roughly the line of the Roman wall, gate to gate, then back along the old
 * riverbank. Gates from Wikipedia; Aldersgate placed by St Botolph's church.
 */
const wall: Path = [[51.5117, -0.1035], [51.51397, -0.10228], [51.51475, -0.10034], [51.5165, -0.0971], [51.51809, -0.09315], [51.5174, -0.0887], [51.5161, -0.0817], [51.5132, -0.0777], [51.5085, -0.0765], [51.5095, -0.0855], [51.511, -0.0955]];
export const insideWall = (lat: number, lng: number) => { let inside = false; for (let i = 0, j = wall.length - 1; i < wall.length; j = i++) { const [a, b] = wall[i], [c, d] = wall[j]; if ((b > lng) !== (d > lng) && lat < (c - a) * (lng - b) / (d - b) + a) inside = !inside; } return inside; };

/** Metres from a point to a drawn route. */
export function toPath(lat: number, lng: number, path: Path): number {
  const k = Math.cos(lat * Math.PI / 180), M = 111320; let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][1] - lng) * k * M, ay = (path[i - 1][0] - lat) * M, bx = (path[i][1] - lng) * k * M, by = (path[i][0] - lat) * M, dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + dx * t, ay + dy * t));
  }
  return best;
}
const nearest = (lat: number, lng: number, paths: Path[]) => Math.min(...paths.map(p => toPath(lat, lng, p)));
const and = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);
export const CLOSE = 120;

/** What people have put under London, shallow to deep. Depth only where a source gives one. */
export function humanLondon(lat: number, lng: number): Human[] {
  if (lat < 51.4 || lat > 51.71 || lng < -0.62 || lng > 0.26) return [];
  const out: Human[] = [];
  if (insideWall(lat, lng)) out.push({ kind: 'roman', title: 'Roman London', text: 'You’re inside the line of its wall. Today’s streets are around 7 m higher than Roman ones.', depth: null, date: 'Almost 2,000 years ago', source: { name: 'Bank of England Museum', url: 'https://www.bankofengland.co.uk/museum/online-collections/blog/archaeology-at-the-bank-of-england', licence: 'Fact cited' }, more: 'The wall’s line is approximate, drawn from gate to gate. We don’t know what survives under this exact spot.' });
  const rivers = Object.entries(data.rivers).map(([name, p]) => ({ name, d: nearest(lat, lng, p) })).filter(r => r.d < CLOSE).sort((a, b) => a.d - b.d)[0];
  if (rivers) out.push({ kind: 'river', title: `The ${rivers.name}`, text: `A buried river. Its mapped course runs about ${Math.max(10, Math.round(rivers.d / 10) * 10)} m from here.`, depth: null, date: 'Still down there', source: osm, more: 'Buried rivers were moved, covered and joined to sewers over the centuries, so routes differ between maps. We found no source for its depth.' });
  const lines = Object.entries(data.tube).map(([name, p]) => ({ name, d: nearest(lat, lng, p) })).filter(l => l.d < CLOSE).sort((a, b) => a.d - b.d).map(l => l.name);
  if (lines.length) {
    const s = data.stations.map(x => ({ ...x, d: distance({ lat, lng }, x) })).filter(x => x.d < 350).sort((a, b) => a.d - b.d)[0];
    const deep = s && Object.entries(s.depths as unknown as Record<string, number>).filter(([l]) => lines.includes(l)).sort((a, b) => b[1] - a[1])[0];
    const names = lines.length > 3 ? `${lines.length} Tube lines` : `The ${and(lines)} line${lines.length > 1 ? 's' : ''}`;
    out.push({ kind: 'tube', title: 'The Tube', text: `${names} run${lines.length > 1 ? '' : 's'} in tunnels close by.${deep ? ` At ${s.name}, the ${deep[0]} line platforms are about ${deep[1]} m down.` : ''}`, depth: deep ? deep[1] : null, date: 'Today', source: deep ? { name: 'Transport for London, FOI-0493-2223', url: tfl, licence: 'Facts cited' } : osm, more: `Routes are from OpenStreetMap.${deep ? ' The depth is for the station’s platforms, worked out from Transport for London’s ground and rail levels. Tunnels rise and fall between stations.' : ' We found no published depth for the tunnel here, so we don’t give one.'}` });
  }
  return out;
}
