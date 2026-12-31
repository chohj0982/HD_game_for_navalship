// 비행기 둘레의 눈에 보이는 공기 흐름. 독립 모듈: three.js만 쓴다.
// 응결 구름(천음속·급기동), 날개 끝·스트레이크 와류, 비행운, 에프터버너 불꽃과 충격파 무늬, 엔진 뒤 아지랑이.
// 쓰는 법: const a = new Airflow(def, { high }); 기체 그룹.add(a.body); 장면.add(a.world); 매 프레임 a.frame(state, dt)
// 좌표는 기수 +x, 위 +y, 오른쪽 +z(m). def.origin이 기준점이고 world 쪽은 state.p(실제 위치)를 원점에 둔 좌표다.
import * as THREE from 'three'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const NOISE = `float n3h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(n3h(i),n3h(i+vec3(1,0,0)),f.x),mix(n3h(i+vec3(0,1,0)),n3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(n3h(i+vec3(0,0,1)),n3h(i+vec3(1,0,1)),f.x),mix(n3h(i+vec3(0,1,1)),n3h(i+vec3(1,1,1)),f.x),f.y),f.z); }`
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const EYE = 'varying vec3 vP; varying vec3 vE; void main(){ vP=position; vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'

/** 응결이 얼마나 생기는지: 습도 h(0~1), 마하, 양력계수, 온도 K → 0~1 값들 */
export function condensation({ mach, CL, T, h }) {
  const wet = clamp(Math.exp((T - 288) / 13), 0, 1.3), gap = (1 - h) * 22 // 이슬점까지 남은 온도
  const dT = 0.36 * mach * mach * Math.max(0, CL) * T
  const cone = Math.exp(-(((mach - 0.985) / (mach > 0.985 ? 0.05 : 0.035)) ** 2)) * smooth(17, 6, gap) * clamp(wet * 1.4, 0, 1)
  return { cone, wing: smooth(gap + 1, gap + 26, dT) * clamp(wet * 1.3, 0, 1), tip: smooth(gap * 1.8 + 7, gap * 1.8 + 28, dT * 1.5) * clamp(wet * 1.5, 0, 1) }
}
/** 비행운이 생기는지: 영하 40도 아래에서 습할수록 오래 남는다 */
export const contrail = ({ T, h, alt }) => smooth(236, 230, T) * smooth(7000, 8200, alt) * (0.45 + 0.55 * h)

// ---- 긴 꼬리: 지나온 자리를 따라 늘어선 띠 ----
class Trail {
  constructor(mat, { n, life, w0, grow, gap, delay = 0 }) {
    Object.assign(this, { n, life, w0, grow, gap, delay }); this.P = [] // [x,y,z,나이,세기]
    const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 6); this.at = new Float32Array(n * 6)
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aA', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage))
    const I = []; for (let i = 0; i < n - 1; i += 1) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } g.setIndex(I); g.setDrawRange(0, 0)
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.run = 0
  }
  /** o: 원점의 실제 위치, e: 지금 내뿜는 점(원점 기준), k: 세기, wind: 공기 속도 */
  frame(o, e, k, dt, cam, wind) {
    const P = this.P, X = o.x + e.x, Y = o.y + e.y, Z = o.z + e.z
    for (const p of P) { p[3] += dt; p[0] += wind.x * dt; p[2] += wind.z * dt }
    while (P.length && (P[P.length - 1][3] > this.life || P.length >= this.n - 1)) P.pop()
    const l = P[0], d = l ? Math.hypot(X - l[0], Y - l[1], Z - l[2]) : 1e9
    if (d > 2e4) P.length = 0
    if (dt > 0 && (k > 0.01 || (l && l[4] > 0.01)) && d > this.gap) { this.run += d < 1e8 ? d : 0; P.unshift([X, Y, Z, 0, k, this.run]) }
    const vis = P.some((p) => p[4] > 0.01); this.mesh.visible = vis; if (!vis) return
    const L = [[X, Y, Z, 0, k, this.run + (d < 1e8 ? d : 0)], ...P], n = Math.min(L.length, this.n), a = this.pos, b = this.at, c = cam.position
    for (let i = 0; i < n; i += 1) {
      const p = L[i], q = L[Math.min(n - 1, i + 1)], r = L[Math.max(0, i - 1)], x = p[0] - o.x, y = p[1] - o.y, z = p[2] - o.z
      let tx = r[0] - q[0], ty = r[1] - q[1], tz = r[2] - q[2]; const vx = x - c.x, vy = y - c.y, vz = z - c.z
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx; const s = Math.hypot(sx, sy, sz) || 1, w = (this.w0 + this.grow * Math.sqrt(p[3])) / s; sx *= w; sy *= w; sz *= w; tx = ty = tz = 0; void tx; void ty; void tz
      const al = p[4] * smooth(0, 1, this.delay ? p[3] / this.delay : 1) * (1 - p[3] / this.life) ** 1.2
      a.set([x - sx, y - sy, z - sz, x + sx, y + sy, z + sz], i * 6); b.set([-1, al, p[5], 1, al, p[5]], i * 6)
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aA.needsUpdate = true; this.geo.setDrawRange(0, (n - 1) * 6)
  }
}
const trailMat = (u, rough) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...u, uN: { value: rough } },
  vertexShader: 'attribute vec3 aA; varying vec3 vA; void main(){ vA=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 uLit,uShade; uniform vec2 uN; varying vec3 vA; ${NOISE} void main(){ float e=vA.x; float n=n3(vec3(vA.z*uN.x,e*1.3,3.))*.65+n3(vec3(vA.z*uN.x*3.1,e*3.,9.))*.35; float w=1.-uN.y*.55*n; float a=vA.y*(1.-smoothstep(0.,1.,abs(e)/w))*mix(1.,.45+.8*n,uN.y); if(a<.004) discard; vec3 c=mix(uShade,uLit,.55+.35*e*.6+.2*n); gl_FragColor=vec4(c,min(a,.95)); ${OUT} }`,
})

// ---- 응결 구름: 기체 둘레 상자 안을 따라가며 밀도를 더한다 ----
const vapourMat = (u, steps) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, uniforms: u, vertexShader: EYE,
  fragmentShader: `uniform vec3 uB0,uB1,uLit,uShade,uSunB; uniform vec4 uW,uW2; uniform vec3 uK; uniform vec2 uF; uniform float uT; varying vec3 vP; varying vec3 vE; ${NOISE}
  // uW: 앞전 뿌리 x, 뿌리 시위, 끝 시위, 후퇴각 tan / uW2: 반폭, 날개 높이 y, 상반각 tan, 구름 높이 / uF: 동체 반지름, 길이
  float dens(vec3 p){ float r=length(p.yz), d=0.; float az=atan(p.z,p.y); vec3 q=vec3(p.x+uT,p.yz);
    if(uK.x>.01){ float x0=uW.x+uW.y*.12, len=uW.y*1.25, t=(x0-p.x)/len; float R=uF.x*.9+(uW2.x*1.02-uF.x*.9)*pow(clamp(t,0.,1.),.85); float th=mix(.05,.3,t)*uW2.x; float s=smoothstep(R+th*.25,R-th*.25,r)*mix(smoothstep(R-th*2.2,R-th*.2,r),1.,smoothstep(.72,1.,t)*.8);
      float edge=smoothstep(0.,.12,t)*smoothstep(1.02+.02*sin(az*5.+uT*.3),.985,t); d+=uK.x*s*edge*(.18+t*t*1.6)*(.25+1.2*smoothstep(.2,.8,n3(vec3(q.x*.5,az*6.,r*.9))*.6+n3(vec3(q.x*1.4,az*15.,r*2.2))*.4)); }
    float z=abs(p.z), wz=clamp((z)/uW2.x,0.,1.); float le=uW.x-z*uW.w, ch=mix(uW.y,uW.z,wz), yw=uW2.y+z*uW2.z; float c=(le-p.x)/ch, h=p.y-yw;
    if(uK.y>.01&&z<uW2.x*1.03&&c>.04&&c<2.4&&h>-.12){ float top=uW2.w*(.18+.95*smoothstep(.05,.8,c))*(1.-.45*wz); float n=n3(vec3(q.x*.9,p.z*1.1,h*1.6))*.6+n3(vec3(q.x*2.3,p.z*2.7,h*3.5))*.4; float b=smoothstep(top,top*.2,h+n*top*.55)*smoothstep(.04,.2,c)*(1.-smoothstep(1.,1.25+1.05*n*uK.y,c)); d+=uK.y*b*(1.-smoothstep(.93,1.03,wz))*(.35+1.1*n)*1.5; }
    return d; }
  void main(){ vec3 rd=normalize(vP-vE); vec3 iv=1./rd, l0=uB0, l1=uB1; if(uK.x<.01){ l0.y=uW2.y-.15; l1.y=uW2.y+max(0.,uW2.z)*uW2.x+uW2.w*1.5; } vec3 a=(l0-vE)*iv, b=(l1-vE)*iv; vec3 mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,mn.y),max(mn.z,0.)), t1=min(mx.x,min(mx.y,mx.z)); if(t1<=t0) discard;
    // 동체와 날개 뒤쪽은 가려진다
    { float A=dot(rd.yz,rd.yz), B=dot(vE.yz,rd.yz), C=dot(vE.yz,vE.yz)-uF.x*uF.x, D=B*B-A*C; if(D>0.){ float h=(-B-sqrt(D))/A; float x=vE.x+rd.x*h; if(h>0.&&abs(x)<uF.y*.47) t1=min(t1,h); } }
    if(vE.y<uW2.y){ float h=(uW2.y-vE.y)/rd.y; if(h>0.){ vec3 p=vE+rd*h; float z=abs(p.z), c=(uW.x-z*uW.w-p.x)/mix(uW.y,uW.z,clamp(z/uW2.x,0.,1.)); if(z<uW2.x&&c>0.&&c<1.) t1=min(t1,h); } }
    if(t1<=t0) discard;
    float N=${steps}., st=(t1-t0)/N, t=t0+st*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); float T=1.; vec3 L=vec3(0.); float ph=.75+.5*pow(max(dot(rd,uSunB),0.),4.);
    for(int i=0;i<${steps};i++){ vec3 p=vE+rd*t; float d=dens(p)*.55; if(d>.004){ float sh=exp(-dens(p+uSunB*.9)*1.1); float k=1.-exp(-d*st); L+=T*k*mix(uShade,uLit*ph,sh); T*=1.-k; if(T<.03) break; } t+=st; }
    float al=1.-T; if(al<.004) discard; gl_FragColor=vec4(L/al,al); ${OUT} }`,
})

// ---- 에프터버너 불꽃: 충격파 무늬는 압력비(고도)에 따라 길어지고 부푼다 ----
const plumeMat = (u) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: EYE.replace('vP=position;', 'vP=position*vec3(uL,1.,1.);').replace('.xyz; gl', '.xyz*vec3(uL,1.,1.); gl').replace('varying', 'uniform float uL; varying'),
  fragmentShader: `uniform float uP,uT,uL,uS,uG,uDay; varying vec3 vP; varying vec3 vE; ${NOISE}
  // 노즐 반지름을 1로 본 좌표. uL 길이, uS 무늬 간격, uG 부푸는 정도
  void main(){ vec3 rd=normalize(vP-vE), lo=vec3(-uL,-2.4,-2.4), hi=vec3(0.,2.4,2.4), iv=1./rd, a=(lo-vE)*iv,b=(hi-vE)*iv, mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,mn.y),max(mn.z,0.)), t1=min(mx.x,min(mx.y,mx.z)); if(t1<=t0) discard;
    // 불꽃 원통 안으로 구간을 좁힌다
    float A=dot(rd.yz,rd.yz)+1e-5,B=dot(vE.yz,rd.yz),R=1.15+uG,C=dot(vE.yz,vE.yz)-R*R,D=B*B-A*C; if(D<=0.) discard; D=sqrt(D); t0=max(t0,(-B-D)/A); t1=min(t1,(-B+D)/A); if(t1<=t0) discard;
    float st=(t1-t0)/22., t=t0+st*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 E=vec3(0.);
    for(int i=0;i<22;i++){ vec3 p=vE+rd*t; float x=-p.x, r=length(p.yz), k=x/uL; float fl=n3(vec3(x*1.3+uT*26.,p.yz*2.2)); float ph=x/uS, cell=fract(ph), id=floor(ph+.5); float bul=1.+uG*(.5-.5*cos(ph*6.2832))*exp(-ph*.35); float rj=(.96-.42*k+.05*(fl-.5))*bul;
      float body=smoothstep(rj,rj*.35,r)*pow(1.-k,1.6)*(.65+.7*fl);
      float dx=abs(ph-id)*2., cone=smoothstep(.42*(1.-dx*1.7),.0,r/bul)*step(dx,.6)*step(.5,id); float dia=cone*exp(-id*.34)*(1.-k);
      float disc=exp(-pow((ph-id)*9.,2.))*(1.-smoothstep(.05,.34,r))*step(.5,id)*exp(-id*.4);
      vec3 col=mix(vec3(.42,.38,1.),vec3(1.,.42,.12),smoothstep(.02,.55,k+fl*.12)); col=mix(col,vec3(1.,.72,.45),(1.-smoothstep(.1,.8,r))*(1.-smoothstep(0.,.35,k))*.7);
      E+=(col*body*.55+vec3(1.,.86,.72)*dia*2.1+vec3(1.,.95,.92)*disc*2.6)*st; t+=st; }
    E*=uP*mix(1.9,.95,uDay); gl_FragColor=vec4(E,1.); ${OUT} }`,
})
const glowMat = (u) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uP,uN,uT; varying vec2 v; void main(){ float r=length(v),a=atan(v.y,v.x); if(r>1.) discard; float ring=(1.-smoothstep(.8,.95,r))*smoothstep(.2,.55,r); float sp=.75+.25*cos(a*24.); vec3 c=vec3(1.,.3,.08)*uN*.35*ring*sp+(vec3(1.,.62,.32)*ring*sp*1.5+vec3(1.,.85,.7)*(1.-smoothstep(0.,.65,r))*1.6)*uP*(.92+.08*sin(uT*60.)); gl_FragColor=vec4(c,1.); ${OUT} }`,
})

// ---- 아지랑이: 화면을 한 번 더 지나며 엔진 뒤 뜨거운 공기 자리를 일렁이게 한다 ----
export const HeatShader = {
  uniforms: { tDiffuse: { value: null }, uA: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uB: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uT: { value: 0 }, uAs: { value: 1 } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 uA[4],uB[4]; uniform float uT,uAs; varying vec2 v; ${NOISE}
  void main(){ vec2 o=vec2(0.); vec2 p=v*vec2(uAs,1.); for(int i=0;i<4;i++){ if(uA[i].w<=0.) continue; vec2 a=uA[i].xy*vec2(uAs,1.),b=uB[i].xy*vec2(uAs,1.),d=b-a; float k=clamp(dot(p-a,d)/max(dot(d,d),1e-6),0.,1.); float r=mix(uA[i].z,uB[i].z,k),q=length(p-a-d*k)/max(r,1e-4); if(q>1.) continue; float f=(1.-q*q)*uA[i].w*smoothstep(0.,.05,k)*(1.-k)*r; vec2 s=(p-a)/max(r,.004); o+=(vec2(n3(vec3(s*2.6,uT*7.)),n3(vec3(s*2.6+9.,uT*7.+4.)))-.5)*f*.62; } gl_FragColor=texture2D(tDiffuse,v+o/vec2(uAs,1.)); }`,
}

export class Airflow {
  /** def: { span, L, r(동체 반지름), wing:{x,cr,ct,tan,y,di}, tips:[[x,y,z]…], strakes, jets:[[x,y,z,r]…], ab } */
  constructor(def, { high = true } = {}) {
    this.d = def; this.high = high; this.body = new THREE.Group(); this.world = new THREE.Group(); this.trash = []
    const S = this.lit = { uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.65, 0.7) } }
    const w = def.wing, H = def.span / 2
    if (w) {
      const lo = new THREE.Vector3(w.x - Math.max(w.cr * 2.2, H * 1.25), -H * 1.1, -H * 1.12), hi = new THREE.Vector3(w.x + H * 0.1, H * 1.1, H * 1.12), g = new THREE.BoxGeometry(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z); g.translate((hi.x + lo.x) / 2, (hi.y + lo.y) / 2, (hi.z + lo.z) / 2)
      this.vu = { ...S, uB0: { value: lo }, uB1: { value: hi }, uSunB: { value: new THREE.Vector3(0, 1, 0) }, uW: { value: new THREE.Vector4(w.x, w.cr, w.ct, w.tan) }, uW2: { value: new THREE.Vector4(H, w.y, w.di ?? 0, Math.min(1.5, H * 0.17)) }, uK: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector2(def.r, def.L) }, uT: { value: 0 } }
      const m = this.vap = new THREE.Mesh(g, vapourMat(this.vu, high ? 26 : 13)); m.renderOrder = 13; m.visible = false; this.body.add(m); this.trash.push(g, m.material)
    }
    const thin = trailMat(S, new THREE.Vector2(0.5, 0.45)), con = trailMat(S, new THREE.Vector2(0.018, 1)); this.trash.push(thin, con)
    const big = def.span > 25
    const add = (mat, at, kind, o) => { const t = new Trail(mat, o); t.at0 = new THREE.Vector3(...at); t.kind = kind; this.world.add(t.mesh); this.trash.push(t.geo); return t }
    this.trails = [
      ...(def.tips ?? []).map((p) => add(thin, p, 'tip', { n: 60, life: big ? 1.6 : 0.9, w0: big ? 0.1 : 0.045, grow: big ? 0.28 : 0.16, gap: big ? 3 : 2.5 })),
      ...(def.strakes ?? []).map((p) => add(thin, p, 'lex', { n: 26, life: 0.13, w0: 0.07, grow: 1.1, gap: 0.9 })),
      ...(def.edges ?? []).map((p) => add(thin, p, 'edge', { n: 40, life: 0.8, w0: 0.1, grow: 0.3, gap: 3 })),
      ...(high || (def.jets ?? []).length < 3 ? def.jets ?? [] : [def.jets[0], def.jets[1]]).map((p) => add(con, p, 'con', { n: high ? 150 : 80, life: 75, w0: p[3] * 0.7, grow: def.span * 0.065, gap: 45, delay: 0.35 })),
    ]
    this.plumes = []
    if (def.ab) for (const [x, y, z, r] of def.jets) {
      const u = { uP: { value: 0 }, uT: { value: 0 }, uL: { value: 9 }, uS: { value: 1.9 }, uG: { value: 0.1 }, uDay: { value: 1 }, uN: { value: 0 } }
      const g = new THREE.BoxGeometry(1, 4.8, 4.8); g.translate(-0.5, 0, 0); const m = new THREE.Mesh(g, plumeMat(u)); m.position.set(x, y, z); m.scale.setScalar(r); m.renderOrder = 14; m.visible = false
      const dg = new THREE.CircleGeometry(1, 40); dg.rotateY(-Math.PI / 2); const disc = new THREE.Mesh(dg, glowMat(u)); disc.position.set(x + r * 0.12, y, z); disc.scale.setScalar(r * 0.96); disc.renderOrder = 13
      this.body.add(m, disc); this.plumes.push({ m, g, u, disc, len: 9 }); this.trash.push(g, dg, m.material, disc.material)
    }
    // 불꽃이 기체와 땅을 비추는 빛
    if (def.ab && high) { const [x, y] = def.jets[0]; this.glow = new THREE.PointLight(0xff9a50, 0, 90, 1.6); this.glow.position.set(x - 3, y, 0); this.body.add(this.glow) }
  }
  /** s: { p, q, V, mach, alt, T, rho, CL, h(습도), abl, n1, wind, cam, sun(색), sunI, sky(색), amb, sunDir, night, cloud(지금 구름 안 0~1) } */
  frame(s, dt, t) {
    const k = this.k = condensation(s), L = this.lit
    L.uLit.value.copy(s.sun).multiplyScalar(s.sunI * 0.3).add(TC.copy(s.sky).multiplyScalar(s.amb * 0.55)); L.uShade.value.copy(s.sky).multiplyScalar(s.amb * 0.62).add(TC.copy(s.sun).multiplyScalar(s.sunI * 0.045))
    if (this.vap) {
      const u = this.vu, e = Math.min(1, (dt || 0.02) * 7); u.uK.value.x += (k.cone - u.uK.value.x) * e; u.uK.value.y += (k.wing - u.uK.value.y) * e; u.uT.value = (u.uT.value + s.V * dt * 0.5) % 4000
      this.vap.visible = u.uK.value.x > 0.02 || u.uK.value.y > 0.02; if (this.vap.visible) u.uSunB.value.copy(s.sunDir).applyQuaternion(Q.copy(s.q).invert())
    }
    const con = contrail(s) * (s.n1 > 0.2 ? 1 : 0)
    for (const r of this.trails) {
      const a = r.kind === 'tip' ? k.tip * 0.8 : r.kind === 'edge' ? k.tip * 0.5 * (s.flap ?? 0) : r.kind === 'lex' ? smooth(0.12, 0.24, s.alpha) * Math.max(k.tip, k.wing) * 0.85 : con * 0.9
      if (!a && !r.P.length) { r.mesh.visible = false; continue }
      r.frame(s.p, V1.copy(r.at0).applyQuaternion(s.q), a, dt, s.cam, s.wind)
    }
    // 불꽃: 높이 오를수록 바깥 압력이 낮아 길고 통통해진다
    const pr = clamp(Math.sqrt(1.225 / Math.max(0.08, s.rho)), 1, 3.2)
    for (const p of this.plumes) {
      const u = p.u, a = s.abl; u.uP.value = a > 0.01 ? (0.35 + 0.65 * a) * smooth(0, 0.15, a) : 0; u.uN.value = smooth(0.55, 1, s.n1); u.uT.value = t % 100; u.uDay.value = 1 - s.night
      u.uS.value = 1.55 + 0.75 * (pr - 1); u.uG.value = 0.06 + 0.34 * (pr - 1) / 2.2; u.uL.value = (5 + 6.5 * a) * (0.8 + 0.2 * pr); p.m.visible = a > 0.01; p.m.scale.set(this.r0(p) * u.uL.value, this.r0(p), this.r0(p)); p.disc.visible = u.uP.value + u.uN.value > 0.02
    }
    if (this.glow) this.glow.intensity = s.abl * (0.05 + s.night * 0.8) * 300 * (0.94 + 0.06 * Math.sin(t * 70))
  }
  r0(p) { return p.disc.scale.x / 0.96 }
  /** 아지랑이 자리: 화면 좌표로 옮겨 HeatShader에 넣는다. 보일 만큼 있으면 true */
  heat(u, s, cam, w, h) {
    let any = false; const f = V2.set(1, 0, 0).applyQuaternion(s.q), J = this.d.jets ?? [], n = Math.min(4, J.length), face = smooth(0.75, 0.35, V3.copy(cam.position).normalize().dot(f)); u.uAs.value = w / h
    for (let i = 0; i < 4; i += 1) {
      const A = u.uA.value[i], B = u.uB.value[i]; A.w = 0; if (i >= n) continue
      const [x, y, z, r] = J[i], len = r * (s.V > 40 ? 16 : 12) * (0.4 + s.n1), pt = (o, X, rad) => { V1.set(X, y, z).applyQuaternion(s.q); const d = V1.distanceTo(cam.position), dep = V1.clone().sub(cam.position).dot(cam.getWorldDirection(V3)); V1.project(cam); o.x = V1.x * 0.5 + 0.5; o.y = V1.y * 0.5 + 0.5; o.z = rad / (d * Math.tan(cam.fov * Math.PI / 360) * 2); return dep }
      const a = pt(A, x - r * 0.5, r * 1.1), b = pt(B, x - len, r * 2.6); if (a < 1 || b < 1 || A.x < -0.4 || A.x > 1.4) continue
      A.w = face * (0.25 + 0.75 * s.n1 + s.abl * 0.8) * smooth(0.002, 0.012, A.z); any ||= A.w > 0.02
    }
    return any
  }
  clear() { for (const r of this.trails) { r.P.length = 0; r.mesh.visible = false } if (this.vu) this.vu.uK.value.set(0, 0, 0) }
  dispose() { this.body.removeFromParent(); this.world.removeFromParent(); this.trash.forEach((x) => x.dispose()) }
}
const TC = new THREE.Color(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3()
