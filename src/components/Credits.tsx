'use client';
import { Sheet } from './Sheet';

const by: [string, string, string, string][] = [
  ['British geology and boreholes', 'British Geological Survey', 'https://www.bgs.ac.uk', 'Contains British Geological Survey materials © UKRI 2026. Open Government Licence v3.0.'],
  ['World geology and rock columns', 'Macrostrat', 'https://macrostrat.org', 'CC BY 4.0. Built from many published maps; each layer links to its record.'],
  ['Where land sat long ago', 'GPlates Web Service', 'https://gws.gplates.org', 'Merdith and others (2021) plate model. CC BY 4.0. Crust thickness from the same service.'],
  ['Ground cover today', 'ESA WorldCover 2021', 'https://esa-worldcover.org', '© ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0.'],
  ['Tube depths', 'Transport for London, FOI-0493-2223', 'https://tfl.gov.uk/corporate/transparency/freedom-of-information/foi-request-detail?referenceId=FOI-0493-2223', 'Platform depths are worked out from its ground and rail levels.'],
  ['Tube routes and buried rivers', 'OpenStreetMap', 'https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors. Open Database Licence.'],
  ['Roman street level', 'Bank of England Museum', 'https://www.bankofengland.co.uk/museum/online-collections/blog/archaeology-at-the-bank-of-england', 'Fact cited.'],
  ['Sea depth', 'GEBCO 2020, through Open Topo Data', 'https://www.gebco.net', 'GEBCO Compilation Group (2020). Public domain.'],
  ['Nearby history', 'Wikipedia', 'https://en.wikipedia.org', 'Text by Wikipedia’s authors, shortened. CC BY-SA 4.0. Each item links to its article.'],
  ['Dates for ranking', 'Wikidata', 'https://www.wikidata.org', 'CC0.'],
  ['Fossils', 'Paleobiology Database', 'https://paleobiodb.org', 'CC BY 4.0.'],
  ['Place search and names', 'OpenStreetMap, through Nominatim', 'https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors. Open Database Licence.'],
  ['Map', 'OpenFreeMap', 'https://openfreemap.org', 'OpenFreeMap © OpenMapTiles. Data from OpenStreetMap.'],
  ['Old maps', 'National Library of Scotland', 'https://maps.nls.uk', 'We link to their viewer. No maps are copied here.'],
  ['Lettering', 'Archivo by Omnibus-Type', 'https://fonts.google.com/specimen/Archivo', 'SIL Open Font Licence 1.1.'],
];

export function Credits({ onClose }: { onClose: () => void }) {
  return <Sheet title="Sources and privacy" onClose={onClose}>
    <p><strong>Your location.</strong> We round it to about 100 metres, then send it to the services below so they can answer. The map comes straight from OpenFreeMap, which can see roughly which area you’re viewing.</p>
    <p><strong>What we keep.</strong> Nothing about where you’ve been. Places you save stay on this device until you remove them.</p>
    <p><strong>The pictures.</strong> Rock faces, scenes and animals are drawn by this app. They show the kind of thing the evidence points to, not what was found at your spot.</p>
    <dl className="facts">{by.map(([what, who, url, terms]) => <div key={what}><dt>{what}</dt><dd><a href={url} target="_blank" rel="noreferrer">{who}</a>. {terms}</dd></div>)}</dl>
    <p>Not for engineering, building or safety decisions.</p>
  </Sheet>;
}
