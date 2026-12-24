import proj4 from 'proj4';

proj4.defs('EPSG:27700', '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs');

/** "SU 7420 7580" → easting and northing in metres. */
export function parseGridRef(ref: string): { e: number; n: number } {
  const m = ref.toUpperCase().replace(/\s/g, '').match(/^([A-HJ-Z])([A-HJ-Z])(\d+)$/);
  if (!m || m[3].length % 2) throw new Error('Bad grid reference');
  const ix = (c: string) => { const i = c.charCodeAt(0) - 65; return i > 7 ? i - 1 : i; };
  const a = ix(m[1]), b = ix(m[2]);
  const e100 = ((a - 2 + 25) % 5) * 5 + (b % 5);
  const n100 = 19 - Math.floor(a / 5) * 5 - Math.floor(b / 5);
  const half = m[3].length / 2, scale = 10 ** (5 - half);
  return { e: e100 * 1e5 + Number(m[3].slice(0, half)) * scale, n: n100 * 1e5 + Number(m[3].slice(half)) * scale };
}

export function gridToLatLng(ref: string) {
  const { e, n } = parseGridRef(ref);
  return bngToLatLng(e, n);
}
export function bngToLatLng(e: number, n: number) {
  const [lng, lat] = proj4('EPSG:27700', 'WGS84', [e, n]);
  return { lat, lng };
}

export function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}

/** About 100 m. The only precision that ever leaves the phone. */
export const roundCoord = (v: number) => Math.round(v * 1000) / 1000;

/** Box covering Great Britain, where the BGS 1:50,000 map applies. */
export const inBritainBox = (lat: number, lng: number) => lat > 49.8 && lat < 60.9 && lng > -8.7 && lng < 1.8;
