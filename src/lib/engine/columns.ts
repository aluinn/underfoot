import { distance, gridToLatLng } from './geo';
import type { Environment, Range, Rock, SourceRef } from './types';
import type { BoreholeLog } from './ags';

const ogl = 'BGS © UKRI';
export const src = {
  readingMemoir: { name: 'BGS memoir, Reading district (sheet 268)', url: 'https://webapps.bgs.ac.uk/memoirs/docs/B06128.html', licence: ogl },
  sandGravel: { name: 'Sand and gravel resources, Sonning and Henley (1973 survey)', url: 'https://nora.nerc.ac.uk/534831/1/B02560_32_Sonning.pdf', licence: ogl },
  londonMemoir: { name: 'BGS memoir, Geology of London', url: 'https://webapps.bgs.ac.uk/memoirs/docs/B06069.html', licence: ogl },
  causeway: { name: 'GSA Today: Giant’s Causeway', url: 'https://www.geosociety.org/gsa-today/july-2026/giants-causeway-northern-ireland', licence: 'Cited for facts' },
  ulsterChalk: { name: 'BGS Lexicon: Ulster White Limestone', url: 'https://webapps.bgs.ac.uk/lexicon/lexicon.cfm?pub=UWLF', licence: ogl },
} satisfies Record<string, SourceRef>;

/** Three holes near Sonning, transcribed from published reports. */
const hole = (id: string, name: string, ref: string, year: string, rows: [number, number, Rock, string, string][]): BoreholeLog & { source: SourceRef } => ({
  id, name, ...gridToLatLng(ref), year, depth: rows.at(-1)![1],
  intervals: rows.map(([top, base, rock, code, desc]) => ({ top, base, rock, code, desc })),
  source: id === 'sonning-eye' ? src.readingMemoir : src.sandGravel,
});

export const publishedLogs = [
  // The memoir gives thicknesses; depths here are those added up from the surface.
  { ...hole('sonning-eye', 'Sonning Eye borehole', 'SU 7420 7580', '', [
    [0, 165.6, 'chalk', 'CK', 'Chalk'],
    [165.6, 213.6, 'greensand', 'UGS', 'Calcareous siltstones, silty clays and glauconitic, silty sandstones'],
    [213.6, 315.6, 'clay', 'GLT', 'Blue-grey to pale grey shale over dark grey to black silty shale'],
    [315.6, 321.6, 'greensand', 'LGS', 'Greenish grey, glauconitic, muddy sandstones and silts'],
  ]), reached: 'Devonian rocks' },
  hole('long-ait', 'Long Ait, Sonning', 'SU 7609 7672', '1973', [
    [0, 3.1, 'clay', 'ALV', 'Soil and clay'], [3.1, 7.2, 'gravel', 'RTD', 'Flint gravel'], [7.2, 7.7, 'chalk', 'CK', 'Chalk'],
  ]),
  hole('model-farm', 'Model Farm, Sonning', 'SU 7678 7521', '1973', [
    [0, 0.4, 'soil', 'TS', 'Soil and clay'], [0.4, 4.7, 'gravel', 'RTD', 'Gravel'], [4.7, 5.2, 'clay', 'LMBE', 'Reading Beds'],
  ]),
];

export interface ColumnUnit {
  name: string; codes: RegExp; rock: Rock; thickness: Range | null; young: number; old: number;
  environment: Environment; description?: string; source: SourceRef; note?: string; when?: (lat: number, lng: number) => boolean;
}
export interface RegionalColumn { id: string; name: string; covers: (lat: number, lng: number) => boolean; units: ColumnUnit[]; end: string }

const R = (min: number, max: number, typ = (min + max) / 2): Range => ({ min, typ, max });

/** Names used in the units' ages follow the BGS Lexicon stage, dated with the international timescale. */
const chalk = { name: 'The Chalk', codes: /chalk/i, rock: 'chalk' as const, environment: 'chalk-sea' as const, description: 'Soft white limestone made of plankton skeletons, with bands of flint.' };

export const regionalColumns: RegionalColumn[] = [
  {
    id: 'sonning', name: 'Reading and Sonning', covers: (lat, lng) => distance({ lat, lng }, gridToLatLng('SU 7420 7580')) < 9000,
    units: [
      { name: 'London Clay', codes: /london clay|thames group/i, rock: 'clay', thickness: null, young: 48.07, old: 56, environment: 'muddy-sea', source: src.readingMemoir },
      { name: 'Reading Beds', codes: /lambeth|reading|woolwich|upnor/i, rock: 'clay', thickness: null, young: 56, old: 59.2, environment: 'floodplain', description: 'Mottled clay and sand from rivers and marshes.', source: src.readingMemoir },
      { ...chalk, thickness: R(165.6, 190, 178), young: 83.6, old: 100.5, source: src.readingMemoir, note: 'The Sonning Eye borehole went through 165.6 m; the memoir puts the local total at about 190 m.' },
      { name: 'Upper Greensand', codes: /upper greensand/i, rock: 'greensand', thickness: R(22, 48, 48), young: 100.5, old: 113.2, environment: 'sandy-sea', source: src.readingMemoir, note: '48 m at Sonning Eye; 22 to 43 m elsewhere in the district.' },
      { name: 'Gault Clay', codes: /gault/i, rock: 'clay', thickness: R(53, 102, 102), young: 100.5, old: 113.2, environment: 'muddy-sea', source: src.readingMemoir, note: '102 m at Sonning Eye; 53 to 77 m elsewhere in the district.' },
      { name: 'Lower Greensand', codes: /lower greensand/i, rock: 'greensand', thickness: R(0, 12, 6), young: 113.2, old: 121.4, environment: 'sandy-sea', source: src.readingMemoir, note: '6 m at Sonning Eye; missing in places.' },
      { name: 'Devonian rocks', codes: /devonian/i, rock: 'red-sandstone', thickness: null, young: 359.3, old: 419.62, environment: 'floodplain', description: 'Reached at the bottom of the Sonning Eye borehole.', source: src.readingMemoir, note: 'Thickness here is not recorded.' },
    ],
    end: 'No borehole in this district has gone deeper than the Devonian.',
  },
  {
    id: 'london', name: 'London', covers: (lat, lng) => lat > 51.28 && lat < 51.72 && lng > -0.52 && lng < 0.38,
    units: [
      { name: 'Bagshot Sand', codes: /bagshot/i, rock: 'sand', thickness: R(10, 25), young: 48.07, old: 56, environment: 'coast', source: src.londonMemoir },
      { name: 'London Clay', codes: /london clay|claygate|thames group/i, rock: 'clay', thickness: R(90, 130), young: 48.07, old: 56, environment: 'muddy-sea', description: 'Stiff blue-grey clay. Most Tube tunnels are dug through it.', source: src.londonMemoir },
      { name: 'Harwich Formation', codes: /harwich/i, rock: 'sand', thickness: R(0, 10, 3), young: 54, old: 56, environment: 'sandy-sea', source: src.londonMemoir, note: 'Usually less than 4 m.' },
      { name: 'Lambeth Group', codes: /lambeth|reading|woolwich|upnor/i, rock: 'clay', thickness: R(10, 20), young: 56, old: 59.24, environment: 'floodplain', description: 'Mottled clay, sand and shell beds from rivers, marshes and lagoons.', source: src.londonMemoir },
      { name: 'Thanet Sand', codes: /thanet/i, rock: 'sand', thickness: R(0, 30, 12), young: 56, old: 59.24, environment: 'sandy-sea', source: src.londonMemoir },
      { ...chalk, thickness: R(175, 200), young: 83.6, old: 100.5, source: src.londonMemoir },
      { name: 'Upper Greensand', codes: /upper greensand/i, rock: 'greensand', thickness: R(0, 17), young: 100.5, old: 113.2, environment: 'sandy-sea', source: src.londonMemoir },
      { name: 'Gault Clay', codes: /gault/i, rock: 'clay', thickness: R(50, 70), young: 100.5, old: 113.2, environment: 'muddy-sea', source: src.londonMemoir },
      { name: 'Lower Greensand', codes: /lower greensand/i, rock: 'greensand', thickness: R(0, 94, 12), young: 113.2, old: 121.4, environment: 'sandy-sea', source: src.londonMemoir, when: lat => lat < 51.42 },
      { name: 'Devonian and Silurian rocks', codes: /devonian|silurian/i, rock: 'sandstone', thickness: null, young: 359.3, old: 443.1, environment: 'floodplain', description: 'Hard, tilted sandstone and siltstone, hundreds of millions of years older than anything above.', source: src.londonMemoir, note: 'At least 509 m was drilled at Willesden. Nobody has recorded the full thickness.' },
    ],
    end: 'Below this, London has not been drilled.',
  },
  {
    id: 'causeway', name: 'The Causeway Coast', covers: (lat, lng) => distance({ lat, lng }, { lat: 55.2408, lng: -6.5116 }) < 12000,
    units: [
      { name: 'Causeway basalt', codes: /palaeocene|paleocene|basalt|causeway/i, rock: 'basalt', thickness: null, young: 56, old: 66, environment: 'eruption', description: 'Lava that pooled in a valley and cooled slowly into columns.', source: src.causeway, note: 'Nine flows, each up to 30 m thick. The total here is not recorded.' },
      { name: 'Red laterite', codes: /laterite|interbasaltic/i, rock: 'laterite', thickness: R(0, 30), young: 56, old: 66, environment: 'hot-soil', description: 'Older lava that rotted into red soil under a hot, wet sky.', source: src.causeway },
      { name: 'Lower Basalt', codes: /lower basalt/i, rock: 'basalt', thickness: R(0, 531), young: 56, old: 66, environment: 'eruption', source: src.causeway, note: 'Up to 531 m in Antrim; the figure here is not recorded.' },
      { ...chalk, name: 'Ulster White Limestone', thickness: R(0, 120), young: 66, old: 85.7, source: src.ulsterChalk, description: 'Chalk, baked hard by the lava above it.' },
    ],
    end: 'What lies under the chalk here is not in our sources.',
  },
];
