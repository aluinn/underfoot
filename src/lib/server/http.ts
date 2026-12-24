/**
 * Every outside call goes through here: one timeout, one cache, one queue per host.
 * Errors name the service only. A URL holds a location, so it is never logged.
 */
const UA = 'Underfoot/0.1 (geology web app)';
const cache = new Map<string, { at: number; ttl: number; body: Uint8Array }>();
const MAX = 400;
const flying = new Map<string, Promise<Uint8Array>>();
const queues = new Map<string, { active: number; last: number; wait: (() => void)[] }>();

/** Polite limits: how many at once, and the smallest gap between calls (ms). */
const limits: Record<string, { parallel: number; gap: number }> = {
  'nominatim.openstreetmap.org': { parallel: 1, gap: 1100 },
  'en.wikipedia.org': { parallel: 2, gap: 120 },
  'api.opentopodata.org': { parallel: 1, gap: 1050 },
};
const standard = { parallel: 6, gap: 0 };

async function slot(host: string): Promise<() => void> {
  const lim = limits[host] ?? standard;
  const q = queues.get(host) ?? { active: 0, last: 0, wait: [] };
  queues.set(host, q);
  if (q.active >= lim.parallel) await new Promise<void>(r => q.wait.push(r));
  q.active++;
  const pause = q.last + lim.gap - Date.now();
  if (pause > 0) await new Promise(r => setTimeout(r, pause));
  q.last = Date.now();
  return () => { q.active--; q.wait.shift()?.(); };
}

export class ServiceError extends Error {
  constructor(public service: string, public status: number | 'timeout' | 'network') { super(`${service}: ${status}`); }
}

export interface Options { service: string; timeout?: number; ttl?: number; emptyOn?: number[]; range?: [number, number] }

export async function getBytes(address: string, { service, timeout = 8000, ttl = 864e5, emptyOn = [], range }: Options): Promise<Uint8Array> {
  const url = range ? `${address}#${range.join('-')}` : address, hit = cache.get(url);
  if (hit && Date.now() - hit.at < hit.ttl) { cache.delete(url); cache.set(url, hit); return hit.body; }
  const same = flying.get(url);
  if (same) return same;
  const job = (async () => {
    const release = await slot(new URL(url).host);
    try {
      const res = await fetch(address, { signal: AbortSignal.timeout(timeout), headers: { 'User-Agent': UA, Accept: '*/*', ...(range ? { Range: `bytes=${range.join('-')}` } : {}) }, cache: 'no-store' });
      if (range && res.status === 200) throw new ServiceError(service, 200); // would be the whole file
      if (!res.ok && !emptyOn.includes(res.status)) throw new ServiceError(service, res.status);
      const body = res.ok ? new Uint8Array(await res.arrayBuffer()) : new Uint8Array();
      cache.set(url, { at: Date.now(), ttl, body });
      if (cache.size > MAX) cache.delete(cache.keys().next().value!);
      return body;
    } catch (e) {
      if (e instanceof ServiceError) throw e;
      throw new ServiceError(service, (e as Error).name === 'TimeoutError' ? 'timeout' : 'network');
    } finally { release(); flying.delete(url); }
  })();
  flying.set(url, job);
  return job;
}

const text = new TextDecoder();
export const getText = async (url: string, o: Options) => text.decode(await getBytes(url, o));
export const getJson = async <T>(url: string, o: Options): Promise<T> => {
  try { return JSON.parse(await getText(url, o)) as T; }
  catch (e) { throw e instanceof ServiceError ? e : new ServiceError(o.service, 'network'); }
};
