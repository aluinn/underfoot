import { describe, expect, it } from 'vitest';
import { parseAgs } from '../src/lib/engine/ags';
import { parseFeatureInfo } from '../src/lib/engine/bgs50k';
import { buildColumn, VERY_CLOSE } from '../src/lib/engine/build';
import { publishedLogs } from '../src/lib/engine/columns';
import { distance, gridToLatLng } from '../src/lib/engine/geo';
import { environmentFor, rockFromLog, rockFromText } from '../src/lib/engine/rocks';
import { thicknessRange } from '../src/lib/engine/lexicon';
import { span, when } from '../src/lib/engine/time';
import { testPlaces } from '../src/lib/places';
import { rawFor, read } from './fixtures';

const at = (id: string, ref: string) => buildColumn({ ...rawFor(id), ...gridToLatLng(ref) });
const thick = (l: { top: number | null; base: number | null }) => Number((l.base! - l.top!).toFixed(1));

describe('grid references', () => {
  it('puts SU 767 759 where the brief says it is', () => {
    const p = gridToLatLng('SU 767 759');
    expect(p.lat).toBeCloseTo(51.4769, 3);
    expect(p.lng).toBeCloseTo(-0.897, 3);
  });
  it('agrees with the BGS index about Long Ait', () => {
    const f = JSON.parse(read('sonning/borehole-index.json')).features;
    expect(f.length).toBeGreaterThan(0);
    const p = f[0].properties, g = f[0].geometry.coordinates;
    expect(distance(gridToLatLng(p.grid_ref), { lng: g[0], lat: g[1] })).toBeLessThan(12);
  });
});

describe('Sonning check data', () => {
  it('Sonning Eye: chalk 165.6, Upper Greensand 48, Gault 102, Lower Greensand 6, then Devonian', () => {
    const c = at('sonning', 'SU 7420 7580');
    const measured = c.layers.filter(l => l.confidence === 'measured');
    expect(measured.map(l => [l.name, thick(l)])).toEqual([['The Chalk', 165.6], ['Upper Greensand', 48], ['Gault Clay', 102], ['Lower Greensand', 6]]);
    expect(c.layers[4].name).toMatch(/Devonian/);
    expect(c.layers[4].base).toBeNull();
  });
  it('Long Ait: clay to 3.1, gravel to 7.2, then chalk', () => {
    const l = at('sonning', 'SU 7609 7672').layers;
    expect(l.slice(0, 3).map(x => [x.rock, x.top])).toEqual([['clay', 0], ['gravel', 3.1], ['chalk', 7.2]]);
  });
  it('Model Farm: soil to 0.4, gravel to 4.7, then Reading Beds', () => {
    const l = at('sonning', 'SU 7678 7521').layers;
    expect(l.slice(0, 3).map(x => [x.rock, x.top])).toEqual([['soil', 0], ['gravel', 0.4], ['clay', 4.7]]);
  });
  it('is not measured further than a borehole reaches', () => {
    const c = at('sonning', 'SU 7609 7672');
    const deepest = Math.max(...c.layers.filter(l => l.confidence === 'measured').map(l => l.base!));
    expect(deepest).toBe(publishedLogs.find(l => l.id === 'long-ait')!.depth);
  });
  it('is not measured from a borehole across the river', () => {
    const p = gridToLatLng('SU 7609 7672');
    const c = buildColumn({ ...rawFor('sonning'), lat: p.lat + (VERY_CLOSE + 60) / 111320, lng: p.lng });
    expect(c.layers.some(l => l.confidence === 'measured')).toBe(false);
  });
});

describe('every test place', () => {
  for (const p of testPlaces) {
    it(`${p.name} gives an honest, ordered column`, () => {
      const c = buildColumn(rawFor(p.id));
      expect(c.layers.length).toBeGreaterThan(5);
      expect(c.layers.at(-1)!.base).toBe(6371e3);
      let deepest = 0;
      for (const l of c.layers) {
        expect(l.name).toBeTruthy();
        expect(l.uncertainty).toBeTruthy();
        expect(['measured', 'mapped', 'estimated', 'illustrative']).toContain(l.confidence);
        if (l.top !== null) { expect(l.top).toBeGreaterThanOrEqual(deepest); deepest = l.top; }
        if (l.base !== null && l.top !== null) expect(l.base).toBeGreaterThan(l.top);
        if (l.base === null) expect(l.depthConfidence).toBe('unknown');
        if (l.baseRange) { expect(l.baseRange.min).toBeLessThanOrEqual(l.baseRange.typ); expect(l.baseRange.typ).toBeLessThanOrEqual(l.baseRange.max); }
        if (l.confidence !== 'illustrative') expect(l.source.url).toMatch(/^https/);
      }
      for (const g of c.gaps) expect(g.toMa).toBeGreaterThan(g.fromMa);
    });
  }
  it('says so where little is known', () => {
    for (const id of ['tokyo', 'reykjavik', 'sahara', 'mid-atlantic', 'edinburgh']) expect(buildColumn(rawFor(id)).knowledge.level, id).toBe('little');
  });
  it('reads real drilled layers at South Kensington', () => {
    const c = buildColumn(rawFor('south-kensington'));
    expect(c.knowledge.level).toBe('good');
    expect(c.layers.find(l => l.name === 'London Clay')).toMatchObject({ confidence: 'measured', base: 30 });
  });
  it('knows the canyon from the sea', () => {
    expect(buildColumn(rawFor('grand-canyon')).layers.slice(0, 3).map(l => l.name)).toEqual(['Kaibab Limestone', 'Toroweap Formation', 'Coconino Sandstone']);
    expect(buildColumn(rawFor('mid-atlantic')).layers[0]).toMatchObject({ rock: 'water', base: 3385 });
  });
  it('finds the 24 million years missing under London', () => {
    const c = buildColumn(rawFor('bank')), chalk = c.layers.find(l => l.rock === 'chalk')!;
    expect(c.gaps.find(g => g.beforeId === chalk.id)!.years / 1e6).toBeCloseTo(24.4, 1);
  });
});

describe('when services fail', () => {
  const dead = { ...rawFor('bank'), logs: null, bgs: null, macroMap: null, macroColumn: null, boreholeIndex: null };
  it('says so rather than inventing layers', () => {
    const c = buildColumn({ ...dead, lat: 48.85, lng: 2.35 });
    expect(c.problems.length).toBe(3);
    expect(c.knowledge.text).toMatch(/did not load/);
    expect(c.layers.every(l => l.kind === 'deep' || l.kind === 'unknown')).toBe(true);
  });
  it('does not mistake a failed map for the sea', () => {
    expect(buildColumn({ ...dead, elevation: -3000 }).setting).toBe('land');
  });
});

describe('parsers', () => {
  it('reads thickness only from wording it understands', () => {
    expect(thicknessRange('Average 5m, locally to 9m')).toEqual({ min: 0, typ: 5, max: 9 });
    expect(thicknessRange('1-5m, average 3m.')).toEqual({ min: 1, typ: 3, max: 5 });
    expect(thicknessRange('Up to 39 m in the west of the London Basin.')).toEqual({ min: 0, typ: 19.5, max: 39 });
    expect(thicknessRange('About 2m in north Norfolk, thickening southwards to 20m in Cambridgeshire, 60m in Bedfordshire, and 90 to 110m in the Weald')).toBeNull();
    expect(thicknessRange('The thickness is variable depending on the degree of erosion')).toBeNull();
    expect(thicknessRange(null)).toBeNull();
  });
  it('reads the main soil from an engineer’s log', () => {
    expect(rockFromLog('Dense grey sandy GRAVEL with occasional cobbles.')).toBe('gravel');
    expect(rockFromLog('Stiff brown silty CLAY with rare lenses of light brown silty sand.')).toBe('clay');
    expect(rockFromLog('MADE GROUND. Dark brown gravelly sand with brick.')).toBe('made-ground');
    expect(rockFromLog('CHALK. Recovered as gravel in chalk matrix.')).toBe('chalk');
  });
  it('reads AGS and BGS map files', () => {
    const logs = parseAgs(read('south-kensington/logs.ags'));
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].intervals[0].top).toBe(0);
    expect(parseFeatureInfo(read('bank/bgs-map.xml')).map(u => u.name)).toContain('Taplow Gravel');
    expect(() => parseFeatureInfo('<ServiceExceptionReport/>')).toThrow();
  });
  it('only commits to a scene when the evidence does', () => {
    expect(rockFromText('sandstone, siltstone and mudstone')).toBe('sandstone');
    expect(environmentFor({ rock: 'sandstone', text: '', young: 300, old: 320 })).toBe('unknown');
    expect(environmentFor({ rock: 'sandstone', text: 'eolian indet.', young: 276, old: 280 })).toBe('desert');
    expect(environmentFor({ rock: 'granite', text: '', young: 300, old: 320 })).toBe('never-surface');
  });
  it('puts time into words', () => {
    expect(when(84.2)).toBe('84 million years ago');
    expect(when(0.13)).toBe('130,000 years ago');
    expect(span(1240)).toBe('1.24 billion years');
  });
});

describe('life through time', async () => {
  const { livingIn } = await import('../src/lib/life');
  const ids = (...a: Parameters<typeof livingIn>) => livingIn(...a).map(l => l.id);
  it('puts the right things in the chalk sea', () => {
    expect(ids('chalk-sea', 72, 100.5, 43)).toEqual(expect.arrayContaining(['ammonite', 'mosasaur']));
    expect(ids('chalk-sea', 72, 100.5, 43)).not.toContain('trilobite');
  });
  it('never mixes eras', () => {
    expect(ids('muddy-sea', 48, 56, 45)).not.toContain('ammonite');
    expect(ids('muddy-sea', 499, 506, 5)).toEqual(['trilobite']);
    expect(ids('desert', 276, 280, 5)).toEqual([]);
    expect(ids('braided-river', 0.13, 0.374, 51)).toContain('mammoth');
    expect(ids('braided-river', 5, 8, 51)).not.toContain('mammoth');
    expect(ids('swamp', 307, 315, 2)).toEqual(expect.arrayContaining(['scale-tree', 'griffinfly']));
  });
  it('stays quiet when the date is vague', () => expect(ids('floodplain', 66, 359, 10)).toEqual([]));
});

describe('the descent', async () => {
  const { makeTimeline, positionAt } = await import('../src/dig/timeline');
  for (const p of testPlaces) it(`${p.name}: goes down, never back up`, () => {
    const c = buildColumn(rawFor(p.id)), tl = makeTimeline(c);
    let y = -1, depth = 0;
    for (let s = 0; s <= tl.scroll; s += 0.05) {
      const at = positionAt(tl, s);
      expect(at.y).toBeGreaterThanOrEqual(y); y = at.y;
      if (at.depth !== null) { expect(at.depth).toBeGreaterThanOrEqual(depth - 1e-6); depth = at.depth; }
    }
    expect(tl.beats.filter(b => b.kind === 'gap').length).toBe(c.gaps.length);
    expect(positionAt(tl, tl.scroll).depth).toBe(6371e3);
  });
});
