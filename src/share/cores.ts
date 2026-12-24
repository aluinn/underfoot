import type { Column } from '@/lib/engine/types';

/** Places the user chose to keep. They live in this browser only. */
export interface Core { id: string; name: string; saved: string; column: Column }
const KEY = 'underfoot.cores', MOST = 30;

export function loadCores(): Core[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter(c => c?.id && c?.column?.layers) : []; } catch { return []; }
}
function store(cores: Core[]): boolean { try { localStorage.setItem(KEY, JSON.stringify(cores)); return true; } catch { return false; } }

/** Saving the same spot again replaces it. Returns null if the browser won't store anything. */
export function saveCore(name: string | null, column: Column): Core | null {
  const core: Core = { id: `${column.lat},${column.lng}`, name: name ?? 'Unnamed place', saved: new Date().toISOString().slice(0, 10), column: { ...column, boreholes: column.boreholes.slice(0, 5) } };
  return store([core, ...loadCores().filter(c => c.id !== core.id)].slice(0, MOST)) ? core : null;
}
export function removeCore(id: string): Core[] { const left = loadCores().filter(c => c.id !== id); store(left); return left; }
