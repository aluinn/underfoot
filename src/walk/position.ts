import { distance } from '../lib/engine/geo';
import type { Column } from '../lib/engine/types';

/** Above this many metres, GPS can't say which rock you are on. */
export const POOR = 60;
const STEP = 80;

export interface Fix { lat: number; lng: number; accuracy: number }

/** Is this fix far enough from the last lookup to be worth asking again? */
export function movedEnough(last: { lat: number; lng: number } | null, now: Fix): boolean {
  return !last || distance(last, now) > Math.max(STEP, Math.min(300, now.accuracy));
}

/** The first real layer: the ground you stand on. */
export const ground = (c: Column) => c.layers.find(l => l.kind === 'superficial' || l.kind === 'bedrock' || l.kind === 'water') ?? null;

/** The new rock's name when you cross onto different ground, else null. */
export function crossed(before: Column | null, after: Column): string | null {
  const a = before && ground(before), b = ground(after);
  return a && b && a.name !== b.name ? b.name : null;
}
