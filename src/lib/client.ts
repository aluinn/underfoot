import { roundCoord } from './engine/geo';
import type { Column } from './engine/types';
import type { Past } from './server/past';

export interface Spot { lat: number; lng: number; name: string | null }

async function post<T>(path: string, data: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(35000) }); }
  catch { throw new Error('No signal, or it’s very weak.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? 'That didn’t load.');
  return j as T;
}

/** Answers stay in this page's memory, for weak signal. Closing or reloading the page forgets them. */
const memory = new Map<string, unknown>();
async function kept<T>(path: string, data: object, good: (v: T) => boolean = () => true): Promise<T> {
  const key = path + JSON.stringify(data);
  if (memory.has(key)) return memory.get(key) as T;
  const v = await post<T>(path, data);
  if (good(v)) { memory.set(key, v); if (memory.size > 80) memory.delete(memory.keys().next().value!); }
  return v;
}

const at = (s: { lat: number; lng: number }) => ({ lat: roundCoord(s.lat), lng: roundCoord(s.lng) });
export const fetchColumn = (s: { lat: number; lng: number }) => kept<Column>('column', at(s), c => !c.problems.length);
export const fetchArea = (s: { lat: number; lng: number }) => kept<{ name: string | null }>('area', at(s), a => !!a.name).then(a => a.name).catch(() => null);
export const fetchAncient = (s: { lat: number; lng: number }, ages: number[]) => kept<{ latitudes: Record<string, number | null> }>('ancient', { ...at(s), ages }, a => Object.values(a.latitudes).some(v => v !== null)).then(a => a.latitudes).catch(() => ({} as Record<string, number | null>));
export const searchPlaces = (q: string) => post<{ results: { name: string; detail: string; lat: number; lng: number }[] }>('search', { q }).then(r => r.results);
export const fetchPast = (s: { lat: number; lng: number }) => kept<Past>('past', at(s), p => !p.problem);
