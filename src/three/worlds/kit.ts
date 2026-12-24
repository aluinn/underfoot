import * as THREE from 'three';
import type { Rock, Surface } from '@/lib/engine/types';
import { random } from '../stones';

export interface WorldContext { young: number; old: number; latitude: number | null; life: Set<string>; width: number; seed: number; detail: number; motion: boolean; rock: Rock | null; surface: Surface | null }
export interface World { scene: THREE.Scene; update(time: number, eye: number): void; dispose(): void }

export const noise3 = /* glsl */ `
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+7.1; a*=.5; } return s; }`;

export function jsNoise(seed: number) {
  const h = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 17.3) * 43758.5453; return s - Math.floor(s); };
  const n = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  const f = (x: number, y: number, o = 4) => { let s = 0, a = 0.5, t = 0; for (let k = 0; k < o; k++) { s += a * n(x, y); t += a; x = x * 2.03 + 5.2; y = y * 2.03 + 1.3; a *= 0.5; } return s / t; };
  return { n, f };
}

export interface SkyLook { top: number; mid: number; low: number; sun?: [x: number, y: number, size: number, strength: number]; sunColor?: number; cloud?: number; cloudColor?: number }

/** A painted backdrop, like the curved wall behind a museum diorama. */
export function sky(look: SkyLook, uTime: THREE.IUniform): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    depthWrite: false, fog: false,
    uniforms: { uTime, uTop: { value: new THREE.Color(look.top) }, uMid: { value: new THREE.Color(look.mid) }, uLow: { value: new THREE.Color(look.low) }, uSun: { value: new THREE.Vector4(...(look.sun ?? [0, 0, 1, 0])) }, uSunC: { value: new THREE.Color(look.sunColor ?? 0xffffff) }, uCloud: { value: look.cloud ?? 0 }, uCloudC: { value: new THREE.Color(look.cloudColor ?? 0xffffff) }, uEye: { value: 5 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime, uCloud, uEye; uniform vec3 uTop,uMid,uLow,uSunC,uCloudC; uniform vec4 uSun; ${noise3}
void main(){ float y = (vW.y-uEye)/52.; vec2 q = vec2(vW.x/52., y);
 vec3 c = mix(uLow,uMid,smoothstep(0.,.22,y)); c = mix(c,uTop,smoothstep(.15,.85,y));
 float d = distance(q,uSun.xy); c += uSunC*uSun.w*(exp(-d*d/(uSun.z*uSun.z))*.9 + .28*exp(-d*3.2));
 if(uCloud>0.){ vec2 k = vec2(q.x*2.4/(.25+max(y,0.)), 1.6/(.16+max(y,0.)))+uTime*.006; float f = fb(k*.9)+.35*fb(k*2.7)-.18; float a = smoothstep(.62-uCloud*.36,.95-uCloud*.2,f)*smoothstep(0.,.16,y); c = mix(c,uCloudC*(.72+.45*smoothstep(.5,1.1,f)),a*.85); }
 gl_FragColor = vec4(c,1.); #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`.replace('gl_FragColor = vec4(c,1.); #include', 'gl_FragColor = vec4(c,1.);\n #include'),
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 220), m);
  mesh.position.set(0, 20, -95); mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

export interface GroundLook { a: number; b: number; c: number; height: (x: number, z: number) => number; rough?: number; pattern?: 'ripples' | 'cracks' | 'polygons' | 'plain' | 'lava' | 'caustics' | 'dunes'; scale?: number; fine?: boolean }

export function ground(look: GroundLook, uTime: THREE.IUniform, detail: number): THREE.Mesh {
  const k = look.fine ? 1.9 : 1, sx = Math.round((detail > 2 ? 150 : 90) * k), sz = Math.round((detail > 2 ? 110 : 70) * k);
  const g = new THREE.PlaneGeometry(1, 1, sx, sz), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 + p.getY(i), z = 0.05 - (Math.pow(v, 2.1) * 95), x = p.getX(i) * (26 - z * 2.2);
    p.setXYZ(i, x, look.height(x, z) * THREE.MathUtils.smoothstep(-z, 0, 2.5), z);
    if (v < 1e-4) p.setXYZ(i, x, -5, 0.05); // the cut face, so no sky shows under the turf
  }
  g.computeVertexNormals();
  const kinds = { ripples: 1, cracks: 2, polygons: 3, plain: 0, lava: 4, caustics: 5, dunes: 6 };
  const m = new THREE.MeshStandardMaterial({ roughness: look.rough ?? 0.95 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime, uA: { value: new THREE.Color(look.a) }, uB: { value: new THREE.Color(look.b) }, uC: { value: new THREE.Color(look.c) }, uKind: { value: kinds[look.pattern ?? 'plain'] }, uScale: { value: look.scale ?? 1 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vG; uniform float uTime,uKind,uScale; uniform vec3 uA,uB,uC; ${noise3}
vec3 vr(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9.,b=9.,k=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float r=hs(i+g); float d=length(g+vec2(r,hs(i+g+r+3.1))-f); if(d<a){b=a;a=d;k=r;}else if(d<b)b=d; } return vec3(a,b,k); }
float relief(vec2 q){ q*=uScale; if(uKind==6.) return .5+.09*sin(q.y*11.+q.x*2.+fb(q*.7)*10.)+.05*fb(q*9.); float h = fb(q*1.4)*.5+fb(q*6.)*.12;
 if(uKind==1.||uKind==5.) h += .16*(.5+.5*sin(q.y*7.+fb(q*.8)*9.+q.x*.7)); if(uKind==2.||uKind==3.) { vec3 v=vr(q*(uKind==3.?.55:1.1)+fb(q)*.4); h += .3*smoothstep(0.,.09,v.y-v.x); } if(uKind==4.){ vec3 v=vr(q*.8+fb(q)*.7); h += .5*smoothstep(0.,.3,v.y-v.x)+.1*sin(q.x*9.+fb(q*2.)*12.); } return h; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 vec2 gq = vG.xz; float gf = fb(gq*uScale*1.3), gr = relief(gq), fade = uKind==6. ? smoothstep(20.,3.,-vG.z) : smoothstep(46.,4.,-vG.z);
 diffuseColor.rgb = mix(uA,uB,smoothstep(.25,.7,gf)); diffuseColor.rgb = mix(diffuseColor.rgb,uC,smoothstep(.55,.8,fb(gq*uScale*.45+9.))*.7);
 diffuseColor.rgb *= mix(1., .55+.75*gr, fade); diffuseColor.rgb *= .9+.2*ns(gq*uScale*22.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 { float e = .03; float h0 = gr; vec2 dh = vec2(relief(gq+vec2(e,0.))-h0, relief(gq+vec2(0.,e))-h0)/e*.42*fade; normal = normalize(normal - (viewMatrix*vec4(dh.x,0.,dh.y,0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `
 if(uKind==4.){ vec2 q=gq*uScale; vec3 v=vr(q*.8+fb(q)*.7); float far = smoothstep(4.,30.,-vG.z), k = smoothstep(mix(.09,.14,far),0.,v.y-v.x)*smoothstep(.52,.7,fb(q*.42+3.))*mix(1.,.55,far); k = max(k, smoothstep(.62,.72,fb(q*vec2(.5,.16)+uTime*.01+20.))*(.55+.45*fb(q*3.-uTime*.05))); totalEmissiveRadiance += mix(vec3(3.2,.42,.03),vec3(6.,1.7,.25),k)*k*(.8+.2*sin(uTime*.9+v.z*20.)); }
 if(uKind==5.){ vec2 q=gq*.7; float a = abs(sin(q.x*1.7+fb(q+uTime*.10)*6.)+sin(q.y*1.9+fb(q*1.2-uTime*.12)*6.)); totalEmissiveRadiance += diffuseColor.rgb*pow(max(0.,1.-a*.75),4.)*1.5*fade; }`);
  };
  m.customProgramCacheKey = () => 'ground';
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

/** Still or moving water, mirroring the sky's colours. */
export function water(y: number, deep: number, shine: number, uTime: THREE.IUniform, choppy = 1): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uDeep: { value: new THREE.Color(deep) }, uShine: { value: new THREE.Color(shine) }, uChop: { value: choppy } }]),
    vertexShader: `varying vec3 vW;
${THREE.ShaderChunk.fog_pars_vertex}
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
${THREE.ShaderChunk.fog_vertex}
}`,
    fragmentShader: `varying vec3 vW; uniform float uTime,uChop; uniform vec3 uDeep,uShine; ${noise3}
${THREE.ShaderChunk.fog_pars_fragment}
void main(){ vec3 v = normalize(cameraPosition-vW); vec2 q=vW.xz*vec2(1.,2.2); float a=fb(q*.7+uTime*.12), b=fb(q*1.9-uTime*.17+a);
 vec3 n = normalize(vec3((a-.5)*.5*uChop,1.,(b-.5)*.6*uChop)); float f = pow(1.-max(0.,dot(n,v)),3.2);
 float gl = pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.35,.32,-.9)))),60.);
 vec3 c = mix(uDeep,uShine,clamp(f*1.1+.08,0.,1.)); c += uShine*gl*1.6; c *= .92+.2*b;
 gl_FragColor = vec4(c, mix(.72,.98,f));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`,
  });
  m.uniforms.uTime = uTime;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(320, 95), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, y, -47.6); mesh.renderOrder = 1;
  return mesh;
}

/** Drifting specks: marine snow, ash, snowflakes, spores. */
export function motes(count: number, color: number, size: number, box: [number, number, number], fall: number, uTime: THREE.IUniform, opts: { sway?: number; glow?: boolean; opacity?: number } = {}): THREE.Points {
  const rnd = random(count + color), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, () => rnd()), 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: opts.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime, uC: { value: new THREE.Color(color) }, uBox: { value: new THREE.Vector3(...box) }, uFall: { value: fall }, uSway: { value: opts.sway ?? 0.4 }, uSize: { value: size }, uO: { value: opts.opacity ?? 0.8 } },
    vertexShader: `uniform float uTime,uFall,uSway,uSize; uniform vec3 uBox; varying float vA; void main(){ vec3 p=position; float k=fract(p.x*7.3+p.z*3.1);
 p.y = fract(p.y - uTime*uFall*(.5+k)); p.x = fract(p.x + sin(uTime*.2+k*20.)*uSway*.02); vec3 w=vec3((p.x-.5)*uBox.x, p.y*uBox.y, -p.z*uBox.z+.4);
 vA = smoothstep(0.,.08,p.y)*smoothstep(1.,.9,p.y); vec4 mv=modelViewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uSize*(.5+k)*320./-mv.z; }`,
    fragmentShader: 'uniform vec3 uC; uniform float uO; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uC, smoothstep(.5,.05,d)*vA*uO); \n #include <colorspace_fragment>\n}',
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5;
  return pts;
}

export function instances(g: THREE.BufferGeometry, m: THREE.Material, places: { p: [number, number, number]; s: number | [number, number, number]; r?: number; tilt?: number; tint?: number }[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(g, m, places.length), mat = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  places.forEach((o, i) => {
    q.setFromEuler(new THREE.Euler(o.tilt ?? 0, o.r ?? 0, (o.tilt ?? 0) * 0.6));
    const s = Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    mesh.setMatrixAt(i, mat.compose(new THREE.Vector3(...o.p), q, new THREE.Vector3(...s)));
    mesh.setColorAt(i, c.setScalar(o.tint ?? 1));
  });
  mesh.castShadow = true; mesh.frustumCulled = false;
  return mesh;
}
