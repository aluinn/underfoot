import { bad, body, ok, readPoint, tooMany } from '@/lib/server/guard';
import { getJson } from '@/lib/server/http';
import { urls } from '@/lib/server/urls';

interface Reverse { name?: string; address?: Record<string, string>; error?: string }

export async function POST(req: Request) {
  const limited = tooMany(req); if (limited) return limited;
  const at = readPoint(await body(req)); if (!at) return bad('Send a location.');
  try {
    const j = await getJson<Reverse>(urls.areaName(at.lat, at.lng), { service: 'Nominatim', timeout: 6000, ttl: 7 * 864e5 }), a = j.address ?? {};
    return ok({ name: a.suburb ?? a.village ?? a.town ?? a.neighbourhood ?? a.city_district ?? a.city ?? a.county ?? a.state ?? j.name ?? null });
  } catch { return ok({ name: null }); }
}
