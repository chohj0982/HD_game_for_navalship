// 비행 화면: 실제 지형(높이·위성 색·물), 바다, 하늘, 구름, 공항, 도시. 모든 물체는 비행기를 원점으로 옮겨 그린다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import heightU from './assets/height.webp?inline'
import colorU from './assets/color.webp?inline'
import waterU from './assets/water.webp?inline'
import coverU from './assets/cover.webp?inline'
import patchU from './assets/patch.webp?inline'
import patchwU from './assets/patchw.webp?inline'
import { Geo, N, W, H, PATCH } from './geo.js'
import { ends } from './nav.js'

const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
const gray = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height); for (let i = 0; i < o.length; i += 1) o[i] = d[i * 4]; return o }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** 시간대: 태양 방위·고도, 하늘과 빛 색 */
export const TIMES = {
  day: { name: '한낮', az: 215, el: 48, zen: 0x2f6fc4, hor: 0xb9d2e6, sun: 0xfff3df, sunI: 3.6, amb: 0.95, fog: 0xb4cade, fogB: 0xa9c4de, night: 0, expo: 0.92, glow: 0.25 },
  dusk: { name: '해 질 녘', az: 262, el: 7, zen: 0x2c4a86, hor: 0xe79a62, sun: 0xffc896, sunI: 3.0, amb: 1.05, fog: 0xd09672, fogB: 0x7f87a8, night: 0.4, expo: 0.98, glow: 0.8 },
  night: { name: '밤', az: 200, el: 38, zen: 0x050a18, hor: 0x18243c, sun: 0x9fb6e0, sunI: 0.35, amb: 0.16, fog: 0x101a2c, fogB: 0x0d1626, night: 1, expo: 1.15, glow: 0.05 },
}
/** 날씨: 구름 양, 안개(시정 km), 바람(m/s, 불어 가는 쪽), 난기류 */
export const WEATHER = {
  clear: { name: '맑음', cloud: 0.35, vis: 90, wind: [1.5, -1], turb: 0, hum: 0.5 },
  cloudy: { name: '구름 많음', cloud: 1, vis: 45, wind: [4, -2], turb: 0.5, hum: 0.8 },
  deck: { name: '낮은 구름층', cloud: 0.25, vis: 34, wind: [3, -2], turb: 0.3, hum: 0.86, layer: [620, 1080, 0.022, 0.75] },
  cross: { name: '강한 옆바람', cloud: 0.6, vis: 60, wind: [10, 3], turb: 1.1, hum: 0.62 },
  fog: { name: '짙은 안개', cloud: 0.2, vis: 32, wind: [0.5, 0], turb: 0, hum: 0.97, layer: [-60, 170, 0.0036, 0.5] },
}

const NOISE = `
#ifndef OCT
#define OCT 4
#endif
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*n2(p); p=p*2.03+17.1; a*=.5; } return s; }`
const SKY = `
uniform vec3 uSun,uZen,uHor,uSunC,uFogB,uFogC; uniform float uGlow,uNight;
float side(vec3 d){ vec2 a=normalize(d.xz+1e-5),b=normalize(uSun.xz+1e-5); return pow(dot(a,b)*.5+.5,1.6); }
vec3 haze(vec3 d){ return mix(uFogB,uFogC,side(d)); }
vec3 skyCol(vec3 d){ float y=max(d.y,0.); vec3 hr=mix(uFogB*1.05,uHor,side(d)); vec3 c=mix(hr,uZen,pow(smoothstep(0.,.62,y),.62)); float m=max(dot(d,uSun),0.); c+=uSunC*uGlow*(pow(m,8.)*.22+pow(m,64.)*.35)*(1.-uNight*.8); return c; }`
// 안개층·구름층: 높이 uLay.x~uLay.y 사이를 지나는 길이만큼 가린다. uLay.z 짙기, uLay.w 울퉁불퉁함
const SLAB = `
uniform vec4 uLay; uniform vec3 uLayC; 
float slabL(vec3 V,float hc,float dist,out float t0){ float vy=abs(V.y)<1e-4?1e-4:V.y; float ta=(uLay.x-hc)/vy,tb=(uLay.y-hc)/vy; t0=max(min(ta,tb),0.); return max(0.,min(max(ta,tb),dist)-t0); }
vec4 slab(vec3 V,vec3 pc,float dist,float t){ if(uLay.z<=0.) return vec4(0.); float t0; float l=slabL(V,pc.y,dist,t0); vec2 P=(pc.xz+V.xz*t0)/700.+t*.004; float far=smoothstep(9000.,45000.,t0); float n=mix(fbm(P)*1.05+fbm(P*4.7)*.22,.58,far); float out1=smoothstep(0.,60.,t0); l*=mix(1.,.25+1.5*smoothstep(.22,.62,n),uLay.w*out1); float k=1.-exp(-l*uLay.z); vec3 c=uLayC*mix(1.,.42+1.02*smoothstep(.1,.95,n),out1*min(1.,uLay.w*1.3)*(1.-.5*far)); return vec4(c,k); }`

const TC1 = new THREE.Color()
export class Sky3 {
  constructor(renderer, { high = true, level = high ? 2 : 1 } = {}) {
    this.r = renderer; this.high = high; this.level = level
    this.scene = new THREE.Scene()
    this.origin = new THREE.Vector3()
    this.trash = []
    this.u = {
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uGlow: { value: 0.3 }, uNight: { value: 0 },
      uFogC: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() }, uFog: { value: 0.00002 }, uSunI: { value: 3 }, uAmb: { value: 1 }, uT: { value: 0 }, uCloud: { value: 0.4 },
      uLay: { value: new THREE.Vector4() }, uLayC: { value: new THREE.Color() }, uOrg: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() },
    }
  }

  async load(step = () => {}) {
    const [h, c, w, cv, p, pw] = await Promise.all([heightU, colorU, waterU, coverU, patchU, patchwU].map(image))
    this.mapImg = c
    step(0.4)
    await new Promise((ok) => setTimeout(ok))
    this.geo = new Geo(gray(h), gray(w), gray(pw))
    { const k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0); this.cover = g.getImageData(0, 0, k.width, k.height).data; this.cn = cv.width }
    step(0.6)
    const tex = (img, srgb) => { const t = new THREE.Texture(img); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; this.trash.push(t); return t }
    const half = new Uint16Array(N * N); for (let i = 0; i < half.length; i += 1) half[i] = THREE.DataUtils.toHalfFloat(this.geo.h[i])
    const ht = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true; this.trash.push(ht)
    Object.assign(this.u, { tH: { value: ht }, tC: { value: tex(c, true) }, tW: { value: tex(w) }, tV: { value: tex(cv) }, tP: { value: tex(p, true) }, tPW: { value: tex(pw) }, uP: { value: new THREE.Vector4(1e9, 1e9, 0, 0) }, uCam: { value: new THREE.Vector3() }, uOrg: { value: new THREE.Vector3() } })
    this.buildSky(); this.buildLand(); this.buildClouds(); this.buildCity(); this.buildLights()
    step(0.85)
    this.apts = new Map()
  }

  // ---- 하늘 ----
  buildSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform float uCloud,uT,uFog; uniform vec3 uCam,uOrg; ${NOISE} ${SKY} ${SLAB}
        void main(){ vec3 n=normalize(d); vec3 c=skyCol(n); float m=dot(n,uSun);
        float disk=smoothstep(.99988,.99996,m); c+=uSunC*disk*mix(30.,2.2,uNight)+uSunC*pow(max(m,0.),900.)*mix(1.6,.1,uNight);
        if(n.y>.02){ vec2 q=n.xz/(n.y+.12); float ci=smoothstep(.5,.95,fbm(q*vec2(1.1,3.)+uT*.002)*.7+fbm(q*4.)*.35)*smoothstep(.02,.25,n.y); c=mix(c,mix(vec3(1.),uSunC,.35)*mix(1.,.06,uNight),ci*.42*(.4+uCloud*.6)); 
          vec2 gg=vec2(atan(n.z,n.x)*160.*sqrt(1.-n.y*n.y),n.y*190.); vec2 g=floor(gg); vec2 sp=fract(gg)-.5-(vec2(h21(g+5.),h21(g+8.))-.5)*.5; float st=step(.985,h21(g))*exp(-dot(sp,sp)*60.)*1.6*uNight*uNight*smoothstep(.03,.3,n.y); c+=vec3(.9,.95,1.)*st*h21(g+3.)*(1.-ci); }
        float hz=1.-smoothstep(-.02,.06+clamp(uFog*900.,0.,.5),n.y); vec3 hzc=haze(n); c=mix(c,hzc,hz*.85); if(n.y<0.) c=hzc; { vec4 q=slab(n,uOrg+uCam,1e6,uT); c=mix(c,mix(q.rgb,hzc,(1.-smoothstep(0.,.07,abs(n.y)))*.6),q.a); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), m)
    dome.frustumCulled = false; dome.renderOrder = -100
    this.scene.add(dome); this.trash.push(m, dome.geometry)
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar([1024, 1024, 2048, 4096][this.level]); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04
    this.scene.add(this.sun, this.sun.target)
    this.hemi = new THREE.HemisphereLight(0xbfd6ee, 0x5a6048, 0.5); this.scene.add(this.hemi)
  }

  setTime(id, wx) {
    const T = TIMES[id], w = WEATHER[wx], u = this.u
    this.time = id; this.wx = w; this.T = T
    const a = T.az * Math.PI / 180, e = T.el * Math.PI / 180
    u.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))
    const dull = Math.max(0, w.cloud - 0.6)
    u.uZen.value.set(T.zen).lerp(new THREE.Color(T.fog), dull * 0.5); u.uHor.value.set(T.hor).lerp(new THREE.Color(T.fog), dull * 0.4); u.uFogC.value.set(T.fog); u.uFogB.value.set(T.fogB)
    u.uSunC.value.set(T.sun); u.uGlow.value = T.glow; u.uNight.value = T.night
    u.uFog.value = 2.4 / (w.vis * 1000); u.uCloud.value = w.cloud
    const k = this.sunK = 1 - dull * 0.5
    u.uSunI.value = T.sunI * k; u.uAmb.value = T.amb
    this.sun.color.set(T.sun); this.sun.intensity = T.sunI * k
    this.hemi.color.copy(u.uZen.value).lerp(u.uHor.value, 0.7).lerp(new THREE.Color(T.sun), 0.25 * (1 - T.night)); this.hemi.intensity = T.amb * 0.55
    this.exposure = T.expo
    this.layer(this.origin.y + 2)
    // 하늘을 반사 환경으로
    const pm = new THREE.PMREMGenerator(this.r), s = new THREE.Scene()
    const d = new THREE.Mesh(this.dome.geometry, this.dome.material), g = new THREE.Mesh(new THREE.CircleGeometry(900, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.fog).multiplyScalar(0.33) }))
    g.rotation.x = -Math.PI / 2; g.position.y = -30; s.add(d, g)
    const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping
    this.env?.dispose(); this.env = pm.fromScene(s, 0.02, 0.1, 2000); this.r.toneMapping = tm; pm.dispose(); g.geometry.dispose(); g.material.dispose()
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = id === 'night' ? 0.9 : 0.85
    if (this.bNight) this.bNight.value = T.night
    this.cloudCount()
  }

  /** 안개층과 구름 속: 카메라 높이와 가까운 구름 덩이로 정한다 */
  layer(h, dt = 1) {
    const u = this.u, L = this.wx.layer, T = this.T, q = u.uLay.value, C = u.uLayC.value; let up = 0
    if (L) { q.set(...L); up = Math.max(0, L[1] - Math.max(h, L[0])) * L[2] } else q.set(0, 0, 0, 0)
    const lit = 0.16 + 0.84 * Math.exp(-up * 0.22), day = this.sunI = T.sunI * this.sunK
    const e = this.inK = (this.inK ?? 0) + (this.cloudAt(h) - (this.inK ?? 0)) * Math.min(1, dt * 2.5)
    if (e > 0.02 && !(L && h > L[0] && h < L[1])) { if (e * 0.03 > q.z * 0.02 || !L) q.set(h - 500, h + 500, 0.028 * e * e, 0) }
    this.dens = h > q.x && h < q.y ? q.z : 0
    C.set(T.sun).multiplyScalar(day * 0.2 * lit).add(TC1.copy(u.uZen.value).lerp(u.uHor.value, 0.6).multiplyScalar(T.amb * 0.5)); const g = C.r * 0.3 + C.g * 0.6 + C.b * 0.1; C.lerp(TC1.setRGB(g, g, g), 0.45)
    const s = 0.1 + 0.9 * Math.exp(-up * 0.45); u.uSunI.value = day * s; this.sun.intensity = day * s
  }
  cloudAt(h) {
    const P = this.cloudP; if (!P || !this.clouds.visible) return 0
    const k = this.clouds.material.uniforms.uK.value, n = Math.min(this.cloudMax, this.clouds.geometry.instanceCount), f = (v) => v - Math.floor(v); let d = 0
    for (let i = 0; i < n * 4; i += 4) { const w = P[i + 3], y = (P[i + 1] - h) / (w * 0.36); if (y > 1 || y < -1) continue; const x = (f(P[i] - k.x) - 0.5) * 52000 / (w * 0.66), z = (f(P[i + 2] - k.y) - 0.5) * 52000 / (w * 0.66), r = x * x + y * y + z * z; if (r < 1) d += 1 - r }
    return Math.min(1, d * 1.6)
  }

  // ---- 지형: 카메라를 따라다니는 겹친 격자(가까울수록 촘촘) ----
  buildLand() {
    const n = this.high ? 96 : 64, q = n / 4
    const grid = (hole) => {
      const pos = [], idx = []
      for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) pos.push(i - n / 2, 0, j - n / 2)
      for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { if (hole && i >= q + 1 && i < n - q - 1 && j >= q + 1 && j < n - q - 1) continue; const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.trash.push(g); return g
    }
    const full = grid(false), ring = grid(true)
    this.rings = []
    const c0 = this.high ? 14 : 22, L = Math.ceil(Math.log2(420000 / (c0 * n / 2))) + 1
    const src = {
      vertexShader: `uniform sampler2D tH; uniform vec2 uC; uniform vec3 uOrg; uniform float uS; varying vec2 wp; varying vec3 vp; varying float vh;
        float hc(vec2 w){ vec2 t=(w/vec2(${W.toFixed(2)},${H.toFixed(2)})+.5)*${N}.-.5; vec2 i=floor(t),f=t-i; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(3.*f*f*f-6.*f*f+4.)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3; vec2 g0=w0+w1,g1=w2+w3; vec2 a=(i-.5+w1/g0)/${N}.,b=(i+1.5+w3/g1)/${N}.;
         return g0.y*(g0.x*textureLod(tH,a,0.).r+g1.x*textureLod(tH,vec2(b.x,a.y),0.).r)+g1.y*(g0.x*textureLod(tH,vec2(a.x,b.y),0.).r+g1.x*textureLod(tH,b,0.).r); }
        void main(){ vec2 g=position.xz; float m=max(abs(g.x),abs(g.y))/${(n / 2).toFixed(1)}; float k=smoothstep(.72,.95,m); vec2 o=mod(g,2.); g-=o*k; 
        wp=uC+g*uS; vh=hc(wp); if(abs(wp.x)>${(W / 2 - 900).toFixed(1)}||abs(wp.y)>${(H / 2 - 900).toFixed(1)}) vh=0.;
        vec2 r=wp-uOrg.xz; float d=max(0.,length(r)-20000.); vp=vec3(r.x,vh-uOrg.y-d*d/12742000.,r.y); gl_Position=projectionMatrix*viewMatrix*vec4(vp,1.); }`,
      fragmentShader: `precision highp float; uniform sampler2D tH,tC,tW,tV,tP,tPW; uniform vec4 uP; uniform vec3 uCam,uOrg; uniform float uFog,uSunI,uAmb,uT,uCloud; varying vec2 wp; varying vec3 vp; varying float vh; ${NOISE} ${SKY} ${SLAB}
        float luma(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
        void main(){ vec2 uv=wp/vec2(${W.toFixed(2)},${H.toFixed(2)})+.5; float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        vec3 V=vp-uCam; float dist=length(V); V/=dist;
        vec3 col=texture2D(tC,uv).rgb; float water=mix(1.,texture2D(tW,uv).r,inb); vec3 cov=texture2D(tV,uv).rgb;
        vec2 q=(wp-uP.xy)/${PATCH.toFixed(1)}+.5; float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y)); float pk=smoothstep(.004,.05,e);
        if(pk>0.){ vec2 a=(vec2(mod(uP.z,4.),floor(uP.z/4.))+clamp(q,.002,.998))/vec2(4.,2.); col=mix(col,textureGrad(tP,a,dFdx(q)*vec2(.25,.5),dFdy(q)*vec2(.25,.5)).rgb,pk); water=mix(water,textureGrad(tPW,a,dFdx(q)*vec2(.25,.5),dFdy(q)*vec2(.25,.5)).r,pk); }
        // 법선
        vec2 px=vec2(1./${N}.,0.); float s=${(W / N).toFixed(2)}; float hx=texture2D(tH,uv+px).r-texture2D(tH,uv-px).r, hz=texture2D(tH,uv+px.yx).r-texture2D(tH,uv-px.yx).r; vec3 n=normalize(vec3(-hx*1.5,2.*s,-hz*1.5));
        float near=1.-smoothstep(1500.,9000.,dist), mid=1.-smoothstep(6000.,26000.,dist);
        float tree=smoothstep(.25,.7,cov.g), city=smoothstep(.08,.45,cov.r);
        col=(col*col*1.15+col*.18)/(1.+luma(col)*.75); // 위성 색 대비 살리기
        float af=(1.-smoothstep(uP.w*.8,uP.w*1.2,distance(wp,uP.xy)))*(1.-tree); col=mix(col,vec3(.095,.125,.05)*(.6+luma(col)*1.3),af*.78); city*=1.-af;
        // 숲 결, 논밭 조각, 도시 블록
        float t1=n2(wp/9.),t2=n2(wp/31.),t3=n2(wp/120.);
        col*=mix(1.,mix(.55,1.35,t1*.55+t2*.45),tree*near*.75); col*=mix(1.,.82+.36*t3,mid);
        float a0=floor(n2(floor(wp/700.))*6.)*.35; mat2 R=mat2(cos(a0),sin(a0),-sin(a0),cos(a0)); vec2 f=R*wp; vec2 cell=floor(f/vec2(46.,96.)); float fr=h21(cell); vec2 fe=abs(fract(f/vec2(46.,96.))-.5)*vec2(46.,96.); float bund=(1.-smoothstep(.4,1.6,min(23.-fe.x,48.-fe.y)));
        float field=(1.-tree)*(1.-city)*near*step(n.y,2.)*smoothstep(.965,.995,n.y); col*=1.+field*((fr-.5)*.38-bund*.22);
        vec2 bl=abs(fract(f/vec2(70.,52.))-.5)*vec2(70.,52.); float road=(1.-smoothstep(2.4,3.2,min(35.-bl.x,26.-bl.y))); col=mix(col,vec3(.16,.165,.17),road*city*near*.4*smoothstep(uP.w,uP.w*1.4,distance(wp,uP.xy)));
        // 가까운 땅: 풀·흙 결
        float nr=1.-smoothstep(150.,1400.,dist); if(nr>0.){ float d1=n2(wp/1.7),d2=n2(wp/5.3+9.),d3=n2(wp*2.6); float green=smoothstep(.0,.05,col.g-col.r*.98); vec3 gr=mix(vec3(.17,.155,.10),vec3(.10,.145,.045),clamp(green+.35*(d2-.3)+tree,0.,1.)); float dt=.55+.55*d1*d2*1.6+.28*d3; col=mix(col,mix(col,gr*(.7+.6*t2)*(luma(col)/.14*.5+.5),.42)*dt,nr*(1.-city*.45)); }
        col*=.86+.28*n2(wp/63.)*mid+.06;
        n=normalize(n+vec3(n2(wp/23.)-.5,0.,n2(wp/23.+40.)-.5)*(.25+tree*.6)*near*.55);
        float cs=1.-uCloud*.42*smoothstep(.46,.66,fbm((wp+uT*vec2(6.,-4.))/3600.))*mid;
        float nl=max(dot(n,uSun),0.); vec3 lit=col*(uSunC*uSunI*nl*cs*.62+mix(uHor,uZen,.5)*uAmb*(.55+.45*n.y)*.9);
        // 물
        float wt=smoothstep(.42,.58,water+(n2(wp/14.)-.5)*.12*near);
        if(wt>0.){ float w1=1.-smoothstep(400.,14000.,dist); vec2 wv=wp+uT*vec2(3.,2.); vec3 wn=normalize(vec3((n2(wv/7.)-.5)*.16*w1+(n2(wv/41.)-.5)*.12+(n2(wv/330.)-.5)*.05,1.,(n2(wv/7.+9.)-.5)*.16*w1+(n2(wv/41.+5.)-.5)*.12+(n2(wv/330.+3.)-.5)*.05));
          float fres=.02+.98*pow(1.-max(dot(-V,wn),0.),5.); vec3 rd=reflect(V,wn); rd.y=abs(rd.y); vec3 deep=mix(vec3(.012,.055,.085),vec3(.03,.11,.12),inb*(1.-smoothstep(.55,1.,water)))*(uSunI*.35+uAmb*.35);
          float rough=mix(180.,60.,smoothstep(500.,20000.,dist)); vec3 gl=uSunC*uSunI*pow(max(dot(rd,uSun),0.),rough)*mix(1.6,.5,uNight)*cs;
          float foam=smoothstep(.78,.86,n2(wv/11.)*.6+n2(wv/3.)*.4)*w1*.10; vec3 wc=mix(deep*cs,skyCol(rd),fres*.8)+gl+foam*uAmb; lit=mix(lit,wc,wt); }
        // 밤 불빛
        if(uNight>0.){ vec2 lg=wp/mix(38.,150.,smoothstep(3000.,30000.,dist)); vec2 lc=floor(lg); float r=h21(lc); float on=step(1.-cov.r*.75,r)*(1.-wt); vec2 lp=fract(lg)-.5-(vec2(h21(lc+7.),h21(lc+13.))-.5)*.6; float fw=clamp(fwidth(lg.x)*.9,.04,.9); float pt=exp(-dot(lp,lp)/(fw*fw*.5+.0014))*min(1.,.05/fw+.12); vec3 lcx=mix(vec3(1.,.62,.28),vec3(.95,.95,1.),step(.6,h21(lc+3.)));
          lit+=(lcx*pt*on*2.6+vec3(1.,.66,.36)*cov.r*cov.r*.10)*uNight*(1.-wt)*(1.-af)*smoothstep(60.,900.,dist); }
        // 공기 원근
        float hh=max(uOrg.y+uCam.y,0.); float dn=uFog*mix(1.,.28,smoothstep(0.,9000.,hh)); float fg=1.-exp(-pow(dist*dn,1.25)); vec3 fc=mix(haze(V),skyCol(normalize(vec3(V.x,.03,V.z))),.45); lit=mix(lit,fc,clamp(fg,0.,1.)); { vec4 q=slab(V,uOrg+uCam,dist,uT); float t0; slabL(V,uOrg.y+uCam.y,dist,t0); lit=mix(lit,mix(q.rgb,fc,1.-exp(-pow(t0*dn,1.25))),q.a); }
        gl_FragColor=vec4(lit,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }
    for (let i = 0; i < L; i += 1) {
      const u = { ...this.u, uC: { value: new THREE.Vector2() }, uS: { value: c0 * 2 ** i } }
      const m = new THREE.ShaderMaterial({ ...src, uniforms: u, defines: this.high ? {} : { OCT: 2 } })
      const o = new THREE.Mesh(i ? ring : full, m); o.frustumCulled = false; o.renderOrder = -50 + i
      this.scene.add(o); this.rings.push({ o, u, cell: c0 * 2 ** i }); this.trash.push(m)
    }
  }

  // ---- 구름: 카메라 둘레를 도는 솜뭉치 판 ----
  buildClouds() {
    const c = document.createElement('canvas'), z = 256; c.width = z * 4; c.height = z
    const g = c.getContext('2d')
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let k = 0; k < 4; k += 1) for (let i = 0; i < 90; i += 1) {
      const a = r() * 6.283, d = Math.sqrt(r()), x = z * (k + 0.5) + Math.cos(a) * d * z * 0.31, y = z * 0.56 + Math.sin(a) * d * z * 0.17 - (1 - d) * z * 0.09 * r(), q = z * (0.05 + 0.1 * r()) * (1.15 - d * 0.6)
      const b = g.createRadialGradient(x, y, 0, x, y, q); const v = Math.round(255 - 70 * smooth(z * 0.4, z * 0.74, y)); b.addColorStop(0, `rgba(${v},${v},${v},.5)`); b.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = b; g.fillRect(x - q, y - q, q * 2, q * 2)
    }
    const t = new THREE.CanvasTexture(c)
    const max = this.high ? 900 : 380, geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -0.62, 0, 1, -0.62, 0, 1, 0.62, 0, -1, 0.62, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3])
    const a = this.cloudP = new Float32Array(max * 4), b = new Float32Array(max * 2)
    let cx = 0, cz = 0, cy = 0
    for (let i = 0; i < max; i += 1) { if (i % 5 === 0) { cx = r(); cz = r(); cy = 1300 + r() * 900 } a.set([cx + (r() - 0.5) * 0.035, cy + (r() - 0.4) * 260, cz + (r() - 0.5) * 0.035, 420 + r() * 900], i * 4); b.set([Math.floor(r() * 4), r()], i * 2) }
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute('aV', new THREE.InstancedBufferAttribute(b, 2))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...this.u, tK: { value: t }, uK: { value: new THREE.Vector2() } },
      vertexShader: `attribute vec4 aP; attribute vec2 aV; uniform vec3 uCam,uOrg; uniform vec2 uK; varying vec2 vu; varying float va; varying vec3 vd;
        void main(){ float D=52000.; vec2 w=(fract(aP.xz-uK)-.5)*D; vec3 c=vec3(w.x,aP.y-uOrg.y,w.y)+vec3(uCam.x,0.,uCam.z); vec3 to=c-uCam; float dist=length(to); vec3 f=to/dist; vec3 rt=normalize(cross(f,vec3(0.,1.,0.))); vec3 up=cross(rt,f); vec3 p=c+(rt*position.x*(aV.y>.5?1.:-1.)+up*position.y)*aP.w; vu=vec2((uv.x+aV.x)*.25,uv.y);
        va=(1.-smoothstep(.4,.5,length(w)/D))*smoothstep(25.,380.,dist); vd=to; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tK; uniform float uSunI,uAmb,uFog; varying vec2 vu; varying float va; varying vec3 vd; uniform float uT; uniform vec3 uCam,uOrg; ${NOISE} ${SKY} ${SLAB}
        void main(){ vec4 k=texture2D(tK,vu); float a=smoothstep(.04,.75,k.a)*va; if(a<.01) discard; vec3 V=normalize(vd); float b=pow(max(dot(V,uSun),0.),6.); float sh=smoothstep(.72,1.,k.r);
        vec3 c=uSunC*uSunI*(.10+.17*sh)+mix(uZen,uHor,.6)*uAmb*.5+uSunC*b*uSunI*.12*(1.-a*.5); float d=length(vd); c=mix(c,skyCol(normalize(vec3(V.x,max(V.y,.03),V.z))),1.-exp(-pow(d*uFog*.8,1.2)));
        a*=1.-slab(V,uOrg+uCam,d,uT).a; gl_FragColor=vec4(c,a*.86);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    const o = this.clouds = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 20
    this.scene.add(o); this.trash.push(t, geo, m); this.cloudMax = max
  }
  cloudCount() { if (this.clouds) { this.clouds.geometry.instanceCount = Math.round(this.cloudMax * Math.min(1, this.wx.cloud)); this.clouds.visible = this.wx.vis > 10 } }

  // ---- 도시와 나무(지도에서 건물·숲 비율을 읽어 심는다) ----
  buildCity() {
    this.bNight = { value: 0 }
    const mat = this.cityMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, envMapIntensity: 0.28 })
    const fog = this.fogPatch = (sh) => {
      Object.assign(sh.uniforms, { uFog: this.u.uFog, uFogC: this.u.uFogC, uFogB: this.u.uFogB, uSun: this.u.uSun, uCam: this.u.uCam, uOrg: this.u.uOrg, uLay: this.u.uLay, uLayC: this.u.uLayC })
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uFogC,uFogB,uSun,uCam,uOrg,uLayC; uniform vec4 uLay; uniform float uFog;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{ float dd=length(vWp-uCam); float dn=uFog*mix(1.,.28,smoothstep(0.,9000.,max(uOrg.y+uCam.y,0.))); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uFogB,uFogC,pow(dot(normalize((vWp-uCam).xz),normalize(uSun.xz+1e-5))*.5+.5,1.6)),1.-exp(-pow(dd*dn,1.25))); if(uLay.z>0.){ float hc=uOrg.y+uCam.y,vy=(vWp.y-uCam.y)/dd; vy=abs(vy)<1e-4?1e-4:vy; float ta=(uLay.x-hc)/vy,tb=(uLay.y-hc)/vy; float l=max(0.,min(max(ta,tb),dd)-max(min(ta,tb),0.)); gl_FragColor.rgb=mix(gl_FragColor.rgb,uLayC,1.-exp(-l*uLay.z)); } }')
    }
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNt = this.bNight; fog(sh)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vN2; varying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vL=position*sc; vN2=normal; vR=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.2)))*43758.5);')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vN2; varying float vR; uniform float uNt; float wOn; float hq(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }')
        .replace('#include <color_fragment>', `#include <color_fragment>
 vec2 fu=abs(vN2.x)>.5?vec2(vL.z,vL.y):vec2(vL.x,vL.y); float wall=1.-step(.5,abs(vN2.y)); vec2 g=fu/vec2(3.2,3.1); vec2 f=abs(fract(g)-.5); float fd=1.-smoothstep(.15,.6,max(fwidth(g.x),fwidth(g.y))); float win=(1.-smoothstep(.34,.4,f.x))*(1.-smoothstep(.26,.34,f.y))*wall; win=mix(.36*wall,win,fd); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.13,.16),win*.72); diffuseColor.rgb*=mix(.5,.86,wall); wOn=win*mix(.13,step(.72,hq(floor(g)+vR*91.)),fd);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.78,.48)*wOn*uNt*.9;')
    }
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0)
    this.cityN = this.high ? 9000 : 3600
    this.city = new THREE.InstancedMesh(box, mat, this.cityN); this.city.frustumCulled = false; this.city.count = 0
    this.city.setColorAt(0, new THREE.Color(1, 1, 1))
    const cone = mergeGeometries([new THREE.ConeGeometry(0.5, 0.62, 6).translate(0, 0.42, 0), new THREE.ConeGeometry(0.36, 0.5, 6).translate(0, 0.76, 0)])
    const tm = new THREE.MeshStandardMaterial({ color: 0x2f4527, roughness: 1, flatShading: true, envMapIntensity: 0.4 }); tm.onBeforeCompile = fog
    this.treeN = this.high ? 7000 : 2200
    this.trees = new THREE.InstancedMesh(cone, tm, this.treeN); this.trees.frustumCulled = false; this.trees.count = 0; this.trees.setColorAt(0, new THREE.Color(1, 1, 1))
    this.scene.add(this.city, this.trees)
    this.trash.push(mat, box, cone, tm, this.city, this.trees)
    this.cityAt = new THREE.Vector2(1e9, 0); this.treeAt = new THREE.Vector2(1e9, 0)
    this.cityO = new THREE.Vector3(); this.treeO = new THREE.Vector3()
  }
  coverAt(x, z) { const i = Math.floor((x / W + 0.5) * this.cn), j = Math.floor((z / H + 0.5) * this.cn); if (i < 0 || j < 0 || i >= this.cn || j >= this.cn) return [0, 0]; const k = (j * this.cn + i) * 4; return [this.cover[k] / 255, this.cover[k + 1] / 255] }
  hash(x, z, s) { const h = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h) }
  /** 활주로에서 이어지는 접근로와 공항 안은 비운다 */
  clear(p, x, z) { if (!p) return false; const lx = x - p.x, lz = z - p.z; if (this.geo.toRwy(p, lx, lz) < 1350) return true; for (const r of p.rwy) { const [x0, z0, x1, z1] = r.p, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, a = (lx - x0) * ux + (lz - z0) * uz, b = Math.abs(-(lx - x0) * uz + (lz - z0) * ux); if (a > -5000 && a < L + 5000 && b < 420) return true } return false }
  plantCity(x, z) {
    const S = 210, R = this.high ? 40 : 27, ci = Math.round(x / S), cj = Math.round(z / S), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), K = new THREE.Vector3(), C = new THREE.Color()
    this.cityO.set(ci * S, 0, cj * S)
    let n = 0
    const p = this.geo.near(x, z, 16000)
    const cells = this.cells ??= (() => { const o = []; for (let j = -R; j <= R; j += 1) for (let i = -R; i <= R; i += 1) if (i * i + j * j <= R * R) o.push([i, j]); return o.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2) })()
    for (const [i, j] of cells) {
      const gx = ci + i, gz = cj + j, x0 = gx * S, z0 = gz * S
      const b = this.coverAt(x0, z0)[0]
      if (b < 0.14 || this.clear(p, x0, z0)) continue
      const h = (s) => this.hash(gx, gz, s), rot = Math.floor(this.hash(Math.round(gx / 5), Math.round(gz / 5), 9) * 6) * 0.26, cs = Math.cos(rot), sn = Math.sin(rot)
      const apt = b > 0.4 && h(1) < 0.42, tall = b > 0.6 && h(2) > 0.9
      const m = apt ? 4 : Math.round(2 + b * 7)
      for (let k = 0; k < m && n < this.cityN; k += 1) {
        const q = (s) => this.hash(gx * 7 + k, gz * 13 - k, s)
        const u = apt ? 0 : (q(1) - 0.5) * S * 0.86, v = apt ? (k - 1.5) * 47 : (q(2) - 0.5) * S * 0.86
        P.set(x0 + u * cs - v * sn, 0, z0 + u * sn + v * cs)
        if (this.geo.wet(P.x, P.z)) continue
        P.y = this.geo.height(P.x, P.z) - 3
        if (apt) { K.set(62 + h(3) * 40, 42 + h(4) * 38, 13); C.setHSL(0.09 + h(5) * 0.05, 0.1, 0.72 + h(6) * 0.12) } else if (tall && k < 2) { K.set(34 + q(3) * 14, 90 + q(4) * 110, 30 + q(5) * 14); C.setHSL(0.57, 0.18, 0.42 + q(6) * 0.2) } else { const w = 14 + q(3) * 24; K.set(w, 9 + q(4) ** 2 * 26 * (0.5 + b), 12 + q(5) * 22); const e = q(6); C.setHSL(e < 0.3 ? 0.06 : e < 0.45 ? 0.55 : 0.11, 0.12 + e * 0.12, 0.5 + q(7) * 0.32) }
        Q.setFromAxisAngle(Y, -rot); P.x -= this.cityO.x; P.z -= this.cityO.z
        M.compose(P, Q, K); this.city.setMatrixAt(n, M); this.city.setColorAt(n, C); n += 1
      }
      if (n >= this.cityN) break
    }
    this.city.count = n; this.city.instanceMatrix.needsUpdate = true; this.city.instanceColor.needsUpdate = true
  }
  plantTrees(x, z) {
    const S = 34, R = this.high ? 46 : 28, ci = Math.round(x / S), cj = Math.round(z / S), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3(), C = new THREE.Color()
    this.treeO.set(ci * S, 0, cj * S)
    let n = 0; const p = this.geo.near(x, z, 16000)
    for (let j = -R; j <= R; j += 1) for (let i = -R; i <= R; i += 1) {
      if (i * i + j * j > R * R) continue
      const gx = ci + i, gz = cj + j, t = this.coverAt(gx * S, gz * S)[1]
      if (t < 0.2) continue
      for (let k = 0; k < 2 && n < this.treeN; k += 1) {
        const a = this.hash(gx, gz, k + 1); if (a > t) continue
        P.set((gx + this.hash(gx, gz, k + 4) - 0.5) * S, 0, (gz + this.hash(gx, gz, k + 7) - 0.5) * S)
        if (p && this.geo.toRwy(p, P.x - p.x, P.z - p.z) < 260) continue
        if (this.geo.wet(P.x, P.z)) continue
        P.y = this.geo.height(P.x, P.z) - 0.5; const s = 7 + a * 12; K.set(s * 0.8, s * 1.15, s * 0.8); C.setHSL(0.25 + a * 0.06, 0.3, 0.75 + a * 0.4)
        P.x -= this.treeO.x; P.z -= this.treeO.z; M.compose(P, Q, K); this.trees.setMatrixAt(n, M); this.trees.setColorAt(n, C); n += 1
      }
    }
    this.trees.count = n; this.trees.instanceMatrix.needsUpdate = true; this.trees.instanceColor.needsUpdate = true
  }

  // ---- 공항 ----
  buildLights() {
    this.lampMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...this.u, uPx: { value: 1 } },
      vertexShader: 'attribute vec3 aC; attribute float aS; uniform float uNight,uFog,uPx; uniform vec3 uCam,uOrg; uniform vec4 uLay; varying vec3 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec4 mv=viewMatrix*w; float d=length(w.xyz-uCam); mv.xyz*=1.-min(.04,.002+d*4e-6); float s=aS*mix(620.,1500.,uNight)/d; float a=pow(min(1.,s/1.6),mix(.8,.42,uNight)); gl_PointSize=clamp(s,mix(1.8,2.6,uNight),mix(9.,26.,uNight))*uPx; vC=aC*a*mix(.7,1.7,uNight)*exp(-pow(d*uFog*.55,1.25))*(1.-smoothstep(9000.,26000.,d)); if(uLay.z>0.){ float hc=uOrg.y+uCam.y,vy=(w.y-uCam.y)/d; vy=abs(vy)<1e-4?1e-4:vy; float ta=(uLay.x-hc)/vy,tb=(uLay.y-hc)/vy; vC*=exp(-max(0.,min(max(ta,tb),d)-max(min(ta,tb),0.))*uLay.z*.6); } gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*3.2)-.04; gl_FragColor=vec4(vC*max(a,0.)*1.5,1.); }',
    })
    this.trash.push(this.lampMat)
  }

  buildAirport(p) {
    const g = new THREE.Group(), junk = []
    const flat = (color, rough, off, order) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: 0.25 }); m.onBeforeCompile = (sh) => { this.fogPatch(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.03,length(mvPosition.xyz)*${(-off * 4e-7).toExponential(2)})),1.);`) }; m.customProgramCacheKey = () => `flat${off}`; m.userData.order = order; junk.push(m); return m }
    const shape = (outer, holes = []) => { const s = new THREE.Shape(); const put = (t, r) => { for (let i = 0; i < r.length; i += 2) (i ? t.lineTo(r[i], -r[i + 1]) : t.moveTo(r[i], -r[i + 1])); return t }; put(s, outer); for (const h of holes) s.holes.push(put(new THREE.Path(), h)); return s }
    const lay = (shapes, mat, y) => { if (!shapes.length) return; const geo = new THREE.ShapeGeometry(shapes); geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.position.y = y; m.renderOrder = mat.userData.order; g.add(m); junk.push(geo) }
    // 콘크리트·아스팔트 질감
    const grain = (base, tile) => { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = base; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i += 1) { q.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${Math.random() * 0.09})`; q.fillRect(Math.random() * 256, Math.random() * 256, 2, 2) } if (tile) { q.strokeStyle = 'rgba(30,30,30,.35)'; q.lineWidth = 1.5; q.strokeRect(0, 0, 256, 256) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; junk.push(t); return t }
    const ap = flat(0xffffff, 0.9, -1, -30); ap.map = grain('#8d8f8c', true); ap.map.repeat.set(1 / 15, 1 / 15)
    const tx = flat(0xffffff, 0.92, -2, -29); tx.map = grain('#64635f'); tx.map.repeat.set(1 / 22, 1 / 22)
    lay(p.apron.map((a) => shape(a)), ap, 0.03); lay(p.taxi.map((t) => shape(t[0], t.slice(1))), tx, 0.05)
    // 유도로 노란 선
    const lp = []
    for (const l of p.lines) for (let i = 0; i < l.length - 2; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], L = Math.hypot(dx, dz) || 1, a = -dz / L * 0.16, b = dx / L * 0.16; lp.push(l[i] + a, 0, l[i + 1] + b, l[i] - a, 0, l[i + 1] - b, l[i + 2] + a, 0, l[i + 3] + b, l[i + 2] + a, 0, l[i + 3] + b, l[i] - a, 0, l[i + 1] - b, l[i + 2] - a, 0, l[i + 3] - b) }
    { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(lp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const m = flat(0xd9a90f, 0.8, -3, -28); m.side = THREE.DoubleSide; const o = new THREE.Mesh(geo, m); o.position.y = 0.07; o.renderOrder = -28; g.add(o); junk.push(geo) }
    // 활주로
    const lampP = [], lampC = [], lampS = []
    const lamp = (x, y, z, c, s = 1) => { lampP.push(x, y, z); lampC.push(...c); lampS.push(s) }
    const WH = [1, 0.95, 0.82], GR = [0.2, 1, 0.45], RD = [1, 0.18, 0.12], BL = [0.15, 0.35, 1], AM = [1, 0.65, 0.2]
    const papi = []
    for (const r of p.rwy) {
      const [x0, z0, x1, z1] = r.p, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L
      // 양 끝은 글자가 또렷하도록 촘촘한 그림을 따로 쓴다
      for (const [a0, a1, px] of [[-60, 440, 2048], [440, L - 440, 4096], [L - 440, L + 60, 2048]]) {
        const t = runwayTexture(r, L, a0, a1, px); junk.push(t)
        const geo = new THREE.PlaneGeometry(a1 - a0, r.w + 14); geo.rotateX(-Math.PI / 2)
        const m = flat(0xffffff, 0.88, -4, -27); m.map = t; const c = (a0 + a1) / 2
        const o = new THREE.Mesh(geo, m); o.position.set(x0 + ux * c, 0.09, z0 + uz * c); o.rotation.y = Math.atan2(-uz, ux); o.renderOrder = -27; g.add(o); junk.push(geo)
      }
      const at = (a, b) => [x0 + ux * a - uz * b, z0 + uz * a + ux * b]
      const half = r.w / 2 + 1.5
      for (let a = 0; a <= L; a += 60) for (const s of [-1, 1]) { const [x, z] = at(a, s * half); lamp(x, 0.4, z, a < 600 || a > L - 600 ? WH : WH, 0.8) }
      for (let a = 30; a < L; a += 30) { const [x, z] = at(a, 0); lamp(x, 0.15, z, WH, 0.42) }
      for (const [a0, d] of [[0, -1], [L, 1]]) {
        for (let b = -half; b <= half; b += 3) { const [x, z] = at(a0 + d * 2, b); lamp(x, 0.3, z, d < 0 ? GR : GR, 0.75) }
        for (let a = 60; a <= 900; a += 30) { const [cx, cz] = at(a0 + d * a, 0); if (this.geo.wet(p.x + cx, p.z + cz) && a > 420) { /* 물 위 접근등도 잔교에 선다 */ } for (let b = a === 300 ? -15 : -2; b <= (a === 300 ? 15 : 2); b += 2) { const [x, z] = at(a0 + d * a, b); lamp(x, 1.2, z, WH, 0.9) } }
        for (let a = 60; a < 900; a += 60) for (const s of [-1, 1]) for (const b of [9, 11]) { const [x, z] = at(a0 - d * a, s * b); lamp(x, 0.15, z, WH, 0.5) }
        const e = ends(p.id).find((q) => Math.hypot(q.x - p.x - (a0 ? x1 : x0), q.z - p.z - (a0 ? z1 : z0)) < 5)
        for (let k = 0; k < 4; k += 1) { const [x, z] = at(a0 - d * 300, d * (half + 15 + k * 9)); papi.push({ i: lampP.length / 3, k, x: p.x + x, z: p.z + z, e }); lamp(x, 0.9, z, WH, 2.4) }
      }
    }
    for (const l of p.lines) { let run = 0; for (let i = 0; i < l.length - 2; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], L = Math.hypot(dx, dz) || 1; for (; run < L; run += 60) for (const s of [-1, 1]) if (lampS.length < 9000) lamp(l[i] + dx / L * run - dz / L * s * 12.5, 0.3, l[i + 1] + dz / L * run + dx / L * s * 12.5, BL, 0.32); run -= L } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lampP, 3)); const lc = new THREE.Float32BufferAttribute(lampC, 3); lg.setAttribute('aC', lc); lg.setAttribute('aS', new THREE.Float32BufferAttribute(lampS, 1))
    const lo = new THREE.Points(lg, this.lampMat); lo.frustumCulled = false; lo.renderOrder = 12; g.add(lo); junk.push(lg)
    // 건물
    const list = []
    const bd = (ring, h, col, term) => {
      const geo = new THREE.ExtrudeGeometry(shape(ring), { depth: h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2)
      const n = geo.attributes.position.count, c = new Float32Array(n * 3), t = new Float32Array(n).fill(term); for (let i = 0; i < n; i += 1) c.set(col, i * 3)
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.setAttribute('aT', new THREE.BufferAttribute(t, 1)); geo.deleteAttribute('uv'); list.push(geo)
    }
    const cc = new THREE.Color()
    p.bld.forEach(([term, h, ring], i) => { if (term) cc.set(0xd9dee2); else { const k = this.hash(i, h, 3); cc.setHSL(k < 0.4 ? 0.58 : 0.1, 0.08 + k * 0.08, 0.6 + k * 0.22) } bd(ring, h, [cc.r, cc.g, cc.b], term) })
    // 관제탑
    const T = p.bld.filter((b) => b[0]).sort((a, b) => b[2].length - a[2].length)[0] ?? p.bld[0]
    if (T) { const e = p.rwy[0].p, mx = (e[0] + e[2]) / 2, mz = (e[1] + e[3]) / 2; let bx = T[2][0], bz = T[2][1]; for (let i = 0; i < T[2].length; i += 2) if (Math.hypot(T[2][i] - mx, T[2][i + 1] - mz) > Math.hypot(bx - mx, bz - mz)) { bx = T[2][i]; bz = T[2][i + 1] } const rg = (r, n = 10) => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? bz : bx) + (i % 2 ? Math.sin : Math.cos)((i >> 1) / n * Math.PI * 2) * r); bd(rg(4.5), 48, [0.8, 0.81, 0.82], 0); const cab = list.length; bd(rg(8.5), 7, [0.12, 0.16, 0.2], 0); list[cab].translate(0, 48, 0); bd(rg(9.5), 1.2, [0.85, 0.86, 0.87], 0); list[cab + 1].translate(0, 55, 0); lampP.length && 0 }
    if (list.length) {
      const geo = mergeGeometries(list); list.forEach((q) => q.dispose())
      const m = this.termMat ??= (() => { const q = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }); q.onBeforeCompile = (sh) => { sh.uniforms.uNt = this.bNight; this.fogPatch(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT; varying vec3 vL; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT; vL=position; vN2=normal;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; varying vec3 vL; varying vec3 vN2; uniform float uNt; float wOn; float gls;').replace('#include <color_fragment>', '#include <color_fragment>\n float wall=1.-step(.5,abs(vN2.y)); float a=dot(vL.xz,vec2(-vN2.z,vN2.x)); vec2 g=vec2(a/mix(5.,3.,vT),vL.y/mix(4.2,4.6,vT)); vec2 f=abs(fract(g)-.5); float fd=1.-smoothstep(.2,.7,max(fwidth(g.x),fwidth(g.y))); float w0=(1.-smoothstep(.32,.38,f.x))*(1.-smoothstep(.18,.24,f.y)), w1=(1.-smoothstep(.45,.48,f.x))*(1.-smoothstep(.42,.46,f.y)); float win=mix(mix(.2,w0,fd),mix(.85,w1,fd),vT)*wall; gls=win; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.13,.16,.19),vec3(.16,.25,.32),vT),win*.85); wOn=win*mix(step(.6,fract(sin(dot(floor(g),vec2(12.9,78.2)))*43758.5)),.75,vT);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.12,gls*vT);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.82,.55)*wOn*uNt*.8;') }; this.trash.push(q); return q })()
      const o = new THREE.Mesh(geo, m); g.add(o); junk.push(geo)
    }
    this.scene.add(g)
    // 주기장 자리: 터미널에 코를 대는 선의 끝
    const stands = []
    const terms = p.bld.filter((b) => b[0]).map((b) => b[2])
    const near = (x, z) => { let m = 1e9; for (const t of terms) for (let i = 0; i < t.length; i += 2) { const j = (i + 2) % t.length, dx = t[j] - t[i], dz = t[j + 1] - t[i + 1], k = Math.min(1, Math.max(0, ((x - t[i]) * dx + (z - t[i + 1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - t[i] - dx * k, z - t[i + 1] - dz * k)) } return m }
    for (const l of p.lines) for (const [e, f] of [[0, 2], [l.length - 2, l.length - 4]]) { const x = l[e], z = l[e + 1], d = near(x, z); if (d < 4 || d > 48) continue; const dx = x - l[f], dz = z - l[f + 1], q = Math.hypot(dx, dz) || 1; if (q < 12 || near(x + dx / q * 12, z + dz / q * 12) > d) continue; if (stands.some((s) => Math.hypot(s.x - x, s.z - z) < 48)) continue; stands.push({ x, z, dx: dx / q, dz: dz / q }) }
    // 그런 선이 적은 공항은 터미널 벽을 따라 세운다
    const pip = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c }
    const onAp = (x, z) => p.apron.some((a) => pip(a, x, z)), inB = (x, z) => p.bld.some((b) => pip(b[2], x, z))
    if (stands.length < 8) for (const t of terms) for (let i = 0; i < t.length; i += 2) { const j = (i + 2) % t.length, ex = t[j] - t[i], ez = t[j + 1] - t[i + 1], l = Math.hypot(ex, ez); if (l < 30) continue; for (let s = 22; s <= l - 8; s += 46) for (const k of [-1, 1]) { const nx = -ez / l * k, nz = ex / l * k, x = t[i] + ex * s / l + nx * 14, z = t[i + 1] + ez * s / l + nz * 14; if (![2, 22, 42].every((q) => onAp(x + nx * q, z + nz * q) && !inB(x + nx * q, z + nz * q)) || stands.some((q) => Math.hypot(q.x - x, q.z - z) < 44)) continue; stands.push({ x, z, dx: -nx, dz: -nz }) } }
    return { p, g, lc, papi, stands, dispose: () => { this.scene.remove(g); junk.forEach((j) => j.dispose()) } }
  }

  /** 카메라(원점 기준 위치)와 비행기 위치로 화면을 갱신 */
  frame(cam, pos, agl, t, dt = 0.03) {
    const u = this.u, o = this.origin.copy(pos)
    u.uT.value = t; u.uOrg.value.copy(o); u.uCam.value.copy(cam.position)
    const cx = o.x + cam.position.x, cz = o.z + cam.position.z
    this.clouds.material.uniforms.uK.value.set((((cx - t * this.wx.wind[0]) / 52000) % 1 + 1) % 1, (((cz - t * this.wx.wind[1]) / 52000) % 1 + 1) % 1)
    this.layer(o.y + cam.position.y, dt)
    const y = Math.max(0, agl)
    let skip = 0; while (skip < 5 && this.rings[skip].cell * 24 < y * 0.35) skip += 1
    this.rings.forEach((r, i) => {
      r.o.visible = i >= skip; if (i < skip) return
      if (i === skip) { r.o.geometry = this.rings[0].o.userData.full ??= this.rings[0].o.geometry } else r.o.geometry = this.ringGeo ??= this.rings[1].o.geometry
      const s = r.cell * 2; r.u.uC.value.set(Math.round(cx / s) * s, Math.round(cz / s) * s)
    })
    // 가까운 공항
    let k = 0, best = 1e12
    this.geo.airports.forEach((p, i) => { const d = Math.hypot(p.x - cx, p.z - cz); if (d < best) { best = d; k = i } const A = this.apts.get(p.id); if (d < 42000 && !A) this.apts.set(p.id, this.buildAirport(p)); else if (d > 60000 && A) { this.onDrop?.(A); A.dispose(); this.apts.delete(p.id) } })
    const p = this.geo.airports[k]; u.uP.value.set(p.x, p.z, k, p.R ??= Math.max(...p.rwy.flatMap((q) => [Math.hypot(q.p[0], q.p[1]), Math.hypot(q.p[2], q.p[3])])) + 150)
    for (const A of this.apts.values()) {
      A.g.position.set(A.p.x - o.x, A.p.el - o.y, A.p.z - o.z)
      for (const q of A.papi) { const d = Math.hypot(cx - q.x, cz - q.z), a = Math.atan2(o.y + cam.position.y - A.p.el, d) * 57.296, w = a > 2.5 + (3 - q.k) * 0.33; q.w !== w && (q.w = w, A.lc.setXYZ(q.i, 1, w ? 0.96 : 0.08, w ? 0.88 : 0.05), A.lc.needsUpdate = true) }
    }
    const low = agl < 5200 && !(this.wx.layer && this.wx.layer[2] * (this.wx.layer[1] - this.wx.layer[0]) > 4 && o.y + cam.position.y > this.wx.layer[1])
    this.city.visible = low; this.trees.visible = agl < 1100
    if (low && Math.hypot(cx - this.cityAt.x, cz - this.cityAt.y) > 900) { this.cityAt.set(cx, cz); this.plantCity(cx, cz) }
    if (agl < 1100 && Math.hypot(cx - this.treeAt.x, cz - this.treeAt.y) > 260) { this.treeAt.set(cx, cz); this.plantTrees(cx, cz) }
    this.city.position.set(this.cityO.x - o.x, -o.y, this.cityO.z - o.z); this.trees.position.set(this.treeO.x - o.x, -o.y, this.treeO.z - o.z)
  }
  shadow(r) { const s = this.sun, d = this.u.uSun.value; s.position.copy(d).multiplyScalar(r * 3); const c = s.shadow.camera; if (this.sr !== r) { this.sr = r; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 7 }); c.updateProjectionMatrix() } }
  dispose() { for (const A of this.apts?.values() ?? []) A.dispose(); for (const t of this.trash) t.dispose?.(); this.env?.dispose() }
}

function runwayTexture(r, L, from, to, w) {
  const c = document.createElement('canvas'), h = w === 2048 ? 256 : 128; c.width = w; c.height = h
  const g = c.getContext('2d'), T = to - from, Wd = r.w + 14, sx = w / T, sy = h / Wd
  g.fillStyle = '#53524f'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 9000; i += 1) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${Math.random() * 0.07})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1.5) }
  g.setTransform(sx, 0, 0, sy, 0, h / 2); g.translate(-from, 0)
  // 고무 자국
  for (const s of [0, 1]) { g.save(); if (s) { g.translate(L, 0); g.scale(-1, 1) } const q = g.createLinearGradient(150, 0, 900, 0); q.addColorStop(0, 'rgba(15,15,16,0)'); q.addColorStop(0.3, 'rgba(15,15,16,.5)'); q.addColorStop(1, 'rgba(15,15,16,0)'); g.fillStyle = q; for (const b of [-5, 5]) g.fillRect(150, b - 2.6, 750, 5.2); g.restore() }
  g.fillStyle = '#e9e9e4'
  g.fillRect(0, -r.w / 2 + 0.6, L, 0.9); g.fillRect(0, r.w / 2 - 1.5, L, 0.9)
  for (let a = 130; a < L - 130; a += 60) g.fillRect(a, -0.45, 32, 0.9)
  for (const s of [0, 1]) {
    g.save(); if (s) { g.translate(L, 0); g.rotate(Math.PI) }
    g.fillRect(0, -r.w / 2, 1.8, r.w)
    const n = r.w > 50 ? 8 : 6; for (let i = 0; i < n; i += 1) for (const k of [-1, 1]) g.fillRect(6, k * (2.2 + i * (r.w / 2 - 3.5) / n) - 0.9, 30, 1.8)
    for (const k of [-1, 1]) { g.fillRect(400, k * 11 - 3, 55, 6); for (const [d, m] of [[150, 3], [300, 2], [600, 1], [750, 1]]) for (let i = 0; i < m; i += 1) g.fillRect(d, k * (9 + i * 3) - 0.9, 22.5, 1.8) }
    // 숫자: 접근하는 조종사에게 바로 보이게
    const name = s ? r.b : r.a, num = name.slice(0, 2), let1 = name[2]
    g.save(); g.translate(let1 ? 72 : 58, 0); g.rotate(Math.PI / 2); g.font = '700 13px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(0.9, 1.5); g.fillText(num, 0, 0); if (let1) g.fillText(let1, 0, 13); g.restore()
    g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t
}
