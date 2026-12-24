import type { Rock } from '@/lib/engine/types';

/**
 * Each family fills c (colour), h (relief 0–1), r (roughness), m (metal), g (glow).
 * p runs 0–8 across one tile, and one tile covers 8 world units.
 */
const families = {
  chalk: `
    float b = fbm(p*vec2(1.,1.5), vec2(8.,12.), 6), fine = fbm(p*8., vec2(64.), 4);
    float bed = vn(vec2(p.x*.5, p.y*3.+b*.8), vec2(4.,24.));
    vec3 v = vor(p*.5+vec2(b,vn(p*3.,vec2(24.)))*.16, vec2(4.), .95);
    float j = mix(1., crack(v, .012), smoothstep(.35,.6,fbm(p+11.,vec2(8.),3)));
    float scrape = fbm(vec2(p.x*2.+p.y*1., p.y*14.), vec2(16.,112.), 3);
    h = .5 + (b-.5)*.55 + (fine-.5)*.22 + (scrape-.5)*.12 - (1.-j)*.16;
    c = mix(uA, uB, smoothstep(.3,.75,b)); c = mix(c, uC, smoothstep(.72,.9,bed)*.4);
    c *= mix(.86, 1., j); c *= .94 + .1*fine;
    r = .92;`,
  clay: `
    float b = fbm(p, vec2(8.), 5), fine = fbm(p*vec2(6.,10.), vec2(48.,80.), 4);
    vec2 w = p*.5+vec2(fbm(p, vec2(8.),3), b)*.95;
    vec3 v = vor(w, vec2(4.), 1.), v2 = vor(w*3.+4., vec2(12.), 1.);
    float j = crack(v,.022), j2 = mix(1., crack(v2,.02), smoothstep(.45,.6,fbm(p+4.,vec2(8.),3)));
    float smear = fbm(vec2(p.x*1.+p.y*.5, p.y*5.+b*4.), vec2(8.,40.), 4), lam = vn(vec2(p.x*.5,p.y*5.+b*2.), vec2(4.,40.));
    float fold = abs(fbm(p*vec2(1.,2.)+b*1.6, vec2(8.,16.), 4)-.5)*2.;
    h = .5 + (b-.5)*.75 + (smear-.5)*.34 - fold*.18 + (v.z-.5)*.16 + (fine-.5)*.05 - (1.-j)*.16 - (1.-j2)*.05;
    c = mix(uA, uB, clamp(b*.7+smear*.5+(v.z-.5)*.2,0.,1.)); c = mix(c, uC, (1.-smoothstep(0.,.09,v.y-v.x))*.35*smoothstep(.45,.7,fbm(p+9.,vec2(8.),3)));
    c *= .9+.16*lam; c *= mix(.6,1.,j);
    r = mix(.2, .62, smoothstep(.3,.68, smear*.7+b*.4));`,
  laminated: `
    float b = fbm(p, vec2(8.), 5), warp = fbm(vec2(p.x*.5,p.y*1.), vec2(4.,8.), 3);
    float y = p.y*6. + warp*2.2;
    float l1 = vn(vec2(p.x*.75, y), vec2(6.,48.)), l2 = vn(vec2(p.x*2., y*4.), vec2(16.,192.));
    float step1 = smoothstep(.42,.5,l1), chip = vor(vec2(p.x*2., y*.5), vec2(16.,24.), 1.).z;
    float fine = fbm(p*vec2(6.,24.), vec2(48.,192.), 3);
    h = .3 + step1*.3 + l2*.2 + chip*.16 + (fine-.5)*.12;
    c = mix(uA, uB, l1*.7+l2*.3); c = mix(c, uC, smoothstep(.7,.86,vn(vec2(p.x*.5,y*.5),vec2(4.,24.)))*.7);
    c *= .75 + .4*h; r = .78 - .2*step1*fine;`,
  crossbed: `
    // uD: 0 is soft bedded sand, 1 is hard cross-bedded rock
    float warp = fbm(p*.5, vec2(4.), 3), b = fbm(p, vec2(8.), 5);
    float y = p.y*.75 + (warp-.5)*mix(2.6,.7,uD) + .32*sin(p.y*1.5707963+1.) + (b-.5)*.25, set = floor(y), fy = fract(y), sd = mod(set,6.);
    float ang = mix(.25,.8,h21(vec2(sd,3.))) * (h21(vec2(sd,9.))>.3?1.:-1.), curve = pow(fy, 1.7);
    float k = floor(3.+3.*h21(vec2(sd,5.)));
    float tilt = (p.x + ang*curve*3.)*k;
    float lam = fbm(vec2(tilt, sd*7.+fy*.6), vec2(8.*k, 64.), 3), lam2 = vn(vec2(tilt*4., sd*5.), vec2(32.*k, 64.));
    float flat1 = fbm(vec2(p.x*.5, p.y*7.+b*4.), vec2(4.,56.), 4);
    lam = mix(flat1, lam, uD); lam2 = mix(flat1, lam2, uD*.8+.1);
    float grain = vn(p*40., vec2(320.)), gr2 = fbm(p*10., vec2(80.), 4);
    float seam = mix(1., smoothstep(0.,.05+.05*b,fy), uD*smoothstep(.35,.6,vn(vec2(p.x*.75+sd,sd),vec2(6.,8.))));
    vec3 bu = vor(p*1.5+b, vec2(12.), 1.); float burrow = smoothstep(.2,.1,bu.x)*step(.72,bu.z)*(1.-uD);
    h = .44 + (lam-.5)*.42 + (lam2-.5)*.1*uD + (gr2-.5)*.24 + (grain-.5)*.07 + (b-.5)*.5 - (1.-seam)*.13 - burrow*.12;
    c = mix(uA, uB, clamp(lam*.9+lam2*.25-.08,0.,1.)); c = mix(c, uC, max(smoothstep(.56,.75,fbm(vec2(p.x*.5,y*2.),vec2(4.,12.),3))*.5, burrow*.6));
    c *= .8+.34*grain*gr2+.22*b; c *= mix(.78,1.,seam);
    r = .92;`,
  granular: `
    float b = fbm(p, vec2(8.), 5), f1 = fbm(p*7., vec2(56.), 5), grain = vn(p*36., vec2(288.));
    vec3 v = vor(p*4.+b, vec2(32.), 1.), v2 = vor(p*11.+f1, vec2(88.), 1.);
    float clod = 1.-smoothstep(.0,.62,v.x), peb = (1.-smoothstep(.1,.5,v2.x))*step(.72,v2.z);
    float lay = vn(vec2(p.x*.5, p.y*4.+b*2.), vec2(4.,32.));
    h = .35 + clod*.28*uD + (f1-.5)*.4 + (grain-.5)*.12 + peb*.22 + (b-.5)*.3;
    c = mix(uA, uB, f1*.7+lay*.4); c = mix(c, uC, max(peb*.8, smoothstep(.62,.85,lay)*.35));
    c *= .7 + .5*h; c *= .9+.2*grain; r = .95;`,
  blocky: `
    // Beds of uneven thickness, split by thin partings; upright joints are few, short and never line up like bricks.
    float b = fbm(p, vec2(8.), 5), f1 = fbm(p*6., vec2(48.), 5), f2 = fbm(p*2., vec2(16.), 4);
    float y = p.y + .38*sin(p.y*1.5707963+.6) + .22*sin(p.y*3.1415927+2.) + (b-.5)*.5 + (f1-.5)*.07, row = floor(y), fy = fract(y), rid = mod(row,8.);
    float part = smoothstep(.0,.035+.05*vn(vec2(p.x*.75,rid),vec2(6.,8.)), min(fy,1.-fy)); part = mix(1., part, smoothstep(.22,.5,vn(vec2(p.x*.5+rid,rid),vec2(4.,8.))));
    float wx = p.x*.5 + h21(vec2(rid,1.))*4. + (f2-.5)*.5 + (f1-.5)*.05, cell = mod(floor(wx),4.), fx = fract(wx);
    float keep = step(.45,h21(vec2(cell,rid+3.))), jx = mix(1., smoothstep(.004,.018,min(fx,1.-fx)), keep*smoothstep(.0,.25,fy));
    float seam = smoothstep(.0,.03,abs(fract(y*3.+(f1-.5)*.5)-.5)); seam = mix(1.,seam,.35*smoothstep(.5,.7,f2));
    vec3 s = vor(p*7., vec2(56.), 1.); float shell = smoothstep(.05,.0,abs(s.x-.3))*step(.86,s.z);
    float pit = smoothstep(.6,.72,fbm(p*5.+20., vec2(40.), 3)), lay = h21(vec2(rid,7.));
    h = .3 + part*.2 + (jx-1.)*.16 + lay*.2 + (f1-.5)*.34 + (f2-.5)*.3 - pit*.12 + shell*.08 - (1.-seam)*.08;
    c = mix(uA, uB, clamp(f1*.55+lay*.35+f2*.25,0.,1.)); c = mix(c, uC, max(shell*.6, smoothstep(.55,.8,b)*.35));
    c = mix(c, c*vec3(.86,.72,.55), smoothstep(.52,.74,fbm(vec2(p.x,p.y*.5)+5.,vec2(8.,4.),4))*.55);
    c *= mix(.5,1.,part)*mix(.55,1.,jx); c *= .82+.3*f1;
    r = .84;`,
  basalt: `
    // Straight cooling columns: each shows a flat front and two turned sides.
    float b = fbm(p, vec2(8.), 5), f1 = fbm(p*7., vec2(56.), 5);
    float wx = p.x*1.25 + (fbm(vec2(p.x,p.y*.25), vec2(8.,2.), 2)-.5)*.42 + (f1-.5)*.02;
    float col = floor(wx), fx = fract(wx), id = h21(vec2(mod(col,10.),2.)), id2 = h21(vec2(mod(col,10.),5.));
    float l = .18+.14*id, r0 = .18+.14*id2, prof = min(1., min(fx/l, (1.-fx)/r0));
    float y = p.y*.5 + id*4., fy = fract(y + (1.-prof)*.035), jh = smoothstep(0.,.014,min(fy,1.-fy)+(f1-.5)*.012);
    float jv = smoothstep(0.,.05,min(fx,1.-fx)+(f1-.5)*.03);
    vec3 v = vor(p*9., vec2(72.), 1.); float ves = smoothstep(.2,.1,v.x)*step(.8,v.z);
    h = .12 + prof*.44*jv + (jh-1.)*.12 + (f1-.5)*.14 + id2*.18 - ves*.07;
    c = mix(uA, uB, f1*.6+id*.35+.1); c = mix(c, uC, smoothstep(.62,.8,b)*.3); c *= mix(.22,1.,jv)*mix(.55,1.,jh);
    r = .72;`,
  crystal: `
    float b = fbm(p, vec2(8.), 4);
    vec3 v = vor(p*uD, vec2(8.*uD), 1.), v2 = vor(p*uD*2.+3., vec2(16.*uD), 1.);
    float f1 = fbm(p*12., vec2(96.), 3), e = crack(v,.12);
    float facet = v.z, k = step(.62,fract(v.z*7.3));
    c = mix(uA, uB, facet); c = mix(c, uC, k*.85); c = mix(c, mix(uA,uC,v2.z), step(.8,v2.z)*.5);
    c *= .72+.5*f1; c *= mix(.62,1.,e);
    h = .4 + (facet-.5)*.4*e + (v2.z-.5)*.1 + (b-.5)*.3 + (f1-.5)*.1;
    r = mix(.25,.75,fract(v.z*13.7)); g = uGlow*(1.-e)*(.5+b);`,
  banded: `
    float b = fbm(p*vec2(.5,.5), vec2(4.), 4), f1 = fbm(p*6., vec2(48.), 4);
    float y = p.y*2. + sin(p.x*.785398*2.+b*5.)*.55 + b*3.6;
    float band = vn(vec2(p.x*.5, y*2.), vec2(4.,32.)), thin = vn(vec2(p.x, y*9.), vec2(8.,144.));
    float vein = smoothstep(.05,.0,abs(fbm(p+30.,vec2(8.),4)-.5)-.004);
    h = .4+(band-.5)*.3+(thin-.5)*.16+(f1-.5)*.26+vein*.08;
    c = mix(uA,uB,smoothstep(.3,.7,band)); c = mix(c,uC,smoothstep(.6,.8,thin)*.5); c = mix(c, vec3(.86,.84,.8), vein*.7);
    c *= .75+.4*f1; r = mix(.42,.8,f1); g = uGlow*smoothstep(.6,.2,h);`,
  coal: `
    float b = fbm(p, vec2(8.),4), f1 = fbm(p*6., vec2(48.),4);
    float y = p.y*3.+b*.6; float fx = fract(p.x*2.+floor(y)*.37+b*.5), fy = fract(y);
    float id = h21(vec2(mod(floor(p.x*2.+floor(y)*.37+b*.5),16.), mod(floor(y),24.)));
    float j = smoothstep(0.,.07,min(min(fx,1.-fx),min(fy,1.-fy)*1.4));
    h = .3+id*.35*j+(f1-.5)*.14; c = mix(uA,uB,id*.6+f1*.3); c *= mix(.3,1.,j);
    r = mix(.16,.62,step(.45,h21(vec2(mod(floor(y),24.),4.))))+f1*.12;`,
  pillow: `
    float b = fbm(p, vec2(8.),4), f1 = fbm(p*8., vec2(64.),4);
    vec3 v = vor(p*vec2(1.,1.5)+b*.4, vec2(8.,12.), .75); float d = clamp(v.y-v.x,0.,1.);
    float dome = smoothstep(0.,.6,d); vec3 q = vor(p*8.,vec2(64.),1.);
    h = .05+dome*.75+(f1-.5)*.14; c = mix(uB,uA,smoothstep(.0,.25,d)); c = mix(c,uC,smoothstep(.12,.0,d)); c *= .6+.55*f1+.2*v.z;
    r = mix(.25,.85,smoothstep(0.,.3,d));`,
  iron: `
    vec3 v = vor(p*1.5, vec2(12.), .95); float f1 = fbm(p*vec2(3.,20.), vec2(24.,160.),4), e = crack(v,.05);
    float hatch = vn(vec2(dot(p,vec2(cos(v.z*6.),sin(v.z*6.)))*14.,v.z*40.), vec2(512.));
    h = .4+(v.z-.5)*.45*e+(hatch-.5)*.08; c = mix(uA,uB,v.z*.7+hatch*.3); r = .22+.25*hatch; m = 1.; g = uGlow*(.3+.7*(1.-e)+.3*v.z);`,
  flow: `
    float a = fbm(p*.5, vec2(4.),4), b = fbm(p*vec2(1.,1.)+a*3., vec2(8.),5), d = fbm(p*1.+vec2(b,a)*2.4, vec2(8.),5);
    h = d; c = mix(uA,uB,smoothstep(.3,.7,d)); r = .3; g = uGlow*smoothstep(.36,.78,d*.7+b*.35);`,
  fog: `
    float b = fbm(p, vec2(8.),4); h = .5+(b-.5)*.1; c = mix(uA,uB,b); r = 1.;`,
} as const;

export type Family = keyof typeof families;
export const familySource = (f: Family) => families[f];

export interface Look {
  family: Family; a: number; b: number; c: number; d?: number; glow?: number; glowColor?: number;
  /** How far the relief stands out from the wall, in world units. */
  relief: number; stones?: 'flint-bands' | 'gravel' | 'boulders' | 'rubble' | 'clasts';
  /** One flat colour for the small core strip. */
  chip: string;
}

export const looks: Record<Rock, Look> = {
  chalk: { family: 'chalk', a: 0xd9d4c6, b: 0xf6f3ea, c: 0xb9b6aa, relief: 0.3, stones: 'flint-bands', chip: '#ece8dc' },
  clay: { family: 'clay', a: 0x2b3d4a, b: 0x6b8493, c: 0x8a6a45, relief: 0.5, chip: '#566d7b' },
  silt: { family: 'granular', a: 0x4d4334, b: 0x7b6c54, c: 0x958264, d: 0.4, relief: 0.2, chip: '#6d6049' },
  sand: { family: 'crossbed', a: 0xa88550, b: 0xdcc48f, c: 0x8d6a3c, d: 0.12, relief: 0.34, chip: '#c9aa70' },
  gravel: { family: 'granular', a: 0x7a5630, b: 0xa77c49, c: 0xc6a476, d: 0.8, relief: 0.3, stones: 'gravel', chip: '#b0834c' },
  till: { family: 'granular', a: 0x453c35, b: 0x6e6155, c: 0x8b8177, d: 1, relief: 0.32, stones: 'boulders', chip: '#675a4e' },
  soil: { family: 'granular', a: 0x241a12, b: 0x4a3625, c: 0x6d5339, d: 1.3, relief: 0.4, chip: '#3a2a1d' },
  peat: { family: 'laminated', a: 0x17110c, b: 0x3a291a, c: 0x5a4026, relief: 0.3, chip: '#2a1d13' },
  'made-ground': { family: 'granular', a: 0x3d352d, b: 0x675a4b, c: 0x8d7f6d, d: 1.2, relief: 0.36, stones: 'rubble', chip: '#6b5a4b' },
  limestone: { family: 'blocky', a: 0x8f8a7b, b: 0xc7bfa9, c: 0xddd5bf, relief: 0.4, chip: '#b8b09b' },
  dolomite: { family: 'blocky', a: 0x8d7a66, b: 0xc0a98d, c: 0xd6c4a8, relief: 0.4, chip: '#b19b80' },
  sandstone: { family: 'crossbed', a: 0x9a7c55, b: 0xcfb285, c: 0x7c5a38, relief: 0.32, chip: '#bd9f72' },
  'red-sandstone': { family: 'crossbed', a: 0x7e2f1c, b: 0xbd6038, c: 0x521c12, relief: 0.34, chip: '#a4492b' },
  greensand: { family: 'crossbed', a: 0x3f5140, b: 0x8d9a78, c: 0x26352a, d: 0, relief: 0.42, chip: '#6d7a58' },
  mudstone: { family: 'laminated', a: 0x37363a, b: 0x605d5c, c: 0x7f7668, relief: 0.34, chip: '#514f50' },
  shale: { family: 'laminated', a: 0x2b2a2f, b: 0x534e52, c: 0x7a5f4a, relief: 0.4, chip: '#454247' },
  siltstone: { family: 'laminated', a: 0x5c5044, b: 0x8d7d69, c: 0xa8967c, relief: 0.32, chip: '#7c6d5b' },
  conglomerate: { family: 'granular', a: 0x6b4a36, b: 0x94694b, c: 0xb99577, d: 0.8, relief: 0.3, stones: 'clasts', chip: '#92694d' },
  coal: { family: 'coal', a: 0x0b0b0d, b: 0x2a2a2f, c: 0x000000, relief: 0.3, chip: '#17171a' },
  evaporite: { family: 'crystal', a: 0xd8b6a4, b: 0xf1e7df, c: 0xc98f78, d: 2, relief: 0.3, chip: '#e2c9bb' },
  laterite: { family: 'granular', a: 0x68240f, b: 0xa04522, c: 0xb8743c, d: 0.9, relief: 0.28, chip: '#a63f20' },
  basalt: { family: 'basalt', a: 0x25282c, b: 0x51565b, c: 0x7b5a41, relief: 0.6, chip: '#3d4146' },
  rhyolite: { family: 'banded', a: 0x9b7f76, b: 0xcbb3a5, c: 0xe0d0c3, relief: 0.3, chip: '#b8a095' },
  tuff: { family: 'granular', a: 0x77706a, b: 0xa79e93, c: 0x4d4844, d: 0.8, relief: 0.3, chip: '#918981' },
  granite: { family: 'crystal', a: 0xb58d80, b: 0xddd3cb, c: 0x2a2829, d: 5, relief: 0.2, chip: '#bda59a' },
  gabbro: { family: 'crystal', a: 0x232a28, b: 0x66706a, c: 0x9da59d, d: 5, relief: 0.2, chip: '#48504c' },
  gneiss: { family: 'banded', a: 0x35312f, b: 0xa8988a, c: 0xd3a08a, relief: 0.32, chip: '#7c6e64' },
  schist: { family: 'banded', a: 0x4a4b4b, b: 0x8c8f88, c: 0xc4c5bd, relief: 0.3, chip: '#6e706c' },
  slate: { family: 'laminated', a: 0x2b3238, b: 0x4e5a63, c: 0x6d7880, relief: 0.4, chip: '#414b53' },
  quartzite: { family: 'crystal', a: 0xc7b4a8, b: 0xefe6de, c: 0xd19f8b, d: 4, relief: 0.2, chip: '#dccbc0' },
  marble: { family: 'banded', a: 0xc9c5c0, b: 0xf2efeb, c: 0x9da0a3, relief: 0.16, chip: '#dedad5' },
  sedimentary: { family: 'laminated', a: 0x6d5a44, b: 0x9d866a, c: 0xb9a384, relief: 0.28, chip: '#8a755b' },
  unknown: { family: 'fog', a: 0x0b0b0c, b: 0x151517, c: 0x000000, relief: 0, chip: '#1b1b1d' },
  water: { family: 'fog', a: 0x04202b, b: 0x0a3a48, c: 0x000000, relief: 0, chip: '#0d4352' },
  crust: { family: 'banded', a: 0x1d1a1a, b: 0x6b5f58, c: 0xa07362, relief: 0.4, glow: 0.25, glowColor: 0x8a1c05, chip: '#5a4b45' },
  'ocean-crust': { family: 'pillow', a: 0x2c3133, b: 0x0d0f10, c: 0x59625c, relief: 0.7, chip: '#2d3234' },
  'upper-mantle': { family: 'crystal', a: 0x3d5320, b: 0x8fa53f, c: 0x26301b, d: 2, relief: 0.4, glow: 1.02, glowColor: 0x8a2508, chip: '#6d8133' },
  'transition-mantle': { family: 'crystal', a: 0x14285c, b: 0x3a5fc4, c: 0x3a1d3d, d: 3, relief: 0.35, glow: 1.9, glowColor: 0xe04a12, chip: '#2d4c9e' },
  'lower-mantle': { family: 'crystal', a: 0x5a2410, b: 0xa8501f, c: 0x32120a, d: 1, relief: 0.35, glow: 2.6, glowColor: 0xff6a1c, chip: '#b4541f' },
  'outer-core': { family: 'flow', a: 0x5c1c04, b: 0xd86a1b, c: 0x000000, relief: 0.15, glow: 3.4, glowColor: 0xffa53a, chip: '#ff9a38' },
  'inner-core': { family: 'iron', a: 0xc9b79c, b: 0xfff2da, c: 0x000000, relief: 0.35, glow: 1.5, glowColor: 0xffd9a0, chip: '#ffe9c4' },
};
