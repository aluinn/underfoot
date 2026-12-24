import * as THREE from 'three';
import type { Layer } from '@/lib/engine/types';
import { livingIn } from '@/lib/life';
import { bakeRock, type Baked } from '@/three/bake';
import { looks } from '@/three/materials';
import { makeWall, type Edge, type Wall } from '@/three/wall';
import { createWorld, type Setting } from '@/three/worlds';
import { motes, type World } from '@/three/worlds/kit';
import { VIEW, type Beat, type Timeline } from './timeline';

export interface Options { reduced: boolean; small: boolean; latitudes: Record<string, number | null>; ocean: boolean }

/** Portrait screens put the words below, so the eye line sits above the middle. */
const SHIFT = 0.22;
const FOV = 38, DIST = VIEW / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const blurFor: Record<string, number> = { measured: 0.05, mapped: 0.45, estimated: 1.1, illustrative: 1.8, unknown: 2.4 };

/**
 * Draws the cutaway. The rock is one long wall at z = 0. Where a lost world
 * opens in it, that world is drawn first, inside its own strip of the screen.
 */
export class DigEngine {
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 260);
  private rock = new THREE.Scene();
  private lamp = new THREE.SpotLight(0xffe9cb, 0, 0, 0.62, 0.95, 0);
  private rim = new THREE.PointLight(0x8fb4d8, 0, 0, 0);
  private fill = new THREE.HemisphereLight(0xffffff, 0x4a3c30, 0);
  private dust: THREE.Points; private dustTime = { value: 0 };
  private walls = new Map<number, Wall>(); private worlds = new Map<number, World>(); private bakes = new Map<string, Baked>();
  private tl: Timeline | null = null; private opts: Options;
  private width = 1; private height = 1; private ratio: number; private maxRatio: number; private slow = 0; private frames = 0;
  /** Darkness that lifts as a world emerges from missing time. */
  private veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying float v; void main(){ v=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(.0012,.0009,.0008, smoothstep(0.,.82,v)); }' }));
  y = 0; private lean = new THREE.Vector2(); private look = new THREE.Vector2();

  constructor(canvas: HTMLCanvasElement, opts: Options) {
    this.opts = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.autoClear = false; this.renderer.setClearColor(0x040303);
    this.maxRatio = this.ratio = Math.min(window.devicePixelRatio || 1, opts.small ? 2 : 1.75);
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.setScalar(opts.small ? 1024 : 2048); this.lamp.shadow.camera.near = 2; this.lamp.shadow.camera.far = 30; this.lamp.shadow.bias = -0.0006; this.lamp.shadow.normalBias = 0.02; this.lamp.shadow.radius = 3;
    this.dust = motes(opts.small ? 70 : 130, 0xffe8c8, 0.035, [16, 12, 6], 0.006, this.dustTime, { glow: true, opacity: 0.35 });
    this.dust.renderOrder = 2000;
    this.rock.add(this.lamp, this.lamp.target, this.rim, this.fill, this.dust, this.veil); this.veil.frustumCulled = false; this.veil.renderOrder = 1900;
    this.resize();
  }

  resize() {
    const el = this.renderer.domElement; this.width = el.clientWidth || window.innerWidth; this.height = el.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix();
    this.camera.projectionMatrix.elements[9] = -SHIFT; this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }
  /** Today's thin skin of ground, by what covers it now. */
  private get turf() { const s = this.tl?.surface; return { rock: s === 'built' ? 'made-ground' : s === 'bare' || s === 'snow' || !s ? 'silt' : 'soil', depthConfidence: 'mapped' } as Layer; }
  private get wallWidth() { return Math.max(7, VIEW * this.camera.aspect * 1.22 + 1.2); }

  setTimeline(tl: Timeline, opts: Partial<Options> = {}) {
    Object.assign(this.opts, opts);
    this.walls.forEach(w => { this.rock.remove(w.group); w.dispose(); }); this.walls.clear();
    this.worlds.forEach(w => w.dispose()); this.worlds.clear(); this.tl = tl;
  }
  setLean(x: number, y: number) { this.look.set(x, y); }

  private baked(rock: Layer['rock']): Baked {
    const hit = this.bakes.get(rock);
    if (hit) { this.bakes.delete(rock); this.bakes.set(rock, hit); return hit; }
    const b = bakeRock(this.renderer, rock, 1024); this.bakes.set(rock, b);
    return b;
  }

  private wall(i: number): Wall {
    const hit = this.walls.get(i);
    if (hit) return hit;
    const { beats } = this.tl!, b = beats[i], up = beats[i - 1], down = beats[i + 1], l = b.layer ?? this.turf;
    const solid = (x?: Beat) => x?.kind === 'rock' || x?.kind === 'skin';
    // How blurred a line is depends on how well its depth is known.
    const top: Edge = { open: !solid(up), blur: solid(up) ? blurFor[up!.layer?.depthConfidence ?? 'mapped'] : 0 }, base: Edge = { open: !!down && !solid(down) && down.kind !== 'end', blur: blurFor[l.depthConfidence] };
    const w = makeWall(l, this.baked(l.rock), this.wallWidth, b.y1 - b.y0 + (down?.kind === 'end' ? VIEW * 1.6 : 0), top, base, i + 1, this.opts.small ? 2 : 3);
    w.group.position.y = -b.y0; w.group.traverse(o => { o.renderOrder = (o as THREE.InstancedMesh).isInstancedMesh ? 1000 + i : i; const m = (o as THREE.Mesh).material as THREE.Material; if (m && (o as THREE.InstancedMesh).isInstancedMesh) m.transparent = true; });
    this.rock.add(w.group); this.walls.set(i, w);
    return w;
  }

  private world(i: number): World {
    const hit = this.worlds.get(i);
    if (hit) return hit;
    const b = this.tl!.beats[i], l = b.layer, age = l?.age;
    const kind: Setting = b.kind === 'today' ? (this.opts.ocean ? 'ocean-surface' : 'today') : b.human ? b.human.kind : l!.environment, latitude = l ? this.opts.latitudes[l.id] ?? null : this.tl!.latitude;
    const w = createWorld(kind, { young: age?.young ?? 0, old: age?.old ?? 0, latitude, life: new Set(age && l ? livingIn(l.environment, age.young, age.old, latitude).map(x => x.id) : []), width: this.wallWidth, seed: i + 3, detail: this.opts.small ? 2 : 3, motion: !this.opts.reduced, rock: l?.rock ?? null, surface: this.tl!.surface });
    this.worlds.set(i, w);
    return w;
  }

  /** Screen y (CSS px from the top) of a world height on the cut face. */
  private screenY(worldY: number) { return new THREE.Vector3(0, worldY, 0).project(this.camera).y * -0.5 * this.height + this.height / 2; }

  render(time: number, dt: number) {
    if (!this.tl) return;
    const { beats } = this.tl, y = -this.y, half = VIEW / 2;
    this.lean.lerp(this.look, Math.min(1, dt * 4));
    const lx = this.opts.reduced ? 0 : this.lean.x, ly = this.opts.reduced ? 0 : this.lean.y;
    this.camera.position.set(lx * 0.9, y, DIST); this.camera.rotation.set(ly * 0.025, lx * 0.05, 0); this.camera.updateMatrixWorld();

    // Build one thing per frame ahead of the viewer, so nothing hitches.
    const near = (b: Beat, m: number) => (b.layer?.rock === 'inner-core' ? 1e9 : b.y1) > this.y - half * (1 - SHIFT) - m && b.y0 < this.y + half * (1 + SHIFT) + m;
    let built = false;
    beats.forEach((b, i) => {
      const isWall = b.kind === 'rock' || b.kind === 'skin', isWorld = b.kind === 'scene' || b.kind === 'today' || b.kind === 'human';
      if (!isWall && !isWorld) return;
      const store: Map<number, Wall | World> = isWall ? this.walls : this.worlds;
      if (near(b, 1)) { if (isWall) this.wall(i); else this.world(i); }
      else if (!store.has(i) && !built && near(b, 22)) { built = true; if (isWall) this.wall(i); else { const w = this.world(i); this.renderer.compile(w.scene, this.camera); } }
      else if (store.has(i) && !near(b, 34)) { const w = store.get(i)!; if (isWall) this.rock.remove((w as Wall).group); w.dispose(); store.delete(i); }
    });
    const live = new Set([...this.walls.keys()].map(i => (beats[i].layer ?? this.turf).rock));
    for (const [k, b] of this.bakes) if (this.bakes.size > 7 && !live.has(k as Layer['rock'])) { b.dispose(); this.bakes.delete(k); }

    const r = this.renderer; r.setScissorTest(false); r.clear();
    beats.forEach((b, i) => {
      if ((b.kind !== 'scene' && b.kind !== 'today' && b.kind !== 'human') || !near(b, 0)) return;
      const first = b.kind === 'today', topY = first ? -1e3 : this.screenY(-b.y0 + 1.5), baseY = this.screenY(-b.y1) + 40;
      const t = Math.max(0, topY), e = Math.min(this.height, baseY);
      if (e <= t) return;
      const w = this.world(i);
      w.scene.position.y = 0; const eye = y + b.y1;
      this.camera.position.y = eye; this.camera.updateMatrixWorld();
      w.update(time, eye);
      r.setScissorTest(true); r.setScissor(0, this.height - e, this.width, e - t); r.clearDepth(); r.render(w.scene, this.camera);
      this.camera.position.y = y; this.camera.updateMatrixWorld();
    });
    r.setScissorTest(false); r.clearDepth();

    // The museum lamp: rakes across the rock from the upper left, and dims where the Earth lights itself.
    const now = beats.find(b => this.y <= b.y1) ?? beats[beats.length - 1], look = now.layer && now.kind === 'rock' ? looks[now.layer.rock] : null;
    const own = now.kind === 'end' ? 0.8 : look?.glow && look.glow > 1 ? 0.45 : 1, inGap = now.kind === 'gap' ? 0.12 : 1, lit = own * inGap, ease = Math.min(1, dt * 2.5);
    this.lamp.intensity += (7.5 * lit - this.lamp.intensity) * ease; this.rim.intensity += (0.75 * lit - this.rim.intensity) * ease; this.fill.intensity += (0.5 * lit - this.fill.intensity) * ease;
    const wide = Math.min(1.7, Math.max(1, this.camera.aspect * 1.05));
    this.lamp.position.set(-5.2 * wide + lx, y + 5.4, 6.6 * wide); this.lamp.angle = 0.66 + (wide - 1) * 0.12; this.lamp.target.position.set(0.3 * wide, y - 1.6, 0); this.rim.position.set(7 * wide, y - 4, 4);
    this.dust.position.set(0, y - 6, 5.5); this.dustTime.value = this.opts.reduced ? 0 : time;
    (this.dust.material as THREE.ShaderMaterial).uniforms.uO.value = now.kind === 'gap' ? 1 : now.kind === 'rock' ? 0.35 : 0;
    const out = beats.findIndex((b, i) => b.kind === 'gap' && beats[i + 1]?.kind === 'scene' && Math.abs(b.y1 - this.y) < 14);
    this.veil.visible = out >= 0; if (out >= 0) { this.veil.position.set(0, -beats[out].y1 + 1.7, 0.6); this.veil.scale.set(this.wallWidth * 1.6, 8.5, 1); }
    this.walls.forEach(w => { w.uniforms.uTime.value = this.opts.reduced ? 0 : time; });
    r.render(this.rock, this.camera);
    this.adapt(dt);
  }

  /** Trade sharpness for smoothness when the phone struggles. */
  private adapt(dt: number) {
    if (dt <= 0 || dt > 0.2) return;
    this.frames++; if (this.frames < 40) return;
    this.slow = this.slow * 0.95 + (dt > 1 / 48 ? 0.05 : 0);
    if (this.slow > 0.5 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 0; this.frames = 0; this.resize(); }
  }
  get info() { return { ratio: this.ratio, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, walls: this.walls.size, worlds: this.worlds.size }; }
  dispose() { this.walls.forEach(w => w.dispose()); this.worlds.forEach(w => w.dispose()); this.bakes.forEach(b => b.dispose()); this.renderer.dispose(); }
}
