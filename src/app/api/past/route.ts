import { bad, body, ok, readPoint, tooMany } from '@/lib/server/guard';
import { past } from '@/lib/server/past';

export const maxDuration = 20;

export async function POST(req: Request) {
  const limited = tooMany(req); if (limited) return limited;
  const at = readPoint(await body(req)); if (!at) return bad('Send a location.');
  return ok(await past(at.lat, at.lng));
}
