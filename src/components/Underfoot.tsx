'use client';
import { useCallback, useRef, useState } from 'react';
import { chime } from '@/dig/sound';
import { fetchArea, fetchColumn, searchPlaces, type Spot } from '@/lib/client';
import type { Column } from '@/lib/engine/types';
import { testPlaces } from '@/lib/places';
import { LookDown } from '@/look/LookDown';
import { Cores, ShareCore } from '@/share/CoreSheets';
import { saveCore, type Core } from '@/share/cores';
import { Walk } from '@/walk/Walk';
import { AllLayers } from './AllLayers';
import { Credits } from './Credits';
import { Dig } from './Dig';
import { Sheet } from './Sheet';

type Open = null | 'where' | 'places' | 'menu' | 'layers' | 'credits' | 'cores' | 'share';
type Mode = 'dig' | 'walk' | 'look';

export function Underfoot() {
  const [spot, setSpot] = useState<Spot | null>(null), [column, setColumn] = useState<Column | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [open, setOpen] = useState<Open>(null), [mode, setMode] = useState<Mode>('dig'), [sound, setSound] = useState(false), [real, setReal] = useState(false);
  const [core, setCore] = useState<{ core: Core; fresh: boolean } | null>(null);
  const goal = useRef<Mode>('dig'), soundOn = useRef(sound); soundOn.current = sound;

  const visit = useCallback(async (s: Spot, ready: Column | null = null) => {
    setOpen(null); setError(''); setSpot(s); setColumn(ready); scrollTo(0, 0);
    if (!s.name) fetchArea(s).then(name => name && setSpot(p => (p && p.lat === s.lat && p.lng === s.lng ? { ...p, name } : p)));
    if (ready) return;
    setBusy(true);
    try { setColumn(await fetchColumn(s)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }, []);
  const locate = () => {
    if (!navigator.geolocation) { setError('This browser can’t share a location. Choose a place instead.'); setOpen('places'); return; }
    setOpen(null); setBusy(true); setError('');
    navigator.geolocation.getCurrentPosition(p => { setReal(true); visit({ lat: p.coords.latitude, lng: p.coords.longitude, name: null }); setMode(goal.current); }, () => { setBusy(false); setError('No location was shared. Choose a place instead.'); setOpen('places'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  };
  const close = useCallback(() => setOpen(null), []), softly = useCallback(() => { if (soundOn.current) chime(); }, []);
  const enter = (m: Mode) => { goal.current = m; if (spot) { setOpen(null); setMode(m); } else setOpen('where'); };
  const keep = () => { if (!column) return; const c = saveCore(spot?.name ?? null, column); if (c) { setCore({ core: c, fresh: true }); setOpen('share'); } else { setError('This browser won’t let us save anything.'); setOpen(null); } };
  const moved = useCallback((s: Spot) => setSpot(s), []), found = useCallback((c: Column) => setColumn(c), []);

  return <main className={mode === 'walk' ? 'walking' : undefined}>
    <Dig onSave={keep} column={column} sound={sound && mode === 'dig'} paused={mode !== 'dig'}>
      {!spot ? <><h2 style={{ fontSize: 'clamp(66px, 21vw, 190px)' }}>Underfoot</h2><p>Scroll down through the ground beneath you. Every layer was once the surface.</p>
        {error && <p className="warn">{error}</p>}
        <div className="row"><button className="btn" onClick={() => { goal.current = 'dig'; setOpen('where'); }} disabled={busy}>{busy ? 'Finding you…' : 'Dig where I am'}</button><button className="btn quiet" onClick={() => setOpen('places')}>Choose a place</button></div></>
        : <><h2>{spot.name ?? 'Here'}</h2>
          {busy && <p>Asking what’s below…</p>}{error && <p className="warn">{error} <button onClick={() => visit(spot)} style={{ textDecoration: 'underline', minHeight: 44 }}>Try again</button></p>}
          {column && <><p>{column.knowledge.text}</p>{column.problems.map(p => <p className="warn" key={p}>{p}</p>)}<div className="row"><button className="btn" onClick={() => scrollBy({ top: innerHeight * 1.5, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>Dig down</button><button className="btn quiet" onClick={() => enter('look')}>Look down</button><button className="btn quiet" onClick={() => enter('walk')}>Walk</button></div></>}</>}
    </Dig>
    <nav className="bar" aria-label="Underfoot">
      <div>{mode === 'walk' ? <button onClick={() => { setMode('dig'); scrollTo(0, 0); }}>Back to digging</button> : spot && <button className="here" onClick={() => setOpen('places')}>{spot.name ?? 'Here'}</button>}</div>
      <div><button onClick={() => setOpen('menu')}>Menu</button></div>
    </nav>
    {mode === 'walk' && spot && <Walk start={spot} startColumn={column} follow={real} chime={softly} onDig={(s, c) => { setMode('dig'); visit(s, c); }} onSearch={() => setOpen('places')} onSpot={moved} onColumn={found} />}
    {mode === 'look' && column && <LookDown column={column} name={spot?.name ?? null} onClose={() => setMode('dig')} />}
    {open === 'menu' && <Sheet title="Underfoot" onClose={close}><ul className="places">
      <li><button onClick={() => setOpen('places')}>Choose a place</button></li>
      <li><button onClick={() => enter('walk')}>Walk<small>A map of what you’re standing on, and what happened nearby</small></button></li>
      {column && <li><button onClick={() => enter('look')}>Look down<small>Open a hole in the ground through your camera</small></button></li>}
      {column && <li><button onClick={keep}>Save this core<small>Keep it on this device, or share a picture</small></button></li>}
      <li><button onClick={() => setOpen('cores')}>Saved cores</button></li>
      {column && <li><button onClick={() => setOpen('layers')}>All layers<small>A plain list, with sources</small></button></li>}
      <li><button aria-pressed={sound} onClick={() => setSound(s => !s)}>Sound is {sound ? 'on' : 'off'}<small>A hum that deepens as you go down</small></button></li>
      <li><button onClick={() => setOpen('credits')}>Sources and privacy</button></li>
    </ul></Sheet>}
    {open === 'layers' && column && <AllLayers column={column} onClose={close} />}
    {open === 'cores' && <Cores onClose={close} onShare={c => { setCore({ core: c, fresh: false }); setOpen('share'); }} onOpen={c => { setMode('dig'); setReal(false); visit({ lat: c.column.lat, lng: c.column.lng, name: c.name }, c.column); }} />}
    {open === 'share' && core && <ShareCore core={core.core} justSaved={core.fresh} onClose={close} />}
    {open === 'credits' && <Credits onClose={close} />}
    {open === 'where' && <Sheet title="Your location" onClose={close}>
      <p>To look up the rock below you, Underfoot needs to know where you are. Your phone will ask next.</p>
      <p><strong>What leaves your phone:</strong> your position, rounded to about 100 metres. It goes to geological surveys, Wikipedia and other public databases, which answer with what they know about the spot.</p>
      <p><strong>What doesn’t:</strong> your exact position. We don’t record where you’ve been.</p>
      <div className="row"><button className="btn" onClick={locate}>Share my location</button><button className="btn quiet" onClick={() => setOpen('places')}>Choose a place instead</button></div>
    </Sheet>}
    {open === 'places' && <Places onPick={s => { setReal(false); visit(s); }} onClose={close} note={error} />}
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
