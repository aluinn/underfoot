'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { Map as LibreMap, Marker } from 'maplibre-gl';
import type { Layer } from '@/lib/engine/types';
import { looks } from '@/three/materials';
import type { Fix } from './position';

/** The map, with a pin that is a small core of what's below it. */
export function WalkMap({ at, fix, layers, onDrop }: { at: { lat: number; lng: number }; fix: Fix | null; layers: Layer[]; onDrop: (p: { lat: number; lng: number }) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<LibreMap | null>(null), pin = useRef<Marker | null>(null), me = useRef<Marker | null>(null), core = useRef<HTMLDivElement | null>(null), drop = useRef(onDrop); drop.current = onDrop;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let dead = false;
    import('maplibre-gl').then(lib => {
      if (dead || !box.current) return;
      lib.setWorkerUrl('/map-worker.mjs');
      const m = map.current = new lib.Map({ container: box.current, style: 'https://tiles.openfreemap.org/styles/positron', center: [at.lng, at.lat], zoom: 15, attributionControl: { compact: false }, dragRotate: false, pitchWithRotate: false });
      m.touchZoomRotate.disableRotation();
      let loaded = false; m.on('load', () => { loaded = true; }); m.on('error', () => { if (!loaded) setFailed(true); });
      const el = document.createElement('div'); el.className = 'corepin'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Pretend I’m here. Drag to move.');
      core.current = document.createElement('div'); el.append(core.current); paint(core.current, layers);
      const p = pin.current = new lib.Marker({ element: el, draggable: true, anchor: 'bottom' }).setLngLat([at.lng, at.lat]).addTo(m);
      p.on('dragend', () => { const { lat, lng } = p.getLngLat().wrap(); drop.current({ lat, lng }); });
      m.on('click', e => { const { lat, lng } = e.lngLat.wrap(); p.setLngLat([lng, lat]); drop.current({ lat, lng }); });
      const dot = document.createElement('div'); dot.className = 'me'; me.current = new lib.Marker({ element: dot }).setLngLat([0, 0]);
    }).catch(() => setFailed(true));
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []);
  useEffect(() => { pin.current?.setLngLat([at.lng, at.lat]); const m = map.current; if (m && !m.getBounds().contains([at.lng, at.lat])) m.easeTo({ center: [at.lng, at.lat], duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 }); }, [at.lat, at.lng]);
  useEffect(() => { if (core.current) paint(core.current, layers); }, [layers]);
  useEffect(() => { const m = map.current, d = me.current; if (!m || !d) return; if (fix) d.setLngLat([fix.lng, fix.lat]).addTo(m); else d.remove(); }, [fix]);
  return <><div ref={box} className="map" />{failed && <p className="mapfail">The map didn’t load. Search still works.</p>}</>;
}

function paint(el: HTMLDivElement, layers: Layer[]) {
  const top = layers.filter(l => l.kind !== 'deep').slice(0, 7);
  el.style.background = top.length ? `linear-gradient(${top.map((l, i) => `${looks[l.rock].chip} ${i / top.length * 100}% ${(i + 1) / top.length * 100}%`).join(',')})` : '#3a2a1d';
}
