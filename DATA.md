# Data

Checked on 24 December 2026 by calling each service for all 13 test places. The real responses are in `tests/fixtures`; run `npm run fixtures` to refresh them.

## In use

| Service | What we take | Works? | Missing or awkward | Licence and credit |
|---|---|---|---|---|
| [BGS AGS export](https://agsapi.bgs.ac.uk/docs) | Full digital borehole logs: depth, description, unit code | Yes, 0.3–5 s | Of our places, only South Kensington has one within 150 m. Says "none" with error 422; refuses more than 50 holes at once | OGL v3. "Contains British Geological Survey materials © UKRI 2026" |
| [BGS borehole index](https://ogcapi.bgs.ac.uk/collections/onshoreboreholeindex) | Nearby holes: name, depth, year, scan link | Yes, 1–5 s | No layers. Logs are scans, so we link and don't claim to have read them | OGL v3, same credit |
| [BGS Geology 50K](https://www.bgs.ac.uk/technologies/web-map-services-wms/web-map-services-geology-50k/) | Rock at the surface, age, setting | Yes, under 0.5 s | Great Britain only, not Northern Ireland. No thickness. GeoJSON output is advertised but refused; XML works | OGL v3, same credit |
| [BGS Lexicon](https://webapps.bgs.ac.uk/lexicon/) | Published thickness for a named unit | Yes, 0.2 s | Free text; many units have none | © UKRI. Facts cited with a link |
| [Macrostrat maps](https://macrostrat.org) | Rock at the surface, worldwide | Yes, 0.5 s | Nothing at sea. Broad and vague in the Sahara, Reykjavik and Northern Ireland | CC BY 4.0 |
| [Macrostrat columns](https://macrostrat.org) | Stacked units with thickness | Yes | Of our places, only Grand Canyon | CC BY 4.0 |
| [GPlates Web Service](https://gwsdoc.gplates.org) | Ancient position; crust thickness | Yes, 0.5–2 s | Models disagree for old rocks. Nothing for 700 million years ago at Sonning. The crust dataset's origin is not stated, so we call it rough. The documentation address in the brief redirects | Model data CC BY 4.0 (confirmed for Müller 2022). Service terms not published |
| [GEBCO 2020](https://www.opentopodata.org/datasets/gebco2020/) | Sea depth, elevation | Yes | 1 call a second, 1,000 a day | Public domain |
| [Wikipedia](https://www.mediawiki.org/wiki/API:Geosearch) | Nearby history | Yes | Limits bursts (error 429). Empty in the Sahara and mid-Atlantic | CC BY-SA 4.0 |
| [Wikidata](https://www.wikidata.org) | Dates and types for ranking | Yes | – | CC0 |
| [Paleobiology Database](https://paleobiodb.org) | Fossils found nearby | Yes, 0.5 s | Empty at sea. The licence is not on the pages we could read; [Creative Commons reports it](https://creativecommons.org/2013/12/19/paleobiology-database-now-cc-by/) | CC BY 4.0 |
| [Nominatim](https://nominatim.org) | Search and area names | Yes | 1 call a second, no search-as-you-type | ODbL, © OpenStreetMap contributors |
| [OpenFreeMap](https://openfreemap.org) | The map behind the pin | Yes | No service guarantee | OpenFreeMap © OpenMapTiles, data from OpenStreetMap |
| [ESA WorldCover 2021](https://esa-worldcover.org) | What covers the ground today, so the opening scene fits | Yes. Read in small pieces from the public AWS copy | Nothing at sea. ESA's own map service refused connections | CC BY 4.0. © ESA WorldCover project, contains modified Copernicus Sentinel data |

## Published sources, read by hand
- [Geology of London](https://webapps.bgs.ac.uk/memoirs/docs/B06069.html) (BGS memoir): thickness table for London.
- [Reading district](https://webapps.bgs.ac.uk/memoirs/docs/B06128.html) (BGS memoir): the Sonning Eye borehole.
- [Sand and gravel around Sonning](https://nora.nerc.ac.uk/534831/1/B02560_32_Sonning.pdf): Long Ait and Model Farm, as given in the brief.
- [Giant's Causeway](https://www.geosociety.org/gsa-today/july-2026/giants-causeway-northern-ireland) (GSA Today, 2026): lava thicknesses.

## London underground
Built once into `src/data/london.json` by `scripts/build-london.ts`; nothing is fetched while you use it.
- **Tube tunnels, stations, Fleet, Tyburn and Walbrook:** OpenStreetMap. Open Database Licence 1.0, © OpenStreetMap contributors. The data file stays under that licence. Sidings and depots are left out.
- **Platform depths:** Transport for London's released spreadsheet, [FOI-0493-2223](https://tfl.gov.uk/corporate/transparency/freedom-of-information/foi-request-detail?referenceId=FOI-0493-2223). It lists ground and rail heights, with rail heights raised by 100 m. We read that offset from the numbers: it gives 59 m at Hampstead, matching the published figure. The page states no reuse licence, so we use the facts with a link.
- **Roman street level, about 7 m down:** [Bank of England Museum](https://www.bankofengland.co.uk/museum/online-collections/blog/archaeology-at-the-bank-of-england).
- **Roman wall:** a rough outline drawn between its gates, using positions from Wikipedia. The river side is our approximation.
- **Not found:** depths for the buried rivers, or for tunnels between stations. The app says so.

## Dropped
- **National Library of Scotland map layers.** They need a MapTiler account and are non-commercial. We link to the NLS viewer.
- **BGS digital log index** (`agsboreholeindex`). It works but took up to 11 s, and the export service gives the same holes with their layers.
- **BGS Earthwise.** Offline until 4 January 2027. The original memoirs were used.

## Surprises
- The brief's Sonning Eye figures are thicknesses in the memoir, not depths.
- At Sonning village the national map shows chalk at the surface, while Model Farm, about a kilometre away, was drilled into Reading Beds. Both are right.
