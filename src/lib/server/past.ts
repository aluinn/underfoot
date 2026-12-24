import { distance, inBritainBox } from '../engine/geo';
import { when } from '../engine/time';
import { getJson } from './http';
import { urls } from './urls';

export interface PastItem { title: string; text: string; metres: number; url: string; year: string | null; source: 'Wikipedia' | 'Paleobiology Database' }
export interface Past { items: PastItem[]; oldMaps: string | null; problem: string | null }

export interface WikiPage { title: string; index?: number; description?: string; extract?: string; fullurl: string; coordinates?: { lat: number; lon: number }[]; pageprops?: { wikibase_item?: string } }
export interface Claims { [property: string]: { mainsnak: { datavalue?: { value: unknown } } }[] | undefined }
export interface Entity { claims?: Claims; sitelinks?: Record<string, unknown> }

/** Things that are here now, but say little about the past. */
const dull = /\b(company|firm|consultan|startup|electoral|constituency|postcode|office (building|development|block)|shopping|supermarket|bus (stop|station|route)|car park|proposed|broadcaster|sculpture|skyscraper|business school|sixth form|primary school|secondary school|hotel|ward of|district|suburb|neighbou?rhood|municipality|road junction|railway station|metro station|underground station|stations?\b.*\b(underground|railway|metro))\b/i;
const storied = /\b(roman|medieval|anglo-saxon|viking|norman|prehistoric|neolithic|bronze age|iron age|mithraeum|temple|abbey|priory|monastery|castle|fort|palace|ruin|former|demolished|historic|ancient|battle|archaeolog|excavat|barrow|burial|cemetery|church|cathedral|mosque|shrine|prison|market|lost|buried|shipwreck|coffee ?house|museum|observatory|bridge|mill)\b/i;

const ancient = /\b(roman|londinium|mithraeum|prehistoric|neolithic|mesolithic|bronze age|iron age|viking|anglo-saxon|barrow|hillfort|archaeolog)/i;

/** "+1694-07-27T00:00:00Z" to "1694". Vague dates stay vague. */
export function yearOf(claims?: Claims): string | null {
  const v = claims?.P571?.[0]?.mainsnak.datavalue?.value as { time?: string; precision?: number } | undefined;
  const m = v?.time?.match(/^([+-])0*(\d+)-/);
  if (!m || !v?.precision || v.precision < 7) return null;
  const n = +m[2], bc = m[1] === '-' ? ' BC' : '';
  if (v.precision === 7) { const c = Math.ceil(n / 100), t = c % 100, o = t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][c % 10] ?? 'th'; return `${c}${o} century${bc}`; }
  return v.precision === 8 ? `${Math.floor(n / 10) * 10}s${bc}` : `${n}${bc}`;
}

/** Nearer is better, and so is a place more people have written about. */
export function interest(p: WikiPage, e: Entity | undefined, metres: number): number {
  const words = `${p.title} ${p.description ?? ''}`, links = Object.keys(e?.sitelinks ?? {}).length, year = yearOf(e?.claims);
  if (!p.extract || (dull.test(words) && !storied.test(words))) return 0;
  const old = year ? (year.includes('BC') || parseInt(year) < 1000 || /century/.test(year) ? 1.6 : parseInt(year) < 1900 ? 1.3 : 0.8) : 1;
  const known = 1 + Math.log2(1 + links) * 0.45;
  return known * old * (storied.test(words) ? 1.7 : 1) * (ancient.test(words) ? 1.6 : 1) * (e?.claims?.P1435 ? 1.15 : 1) / (1 + metres / 350);
}

/** The first sentence, whole. Abbreviations like "St." do not end it. */
export function firstSentence(t: string): string {
  const clean = t.replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  const m = clean.match(/^.*?(?<!\b(?:St|Mt|Dr|Mr|Mrs|No|c|ca|Sir|[A-Z]))[.!?](?=\s+[A-Z"“‘]|$)/);
  return m ? m[0] : clean;
}

export function rankPast(pages: WikiPage[], entities: Record<string, Entity>, at: { lat: number; lng: number }): PastItem[] {
  return pages.filter(p => p.coordinates?.[0]).map(p => {
    const c = p.coordinates![0], metres = Math.round(distance(at, { lat: c.lat, lng: c.lon })), e = entities[p.pageprops?.wikibase_item ?? ''];
    return { score: interest(p, e, metres), item: { title: p.title, text: firstSentence(p.extract ?? ''), metres, url: p.fullurl, year: yearOf(e?.claims), source: 'Wikipedia' as const } };
  }).filter(x => x.score > 0 && x.item.text).sort((a, b) => b.score - a.score).slice(0, 3).map(x => x.item);
}

export interface Occurrence { cid: string; tna: string; lng: string; lat: string; phl?: string; cll?: string; eag?: number; lag?: number }
const kinds: [RegExp, string][] = [[/Aves/, 'A bird'], [/Mammalia/, 'A mammal'], [/Reptilia/, 'A reptile'], [/Actinopter|Chondrichthyes|Osteichthyes/, 'A fish'], [/Trilobita/, 'A trilobite'], [/Bivalvia/, 'A clam-like shellfish'], [/Gastropoda/, 'A sea or land snail'], [/Cephalopoda/, 'A relative of squid'], [/Echinoidea/, 'A sea urchin'], [/Crinoidea/, 'A sea lily'], [/Anthozoa/, 'A coral'], [/Insecta/, 'An insect'], [/Brachiopoda/, 'A lamp shell'], [/Porifera/, 'A sponge'], [/Angiospermae/, 'A flowering plant'], [/Foraminifera/, 'A tiny single-celled sea creature']];

/** One real, recorded fossil find. Its map position is often rounded, so the distance is too. */
export function fossilItem(records: Occurrence[], at: { lat: number; lng: number }): PastItem | null {
  const near = records.map(r => ({ r, d: distance(at, { lat: +r.lat, lng: +r.lng }), kind: kinds.find(([k]) => k.test(`${r.cll} ${r.phl}`))?.[1] })).filter(x => isFinite(x.d) && x.d < 15000 && x.kind).sort((a, b) => a.d - b.d);
  if (!near.length) return null;
  const { r, d, kind } = near[0], age = r.eag !== undefined && r.lag !== undefined ? (r.eag + r.lag) / 2 : null;
  return { title: `${r.tna} fossil`, text: `${kind}${age === null ? '' : `, ${age < 0.02 ? 'from the last 12,000 years' : `about ${when(age).replace(' ago', '')} old`}`}. Its recorded spot is approximate.`, metres: Math.max(500, Math.round(d / 500) * 500), url: `https://paleobiodb.org/classic/basicCollectionSearch?collection_no=${r.cid.replace('col:', '')}`, year: null, source: 'Paleobiology Database' };
}

export async function past(lat: number, lng: number): Promise<Past> {
  const at = { lat, lng }, quiet = <T>(p: Promise<T>) => p.catch(() => null);
  const [wiki, fossils] = await Promise.all([
    quiet(getJson<{ query?: { pages: WikiPage[] } }>(urls.wikiNearby(lat, lng), { service: 'Wikipedia', timeout: 7000 })),
    quiet(getJson<{ records: Occurrence[] }>(urls.fossils(lat, lng), { service: 'Paleobiology Database', timeout: 7000 })),
  ]);
  const pages = wiki?.query?.pages ?? [];
  const close = pages.filter(p => p.pageprops?.wikibase_item).sort((a, b) => interest(b, undefined, 0) - interest(a, undefined, 0)).slice(0, 16);
  const data = close.length ? await quiet(getJson<{ entities: Record<string, Entity> }>(urls.wikidata(close.map(p => p.pageprops!.wikibase_item!)), { service: 'Wikidata', timeout: 6000 })) : null;
  const items = rankPast(pages, data?.entities ?? {}, at), fossil = fossilItem(fossils?.records ?? [], at);
  // Fossils take the last place when they are close or there is room.
  if (fossil && (items.length < 3 || fossil.metres < 1000)) items.splice(Math.min(items.length, 2), 1, fossil);
  return { items, oldMaps: inBritainBox(lat, lng) ? `https://maps.nls.uk/geo/explore/#zoom=16&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}&layers=6` : null, problem: wiki ? null : 'Wikipedia isn’t answering, so there’s no nearby history for now.' };
}
