import { describe, expect, it } from 'vitest';
import data from '../src/data/london.json';
import { humanLondon, insideWall, toPath } from '../src/lib/engine/london';
import { testPlaces } from '../src/lib/places';
const at = (id: string) => { const p = testPlaces.find(p => p.id === id)!; return humanLondon(p.lat, p.lng); };

describe('human underground', () => {
  it('finds all three at Bank', () => { expect(at('bank').map(h => h.kind)).toEqual(['roman', 'river', 'tube']); });
  it('gives a depth only where TfL published one', () => {
    for (const p of testPlaces) for (const h of at(p.id)) if (h.depth !== null) { expect(h.kind).toBe('tube'); expect(h.source.name).toContain('FOI-0493-2223'); }
    expect(at('bank').find(h => h.kind === 'river')!.depth).toBeNull(); expect(at('bank').find(h => h.kind === 'roman')!.depth).toBeNull();
  });
  it('matches the published Hampstead levels: ground 108 m, rails 149.1 and 149.9 less 100', () => { expect(at('hampstead')[0].depth).toBe(Math.round(108 + 100 - 149.5)); });
  it('says nothing outside London', () => { for (const id of ['sonning', 'edinburgh', 'tokyo', 'mid-atlantic', 'grand-canyon']) expect(at(id)).toEqual([]); });
  it('knows which side of the wall it is on', () => { expect(insideWall(51.5134, -0.0890)).toBe(true); expect(insideWall(51.5308, -0.1238)).toBe(false); });
  it('measures to a line, not just its corners', () => { expect(toPath(51.501, -0.1, [[51.5, -0.11], [51.5, -0.09]])).toBeCloseTo(111, 0); });
  it('keeps only passenger lines and the three rivers', () => { expect(Object.keys(data.rivers).sort()).toEqual(['Fleet', 'Tyburn', 'Walbrook']); expect(Object.keys(data.tube)).toHaveLength(11); expect(JSON.stringify(data)).not.toMatch(/siding|depot|sewer|cable|mail/i); });
});
