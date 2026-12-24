import intervals from '../../data/intervals.json';
import type { Age } from './types';

const table = intervals as unknown as Record<string, [number, number]>;

/**
 * British stages that BGS maps use but the international timescale lacks (Ma).
 * Quaternary: marine isotope stage boundaries (Lisiecki & Raymo 2005) with the
 * usual British correlation. Carboniferous: approximate, from the Geological
 * Survey's own regional subdivision of the international stages.
 */
const british: Record<string, [number, number]> = {
  Flandrian: [0, 0.0117], Devensian: [0.0117, 0.116], Ipswichian: [0.116, 0.13],
  Wolstonian: [0.13, 0.374], Hoxnian: [0.374, 0.424], Anglian: [0.424, 0.478],
  Cromerian: [0.478, 0.866],
  Courceyan: [346.7, 358.9], Chadian: [343, 346.7], Arundian: [340, 343],
  Holkerian: [337, 340], Asbian: [333, 337], Brigantian: [330.3, 333],
  Dinantian: [330.3, 358.9], Silesian: [298.9, 330.3], Stephanian: [298.9, 307],
  Palaeocene: [56, 66], Llandovery: [432.9, 443.1],
};

export function interval(name: string | null | undefined): [number, number] | null {
  if (!name) return null;
  const clean = name.replace(/\b(Age|Stage|Substage|Epoch|Period|Era|Eon|Series)\b/g, '').trim();
  const alt = clean.replace(/^(Lower)\b/, 'Early').replace(/^(Upper)\b/, 'Late');
  return british[clean] ?? table[clean] ?? table[alt] ?? null;
}

export function ageFromNames(young: string, old: string): Age | null {
  const a = interval(young), b = interval(old);
  if (!a && !b) return null;
  const lo = a ?? b!, hi = b ?? a!;
  return makeAge(Math.min(lo[0], hi[0]), Math.max(lo[1], hi[1]));
}

export function makeAge(young: number, old: number): Age {
  return { young, old, label: ageLabel(young, old) };
}

const trim = (n: number, d = 1) => String(Number(n.toFixed(d)));

/** A point in time, in plain words. */
export function when(ma: number): string {
  if (ma < 0.00005) return 'Today';
  if (ma < 0.01) return `${(Math.round(ma * 1e6 / 100) * 100).toLocaleString('en-GB')} years ago`;
  if (ma < 1) return `${(Math.round(ma * 1e6 / 1000) * 1000).toLocaleString('en-GB')} years ago`;
  if (ma < 10) return `${trim(ma)} million years ago`;
  if (ma < 1000) return `${Math.round(ma)} million years ago`;
  return `${trim(ma / 1000, 2)} billion years ago`;
}

/** A length of time, in plain words. */
export function span(ma: number): string {
  return when(ma).replace(' ago', '');
}

export function ageLabel(young: number, old: number): string {
  if (old < 0.0118) return 'Since the last ice age';
  if (old < 1) {
    const f = (v: number) => Math.round(v * 1000).toLocaleString('en-GB');
    return young < 0.001 ? `The last ${f(old)},000 years` : `${f(young)},000–${f(old)},000 years ago`;
  }
  if (old >= 1000) {
    const unit = (v: number) => trim(v / 1000, 2);
    if (unit(young) === unit(old)) return `${unit(old)} billion years ago`;
    return young < 1000 ? `${trim(young)} million–${unit(old)} billion years ago` : `${unit(young)}–${unit(old)} billion years ago`;
  }
  const d = old < 10 ? 1 : 0;
  if (young < 0.02) return `The last ${trim(old, d)} million years`;
  const a = trim(young, d), b = trim(old, d);
  return a === b ? `${a} million years ago` : `${a}–${b} million years ago`;
}
