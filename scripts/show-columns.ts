/** Prints the layers for each test place, from fixtures. */
import { buildColumn } from '../src/lib/engine/build';
import { span } from '../src/lib/engine/time';
import { testPlaces } from '../src/lib/places';
import { rawFor } from '../tests/fixtures';
const n = (v: number | null) => (v === null ? '?' : v >= 1000 ? `${Math.round(v / 1000)}k` : v.toFixed(1));
for (const p of testPlaces.filter(x => !process.argv[2] || x.id === process.argv[2])) {
  const c = buildColumn(rawFor(p.id));
  console.log(`\n## ${p.name} [${c.setting} ${c.elevation} m] ${c.knowledge.level}: ${c.knowledge.text} (${c.boreholes.length} holes) ${c.problems}`);
  for (const l of c.layers.filter(x => x.kind !== 'deep' || x.name.includes('rust'))) {
    console.log(`  ${n(l.top).padStart(6)} → ${n(l.base).padEnd(7)} ${l.name} | ${l.rock} | ${l.age?.label ?? '-'} | ${l.confidence}/${l.depthConfidence} | ${l.environment}`);
    const g = c.gaps.find(x => x.afterId === l.id);
    if (g) console.log(`          ~~~ ${span(g.years / 1e6)} missing`);
  }
}
