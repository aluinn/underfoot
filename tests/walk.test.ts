import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildColumn } from '../src/lib/engine/build';
import { commonest, landCoverFile } from '../src/lib/server/landcover';
import { firstSentence, fossilItem, rankPast, yearOf, type WikiPage } from '../src/lib/server/past';
import { fromOrientation, heading } from '../src/look/tracking';
import { crossed, movedEnough } from '../src/walk/position';
import { testPlaces } from '../src/lib/places';
import { rawFor, read } from './fixtures';

const place = (id: string) => testPlaces.find(p => p.id === id)!;
const pages = (id: string): WikiPage[] => JSON.parse(read(`${id}/wikipedia.json`)).query?.pages ?? [];

describe('nearby history', () => {
  it('shows at most three items and never an office block', () => {
    const items = rankPast(pages('bank'), {}, place('bank'));
    expect(items).toHaveLength(3);
    expect(items.map(i => i.title).join()).not.toMatch(/Office|Z\/Yen|Club/);
  });
  it('is empty where nobody has written anything', () => { expect(rankPast(pages('sahara'), {}, place('sahara'))).toEqual([]); });
  it('names only real recorded fossils', () => {
    const records = JSON.parse(read('sonning/fossils.json')).records, f = fossilItem(records, place('sonning'))!;
    expect(records.some((r: { tna: string }) => f.title.startsWith(r.tna))).toBe(true);
    expect(fossilItem([], place('sahara'))).toBeNull();
  });
  it('keeps a vague date vague', () => {
    const at = (time: string, precision: number) => ({ P571: [{ mainsnak: { datavalue: { value: { time, precision } } } }] });
    expect(yearOf(at('+1694-07-27T00:00:00Z', 11))).toBe('1694');
    expect(yearOf(at('+1150-00-00T00:00:00Z', 7))).toBe('12th century');
    expect(yearOf(at('-0050-00-00T00:00:00Z', 9))).toBe('50 BC');
    expect(yearOf(undefined)).toBeNull();
  });
  it('does not end a sentence at "St."', () => { expect(firstSentence('St. Mary is a church. It is old.')).toBe('St. Mary is a church.'); });
});

describe('walking', () => {
  const col = (id: string) => buildColumn(rawFor(id));
  it('signals only when the ground changes', () => {
    expect(crossed(col('bank'), col('bank'))).toBeNull();
    expect(crossed(col('bank'), col('giants-causeway'))).toBeTruthy();
    expect(crossed(null, col('bank'))).toBeNull();
  });
  it('ignores small moves and shaky fixes', () => {
    const a = { lat: 51.5, lng: -0.1 };
    expect(movedEnough(null, { ...a, accuracy: 5 })).toBe(true);
    expect(movedEnough(a, { lat: 51.5003, lng: -0.1, accuracy: 5 })).toBe(false);
    expect(movedEnough(a, { lat: 51.5015, lng: -0.1, accuracy: 5 })).toBe(true);
    expect(movedEnough(a, { lat: 51.5015, lng: -0.1, accuracy: 250 })).toBe(false);
  });
});

describe('land cover', () => {
  it('asks for a 3-degree square, not a spot', () => {
    expect(landCoverFile(51.47, -0.9).url).toMatch(/_N51W003_Map\.tif$/);
    expect(landCoverFile(-33.9, 151.2).url).toMatch(/_S36E150_Map\.tif$/);
  });
  it('takes the commonest cover nearby', () => { const t = new Uint8Array(100).fill(30); t[55] = 50; expect(commonest(t, 10, 5, 5)).toBe('grass'); expect(commonest(new Uint8Array(100), 10, 5, 5)).toBeNull(); });
});

describe('phone tilt', () => {
  const looking = (b: number, a = 0, g = 0) => new THREE.Vector3(0, 0, -1).applyQuaternion(fromOrientation(a, b, g, 0));
  it('faces the floor when the phone lies flat, and ahead when upright', () => {
    expect(looking(0).y).toBeCloseTo(-1); expect(looking(90).y).toBeCloseTo(0); expect(looking(90).z).toBeCloseTo(-1); expect(looking(45).y).toBeCloseTo(-Math.SQRT1_2);
  });
  it('turns left as the compass angle grows', () => { expect(heading(fromOrientation(30, 60, 0, 0))).toBeCloseTo(Math.PI / 6); });
});
