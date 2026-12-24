import { bad, body, tooMany, ok } from '@/lib/server/guard';
import { getJson } from '@/lib/server/http';
import { urls } from '@/lib/server/urls';

export async function POST(req: Request) {
  const limited = tooMany(req); if (limited) return limited;
  const b = await body(req), q = typeof b?.q === 'string' ? b.q.trim().slice(0, 100) : '';
  if (q.length < 2) return bad('Type a place name.');
  try {
    const list = await getJson<{ name: string; display_name: string; lat: string; lon: string }[]>(urls.search(q), { service: 'Nominatim', timeout: 7000 });
    return ok({ results: list.map(r => ({ name: r.name || r.display_name.split(',')[0], detail: r.display_name.split(',').slice(1, 4).join(',').trim(), lat: +r.lat, lng: +r.lon })) });
  } catch { return Response.json({ error: 'Search isn’t answering. Try again, or move the pin.' }, { status: 502 }); }
}
