export type Confidence = 'measured' | 'mapped' | 'estimated' | 'illustrative';

export type Rock =
  | 'made-ground' | 'soil' | 'peat' | 'clay' | 'silt' | 'sand' | 'gravel' | 'till'
  | 'chalk' | 'limestone' | 'dolomite' | 'sandstone' | 'red-sandstone' | 'greensand'
  | 'mudstone' | 'shale' | 'siltstone' | 'conglomerate' | 'coal' | 'evaporite' | 'laterite'
  | 'basalt' | 'rhyolite' | 'tuff' | 'granite' | 'gabbro'
  | 'gneiss' | 'schist' | 'slate' | 'quartzite' | 'marble'
  | 'water' | 'crust' | 'ocean-crust' | 'upper-mantle' | 'transition-mantle' | 'lower-mantle'
  | 'outer-core' | 'inner-core' | 'sedimentary' | 'unknown';

/** What the place looked like while this layer was forming. */
export type Environment =
  | 'people' | 'chalk-sea' | 'warm-sea' | 'muddy-sea' | 'sandy-sea' | 'deep-sea' | 'coast'
  | 'braided-river' | 'floodplain' | 'lake' | 'swamp' | 'desert' | 'ice-sheet' | 'cold-steppe'
  | 'eruption' | 'evaporating-sea' | 'hot-soil' | 'never-surface' | 'unknown';

export interface Age { young: number; old: number; label: string }

/** What covers the ground today, seen from space. */
export type Surface = 'trees' | 'shrubs' | 'grass' | 'crops' | 'built' | 'bare' | 'snow' | 'water' | 'wetland' | 'mangroves' | 'moss';

export interface SourceRef { name: string; url: string; licence: string; note?: string }

export type LayerKind = 'superficial' | 'bedrock' | 'water' | 'unknown' | 'deep';

/** min/max are honest bounds; typ is only where the drawing puts the line. */
export interface Range { min: number; typ: number; max: number }

export interface Layer {
  id: string;
  name: string;
  rock: Rock;
  rockLabel: string;
  description?: string;
  age: Age | null;
  /** Metres below the surface. null means we do not know. */
  top: number | null;
  base: number | null;
  topRange: Range | null;
  baseRange: Range | null;
  uncertainty: string;
  /** How sure we are that this rock is here. */
  confidence: Confidence;
  /** How sure we are where it stops. */
  depthConfidence: Confidence | 'unknown';
  source: SourceRef;
  environment: Environment;
  kind: LayerKind;
}

export interface Gap { afterId: string; beforeId: string; fromMa: number; toMa: number; years: number; approximate: boolean }

export interface NearbyBorehole {
  name: string; reference: string; depth: number | null; distance: number; year: string | null;
  scanUrl: string | null; digital: boolean;
}

/** Something people put, or left, underground. */
export interface Human { kind: 'roman' | 'river' | 'tube'; title: string; text: string; depth: number | null; date: string; source: SourceRef; more: string }

export type Knowledge = 'good' | 'some' | 'little';

export interface Column {
  lat: number; lng: number;
  setting: 'land' | 'ocean';
  elevation: number | null;
  /** null when the satellite map has nothing to say. */
  surface: Surface | null;
  layers: Layer[];
  gaps: Gap[];
  human: Human[];
  boreholes: NearbyBorehole[];
  knowledge: { level: Knowledge; text: string };
  problems: string[];
}
