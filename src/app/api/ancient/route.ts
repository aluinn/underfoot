import { bad, body, ok, readPoint, tooMany } from '@/lib/server/guard';
import { getJson } from '@/lib/server/http';
import { urls } from '@/lib/server/urls';

/** Where this spot sat on the globe at each age. null where the model has no answer. */
export async function POST(req: Request) {
  const limited = tooMany(req); if (limited) return limited;
  const b = await body(req), at = readPoint(b);
  const ages = Array.isArray(b?.ages) ? [...new Set(b.ages.filter((a): a is number => typeof a === 'number' && a >= 0 && a <= 1000).map(a => Math.round(a)))].slice(0, 16) : null;
  if (!at || !ages) return bad('Send a location and a list of ages.');
  const rows = await Promise.all(ages.map(async a => {
    if (a < 1) return [a, at.lat] as const;
    try {
      const j = await getJson<{ coordinates: [number, number][] }>(urls.ancient(at.lat, at.lng, a), { service: 'GPlates', timeout: 9000, ttl: 30 * 864e5 });
      const lat = j.coordinates?.[0]?.[1];
      return [a, typeof lat === 'number' && Math.abs(lat) <= 90 ? lat : null] as const;
    } catch { return [a, null] as const; }
  }));
  return ok({ latitudes: Object.fromEntries(rows) });
}
