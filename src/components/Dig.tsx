'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DigEngine } from '@/dig/engine';
import { Hum } from '@/dig/sound';
import { depthText, makeTimeline, positionAt, type Beat, type Position, type Timeline } from '@/dig/timeline';
import { fetchAncient } from '@/lib/client';
import { rockLabels } from '@/lib/engine/rocks';
import type { Column, Confidence, Human, Layer } from '@/lib/engine/types';
import { span, when } from '@/lib/engine/time';
import { livingIn, sceneTitle } from '@/lib/life';
import { looks } from '@/three/materials';
import { Sheet } from './Sheet';

/** The map's own word for the rock, unless plain English has a better one. */
const plainRock = (l: Layer) => (l.rock === 'till' ? rockLabels.till : l.rockLabel);

export const sureness: Record<Confidence, { label: string; about: string }> = {
  measured: { label: 'Measured', about: 'A borehole was drilled within 150 m of here, and someone wrote down what came up.' },
  mapped: { label: 'Mapped', about: 'A geology map says this rock is at the surface here.' },
  estimated: { label: 'Estimated', about: 'The usual rock for this area, from published studies. Nobody checked this exact spot.' },
  illustrative: { label: 'Illustrative', about: 'The general structure of the Earth. Not measured here.' },
};

const latText = (v: number | null | undefined) => (v === null || v === undefined ? '' : Math.abs(v) < 2 ? 'On the equator' : `At ${Math.round(Math.abs(v))}° ${v > 0 ? 'north' : 'south'}`);
const list = (a: string[]) => { const s = a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] ?? ''; return s.charAt(0).toUpperCase() + s.slice(1); };

export function Dig({ onSave, column, sound, children, paused }: { onSave: () => void; column: Column | null; sound: boolean; paused: boolean; children?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), engine = useRef<DigEngine | null>(null), root = useRef<HTMLDivElement>(null);
  const deep = useRef<HTMLSpanElement>(null), date = useRef<HTMLSpanElement>(null), mark = useRef<HTMLSpanElement>(null), number = useRef<HTMLSpanElement>(null);
  const [beat, setBeat] = useState<{ i: number; b: Beat } | null>(null), [detail, setDetail] = useState<Layer | null>(null), [broken, setBroken] = useState(false), [people, setPeople] = useState<Human | null>(null);
  const [lats, setLats] = useState<Record<string, number | null>>({});
  const tl = useMemo<Timeline>(() => (column ? makeTimeline(column) : { beats: [{ kind: 'today', layer: null, gap: null, y0: 0, y1: 5, s0: 0, s1: 1, part: [0, 1], human: null }], height: 5, scroll: 0, layers: [], surface: 'grass', latitude: 50 }), [column]);
  const live = useRef({ tl, s: 0, hum: null as Hum | null, paused }); live.current.tl = tl; live.current.paused = paused;
  const reduced = useRef(false);

  // Where on the globe was this, when each world existed?
  useEffect(() => {
    if (!column) return;
    let on = true; const scenes = tl.beats.filter(b => b.kind === 'scene' && b.layer?.age).map(b => b.layer!);
    const mid = (l: Layer) => Math.round((l.age!.young + l.age!.old) / 2), ages = [...new Set(scenes.map(mid))].filter(a => a <= 1000);
    if (ages.length) fetchAncient(column, ages).then(r => on && setLats(Object.fromEntries(scenes.map(l => [l.id, r[mid(l)] ?? null]))));
    return () => { on = false; };
  }, [column, tl]);

  useEffect(() => {
    let raf = 0, last = performance.now(), dead = false, shown = -1, e: DigEngine | null = null;
    const motion = matchMedia('(prefers-reduced-motion: reduce)'); reduced.current = motion.matches;
    const lean = (x: number, y: number) => e?.setLean(x, y);
    const mouse = (ev: PointerEvent) => { if (ev.pointerType === 'mouse') lean(ev.clientX / innerWidth * 2 - 1, ev.clientY / innerHeight * 2 - 1); };
    const size = () => e?.resize();
    import('@/dig/engine').then(({ DigEngine }) => {
      if (dead) return;
      try { e = engine.current = new DigEngine(canvas.current!, { reduced: motion.matches, small: matchMedia('(max-width: 799px)').matches, latitudes: {}, ocean: false }); }
      catch { setBroken(true); return; }
      e.setTimeline(live.current.tl);
      const start = performance.now();
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const L = live.current, dt = Math.min(0.1, (now - last) / 1000); last = now;
        if (L.paused) return;
        const goal = Math.min(L.tl.scroll, scrollY / innerHeight), inGap = positionAt(L.tl, L.s).beat.kind === 'gap';
        // Missing time drags: the camera follows your finger more slowly.
        L.s = reduced.current || Math.abs(goal - L.s) > 12 ? goal : L.s + (goal - L.s) * (1 - Math.exp(-dt * (inGap ? 4 : 10)));
        const p = positionAt(L.tl, L.s); e!.y = p.y; e!.render((now - start) / 1000, dt); write(p, L.tl);
        if (p.index !== shown) { shown = p.index; setBeat({ i: p.index, b: p.beat }); }
        L.hum?.set(p.index / Math.max(1, L.tl.beats.length - 1), p.beat.kind === 'gap');
      };
      raf = requestAnimationFrame(frame);
    }).catch(() => setBroken(true));
    const write = (p: Position, T: Timeline) => {
      const d = depthText(p.depth), el = deep.current;
      if (el) { const lost = p.depth === null; el.style.display = lost && p.beat.human ? 'none' : ''; el.className = lost ? 'deep lost' : 'deep'; const html = lost ? 'Depth not known' : `${p.approx && p.depth! > 0 ? '<small>about </small>' : ''}${d.value}<small> ${d.unit}</small>`; if (el.innerHTML !== html) el.innerHTML = html; }
      if (date.current) { const t = p.beat.human ? p.beat.human.date : p.beat.kind === 'today' || p.beat.kind === 'skin' ? 'Today' : p.ma !== null ? when(p.ma) : p.beat.layer?.kind === 'deep' ? 'Never the surface' : p.beat.kind === 'end' ? 'The centre of the Earth' : p.beat.kind === 'water' ? 'Today' : 'Age not known'; if (date.current.textContent !== t) date.current.textContent = t; }
      if (mark.current) mark.current.style.top = `${(T.scroll ? live.current.s / T.scroll : 0) * 100}%`;
      if (number.current && p.beat.gap) number.current.textContent = count(p.beat.gap.years / 1e6 * Math.min(1, Math.max(0.02, (p.t - 0.12) / 0.5)), p.beat.gap.years / 1e6);
      root.current?.style.setProperty('--press', Math.pow(p.index / Math.max(1, T.beats.length - 1), 1.2).toFixed(3));
    };
    addEventListener('pointermove', mouse); addEventListener('resize', size);
    return () => { dead = true; cancelAnimationFrame(raf); removeEventListener('pointermove', mouse); removeEventListener('resize', size); e?.dispose(); engine.current = null; };
  }, []);

  useEffect(() => { engine.current?.setTimeline(tl, { ocean: column?.setting === 'ocean' }); setBeat({ i: 0, b: tl.beats[0] }); live.current.s = 0; scrollTo(0, 0); }, [tl, column]);
  useEffect(() => { engine.current?.setTimeline(tl, { latitudes: lats }); }, [lats, tl]);
  useEffect(() => { if (!sound) return; const h = live.current.hum = new Hum(); return () => { h.stop(); live.current.hum = null; }; }, [sound]);

  const go = useCallback((s: number) => scrollTo({ top: s * innerHeight, behavior: reduced.current ? 'auto' : 'smooth' }), []);
  const drag = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); scrollTo(0, Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * tl.scroll * innerHeight); };
  const b = beat?.b, l = b?.layer ?? null, i = beat?.i ?? 0;
  const alive = l?.age && b?.kind === 'scene' ? livingIn(l.environment, l.age.young, l.age.old, lats[l.id] ?? null) : [];

  return <div ref={root}>
    <div className="stage"><canvas ref={canvas} aria-hidden="true" /></div>
    <div className="shade" style={{ opacity: b?.kind === 'gap' ? 0 : 1 }} />
    {broken && <p className="words">This browser can’t draw the 3D view. The layers are still listed under “All layers”.</p>}
    {column && <div style={{ height: `calc(${tl.scroll * 100}vh + 100vh)` }} aria-hidden="true" />}

    {(!b || b.kind === 'today' || b.kind === 'skin') && <div className="words">{children}</div>}
    {b?.kind === 'scene' && l && <div className="words plate" key={`s${i}`}>
      <h2>{sceneTitle[l.environment]}</h2>
      <p>{[latText(lats[l.id]), list(alive.slice(0, 3).map(x => x.name))].filter(Boolean).join('. ')}{(alive.length || lats[l.id] != null) ? '.' : ''}</p>
      <button className="sure" onClick={() => setDetail(l)}><u>{l.environment === 'unknown' ? 'Why so empty?' : 'Reconstruction, not a photo'}</u></button>
    </div>}
    {b?.human && <div className="words plate" key={`h${i}`}>
      <h2>{b.human.title}</h2><p>{b.human.text}</p>
      <button className="sure" onClick={() => setPeople(b.human)}><u>Drawing, not a photo</u></button>
    </div>}
    {(b?.kind === 'rock' || b?.kind === 'water') && l && <div className="words plate" key={`r${i}`}>
      <h2>{l.name}</h2>
      {l.kind === 'unknown' || l.kind === 'deep' ? <p>{l.description}</p> : !l.name.toLowerCase().includes(plainRock(l).toLowerCase()) && <p>{plainRock(l)}</p>}
      <button className={`sure ${l.kind === 'unknown' ? 'unknown' : l.confidence}`} onClick={() => setDetail(l)}><i /><u>{l.kind === 'unknown' ? 'Unknown' : sureness[l.confidence].label}</u></button>
    </div>}
    {b?.kind === 'gap' && b.gap && <div className="gapcard" key={`g${i}`}>
      <h2><b ref={number} style={{ fontWeight: 'inherit' }}>0</b><span>million years<br />are missing</span></h2>
      <p>No rock from that time is left here. It wore away, or never formed.</p>
      <div className="row"><button className="btn quiet" onClick={() => go(b.s1 + 0.05)}>Skip ahead</button></div>
    </div>}
    {b?.kind === 'end' && <div className="words plate" key="end"><h2>The centre</h2><p>Everything you have ever known is above you.</p><div className="row"><button className="btn" onClick={onSave}>Save this core</button><button className="btn quiet" onClick={() => scrollTo(0, 0)}>Back to the surface</button></div></div>}

    {column && b?.kind !== 'gap' && b?.kind !== 'today' && b?.kind !== 'skin' && <div className="gauge" aria-hidden="true"><span className="date" ref={date} /><span className="deep" ref={deep} /></div>}
    {column && <div className="strip" role="slider" tabIndex={0} aria-label="Depth" aria-valuemin={0} aria-valuemax={tl.beats.length - 1} aria-valuenow={i} aria-valuetext={b?.human?.title ?? l?.name ?? (b?.kind === 'gap' ? `${span(b.gap!.years / 1e6)} missing` : b?.kind ?? '')}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={e => { if (e.buttons) drag(e); }}
      onKeyDown={e => { const n = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1; if (tl.beats[n]) { e.preventDefault(); go(tl.beats[n].s0 + 0.05); } }}>
      <div className="tube">{tl.beats.map((x, k) => <b key={k} style={{ top: `${x.s0 / tl.scroll * 100}%`, height: `${(x.s1 - x.s0) / tl.scroll * 100 + 0.2}%`, background: x.kind === 'gap' ? '#000' : x.kind === 'today' ? '#8fb2bd' : x.kind === 'skin' ? '#5b4630' : x.kind === 'end' ? '#ffe9c4' : x.human ? { roman: '#a5492c', river: '#3f6b73', tube: '#d8d2c6' }[x.human.kind] : looks[x.layer!.rock].chip }} />)}</div>
      <span className="mark" ref={mark} />
    </div>}
    {people && <Sheet title={people.title} onClose={() => setPeople(null)}><p>{people.text}</p><p>{people.more}</p><p>The picture shows the general kind of place, not this one.</p><p>Source: <a href={people.source.url} target="_blank" rel="noreferrer">{people.source.name}</a></p></Sheet>}
    {detail && <LayerSheet layer={detail} scene={b?.kind === 'scene'} onClose={() => setDetail(null)} />}
  </div>;
}

const count = (v: number, full: number) => (full < 10 ? v.toFixed(1) : full >= 1000 ? Math.round(v).toLocaleString('en-GB') : String(Math.round(v)));
export const metres = (v: number) => (v >= 10000 ? `${Math.round(v / 1000).toLocaleString('en-GB')} km` : v < 10 ? `${Number(v.toFixed(1))} m` : `${Math.round(v).toLocaleString('en-GB')} m`);
const range = (r: Layer['topRange']) => (!r ? 'Not known' : r.max - r.min < 0.06 ? metres(r.typ) : `Between ${metres(r.min)} and ${metres(r.max)}`);

export function LayerSheet({ layer: l, scene, onClose }: { layer: Layer; scene?: boolean; onClose: () => void }) {
  return <Sheet title={l.name} onClose={onClose}>
    {scene && <p><strong>This scene is a reconstruction.</strong> It is drawn from the rock’s type, its age and where this spot sat on the globe. {l.environment === 'unknown' ? 'The records don’t say what formed this rock, so we left the scene empty.' : 'Only things known from that time are shown.'}</p>}
    <dl className="facts">
      {l.description && <div><dt>What it is</dt><dd>{l.description}</dd></div>}
      <div><dt>{l.kind === 'unknown' ? 'Unknown' : sureness[l.confidence].label}</dt><dd>{l.kind === 'unknown' ? 'We have no record of what is here.' : sureness[l.confidence].about}</dd></div>
      <div><dt>Age</dt><dd>{l.age?.label ?? 'Not known'}</dd></div>
      <div><dt>Starts at</dt><dd>{range(l.topRange)}</dd></div><div><dt>Ends at</dt><dd>{range(l.baseRange)}</dd></div>
      <div><dt>How sure are we?</dt><dd>{l.uncertainty}</dd></div>
      {l.source.url && <div><dt>Source</dt><dd><a href={l.source.url} target="_blank" rel="noreferrer">{l.source.name}</a>{l.source.note && !l.source.note.startsWith('http') ? ` (${l.source.note})` : ''}</dd></div>}
    </dl>
  </Sheet>;
}
