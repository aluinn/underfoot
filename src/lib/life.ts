import type { Environment } from './engine/types';

/**
 * Living things we can draw, and when they lived (millions of years ago).
 * Ranges sit inside the Paleobiology Database's first and last appearances
 * (checked 24 December 2026) and are kept narrower, because the database's
 * extremes include a few misidentified fossils.
 */
export interface Life { id: string; name: string; from: number; to: number; where: Environment[]; maxLatitude?: number; minLatitude?: number; taxon: string }

const seas: Environment[] = ['chalk-sea', 'warm-sea', 'muddy-sea', 'sandy-sea'];
const wetLand: Environment[] = ['floodplain', 'lake', 'coast'];

export const life: Life[] = [
  { id: 'ammonite', name: 'ammonites', from: 200, to: 66.1, where: seas, taxon: 'Ammonitida' },
  { id: 'belemnite', name: 'belemnites', from: 200, to: 66.1, where: seas, taxon: 'Belemnitida' },
  { id: 'mosasaur', name: 'a mosasaur', from: 93, to: 66.1, where: ['chalk-sea', 'sandy-sea', 'muddy-sea'], taxon: 'Mosasauridae' },
  { id: 'plesiosaur', name: 'a plesiosaur', from: 200, to: 66.1, where: ['chalk-sea', 'muddy-sea', 'sandy-sea'], taxon: 'Plesiosauria' },
  { id: 'fish', name: 'fish', from: 200, to: 0, where: [...seas, 'lake'], taxon: 'Teleostei' },
  { id: 'urchin', name: 'sea urchins', from: 100, to: 66.1, where: ['chalk-sea'], taxon: 'Micraster' },
  { id: 'nautiloid', name: 'straight-shelled nautiloids', from: 480, to: 252, where: seas, taxon: 'Orthocerida' },
  { id: 'trilobite', name: 'trilobites', from: 520, to: 253, where: seas, taxon: 'Trilobita' },
  { id: 'crinoid', name: 'sea lilies', from: 480, to: 201, where: ['warm-sea', 'sandy-sea'], taxon: 'Crinoidea' },
  { id: 'horn-coral', name: 'horn corals', from: 460, to: 253, where: ['warm-sea'], taxon: 'Rugosa' },
  { id: 'coral', name: 'corals', from: 230, to: 0, where: ['warm-sea'], maxLatitude: 35, taxon: 'Scleractinia' },
  { id: 'scale-tree', name: 'scale trees', from: 358, to: 299, where: ['swamp'], maxLatitude: 35, taxon: 'Lepidodendrales' },
  { id: 'giant-horsetail', name: 'giant horsetails', from: 350, to: 290, where: ['swamp'], taxon: 'Calamitaceae' },
  { id: 'fern', name: 'ferns', from: 350, to: 0, where: ['swamp', 'floodplain'], minLatitude: 0, maxLatitude: 65, taxon: 'Polypodiopsida' },
  { id: 'griffinfly', name: 'griffinflies', from: 318, to: 270, where: ['swamp'], taxon: 'Meganisoptera' },
  { id: 'conifer', name: 'conifers', from: 300, to: 0, where: [...wetLand, 'eruption', 'hot-soil'], taxon: 'Pinopsida' },
  { id: 'palm', name: 'mangrove palms', from: 66, to: 34, where: ['coast', 'floodplain'], maxLatitude: 55, taxon: 'Nypa' },
  { id: 'broadleaf', name: 'broadleaf trees', from: 90, to: 0, where: [...wetLand, 'hot-soil', 'swamp'], maxLatitude: 65, taxon: 'Magnoliopsida' },
  { id: 'sauropod', name: 'long-necked dinosaurs', from: 200, to: 66.1, where: ['floodplain'], taxon: 'Sauropoda' },
  { id: 'grass', name: 'grass', from: 20, to: 0, where: ['floodplain', 'cold-steppe', 'braided-river'], taxon: 'Poaceae' },
  { id: 'mammoth', name: 'woolly mammoths', from: 0.4, to: 0.0117, where: ['braided-river', 'cold-steppe'], minLatitude: 40, taxon: 'Mammuthus' },
];

/** Only things alive for the whole of the layer's time window, in the right kind of place. */
export function livingIn(env: Environment, young: number, old: number, latitude: number | null): Life[] {
  // A loosely dated layer can't promise any particular animal.
  if (old - young > 60 && old > 1) return [];
  const mid = (young + old) / 2, lat = latitude === null ? null : Math.abs(latitude);
  return life.filter(l => l.where.includes(env) && mid <= l.from && mid >= l.to && old <= l.from * 1.15 && young >= l.to * 0.85
    && (lat === null ? !l.maxLatitude || l.maxLatitude >= 60 : lat <= (l.maxLatitude ?? 90) && lat >= (l.minLatitude ?? 0)));
}

/** A few words for the scene. */
export const sceneTitle: Record<Environment, string> = {
  'chalk-sea': 'A warm, clear sea', 'warm-sea': 'A shallow, sunlit sea', 'muddy-sea': 'A deep, muddy sea', 'sandy-sea': 'A shallow, sandy sea',
  'deep-sea': 'The deep sea floor', coast: 'A tidal shore', 'braided-river': 'A cold, wild river', floodplain: 'A river plain', lake: 'A quiet lake',
  swamp: 'A steaming swamp', desert: 'A sea of sand', 'ice-sheet': 'Under the ice sheet’s edge', 'cold-steppe': 'Frozen ground', eruption: 'Lava country',
  'evaporating-sea': 'A sea drying up', 'hot-soil': 'Red earth, hot rain', people: 'People', 'never-surface': 'Never the surface', unknown: 'We can’t say what this looked like',
};
