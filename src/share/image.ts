import * as THREE from 'three';
import { bakeRock, type Baked } from '@/three/bake';
import { roundLayer } from '@/three/round';
import { jsNoise } from '@/three/worlds/kit';
import type { Column, Layer } from '@/lib/engine/types';
import { span } from '@/lib/engine/time';

const W = 1080, H = 1920, TOP = 430, FOOT = 190, CORE = 300, LEFT = 70;
const word = { measured: 'Measured', mapped: 'Mapped', estimated: 'Estimated', illustrative: 'Illustrative' };

/** What goes on the picture. The place's name, never its position. */
export function captionsFor(name: string, column: Column) {
  const layers = column.layers.filter(l => l.kind !== 'water').slice(0, 9), used = new Set(layers.map(l => l.source.name));
  const credit = [[/BGS|British Geological/, 'Contains British Geological Survey materials © UKRI 2026'], [/Macrostrat/, 'Macrostrat, CC BY 4.0']].filter(([r]) => [...used].some(n => (r as RegExp).test(n))).map(([, t]) => t as string);
  return { name, layers: layers.map(l => ({ layer: l, sure: l.kind === 'unknown' ? 'Unknown' : word[l.confidence], gap: column.gaps.find(g => g.beforeId === l.id) ?? null })), credit: credit.join('. ') };
}

export async function coreImage(name: string, column: Column): Promise<Blob> {
  await document.fonts.ready;
  const font = getComputedStyle(document.documentElement).getPropertyValue('--archivo').trim() || 'sans-serif', info = captionsFor(name, column), n = info.layers.length;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  const back = x.createRadialGradient(300, 900, 100, 420, 980, 1300); back.addColorStop(0, '#3a2c20'); back.addColorStop(0.55, '#1c1510'); back.addColorStop(1, '#0c0907'); x.fillStyle = back; x.fillRect(0, 0, W, H);

  // The core itself, drawn with the same rock as Dig mode.
  const tall = H - TOP - FOOT, gl = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, preserveDrawingBuffer: true }), bakes = new Map<string, Baked>();
  const spans: { y: number; h: number }[] = [];
  try {
    r.setSize(CORE + 120, tall, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0, 0); r.shadowMap.enabled = true;
    const unit = (CORE / 2) / 1.9, high = tall / unit, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-(CORE + 120) / 2 / unit, (CORE + 120) / 2 / unit, 0.2, -high + 0.2, 0.1, 60);
    cam.position.z = 20; const { f } = jsNoise(7);
    const breaks = info.layers.filter((l, i) => i && l.gap).length * 0.55, weights = info.layers.map(({ layer: l }) => 1 + (l.base !== null && l.top !== null ? Math.min(1.2, Math.log10(1 + l.base - l.top) * 0.4) : 0.5)), each = (high - 0.8 - breaks) / weights.reduce((a, b) => a + b, 0);
    let y = 0;
    info.layers.forEach(({ layer, gap }, i) => {
      if (i && gap) y += 0.55;
      const h = weights[i] * each, b = bakes.get(layer.rock) ?? bakeRock(r, layer.rock, 1024); bakes.set(layer.rock, b);
      const snap = !!gap || i === 0, snapNext = !!info.layers[i + 1]?.gap || i === n - 1;
      scene.add(roundLayer(layer as Layer, i, b, y, h, { inside: false, size: 1.9, radius: (a, yy) => 1.9 * (1 + (f(Math.cos(a) * 2 + 4, yy * 1.6 + Math.sin(a) * 2) - 0.5) * 0.05), seam: (a, k) => (k === i ? snap : snapNext) ? (f(Math.cos(a) * 3 + k * 7, Math.sin(a) * 3) - 0.5) * 0.5 : (f(Math.cos(a) * 1.2 + k * 7, Math.sin(a) * 1.2) - 0.5) * 0.25 }, 3));
      spans.push({ y: TOP + (y + 0.2) * unit, h: h * unit }); y += h;
    });
    const key = new THREE.DirectionalLight(0xffe9cb, 4.6); key.position.set(-9, 5, 9); const rim = new THREE.DirectionalLight(0x9fbfe0, 1.4); rim.position.set(10, 1, 2);
    scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x4a3c30, 0.55)); r.render(scene, cam);
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 60; x.shadowOffsetX = 30; x.shadowOffsetY = 20; x.drawImage(gl, LEFT - 60, TOP, CORE + 120, tall); x.restore();
    scene.traverse(o => (o as THREE.Mesh).geometry?.dispose?.());
  } finally { bakes.forEach(b => b.dispose()); r.dispose(); r.forceContextLoss(); }

  const say = (t: string, px: number, py: number, size: number, weight: number, color: string, stretch: CanvasFontStretch = 'normal', max = 0) => { x.fontStretch = stretch; let s = size; do { x.font = `${weight} ${s}px ${font}`; s -= 2; } while (max && x.measureText(t).width > max && s > 20); x.fillStyle = color; x.fillText(t, px, py); };
  say(info.name, LEFT, 210, 150, 800, '#f6f0e4', 'condensed', W - LEFT * 2); say('What’s under the ground here', LEFT, 285, 40, 500, '#cfc5b4');
  info.layers.forEach(({ layer: l, sure, gap }, i) => {
    const s = spans[i], mid = s.y + s.h / 2, tx = LEFT + CORE + 80;
    x.strokeStyle = 'rgba(246,240,228,.4)'; x.lineWidth = 2; x.beginPath(); x.moveTo(LEFT + CORE + 14, mid); x.lineTo(tx - 18, mid); x.stroke();
    say(l.name, tx, mid + 4, 50, 800, '#f6f0e4', 'condensed', W - tx - 50);
    say([l.age?.label, sure].filter(Boolean).join('. '), tx, mid + 42, 28, 500, '#cfc5b4', 'normal', W - tx - 50);
    if (i && gap) say(`${span(gap.years / 1e6)} missing`, tx, s.y - 8, 26, 600, '#ffd489', 'normal', W - tx - 50);
  });
  say('Underfoot', LEFT, H - 96, 52, 800, '#f6f0e4', 'condensed'); say(`A drawing from maps and records. Not to scale.`, LEFT, H - 58, 25, 500, '#cfc5b4', 'normal', W - LEFT * 2);
  if (info.credit) say(info.credit, LEFT, H - 24, 21, 500, '#a79c8b', 'normal', W - LEFT * 2);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('No picture came out.'))), 'image/png'));
}
