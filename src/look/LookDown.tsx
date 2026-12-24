'use client';
import { useEffect, useRef, useState } from 'react';
import { sureness } from '@/components/Dig';
import type { Column } from '@/lib/engine/types';
import type { HoleView } from './hole';
import type { Tracker } from './tracking';

type Stage = 'ask' | 'on';

export function LookDown({ column, name, onClose }: { column: Column; name: string | null; onClose: () => void }) {
  const [stage, setStage] = useState<Stage>('ask'), [note, setNote] = useState(''), [camera, setCamera] = useState(false), [sensors, setSensors] = useState(false), [broken, setBroken] = useState(false), [live, setLive] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), video = useRef<HTMLVideoElement>(null), tags = useRef<HTMLDivElement>(null), stream = useRef<MediaStream | null>(null), tracker = useRef<Tracker | null>(null);

  const begin = async (withCamera: boolean) => {
    // Both prompts have to start inside this tap, or iPhones refuse.
    const motion = askMotion(), cam = withCamera ? navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }).catch(() => null) : null;
    const [m, s] = await Promise.all([motion, cam ?? null]);
    stream.current = s; setCamera(!!s); setSensors(m);
    setNote(withCamera && !s ? 'No camera, so the ground is drawn instead.' : '');
    setStage('on');
  };
  useEffect(() => () => stream.current?.getTracks().forEach(t => t.stop()), []);
  useEffect(() => { document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = ''; }; }, []);

  useEffect(() => {
    if (stage !== 'on') return;
    let raf = 0, dead = false, view: HoleView | null = null, last = performance.now();
    const v = video.current, size = () => view?.resize(), frame = () => view?.setVideo(v!.videoWidth, v!.videoHeight);
    if (v && stream.current) { v.srcObject = stream.current; v.addEventListener('loadedmetadata', frame); v.addEventListener('resize', frame); v.play().catch(() => {}); }
    Promise.all([import('./hole'), import('./tracking')]).then(([{ HoleView }, { track }]) => {
      if (dead) return;
      try { view = new HoleView(canvas.current!, column.layers, column.surface, !!stream.current); } catch { setBroken(true); return; }
      const t = tracker.current = track(canvas.current!, sensors); view.resize(); if (v?.videoWidth) frame();
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; t.update(dt); if (t.moving) setLive(true); view!.render(t.q);
        [...tags.current!.children].forEach((el, i) => { const s = view!.spot(i), h = el as HTMLElement; h.style.opacity = s ? String(s.fade) : '0'; if (s) h.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`; });
      };
      raf = requestAnimationFrame(loop);
    }).catch(() => setBroken(true));
    addEventListener('resize', size);
    return () => { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); v?.removeEventListener('loadedmetadata', frame); v?.removeEventListener('resize', frame); tracker.current?.stop(); tracker.current = null; view?.dispose(); };
  }, [stage, column, sensors]);

  const list = column.layers.filter(l => l.kind !== 'deep' && l.kind !== 'water').slice(0, 7);
  if (stage === 'ask') return <div className="look ask"><div className="askbox">
    <h2>Stand still first</h2>
    <p>Look around you for roads, water and edges. Don’t walk while you’re looking at the screen.</p>
    <p>This draws a hole over your camera’s picture. It’s a visualisation, made from maps and records of {name ?? 'this area'}. Your phone can’t sense what’s underground.</p>
    <p>Your phone will ask for the camera, to show the ground, and for motion, so the hole tilts as you do. The picture never leaves your phone.</p>
    <div className="row"><button className="btn" onClick={() => begin(true)}>Open the ground</button><button className="btn quiet" onClick={() => begin(false)}>Go without the camera</button><button className="btn quiet" onClick={onClose}>Not now</button></div>
  </div></div>;
  return <div className="look">
    {camera && <video ref={video} playsInline muted autoPlay />}
    <canvas ref={canvas} tabIndex={0} aria-label="A drawing of a hole in the ground, showing the layers below" />
    <div ref={tags} className="tags" aria-hidden="true">{list.map(l => <div key={l.id}><b>{l.name}</b><span>{l.kind === 'unknown' ? 'Unknown' : sureness[l.confidence].label}</span></div>)}</div>
    <p className="honest">A visualisation from maps and records, not to scale. {live ? 'Point your phone at the ground.' : 'Drag to look around.'} {note}</p>
    {broken && <p className="honest" style={{ top: '40%' }}>This browser can’t draw the hole.</p>}
    <div className="lookbar"><p>Stand still. Watch for roads and water.</p><div><button className="btn quiet" onClick={() => tracker.current?.recentre()}>Put it here</button><button className="btn" onClick={onClose}>Done</button></div></div>
  </div>;
}

/** Kept free of Three.js so the prompt can appear in the same tap. */
async function askMotion(): Promise<boolean> {
  if (typeof DeviceOrientationEvent === 'undefined' || !navigator.maxTouchPoints) return false;
  const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (!ask) return true;
  try { return (await ask()) === 'granted'; } catch { return false; }
}
