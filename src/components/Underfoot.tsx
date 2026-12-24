'use client';
import { useCallback, useState } from 'react';
import { fetchArea, fetchColumn, searchPlaces, type Spot } from '@/lib/client';
import type { Column } from '@/lib/engine/types';
import { testPlaces } from '@/lib/places';
import { Dig } from './Dig';
import { Sheet } from './Sheet';

type Open = null | 'where' | 'places';

export function Underfoot() {
  const [spot, setSpot] = useState<Spot | null>(null), [column, setColumn] = useState<Column | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [open, setOpen] = useState<Open>(null), [sound, setSound] = useState(false);

  const visit = useCallback(async (s: Spot) => {
    setOpen(null); setBusy(true); setError(''); setSpot(s); setColumn(null); scrollTo(0, 0);
    if (!s.name) fetchArea(s).then(name => name && setSpot(p => (p && p.lat === s.lat && p.lng === s.lng ? { ...p, name } : p)));
    try { setColumn(await fetchColumn(s)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }, []);
  const locate = () => {
    if (!navigator.geolocation) { setError('This browser can’t share a location. Choose a place instead.'); setOpen('places'); return; }
    setOpen(null); setBusy(true); setError('');
    navigator.geolocation.getCurrentPosition(p => visit({ lat: p.coords.latitude, lng: p.coords.longitude, name: null }), () => { setBusy(false); setError('No location was shared. Choose a place instead.'); setOpen('places'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  };
  const close = useCallback(() => setOpen(null), []);

  return <main>
    <Dig column={column} sound={sound} paused={false}>
      {!spot ? <><h2 style={{ fontSize: 'clamp(66px, 21vw, 190px)' }}>Underfoot</h2><p>Scroll down through the ground beneath you. Every layer was once the surface.</p>
        {error && <p className="warn">{error}</p>}
        <div className="row"><button className="btn" onClick={() => setOpen('where')} disabled={busy}>{busy ? 'Finding you…' : 'Dig where I am'}</button><button className="btn quiet" onClick={() => setOpen('places')}>Choose a place</button></div></>
        : <><h2>{spot.name ?? 'Here'}</h2>
          {busy && <p>Asking what’s below…</p>}{error && <p className="warn">{error} <button onClick={() => visit(spot)} style={{ textDecoration: 'underline', minHeight: 44 }}>Try again</button></p>}
          {column && <><p>{column.knowledge.text}</p>{column.problems.map(p => <p className="warn" key={p}>{p}</p>)}<p className="aside">Scroll to dig</p></>}</>}
    </Dig>
    <nav className="bar" aria-label="Underfoot"><div>{spot && <button className="here" onClick={() => setOpen('places')}>{spot.name ?? 'Here'}</button>}</div><div><button aria-pressed={sound} onClick={() => setSound(s => !s)}>{sound ? 'Sound on' : 'Sound off'}</button></div></nav>
    {open === 'where' && <Sheet title="Your location" onClose={close}>
      <p>To look up the rock below you, Underfoot needs to know where you are. Your phone will ask next.</p>
      <p><strong>What leaves your phone:</strong> your position rounded to about 100 metres. It goes to geological surveys, Wikipedia and other public databases, which answer with what they know about the spot.</p>
      <p><strong>What doesn’t:</strong> your exact position. We don’t record where you’ve been.</p>
      <div className="row"><button className="btn" onClick={locate}>Share my location</button><button className="btn quiet" onClick={() => setOpen('places')}>Choose a place instead</button></div>
    </Sheet>}
    {open === 'places' && <Places onPick={visit} onClose={close} note={error} />}
  </main>;
}

function Places({ onPick, onClose, note }: { onPick: (s: Spot) => void; onClose: () => void; note: string }) {
  const [q, setQ] = useState(''), [found, setFound] = useState<Awaited<ReturnType<typeof searchPlaces>> | null>(null), [msg, setMsg] = useState(note), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (q.trim().length < 2) return; setBusy(true); setMsg(''); try { const r = await searchPlaces(q); setFound(r); if (!r.length) setMsg('Nothing by that name. Try a town or landmark.'); } catch (x) { setMsg((x as Error).message); } finally { setBusy(false); } };
  return <Sheet title="Choose a place" onClose={onClose}>
    <form className="find" onSubmit={go} role="search"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Town, postcode or landmark" aria-label="Search for a place" enterKeyHint="search" /><button className="btn" disabled={busy}>{busy ? 'Looking…' : 'Search'}</button></form>
    {msg && <p className="warn" role="status">{msg}</p>}
    <ul className="places">{(found?.length ? found : testPlaces.map(p => ({ ...p, detail: '' }))).map(p => <li key={`${p.lat}${p.lng}`}><button onClick={() => onPick({ lat: p.lat, lng: p.lng, name: p.name })}>{p.name}{p.detail && <small>{p.detail}</small>}</button></li>)}</ul>
  </Sheet>;
}
