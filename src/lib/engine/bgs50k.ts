export interface BgsUnit {
  type: 'Bedrock' | 'Superficial' | 'Artificial' | 'Mass Movement' | string;
  code: string; name: string; rockName: string; origin: string; setting: string; environment: string;
  youngest: string; oldest: string; group: string; formation: string; lexiconUrl: string; sheet: string; category: string;
}

const decode = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const real = (s: string | undefined) => (!s || /^(not applicable|not defined|no parent|null|\s*)$/i.test(s) ? '' : s.trim());

const minor = new Set(['And', 'Of', 'The', 'With', 'In']);
export const tidyName = (s: string) => s.replace(/\s*\(Undifferentiated\)/i, '').replace(/,\s*\d+[A-Za-z]?$/, '').split(' ')
  .map((w, i) => (i && minor.has(w) ? w.toLowerCase() : w)).join(' ').trim()
  .replace(/\s+(Member|Formation)$/, '').replace(/^(\w+), (\w+)$/, (_, a, b) => `${b} ${a.toLowerCase()}`);

export function parseFeatureInfo(xml: string): BgsUnit[] {
  if (/ServiceException/.test(xml)) throw new Error('BGS map returned an error');
  return [...xml.matchAll(/<FIELDS\s([^>]*?)\/?>/g)].map(m => {
    const a = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(x => [x[1], decode(x[2])]));
    return {
      type: a.BGSTYPE ?? '', code: a.LEX ?? '', name: tidyName(real(a.LEX_D)), rockName: real(a.RCS_D), origin: real(a.RCS_ORIGIN),
      setting: real(a.SETTING_D), environment: real(a.ENVIRONM_D),
      youngest: real(a.MIN_AGE) || real(a.MIN_TIME_D) || real(a.MIN_EPOCH) || real(a.MIN_PERIOD),
      oldest: real(a.MAX_AGE) || real(a.MAX_TIME_D) || real(a.MAX_EPOCH) || real(a.MAX_PERIOD),
      group: real(a.GP_EQ_D), formation: real(a.FM_EQ_D), lexiconUrl: a.LEX_WEB ?? '', sheet: a.MAP_SRC ?? '', category: `${real(a.TYPE_D)} ${real(a.BROAD_D)}`,
    };
  }).filter(u => u.name || u.rockName);
}
