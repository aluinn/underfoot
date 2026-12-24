import { buildColumn } from '@/lib/engine/build';
import { bad, body, ok, readPoint, tooMany } from '@/lib/server/guard';
import { gather } from '@/lib/server/sources';

export const maxDuration = 30;

export async function POST(req: Request) {
  const limited = tooMany(req); if (limited) return limited;
  const at = readPoint(await body(req)); if (!at) return bad('Send a latitude and longitude.');
  return ok(buildColumn(await gather(at.lat, at.lng)));
}
