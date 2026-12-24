import type { Environment, Rock } from './types';

const rules: [RegExp, Rock][] = [
  [/made ground|artificial|concrete|tarmac|brick|landfill|fill\b/, 'made-ground'],
  [/top ?soil|subsoil|\bsoil\b/, 'soil'],
  [/\bpeat\b/, 'peat'],
  [/diamicton|\btill\b|boulder clay/, 'till'],
  [/\bchalk\b/, 'chalk'],
  [/laterite|bauxite/, 'laterite'],
  [/glauconit.*sand|greensand/, 'greensand'],
  [/\bcoal\b|lignite/, 'coal'],
  [/gypsum|anhydrite|halite|evaporite|\bsalt\b/, 'evaporite'],
  [/gabbro|dolerite|diabase|peridotite|ultramafic/, 'gabbro'],
  [/granit|granodiorite|diorite|tonalite|syenite|plutonic|intrusive/, 'granite'],
  [/basalt|mafic|lava|tholeiit|andesite|hawaiite|mugearite/, 'basalt'],
  [/tuff|volcaniclastic|ash|agglomerate|pyroclastic/, 'tuff'],
  [/rhyolit|dacit|felsic|trachyt|ignimbrit/, 'rhyolite'],
  [/volcanic/, 'basalt'],
  [/gneiss|migmatite|metamorphic|crystalline/, 'gneiss'],
  [/schist|phyllite|psammite|pelite/, 'schist'],
  [/\bslate\b/, 'slate'],
  [/quartzite/, 'quartzite'],
  [/marble/, 'marble'],
  [/dolomite|dolostone/, 'dolomite'],
  [/limestone|carbonate|calcareous mud|oolite/, 'limestone'],
  [/conglomerate|breccia/, 'conglomerate'],
  [/sandstone|quartz arenite|arkose/, 'sandstone'],
  [/siltstone/, 'siltstone'],
  [/\bshale\b/, 'shale'],
  [/mudstone|claystone|\bmarl/, 'mudstone'],
  [/gravel|cobbles/, 'gravel'],
  [/\bsand\b/, 'sand'],
  [/\bclay\b|\bmud\b/, 'clay'],
  [/\bsilt\b|alluvi/, 'silt'],
  [/siliciclastic|sediment|deposit/, 'sedimentary'],
];

/** Pick the rock that comes first in the text: map legends put the main one first. */
export function rockFromText(text: string): Rock {
  const t = text.toLowerCase();
  let best: Rock = 'unknown', at = Infinity;
  for (const [re, rock] of rules) {
    const i = t.search(re);
    if (i >= 0 && i < at) { best = rock; at = i; }
  }
  if (best === 'sandstone' && /\bred\b|red-brown|orange/.test(t)) return 'red-sandstone';
  return best;
}

/**
 * Engineers' logs capitalise the main soil: "Dense brown sandy GRAVEL".
 * Read only that word, so "sandy" is not mistaken for sand.
 */
export function rockFromLog(desc: string): Rock {
  if (/made ground/i.test(desc)) return 'made-ground';
  const caps = desc.match(/\b[A-Z]{4,}\b/g);
  if (caps) {
    if (caps.includes('GRAVEL')) return 'gravel';
    if (caps.includes('TOPSOIL')) return 'soil';
    const r = rockFromText(caps.join(' '));
    if (r !== 'unknown') return r;
  }
  return rockFromText(desc);
}

export const rockLabels: Record<Rock, string> = {
  'made-ground': 'Rubble and fill left by people', soil: 'Soil', peat: 'Peat', clay: 'Clay', silt: 'Silt and mud',
  sand: 'Sand', gravel: 'Gravel', till: 'Clay and boulders dumped by ice', chalk: 'Chalk', limestone: 'Limestone',
  dolomite: 'Dolomite', sandstone: 'Sandstone', 'red-sandstone': 'Red sandstone', greensand: 'Green sandstone',
  mudstone: 'Mudstone', shale: 'Shale', siltstone: 'Siltstone', conglomerate: 'Conglomerate', coal: 'Coal',
  evaporite: 'Salt and gypsum', laterite: 'Red tropical soil, turned to rock', basalt: 'Basalt lava', rhyolite: 'Pale lava',
  tuff: 'Volcanic ash', granite: 'Granite', gabbro: 'Gabbro', gneiss: 'Gneiss', schist: 'Schist', slate: 'Slate',
  quartzite: 'Quartzite', marble: 'Marble', water: 'Sea water', crust: 'Hard, hot, ancient rock',
  'ocean-crust': 'Basalt and gabbro', 'upper-mantle': 'Peridotite', 'transition-mantle': 'Squeezed peridotite',
  'lower-mantle': 'Bridgmanite', 'outer-core': 'Liquid iron', 'inner-core': 'Solid iron',
  sedimentary: 'Sedimentary rock', unknown: 'Unknown',
};

export interface EnvClues { rock: Rock; text: string; young: number; old: number; region?: 'britain' }

const softLand = new Set<Rock>(['gravel', 'sand', 'silt', 'clay', 'sedimentary']);

/** Only commit to a scene when the evidence names one; otherwise stay simple. */
export function environmentFor({ rock, text, old, region }: EnvClues): Environment {
  const t = text.toLowerCase();
  const has = (re: RegExp) => re.test(t);
  if (rock === 'made-ground') return 'people';
  if (rock === 'chalk') return 'chalk-sea';
  if (['granite', 'gabbro', 'gneiss', 'schist', 'slate', 'quartzite', 'marble'].includes(rock) && !has(/marine|tidal|shoreline/)) return 'never-surface';
  if (rock === 'laterite') return 'hot-soil';
  if (rock === 'basalt' || rock === 'tuff' || rock === 'rhyolite') return 'eruption';
  if (rock === 'till' || has(/glacial|ice.?sheet|glacier/)) return has(/fluvio|glaciofluvial|outwash/) ? 'braided-river' : 'ice-sheet';
  if (rock === 'peat' || rock === 'coal' || has(/swamp|coal measures|mire/)) return 'swamp';
  if (has(/\beolian|aeolian|\bdune|desert/)) return 'desert';
  if (rock === 'evaporite') return 'evaporating-sea';
  if (has(/lacustrine|\blake/) && !has(/fluvial|marine/)) return 'lake';
  if (has(/braided/) || (rock === 'gravel' && old < 2.6)) return 'braided-river';
  if (has(/deep.?marine|turbidit|pelagic|abyssal/)) return 'deep-sea';
  if (has(/\breef|coral|warm shallow|carbonate sea|tropical sea/)) return 'warm-sea';
  if (rock === 'limestone' || rock === 'dolomite') return has(/non-marine|lacustrine/) ? 'lake' : 'warm-sea';
  if (has(/delta|estuar|coastal(?!\s+plain)|lagoon|tidal|foreshore|shoreline|beach/)) return 'coast';
  if (has(/marine|\bsea\b|seas\b|offshore|shelf/) && !has(/non-marine/)) {
    return ['clay', 'mudstone', 'shale', 'silt', 'siltstone'].includes(rock) ? 'muddy-sea' : 'sandy-sea';
  }
  if (has(/fluvial|river|floodplain|alluvi|valley|coastal plain|\bfan\b/)) return 'floodplain';
  if (has(/head|periglacial|solifluction|brickearth|loess/) && old < 2.6) return 'cold-steppe';
  if (region === 'britain' && old < 0.012 && softLand.has(rock)) return 'floodplain';
  return 'unknown';
}
