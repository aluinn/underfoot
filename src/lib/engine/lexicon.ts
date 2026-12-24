import type { Range } from './types';

/** The "Thickness" entry from a BGS Lexicon page, as text. */
export function lexiconThicknessText(html: string): string | null {
  const text = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&#8211;|&ndash;/g, '–');
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  const i = lines.findIndex(l => /^Thickness:?$/.test(l));
  if (i < 0) return null;
  const end = lines.findIndex((l, j) => j > i && /^(Geographical Limits|Parent Unit|Previous Name|Alternative Name|Type Area|Reference Section|Type Section):?$/i.test(l));
  const body = lines.slice(i + 1, end > i ? end : i + 3).join(' ').trim();
  return !body || /none recorded|not applicable|not entered/i.test(body) ? null : body;
}

const N = String.raw`(\d+(?:\.\d+)?)`;
const M = String.raw`\s*(?:m\b|metres)`;

/**
 * Reads a number only from phrasings we recognise. Anything that varies by
 * region ("2 m in Norfolk, 60 m in Bedfordshire") is refused: we would have to
 * guess which one applies here.
 */
export function thicknessRange(text: string | null): Range | null {
  if (!text) return null;
  const t = text.replace(/[–—]/g, '-').replace(/\bc\.\s*/g, '');
  const measures = t.match(new RegExp(N + '\\+?' + M, 'g')) ?? [];
  if (measures.length > 3 || /varia(ble|tion).*(degree|depend)/i.test(t)) return null;
  const r = (min: number, max: number, typ = (min + max) / 2): Range | null => (max > 0 && max >= min && typ >= min && typ <= max ? { min, typ, max } : null);
  const span = t.match(new RegExp(`${N}\\s*(?:m\\s*)?(?:-|to)\\s*${N}${M}`, 'i'));
  const avg = t.match(new RegExp(`average(?:s| thickness(?: is| of)?)?\\s*(?:about\\s*)?${N}${M}?`, 'i'));
  const upTo = t.match(new RegExp(`(?:up to|to|reach(?:es)?|maximum(?: of)?)\\s*(?:about\\s*)?${N}\\+?${M}`, 'i'));
  if (avg) {
    const a = +avg[1];
    if (span && +span[1] <= a && +span[2] >= a) return r(+span[1], +span[2], a);
    if (upTo && +upTo[1] >= a) return r(0, +upTo[1], a);
    return r(0, a * 2, a);
  }
  if (span) return r(+span[1], +span[2]);
  if (upTo) return r(0, +upTo[1]);
  return null;
}
