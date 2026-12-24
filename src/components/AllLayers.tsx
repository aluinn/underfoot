'use client';
import { useState } from 'react';
import type { Column, Layer } from '@/lib/engine/types';
import { span } from '@/lib/engine/time';
import { looks } from '@/three/materials';
import { LayerSheet, metres, sureness } from './Dig';
import { Sheet } from './Sheet';

export function AllLayers({ column, onClose }: { column: Column; onClose: () => void }) {
  const [open, setOpen] = useState<Layer | null>(null);
  if (open) return <LayerSheet layer={open} onClose={() => setOpen(null)} />;
  const scans = column.boreholes.filter(b => b.scanUrl).slice(0, 5);
  return <Sheet title="All layers" onClose={onClose}>
    <p>{column.knowledge.text}</p>
    <ol className="layers">{column.layers.map(l => { const gap = column.gaps.find(g => g.beforeId === l.id); return <li key={l.id}>
      {gap && <p className="lost">{span(gap.years / 1e6)} missing</p>}
      <button onClick={() => setOpen(l)}><i style={{ background: looks[l.rock].chip }} /><span><b>{l.name}</b><small>{l.top === null ? 'Depth not known' : `From ${metres(l.top)}`}. {l.kind === 'unknown' ? 'Unknown' : sureness[l.confidence].label}.</small></span></button>
    </li>; })}</ol>
    {scans.length > 0 && <><h3 style={{ fontSize: 22, marginTop: 22 }}>Boreholes nearby</h3><p>These records are scanned paper. We haven’t read them, but you can.</p>
      <ul className="places">{scans.map(b => <li key={b.reference}><a className="scan" href={b.scanUrl!} target="_blank" rel="noreferrer">{b.name}<small>{[`${b.distance} m away`, b.depth ? `${metres(b.depth)} deep` : null, b.year].filter(Boolean).join(', ')}</small></a></li>)}</ul></>}
  </Sheet>;
}
