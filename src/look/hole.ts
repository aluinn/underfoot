import * as THREE from 'three';
import type { Layer, Surface } from '@/lib/engine/types';
import { bakeRock, type Baked } from '@/three/bake';
import { roundLayer } from '@/three/round';
import { random, stoneGeometry } from '@/three/stones';
import { jsNoise } from '@/three/worlds/kit';

/**
 * A hole in the ground, drawn as if seen by someone standing at the origin.
 * It takes a rotation for the camera and knows nothing about where that came from.
 */
const UNIT = 0.33, EYE = 1.5, RADIUS = 1.9, AHEAD = 1.3, SHOWN = 7;

export class HoleView {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(60, 1, 0.05, 80);
  private hole = new THREE.Group(); private bakes = new Map<string, Baked>(); private lid: THREE.Mesh; private aspect = 4 / 3;
  /** Where each layer's label belongs, on the far wall. */
  readonly anchors: { layer: Layer; at: THREE.Vector3 }[] = [];

  constructor(canvas: HTMLCanvasElement, layers: Layer[], surface: Surface | null, private overVideo: boolean) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 0);
    const { f } = jsNoise(5), wrap = (a: number, k: number, s: number, o = 4) => f(Math.cos(a) * k + s, Math.sin(a) * k + s * 1.7, o) - 0.5;
    const radius = (a: number, y: number) => { const lip = THREE.MathUtils.smoothstep(y, -1.1, 0); return RADIUS * (1 + wrap(a, 1.1, 9) * 0.34 + wrap(a, 5, 3) * (0.05 + 0.16 * lip) + wrap(a, 17, 6, 2) * 0.05 * lip) + lip * lip * 0.16 + (f(a * 3, y * 1.3) - 0.5) * 0.09; };
    const seam = (a: number, i: number) => (i ? wrap(a, 1.5, i * 3.1) * 0.5 + wrap(a, 8, i * 5.3, 2) * 0.12 : 0);
    const bake = (rock: Layer['rock']) => { const b = this.bakes.get(rock) ?? bakeRock(r, rock, 1024); this.bakes.set(rock, b); return b; };

    const skin = { rock: surface === 'built' ? 'made-ground' : surface === 'bare' || surface === 'snow' || !surface ? 'silt' : 'soil' } as Layer;
    let y = 0; const list = layers.filter(l => l.kind !== 'deep' && l.kind !== 'water').slice(0, SHOWN);
    const put = (l: Layer, h: number, i: number) => { this.hole.add(roundLayer(l, i, bake(l.rock), y, h, { radius, size: RADIUS, inside: true, seam }, 2)); y += h; };
    put(skin, 0.55, 0);
    list.forEach((l, i) => { const t = l.base !== null && l.top !== null ? l.base - l.top : 10, h = i === list.length - 1 ? 9 : 1.35 + Math.min(1.1, Math.log10(1 + t) * 0.45); this.anchors.push({ layer: l, at: new THREE.Vector3(0, -(y + Math.min(h, 2) / 2), -radius(0, -y)) }); put(l, h, i + 1); });

    // The lid hides everything outside the hole's mouth. Over a camera picture it is invisible, but still casts shade.
    const ring = (inner: (a: number) => number, outer: number, steps = 1) => { const g = new THREE.BufferGeometry(), p: number[] = [], uv: number[] = [], id: number[] = [], n = 220; for (let s = 0; s <= steps; s++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k0 = inner(a), k = k0 + (outer - k0) * (s / steps); p.push(Math.sin(a) * k, 0, -Math.cos(a) * k); uv.push(Math.sin(a) * k / 8, Math.cos(a) * k / 8); if (s < steps && i < n) { const q = s * (n + 1) + i; id.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g; };
    const lidMat = overVideo ? new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }) : (() => { const b = bake(skin.rock), m = new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, roughness: 0.95, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb, vec3(2.2));'); }; return m; })();
    this.lid = new THREE.Mesh(ring(a => radius(a, 0), 60, 30), lidMat); this.lid.castShadow = true; this.lid.renderOrder = -5; this.lid.frustumCulled = false; this.hole.add(this.lid);
    // Broken crumbs and a dirty, shaded margin where the ground gave way.
    const dirt = new THREE.Mesh(ring(a => radius(a, 0), 1, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vQ; varying float vR; attribute float edge; void main(){ vQ=position.xz; vR=edge; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vQ; varying float vR; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float k=n(vQ*3.)*.5+n(vQ*11.)*.3+n(vQ*37.)*.2; float a=smoothstep(1.,0.,vR+(k-.5)*1.3)*.9; gl_FragColor=vec4(mix(vec3(.02,.014,.01),vec3(.11,.075,.05),k),a); }' }));
    { const p = dirt.geometry.attributes.position, e: number[] = []; for (let i = 0; i < p.count; i++) { const s = Math.floor(i / 221) / 6, a = Math.atan2(p.getX(i), -p.getZ(i)), k = radius(a, 0) - 0.03 + s * 0.75; p.setXYZ(i, Math.sin(a) * k, 0.012, -Math.cos(a) * k); e.push(s); } dirt.geometry.setAttribute('edge', new THREE.Float32BufferAttribute(e, 1)); }
    dirt.renderOrder = 2; this.hole.add(dirt);
    const rnd = random(31), clods = 150, tone = new THREE.Color(), dark = skin.rock === 'made-ground' ? [0x6a645c, 0x4b453e, 0x8a5a48] : skin.rock === 'silt' ? [0x8a7554, 0x6c5a40, 0xa08a66] : [0x33251a, 0x4a3726, 0x261b13];
    for (let v = 0; v < 3; v++) { const m = new THREE.InstancedMesh(stoneGeometry('angular', v + 4, 2), new THREE.MeshStandardMaterial({ roughness: 1 }), clods / 3), mat = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < clods / 3; i++) { const a = rnd() * 6.283, s = 0.03 + rnd() * rnd() * 0.13, k = radius(a, 0) + (rnd() * rnd()) * 0.55 - 0.03; m.setMatrixAt(i, mat.compose(new THREE.Vector3(Math.sin(a) * k, s * 0.3, -Math.cos(a) * k), q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3(s * 1.3, s * 0.8, s))); m.setColorAt(i, tone.set(dark[Math.floor(rnd() * 3)])); } m.castShadow = m.receiveShadow = true; m.renderOrder = 3; m.frustumCulled = false; this.hole.add(m); }

    this.hole.scale.setScalar(UNIT); this.hole.position.set(0, -EYE, -AHEAD); this.scene.add(this.hole);
    this.scene.fog = new THREE.Fog(0x020101, 2.3, 5.4);
    if (!overVideo) { this.scene.fog = new THREE.Fog(0x0d0a08, 2.3, 6.5); r.setClearColor(0x14100c, 1); }
    // High light from behind the left shoulder: it catches the far lip and leaves the near side in shade.
    const sun = new THREE.DirectionalLight(0xfff0d8, 5); sun.position.set(-1.5, 3.4, 0.4); sun.target.position.set(0, -EYE, -AHEAD); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048);
    Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 9 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.01; sun.shadow.radius = 4;
    this.scene.add(sun, sun.target, new THREE.HemisphereLight(0xdfe8f0, 0x2a1d12, 1.15));
    this.anchors.forEach(a => { a.at.multiplyScalar(UNIT).add(this.hole.position); });
    this.scene.updateMatrixWorld();
  }

  /** Match the lens: most phone main cameras see about 65 degrees along the long side of the picture. */
  setVideo(width: number, height: number) { if (width && height) { this.aspect = width / height; this.resize(); } }
  resize() {
    const el = this.renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight, screenAspect = w / h, long = Math.tan(THREE.MathUtils.degToRad(65 / 2));
    let v = Math.tan(THREE.MathUtils.degToRad(62 / 2));
    if (this.overVideo) { const full = this.aspect >= 1 ? long / this.aspect : long; v = screenAspect > this.aspect ? full * this.aspect / screenAspect : full; }
    this.camera.fov = THREE.MathUtils.radToDeg(Math.atan(v)) * 2; this.camera.aspect = screenAspect; this.camera.updateProjectionMatrix(); this.renderer.setSize(w, h, false);
  }
  render(q: THREE.Quaternion) { this.camera.quaternion.copy(q); this.camera.updateMatrixWorld(); this.renderer.render(this.scene, this.camera); }
  /** Screen spot for a label in pixels, or null when out of sight. */
  spot(i: number): { x: number; y: number; fade: number } | null {
    const a = this.anchors[i].at, p = a.clone().project(this.camera), el = this.renderer.domElement;
    // Hidden once the near lip of the hole gets in the way.
    const lip = -EYE / (AHEAD - RADIUS * UNIT), sight = a.y / -a.z;
    if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 0.92 || sight < lip) return null;
    return { x: (p.x + 1) / 2 * el.clientWidth, y: (1 - p.y) / 2 * el.clientHeight, fade: THREE.MathUtils.clamp((6 - a.length()) / 2.4, 0.35, 1) };
  }
  dispose() { this.scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); this.bakes.forEach(b => b.dispose()); this.renderer.dispose(); }
}
