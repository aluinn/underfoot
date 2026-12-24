'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LayerSheet, sureness } from '@/components/Dig';
import { fetchColumn, fetchPast, type Spot } from '@/lib/client';
import type { Column } from '@/lib/engine/types';
import type { Past } from '@/lib/server/past';
import { WalkMap } from './Map';
import { crossed, ground, movedEnough, POOR, type Fix } from './position';

const far = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m away` : `${(m / 1000).toFixed(1).replace('.0', '')} km away`);

export function Walk({ start, startColumn, follow: startFollowing, chime, onDig, onSearch, onSpot, onColumn }: {
  start: Spot; startColumn: Column | null; follow: boolean; chime: () => void; onDig: (s: Spot, c: Column | null) => void; onSearch: () => void; onSpot: (s: Spot) => void; onColumn: (c: Column) => void;
}) {
  const [at, setAt] = useState({ lat: start.lat, lng: start.lng }), [column, setColumn] = useState(startColumn), [past, setPast] = useState<Past | null>(null);
  const [follow, setFollow] = useState(startFollowing), [fix, setFix] = useState<Fix | null>(null), [note, setNote] = useState(''), [crossing, setCrossing] = useState<string | null>(null), [busy, setBusy] = useState(false), [detail, setDetail] = useState(false);
  const last = useRef<{ lat: number; lng: number } | null>(null), was = useRef<Column | null>(startColumn), turn = useRef(0), seen = useRef(false);

  const look = useCallback(async (p: { lat: number; lng: number }, walking: boolean) => {
    const mine = ++turn.current; last.current = p; setAt(p); setBusy(true); setNote('');
    onSpot({ ...p, name: null });
    fetchPast(p).then(x => mine === turn.current && setPast(x)).catch(() => mine === turn.current && setPast({ items: [], oldMaps: null, problem: 'Nearby history didn’t load.' }));
    try {
      const c = await fetchColumn(p); if (mine !== turn.current) return;
      const name = walking ? crossed(was.current, c) : null;
      if (name) { setCrossing(name); navigator.vibrate?.([40, 90, 40]); chime(); setTimeout(() => setCrossing(x => (x === name ? null : x)), 7000); }
      was.current = c; setColumn(c); onColumn(c);
    } catch (e) { if (mine === turn.current) setNote(`${(e as Error).message}${was.current ? ' Showing the last place that loaded.' : ''}`); }
    finally { if (mine === turn.current) setBusy(false); }
  }, [chime, onSpot, onColumn]);
  const lookRef = useRef(look); lookRef.current = look;

  // A new place chosen by search.
  useEffect(() => { if (last.current && start.lat === last.current.lat && start.lng === last.current.lng) return; lookRef.current({ lat: start.lat, lng: start.lng }, false); }, [start.lat, start.lng]);

  useEffect(() => {
    if (!follow) { setFix(null); return; }
    if (!navigator.geolocation) { setNote('This browser can’t share a location. Drag the pin instead.'); setFollow(false); return; }
    const id = navigator.geolocation.watchPosition(p => {
      const f = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }; setFix(f); seen.current = true; setNote('');
      if (movedEnough(last.current, f)) lookRef.current(f, true);
    }, e => { if (e.code !== 1 && last.current && seen.current) return; setNote(e.code === 1 ? 'Location is off. Drag the pin instead.' : 'Your phone can’t find itself. Drag the pin instead.'); if (e.code === 1) setFollow(false); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 25000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [follow]);

  const top = column && ground(column), poor = fix && fix.accuracy > POOR;
  return <div className="walk">
    <WalkMap at={at} fix={fix} layers={column?.layers ?? []} onDrop={p => { setFollow(false); look(p, false); }} />
    {crossing && <p className="crossing" role="status">New ground: <strong>{crossing}</strong></p>}
    <section className="under" aria-live="polite">
      <p className="tiny">{fix ? `GPS is good to ${Math.round(fix.accuracy)} m` : follow ? 'Finding you…' : 'Pretending you’re at the pin'}</p>
      {poor && <p className="warn note">That’s too rough to be sure of the rock. Drag the pin to where you are.</p>}
      {note && <p className="warn note" role="status">{note}</p>}
      <h2 style={{ opacity: busy ? 0.5 : 1 }}>{top ? top.name : busy ? 'Looking down…' : 'Nothing known here'}</h2>
      {top && <button className={`sure ${top.confidence}`} onClick={() => setDetail(true)}><i /><u>{sureness[top.confidence].label}</u></button>}
      <div className="row"><button className="btn" onClick={() => onDig({ ...at, name: null }, column)}>Dig here</button><button className="btn quiet" onClick={() => setFollow(f => !f)}>{follow ? 'Stop' : 'Follow me'}</button><button className="btn quiet" onClick={onSearch}>Search</button></div>
      <h3>Near here</h3>
      {!past ? <p className="note">Looking…</p> : <ul className="past">
        {past.items.map(i => <li key={i.title}><a href={i.url} target="_blank" rel="noreferrer">{i.title}</a><span>{[i.year, i.source === 'Wikipedia' ? far(i.metres) : `about ${far(i.metres)}`].filter(Boolean).join(', ')}</span><p>{i.text}</p></li>)}
        {!past.items.length && <li><p>{past.problem ?? 'Nobody has written up any history close to here.'}</p></li>}
      </ul>}
      {past?.oldMaps && <p className="note"><a href={past.oldMaps} target="_blank" rel="noreferrer">See old maps of this spot</a> at the National Library of Scotland</p>}
      <p className="note dim">History from Wikipedia and Wikidata, fossils from the Paleobiology Database.</p>
    </section>
    {detail && top && <LayerSheet layer={top} onClose={() => setDetail(false)} />}
  </div>;
}
