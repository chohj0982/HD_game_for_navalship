// 무기 3D 공통 부품 키트. 단위 m, +x 앞, +y 위, +z 오른쪽.
// 모든 부품은 정점 속성(색·거칠기·금속·위장 비율)을 담아 한 재질로 합치므로, 한 대가 5~6번의 그리기로 끝난다.
import * as THREE from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'

/** 표면 프리셋: [색, 거칠기, 금속, 위장 도색 비율, 패널선 비율] */
export const S = {
  paint: [0xffffff, 0.72, 0.08, 1, 0],
  paintDark: [0xb9b9b9, 0.78, 0.08, 1, 0],
  skin: [0xffffff, 0.46, 0.22, 1, 1],
  skinPlain: [0xffffff, 0.46, 0.22, 1, 0],
  skinDark: [0xa9adb2, 0.5, 0.25, 1, 0.6],
  steel: [0x4c4e50, 0.42, 0.85, 0, 0],
  bare: [0x9a9ca0, 0.32, 0.95, 0, 0],
  dark: [0x1b1c1d, 0.7, 0.3, 0, 0],
  black: [0x0a0a0b, 0.92, 0.0, 0, 0],
  rubber: [0x1f1e1d, 0.9, 0.0, 0, 0],
  track: [0x3b352f, 0.68, 0.55, 0, 0],
  glass: [0x10181f, 0.06, 0.25, 0, 0],
  lens: [0x3a1a4d, 0.04, 0.6, 0, 0],
  amber: [0xb3560c, 0.25, 0.0, 0, 0],
  red: [0x8c1410, 0.3, 0.0, 0, 0],
  lamp: [0xd8dde0, 0.12, 0.3, 0, 0],
  canvas: [0x5b563f, 0.96, 0.0, 0, 0],
  white: [0xd9dbda, 0.42, 0.1, 0, 0],
  yellow: [0xc79a1a, 0.5, 0.1, 0, 0],
  nozzle: [0x5a5048, 0.38, 0.9, 0, 0],
  hot: [0x2a2320, 0.6, 0.7, 0, 0],
  radome: [0x8b9196, 0.55, 0.05, 0.25, 0],
  nose: [0xd4d8da, 0.4, 0.05, 1, 0],
  pit: [0x15181a, 0.85, 0.05, 0, 0],
  seat: [0x33382c, 0.9, 0.05, 0, 0],
  suit: [0x4a5140, 0.95, 0, 0, 0],
  helmet: [0xc9cdc9, 0.35, 0.05, 0, 0],
  screen: [0x2f7d55, 0.2, 0.1, 0, 0],
  hud: [0x8fb8a8, 0.05, 0.3, 0, 0],
  slime: [0xb9c46a, 0.5, 0, 0, 0],
  mark: [0x3e4348, 0.6, 0.1, 0, 0],
  green: [0x0f7a3c, 0.2, 0, 0, 0],
  soot: [0x6a6764, 0.8, 0.2, 1, 0],
}

const col = new THREE.Color()
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler()
const V = new THREE.Vector3()
const ONE = new THREE.Vector3(1, 1, 1)

export class Bag {
  constructor(hi = true) {
    this.hi = hi
    this.list = []
    this.off = [0, 0, 0]
  }

  push(geo, surf = S.paint, pos = [0, 0, 0], rot = [0, 0, 0], scale = null) {
    const g = geo.index ? geo.toNonIndexed() : geo
    Q.setFromEuler(E.set(rot[0], rot[1], rot[2]))
    M.compose(V.set(pos[0] + this.off[0], pos[1] + this.off[1], pos[2] + this.off[2]), Q, scale ? new THREE.Vector3(...scale) : ONE)
    g.applyMatrix4(M)
    this.list.push([g, surf, scale && scale[0] * scale[1] * scale[2] < 0])
    return this
  }

  /** 모서리를 깎은 상자. 중심 좌표와 전체 크기. */
  box(x, y, z, w, h, d, surf, { c = 0.015, rot } = {}) {
    if (!this.hi || c <= 0) return this.push(new THREE.BoxGeometry(w, h, d), surf, [x, y, z], rot)
    const cc = Math.min(c, w * 0.45, h * 0.45, d * 0.45)
    const p = []
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      p.push(new THREE.Vector3(sx * w / 2, sy * (h / 2 - cc), sz * (d / 2 - cc)), new THREE.Vector3(sx * (w / 2 - cc), sy * h / 2, sz * (d / 2 - cc)), new THREE.Vector3(sx * (w / 2 - cc), sy * (h / 2 - cc), sz * d / 2))
    }
    return this.push(new ConvexGeometry(p), surf, [x, y, z], rot)
  }

  /** 볼록 다면체. c만큼 모서리를 깎는다. */
  poly(points, surf, { c = 0.03, pos, rot } = {}) {
    const p = []
    for (const [x, y, z] of points) {
      if (!this.hi || c <= 0) { p.push(new THREE.Vector3(x, y, z)); continue }
      p.push(new THREE.Vector3(x + c, y, z), new THREE.Vector3(x - c, y, z), new THREE.Vector3(x, y + c, z), new THREE.Vector3(x, y - c, z), new THREE.Vector3(x, y, z + c), new THREE.Vector3(x, y, z - c))
    }
    return this.push(new ConvexGeometry(p), surf, pos, rot)
  }

  /** 좌우 대칭 볼록체: z>=0 쪽 점만 준다. */
  sym(points, surf, opt) {
    return this.poly([...points, ...points.map(([x, y, z]) => [x, y, -z])], surf, opt)
  }

  /** (x,y) 옆모습을 z 방향으로 뽑는다. */
  prism(profile, z0, z1, surf, opt = {}) {
    return this.poly([...profile.map(([x, y]) => [x, y, z0]), ...profile.map(([x, y]) => [x, y, z1])], surf, { c: 0.02, ...opt })
  }

  cyl(x, y, z, r, len, axis, surf, { r2 = r, seg = 20, open = false, rot } = {}) {
    const g = new THREE.CylinderGeometry(r2, r, len, this.hi ? seg : Math.max(6, Math.round(seg / 2.2)), 1, open)
    if (axis === 'x') g.rotateZ(-Math.PI / 2)
    if (axis === 'z') g.rotateX(Math.PI / 2)
    return this.push(g, surf, [x, y, z], rot)
  }

  /** x축 회전체. profile [[x, r], ...] */
  lathe(profile, surf, { pos, rot, seg = 28, scale } = {}) {
    const g = new THREE.LatheGeometry(profile.map(([x, r]) => new THREE.Vector2(Math.max(r, 0.0001), x)), this.hi ? seg : Math.max(8, Math.round(seg / 2)))
    g.rotateZ(-Math.PI / 2)
    return this.push(g, surf, pos, rot, scale)
  }

  sphere(x, y, z, r, surf, { scale, seg = 20 } = {}) {
    const n = this.hi ? seg : 8
    return this.push(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), surf, [x, y, z], undefined, scale)
  }

  tube(points, r, surf, seg = 24) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    return this.push(new THREE.TubeGeometry(curve, this.hi ? seg : 6, r, this.hi ? 8 : 4), surf)
  }

  torus(x, y, z, r, t, axis, surf, { seg = 24, arc } = {}) {
    const g = new THREE.TorusGeometry(r, t, this.hi ? 8 : 4, this.hi ? seg : 10, arc)
    if (axis === 'x') g.rotateY(Math.PI / 2)
    if (axis === 'y') g.rotateX(Math.PI / 2)
    return this.push(g, surf, [x, y, z])
  }

  /** 표면이 닫힌 격자: rings = [[ [x,y,z]... ]...] */
  loft(rings, surf, { caps = true, flat = false, local = false } = {}) {
    const n = rings[0].length
    // local: 얇은 판은 원점이 아니라 제 가운데를 기준으로 재야 앞뒤가 뒤집히지 않는다
    const O = [0, 1, 2].map((k) => (local ? rings.flat().reduce((s, p) => s + p[k], 0) / rings.flat().length : 0)), at = (p) => [p[0] - O[0], p[1] - O[1], p[2] - O[2]]
    // 부피 부호로 면 방향을 맞춘다
    let vol = 0
    for (let i = 0; i < rings.length - 1; i += 1) for (let j = 0; j < n; j += 1) {
      const [a, b, c, d] = [rings[i][j], rings[i][(j + 1) % n], rings[i + 1][j], rings[i + 1][(j + 1) % n]].map(at)
      for (const [p, q, r] of [[a, c, b], [b, c, d]]) vol += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])
    }
    if (vol < 0) rings = rings.map((r) => [...r].reverse())
    const pos = []
    const idx = []
    for (const r of rings) for (const p of r) pos.push(p[0], p[1], p[2])
    for (let i = 0; i < rings.length - 1; i += 1) for (let j = 0; j < n; j += 1) {
      const a = i * n + j
      const b = i * n + ((j + 1) % n)
      idx.push(a, a + n, b, b, a + n, b + n)
    }
    let g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    if (flat) g = g.toNonIndexed()
    g.computeVertexNormals()
    this.push(g, surf)
    if (caps) for (const [r, flip] of [[rings[0], false], [rings.at(-1), true]]) {
      const c = r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0])
      const q = []
      for (let j = 0; j < n; j += 1) {
        const a = r[j]
        const b = r[(j + 1) % n]
        q.push(...c, ...(flip ? b : a), ...(flip ? a : b))
      }
      const cg = new THREE.BufferGeometry()
      cg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3))
      cg.computeVertexNormals()
      this.push(cg, surf)
    }
    return this
  }

  at(x, y, z, fn) {
    const o = this.off
    this.off = [o[0] + x, o[1] + y, o[2] + z]
    fn(this)
    this.off = o
    return this
  }

  build() {
    let n = 0
    for (const [g] of this.list) n += g.attributes.position.count
    const pos = new Float32Array(n * 3)
    const nor = new Float32Array(n * 3)
    const color = new Float32Array(n * 3)
    const surf = new Float32Array(n * 4)
    let o = 0
    for (const [g, s, flip] of this.list) {
      const m = g.attributes.position.count
      pos.set(g.attributes.position.array, o * 3)
      nor.set(g.attributes.normal.array, o * 3)
      if (flip) for (let i = 0; i < m; i += 3) for (const arr of [pos, nor]) for (let k = 0; k < 3; k += 1) {
        const a = (o + i + 1) * 3 + k
        const b = (o + i + 2) * 3 + k
        const t = arr[a]; arr[a] = arr[b]; arr[b] = t
      }
      col.set(s[0])
      for (let i = 0; i < m; i += 1) {
        color.set([col.r, col.g, col.b], (o + i) * 3)
        surf.set([s[1], s[2], s[3], s[4]], (o + i) * 4)
      }
      o += m
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('color', new THREE.BufferAttribute(color, 3))
    g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4))
    g.computeBoundingSphere()
    this.list = []
    return g
  }
}

export const both = (fn) => { fn(1); fn(-1) }

const NOISE = /* glsl */`
float kh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float kn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float kf(vec3 p){ return kn(p)*.55+kn(p*2.1+7.)*.3+kn(p*4.3+3.)*.15; }
`

/** 위장 도색 재질. camo = { mode:'blob'|'digital'|'plain'|'twotone', c:[색...], scale, dust } */
export function paintMaterial(camo, { quality = 1, land = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1 })
  const c = [0, 1, 2, 3].map((i) => new THREE.Color(camo.c[Math.min(i, camo.c.length - 1)]))
  const mode = { plain: 0, blob: 1, digital: 2, twotone: 3 }[camo.mode] ?? 1
  const u = {
    uC: { value: c }, uScale: { value: camo.scale ?? 0.55 }, uDust: { value: camo.dust ?? 0.35 }, uBurn: { value: 0 },
    uSplit: { value: camo.split ?? 0 }, uPanel: { value: camo.panel ?? 0.9 }, uCell: { value: camo.cell ?? 0.13 },
  }
  m.userData.u = u
  m.defines = { ...m.defines, KMODE: mode, KQ: quality, KLAND: land && quality > 0 ? 1 : 0 }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSurf; attribute float aLift; varying float vLift; varying vec4 vSurf; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=aSurf; vLift=aLift; vOP=position; vON=normal;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vSurf; varying float vLift; varying vec3 vOP; varying vec3 vON; uniform vec3 uC[4]; uniform float uScale,uDust,uBurn,uSplit,uPanel,uCell; float kDust; float kLine; float kGrime; float kGrit=0.; float kMud=0.; float kMudN=0.; float kChip=0.;
${NOISE}
float kLineAt(float v,float w){ float d=abs(v); return 1.-smoothstep(w,w+max(fwidth(v),1e-4)*1.2,d); }`)
      .replace('#include <color_fragment>', `
 vec3 vc=vColor.rgb; vec3 p=vOP; float hy=p.y+vLift; vec3 an=abs(vON); vec3 cam=uC[0];
 #if KMODE==1
  float e1=kf(p*uScale), e2=kf(p*uScale*1.15+vec3(31.,7.,13.));
  cam=mix(cam,uC[1],smoothstep(.53,.535+fwidth(e1),e1)); cam=mix(cam,uC[2],smoothstep(.575,.58+fwidth(e2),e2));
 #elif KMODE==2
  vec3 q=floor(p/uCell)*uCell; float e1=kf(q*uScale)+(kh(q*9.)-.5)*.10, e2=kf(q*uScale*1.2+vec3(31.,7.,13.))+(kh(q*7.+3.)-.5)*.10, e3=kf(q*uScale*1.6+vec3(3.,57.,5.))+(kh(q*5.+8.)-.5)*.1;
  cam=e1>.52?uC[1]:cam; cam=e2>.57?uC[2]:cam; cam=e3>.63?uC[3]:cam;
 #elif KMODE==3
  float e1=kf(p*vec3(1.,.4,1.)*uScale); float up=vON.y; cam=mix(uC[2],mix(uC[0],uC[1],smoothstep(.5,.53,e1)),smoothstep(-.25,.05,up+(p.y-uSplit)*.25));
 #endif
 vec3 base=mix(vc,cam*vc,vSurf.z);
 #if KQ>0
 kGrime=kf(p*2.3+11.); float fine=kn(p*38.);
 float streak=kn(vec3(p.x*5.,p.y*.7,p.z*5.))*(1.-an.y);
 float jt=step(.01,vSurf.w)*step(.01,uPanel); base*=mix(1.,.80+.30*kGrime+.10*(fine-.5),mix(.85,.3,jt)); base*=1.-mix(.16,.07,jt)*streak*vSurf.z;
 #else
 kGrime=.5;
 #endif
 kLine=0.;
 if(vSurf.w>.01){
  float cell=floor(p.x/1.35); float ox=(kh(vec3(cell,3.,1.))-.5)*.35;
  float lx=kLineAt(fract(p.x/1.35+.5+ox)*1.35-.675,.006);
  float s=an.y>.55?abs(p.z):p.y; float cs=kh(vec3(cell,9.,2.)); float ls=kLineAt(fract(s/(.75+cs*.5)+cs)*(.75+cs*.5)-.4,.005);
  float sub=kLineAt(fract(p.x/.45+cs)*.45-.22,.004)*step(.95,kh(vec3(floor(p.x/.45+cs),floor(s*1.3),5.)));
  kLine=max(max(lx,ls*.7),sub*.55)*vSurf.w*uPanel; base*=1.-.17*kLine;
  float pt=kh(vec3(floor(p.x/1.35+.5+ox),floor(s/(.75+cs*.5)+cs),4.)); base*=.978+.044*pt;
 }
 #if KLAND==1
  { // 미끄럼 방지 도료: 사람이 밟는 윗면에만, 네모난 구획으로 거칠게 뿌린다
   float top=smoothstep(.8,.93,vON.y)*smoothstep(.95,1.15,hy)*vSurf.z; vec2 cl=vec2(1.05,.78), q=p.xz/cl+vec2(.31,.5), f=abs(fract(q)-.5)*cl;
   float in1=smoothstep(.0,.012,cl.x*.5-.05-f.x)*smoothstep(.0,.012,cl.y*.5-.05-f.y); kGrit=top*in1*step(.22,kh(vec3(floor(q),2.)));
   float px=max(fwidth(p.x)+fwidth(p.z),1e-4); base*=1.-kGrit*(.10+.16*(kn(p*150.)-.5)*(1.-smoothstep(.004,.02,px)));
   base*=1.+.10*max(vON.y,0.)*vSurf.z*smoothstep(.35,.7,kn(p*.9+4.)); // 햇볕에 바랜 윗면
   // 장갑판마다 조금씩 다른 색: 갈아 끼우고 덧칠한 흔적
   vec3 pc=floor(p/vec3(.92,.7,.92)+.37); base*=1.+(kh(pc+11.)-.5)*.11*vSurf.z; base=mix(base,base*vec3(1.05,1.,.92),step(.8,kh(pc+29.))*.6*vSurf.z);
   // 긁혀서 밝아진 가는 줄 (나뭇가지와 정비 자국)
   float sc=smoothstep(.80,.86,kn(vec3(p.x*2.2,p.y*95.,p.z*2.2)))*smoothstep(.55,.72,kn(p*2.1+63.))*(1.-smoothstep(.3,.6,an.y)); base=mix(base,base*1.35+.012,sc*.4*vSurf.z);
   // 빗물이 흘러내린 자국
   float side=(1.-smoothstep(.35,.7,an.y))*vSurf.z; float run=smoothstep(.56,.86,kn(vec3(p.x*13.,p.y*.8,p.z*13.)))*smoothstep(.3,.65,kn(p*1.7+21.));
   base=mix(base,base*.62+vec3(.045,.036,.026),run*side*.5*uDust/.35);
   // 칠이 벗겨진 자리
   kChip=step(.87,kn(p*30.+5.))*step(.62,kf(p*2.6+40.))*vSurf.z*(1.-kGrit); base=mix(base,vec3(.075,.068,.062),kChip*.8);
  }
 #endif
 // 먼지: 아래쪽과 윗면에 내려앉는다
 kDust=uDust*((1.-smoothstep(.15,1.35,hy))*.75+.28*max(vON.y,0.))*smoothstep(.25,.75,kGrime+.18);
 kDust*=mix(.55,1.,vSurf.z);
 base=mix(base,vec3(.235,.185,.128),clamp(kDust,0.,.85));
 #if KLAND==1
  { // 아래쪽에 튄 진흙: 두께가 있고 가장자리가 끊긴다
   kMudN=kf(p*vec3(6.,8.,6.)+2.)*.7+kn(p*31.)*.3; float lvl=mix(.36,.84,smoothstep(.1,1.3+.5*kn(p*1.1),hy)); kMud=smoothstep(lvl-.05,lvl+.10,kMudN)*(1.-smoothstep(.85,1.6,hy))*min(uDust/.2,1.);
   base=mix(base,mix(vec3(.105,.075,.048),vec3(.205,.158,.108),smoothstep(.25,.8,hy+.35*kn(p*3.+9.)))*(.72+.55*kMudN),kMud*.92);
  }
 #endif
 base=mix(base,vec3(.012,.011,.010)*(1.+kGrime),uBurn*smoothstep(.15,.6,kGrime+uBurn*.35));
 diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x+(kGrime-.5)*.22+kDust*.45+uBurn*.3+kLine*.2+kGrit*.3+kMud*.35-kChip*.2,.03,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vSurf.y,.6,kChip)*(1.-kDust)*(1.-kMud)*(1.-uBurn*.7);')
      .replace('#include <normal_fragment_maps>', `
 #if KQ>1
 { float h=(kn(vOP*70.)*.0004+kn(vOP*14.)*.0014)*step(.5,vSurf.x);
  #if KLAND==1
   float far=1.-smoothstep(.004,.02,length(vec2(length(dFdx(vOP)),length(dFdy(vOP))))); h+=kGrit*(kn(vOP*150.)*.0035*far+.0015)+kMud*kMudN*.03-kChip*.0015+kn(vOP*5.)*.0022*vSurf.z;
  #endif
  vec3 sp=-vViewPosition; vec3 sx=dFdx(sp), sy=dFdy(sp); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1)*faceDirection;
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(det)*normal-g); }
 #endif`)
  }
  m.customProgramCacheKey = () => `paint${mode}q${quality}${land ? 'l' : ''}`
  return m
}

// ---- 지상 차량 부품 ----

/** 원들을 감싸는 2D 볼록 껍질 → 궤도 경로 */
function trackPath(circles, pitch) {
  const pts = []
  for (const [x, y, r] of circles) for (let i = 0; i < 40; i += 1) pts.push([x + Math.cos(i / 40 * Math.PI * 2) * r, y + Math.sin(i / 40 * Math.PI * 2) * r])
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (arr) => { const h = []; for (const p of arr) { while (h.length > 1 && cr(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p) } h.pop(); return h }
  const hull = [...half(pts), ...half([...pts].reverse())]
  const seg = hull.map((p, i) => { const q = hull[(i + 1) % hull.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])] })
  const total = seg.reduce((s, a) => s + a[2], 0)
  const n = Math.round(total / pitch)
  return { n, pitch: total / n, at(s) { let d = ((s % total) + total) % total; for (const [p, q, l] of seg) { if (d <= l) { const t = d / l; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[1] - p[1], q[0] - p[0])] } d -= l } return [...hull[0], 0] } }
}

/**
 * 궤도 주행장치. phase(0~1)는 궤도 한 마디 안의 위치 — 네 장을 번갈아 보여 굴러가게 한다.
 * o: wheels[x], r, y, z(궤도 중심), tw(궤도 폭), sprocket[x,y,r], idler[x,y,r], rollers[x], ry, pitch, holes
 */
export function trackedGear(hi, phase, o) {
  const b = new Bag(hi)
  const pitch = o.pitch ?? 0.17
  const t = 0.045
  const cir = [...o.wheels.map((x) => [x, o.y, o.r + t]), [o.sprocket[0], o.sprocket[1], o.sprocket[2] + t], [o.idler[0], o.idler[1], o.idler[2] + t]]
  const path = trackPath(cir, pitch)
  both((s) => {
    const z = s * o.z
    for (let i = 0; i < path.n; i += 1) {
      const [x, y, a] = path.at((i + phase) * path.pitch)
      const rot = [0, 0, a]
      if (hi) {
        b.box(x, y, z, path.pitch * 0.82, 0.05, o.tw * 0.94, S.track, { c: 0, rot })
        const nx = Math.sin(a), ny = -Math.cos(a)
        both((k) => b.box(x + nx * 0.032, y + ny * 0.032, z + k * o.tw * 0.24, path.pitch * 0.56, 0.035, o.tw * 0.4, o.pads ? S.rubber : S.track, { c: 0, rot }))
        b.box(x - nx * 0.05, y - ny * 0.05, z, path.pitch * 0.35, 0.08, 0.05, S.steel, { c: 0, rot })
      } else b.box(x, y, z, path.pitch * 0.9, 0.07, o.tw, S.track, { c: 0, rot })
    }
    const wheel = (x, y, r, n, w) => {
      const ang = -phase * Math.PI * 2 / n
      both((k) => {
        const wz = z + k * (0.05 + w / 2)
        b.cyl(x, y, wz, r, w, 'z', S.rubber, { seg: 28 })
        b.cyl(x, y, wz + s * 0.006, r * 0.82, w + 0.012, 'z', S.paintDark, { seg: 24 })
      })
      if (!hi) return
      const fz = z + s * (0.05 + w + 0.012)
      b.cyl(x, y, fz, r * 0.62, 0.03, 'z', S.dark, { seg: 24 })
      b.cyl(x, y, fz + s * 0.03, r * 0.3, 0.1, 'z', S.paintDark, { seg: 16, r2: s > 0 ? r * 0.24 : r * 0.3 })
      for (let i = 0; i < n; i += 1) {
        const a = ang + i / n * Math.PI * 2
        b.box(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, fz + s * 0.012, 0.05, 0.05, 0.04, S.steel, { c: 0 })
      }
    }
    const nw = Math.max(6, Math.round(2 * Math.PI * o.r / pitch))
    for (const x of o.wheels) wheel(x, o.y, o.r, nw, 0.14)
    wheel(o.idler[0], o.idler[1], o.idler[2] - 0.02, 10, 0.12)
    for (const x of o.rollers ?? []) b.cyl(x, o.ry, z, 0.09, 0.4, 'z', S.dark, { seg: 12 })
    // 기동륜
    const [sx, sy, sr] = o.sprocket
    const teeth = Math.max(9, Math.round(2 * Math.PI * sr / pitch))
    both((k) => {
      b.cyl(sx, sy, z + k * o.tw * 0.36, sr * 0.88, 0.05, 'z', S.steel, { seg: 24 })
      if (hi) for (let i = 0; i < teeth; i += 1) {
        const a = (i - phase) / teeth * Math.PI * 2
        b.box(sx + Math.cos(a) * sr * 0.94, sy + Math.sin(a) * sr * 0.94, z + k * o.tw * 0.36, 0.1, 0.07, 0.05, S.steel, { c: 0, rot: [0, 0, a] })
      }
    })
    b.cyl(sx, sy, z + s * o.tw * 0.1, sr * 0.5, o.tw * 0.75, 'z', S.paintDark, { seg: 18 })
  })
  return b.build()
}

/** 트럭 바퀴. */
export function wheeledGear(hi, phase, { axles, r, y = r, z, w = 0.42 }) {
  const b = new Bag(hi)
  for (const x of axles) both((s) => {
    const zc = s * z
    b.lathe([[-w / 2, r * 0.6], [-w / 2, r * 0.9], [-w * 0.42, r * 0.98], [-w * 0.3, r], [w * 0.3, r], [w * 0.42, r * 0.98], [w / 2, r * 0.9], [w / 2, r * 0.6]], S.rubber, { pos: [x, y, zc], rot: [0, -Math.PI / 2, 0], seg: 36 })
    b.cyl(x, y, zc + s * w * 0.18, r * 0.6, w * 0.5, 'z', S.paintDark, { seg: 24 })
    b.cyl(x, y, zc + s * w * 0.47, r * 0.24, 0.1, 'z', S.paintDark, { seg: 14 })
    if (!hi) return
    const lugs = 24
    for (let i = 0; i < lugs; i += 1) {
      const a = (i + phase) / lugs * Math.PI * 2
      both((k) => b.box(x + Math.cos(-a) * r, y + Math.sin(-a) * r, zc + k * w * 0.25, 0.03, 0.09, w * 0.4, S.rubber, { c: 0, rot: [0, 0, -a] }))
    }
    for (let i = 0; i < 8; i += 1) { const a = i / 8 * Math.PI * 2; b.cyl(x + Math.cos(a) * r * 0.38, y + Math.sin(a) * r * 0.38, zc + s * w * 0.44, 0.022, 0.04, 'z', S.steel, { seg: 6 }) }
  })
  return b.build()
}

/** 포신: 원점이 포이, +x로 뻗는다. */
export function barrel(b, len, r, { evac = 0.5, evacR = 1.75, sleeve = true, brake = false, mrs = true, collar = true } = {}) {
  b.lathe([[0, r * 1.7], [len * 0.1, r * 1.55], [len * 0.12, r * 1.35], [len * 0.98, r * 1.05], [len * 0.985, r * 1.22], [len, r * 1.22], [len, r * 0.75], [len - 0.35, r * 0.72]], S.paint, { seg: 24 })
  b.cyl(len - 0.02, 0, 0, r * 0.74, 0.01, 'x', S.black, { seg: 18 })
  if (evac) b.lathe([[len * evac - 0.42, r * 1.2], [len * evac - 0.34, r * evacR], [len * evac + 0.34, r * evacR], [len * evac + 0.42, r * 1.2]], S.paint, { seg: 24 })
  if (sleeve && b.hi) for (const t of [0.2, 0.33, 0.66, 0.8]) b.cyl(len * t, 0, 0, r * 1.45, 0.05, 'x', S.paintDark, { seg: 22 })
  if (mrs && b.hi) b.box(len - 0.09, r * 1.5, 0, 0.1, 0.09, 0.09, S.dark)
  if (brake) {
    b.box(len + 0.28, 0, 0, 0.62, r * 3.2, r * 3.0, S.paint, { c: 0.05 })
    both((s) => both((k) => b.box(len + 0.28 + k * 0.13, 0, s * r * 1.5, 0.14, r * 1.7, 0.04, S.black, { c: 0 })))
    b.cyl(len + 0.6, 0, 0, r * 0.85, 0.03, 'x', S.black)
  }
}

export function hatch(b, x, y, z, r = 0.3) {
  b.cyl(x, y + 0.03, z, r * 1.15, 0.06, 'y', S.paintDark, { seg: 24 })
  b.cyl(x, y + 0.085, z, r, 0.06, 'y', S.paint, { seg: 24, r2: r * 0.92 })
  if (b.hi) { b.box(x - r * 0.9, y + 0.1, z, 0.12, 0.06, 0.24, S.paintDark); b.tube([[x + r * 0.3, y + 0.11, z - 0.08], [x + r * 0.3, y + 0.17, z], [x + r * 0.3, y + 0.11, z + 0.08]], 0.012, S.steel, 8) }
}

export function periscopes(b, x, y, z, r, n = 6, from = -1.4, to = 1.4) {
  if (!b.hi) return
  for (let i = 0; i < n; i += 1) {
    const a = from + (to - from) * i / Math.max(1, n - 1)
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r
    b.box(px, y + 0.06, pz, 0.12, 0.13, 0.2, S.paintDark, { rot: [0, -a, 0] })
    b.box(px + Math.cos(a) * 0.055, y + 0.075, pz + Math.sin(a) * 0.055, 0.02, 0.07, 0.15, S.glass, { c: 0, rot: [0, -a, 0] })
  }
}

/** 연막탄 발사기 묶음. */
export function smokers(b, x, y, z, yaw, n = 4, rows = 1, pitch = 0.5) {
  for (let r = 0; r < rows; r += 1) for (let i = 0; i < n; i += 1) {
    const g = new THREE.CylinderGeometry(0.045, 0.045, 0.24, b.hi ? 12 : 6)
    g.rotateZ(-Math.PI / 2 + pitch)
    g.rotateY(-yaw - (i - (n - 1) / 2) * 0.09)
    const off = (i - (n - 1) / 2) * 0.125
    b.push(g, S.paintDark, [x - Math.sin(yaw) * off - r * 0.11 * Math.cos(yaw), y + r * 0.12, z + Math.cos(yaw) * off])
  }
  if (b.hi) b.box(x - 0.1 * Math.cos(yaw), y - 0.09, z - 0.1 * Math.sin(yaw), 0.1, 0.07, n * 0.13, S.paint, { rot: [0, -yaw, 0] })
}

/** 원격/개방형 기관총. */
export function machineGun(b, x, y, z, { rws = false, len = 1.1 } = {}) {
  // 기관총은 따로 돌아가며 쏘도록 독립 부품으로 모은다(기준점: 받침 축)
  const m = new Bag(b.hi)
  const put = (dx, dy, dz, w, h, d, su) => m.box(dx, dy, dz, w, h, d, su)
  m.cyl(0, 0.1, 0, 0.12, 0.2, 'y', S.paintDark, { seg: 14 })
  if (rws) {
    put(0, 0.28, 0, 0.3, 0.26, 0.36, S.paint)
    put(0.1, 0.33, 0.3, 0.34, 0.24, 0.2, S.paint)
    put(0.275, 0.35, 0.3, 0.02, 0.13, 0.13, S.lens)
    put(-0.05, 0.3, -0.33, 0.36, 0.26, 0.2, S.paintDark)
  } else put(-0.05, 0.27, -0.2, 0.26, 0.2, 0.16, S.canvas)
  put(0.05, 0.36, 0, 0.55, 0.13, 0.1, S.steel)
  m.cyl(0.3 + len / 2, 0.38, 0, 0.022, len, 'x', S.steel, { seg: 10 })
  m.cyl(0.3 + len, 0.38, 0, 0.034, 0.12, 'x', S.steel, { seg: 10 })
  ;(b.mgs ??= []).push({ bag: m, p: [x + b.off[0], y + b.off[1], z + b.off[2]], len: 0.36 + len })
}

/** 파노라마 조준경 */
export function sight(b, x, y, z, h = 0.45, r = 0.19) {
  b.cyl(x, y + h * 0.2, z, r * 1.15, h * 0.4, 'y', S.paintDark, { seg: 20 })
  b.box(x, y + h * 0.7, z, r * 1.9, h * 0.6, r * 2, S.paint, { c: 0.05 })
  b.box(x + r * 0.97, y + h * 0.72, z, 0.02, h * 0.36, r * 1.35, S.lens, { c: 0 })
}

export function antenna(b, x, y, z, h = 2.2, lean = -0.12) {
  b.cyl(x, y + 0.08, z, 0.045, 0.16, 'y', S.dark, { seg: 10 })
  b.tube([[x, y + 0.1, z], [x + lean * 0.4, y + h * 0.5, z], [x + lean * 1.6, y + h, z]], 0.008, S.dark, 10)
}

export function grille(b, x, y, z, w, d, n = 8) {
  b.box(x, y, z, w, 0.03, d, S.black, { c: 0 })
  if (!b.hi) return
  for (let i = 0; i < n; i += 1) b.box(x - w / 2 + (i + 0.5) * w / n, y + 0.022, z, w / n * 0.42, 0.03, d, S.paintDark, { c: 0, rot: [0, 0, 0.5] })
}

export function stowage(b, x, y, z, w, h, d) {
  // 철망 바구니 + 짐
  const r = 0.014
  for (const yy of [0, h * 0.5, h]) {
    b.box(x, y + yy, z + d / 2, w, r * 2, r * 2, S.paintDark, { c: 0 }); b.box(x, y + yy, z - d / 2, w, r * 2, r * 2, S.paintDark, { c: 0 })
    b.box(x - w / 2, y + yy, z, r * 2, r * 2, d, S.paintDark, { c: 0 })
  }
  if (b.hi) {
    const n = Math.max(3, Math.round(d / 0.22))
    for (let i = 0; i <= n; i += 1) b.box(x - w / 2, y + h / 2, z - d / 2 + d * i / n, r * 1.6, h, r * 1.6, S.paintDark, { c: 0 })
    const m = Math.max(3, Math.round(w / 0.22))
    both((s) => { for (let i = 0; i <= m; i += 1) b.box(x - w / 2 + w * i / m, y + h / 2, z + s * d / 2, r * 1.6, h, r * 1.6, S.paintDark, { c: 0 }) })
  }
  b.box(x, y + h * 0.3, z - d * 0.2, w * 0.8, h * 0.55, d * 0.42, S.canvas, { c: 0.08 })
  b.cyl(x, y + h * 0.4, z + d * 0.24, h * 0.32, d * 0.36, 'z', S.canvas, { seg: 14 })
}

export function towCable(b, pts) { if (b.hi) b.tube(pts, 0.022, S.steel, 30) }
export function headlight(b, x, y, z) { b.box(x, y, z, 0.12, 0.16, 0.24, S.paintDark); both((k) => b.cyl(x + 0.065, y, z + k * 0.055, 0.045, 0.02, 'x', S.lamp, { seg: 12 })) }
export function tools(b, x0, x1, y, z) {
  if (!b.hi) return
  b.cyl((x0 + x1) / 2, y, z, 0.018, x1 - x0, 'x', S.steel, { seg: 6 }); b.box(x1, y, z, 0.24, 0.02, 0.2, S.dark)
  b.cyl((x0 + x1) / 2 - 0.2, y, z + 0.13, 0.014, (x1 - x0) * 0.7, 'x', S.canvas, { seg: 6 })
}
