// 우주 정찰 화면. startSpace({ renderer, canvas, ui, quality, lean, nations, sound, onExit, pick })
//  실제 비율의 지구와 궤도, 위성 가까이 보기. 반환: { frame(dt), resize(w, h), end() }
import * as THREE from 'three'
import './recon.css'
import earthHi from './earth.webp?inline'
import { REGIONS } from '../campaign/war.js'
import { SATS, KIND } from './sat-data.js'
import { satModel } from './sats.js'
import { sky, orbitsOf, at, place, period, speed, below, reach, offOf, nextPass, shaded, RE, D } from './orbit.js'

const V = THREE.Vector3, SEOUL = [126.98, 37.57]
const NOISE = `float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n3(p);p=p*2.07+3.1;a*=.52;}return s;}`

/** 구름을 한 번만 그려 텍스처로 굽는다 */
function bakeClouds(r, w) {
  const rt = new THREE.WebGLRenderTarget(w, w / 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.anisotropy = 4
  const m = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${NOISE}
void main(){float lo=(v.x-.5)*6.28318,la=(v.y-.5)*3.14159;vec3 p=vec3(cos(la)*cos(lo),sin(la),-cos(la)*sin(lo));
float A=abs(la)*57.3;vec3 q=p*vec3(2.2,4.4,2.2);vec3 wv=vec3(fbm(q+7.),fbm(q+19.),fbm(q+31.))-.5;
float sw=sin(la*9.)*.35;q+=wv*2.2+vec3(sw,0.,-sw);float c=fbm(q*1.6);float fine=fbm(q*7.+wv*3.);
float band=.10*exp(-pow((A-3.)/8.,2.))+.13*exp(-pow((A-54.)/15.,2.))-.09*exp(-pow((A-25.)/9.,2.));
float d=smoothstep(.50,.74,c+band+(fine-.5)*.22);gl_FragColor=vec4(vec3(d*(.72+.28*fine)),1.);}` })
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q)
  const old = r.getRenderTarget(); r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(old); m.dispose(); q.geometry.dispose(); return rt
}
/** 도시 불빛: 전면전 지도의 도시 자료로 그린다 */
function nightTex(w) {
  const c = document.createElement('canvas'); c.width = w; c.height = w / 2; const g = c.getContext('2d'), k = w / 2048; g.fillStyle = '#000'; g.fillRect(0, 0, w, w / 2); g.globalCompositeOperation = 'lighter'
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (const r of REGIONS) { const x = (r.lon + 180) / 360 * w, y = (90 - r.lat) / 180 * w / 2, p = Math.min(1.5, Math.max(0.25, Math.sqrt(Math.max(0.05, r.pop)) * 0.24)), put = (X, Y, R, a) => { const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(255,214,150,${a})`); q.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill() }
    put(x, y, (1.2 + 2 * p) * k, 0.75); for (let i = 0; i < 70 * p; i += 1) { const a = rnd() * 6.28, d = rnd() ** 1.3 * (5 + 22 * p) * k; put(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, (0.55 + rnd() ** 3 * 1.2) * k, 0.3 + rnd() * 0.4) } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
const dotTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.28, '#fff'); q.addColorStop(0.36, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }

export function startSpace({ renderer: R, canvas, ui, quality = 1, lean = false, nations, sound = () => {}, onExit, pick = 'k425sar', now = Date.now() }) {
  const S = { ms: now, rate: 60, nat: 'all', kind: 'all', sel: SATS[pick] ? pick : 'k425sar', one: 0, near: false, pass: null }
  const cam = new THREE.PerspectiveCamera(36, 1, 0.01, 60), eye = { yaw: 0, pitch: 0.42, d: 4.4, to: 4.4 }, close = { yaw: 0.8, pitch: 0.34, d: 1, to: 1 }
  const trash = [], keep = (o) => (trash.push(o), o)
  // ---- 지구 ----
  const scene = new THREE.Scene(), W = lean ? 2048 : 4096, uni = { day: { value: null }, night: { value: keep(nightTex(lean ? 1024 : 2048)) }, cloud: { value: keep(bakeClouds(R, lean ? 1024 : 4096)).texture }, sun: { value: new V(1, 0, 0) }, drift: { value: 0 }, ready: { value: 0 }, fine: { value: 0 } }
  const img = new Image(); let dead = false
  img.onload = () => { if (dead) return; let src = img; if (img.width > W) { src = document.createElement('canvas'); src.width = W; src.height = W / 2; src.getContext('2d').drawImage(img, 0, 0, W, W / 2) } const t = keep(new THREE.Texture(src)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; uni.day.value = t; uni.ready.value = 1 }
  img.src = earthHi
  const vs = 'varying vec2 vU;varying vec3 vN,vP;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'
  const globe = new THREE.Mesh(keep(new THREE.SphereGeometry(1, lean ? 96 : 160, lean ? 64 : 100)), keep(new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: `uniform sampler2D day,night,cloud;uniform vec3 sun;uniform float drift,ready,fine;varying vec2 vU;varying vec3 vN,vP;
${NOISE}
void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vP);float nd=dot(N,sun);vec3 c=texture2D(day,vU).rgb;if(ready<.5)c=vec3(.02,.05,.1);
float sea=smoothstep(.0,.10,c.b-c.r);float land=1.-sea;vec3 lc=pow(c,vec3(1.75))*vec3(.95,.92,.84);float g=dot(lc,vec3(.3,.6,.1));lc=mix(vec3(g),lc,1.25);vec3 sc=mix(vec3(.004,.016,.045),vec3(.012,.07,.13),smoothstep(.25,.75,c.g));vec3 a=mix(lc,sc,sea);
vec2 cu=vec2(vU.x+drift,vU.y);float cl=texture2D(cloud,cu).r;if(fine>.5){vec3 q=vec3(cos((vU.x-.5)*6.28318)*cos((vU.y-.5)*3.14159),sin((vU.y-.5)*3.14159),sin((vU.x-.5)*6.28318)*cos((vU.y-.5)*3.14159))*130.;float f=n3(q)*.46+n3(q.yzx*2.3+7.)*.29+n3(q.zxy*4.9+3.)*.25;cl=smoothstep(.06,.94,cl+(f-.5)*.95*smoothstep(0.,.35,cl));c*=.86+.28*n3(q*3.7);}float sh=texture2D(cloud,cu+vec2(.0016,-.0012)).r;
float day=smoothstep(-.10,.22,nd),lit=max(0.,nd);vec3 H=normalize(sun+E);float sp=pow(max(0.,dot(N,H)),260.)*sea*(1.-cl);
vec3 o=a*(1.-.55*sh*(1.-cl))*(.04+2.5*lit)*day;o+=vec3(1.,.86,.66)*sp*.75*day;vec3 warm=mix(vec3(1.,.5,.25),vec3(1.),smoothstep(0.,.28,nd));o*=warm;
o=mix(o,vec3(1.02,1.03,1.05)*(.02+2.05*pow(lit,.8))*warm*day,cl*.93);
vec3 nl=texture2D(night,vU).rgb;o+=pow(nl,vec3(1.35))*vec3(1.5,1.12,.72)*2.2*(1.-smoothstep(-.12,.06,nd))*(1.-cl*.75);o+=(a*vec3(.05,.07,.12)+vec3(.0015,.003,.007)+cl*vec3(.010,.014,.024))*(1.-day);
float f=pow(1.-max(0.,dot(N,E)),2.6);o+=vec3(.16,.42,1.)*f*1.15*smoothstep(-.22,.3,nd);gl_FragColor=vec4(o,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })))
  scene.add(globe)
  const air = new THREE.Mesh(keep(new THREE.SphereGeometry(1.028, 96, 64)), keep(new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: `uniform vec3 sun;varying vec3 vN,vP;varying vec2 vU;
void main(){vec3 E=normalize(vP-cameraPosition);float b=length(cross(cameraPosition,E));float h=(b-1.)/.028;if(h>1.)discard;h=max(h,0.);vec3 q=normalize(cameraPosition-E*dot(cameraPosition,E));float nd=dot(q,sun);float a=exp(-h*4.2)*smoothstep(-.28,.25,nd);vec3 c=mix(vec3(1.,.45,.2),vec3(.28,.58,1.),smoothstep(-.12,.22,nd));gl_FragColor=vec4(c*a*1.25,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }))); scene.add(air)
  { const n = lean ? 1100 : 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i += 1) { const z = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - z * z), b = 0.15 + Math.random() ** 5; p.set([s * Math.cos(a) * 50, z * 50, s * Math.sin(a) * 50], i * 3); c.set([b, b * (0.9 + Math.random() * 0.1), b * (0.85 + Math.random() * 0.3)], i * 3) } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const st = new THREE.Points(g, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false }))); st.frustumCulled = false; scene.add(st); S.stars = st }
  const dot = keep(dotTex()), sunSprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: dot, color: 0xfff3dc, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); sunSprite.scale.setScalar(2.6); scene.add(sunSprite)
  // ---- 궤도와 위성 점 ----
  const all = Object.values(SATS).map((s) => ({ s, o: orbitsOf(s, now), color: new THREE.Color(KIND[s.kind].color) })), of = Object.fromEntries(all.map((q) => [q.s.id, q]))
  const lines = new THREE.Group(), pts = new THREE.Group(); scene.add(lines, pts)
  for (const q of all) {
    const planes = q.s.geo !== undefined ? [q.o[0]] : q.o.slice(0, q.s.planes ?? 1)
    q.lines = planes.map((o) => { const n = 220, p = new Float32Array(n * 3), t = []; for (let i = 0; i < n; i += 1) { place(o, i / n * Math.PI * 2, t); p.set(t, i * 3) } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const l = new THREE.LineLoop(g, keep(new THREE.LineBasicMaterial({ color: q.color, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }))); l.frustumCulled = false; lines.add(l); return l })
    const g = keep(new THREE.BufferGeometry()); q.pos = new Float32Array(q.o.length * 3); g.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); q.pt = new THREE.Points(g, keep(new THREE.PointsMaterial({ map: dot, color: q.color, size: 11, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }))); q.pt.frustumCulled = false; pts.add(q.pt)
  }
  const pickDot = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, sizeAttenuation: false, depthWrite: false, toneMapped: false }))); pickDot.scale.setScalar(0.035); scene.add(pickDot)
  // 땅에 비친 관측 범위와 지나온 길
  const RING = 96, rg = keep(new THREE.BufferGeometry()), rp = new Float32Array(RING * 3); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); const ringMat = keep(new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95, toneMapped: false })), ring = new THREE.LineLoop(rg, ringMat); ring.frustumCulled = false; scene.add(ring)
  const cg = keep(new THREE.BufferGeometry()), cp = new Float32Array((RING + 1) * 3), ci = []; for (let i = 0; i < RING; i += 1) ci.push(0, i + 1, (i + 1) % RING + 1); cg.setIndex(ci); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); const coneMat = keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })), cone = new THREE.Mesh(cg, coneMat); cone.frustumCulled = false; scene.add(cone)
  const TN = 420, tg = keep(new THREE.BufferGeometry()), tp = new Float32Array(TN * 3); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); const trackMat = keep(new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false })), track = new THREE.Line(tg, trackMat); track.frustumCulled = false; globe.add(track)
  // ---- 가까이 보기 ----
  const room = new THREE.Scene(), mcam = new THREE.PerspectiveCamera(36, 1, 0.05, 600), sunL = new THREE.DirectionalLight(0xfff4e2, 4.2), glow = new THREE.DirectionalLight(0x86b4ff, 0.7); glow.position.set(0, -10, 0); room.add(sunL, sunL.target, glow, new THREE.AmbientLight(0x8090b0, 0.12))
  if (quality) { sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.02 }
  { const es = new THREE.Scene(), g = new THREE.SphereGeometry(10, 48, 32), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float e=(1.-smoothstep(-.42,-.32,p.y));vec3 c=mix(vec3(.012,.014,.02),mix(vec3(.45,.75,1.3),vec3(.25,.4,.65),(1.-smoothstep(-1.,-.4,p.y))),e);c+=vec3(9.,8.4,7.4)*smoothstep(.93,.99,dot(p,normalize(vec3(.55,.62,.55))));c+=vec3(.5,.52,.6)*smoothstep(.8,1.,dot(p,normalize(vec3(-.7,.4,-.5))));gl_FragColor=vec4(c,1.);}' }); es.add(new THREE.Mesh(g, m)); const pm = new THREE.PMREMGenerator(R); S.env = pm.fromScene(es, 0.02); pm.dispose(); g.dispose(); m.dispose(); room.environment = keep(S.env.texture) }
  let model = null, size = { w: innerWidth, h: innerHeight }, off = [0, 0]
  // ---- 화면 요소 ----
  const root = document.createElement('div'); root.className = 'space'; ui.innerHTML = ''; ui.append(root)
  const nats = [...new Set(Object.values(SATS).map((s) => s.nation))], name = (n) => (n === 'eu' ? '유럽연합' : nations[n]?.name ?? n)
  root.innerHTML = `<header><button id="back">처음으로</button><h2>우주 정찰</h2><label class="snat">나라<select>${['all', ...nats].map((n) => `<option value="${n}">${n === 'all' ? '모든 나라' : name(n)}</option>`).join('')}</select></label></header>
    <nav class="slist" aria-label="위성 목록"></nav><section class="ssheet" aria-live="polite"></section>
    <div class="stime" role="group" aria-label="시간 빠르기">${[[1, '실시간'], [60, '1분/초'], [600, '10분/초']].map(([v, t]) => `<button data-r="${v}" aria-pressed="${v === S.rate}">${t}</button>`).join('')}<output></output></div><span class="stag"></span><p class="ssrc">지도 자료: Natural Earth. 위성의 현재 위치는 가상이에요.</p>`
  const $ = (q) => root.querySelector(q), list = $('.slist'), sheet = $('.ssheet'), tag = $('.stag'), out = $('.stime output')
  const show = (q) => (S.nat === 'all' || q.s.nation === S.nat) && (S.kind === 'all' || q.s.kind === S.kind)
  const fmt = (s) => (s < 60 ? '지금' : s < 3600 ? `${Math.round(s / 60)}분 뒤` : `${Math.floor(s / 3600)}시간 ${Math.round(s % 3600 / 60)}분 뒤`)
  function drawList() {
    list.innerHTML = `<div class="kinds">${['all', ...Object.keys(KIND)].map((k) => `<button data-k="${k}" aria-pressed="${S.kind === k}">${k === 'all' ? '전체' : `<i style="background:${KIND[k].color}"></i>${KIND[k].name}`}</button>`).join('')}</div><div class="rows">${all.filter(show).map(({ s }) => `<button data-id="${s.id}" aria-pressed="${s.id === S.sel}"><i style="background:${KIND[s.kind].color}"></i><b>${s.name}</b><span>${name(s.nation)}</span></button>`).join('') || '<p>고른 조건에 맞는 위성이 없어요.</p>'}</div>`
    for (const q of all) { const v = show(q); q.pt.visible = v; for (const l of q.lines) l.visible = v }
  }
  function drawSheet() {
    const { s, o } = of[S.sel]
    sheet.innerHTML = `<h3>${s.name}</h3><p class="kind"><i style="background:${KIND[s.kind].color}"></i>${name(s.nation)} · ${KIND[s.kind].name}</p><div class="sbtn"><button class="main" id="near">${S.near ? '지구 보기' : '가까이 보기'}</button>${o.length > 1 ? `<button id="nextone">${S.one + 1} / ${o.length}기째</button>` : ''}</div>
      <dl class="live"><div><dt>지금 높이</dt><dd id="lh"></dd></div><div><dt>빠르기</dt><dd id="lv"></dd></div><div><dt>한 바퀴</dt><dd>${period(o[0]) > 7200 ? `${(period(o[0]) / 3600).toFixed(1)}시간` : `${Math.round(period(o[0]) / 60)}분`}</dd></div><div><dt>서울 위 통과</dt><dd id="lp"></dd></div></dl>
      <p>${s.note}</p><dl>${s.spec.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p class="snote">${KIND[s.kind].tip}</p>${s.guess ? '<p class="snote">공개되지 않은 부분은 추정이에요. 모형의 세부 모습은 실제와 다를 수 있어요.</p>' : ''}`
    $('#near').onclick = () => { sound('ui'); S.near = !S.near; if (S.near) setModel(); drawSheet() }
    if ($('#nextone')) $('#nextone').onclick = () => { S.one = (S.one + 1) % o.length; sound('ui'); aim(); drawSheet() }
  }
  /** 가까이 볼 때는 햇빛이 드는 때로 시간을 넘긴다 */
  function toLight() { const o = of[S.sel].o[S.one], v = []; for (let i = 0; i < 400; i += 1) { at(o, S.ms, v); const n = sky(S.ms).sun, r = Math.hypot(...v), d = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / r; if (!shaded(v, n) && (r > 1.7 || d > 0.25)) break; S.ms += period(o) * 5 } S.pass = undefined }
  function setModel() { toLight(); if (model) room.remove(model); model = satModel(S.sel); room.add(model); const z = model.userData.size; S.rad = z.length() / 2; close.d = close.to = 1; S.mid = model.userData.c; const h = sunL.shadow.camera; h.left = h.bottom = -S.rad; h.right = h.top = S.rad; h.near = 0.1; h.far = S.rad * 4; h.updateProjectionMatrix() }
  function aim() { // 고른 위성이 보이는 쪽으로 카메라를 돌린다
    const p = at(of[S.sel].o[S.one], S.ms), r = Math.hypot(...p), yaw = Math.atan2(p[2], p[0]) + 0.5; S.turn = yaw; eye.to = Math.min(30, Math.max(3.4, Math.min(24, r * 2.5 + 1)) * (size.w < size.h ? 1.45 : 1)); S.pass = undefined; S.passAt = 0
  }
  function select(id) { S.sel = id; S.one = 0; if (S.near) setModel(); const c = of[id].color; ringMat.color.copy(c); coneMat.color.copy(c); trackMat.color.copy(c); aim(); drawList(); drawSheet(); list.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }
  root.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'back') return S.near ? (S.near = false, drawSheet()) : onExit(); if (b.dataset.r) { S.rate = +b.dataset.r; for (const q of root.querySelectorAll('[data-r]')) q.setAttribute('aria-pressed', q === b); sound('ui') } if (b.dataset.k) { S.kind = b.dataset.k; refilter() } if (b.dataset.id) { sound('ui'); select(b.dataset.id) } }
  function refilter() { drawList(); if (!show(of[S.sel])) { const f = all.find(show); if (f) select(f.s.id) } }
  $('.snat select').onchange = (e) => { S.nat = e.target.value; refilter() }
  // ---- 손가락·마우스·자판 ----
  const ptr = new Map(); let moved = 0, pinch = 0
  const view = () => (S.near ? close : eye), clamp = (v) => { const q = view(); q.to = Math.min(S.near ? 3.2 : 30, Math.max(S.near ? 0.45 : 1.45, v)) }
  const on = (t, f, el = canvas, o) => { el.addEventListener(t, f, o); trash.push({ dispose: () => el.removeEventListener(t, f, o) }) }
  on('pointerdown', (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; canvas.setPointerCapture?.(e.pointerId) })
  on('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (ptr.size === 1) { const q = view(), k = S.near ? 0.006 : 0.0055 * Math.min(1, (eye.d - 0.9) / 2.4); q.yaw += dx * k * (S.near ? 1 : 1); q.pitch = Math.max(-1.45, Math.min(1.45, q.pitch + dy * k)); S.turn = null } else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) clamp(view().to * pinch / d); pinch = d } })
  const up = (e) => { if (ptr.delete(e.pointerId) && moved < 8 && e.type === 'pointerup' && !S.near) tap(e.clientX, e.clientY); pinch = 0 }
  on('pointerup', up); on('pointercancel', up)
  on('wheel', (e) => { e.preventDefault(); clamp(view().to * Math.exp(Math.sign(e.deltaY) * 0.14)) }, canvas, { passive: false })
  on('keydown', (e) => { if (['SELECT', 'INPUT'].includes(e.target.tagName)) return; const q = view(), k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (k) { q.yaw += k[0]; q.pitch = Math.max(-1.45, Math.min(1.45, q.pitch + k[1])); S.turn = null; e.preventDefault() } if (e.key === '+' || e.key === '=') clamp(q.to / 1.2); if (e.key === '-') clamp(q.to * 1.2); if (e.key === 'Escape') $('#back').click() }, window)
  const pv = new V()
  const project = (p) => { pv.set(...p).project(cam); return [(pv.x + 1) / 2 * size.w, (1 - pv.y) / 2 * size.h, pv.z < 1] }
  const hidden = (p) => { const a = cam.position, d = pv.set(p[0] - a.x, p[1] - a.y, p[2] - a.z), L = d.length(); d.divideScalar(L); const b = a.dot(d), c = a.lengthSq() - 1, q = b * b - c; return q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < L }
  function tap(x, y) { let best = 30, hit = null; for (const q of all) if (q.pt.visible) for (let i = 0; i < q.o.length; i += 1) { const p = [q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2]], [u, v, f] = project(p), d = Math.hypot(u - x, v - y); if (f && d < best && !hidden(p)) { best = d; hit = [q.s.id, i] } } if (hit) { sound('ui'); const t = S.turn; select(hit[0]); S.one = hit[1]; S.turn = t; eye.to = eye.d; drawSheet() } }
  // ---- 매 장면 ----
  const p = [], q1 = [], B = new THREE.Matrix4(), qb = new THREE.Quaternion(), x = new V(), y = new V(), z = new V(), sv = new V(); let live = 9, trackT = -1
  function frame(dt) {
    dt = Math.min(dt, 0.1); S.ms += dt * 1000 * (S.near ? Math.min(S.rate, 60) : S.rate)
    const k = sky(S.ms), sel = of[S.sel], o = sel.o[S.one]; sv.set(...k.sun); uni.sun.value.copy(sv); globe.rotation.y = k.th; uni.drift.value = (S.ms - now) / 86400000 * 0.02
    for (const q of all) if (q.pt.visible) { for (let i = 0; i < q.o.length; i += 1) q.pos.set(at(q.o[i], S.ms, q1), i * 3); q.pt.geometry.attributes.position.needsUpdate = true; const a = q === sel ? 0.95 : 0.15; for (const l of q.lines) l.material.opacity += (a - l.material.opacity) * 0.15; q.pt.material.size = (q === sel ? 13 : 9) * (R.getPixelRatio?.() ?? 1) }
    at(o, S.ms, p); const r = Math.hypot(...p), dark = shaded(p, k.sun)
    if (S.near && model) {
      close.d += (close.to - close.d) * Math.min(1, dt * 7); if (!ptr.size) close.yaw += dt * 0.04
      const D1 = S.rad / Math.tan(18 * D) / Math.min(1, mcam.aspect * 0.86) * 0.82 * close.d, c = Math.cos(close.pitch)
      mcam.position.set(S.mid.x + Math.sin(close.yaw) * c * D1, S.mid.y + Math.sin(close.pitch) * D1, S.mid.z + Math.cos(close.yaw) * c * D1); mcam.lookAt(S.mid); mcam.near = D1 * 0.05; mcam.far = D1 * 4; mcam.updateProjectionMatrix(); mcam.updateMatrixWorld()
      // 위성 기준 좌표: y 하늘, x 나아가는 쪽
      y.set(...p).normalize(); at(o, S.ms + 1000, q1); x.set(q1[0] - p[0], q1[1] - p[1], q1[2] - p[2]); x.addScaledVector(y, -x.dot(y)).normalize(); z.crossVectors(x, y); B.makeBasis(x, y, z); qb.setFromRotationMatrix(B)
      cam.position.copy(mcam.position).multiplyScalar(1 / (RE * 1000)).applyQuaternion(qb).add(pv.set(...p)); cam.quaternion.copy(qb).multiply(mcam.quaternion); cam.near = Math.max(0.0008, (r - 1) * 0.3)
      sunL.position.copy(sv).applyQuaternion(qb.clone().invert()).multiplyScalar(S.rad * 2).add(S.mid); sunL.target.position.copy(S.mid); const f = dark ? 0.02 : 1; sunL.intensity += (4.2 * f - sunL.intensity) * Math.min(1, dt * 3); room.environmentIntensity = 0.18 + 0.62 * Math.min(1, sunL.intensity / 4.2); glow.intensity = 1.5 / r / r * Math.max(0.04, sv.dot(y) * 0.8 + 0.2)
    } else {
      eye.d += (eye.to - eye.d) * Math.min(1, dt * 4); if (S.turn != null) { const d = Math.atan2(Math.sin(S.turn - eye.yaw), Math.cos(S.turn - eye.yaw)); eye.yaw += d * Math.min(1, dt * 3); if (Math.abs(d) < 0.01) S.turn = null }
      const c = Math.cos(eye.pitch); cam.position.set(Math.cos(eye.yaw) * c * eye.d, Math.sin(eye.pitch) * eye.d, Math.sin(eye.yaw) * c * eye.d); cam.lookAt(0, 0, 0); cam.near = Math.max(0.01, (eye.d - 1) * 0.3)
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); S.stars.position.copy(cam.position); sunSprite.position.copy(cam.position).addScaledVector(sv, 45)
    for (const v of [lines, pts, ring, cone, track, pickDot]) v.visible = !S.near
    if (!S.near) {
      pickDot.position.set(...p); const g = reach(r, offOf(sel.s.kind)); y.set(...p).normalize(); x.set(0, 1, 0); if (Math.abs(y.y) > 0.98) x.set(1, 0, 0); x.addScaledVector(y, -x.dot(y)).normalize(); z.crossVectors(x, y); cp.set(p, 0)
      for (let i = 0; i < RING; i += 1) { const a = i / RING * Math.PI * 2, c = Math.cos(g) * 1.004, s = Math.sin(g) * 1.004; rp[i * 3] = cp[i * 3 + 3] = y.x * c + (x.x * Math.cos(a) + z.x * Math.sin(a)) * s; rp[i * 3 + 1] = cp[i * 3 + 4] = y.y * c + (x.y * Math.cos(a) + z.y * Math.sin(a)) * s; rp[i * 3 + 2] = cp[i * 3 + 5] = y.z * c + (x.z * Math.cos(a) + z.z * Math.sin(a)) * s }
      rg.attributes.position.needsUpdate = cg.attributes.position.needsUpdate = true; coneMat.opacity = r > 4 ? 0.045 : 0.13
      const key = `${S.sel}${S.one}${Math.floor(S.ms / 60000)}`; if (key !== trackT) { trackT = key; const T = Math.min(period(o), 90000) * (o.geo === undefined ? 1.6 : 1); for (let i = 0; i < TN; i += 1) { const m = S.ms + (i / TN - 0.35) * T * 1000; at(o, m, q1); const [lo, la] = below(q1, sky(m).th), c = Math.cos(la * D) * 1.003; tp.set([c * Math.cos(lo * D), Math.sin(la * D) * 1.003, -c * Math.sin(lo * D)], i * 3) } tg.attributes.position.needsUpdate = true }
    }
    uni.fine.value = S.near && r < 1.4 ? 1 : 0; R.shadowMap.needsUpdate = true; R.render(scene, cam); if (S.near && model) { const a = R.autoClear; R.autoClear = false; R.clearDepth(); R.render(room, mcam); R.autoClear = a }
    if (!S.near) { const [u, v, f] = project(p); tag.hidden = !f || hidden(p); tag.style.transform = `translate(${Math.min(size.w - 120, u) + 12}px,${v - 12}px)`; tag.textContent = sel.s.name } else tag.hidden = true
    if ((live += dt) > 0.25) {
      live = 0; const el = (q, t) => { const e = $(q); if (e && e.textContent !== t) e.textContent = t }
      el('#lh', `${Math.round((r - 1) * RE).toLocaleString('ko-KR')} km`); el('#lv', `초속 ${speed(o, r).toFixed(1)} km`)
      if (S.pass === undefined || (S.pass != null && S.ms > S.passAt + 30000)) { const s = sel.o.slice(0, 6).reduce((m, v) => { const t = nextPass(v, sel.s.kind, ...SEOUL, S.ms, m ?? 86400); return t ?? m }, null); S.pass = s; S.passAt = S.ms + (s ?? 0) * 1000 }
      let t; if (o.geo !== undefined) { const c = Math.cos(SEOUL[1] * D) * Math.cos(SEOUL[0] * D - o.geo); t = c > 1 / r ? '늘 보임' : '보이지 않음' } else t = S.pass == null ? '하루 안에 없음' : fmt((S.passAt - S.ms) / 1000)
      el('#lp', t); const d = new Date(S.ms); out.textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}${dark ? ' · 위성은 지구 그림자 속' : ''}`
    }
  }
  function resize(w, h) {
    size = { w, h }; const tall = w < 720 || w < h; off = tall ? [0, 0.19] : h < 500 ? [-0.08, 0] : [0, 0]
    for (const c of [cam, mcam]) { c.aspect = w / h; c.fov = tall ? 50 : 36; c.setViewOffset(w, h, w * off[0] * -1, h * off[1], w, h); c.updateProjectionMatrix() }
  }
  function end() { dead = true; if (model) room.remove(model); for (const t of trash) t.dispose?.(); S.env.dispose(); root.remove() }
  drawList(); select(S.sel); S.turn = -(SEOUL[0] * D + sky(now).th); eye.pitch = 0.5; eye.yaw = S.turn - 0.7; eye.d = eye.to * 1.35
  return { frame, resize, end, S, eye, close, select, near(v) { S.near = v; if (v) setModel(); drawSheet() } }
}
