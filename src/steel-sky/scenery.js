// 전장 배경: 실사 텍스처 지형, 먼 산맥, 사진 하늘, 숲, 풀, 마을과 사령부
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import grassD from './assets/grass-d.webp?inline'
import grassN from './assets/grass-n.webp?inline'
import dirtD from './assets/dirt-d.webp?inline'
import dirtN from './assets/dirt-n.webp?inline'
import rockD from './assets/rock-d.webp?inline'
import rockN from './assets/rock-n.webp?inline'
import barkD from './assets/bark-d.webp?inline'
import fieldSky from './assets/field-sky.webp?inline'
import fireSky from './assets/fire-sky.webp?inline'
import winterSky from './assets/winter-sky.webp?inline'
import fieldHdr from './assets/field.hdr?inline'
import fireHdr from './assets/fire.hdr?inline'
import winterHdr from './assets/winter.hdr?inline'
import { loadHdr, loadTex, sunFrom } from './studio.js'
import { HALF, rng } from './terrain.js'
import { Bag, S, both, paintMaterial } from './kit.js'
import { buildOcean, skyDome } from './ocean.js'

export const SKIES = {
  field: { name: '맑은 봄날', tex: fieldSky, hdr: fieldHdr, sun: sunFrom(0.6, 34), sunCol: 0xfff0d8, sunI: 4.3, env: 0.85, gain: 1.25, fog: 0xa9bccb, dens: 0.00019, snow: 0, tint: [0.80, 0.92, 0.72], expo: 1.08 },
  fire: { name: '불타는 노을', tex: fireSky, hdr: fireHdr, sun: sunFrom(0.666, 13), sunCol: 0xffa365, sunI: 4.2, env: 0.62, gain: 1.25, fog: 0xb08a8e, dens: 0.00024, snow: 0, fold: 0.42, tint: [0.92, 0.86, 0.66], expo: 1.12 },
  winter: { name: '눈 덮인 해 질 녘', tex: winterSky, hdr: winterHdr, sun: sunFrom(0.603, 17), sunCol: 0xffd9ab, sunI: 3.7, env: 0.95, gain: 1.35, fog: 0x9fb0bf, dens: 0.00022, snow: 0.86, tint: [0.80, 0.86, 0.72], expo: 1.02 },
}

let shared = null
async function textures() {
  shared ??= Promise.all([grassD, dirtD, rockD, barkD].map((u) => loadTex(u)).concat([grassN, dirtN, rockN].map((u) => loadTex(u, false)))).then((t) => { for (const x of t) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8 } return t })
  return shared
}

const GN = `
float gh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
`

export async function buildScenery(renderer, scene, map, skyId, { high = true } = {}) {
  const sky = SKIES[skyId]
  const [gD, dD, rD, bD, gN, dN, rN] = await textures()
  const [skyTex, hdr] = await Promise.all([loadTex(sky.tex), loadHdr(sky.hdr)])
  const pm = new THREE.PMREMGenerator(renderer)
  const env = pm.fromEquirectangular(hdr)
  scene.environment = env.texture
  scene.environmentIntensity = sky.env
  hdr.dispose(); pm.dispose()
  scene.fog = new THREE.FogExp2(sky.fog, sky.dens)
  const group = new THREE.Group()
  scene.add(group)
  const trash = [env, skyTex]
  env.k = sky.env * 1.7

  // ---- 하늘 ----
  skyTex.wrapS = THREE.RepeatWrapping
  skyTex.generateMipmaps = false; skyTex.minFilter = THREE.LinearFilter
  const fold = sky.fold ?? 0 // 사진 하늘에서 건물이 찍힌 절반은 나머지 절반을 거울처럼 접어 가린다
  const dome = skyDome(sky, skyTex, fold)
  group.add(dome)

  // ---- 지형 자료 텍스처: 길, 숲, 햇빛 그늘, 그을음 ----
  const n = map.n
  const splat = new Uint8Array(n * n * 4)
  const sd = sky.sun
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const k = j * n + i
    const x = -map.ext + i * map.step, z = -map.ext + j * map.step
    splat[k * 4] = map.road[k] * 255
    splat[k * 4 + 3] = 0
    if (i % 2 === 0 && j % 2 === 0) {
      splat[k * 4 + 1] = map.forest(x, z) * 255
      let lit = 1
      const y0 = map.h[k] + 1.5
      const hs = Math.hypot(sd.x, sd.z)
      for (let s = 10; s < 420; s *= 1.16) { const y = y0 + sd.y / hs * s; const g = map.height(x + sd.x / hs * s, z + sd.z / hs * s); lit = Math.min(lit, 0.5 + (y - g) / (s * 0.07 + 1.2)); if (lit <= 0) break }
      splat[k * 4 + 2] = Math.max(0, Math.min(1, lit)) * 255
    }
  }
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) if (i % 2 || j % 2) { const a = (Math.floor(j / 2) * 2 * n + Math.floor(i / 2) * 2) * 4, b = (Math.min(n - 1, Math.ceil(j / 2) * 2) * n + Math.min(n - 1, Math.ceil(i / 2) * 2)) * 4, k = (j * n + i) * 4; splat[k + 1] = (splat[a + 1] + splat[b + 1]) / 2; splat[k + 2] = (splat[a + 2] + splat[b + 2]) / 2 }
  const splatTex = new THREE.DataTexture(splat, n, n)
  splatTex.magFilter = THREE.LinearFilter; splatTex.minFilter = THREE.LinearFilter; splatTex.needsUpdate = true
  trash.push(splatTex)

  const zoneU = { value: map.zones.concat(Array(5).fill({ x: 1e6, z: 1e6, r: 1 })).slice(0, 5).map((z) => new THREE.Vector4(z.x, z.z, z.r, 0)) }
  const zoneC = { value: Array.from({ length: 5 }, () => new THREE.Color(0xffffff)) }
  const u = { gD: { value: gD }, dD: { value: dD }, rD: { value: rD }, gN: { value: gN }, dN: { value: dN }, rN: { value: rN }, sp: { value: splatTex }, uExt: { value: map.ext }, uSnow: { value: sky.snow }, uTint: { value: new THREE.Vector3(...sky.tint) }, uZ: zoneU, uZC: zoneC, uZA: { value: 0.5 }, uCo: { value: map.sea ? 1 : 0 }, uB: { value: map.bases.map((b) => new THREE.Vector2(b.sea ? 1e6 : b.x, b.z)) } }
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.9 })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; varying vec3 wN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position; wN=normal;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 wP; varying vec3 wN; uniform sampler2D gD,dD,rD,gN,dN,rN,sp; uniform float uExt,uSnow,uZA,uCo; uniform vec3 uTint; uniform vec2 uB[2]; uniform vec4 uZ[5]; uniform vec3 uZC[5]; float tRough; float tLit; vec3 tN;
${GN}`)
      .replace('#include <color_fragment>', `
 vec2 p=wP.xz; float far=smoothstep(60.,420.,length(vViewPosition)); vec3 N=normalize(wN);
 vec2 su=(p+uExt)/(2.*uExt); vec4 s=texture2D(sp,su); float inside=step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.); s=mix(vec4(0.,0.,1.,0.),s,inside);
 float m1=gn(p*.011),m2=gn(p*.047+9.),m3=gn(p*.21);
 vec2 a=p/9.5, b=mat2(.8,.6,-.6,.8)*p/47.;
 vec3 g=mix(mix(texture2D(gD,a).rgb,texture2D(gD,mat2(.28,.96,-.96,.28)*p/16.3+.4).rgb,smoothstep(.3,.7,m2)),texture2D(gD,b).rgb,.35+.35*far); float gl=dot(g,vec3(.3,.6,.1)); g=mix(vec3(gl),g,.62)*uTint; g=mix(g,g*vec3(.72,.92,.55),smoothstep(.35,.75,m1)); g*=.78+.5*m2;
 vec3 d=mix(texture2D(dD,a*1.15).rgb,texture2D(dD,b*1.3).rgb,.3+.4*far); d=mix(d,vec3(dot(d,vec3(.33))),.25)*.86;
 vec3 w=abs(N); vec2 rp=w.x>w.z?wP.zy:wP.xy; rp=N.y>.8?p:rp; vec3 r=mix(texture2D(rD,rp/11.).rgb,texture2D(rD,rp/61.).rgb,.3+.35*far); r=mix(r,vec3(dot(r,vec3(.33))),.35)*1.05;
 float steep=(1.-smoothstep(.80,.93,N.y+(m2-.5)*.12)); float bare=smoothstep(.55,.95,m2*.5+m3*.22+m1*.38)*.8;
 for(int i=0;i<2;i++){ vec2 bq=p-uB[i]; float bd=length(bq*vec2(1.,.8))+(m2-.5)*46.+(m3-.5)*14.; bare=max(bare,1.08*(1.-smoothstep(96.,172.,bd))*(.62+.5*smoothstep(.3,.6,gn(p*.09+4.)))); }
 float hgt=dot(texture2D(gD,a).rgb,vec3(.33)); float rd=smoothstep(.25,.75,s.r+(hgt-.3)*.55*(1.-abs(s.r*2.-1.)));
 vec3 c=mix(g,d,clamp(bare*.75+s.g*.6,0.,1.)); c=mix(c,r,steep); vec3 rc=d*.92; c=mix(c,rc,rd);
 for(int i=0;i<5;i++){ vec2 q=p-uZ[i].xy; float dz=length(q); if(dz>uZ[i].z*2.8) continue; float an=uZ[i].x*.37; q=mat2(cos(an),sin(an),-sin(an),cos(an))*q; q+=(gn(p*.018)-.5)*9.;
  vec2 cs=vec2(58.,36.), ce=floor(q/cs), f=q-ce*cs; float hs=gh(ce+float(i)*7.3), ed=min(min(f.x,cs.x-f.x),min(f.y,cs.y-f.y))+(m3-.5)*1.6;
  float fm=smoothstep(1.8,3.2,ed)*step(uZ[i].z*1.42,length((ce+.5)*cs))*step(length((ce+.5)*cs),uZ[i].z*2.35)*step(.3,hs)*step(6.,wP.y)*smoothstep(.93,.97,N.y)*(1.-smoothstep(.02,.2,s.r))*(1.-smoothstep(.05,.3,s.g));
  float row=sin(f.y*(hs>.66?4.2:2.6)+m3*.8); row=mix(row*.5+.5,.5,smoothstep(.25,1.1,fwidth(f.y)*3.)); vec3 cr=hs>.8?vec3(.33,.265,.125):hs>.56?vec3(.13,.19,.055):vec3(.17,.115,.07);
  cr*=(.72+.5*row)*(.78+.5*m3)*(.6+1.1*hgt); c=mix(c,cr,fm*.86); }
 float rut=smoothstep(.55,.9,s.r)*.18*smoothstep(.4,.7,gn(p*1.7)); c*=1.-rut;
 tN=(texture2D(gN,a).xyz*2.-1.)*(1.-steep)*(1.-rd)+(texture2D(dN,a*1.15).xyz*2.-1.)*rd*(1.-steep)+(texture2D(rN,rp/11.).xyz*2.-1.)*steep; tN*=1.-far*.65;
 tRough=mix(.95,.82,steep);
 float sd=uCo*(1.-smoothstep(1.7,3.4,wP.y+(m2-.5)*1.6+(m3-.5)*.5))*(1.-steep)*(1.-rd); float wetS=(1.-smoothstep(.15,.95,wP.y+(m2-.5)*.35));
 vec3 sc=vec3(.60,.50,.35)*(.72+.55*dot(texture2D(dD,a*.8).rgb,vec3(.4)))*(.9+.16*m3); sc=mix(sc,sc*vec3(.50,.52,.55),wetS); sc=mix(sc,vec3(.12,.17,.15),(1.-smoothstep(-9.,-1.5,wP.y))); c=mix(c,sc,sd); tN*=1.-sd*.72; tRough=mix(tRough,mix(.95,.32,wetS),sd);
 float sn=uSnow*smoothstep(.72,.9,N.y+(m3-.5)*.2+(hgt-.4)*.25)*(1.-rd*.8)*smoothstep(.15,.42,m1*.4+m2*.45+m3*.25+.12*uSnow)*(1.-s.g*.35); sn=smoothstep(.3,.72,sn+(hgt-.33)*1.1*(1.-far)+(gn(p*1.1)-.5)*.42*(1.-far*.6)); sn=max(sn,smoothstep(190.,300.,wP.y+m1*60.+m2*30.)*smoothstep(.62,.78,N.y));
 vec3 snc=vec3(.80,.85,.92)*(.9+.14*m3); c=mix(c,snc,sn); tN*=1.-sn*.55; tRough=mix(tRough,.62,sn);
 float burn=s.a*(.65+.5*m3); c=mix(c,vec3(.018,.016,.014),clamp(burn,0.,.92));
 tLit=s.b;
 vec3 zc=vec3(0.); float za=0.; for(int i=0;i<5;i++){ float q=abs(length(p-uZ[i].xy)-uZ[i].z); float e=max(1.1,fwidth(length(p-uZ[i].xy))*1.4); float l=(1.-smoothstep(e*.6,e*1.4,q)); za=max(za,l); zc=mix(zc,uZC[i],step(.001,l)); }
 diffuseColor.rgb=mix(c,zc,za*uZA*.75); float zGlow=za*uZA;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=tRough;')
      .replace('#include <normal_fragment_maps>', 'vec3 nw=normalize(N+vec3(tN.x,0.,-tN.y)*.95); normal=normalize((viewMatrix*vec4(nw,0.)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=tLit; reflectedLight.directSpecular*=tLit; reflectedLight.indirectDiffuse*=.72+.28*tLit;')
      .replace('#include <opaque_fragment>', 'outgoingLight+=zc*zGlow*.35;\n#include <opaque_fragment>')
  }
  trash.push(mat)
  const land = new THREE.Group()
  group.add(land)
  const grid = (x0, z0, nx, nz, st, drop, skip) => {
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), nor = new Float32Array(pos.length)
    const idx = []
    for (let j = 0; j <= nz; j += 1) for (let i = 0; i <= nx; i += 1) {
      const x = x0 + i * st, z = z0 + j * st, k = (j * (nx + 1) + i) * 3
      pos[k] = x; pos[k + 1] = map.height(x, z) - drop(x, z); pos[k + 2] = z
      nor.set(map.normal(x, z, Math.max(4, st * 0.6)), k)
    }
    for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) { if (skip?.(x0 + (i + 0.5) * st, z0 + (j + 0.5) * st)) continue; const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx)
    trash.push(g)
    const m = new THREE.Mesh(g, mat)
    m.receiveShadow = true
    land.add(m)
    return m
  }
  const st = high ? 4 : 8
  const C = 7, cs = map.ext * 2 / C
  for (let j = 0; j < C; j += 1) for (let i = 0; i < C; i += 1) grid(-map.ext + i * cs, -map.ext + j * cs, cs / st, cs / st, st, () => 0)
  const E = map.ext
  const inS = (x, z) => Math.abs(x) < E - 1 && Math.abs(z) < E - 1
  grid(-E * 5, -E * 5, high ? 200 : 100, high ? 200 : 100, E * 10 / (high ? 200 : 100), (x, z) => (inS(x, z) ? 14 : 0), (x, z) => Math.abs(x) < E - 80 && Math.abs(z) < E - 80)

  const trees = plantForest(renderer, group, map, bD, sky, high, trash)
  const grass = high && !sky.snow ? plantGrass(group, map, sky, trash) : null
  buildVillages(group, map, trash)
  if (map.sea) plantCoast(group, map, rD, rN, sky, high, trash)
  const uZA = u.uZA
  const ocean = map.sea ? buildOcean({ renderer, scene, map, sky: { ...sky, id: skyId, fold }, skyTex, high, zoneU, zoneC, zoneA: uZA, sea: skyId === 'fire' ? 0.8 : 1 }) : null

  let dirty = 0
  return {
    sky, group, dome, trees, ocean, land, zoneC, zoneA: u.uZA,
    scorch(x, z, r, a = 0.8) {
      const ci = (x + map.ext) / map.step, cj = (z + map.ext) / map.step, R = r / map.step
      for (let j = Math.floor(cj - R); j <= cj + R + 1; j += 1) for (let i = Math.floor(ci - R); i <= ci + R + 1; i += 1) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const d = Math.hypot(i - ci, j - cj) / R; if (d < 1) { const k = (j * n + i) * 4 + 3; splat[k] = Math.min(255, Math.max(splat[k], (1 - d * d) * a * 255)) } }
      dirty = 1
    },
    frame(cam, focus, t) {
      dome.position.copy(cam.position)
      trees.frame(cam)
      grass?.frame(cam, focus, t)
      ocean?.frame(cam, t)
      if (dirty && t - (this.last ?? -1) > 0.4) { splatTex.needsUpdate = true; dirty = 0; this.last = t }
    },
    dispose() { scene.remove(group); ocean?.dispose(); trees.dispose(); for (const x of trash) x.dispose?.(); scene.environment = null },
  }
}

/** 침엽수 가지 한 장(알파) */
function branchTexture(snow) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const g = c.getContext('2d')
  const r = rng(5)
  g.translate(128, 250)
  const needle = (x, y, a, l, col) => { g.strokeStyle = col; g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke() }
  const twig = (x, y, a, len, w) => {
    const n = Math.round(len / 2.2)
    for (let i = 0; i < n; i += 1) {
      const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t
      const l = 17 * (1 - t * 0.55) * w
      const v = 48 + r() * 66
      for (const s of [-1, 1]) for (let k = 0; k < 2; k += 1) needle(px, py, a + s * (0.7 + r() * 0.5), l * (0.7 + r() * 0.5), snow && r() < 0.13 ? `rgb(${168 + r() * 40},${170 + r() * 40},${174 + r() * 40})` : `rgb(${v * 0.74},${v * 0.92},${v * 0.56})`)
    }
    g.strokeStyle = '#2a2c1a'; g.lineWidth = 1.5 * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke()
  }
  twig(0, 0, -Math.PI / 2, 236, 1.1)
  for (let i = 0; i < 13; i += 1) { const t = 0.08 + i / 13 * 0.8; const y = -236 * t; const l = 104 * (1 - t * 0.78); twig(0, y, -Math.PI / 2 - 0.95 + r() * 0.12, l, 0.9); twig(0, y - 5, -Math.PI / 2 + 0.95 - r() * 0.12, l, 0.9) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** 활엽수 잎 뭉치 한 장(알파) */
function leafTexture(snow) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d'), r = rng(17)
  g.strokeStyle = '#3a3222'; g.lineWidth = 2
  for (let i = 0; i < 9; i += 1) { const a = i / 9 * 6.283 + r(); g.beginPath(); g.moveTo(128, 128); g.quadraticCurveTo(128 + Math.cos(a) * 50, 128 + Math.sin(a) * 50, 128 + Math.cos(a + 0.3) * 96, 128 + Math.sin(a + 0.3) * 96); g.stroke() }
  for (let i = 0; i < 520; i += 1) {
    const a = r() * 6.283, q = Math.sqrt(r()) * (88 + 26 * Math.sin(a * 5 + 1)), v = 62 + r() * 62 + i * 0.05, l = 6 + r() * 6
    g.save(); g.translate(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); g.rotate(r() * 6.283)
    g.fillStyle = snow ? `rgb(${v * 0.86},${v * 0.74},${v * 0.6})` : `rgb(${v * 0.78},${v * 0.98},${v * 0.46})`
    g.beginPath(); g.ellipse(0, 0, l, l * 0.52, 0, 0, 6.283); g.fill()
    g.strokeStyle = 'rgba(20,26,8,.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

function plantForest(renderer, group, map, bark, sky, high, trash) {
  const env = trash[0].texture
  const tex = branchTexture(sky.snow > 0), leaf = leafTexture(sky.snow > 0)
  trash.push(tex, leaf)
  /** 가지마다 그늘 값을 꼭짓점 색으로 담는다(안쪽과 아래는 어둡게) */
  const shade = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let q = 0; q < p.count; q += 1) c.fill(f(p.getX(q), p.getY(q), p.getZ(q)), q * 3, q * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
  // 침엽수: 가지를 나선으로 돌려 붙여 층이 드러나지 않게 한다(높이 1로 정규화, 실제 9~17m)
  const pine = (m, seed) => {
    const r = rng(seed), list = []
    for (let i = 0; i < m; i += 1) {
      const t = (i + 0.5) / m, k = 1 - (1 - t) ** 1.45, y = 0.09 + k * 0.86 + (r() - 0.5) * 0.035
      const len = (0.235 * (1 - k) ** 0.8 + 0.035) * (0.68 + r() * 0.5), a = i * 2.39996 + r() * 0.7
      const g = new THREE.PlaneGeometry(len * 1.15, len * 1.12, 1, 2); g.translate(0, len * 0.54, 0)
      const p = g.attributes.position
      for (let q = 0; q < p.count; q += 1) { const v = p.getY(q) / len; p.setZ(q, -v * v * len * (0.42 - k * 0.3)) }
      g.rotateZ((r() - 0.5) * 0.5); g.rotateX(Math.PI / 2 - k * 0.75 + (r() - 0.5) * 0.5); g.rotateY(-a); g.translate(0, y, 0)
      const nn = g.attributes.normal
      for (let q = 0; q < p.count; q += 1) { const v = new THREE.Vector3(p.getX(q), (p.getY(q) - y) * 0.6 + 0.09, p.getZ(q)).normalize(); nn.setXYZ(q, v.x, v.y, v.z) }
      list.push(g)
    }
    for (const a of [0, Math.PI / 2]) { const g = new THREE.PlaneGeometry(0.075, 0.15, 1, 2); g.translate(0, 0.945, 0); g.rotateY(a); const nn = g.attributes.normal; for (let q = 0; q < nn.count; q += 1) nn.setXYZ(q, 0, 1, 0); list.push(g) }
    return shade(mergeGeometries(list), (x, y, z) => 0.5 + 1.1 * Math.min(1, Math.hypot(x, z) * 3 + y * 0.25))
  }
  // 활엽수: 둥근 잎 덩이 여러 개를 모은 수관
  const broad = (blobs, per, seed) => {
    const r = rng(seed), list = []
    for (let i = 0; i < blobs; i += 1) {
      const a = i * 2.39996, t = i / (blobs - 1), y = i ? 0.47 + t * 0.34 : 0.64, R = 0.21 * Math.sqrt(1 - (t - 0.35) ** 2 * 1.6) * (i ? 1 : 0), cx = Math.cos(a) * R, cz = Math.sin(a) * R, br = 0.17 - t * 0.03
      for (let k = 0; k < per; k += 1) {
        const v = new THREE.Vector3(r() - 0.5, r() * 1.1 - 0.42, r() - 0.5).normalize(), w = 0.17 + r() * 0.09
        const g = new THREE.PlaneGeometry(w, w); g.rotateZ(r() * 6.283); g.lookAt(new THREE.Vector3(v.x + (r() - 0.5) * 1.2, v.y + (r() - 0.5) * 1.2, v.z + (r() - 0.5) * 1.2))
        g.translate(cx + v.x * br, y + v.y * br, cz + v.z * br)
        const p = g.attributes.position, nn = g.attributes.normal
        for (let q = 0; q < 4; q += 1) { const o = new THREE.Vector3(p.getX(q) - cx * 0.6, p.getY(q) - y + 0.05, p.getZ(q) - cz * 0.6).normalize(); nn.setXYZ(q, o.x, o.y, o.z) }
        const lit = 0.62 + (v.y * 0.5 + 0.5) * 0.62 + t * 0.2; list.push(shade(g, () => lit))
      }
    }
    return mergeGeometries(list)
  }
  const stem = (r0, r1, h) => { const g = new THREE.CylinderGeometry(r0, r1, h, 7, 1, true); g.translate(0, h / 2, 0); return g }
  const soft = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=vec3(0.); material.specularF90=0.;')
  }
  const barkMat = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 })
  barkMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(length(vViewPosition)<34.) discard;') }
  trash.push(barkMat)
  const S0 = 128
  const species = (map0, near, trunk, w) => {
    const leafMat = new THREE.MeshStandardMaterial({ map: map0, vertexColors: true, alphaTest: 0.2, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: sky.env * 1.5 })
    leafMat.onBeforeCompile = (sh) => { soft(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(length(vViewPosition)<34.) discard;') }
    // 먼 나무: 위 모델을 그대로 찍어 만든 빌보드
    const rt = new THREE.WebGLRenderTarget(S0, S0 * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace })
    const s = new THREE.Scene()
    s.add(new THREE.HemisphereLight(0xffffff, 0x8a8a78, 4.7))
    const flat = new THREE.MeshLambertMaterial({ map: map0, vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide }), wood = new THREE.MeshLambertMaterial({ color: 0x4a3a2a })
    s.add(new THREE.Mesh(near, flat), new THREE.Mesh(trunk, wood))
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, 1.03, 0, 0, 4); cam.position.set(0, 0, 2)
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping
    const old = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha()
    renderer.setClearColor(0x1c2a14, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); renderer.setRenderTarget(null)
    renderer.setClearColor(old, oa); renderer.toneMapping = tm; flat.dispose(); wood.dispose()
    const card = mergeGeometries([0, Math.PI / 2].map((a) => { const g = new THREE.PlaneGeometry(w, 1.03); g.translate(0, 0.515, 0); g.rotateY(a); const nn = g.attributes.normal, p = g.attributes.position; for (let q = 0; q < nn.count; q += 1) { const v = new THREE.Vector3(p.getX(q) * 1.6, 0.5, p.getZ(q) * 1.6).normalize(); nn.setXYZ(q, v.x, v.y, v.z) } return g }))
    const farMat = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.36, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.95, envMap: env, envMapIntensity: sky.env * 1.3 })
    farMat.onBeforeCompile = soft
    trash.push(near, trunk, leafMat, rt, card, farMat)
    return { near, trunk, leafMat, card, farMat }
  }
  const kinds = [species(tex, pine(high ? 120 : 58, 3), stem(0.005, 0.019, 0.9), 0.62), species(leaf, broad(high ? 11 : 7, high ? 15 : 9, 8), stem(0.012, 0.03, 0.62), 0.98)]

  // 심기
  const r = rng(map.seed * 31)
  const N = 9, cell = (map.ext * 2 + 1400) / N, O = -(map.ext + 700)
  const cells = Array.from({ length: N * N * 2 }, () => [])
  const gap = high ? 7.4 : 13
  const span = map.ext + 700
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3()
  for (let z = -span; z < span; z += gap) for (let x = -span; x < span; x += gap) {
    const px = x + r() * gap, pz = z + r() * gap, a = r(), b = r(), c = r()
    const out = Math.abs(px) > HALF || Math.abs(pz) > HALF
    const f = map.forest(px, pz)
    if (a > f * (out ? 0.3 : 0.8) + (map.roadAt(px, pz) < 0.02 && !map.flats.some((q0) => Math.hypot(px - q0[0], pz - q0[1]) < q0[2]) ? (out ? 0.002 : 0.008) : 0)) continue
    if (map.slope(px, pz) > 0.85 || (map.sea && map.height(px, pz) < 3)) continue
    // 골짜기와 숲 가장자리에는 활엽수, 높은 곳과 숲속에는 침엽수. 숲 언저리에는 덤불도 난다
    const low = f < 0.45, kind = Math.sin(px * 0.013 + map.seed) + Math.sin(pz * 0.017 - px * 0.005) + (low ? 0.7 : 0) + (r() - 0.5) * 0.9 - (sky.snow ? 1.1 : 0) > 0.35 ? 1 : 0, bush = kind && low && r() < 0.45
    const h = bush ? 2.2 + b * 2 : kind ? 7 + b * 6 : 8 + b * 8.5, fat = bush ? 1.5 : kind ? 0.95 : 0.92
    M.compose(v.set(px, map.height(px, pz) - (bush ? h * 0.24 : 0.3), pz), q.setFromAxisAngle(up, c * 6.28), s.set(h * (fat + a * 0.5), h, h * (fat + a * 0.5)))
    const i = Math.min(N - 1, Math.floor((px - O) / cell)), j = Math.min(N - 1, Math.floor((pz - O) / cell))
    cells[(j * N + i) * 2 + kind].push(M.clone(), b)
  }
  const blocks = []
  const tint = new THREE.Color()
  cells.forEach((list, k2) => {
    const k = k2 >> 1, { near, trunk, leafMat, card, farMat } = kinds[k2 & 1], m = list.length / 2
    if (!m) return
    const make = (g, mm, cast) => { const o = new THREE.InstancedMesh(g, mm, m); for (let i = 0; i < m; i += 1) { o.setMatrixAt(i, list[i * 2]); const b = list[i * 2 + 1]; o.setColorAt(i, tint.setRGB(0.8 + b * 0.45, 0.85 + ((b * 7) % 1) * 0.3, 0.75 + b * 0.25)) } o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); return o }
    const cx = O + (k % N + 0.5) * cell, cz = O + (Math.floor(k / N) + 0.5) * cell
    blocks.push({ x: cx, z: cz, near: [make(near, leafMat, true), make(trunk, barkMat, true)], far: make(card, farMat, true), n: m })
  })
  return {
    count: blocks.reduce((a, b) => a + b.n, 0),
    frame(cam) {
      const R = high ? 460 : 250
      for (const b of blocks) { const dx = Math.max(0, Math.abs(cam.position.x - b.x) - cell / 2), dz = Math.max(0, Math.abs(cam.position.z - b.z) - cell / 2); const n0 = Math.hypot(dx, dz, cam.position.y * 0.8) < R; b.near[0].visible = b.near[1].visible = n0; b.far.visible = !n0 }
    },
    dispose() { for (const b of blocks) { b.near.forEach((o) => o.dispose()); b.far.dispose() } },
  }
}

/** 카메라 둘레에만 나는 풀: 꼭짓점 셰이더가 높이표를 읽어 땅에 붙인다. */
function plantGrass(group, map, sky, trash) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const g = c.getContext('2d'); const r = rng(9)
  for (let i = 0; i < 120; i += 1) { const x = 14 + r() * 228, e = 1 - Math.abs(x / 128 - 1) ** 2 * 0.6, l = (38 + r() * 82) * e, k = (r() - 0.5) * 46, v = 84 + r() * 58, y = r() < 0.25 ? 1.12 : 0.94; const gr = g.createLinearGradient(0, 128, 0, 128 - l); gr.addColorStop(0, `rgb(${v * 0.62},${v * 0.66},${v * 0.36})`); gr.addColorStop(1, `rgb(${v * y * 0.96},${v},${v * 0.6})`); g.fillStyle = gr; const w = 1.5 + r() * 1.3; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x - w * 0.6, 128 - l * 0.6, x + k, 128 - l); g.quadraticCurveTo(x + w * 0.8, 128 - l * 0.55, x + w, 128); g.fill() }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const ht = new THREE.DataTexture(map.h, map.n, map.n, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true
  const rt = new Uint8Array(map.n * map.n); for (let i = 0; i < rt.length; i += 1) rt[i] = map.road[i] * 255
  const rd = new THREE.DataTexture(rt, map.n, map.n, THREE.RedFormat); rd.magFilter = THREE.LinearFilter; rd.needsUpdate = true; rd.unpackAlignment = 1
  const base = mergeGeometries([0, 1.05, 2.1].map((a) => { const p = new THREE.PlaneGeometry(1.3, 0.6); p.translate(0, 0.27, 0); p.rotateY(a); const nn = p.attributes.normal; for (let q = 0; q < nn.count; q += 1) nn.setXYZ(q, 0, 1, 0); return p }))
  const N = 42000, R = 64
  const geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.normal = base.attributes.normal; geo.attributes.uv = base.attributes.uv
  const off = new Float32Array(N * 3); for (let i = 0; i < N; i += 1) { off[i * 3] = r() * R * 2; off[i * 3 + 1] = r(); off[i * 3 + 2] = r() * R * 2 }
  geo.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 3)); geo.instanceCount = N
  const u = { uC: { value: new THREE.Vector2() }, uH: { value: ht }, uRd: { value: rd }, uT: { value: 0 }, uN: { value: map.n }, uE: { value: map.ext }, uSt: { value: map.step }, uSn: { value: sky.snow }, uF: { value: 1 } }
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.22, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, color: sky.snow ? new THREE.Color(1.25, 0.98, 0.72) : sky.sunCol === 0xffa365 ? new THREE.Color(1.15, 0.86, 0.6) : new THREE.Color(sky.tint[0] * 1.62, sky.tint[1] * 1.3, sky.tint[2] * 1.35), envMap: trash[0].texture, envMapIntensity: sky.env * 1.4 })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=vec3(0.); material.specularF90=0.;')
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aO; uniform vec2 uC; uniform sampler2D uH,uRd; uniform float uT,uN,uE,uSt,uF; ${GN}
float hT(ivec2 i){ return texelFetch(uH,clamp(i,ivec2(0),ivec2(int(uN)-1)),0).r; }
float hAt(vec2 p){ vec2 f=(p+uE)/uSt; ivec2 i=ivec2(floor(f)); vec2 t=fract(f); float a=hT(i),b=hT(i+ivec2(1,0)),c=hT(i+ivec2(0,1)),d=hT(i+ivec2(1,1)); return t.x+t.y<=1.?a+(b-a)*t.x+(c-a)*t.y:d+(c-d)*(1.-t.x)+(b-d)*(1.-t.y); }`)
      .replace('#include <begin_vertex>', `vec2 w=uC+mod(aO.xz-uC,${(R * 2).toFixed(1)})-${R.toFixed(1)}; float dd=length(w-uC);
 float keep=step(${sky.snow ? '.82' : '.4'},gn(w*.05)*.8+aO.y*.55)*(1.-smoothstep(.02,.1,texture2D(uRd,(w+uE)/(2.*uE)).r)); float sc=(.45+aO.y*.75)*${sky.snow ? '.75' : '1.'}*keep*(1.-smoothstep(${(R * 0.3).toFixed(1)},${R.toFixed(1)},dd))*uF*step(2.6*float(${map.sea ? 1 : 0}),hAt(w)+.001);
 float an=aO.y*50.; vec3 transformed=position*sc; transformed.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*transformed.xz; transformed.xz+=position.y*sc*.3*vec2(sin(uT*1.7+w.x*.12),cos(uT*1.3+w.y*.1)); transformed+=vec3(w.x,hAt(w)-.03,w.y);`)
  }
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true
  group.add(m); trash.push(tex, ht, rd, geo, mat, base)
  return { frame(cam, focus, t) { const h = cam.position.y - map.height(cam.position.x, cam.position.z); const far = cam.position.distanceTo(focus); u.uF.value = 1 - Math.min(1, Math.max(0, (far - 70) / 90)); m.visible = h < 85 && u.uF.value > 0.02; u.uC.value.set(cam.position.x + (focus.x - cam.position.x) * 0.6, cam.position.z + (focus.z - cam.position.z) * 0.6); u.uT.value = t } }
}

/** 해안: 갯바위와 자갈을 인스턴스로 뿌린다(한 번의 그리기로 수백 개) */
function plantCoast(group, map, rockD0, rockN0, sky, high, trash) {
  const r = rng(map.seed * 17 + 3)
  const shape = (seed) => { const g = new THREE.IcosahedronGeometry(1, high ? 3 : 2), p = g.attributes.position, q = rng(seed), ax = Array.from({ length: 9 }, () => new THREE.Vector3(q() - 0.5, q() - 0.5, q() - 0.5).normalize().multiplyScalar(0.62 + q() * 0.3)); const v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i); for (const a of ax) { const l = a.length(), d = v.dot(a) / l - l; if (d > 0) v.addScaledVector(a, -d / l) } p.setXYZ(i, v.x, v.y * 0.75, v.z) } g.computeVertexNormals(); return g }
  const mat = new THREE.MeshStandardMaterial({ map: rockD0, roughness: 0.9, envMapIntensity: 0.8 })
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rP; varying vec3 rN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 w=vec4(position,1.); vec3 nn=normal;\n#ifdef USE_INSTANCING\n w=instanceMatrix*w; nn=mat3(instanceMatrix)*nn;\n#endif\n rP=w.xyz; rN=normalize(nn); }')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 rP; varying vec3 rN;').replace('#include <map_fragment>', 'vec3 w3=abs(rN); w3/=w3.x+w3.y+w3.z; vec3 tx=texture2D(map,rP.zy/4.).rgb*w3.x+texture2D(map,rP.xz/4.).rgb*w3.y+texture2D(map,rP.xy/4.).rgb*w3.z; float wt=(1.-smoothstep(.2,1.5,rP.y)); diffuseColor.rgb*=mix(vec3(dot(tx,vec3(.33))),tx,.6)*mix(1.15,.42,wt);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.35,wt);')
  }
  trash.push(mat)
  const kinds = [shape(1), shape(2), shape(3)], lists = kinds.map(() => [])
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3()
  for (let z = -map.ext; z < map.ext; z += 9) for (let x = -map.ext; x < map.ext; x += 9) {
    const px = x + r() * 9, pz = z + r() * 9, h = map.height(px, pz), a = r(), b = r(), c = r(), d = r()
    if (h < -2.4 || h > 3.2) continue
    const clump = Math.sin(px * 0.021 + 1.3) * Math.sin(pz * 0.017) + Math.sin(px * 0.007 - pz * 0.009)
    if (a > Math.max(0.012, clump * 0.5 - 0.3) * (high ? 1 : 0.5)) continue
    const k = 0.6 + b * b * (clump > 0.7 ? 4.6 : 1.8)
    lists[Math.floor(c * 3)].push(M.compose(v.set(px, h + k * 0.12, pz), q.setFromEuler(e.set(d * 0.5, c * 40, b * 0.4)), s.set(k * (0.8 + d * 0.7), k * (0.6 + c * 0.6), k)).clone())
  }
  lists.forEach((l, i) => { trash.push(kinds[i]); if (!l.length) return; const o = new THREE.InstancedMesh(kinds[i], mat, l.length); l.forEach((m, j) => o.setMatrixAt(j, m)); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); trash.push(o) })
}

/** 바다 거점을 표시하는 부표 */
function buoy(b, z) { for (let i = 0; i < 8; i += 1) { const a = i / 8 * 6.283, x = z.x + Math.cos(a) * z.r, y = z.z + Math.sin(a) * z.r, c = [i % 2 ? 0xb52a1f : 0x1f6b3a, 0.5, 0, 0, 0]; b.cyl(x, 0.6, y, 1.5, 1.6, 'y', c, { seg: 18 }); b.cyl(x, 3.2, y, 0.5, 4, 'y', c, { seg: 10 }); b.cyl(x, 5.5, y, 0.28, 0.7, 'y', [0xffe9a0, 0.3, 0, 0, 0], { seg: 8 }) } }

/** 거점 마을과 양쪽 사령부 */
function buildVillages(group, map, trash) {
  const env = trash[0].texture, envI = trash[0].k
  const wall = (c) => [c, 0.92, 0, 0, 0]
  const r = rng(map.seed * 13)
  const b = new Bag(true)
  const house = (x, z, a, w, d, h, col, ruin) => {
    const y = map.height(x, z) - 0.4
    const sub = new Bag(true)
    const roof = [0x5c3a2c, 0x4a4d52, 0x6b4a36][Math.floor(r() * 3)]
    if (!ruin) {
      sub.box(0, h / 2, 0, w, h, d, wall(col), { c: 0.04 })
      sub.poly([[-w / 2 - 0.4, h, -d / 2 - 0.4], [-w / 2 - 0.4, h, d / 2 + 0.4], [w / 2 + 0.4, h, -d / 2 - 0.4], [w / 2 + 0.4, h, d / 2 + 0.4], [-w / 2 - 0.4, h + d * 0.36, 0], [w / 2 + 0.4, h + d * 0.36, 0]], wall(roof), { c: 0.06 })
      sub.box(w * 0.25, h + d * 0.3, d * 0.12, 0.7, d * 0.36, 0.7, wall(0x6a4438))
    } else {
      sub.box(-w / 2, h * 0.35, 0, 0.4, h * 0.7, d, wall(col)); sub.box(0, h * 0.25, -d / 2, w, h * 0.5, 0.4, wall(col)); sub.poly([[w / 2, 0, d / 2], [w / 2 - 0.4, 0, d / 2], [w / 2, h * 0.9, d / 2], [w / 2, 0, -d / 2], [w / 2 - 0.4, 0, -d / 2], [w / 2, h * 0.3, -d / 2]], wall(col), { c: 0.03 })
      for (let i = 0; i < 9; i += 1) sub.box((r() - 0.5) * w, 0.3, (r() - 0.5) * d, 0.6 + r() * 1.6, 0.5 + r() * 0.6, 0.6 + r() * 1.4, wall(0x6d645a), { rot: [r(), r() * 3, r()] })
    }
    if (!ruin) {
      const nw = Math.max(2, Math.round(w / 3)), nf = h > 5 ? 2 : 1
      for (let f = 0; f < nf; f += 1) for (let i = 0; i < nw; i += 1) both((s) => { const px = -w / 2 + w * (i + 0.5) / nw, py = 1.7 + f * 2.9; if (f === 0 && i === 0 && s > 0) { sub.box(px, 1.1, s * d / 2, 1.0, 2.2, 0.12, wall(0x3b2a20)); return } sub.box(px, py, s * d / 2, 1.15, 1.3, 0.14, wall(0xd8d4c8)); sub.box(px, py, s * (d / 2 + 0.05), 0.92, 1.08, 0.08, S.glass, { c: 0 }) })
      both((s) => { sub.box(s * w / 2, 1.8, 0, 0.14, 1.2, 1.1, wall(0xd8d4c8)); sub.box(s * (w / 2 + 0.05), 1.8, 0, 0.08, 1.0, 0.9, S.glass, { c: 0 }) })
    }
    for (const [g, s, f] of sub.list) { g.rotateY(-a); g.translate(x, y, z); b.list.push([g, s, f]) }
  }
  const cols = [0xb8ab94, 0xa89a86, 0xc2b8a4, 0x9a8f80, 0xb09078]
  for (const z of map.zones) {
    if (z.sea) { buoy(b, z); continue }
    const n = 15 + Math.floor(r() * 5)
    for (let i = 0; i < n; i += 1) { const a = i / n * 6.283 + r() * 0.4, d = 34 + (i % 2) * 28 + r() * 16; const x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d; if (map.roadAt(x, zz) > 0.05 || map.slope(x, zz) > 0.25 || (map.sea && map.height(x, zz) < 2.6)) continue; house(x, zz, a + 1.57 + (r() - 0.5) * 0.3, 9 + r() * 6, 7 + r() * 2.5, r() < 0.4 ? 5.8 : 3.4, cols[Math.floor(r() * 5)], r() < 0.28) }
    const y = map.height(z.x, z.z); b.cyl(z.x, y + 7, z.z, 0.11, 14, 'y', S.bare, { seg: 10 }); b.cyl(z.x, y + 0.2, z.z, 1.4, 0.6, 'y', wall(0x8a8478), { seg: 18 })
  }
  // 사령부: 컨테이너, 천막, 레이더 돛대, 방호벽
  map.bases.forEach((B, side) => {
    if (B.sea) return
    const s = side ? 1 : -1
    const at = (dx, dz, fn) => { const x = B.x + dx * -s * -1, z = B.z + dz; b.at(x, Math.min(...[[-5, -4], [5, -4], [-5, 4], [5, 4]].map(([i, j]) => map.height(x + i, z + j))) - 0.1, z, fn) }
    for (let i = 0; i < 6; i += 1) at(s * 90, -70 + i * 26, () => { const c = [0x4d5239, 0x5a5340, 0x3f4a3c][i % 3]; b.box(0, 1.35, 0, 6.1, 2.6, 2.45, wall(c)); for (let k = 0; k < 14; k += 1) both((q) => b.box(-2.8 + k * 0.43, 1.35, q * 1.24, 0.14, 2.3, 0.06, wall(c), { c: 0 })); if (i % 2) b.box(0.3, 3.95, 0.2, 6.1, 2.5, 2.45, wall(0x54503f)) })
    for (let i = 0; i < 10; i += 1) at(26 + Math.floor(i / 5) * 26, -66 + (i % 5) * 33, () => { b.poly([[-6, 0, -4], [-6, 0, 4], [6, 0, -4], [6, 0, 4], [-6, 2, -4], [-6, 2, 4], [6, 2, -4], [6, 2, 4], [-6, 4.4, 0], [6, 4.4, 0]], wall(0x565a42), { c: 0.08 }); b.box(6.05, 1.4, 0, 0.1, 2.6, 2.2, S.black) })
    // 지휘소: 2층 본관, 통신 돛대와 접시 안테나, 발전기
    at(-60, 0, () => {
      const W0 = wall(0x9a937f), W1 = wall(0x6b6656)
      b.box(0, 3.9, 0, 13, 8.2, 26, W0, { c: 0.06 }); b.box(0, 8.2, 0, 13.7, 0.5, 26.7, W1); b.box(0, 4.1, 0, 13.25, 0.32, 26.25, W1); b.box(0, 0.4, 0, 13.4, 1.3, 26.4, W1)
      for (let f = 0; f < 2; f += 1) for (let k = -4; k <= 4; k += 1) both((q) => { if (f === 0 && k === 0) return; b.box(q * 6.52, 2.5 + f * 3.8, k * 2.8, 0.12, 1.7, 1.6, wall(0xcfcabb), { c: 0 }); b.box(q * 6.57, 2.5 + f * 3.8, k * 2.8, 0.1, 1.45, 1.35, S.glass, { c: 0 }) })
      both((q) => { b.box(q * 6.55, 1.5, 0, 0.14, 2.7, 2.3, S.black); b.box(q * 7.6, 3.2, 0, 2.4, 0.22, 3.6, W1) })
      b.cyl(-3, 14.5, 8, 0.22, 13, 'y', S.bare, { seg: 10 }); for (const [y, l] of [[13, 3.2], [16, 2.4], [19, 1.6]]) { b.box(-3, y, 8, 0.12, 0.12, l, S.bare, { c: 0 }); b.box(-3, y, 8, l, 0.12, 0.12, S.bare, { c: 0 }) }
      b.cyl(2, 9.4, -7, 0.35, 2, 'y', S.paintDark, { seg: 12 }); b.cyl(2.2, 10.7, -7, 1.7, 0.35, 'x', S.radome, { seg: 28 }); b.cyl(2, 10.1, 1, 1.5, 3, 'y', S.radome, { seg: 28 })
      for (const k of [-10, -4, 4]) b.box(-3.5, 9, k, 2, 1.3, 1.6, wall(0x8a8a82)); for (const k of [-3, 3]) b.box(0, 1.1, 17 + k * 0.7, 3.4, 2.2, 1.7, wall(0x4b5038), { c: 0.08 })
    })
    // 헬기장, 투광등, 흙주머니 엄폐호, 보급품 더미
    const pad = (dx, dz) => { const x = B.x + dx * s, z = B.z + dz; let y = -99; for (let k = 0; k < 12; k += 1) y = Math.max(y, map.height(x + Math.cos(k) * 13, z + Math.sin(k) * 13), map.height(x + Math.cos(k) * 6, z + Math.sin(k) * 6)); b.at(x, y - 0.3, z, () => { b.cyl(0, -1.45, 0, 13, 4, 'y', wall(0x77766f), { seg: 40 }); for (let k = 0; k < 28; k += 1) { const q = k / 28 * 6.283; b.box(Math.cos(q) * 11, 0.57, Math.sin(q) * 11, 1.7, 0.03, 0.5, wall(0xd9d6c8), { c: 0, rot: [0, -q + Math.PI / 2, 0] }) } both((q) => b.box(q * 2.4, 0.57, 0, 0.9, 0.03, 8, wall(0xd9d6c8), { c: 0 })); b.box(0, 0.57, 0, 4.2, 0.03, 0.9, wall(0xd9d6c8), { c: 0 }) }) }
    pad(72, -122); pad(72, 124)
    for (const [dx, dz] of [[112, -100], [112, 100], [30, -60], [30, 60], [-112, -24], [-112, 24]]) at(-dx, dz, () => { b.cyl(0, 5.5, 0, 0.16, 11, 'y', S.bare, { seg: 8 }); b.box(0, 11, 0, 0.35, 0.7, 3.2, S.paintDark, { c: 0.06 }); for (let k = -1; k <= 1; k += 1) b.box(-s * 0.2, 11, k, 0.12, 0.5, 0.7, [0xfff2cf, 0.3, 0, 0, 0], { c: 0 }); b.box(0, 0.5, 0, 1.3, 1, 1.3, wall(0x8a8478)) })
    for (const dz of [-34, 34]) at(-148, dz, () => { for (let k = 0; k < 11; k += 1) for (let j = 0; j < 4; j += 1) { const q = -1.7 + (k + (j % 2) * 0.5) * 0.31; b.box(Math.cos(q) * -3.4 * s, 0.2 + j * 0.26, Math.sin(q) * 3.4, 0.5, 0.27, 1.02, wall([0x8d8262, 0x82785a, 0x978b6a][(k + j) % 3]), { c: 0.1, rot: [0, q * s, 0] }) } })
    for (const [dx, dz] of [[72, 40], [76, -44], [40, 24]]) at(-dx, dz, () => { for (let k = 0; k < 9; k += 1) b.box((k % 3) * 2.1 - 2, 0.65 + Math.floor(k / 6) * 1.15, Math.floor(k / 3) % 2 * 1.7, 1.7 + (k % 2) * 0.2, 1.1, 1.4, wall([0x5b5a3c, 0x6d5a3c, 0x4b5038][k % 3]), { c: 0.04 }); for (let k = 0; k < 6; k += 1) b.cyl(4.4 + (k % 3) * 0.72, 0.6, (k > 2 ? 0.72 : 0), 0.32, 0.95, 'y', wall([0x4b5038, 0x6a3b2a][k % 2]), { seg: 14 }) })
    for (let i = 0; i < 16; i += 1) { const a = i / 16 * Math.PI * 1.1 - 0.55 * Math.PI + (side ? Math.PI : 0); if (Math.abs(Math.sin(a)) < 0.2) continue; const x = B.x + Math.cos(a) * 165, z = B.z + Math.sin(a) * 165; if (map.roadAt(x, z) > 0.05) continue; const sub = new Bag(true); sub.box(0, 0.8, 0, 1.6, 2.2, 12, wall(0x857a5e), { c: 0.15 }); for (const [g, q] of sub.list) { g.rotateY(-a); g.translate(x, map.height(x, z), z); b.list.push([g, q, false]) } }
  })
  const g = b.build()
  const m = new THREE.Mesh(g, paintMaterial({ mode: 'plain', c: [0x4d5239], dust: 0.12 }, { quality: 1 }))
  m.material.envMap = env; m.material.envMapIntensity = envI
  // 기와 줄, 벽돌, 미장 얼룩. 높이와 벽을 따라가는 좌표로 그려 집이 어느 쪽을 보든 줄이 맞는다
  const paint = m.material.onBeforeCompile
  m.material.onBeforeCompile = (sh) => {
    paint(sh)
    const mark = 'vec3 base=mix(vc,cam*vc,vSurf.z);'
    if (!sh.fragmentShader.includes(mark)) throw new Error('마을 재질을 붙일 곳이 없다')
    sh.fragmentShader = sh.fragmentShader.replace(mark, `${mark}
 { vec2 nh=vON.xz/max(length(vON.xz),1e-3); float uu=dot(p.xz,vec2(-nh.y,nh.x)), fade=1.-smoothstep(.12,.45,fwidth(uu)+fwidth(p.y)); float warm=step(vc.g*1.02,vc.r);
  if(vON.y>.3&&vON.y<.96&&vSurf.x>.8&&vc.g<=vc.r*1.12){ float rw=p.y/.17, ro=floor(rw), fr=fract(rw), co=fract(uu/.26+mod(ro,2.)*.5); float t=smoothstep(0.,.25,fr)*(.75+.25*sin(co*3.14159)); base*=mix(1.,.55+.6*t,fade)*(.72+.6*kh(vec3(ro,floor(uu/.26+mod(ro,2.)*.5),4.))*fade+.3*(1.-fade)); base=mix(base,vec3(.075,.085,.04),smoothstep(.56,.74,kf(p*.55))*.6); }
  else if(an.y<.3&&vSurf.x>.8&&warm>.5&&dot(vc,vec3(1.))>.55){ float st=kf(vec3(uu*.35,p.y*.5,7.)); if(vc.r>vc.b*1.62){ float rw=p.y/.1, ro=floor(rw), bx=uu/.26+mod(ro,2.)*.5; float mo=max(1.-smoothstep(.0,.16,fract(rw)),1.-smoothstep(.0,.07,fract(bx))); base*=mix(1.,.72+.5*kh(vec3(ro,floor(bx),2.)),fade); base=mix(base,vec3(.38,.35,.31),mo*.6*fade); }
   base*=.74+.5*st; base*=1.-.28*smoothstep(.45,.8,kn(vec3(uu*2.2,p.y*.22,3.))); } }`)
  }
  m.material.customProgramCacheKey = () => 'village'
  m.castShadow = m.receiveShadow = true
  group.add(m); trash.push(g, m.material)
}
