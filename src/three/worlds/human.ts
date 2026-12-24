import * as THREE from 'three';
import { random } from '../stones';
import { noise3 } from './kit';

/** A tunnel bored through clay, seen end on. Iron rings for the Tube, brick for a buried river. */
export function tunnel(kind: 'iron' | 'brick', uTime: THREE.IUniform): THREE.Group {
  const g = new THREE.Group(), R = 3.1, Y = 4.7, len = 70, bend = (z: number) => Math.pow(-z / len, 2) * 16;
  const geo = new THREE.CylinderGeometry(R, R, len, 72, 140, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, -len / 2 - 0.6);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend(p.getZ(i)));
  geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ side: THREE.BackSide, roughness: kind === 'iron' ? 0.55 : 0.8, metalness: kind === 'iron' ? 0.35 : 0 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vT; varying float vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = uv; vD = -position.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT; varying float vD; ${noise3}`).replace('#include <color_fragment>', kind === 'iron' ? `#include <color_fragment>
 float ring = fract(vD/1.05), seg = fract(vT.x*7.+floor(vD/1.05)*.07), a = min(ring,1.-ring)*1.05, b = min(seg,1.-seg)*2.8; float rib = smoothstep(.09,.05,min(a,b));
 vec2 bolt = vec2(fract(vT.x*42.)-.5, (a-.17)*3.4); float bo = smoothstep(.16,.1,length(bolt)); float grime = fb(vec2(vT.x*40.,vD*1.2));
 diffuseColor.rgb = mix(vec3(.17,.16,.145),vec3(.34,.31,.27),grime); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36,.2,.1), smoothstep(.55,.8,fb(vec2(vT.x*14.,vD*.7)))*.6); diffuseColor.rgb *= mix(.55,1.35,max(rib,bo)); ` : `#include <color_fragment>
 vec2 q = vec2(vT.x*62., vD*1.9); float row = floor(q.x); q.y += mod(row,2.)*.5; vec2 f = fract(q); float mortar = 1.-smoothstep(.0,.09,min(min(f.x,1.-f.x),min(f.y,1.-f.y)*2.)); float id = hs(vec2(row,floor(q.y)));
 diffuseColor.rgb = mix(vec3(.3,.13,.08),vec3(.52,.27,.17),id); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.38,.32), mortar); float wet = smoothstep(.36,.62,abs(vT.x-.5)*0.+fb(vec2(vT.x*20.,vD*.4))); diffuseColor.rgb *= mix(.55,1.1,wet); `);
  };
  m.customProgramCacheKey = () => `tunnel-${kind}`;
  const tube = new THREE.Mesh(geo, m); tube.position.y = Y; g.add(tube);
  // The clay it was cut through.
  const face = new THREE.Shape(); face.moveTo(-40, -8); face.lineTo(40, -8); face.lineTo(40, 24); face.lineTo(-40, 24); const hole = new THREE.Path(); hole.absarc(0, Y, R + 0.02, 0, Math.PI * 2, true); face.holes.push(hole);
  const clay = new THREE.MeshStandardMaterial({ color: 0x33454f, roughness: 0.75 });
  clay.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vC; ${noise3} float cl(vec2 p){ return fb(p*vec2(.8,2.2)+fb(p)*1.5)+.4*fb(p*5.); }`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat k0 = cl(vC); diffuseColor.rgb *= .5+.75*k0;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - vec3(cl(vC+vec2(.03,0.))-k0, cl(vC+vec2(0.,.03))-k0, 0.)*14.);'); };
  const cut = new THREE.Mesh(new THREE.ShapeGeometry(face, 72), clay); cut.position.z = -0.6; g.add(cut);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.08, 0.13, 10, 90), new THREE.MeshStandardMaterial({ color: kind === 'iron' ? 0x4a4641 : 0x7a4230, roughness: 0.6, metalness: kind === 'iron' ? 0.4 : 0 })); rim.position.set(0, Y, -0.55); g.add(rim);
  if (kind === 'iron') {
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcbd, roughness: 0.25, metalness: 0.9 }), bed = new THREE.MeshStandardMaterial({ color: 0x3b3733, roughness: 1 }), wood = new THREE.MeshStandardMaterial({ color: 0x54483c, roughness: 0.9 });
    const strip = (x: number, y: number, w: number, h: number, mat: THREE.Material) => { const b = new THREE.BoxGeometry(w, h, len, 1, 1, 100); b.translate(x, Y + y, -len / 2 - 0.6); const q = b.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + bend(q.getZ(i))); b.computeVertexNormals(); g.add(new THREE.Mesh(b, mat)); };
    strip(0, -2.72, 3.4, 0.5, bed); for (const x of [-0.86, 0.86]) strip(x, -2.28, 0.1, 0.2, steel); strip(0, -2.3, 0.14, 0.18, steel); strip(-1.3, -2.26, 0.12, 0.16, steel);
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.12, 0.34), wood, 90), mm = new THREE.Matrix4(); for (let i = 0; i < 90; i++) { const z = -1 - i * 0.77; sl.setMatrixAt(i, mm.makeTranslation(bend(z), Y - 2.43, z)); } sl.frustumCulled = false; g.add(sl);
  } else {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.9, len, 1, 100), new THREE.ShaderMaterial({ uniforms: { uTime }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uTime; ${noise3} void main(){ float n=fb(vec2(vP.x*1.4,vP.y*.5+uTime*.7)), f=fb(vec2(vP.x*5.,vP.y*1.3+uTime*1.5)); float d=smoothstep(-35.,35.,vP.y); vec3 c=mix(vec3(.03,.03,.022),vec3(.5,.36,.2),smoothstep(.52,.78,n*.6+f*.45)*(.25+d)); gl_FragColor=vec4(c,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    const wp = water.geometry.attributes.position; for (let i = 0; i < wp.count; i++) wp.setX(i, wp.getX(i) + bend(-(35 + wp.getY(i)))); const cutWater = new THREE.Shape(), a0 = Math.asin(1.75 / R); cutWater.absarc(0, Y, R, Math.PI + a0, Math.PI * 2 - a0, false); const front = new THREE.Mesh(new THREE.ShapeGeometry(cutWater, 40), new THREE.MeshBasicMaterial({ color: 0x15160f })); front.position.z = -0.58; g.add(front);
    water.rotation.x = -Math.PI / 2; water.position.set(0, Y - 1.75, -len / 2 - 0.6); g.add(water);
  }
  return g;
}

/** A plain Roman floor of red tile cubes, and the stub of a wall with its bands of tile. */
export function romanFloor(seed: number): THREE.Group {
  const g = new THREE.Group(), rnd = random(seed);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vF; ${noise3}`).replace('#include <color_fragment>', `#include <color_fragment>
 vec2 q = vF*5.+vec2(ns(vF*2.),ns(vF*2.+9.))*.35, i=floor(q), f=fract(q); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)), id=hs(i); float d=max(abs(vF.x),abs(vF.y+1.)*1.1); float band=step(3.1,d)*step(d,3.5)+step(3.9,d)*step(d,4.1);
 vec3 red=mix(vec3(.42,.16,.09),vec3(.6,.27,.16),id), pale=mix(vec3(.66,.6,.48),vec3(.82,.76,.63),id), slate=mix(vec3(.17,.18,.19),vec3(.27,.28,.29),id); vec3 c = d<3.1 ? (mod(i.x+i.y,8.)<1. || mod(i.x-i.y,8.)<1. ? slate : pale) : mix(red, slate, band);
 float lost=smoothstep(.6,.66,fb(vF*.42+3.)+.12*fb(vF*3.)); c=mix(c, vec3(.2,.14,.09)*(.6+.8*fb(vF*4.)), lost); diffuseColor.rgb = c*mix(.35,1.,max(smoothstep(.02,.12,e),lost));`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), m); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.02, -13); floor.receiveShadow = true; g.add(floor);
  const stone = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 900), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); let n = 0;
  const wall = (x0: number, z0: number, dx: number, dz: number, length: number, top: (t: number) => number) => {
    for (let y = 0, row = 0; y < 4 && n < 890; row++) { const tile = row % 6 > 3, h = tile ? 0.12 : 0.34; for (let t = (row % 2) * 0.3; t < length && n < 890;) { const w = tile ? 0.62 : 0.4 + rnd() * 0.4; if (y < top(t / length)) { stone.setMatrixAt(n, mm.compose(new THREE.Vector3(x0 + dx * (t + w / 2) + (rnd() - 0.5) * 0.05, y + h / 2, z0 + dz * (t + w / 2) + (rnd() - 0.5) * 0.05), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dz ? Math.PI / 2 : 0), new THREE.Vector3(w - 0.04, h - 0.03, 0.85 + rnd() * 0.08))); stone.setColorAt(n++, c.set(tile ? [0x9c4a30, 0xa9573a][Math.floor(rnd() * 2)] : [0x9a9079, 0x857c69, 0xaaa189][Math.floor(rnd() * 3)])); } t += w; } y += h; }
  };
  wall(-7.5, -13.5, 1, 0, 15, t => 2.7 + Math.sin(t * 9) * 0.5 - (t > 0.55 ? (t - 0.55) * 5 : 0)); wall(-5.6, -13, 0, 1, 9, t => 2.4 - t * 2.2);
  for (const [x, z, w, d, h] of [[0, -13.5, 14, 0.7, 1.9], [-5.6, -9.4, 0.7, 7, 0.9]]) { const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0x6d6350, roughness: 1 })); core.position.set(x, h / 2, z); g.add(core); }
  stone.count = n; stone.castShadow = stone.receiveShadow = true; stone.frustumCulled = false; g.add(stone);
  return g;
}
