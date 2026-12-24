import { distance, bngToLatLng } from './geo';
import { rockFromLog } from './rocks';
import type { Rock } from './types';

export interface LogInterval { top: number; base: number; desc: string; code: string; rock: Rock }
export interface BoreholeLog { id: string; name: string; lat: number; lng: number; depth: number; intervals: LogInterval[]; year?: string;
  /** Set when the hole is known to have gone right through its last layer into this one. */
  reached?: string }

const cells = (line: string) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replace(/""/g, '"'));

/** Reads the AGS4 format: quoted CSV split into GROUPs. */
export function parseAgs(text: string): BoreholeLog[] {
  const groups: Record<string, Record<string, string>[]> = {};
  let group = '', head: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('"')) continue;
    const c = cells(line);
    if (c[0] === 'GROUP') { group = c[1]; groups[group] ??= []; head = []; }
    else if (c[0] === 'HEADING') head = c;
    else if (c[0] === 'DATA' && head.length) groups[group].push(Object.fromEntries(head.map((h, i) => [h, c[i] ?? ''])));
  }
  const project = groups.PROJ?.[0]?.PROJ_NAME ?? '';
  return (groups.LOCA ?? []).flatMap(l => {
    const e = parseFloat(l.LOCA_NATE), n = parseFloat(l.LOCA_NATN);
    if (!(e > 0) || !(n > 0)) return [];
    const intervals = (groups.GEOL ?? [])
      .filter(g => g.LOCA_ID === l.LOCA_ID)
      .map(g => ({
        top: parseFloat(g.GEOL_TOP), base: parseFloat(g.GEOL_BASE), desc: g.GEOL_DESC,
        code: g.GEOL_BGS || g.GEOL_GEOL || '', rock: rockFromLog(g.GEOL_DESC),
      }))
      .filter(g => g.base > g.top && g.top >= 0)
      .sort((a, b) => a.top - b.top);
    if (!intervals.length) return [];
    return [{ id: l.BGS_LOCA_ID || l.LOCA_ID, name: [project, l.LOCA_ID].filter(Boolean).join(', '), ...bngToLatLng(e, n), depth: parseFloat(l.LOCA_FDEP) || intervals.at(-1)!.base, intervals }];
  });
}

export interface LogUnit { top: number; base: number; code: string; rock: Rock; desc: string }

const soft: Partial<Record<Rock, Rock>> = { siltstone: 'silt', silt: 'silt' };

/** Engineers split one bed into many. Join neighbours that are the same thing. */
export function mergeIntervals(list: LogInterval[]): LogUnit[] {
  const out: (LogUnit & { best: number })[] = [];
  for (const i of list) {
    const last = out.at(-1), t = i.base - i.top;
    const same = last && Math.abs(last.base - i.top) < 0.06 &&
      (i.code && last.code ? i.code === last.code : (soft[i.rock] ?? i.rock) === (soft[last.rock] ?? last.rock));
    if (same) {
      last.base = i.base;
      if (t > last.best) { last.best = t; last.rock = i.rock; last.desc = i.desc; }
    } else out.push({ top: i.top, base: i.base, code: i.code, rock: i.rock, desc: i.desc, best: t });
  }
  // A thin sliver inside one bed belongs to that bed.
  for (let k = 1; k < out.length - 1; k++) {
    const a = out[k - 1], b = out[k], c = out[k + 1];
    if (b.base - b.top < 0.5 && a.rock === c.rock && a.code === c.code && b.code === a.code) {
      a.base = c.base; a.best = Math.max(a.best, c.best); out.splice(k, 2); k--;
    }
  }
  return out.map(({ best: _best, ...u }) => u);
}

export function nearestLog(logs: BoreholeLog[], at: { lat: number; lng: number }, within: number) {
  return logs
    .map(log => ({ log, distance: distance(at, log) }))
    .filter(x => x.distance <= within)
    // Close is good, deep is better: 10 m of depth is worth 15 m of walking.
    .sort((a, b) => (a.distance - a.log.depth * 1.5) - (b.distance - b.log.depth * 1.5))[0] ?? null;
}
