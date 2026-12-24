'use client';
import { useEffect, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { looks } from '@/three/materials';
import { loadCores, removeCore, type Core } from './cores';

export function Cores({ onOpen, onShare, onClose }: { onOpen: (c: Core) => void; onShare: (c: Core) => void; onClose: () => void }) {
  const [cores, setCores] = useState<Core[]>([]);
  useEffect(() => setCores(loadCores()), []);
  return <Sheet title="Saved cores" onClose={onClose}>
    <p>Kept on this device only. They open without a signal.</p>
    {!cores.length && <p>None yet. Dig somewhere, then choose “Save this core”.</p>}
    <ul className="cores">{cores.map(c => <li key={c.id}>
      <button className="open" onClick={() => onOpen(c)}><i style={{ background: `linear-gradient(${c.column.layers.slice(0, 8).map((l, i, a) => `${looks[l.rock].chip} ${i / a.length * 100}% ${(i + 1) / a.length * 100}%`).join(',')})` }} /><b>{c.name}</b></button>
      <div><button onClick={() => onShare(c)}>Share</button><button onClick={() => setCores(removeCore(c.id))}>Remove</button></div>
    </li>)}</ul>
  </Sheet>;
}

export function ShareCore({ core, justSaved, onClose }: { core: Core; justSaved: boolean; onClose: () => void }) {
  const [name, setName] = useState(core.name), [shown, setShown] = useState(core.name), [pic, setPic] = useState<{ file: File; url: string } | null>(null), [bad, setBad] = useState(false);
  useEffect(() => {
    let on = true, url = ''; setPic(null); setBad(false);
    import('./image').then(m => m.coreImage(shown, core.column)).then(b => { if (!on) return; url = URL.createObjectURL(b); setPic({ url, file: new File([b], `underfoot-${shown.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' }) }); }).catch(() => on && setBad(true));
    return () => { on = false; if (url) URL.revokeObjectURL(url); };
  }, [core, shown]);
  const canShare = pic && typeof navigator.canShare === 'function' && navigator.canShare({ files: [pic.file] });
  return <Sheet title={justSaved ? 'Core saved' : 'Share this core'} onClose={onClose}>
    <p>The picture shows the area’s name, not your position.</p>
    <form className="find" onSubmit={e => { e.preventDefault(); setShown(name.trim() || core.name); }}><input value={name} maxLength={40} onChange={e => setName(e.target.value)} aria-label="Name on the picture" /><button className="btn quiet">Rename</button></form>
    <div className="preview">{pic ? <img src={pic.url} alt={`A core from ${shown}: ${core.column.layers.slice(0, 9).map(l => l.name).join(', ')}`} /> : <p>{bad ? 'This browser couldn’t draw the picture.' : 'Drawing…'}</p>}</div>
    {pic && <div className="row">{canShare && <button className="btn" onClick={() => navigator.share({ files: [pic.file], title: `Under ${shown}` }).catch(() => {})}>Share picture</button>}<a className={`btn ${canShare ? 'quiet' : ''}`} href={pic.url} download={pic.file.name} style={{ textDecoration: 'none' }}>Save picture</a></div>}
  </Sheet>;
}
