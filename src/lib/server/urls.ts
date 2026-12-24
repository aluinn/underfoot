const q = (o: Record<string, string | number>) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();
const f = (n: number) => n.toFixed(5);

/** Half-width of a box in degrees, for a distance in metres. */
export const box = (lat: number, lng: number, metres: number) => {
  const a = metres / 111320, o = a / Math.cos(lat * Math.PI / 180);
  return { s: lat - a, n: lat + a, w: lng - o, e: lng + o };
};

export const urls = {
  agsLogs(lat: number, lng: number, metres = 170) {
    const b = box(lat, lng, metres);
    const ring = [[b.w, b.s], [b.e, b.s], [b.e, b.n], [b.w, b.n], [b.w, b.s]].map(p => p.map(f).join(' ')).join(',');
    return `https://agsapi.bgs.ac.uk/v7/ags_export_by_polygon/?${q({ polygon: `POLYGON((${ring}))` })}`;
  },
  boreholeIndex(lat: number, lng: number, metres = 400) {
    const b = box(lat, lng, metres);
    return `https://ogcapi.bgs.ac.uk/collections/onshoreboreholeindex/items?${q({ f: 'json', bbox: [b.w, b.s, b.e, b.n].map(f).join(','), limit: 60 })}`;
  },
  bgsMap(lat: number, lng: number) {
    const layers = 'BGS.50k.Bedrock,BGS.50k.Superficial.deposits,BGS.50k.Artificial.ground,BGS.50k.Mass.movement';
    const b = box(lat, lng, 50);
    return `https://map.bgs.ac.uk/arcgis/services/BGS_Detailed_Geology/MapServer/WMSServer?${q({
      service: 'WMS', version: '1.3.0', request: 'GetFeatureInfo', layers, query_layers: layers, styles: '', crs: 'EPSG:4326',
      bbox: [b.s, b.w, b.n, b.e].map(f).join(','), width: 101, height: 101, i: 50, j: 50, format: 'image/png', info_format: 'text/xml',
    })}`;
  },
  lexicon: (code: string) => `https://webapps.bgs.ac.uk/lexicon/lexicon.cfm?${q({ pub: code })}`,
  macroMap: (lat: number, lng: number) => `https://macrostrat.org/api/v2/geologic_units/map?${q({ lat, lng })}`,
  macroColumn: (lat: number, lng: number) => `https://macrostrat.org/api/v2/units?${q({ lat, lng, response: 'long' })}`,
  elevation: (lat: number, lng: number) => `https://api.opentopodata.org/v1/gebco2020?${q({ locations: `${lat},${lng}` })}`,
  crust: (lat: number, lng: number) => `https://gws.gplates.org/raster/query?${q({ lat, lon: lng, raster_name: 'crustal_thickness' })}`,
  ancient: (lat: number, lng: number, ma: number) => `https://gws.gplates.org/reconstruct/reconstruct_points/?${q({ points: `${lng},${lat}`, time: ma, model: 'MERDITH2021' })}`,
  wikiNearby: (lat: number, lng: number, radius = 1500) => `https://en.wikipedia.org/w/api.php?${q({
    action: 'query', format: 'json', formatversion: 2, generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: radius, ggslimit: 40,
    prop: 'coordinates|pageprops|description|extracts|info', ppprop: 'wikibase_item', exintro: 1, explaintext: 1, exsentences: 2, exlimit: 20, colimit: 50, inprop: 'url',
  })}`,
  wikidata: (ids: string[]) => `https://www.wikidata.org/w/api.php?${q({ action: 'wbgetentities', format: 'json', ids: ids.slice(0, 50).join('|'), props: 'claims|sitelinks', languages: 'en' })}`,
  fossils(lat: number, lng: number, km = 15) {
    const b = box(lat, lng, km * 1000);
    return `https://paleobiodb.org/data1.2/occs/list.json?${q({ lngmin: f(b.w), lngmax: f(b.e), latmin: f(b.s), latmax: f(b.n), show: 'coords,class,strat', limit: 150 })}`;
  },
  search: (text: string) => `https://nominatim.openstreetmap.org/search?${q({ q: text, format: 'jsonv2', limit: 5, 'accept-language': 'en' })}`,
  areaName: (lat: number, lng: number) => `https://nominatim.openstreetmap.org/reverse?${q({ lat, lon: lng, zoom: 14, format: 'jsonv2', 'accept-language': 'en' })}`,
};
