import { roundCoord } from '../engine/geo';

const seen = new Map<string, { n: number; reset: number }>();
const PER_MINUTE = 60;

/** Counts requests per visitor for one minute, in memory only. Nothing is written down. */
export function tooMany(req: Request): Response | null {
  const who = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local', now = Date.now();
  const e = seen.get(who);
  if (!e || e.reset < now) {
    if (seen.size > 5000) for (const [k, v] of seen) if (v.reset < now) seen.delete(k);
    seen.set(who, { n: 1, reset: now + 60_000 });
    return null;
  }
  return ++e.n > PER_MINUTE ? Response.json({ error: 'Too many requests. Wait a minute.' }, { status: 429 }) : null;
}

export const bad = (error: string) => Response.json({ error }, { status: 400 });
export const ok = (body: unknown) => Response.json(body, { headers: { 'Cache-Control': 'private, no-store' } });

/** Locations arrive in the body, never the address, and are rounded again here. */
export function readPoint(b: unknown): { lat: number; lng: number } | null {
  const { lat, lng } = (b ?? {}) as { lat?: unknown; lng?: unknown };
  if (typeof lat !== 'number' || typeof lng !== 'number' || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: roundCoord(lat), lng: roundCoord(lng) };
}
export const body = async (req: Request): Promise<Record<string, unknown> | null> => { try { const b = await req.json(); return b && typeof b === 'object' ? b : null; } catch { return null; } };
