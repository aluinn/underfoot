import type { Column, Gap, Layer, Surface } from '@/lib/engine/types';

/** One stretch of the descent. World units run downwards; scroll is in screen heights. */
export type Beat = {
  kind: 'today' | 'skin' | 'scene' | 'rock' | 'gap' | 'water' | 'end';
  layer: Layer | null; gap: Gap | null;
  y0: number; y1: number; s0: number; s1: number;
};

export interface Timeline { beats: Beat[]; height: number; scroll: number; layers: Layer[]; surface: Surface | null; latitude: number }

/** The camera sees this many world units from top to bottom. */
export const VIEW = 10;

const metres = (l: Layer) => (l.base !== null && l.top !== null ? l.base - l.top : null);

/** Very thin beds join their neighbour's stretch so nothing flashes past. */
const rockHeight = (l: Layer) => {
  const t = metres(l);
  return t === null ? 12 : Math.min(17, Math.max(5, 7 + Math.log10(t + 0.3) * 3.4));
};

const deepSize: Partial<Record<Layer['rock'], [height: number, scroll: number]>> = {
  crust: [30, 1.7], 'ocean-crust': [30, 1.7], 'upper-mantle': [48, 1.5], 'transition-mantle': [48, 1.2],
  'lower-mantle': [110, 1.6], 'outer-core': [110, 1.5], 'inner-core': [40, 1.2],
};

export function makeTimeline(column: Column): Timeline {
  const beats: Beat[] = [];
  let y = 0, s = 0;
  const add = (kind: Beat['kind'], h: number, scroll: number, layer: Layer | null = null, gap: Gap | null = null) => {
    beats.push({ kind, layer, gap, y0: y, y1: y + h, s0: s, s1: s + scroll });
    y += h; s += scroll;
  };
  add('today', VIEW * 0.5, 0.7);
  // A thin skin of today's ground, so the first lost world is under something.
  if (column.setting === 'land' && !['people', 'unknown', 'never-surface'].includes(column.layers[0]?.environment)) add('skin', 3.4, 0.45);
  let lastScene = '', sceneAge = 0;
  for (const l of column.layers) {
    const gap = column.gaps.find(g => g.beforeId === l.id);
    // Time stops here: a long scroll for a short distance.
    if (gap) add('gap', 13, 2.6, null, gap);
    if (l.kind === 'water') { add('water', 60, 3.2, l); continue; }
    const stages = !['unknown', 'never-surface', 'people'].includes(l.environment) && l.kind !== 'deep';
    const old = l.age?.young ?? 0;
    // Show a world once; show it again only after a break or a long time.
    if (stages && (l.environment !== lastScene || gap || old > sceneAge * 1.25 + 20)) {
      add('scene', 11.5, 1.5, l);
      lastScene = l.environment; sceneAge = old;
    }
    const deep = deepSize[l.rock];
    if (deep) add('rock', deep[0], deep[1], l);
    else { const h = rockHeight(l); add('rock', h, Math.max(0.7, h / VIEW * 1.05), l); }
  }
  add('end', VIEW * 0.5, 0.6);
  return { beats, height: y, scroll: s, layers: column.layers, surface: column.surface, latitude: column.lat };
}

export interface Position {
  index: number; beat: Beat; /** 0–1 through this beat */ t: number;
  /** World position of the camera, downwards. */ y: number;
  depth: number | null; approx: boolean; ma: number | null;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function positionAt(tl: Timeline, scroll: number): Position {
  const s = Math.max(0, Math.min(tl.scroll, scroll));
  let i = tl.beats.findIndex(b => s < b.s1);
  if (i < 0) i = tl.beats.length - 1;
  const beat = tl.beats[i], t = Math.min(1, (s - beat.s0) / (beat.s1 - beat.s0));
  const y = lerp(beat.y0, beat.y1, t), l = beat.layer;
  let depth: number | null = 0, approx = false, ma: number | null = 0;
  if (beat.kind === 'rock' || beat.kind === 'water') {
    depth = l!.top === null ? null : l!.base === null ? (t < 0.02 ? l!.top : null) : lerp(l!.top, l!.base, t);
    approx = l!.depthConfidence !== 'measured';
    ma = l!.age ? lerp(l!.age.young, l!.age.old, t) : null;
  } else if (beat.kind === 'scene') {
    depth = l!.top; approx = l!.confidence !== 'measured'; ma = l!.age?.young ?? null;
  } else if (beat.kind === 'gap') {
    const next = tl.layers.find(x => x.id === beat.gap!.beforeId)!;
    depth = next.top; approx = next.confidence !== 'measured'; ma = lerp(beat.gap!.fromMa, beat.gap!.toMa, t);
  } else if (beat.kind === 'end') { depth = 6371e3; approx = false; ma = null; }
  return { index: i, beat, t, y, depth, approx, ma };
}

export function depthText(metres: number | null): { value: string; unit: string } {
  if (metres === null) return { value: '?', unit: 'depth not known' };
  if (metres < 10) return { value: metres.toFixed(1), unit: 'm' };
  if (metres < 10000) return { value: Math.round(metres).toLocaleString('en-GB'), unit: 'm' };
  return { value: Math.round(metres / 1000).toLocaleString('en-GB'), unit: 'km' };
}
