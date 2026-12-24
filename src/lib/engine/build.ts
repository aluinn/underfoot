import { mergeIntervals, nearestLog, type BoreholeLog, type LogUnit } from './ags';
import type { BgsUnit } from './bgs50k';
import { publishedLogs, regionalColumns, type RegionalColumn } from './columns';
import { environmentFor, rockFromText, rockLabels } from './rocks';
import { ageFromNames, makeAge } from './time';
import { humanLondon } from './london';
import type { Age, Column, Confidence, Environment, Gap, Layer, LayerKind, NearbyBorehole, Range, Rock, SourceRef, Surface } from './types';

export interface MacroMapUnit { source_id: number; name: string; strat_name: string; lith: string; descrip: string; t_age: number; b_age: number; scale: string }
export interface MacroColumnUnit {
  unit_id: number; unit_name: string; Fm: string; Gp: string; t_age: number; b_age: number; min_thick: number; max_thick: number;
  lith: { name: string; type?: string; prop?: number; atts?: string[] }[]; environ: { name: string; type?: string; class?: string }[]; notes?: string;
}

/** Everything the services said. null means the service failed; empty means it had nothing. */
export interface RawData {
  lat: number; lng: number;
  logs: BoreholeLog[] | null;
  boreholeIndex: NearbyBorehole[] | null;
  bgs: BgsUnit[] | null;
  thickness: Record<string, Range | null>;
  macroMap: MacroMapUnit[] | null;
  macroColumn: MacroColumnUnit[] | null;
  elevation: number | null;
  /** Metres from surface to mantle, from the plate-model service. */
  crust: number | null;
  surface?: Surface | null;
}

/** A borehole further off than this describes somebody else's ground. */
export const VERY_CLOSE = 150;

interface Draft {
  name: string; rock: Rock; rockLabel?: string; description?: string; age: Age | null; thickness: Range | null;
  confidence: Confidence; depthConfidence: Confidence | 'unknown'; environment: Environment; kind: LayerKind;
  source: SourceRef; uncertainty: string; codes?: string; fixed?: { top: number; base: number };
}

const S = {
  bgsMap: { name: 'BGS Geology 50K map', url: 'https://www.bgs.ac.uk/technologies/web-map-services-wms/web-map-services-geology-50k/', licence: 'Contains British Geological Survey materials © UKRI 2026' },
  ags: { name: 'BGS digital borehole log', url: 'https://www.bgs.ac.uk/technologies/geotechnical-data-services/ags-download-service/', licence: 'Contains British Geological Survey materials © UKRI 2026' },
  macro: { name: 'Macrostrat', url: 'https://macrostrat.org', licence: 'CC BY 4.0' },
  gebco: { name: 'GEBCO 2020 sea-floor grid', url: 'https://www.gebco.net', licence: 'Public domain' },
  crust: { name: 'GPlates Web Service crust model', url: 'https://gwsdoc.gplates.org', licence: 'GPlates / EarthByte' },
  prem: { name: 'Standard Earth model (PREM, 1981)', url: 'https://doi.org/10.1016/0031-9201(81)90046-7', licence: 'Cited for facts' },
  none: { name: 'No source', url: '', licence: '' },
} satisfies Record<string, SourceRef>;

/** Engineers' codes that name a formation, from the logs' own abbreviation lists. */
const codeNames: Record<string, { name: string; age?: [number, number]; env?: Environment }> = {
  MG: { name: 'Made ground', env: 'people' }, TS: { name: 'Soil' }, ALV: { name: 'River mud', age: [0, 0.0117], env: 'floodplain' },
  RTD: { name: 'River terrace gravel', age: [0.0117, 0.478], env: 'braided-river' }, HD: { name: 'Head', age: [0.0117, 0.116], env: 'cold-steppe' },
  LC: { name: 'London Clay', age: [48.07, 56], env: 'muddy-sea' }, LCF: { name: 'London Clay', age: [48.07, 56], env: 'muddy-sea' },
  HWH: { name: 'Harwich Formation', age: [54, 56], env: 'sandy-sea' },
  ...Object.fromEntries(['LB', 'UMB', 'LMB', 'OM', 'SM', 'LSB', 'USB', 'UPR', 'LMBE'].map(c => [c, { name: 'Lambeth Group', age: [56, 59.24] as [number, number], env: 'floodplain' as const }])),
  TSF: { name: 'Thanet Sand', age: [56, 59.24], env: 'sandy-sea' }, TAB: { name: 'Thanet Sand', age: [56, 59.24], env: 'sandy-sea' }, BB: { name: 'Thanet Sand', age: [56, 59.24], env: 'sandy-sea' },
  CK: { name: 'The Chalk', age: [83.6, 100.5], env: 'chalk-sea' }, SCK: { name: 'The Chalk', age: [83.6, 100.5], env: 'chalk-sea' }, SNCK: { name: 'The Chalk', age: [83.6, 100.5], env: 'chalk-sea' },
  UGS: { name: 'Upper Greensand', age: [100.5, 113.2], env: 'sandy-sea' }, GLT: { name: 'Gault Clay', age: [100.5, 113.2], env: 'muddy-sea' }, LGS: { name: 'Lower Greensand', age: [113.2, 121.4], env: 'sandy-sea' },
};

const plus = (a: Range, b: Range): Range => ({ min: a.min + b.min, typ: a.typ + b.typ, max: a.max + b.max });
const m = (n: number) => (n < 10 ? String(Number(n.toFixed(1))) : Math.round(n).toLocaleString('en-GB'));
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const firstSentence = (s: string) => s.split(/(?<=\.)\s/)[0].trim();

export function buildColumn(raw: RawData): Column {
  const problems: string[] = [];
  if (raw.logs === null) problems.push('Borehole logs did not load.');
  if (raw.bgs === null) problems.push('The British geology map did not load.');
  if (raw.macroMap === null) problems.push('The world geology map did not load.');

  const failedMaps = raw.macroMap === null && (raw.bgs === null || !raw.bgs.length);
  const ocean = !failedMaps && !raw.bgs?.length && !raw.macroMap?.length && raw.elevation !== null && raw.elevation < -50;
  const drafts = ocean ? oceanDrafts(raw) : landDrafts(raw);
  const layers = stack(drafts, raw, ocean);
  return {
    lat: raw.lat, lng: raw.lng, setting: ocean ? 'ocean' : 'land', elevation: raw.elevation, surface: raw.surface ?? null, layers,
    gaps: findGaps(layers), human: ocean ? [] : humanLondon(raw.lat, raw.lng), boreholes: raw.boreholeIndex ?? [], knowledge: judge(layers, ocean, failedMaps, raw.boreholeIndex ?? []), problems,
  };
}

function landDrafts(raw: RawData): Draft[] {
  const at = { lat: raw.lat, lng: raw.lng };
  const bgs = raw.bgs ?? [];
  const column = regionalColumns.find(c => c.covers(raw.lat, raw.lng)) ?? null;
  const surface = bgs.length ? fromBgs(bgs, raw.thickness) : fromMacroMap(raw.macroMap ?? []);
  const beds = surface.filter(d => d.kind === 'bedrock');
  const cover = surface.filter(d => d.kind === 'superficial');
  const below = column ? regional(column, beds[0], raw) : macroColumn(raw, beds[0]);

  // The closest real log wins, but only as far down as the drill went.
  const near = nearestLog([...publishedLogs, ...(raw.logs ?? [])], at, VERY_CLOSE);
  if (!near) return [...cover, ...(below.length ? below : beds)];

  const source: SourceRef = { ...('source' in near.log ? (near.log as unknown as { source: SourceRef }).source : S.ags), note: `${near.log.name}, ${Math.round(near.distance)} m away` };
  const units = mergeIntervals(near.log.intervals);
  const loose = units.findLastIndex(u => ['gravel', 'peat', 'made-ground', 'soil', 'till'].includes(u.rock) && u.top < 30);
  // Clay lying on top of river gravel is not the bedrock clay, whatever the map says is below.
  const measured = units.map((u, i) => fromLog(u, source, i > loose ? [...below, ...beds] : [], cover));
  const deepest = measured.at(-1)!;
  const rest = below.length ? below : beds;
  const reached = near.log.reached ? rest.findIndex(d => d.name === near.log.reached) : -1;
  if (reached >= 0) return [...measured, ...rest.slice(reached)];
  let k = rest.findIndex(d => sameUnit(d, deepest));
  const matched = k >= 0;
  if (!matched) k = rest.findIndex(d => d.age && deepest.age && d.age.young >= deepest.age.young);
  if (deepest.kind === 'superficial' && !matched) k = 0;
  const under = k < 0 ? [] : rest.slice(k);
  if (matched) under[0] = continueBelow(under[0], measured.filter(d => sameUnit(d, deepest)));
  return [...measured, ...under];
}

const key = (s: string) => s.toLowerCase().replace(/\b(the|formation|group|member|subgroup|clay|sand|beds)\b/g, '').replace(/[^a-z]/g, '');
const sameUnit = (a: Draft, b: Draft) => key(a.name) === key(b.name) || (a.rock === 'chalk' && b.rock === 'chalk') || (!!a.codes && new RegExp(a.codes, 'i').test(b.name));

/** The part of a rock unit that carries on below the bottom of a borehole. */
function continueBelow(d: Draft, drilled: Draft[]): Draft {
  const done = drilled.reduce((s, x) => s + (x.fixed!.base - x.fixed!.top), 0);
  const t = d.thickness;
  const left = t && t.max > done ? { min: Math.max(0, t.min - done), typ: Math.max(0.5, t.typ - done), max: t.max - done } : null;
  return { ...d, name: d.name, thickness: left && left.typ <= left.max ? left : null, confidence: 'estimated', depthConfidence: left ? 'estimated' : 'unknown', uncertainty: left ? 'The drill stopped in this rock. The rest is a published estimate.' : 'The drill stopped in this rock. How much is left is not recorded.' };
}

function fromLog(u: LogUnit, source: SourceRef, known: Draft[], cover: Draft[]): Draft {
  const code = codeNames[u.code.toUpperCase()];
  const soilish = ['gravel', 'sand', 'silt', 'peat'].includes(u.rock);
  const match = code ? null : (soilish ? cover : known).find(d => d.rock === u.rock) ?? null;
  const age = code?.age ? makeAge(...code.age) : match?.age ?? null;
  const human = u.rock === 'made-ground' || u.rock === 'soil';
  return {
    name: code?.name ?? match?.name ?? rockLabels[u.rock], rock: u.rock, description: sentence(u.desc.replace(/\s+/g, ' ').slice(0, 220)),
    age: human ? null : age, thickness: { min: u.base - u.top, typ: u.base - u.top, max: u.base - u.top }, fixed: { top: u.top, base: u.base },
    confidence: 'measured', depthConfidence: 'measured',
    environment: code?.env ?? match?.environment ?? environmentFor({ rock: u.rock, text: '', young: age?.young ?? 0, old: age?.old ?? 0, region: 'britain' }),
    kind: human || (age && age.old < 2.6) || !age ? 'superficial' : 'bedrock', source,
    uncertainty: match ? `Drilled and logged. The name comes from the geology map.` : 'Drilled and logged.',
  };
}

function fromBgs(units: BgsUnit[], thickness: Record<string, Range | null>): Draft[] {
  const order = ['Artificial', 'Mass Movement', 'Superficial', 'Bedrock'];
  const rank = (u: BgsUnit) => { const i = order.findIndex(o => u.type.toLowerCase().startsWith(o.toLowerCase().split(' ')[0])); return i < 0 ? 1 : i; };
  return [...units].sort((a, b) => rank(a) - rank(b)).map(u => {
    const bed = rank(u) === 3;
    const age = ageFromNames(u.youngest, u.oldest);
    const rock = rank(u) === 0 ? 'made-ground' : !bed && /gravel/i.test(u.rockName) ? 'gravel' : rockFromText(`${u.rockName} ${u.category}`);
    // The short "setting" is specific. The long text lists every possibility, so it only fills in.
    const clues = { rock, young: age?.young ?? 0, old: age?.old ?? 0, region: 'britain' as const };
    const bySetting = environmentFor({ ...clues, text: u.setting });
    const t = thickness[u.code] ?? null;
    return {
      name: rank(u) === 0 ? 'Made ground' : u.name || u.rockName, rock, rockLabel: u.rockName ? sentence(u.rockName.toLowerCase()) : undefined,
      description: u.environment ? firstSentence(u.environment) : undefined, age,
      // A unit at the surface may have lost its top, so the published figure is a ceiling.
      thickness: t && (bed ? { min: 0, typ: t.max / 2, max: t.max } : t), confidence: 'mapped' as const, depthConfidence: t ? 'estimated' as const : 'unknown' as const,
      environment: bySetting !== 'unknown' ? bySetting : environmentFor({ ...clues, text: u.environment.replace(/\(if in a coastal setting\)|or estuary/g, '') }),
      kind: bed ? 'bedrock' as const : 'superficial' as const, source: { ...S.bgsMap, note: u.lexiconUrl || undefined }, codes: undefined,
      uncertainty: t ? `Mapped here. Published thickness ${m(t.min)} to ${m(t.max)} m${bed ? ', less whatever has worn away' : ''}.` : 'Mapped here. Thickness not recorded.',
    };
  });
}

const scaleRank = ['tiny', 'small', 'medium', 'large'];

function macroName(u: MacroMapUnit): string {
  const n = (u.name || u.strat_name || u.lith || 'Unnamed rock').replace(/^Igneous: extrusive;.*mafic$/i, 'Basalt').replace(/\bPalaeocene\b/, 'Paleocene');
  const short = n.replace(/\s*\(.*?\)\s*/g, ' ').split(/;|:/)[0].trim().replace(/^(\w+), (\w+)$/, (_, a, b) => `${b} ${a.toLowerCase()}`).replace(/sedimentary$/i, 'sedimentary rock');
  if (short.length <= 40) return sentence(short);
  const rock = rockFromText(u.lith);
  return rock === 'sedimentary' ? (u.b_age < 2.6 ? 'Loose sediment' : 'Sedimentary rock') : rockLabels[rock];
}

function fromMacroMap(units: MacroMapUnit[]): Draft[] {
  const list = [...units].filter(u => u.b_age > 0).sort((a, b) => scaleRank.indexOf(b.scale) - scaleRank.indexOf(a.scale));
  const top = list[0];
  if (!top) return [];
  const make = (u: MacroMapUnit, kind: LayerKind): Draft => {
    const text = `${u.lith} ${u.name} ${u.descrip}`, rock = rockFromText(u.lith) === 'unknown' ? rockFromText(text) : rockFromText(u.lith);
    const age = makeAge(u.t_age, u.b_age), coarse = u.scale === 'tiny' || u.scale === 'small';
    const red = rock === 'sandstone' && /\bred\b/i.test(u.descrip) ? 'red-sandstone' as const : rock;
    return {
      name: macroName(u), rock: red, age, description: u.descrip ? firstSentence(u.descrip).slice(0, 220) : undefined, thickness: null, confidence: 'mapped', depthConfidence: 'unknown', kind,
      environment: environmentFor({ rock: red, text, young: u.t_age, old: u.b_age }), source: { ...S.macro, note: `map source ${u.source_id}` },
      uncertainty: coarse ? 'From a very broad map, so it may be wrong for this exact spot. Thickness not recorded.' : 'Mapped here. Thickness not recorded.',
    };
  };
  const isCover = top.b_age <= 2.6 && !/basalt|volcan|lava/i.test(`${top.lith} ${top.name}`);
  if (!isCover) return [make(top, 'bedrock')];
  const bed = list.find(u => u.b_age > 2.6);
  return bed ? [make(top, 'superficial'), make(bed, 'bedrock')] : [make(top, 'superficial')];
}

function regional(col: RegionalColumn, bed: Draft | undefined, raw: RawData): Draft[] {
  const units = col.units.filter(u => !u.when || u.when(raw.lat, raw.lng));
  let start = bed ? units.findIndex(u => u.codes.test(bed.name)) : -1;
  if (bed && start < 0) start = units.findIndex(u => bed.age && u.old > bed.age.young);
  if (start < 0) return bed ? [bed] : [];
  return units.slice(start).map((u, i): Draft => {
    const t = u.thickness, atTop = i === 0 && !!bed;
    // Under a mapped surface some of the top unit has worn away: 0 to its published maximum.
    const thickness = t && atTop ? { min: 0, typ: t.max / 2, max: t.max } : t;
    return {
      name: u.name, rock: u.rock, description: u.description, age: atTop && bed.age ? makeAge(bed.age.young, Math.max(bed.age.old, u.old)) : makeAge(u.young, u.old), thickness,
      confidence: atTop ? 'mapped' : 'estimated', depthConfidence: thickness ? 'estimated' : 'unknown', environment: u.environment, kind: 'bedrock',
      source: atTop ? { ...bed.source, note: u.source.name } : u.source, codes: u.codes.source,
      uncertainty: [atTop ? 'Mapped here.' : `Typical for ${col.name}.`, u.note ?? (t ? `Published thickness ${m(t.min)} to ${m(t.max)} m${atTop ? ', less whatever has worn away' : ''}.` : 'Thickness not recorded.')].join(' '),
    };
  });
}

function macroColumn(raw: RawData, bed: Draft | undefined): Draft[] {
  const units = raw.macroColumn ?? [];
  if (!units.length) return [];
  const sorted = [...units].sort((a, b) => a.t_age - b.t_age);
  const named = bed ? sorted.findIndex(u => key(u.unit_name) && key(u.unit_name).slice(0, 6) === key(bed.name).slice(0, 6)) : -1;
  const list = named >= 0 ? sorted.slice(named) : sorted.filter(u => !bed?.age || u.t_age >= bed.age.old - 0.01);
  const out: Draft[] = named >= 0 || !bed ? [] : [bed];
  for (const [i, u] of list.entries()) {
    const liths = u.lith.map(l => [...(l.atts ?? []), l.name].join(' ')).join(', '), envs = u.environ.map(e => `${e.name} ${e.class ?? ''}`).join(', ');
    let rock = rockFromText([...u.lith].sort((a, b) => (b.prop ?? 0) - (a.prop ?? 0)).map(l => [...(l.atts ?? []), l.name].join(' ')).join(', '));
    if (rock === 'sandstone' && /\bred\b/i.test(`${liths} ${u.notes ?? ''}`)) rock = 'red-sandstone';
    const mapped = i === 0 && named >= 0 && !!bed, has = u.max_thick > 0;
    const t: Range | null = !has ? null : mapped ? { min: 0, typ: u.max_thick / 2, max: u.max_thick } : { min: u.min_thick, typ: (u.min_thick + u.max_thick) / 2, max: u.max_thick };
    const d: Draft = {
      name: (u.unit_name || u.Fm || 'Unnamed unit').replace(/\bFm\b/, 'Formation').replace(/\bGp\b/, 'Group'), rock, age: makeAge(u.t_age, u.b_age), thickness: t,
      confidence: mapped ? 'mapped' : 'estimated', depthConfidence: has ? 'estimated' : 'unknown', kind: u.b_age < 2.6 ? 'superficial' : 'bedrock',
      environment: environmentFor({ rock, text: `${envs} ${liths}`, young: u.t_age, old: u.b_age }), source: S.macro,
      uncertainty: `${mapped ? 'Mapped here.' : 'From a regional column, so it may be missing at this exact spot.'} ${has ? `Published thickness ${m(u.min_thick)} to ${m(u.max_thick)} m.` : 'Thickness not recorded.'}`,
    };
    const last = out.at(-1), parent = u.Fm || u.Gp;
    // Members of one formation, stacked with no break, read as one layer.
    if (last && parent && last.codes === parent && last.thickness && t && last.age && Math.abs(last.age.old - u.t_age) < 1) {
      last.name = parent.includes('Fm') || /formation|group/i.test(parent) ? parent.replace(/\bFm\b/, 'Formation') : `${parent} Formation`;
      last.thickness = plus(last.thickness, t); last.age = makeAge(last.age.young, u.b_age);
    } else out.push({ ...d, codes: parent && /member/i.test(u.unit_name) ? parent : undefined });
  }
  return out.map(d => ({ ...d, codes: undefined }));
}

function oceanDrafts(raw: RawData): Draft[] {
  const depth = -raw.elevation!;
  const exact = { min: depth, typ: depth, max: depth };
  return [
    { name: 'The ocean', rock: 'water', age: null, thickness: exact, confidence: 'mapped', depthConfidence: 'mapped', environment: 'unknown', kind: 'water', source: S.gebco, uncertainty: 'Depth from a worldwide grid with points roughly 450 m apart.' },
    { name: 'Sea-floor mud', rock: 'clay', age: null, thickness: null, confidence: 'illustrative', depthConfidence: 'unknown', environment: 'deep-sea', kind: 'bedrock', source: S.none, description: 'Dust and plankton shells, settling slowly.', uncertainty: 'Most sea floor has some. How much is here is not in our sources.' },
  ];
}

function stack(drafts: Draft[], raw: RawData, ocean: boolean): Layer[] {
  let top: Range | null = { min: 0, typ: 0, max: 0 };
  const layers: Layer[] = [];
  const push = (d: Draft, base: Range | null) => {
    layers.push({
      id: `${layers.length}-${key(d.name) || d.rock}`, name: d.name, rock: d.rock, rockLabel: d.rockLabel ?? rockLabels[d.rock], description: d.description, age: d.age,
      top: top?.typ ?? null, base: base?.typ ?? null, topRange: top, baseRange: base, uncertainty: d.uncertainty, confidence: d.confidence,
      depthConfidence: base ? d.depthConfidence : 'unknown', source: d.source, environment: d.environment, kind: d.kind,
    });
    top = base;
  };
  for (const d of drafts) {
    if (d.fixed) push(d, { min: d.fixed.base, typ: d.fixed.base, max: d.fixed.base });
    else push(d, top && d.thickness ? plus(top, d.thickness) : null);
  }

  const seaDepth = ocean ? -raw.elevation! : 0;
  // The model's figure is only used where it is plausible for the setting.
  const moho = raw.crust && raw.crust > seaDepth + 3000 ? raw.crust : null;
  const last = layers.at(-1);
  if (!last || last.base !== null || last.kind !== 'bedrock' || !last.age) {
    if (!ocean && last?.base !== undefined) push(blank(last ? 'Not known' : 'We don’t know much here', last ? 'Nobody we can cite has recorded what comes next.' : 'No open geology map we use covers this spot.'), null);
  }
  const deep = (name: string, rock: Rock, base: number, description: string, source: SourceRef, spread: number, confidence: Confidence = 'illustrative', note = 'General structure of the Earth, not measured here.') =>
    push({ name, rock, description, age: null, thickness: null, confidence, depthConfidence: confidence, environment: 'never-surface', kind: 'deep', source, uncertainty: note }, { min: base - spread, typ: base, max: base + spread });

  if (moho) deep(ocean ? 'Ocean crust' : 'Deep crust', ocean ? 'ocean-crust' : 'crust', moho, ocean ? 'Lava, frozen where two plates pulled apart.' : 'The hard shell the continents are made of.', S.crust, moho * 0.15, 'estimated', 'From a worldwide model of crust thickness. Treat it as rough.');
  else push({ name: ocean ? 'Ocean crust' : 'Deep crust', rock: ocean ? 'ocean-crust' : 'crust', description: 'Its thickness here did not load.', age: null, thickness: null, confidence: 'illustrative', depthConfidence: 'unknown', environment: 'never-surface', kind: 'deep', source: S.prem, uncertainty: 'Thickness here is not known.' }, null);
  deep('Upper mantle', 'upper-mantle', 410e3, 'Solid rock, hot enough to creep.', S.prem, 10e3);
  deep('Transition zone', 'transition-mantle', 660e3, 'Pressure packs the same rock into tighter crystals.', S.prem, 20e3);
  deep('Lower mantle', 'lower-mantle', 2891e3, 'More than half of the whole planet.', S.prem, 10e3);
  deep('Outer core', 'outer-core', 5150e3, 'Liquid iron. Its churning makes the magnetic field.', S.prem, 10e3);
  deep('Inner core', 'inner-core', 6371e3, 'Solid iron, crushed too tightly to melt.', S.prem, 0);
  return layers;
}

const blank = (name: string, description: string): Draft => ({
  name, rock: 'unknown', description, age: null, thickness: null, confidence: 'illustrative', depthConfidence: 'unknown', environment: 'unknown', kind: 'unknown', source: S.none, uncertainty: 'Unknown.',
});

/** Time with no rock to show for it. Always the smallest gap the ages allow. */
export function findGaps(layers: Layer[]): Gap[] {
  const dated = layers.filter(l => l.kind === 'bedrock' || l.kind === 'superficial').filter(l => l.age);
  const gaps: Gap[] = [];
  for (let i = 1; i < dated.length; i++) {
    const a = dated[i - 1], b = dated[i], missing = b.age!.young - a.age!.old;
    if (missing >= Math.max(2, b.age!.young * 0.02)) gaps.push({ afterId: a.id, beforeId: b.id, fromMa: a.age!.old, toMa: b.age!.young, years: missing * 1e6, approximate: a.confidence !== 'measured' || b.confidence !== 'measured' });
  }
  return gaps;
}

function judge(layers: Layer[], ocean: boolean, failed: boolean, holes: NearbyBorehole[]): Column['knowledge'] {
  if (failed) return { level: 'little', text: 'The geology maps did not load, so this is only the general structure of the Earth.' };
  if (ocean) return { level: 'little', text: 'We know how deep the water is. Almost nothing below it has been recorded here.' };
  const known = layers.filter(l => l.kind === 'bedrock' || l.kind === 'superficial');
  if (!known.length) return { level: 'little', text: 'We don’t know much here. No open geology map we use covers this spot.' };
  if (known.some(l => l.confidence === 'measured')) return { level: 'good', text: 'Someone has drilled right by here.' };
  const close = holes.filter(h => h.distance <= VERY_CLOSE).length;
  const drilled = close ? `${close === 1 ? 'A borehole was' : `${close}${holes.length >= 60 ? ' or more' : ''} boreholes were`} drilled close by, but the records are scans we can’t read.` : '';
  if (known.length >= 3) return { level: 'some', text: `${drilled || 'We found no borehole here.'} This is the usual stack for the area.` };
  return { level: 'little', text: `We don’t know much here. A map names the rock at the surface, and little else.${drilled ? ` ${drilled}` : ''}` };
}
