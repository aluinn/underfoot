import { roundCoord } from './engine/geo';
import type { Column } from './engine/types';

export interface Spot { lat: number; lng: number; name: string | null }

async function post<T>(path: string, data: unknown): Promise<T> {
  const r = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? 'That didn’t load.');
  return j as T;
}

/** Answers are kept only until this tab closes, so there is no lasting trail. */
async function kept<T>(path: string, data: object, good: (v: T) => boolean = () => true): Promise<T> {
  const key = `uf:${path}:${JSON.stringify(data)}`;
  try { const hit = sessionStorage.getItem(key); if (hit) return JSON.parse(hit); } catch { /* private mode */ }
  const v = await post<T>(path, data);
  if (good(v)) try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { try { sessionStorage.clear(); } catch { /* full or blocked */ } }
  return v;
}

const at = (s: { lat: number; lng: number }) => ({ lat: roundCoord(s.lat), lng: roundCoord(s.lng) });
export const fetchColumn = (s: { lat: number; lng: number }) => kept<Column>('column', at(s), c => !c.problems.length);
export const fetchArea = (s: { lat: number; lng: number }) => kept<{ name: string | null }>('area', at(s), a => !!a.name).then(a => a.name).catch(() => null);
export const fetchAncient = (s: { lat: number; lng: number }, ages: number[]) => kept<{ latitudes: Record<string, number | null> }>('ancient', { ...at(s), ages }, a => Object.values(a.latitudes).some(v => v !== null)).then(a => a.latitudes).catch(() => ({} as Record<string, number | null>));
export const searchPlaces = (q: string) => post<{ results: { name: string; detail: string; lat: number; lng: number }[] }>('search', { q }).then(r => r.results);
