import { unzlibSync } from 'fflate';
import type { Surface } from '../engine/types';
import { getBytes, type Options } from './http';

/**
 * What covers the ground today, from ESA WorldCover 2021 (10 m satellite map, CC BY 4.0).
 * The map is split into 3-degree files. We read one small tile out of one file,
 * so the request says roughly which district, never the spot.
 */
const classes: Record<number, Surface> = { 10: 'trees', 20: 'shrubs', 30: 'grass', 40: 'crops', 50: 'built', 60: 'bare', 70: 'snow', 80: 'water', 90: 'wetland', 95: 'mangroves', 100: 'moss' };
const o: Options = { service: 'Land cover', timeout: 9000, ttl: 7 * 864e5 };

export function landCoverFile(lat: number, lng: number) {
  const s = Math.floor(lat / 3) * 3, w = Math.floor(lng / 3) * 3, pad = (n: number, k: number) => String(Math.abs(n)).padStart(k, '0');
  return { south: s, west: w, url: `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_${s < 0 ? 'S' : 'N'}${pad(s, 2)}${w < 0 ? 'W' : 'E'}${pad(w, 3)}_Map.tif` };
}

/** Reads only the first image directory of a plain little-endian TIFF. */
export function readTiff(head: Uint8Array) {
  const v = new DataView(head.buffer, head.byteOffset, head.byteLength), at = v.getUint32(4, true), tags = new Map<number, { type: number; count: number; pos: number }>();
  if (v.getUint16(0, true) !== 0x4949 || v.getUint16(2, true) !== 42) throw new Error('not a TIFF');
  for (let i = 0, n = v.getUint16(at, true); i < n; i++) { const e = at + 2 + i * 12; tags.set(v.getUint16(e, true), { type: v.getUint16(e + 2, true), count: v.getUint32(e + 4, true), pos: e + 8 }); }
  const get = (tag: number, i = 0) => { const t = tags.get(tag); if (!t || i >= t.count) return null; const size = t.type === 3 ? 2 : 4, base = t.count * size > 4 ? v.getUint32(t.pos, true) : t.pos; return size === 2 ? v.getUint16(base + i * 2, true) : v.getUint32(base + i * 4, true); };
  return { width: get(256)!, height: get(257)!, tile: get(322)!, compression: get(259)!, predictor: get(317) ?? 1, tileAt: (i: number) => ({ offset: get(324, i), length: get(325, i) }) };
}

/** The most common cover within about 50 m. */
export function commonest(tile: Uint8Array, size: number, x: number, y: number, r = 5): Surface | null {
  const n = new Map<number, number>();
  for (let j = Math.max(0, y - r); j <= Math.min(size - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(size - 1, x + r); i++) { const c = tile[j * size + i]; if (classes[c]) n.set(c, (n.get(c) ?? 0) + 1); }
  const best = [...n].sort((a, b) => b[1] - a[1])[0];
  return best ? classes[best[0]] : null;
}

export async function landCover(lat: number, lng: number): Promise<Surface | null> {
  if (lat < -60 || lat >= 84) return null;
  const { south, west, url } = landCoverFile(lat, lng), head = await getBytes(url, { ...o, range: [0, 65535], emptyOn: [403, 404] });
  if (!head.length) return null; // open sea has no file
  const t = readTiff(head), px = Math.min(t.width - 1, Math.floor((lng - west) / 3 * t.width)), py = Math.min(t.height - 1, Math.floor((south + 3 - lat) / 3 * t.height));
  const { offset, length } = t.tileAt(Math.floor(py / t.tile) * Math.ceil(t.width / t.tile) + Math.floor(px / t.tile));
  if (!offset || !length || length > 3e6 || t.compression !== 8 || t.predictor !== 1) return null;
  return commonest(unzlibSync(await getBytes(url, { ...o, range: [offset, offset + length - 1] })), t.tile, px % t.tile, py % t.tile);
}
