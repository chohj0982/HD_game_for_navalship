// 외국 잠수함: 선체 단면을 길이 방향으로 이어 만들고, 함급마다 다른 등판(케이싱)·미사일 구획 혹·세일·타·추진기를 단다.
// 형태 근거: 위키백과 영문판 각 함급 문서의 공개 길이·지름과 배치 설명, 공개 영상의 부상 장면(비례만 눈으로 참고). 내부와 제원에 없는 수치는 다루지 않는다.
// 좌표: 함수 +X, 위 +Y, 우현 +Z, 선체 중심 y=0, 단위 m
import * as THREE from 'three'
import { put, box, cyl, M, solid } from '../fleet-ops/shipKit.js'

const both = (fn) => { fn(1); fn(-1) }
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const lerp = (a, b, t) => a + (b - a) * t

/** 고무 타일 무늬: 줄눈, 판마다 다른 밝기, 흘러내린 얼룩 */
const skins = new Map()
function skin(base, red) {
  const k = `${base}${red}`; if (skins.has(k)) return skins.get(k)
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); let s = 9
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  g.fillStyle = base; g.fillRect(0, 0, 2048, 1024)
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 128; x += 1) { const v = r(); g.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.03})` : `rgba(0,0,0,${(0.5 - v) * 0.1})`; g.fillRect(x * 16 + (y % 2) * 8, y * 32, 16, 32) }
  g.strokeStyle = 'rgba(0,0,0,.26)'; g.lineWidth = 1; for (let y = 0; y <= 32; y += 1) { g.beginPath(); g.moveTo(0, y * 32); g.lineTo(2048, y * 32); g.stroke() }
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 128; x += 1) { g.beginPath(); g.moveTo(x * 16 + (y % 2) * 8, y * 32); g.lineTo(x * 16 + (y % 2) * 8, y * 32 + 32); g.stroke() }
  for (let i = 0; i < 260; i += 1) { const x = r() * 2048, y = r() < 0.5 ? r() * 420 : 600 + r() * 420, h = 40 + r() * 190, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, `rgba(150,160,158,${0.03 + r() * 0.07})`); q.addColorStop(1, 'rgba(150,160,158,0)'); g.fillStyle = q; g.fillRect(x, y, 3 + r() * 12, h) }
  // 물에 잠기는 아래쪽(v 0.5 부근)
  if (red) { const q = g.createLinearGradient(0, 300, 0, 724); q.addColorStop(0, 'rgba(98,34,28,0)'); q.addColorStop(0.05, 'rgba(98,34,28,.85)'); q.addColorStop(0.95, 'rgba(98,34,28,.85)'); q.addColorStop(1, 'rgba(98,34,28,0)'); g.fillStyle = q; g.fillRect(0, 300, 2048, 424) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  const m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.6, roughness: 0.62, metalness: 0.12 }); m.name = `sub-${k}`; skins.set(k, m); return m
}

/** 세일 단면(앞이 둥근 날개꼴). u: 0..1 한 바퀴 */
const foil = (n = 28) => { const p = []; for (let i = 0; i <= n; i += 1) { const a = i / n * Math.PI * 2, c = (1 - Math.cos(a)) / 2, y = 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4); p.push([0.5 - c, (a <= Math.PI ? 1 : -1) * y]) } return p }
/** 층층이 놓인 단면을 이은 면. rings: [{x,y,l,w}] */
function loft(rings, prof, cap = true) {
  const n = prof.length, P = [], U = [], I = []
  for (const [j, r] of rings.entries()) for (let i = 0; i < n; i += 1) { P.push(r.x + prof[i][0] * r.l, r.y, prof[i][1] * r.w); U.push(r.x / 60 + prof[i][0] * r.l / 60, 0.08 + r.y / 130); if (j && i) { const a = j * n + i, b = a - n; I.push(a, a - 1, b, a - 1, b - 1, b) } }
  if (cap) { const r = rings.at(-1), k = P.length / 3, o = (rings.length - 1) * n; for (let i = 0; i < n; i += 1) { P.push(r.x + prof[i][0] * r.l, r.y, prof[i][1] * r.w); U.push(0.02, 0.02) } P.push(r.x, r.y, 0); U.push(0.02, 0.02); for (let i = 1; i < n; i += 1) I.push(k + i, k + i - 1, k + n); void o }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I)
  const o = P.slice(); g.computeVertexNormals()
  // 면이 안쪽을 보면 뒤집는다
  const N = g.attributes.normal, m = Math.floor(n * 0.25) + n; if (N.getZ(m) * o[m * 3 + 2] < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals() }
  return g
}
/** 타: 뿌리에서 끝으로 좁아지는 날개. a: 뻗는 방향(0=우현 옆, π/2=위) */
function fin(g, mat, x, r0, span, c0, c1, a, { sweep = 0.4, t = 0.16, plate } = {}) {
  const k = [0, 0.94, 1], R = k.map((q) => ({ x: -sweep * (c0 - c1) * q, y: span * q, l: lerp(c0, c1, q) * (q === 1 ? 0.9 : 1), w: lerp(c0, c1, q) * t * 0.5 * (q === 1 ? 0.35 : 1) })), o = new THREE.Group()
  put(o, loft(R, foil(16)), mat); if (plate) put(o, loft([{ x: 0, y: -plate / 2, l: c1 * 1.05, w: c1 * 0.05 }, { x: 0, y: plate / 2, l: c1 * 0.8, w: c1 * 0.05 }], foil(16)), mat, -sweep * (c0 - c1), span, 0).rotation.x = Math.PI / 2
  o.rotation.x = Math.PI / 2 - a; o.position.set(x, r0 * Math.sin(a), r0 * Math.cos(a)); g.add(o); return o
}

function build(p) {
  const { L, B } = p, R = B / 2, g = new THREE.Group(), H = skin(p.col ?? '#23282b', p.red), D = solid('#15181a', { roughness: 0.8 }), G = solid('#3a4043', { roughness: 0.6 }), W = solid('#c9cec9', { roughness: 0.7 })
  const nl = p.nose ?? 1.1 * B, tl = p.tail ?? 2.7 * B, X = (s) => L / 2 - s
  /** 원통 반지름: 뱃머리 타원, 평행부, 좁아지는 꼬리 */
  const rad = (x) => { const s = L / 2 - x; return s < nl ? R * Math.pow(Math.max(0, 1 - ((nl - s) / nl) ** (p.ne ?? 2.1)), 1 / (p.np ?? 2)) : s > L - tl ? R * lerp(1, 0.13, ((s - L + tl) / tl) ** (p.te ?? 1.55)) : R }
  // 등판과 혹: [앞 거리, 앞 오름 길이, 뒤 거리, 뒤 내림 길이, 반너비, 높이]
  const C = (p.casing ?? []).map(([a, b, c, d, w, h]) => ({ w: w * R, h: h * R, k: (x) => { const s = L / 2 - x; return st(a, a + b, s) * (1 - st(c - d, c, s)) } }))
  const sec = (x, a) => { const r = Math.max(0.02, rad(x)), c = Math.cos(a), s = Math.sin(a); let q = r; if (s > 0) for (const o of C) { const k = o.k(x); if (k > 0) { const h = r + o.h * k, w = Math.min(o.w, r * 0.96), m = (Math.abs(c / w) ** 5 + Math.abs(s / h) ** 5) ** -0.2; q = Math.max(q, lerp(r, Math.max(r, m), Math.min(1, k * 3))) } } return q }
  const top = (x) => sec(x, Math.PI / 2)
  { const nx = 150, na = 56, P = [], U = [], I = []; for (let i = 0; i <= nx; i += 1) { const t = i / nx, s = t < 0.2 ? nl * 1.3 * (t / 0.2) ** 2 : nl * 1.3 + (L - nl * 1.3) * (t - 0.2) / 0.8, x = X(s); for (let j = 0; j <= na; j += 1) { const a = Math.PI / 2 + j / na * Math.PI * 2, r = sec(x, a); P.push(x, r * Math.sin(a), r * Math.cos(a)); U.push(s / 64, j / na); if (i && j) { const k = i * (na + 1) + j, b = k - na - 1; I.push(k, b, k - 1, k - 1, b, b - 1) } } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); const N = q.attributes.normal, k = 80 * (na + 1); if (N.getY(k) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; q.setIndex(I); q.computeVertexNormals() }
    const V = q.attributes.normal; for (let i = 0; i <= nx; i += 1) { const a = i * (na + 1), b = a + na, v = new THREE.Vector3(V.getX(a) + V.getX(b), V.getY(a) + V.getY(b), V.getZ(a) + V.getZ(b)).normalize(); V.setXYZ(a, v.x, v.y, v.z); V.setXYZ(b, v.x, v.y, v.z) } put(g, q, H) }
  // 세일
  const S = p.sail, sx = X(S.at + S.l / 2), base = top(sx), sh = S.h, F = foil(), rake = S.rake ?? 0, taper = S.taper ?? 0.93, y0 = rad(sx) * 0.55
  { const rings = [{ x: sx, y: y0, l: S.l * (1 + (S.fair ?? 0) * 1), w: S.w * 0.5 * 1.25 }]; for (let i = 0; i <= 10; i += 1) { const t = i / 10, f = (S.fair ?? 0) * (1 - t) ** 5; rings.push({ x: sx + rake * t + f * S.l * 0.2, y: base + sh * 0.96 * t, l: S.l * (lerp(1, taper, t) + f), w: S.w * 0.5 * (lerp(1, 0.86, t) + (S.fair ?? 0) * 1.5 * (1 - t) ** 6) }) } const e = rings.at(-1); rings.push({ ...e, y: base + sh * 0.99, l: e.l * 0.985, w: e.w * 0.9 }, { ...e, y: base + sh, l: e.l * 0.95, w: e.w * 0.72 }); put(g, loft(rings, F), H) }
  const ty = base + sh, tx = sx + rake
  // 세일 위: 함교 뚫린 곳, 잠망경·안테나·흡기 마스트
  put(g, box(S.l * 0.13, 0.05, S.w * 0.5), D, tx + S.l * 0.27, ty + 0.02, 0); put(g, box(S.l * 0.4, 0.04, S.w * 0.34), D, tx - S.l * 0.06, ty + 0.02, 0)
  for (const [i, [dx, h, r, kind]] of (S.masts ?? [[0.12, 2.6, 0.13, 'p'], [0.02, 1.9, 0.16, 'e'], [-0.09, 1.3, 0.24, 's'], [-0.18, 2.2, 0.1, 'a']]).entries()) { const x = tx + dx * S.l, z = i % 2 ? 0.18 : -0.12; put(g, cyl(r, r * 1.15, h, 12), G, x, ty + h / 2, z); if (kind === 'p') put(g, box(0.34, 0.42, 0.3), D, x, ty + h, z); else if (kind === 'e') put(g, new THREE.SphereGeometry(r * 1.7, 14, 10), G, x, ty + h, z); else if (kind === 's') put(g, cyl(r * 1.5, r * 1.3, 0.5, 14), G, x, ty + h, z) }
  if (S.win) for (const k of [1, -1]) for (let i = 0; i < 4; i += 1) { const u = 0.44 - i * 0.05, w = S.w * 0.5 * 0.86 * (0.5 + i * 0.13), m = put(g, box(0.5, 0.42, 0.08), solid('#0d1518', { roughness: 0.15, metalness: 0.5 }), tx + u * S.l * taper, ty - sh * 0.2, k * (w + 0.1)); m.rotation.y = k * (0.9 - i * 0.2) }
  both((k) => { put(g, box(0.75, 1.5, 0.06), D, sx - S.l * 0.16, base + 1.2, k * S.w * 0.42); for (let i = 0; i < 5; i += 1) put(g, box(0.08, 0.05, 0.3), G, sx - S.l * 0.3, base + 0.7 + i * sh * 0.16, k * S.w * 0.33) })
  // 앞 수평타: 세일 또는 선체
  if (p.plane === 'sail') both((k) => fin(g, H, sx + rake * 0.5 + S.l * 0.1, 0, (p.pspan ?? 0.5) * B, S.l * 0.3, S.l * 0.22, k > 0 ? 0 : Math.PI).position.set(sx + rake * 0.5 + S.l * (p.px ?? 0.1), base + sh * (p.py ?? 0.6), k * S.w * 0.38))
  else if (p.plane) both((k) => { const x = X(p.plane), a = p.pa ?? 0.35, r = sec(x, a); fin(g, H, x, r * 0.93, (p.pspan ?? 0.34) * B, B * 0.3, B * 0.22, k > 0 ? a : Math.PI - a).rotation.x = k > 0 ? Math.PI / 2 : -Math.PI / 2 })
  // 꼬리타
  const fx = -L / 2 + (p.fx ?? 0.09) * L, fr = rad(fx), fs = (p.fspan ?? 0.62) * B, fc = (p.fc ?? 0.5) * B
  for (const a of p.x ? [1, 3, 5, 7].map((i) => i * Math.PI / 4) : [0, 1, 2, 3].map((i) => i * Math.PI / 2)) fin(g, H, fx, fr * 0.8, a === Math.PI / 2 && !p.x ? fs * (p.up ?? 0.92) : fs, fc * 1.25, fc * 0.8, a, { plate: p.plates && Math.abs(Math.sin(a)) < 0.1 ? B * 0.36 : 0 })
  // 추진기: 관에 넣은 펌프제트 또는 휘어진 일곱 날 프로펠러
  const spinner = new THREE.Group(), br = solid('#8a744a', { roughness: 0.38, metalness: 0.75 }), px = -L / 2, pr = B * (p.jet ? 0.25 : 0.3), hr = rad(px) * 1.02
  if (p.jet) { const q = [[pr, -2.3], [pr * 1.12, 0], [pr * 1.14, 1.6], [pr * 1.06, 2.2], [pr * 0.98, 1.5], [pr * 0.96, -2.1], [pr, -2.3]].map(([r, y]) => new THREE.Vector2(r, y)), m = put(g, new THREE.LatheGeometry(q, 36).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a2f32', roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }), px + 0.4, 0, 0); void m; for (let i = 0; i < 9; i += 1) { const o = new THREE.Group(); put(o, box(1.1, pr - hr * 0.8, 0.12), G, 0, (pr + hr * 0.8) / 2, 0); o.position.x = px + 1.7; o.rotation.x = i * 0.698; g.add(o) } }
  put(spinner, new THREE.SphereGeometry(hr, 18, 12).scale(p.jet ? 1.6 : 2.2, 1, 1), br, 0)
  for (let i = 0; i < 7; i += 1) { const P = [], I = []; for (let a = 0; a <= 8; a += 1) { const t = a / 8, r = lerp(hr * 0.8, pr * 0.94, t), c = pr * 0.42 * Math.sin(Math.PI * (0.18 + 0.74 * t)) + 0.05, tw = lerp(1.0, 0.42, t), sk = p.jet ? 0 : -0.75 * t * t; for (const k of [-0.5, 0.5]) { const u = k * c, z = u * Math.cos(tw), x = u * Math.sin(tw), q = sk + z / r; P.push(x, r * Math.cos(q), r * Math.sin(q)) } if (a) { const o = a * 2; I.push(o, o - 2, o + 1, o + 1, o - 2, o - 1) } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((_, k) => (k % 3 ? [] : [0, 0])), 2)); q.setIndex(I); q.computeVertexNormals(); put(spinner, q, new THREE.MeshStandardMaterial({ color: '#8a744a', roughness: 0.38, metalness: 0.75, side: THREE.DoubleSide })).rotation.x = i * Math.PI * 2 / 7 }
  spinner.position.x = p.jet ? px + 0.2 : px - 0.35; g.add(spinner)
  // 갑판: 미사일 뚜껑, 승조원 해치, 안전 레일, 물 빠짐 구멍, 접이식 비트
  if (p.tubes) { const { x0, n, dx, z, r, spots = 1 } = p.tubes; for (let i = 0; i < n; i += 1) for (const k of z ? [1, -1] : [0]) { const x = X(x0 + i * dx), a = Math.PI / 2 - k * Math.asin(Math.min(0.9, z / top(x))), q = sec(x, a), o = new THREE.Group(); put(o, cyl(r, r, 0.07, 28), solid('#2d3336', { roughness: 0.7 }), 0, 0.03, 0); const e = put(o, new THREE.TorusGeometry(r, 0.045, 6, 32).rotateX(Math.PI / 2), D, 0, 0.06, 0); void e; put(o, box(r * 0.5, 0.1, 0.24), G, -r * 1.12, 0.03, 0); o.position.set(x, q * Math.sin(a), q * Math.cos(a)); o.rotation.x = p.flat ? 0 : Math.PI / 2 - a; g.add(o) } if (spots) { const o = new THREE.Object3D(); o.name = 'vls'; o.userData.vls = { cols: n, rows: 1, cell: dx }; o.position.set(X(x0 + (n - 1) * dx / 2), top(X(x0)), 0); g.add(o) } }
  for (const s of p.hatches ?? [nl * 1.5, S.at + S.l * 1.35, L - tl * 1.15]) { const x = X(s), y = top(x); put(g, cyl(0.46, 0.46, 0.09, 22), G, x, y + 0.03, 0); put(g, new THREE.TorusGeometry(0.62, 0.05, 6, 26).rotateX(Math.PI / 2), W, x, y + 0.03, 0) }
  const line = (a, b, off) => { const n = 24; for (let i = 0; i < n; i += 1) { const x0 = X(lerp(a, b, i / n)), x1 = X(lerp(a, b, (i + 1) / n)), A = Math.PI / 2 - off, r0 = sec(x0, A), r1 = sec(x1, A), l = Math.hypot(x0 - x1, r0 - r1), m = put(g, box(l, 0.05, 0.07), D, (x0 + x1) / 2, (r0 + r1) / 2 * Math.sin(A) + 0.02, (r0 + r1) / 2 * Math.cos(A), false); m.rotation.z = Math.atan2((r0 - r1) * Math.sin(A), x0 - x1) } }
  line(nl * 0.8, S.at - 0.5, 0.05); line(S.at + S.l + 0.5, L - tl * 0.95, 0.05)
  if (p.slots) for (const [a, b, ang, w = 0.5, h = 0.26, gap = 1.3] of p.slots) for (let s = a; s < b; s += gap) both((k) => { const x = X(s), A = k > 0 ? ang : Math.PI - ang, q = sec(x, A), o = put(g, box(w, h, 0.05), M.black(), x, q * Math.sin(A), q * Math.cos(A), false); o.rotation.x = -k * (p.slotTilt ?? 0.35) })
  for (const s of [nl * 0.9, nl * 1.25, S.at + S.l + 2.5, L - tl * 1.2]) both((k) => { const x = X(s), A = Math.PI / 2 - k * 0.24, q = sec(x, A); put(g, cyl(0.13, 0.15, 0.34, 10), G, x, q * Math.sin(A) + 0.14, q * Math.cos(A)); put(g, cyl(0.18, 0.18, 0.05, 10), G, x, q * Math.sin(A) + 0.32, q * Math.cos(A)) })
  // 흘수 눈금: 앞뒤 옆면의 흰 짧은 줄
  for (const s of [nl * 0.85, L - tl * 0.8]) both((k) => { for (let i = 0; i < 7; i += 1) { const A = 0.5 - i * 0.11, x = X(s), q = sec(x, A); const m = put(g, box(i % 2 ? 0.22 : 0.4, 0.09, 0.03), W, x, q * Math.sin(A), k * q * Math.cos(A), false); m.rotation.x = -k * A } })
  if (p.sonar) { const [a, b] = p.sonar; both((k) => { for (let s = a; s < b; s += (b - a) / 3 + 0.01) { const x = X(s + (b - a) / 6), q = sec(x, -0.1); put(g, box((b - a) / 3 - 0.5, B * 0.2, 0.12), G, x, -B * 0.05, k * (q + 0.01)) } }) }
  if (p.extra) p.extra(g, { X, top, sec, R, H, D, G, W, fx, fr, fs, fc, sx, ty, fin })
  g.userData = { length: L, beam: B, sub: true, spinner }
  return g
}

const pod = (r = 0.7, l = 4) => (g, q) => { const m = put(g, new THREE.CapsuleGeometry(r, l, 8, 18).rotateZ(Math.PI / 2), q.H, q.fx - q.fc * 0.2, q.fr * 0.8 + q.fs * 0.92, 0); void m }
const DEF = {
  virginia: { L: 115, B: 10.4, nose: 12, red: 1, sail: { at: 25, l: 10.6, w: 2.7, h: 5, fair: 0.1 }, plane: 12.5, pa: 0.12, fspan: 0.62, jet: 1, tail: 30, tubes: { x0: 11.8, n: 2, dx: 2.9, z: 0, r: 1.12, spots: 0 }, casing: [], sonar: [38, 70], plates: 0 },
  ohio: { L: 170.7, B: 12.8, nose: 14, red: 1, sail: { at: 35, l: 9.4, w: 2.5, h: 6.6, fair: 0.05, masts: [[0.14, 3.4, 0.14, 'p'], [0.03, 2.6, 0.16, 'e'], [-0.1, 1.5, 0.3, 's'], [-0.2, 3, 0.1, 'a']] }, plane: 'sail', pspan: 0.46, py: 0.55, tail: 40, te: 1.7, plates: 1, fspan: 0.6, casing: [[44, 12, 118, 26, 0.62, 0.07]], tubes: { x0: 51, n: 12, dx: 4.15, z: 1.75, r: 1.12 }, hatches: [24, 47.5, 104, 120], sonar: [20, 34] },
  borei: { L: 170, B: 13.5, nose: 17, ne: 2.2, np: 1.8, col: '#1f2325', sail: { at: 43, l: 14.6, w: 3.3, h: 6.4, rake: 0.9, taper: 0.96, fair: 0.05, win: 1 }, plane: 24, pa: 0.5, pspan: 0.32, tail: 44, jet: 1, fspan: 0.6, casing: [[8, 16, 142, 44, 0.8, 0.1], [57, 13, 124, 34, 0.7, 0.17]], tubes: { x0: 65, n: 8, dx: 4.5, z: 1.9, r: 1.2 }, flat: 1, hatches: [30, 60.5, 104], slots: [[20, 120, 0.72, 0.7, 0.3, 1.9]], extra: pod(0.55, 3) },
  t094: { L: 135, B: 12.5, nose: 14, col: '#1d2124', sail: { at: 26, l: 12.6, w: 3, h: 6.8, taper: 0.9, fair: 0.08, win: 1 }, plane: 'sail', pspan: 0.42, py: 0.62, px: 0.06, tail: 36, fspan: 0.62, casing: [[6, 16, 112, 34, 0.7, 0.08], [38, 9, 84, 17, 0.62, 0.46]], tubes: { x0: 46.5, n: 6, dx: 4.7, z: 1.75, r: 1.1 }, flat: 1, hatches: [20, 41, 88], slots: [[17, 96, 0.78, 0.8, 0.3, 1.8], [47, 74, 1.02, 1.1, 0.34, 2.2]], extra: pod(0.6, 3) },
  kilo: { L: 73.8, B: 9.9, nose: 9, ne: 2, np: 1.7, col: '#202426', sail: { at: 21, l: 14.6, w: 2.7, h: 4.6, taper: 0.97, fair: 0.03, win: 1 }, plane: 19, pa: 0.18, pspan: 0.27, tail: 27, fspan: 0.44, up: 0.75, casing: [[2.5, 8, 64, 18, 0.74, 0.12]], hatches: [13, 39, 50], slots: [[8, 54, 0.8, 0.55, 0.26, 1.15]] },
  // 로미오급: 길고 홀쭉한 옛 선체, 이물 위 소나 혹, 함교 창이 뚫린 높은 세일, 축 두 개
  romeo: { L: 76.6, B: 6.7, nose: 8, ne: 1.8, np: 1.6, col: '#2c3331', sail: { at: 26, l: 9.6, w: 1.9, h: 4.6, taper: 0.86, fair: 0.06, win: 1 }, plane: 11, pa: -0.1, pspan: 0.3, tail: 26, fspan: 0.46, up: 0.7, casing: [[3, 7, 68, 16, 0.62, 0.3]], hatches: [15, 40, 52], slots: [[8, 58, 0.9, 0.5, 0.24, 1.1]] },
  yuan: { L: 77.6, B: 8.4, nose: 9, col: '#1d2124', sail: { at: 21, l: 11.4, w: 2.4, h: 5.2, taper: 0.9, fair: 0.16 }, plane: 'sail', pspan: 0.4, py: 0.56, px: 0.08, tail: 25, fspan: 0.56, casing: [[4, 9, 62, 14, 0.62, 0.16]], hatches: [15, 37, 50], slots: [[11, 54, 0.92, 0.55, 0.22, 1.2]], sonar: [34, 52] },
  taigei: { L: 84, B: 9.1, nose: 9.5, col: '#1c1f21', sail: { at: 19, l: 10.6, w: 2.3, h: 5.4, taper: 0.93, fair: 0.24 }, plane: 'sail', pspan: 0.42, py: 0.55, px: 0.1, x: 1, tail: 27, fspan: 0.56, casing: [[4, 9, 66, 14, 0.66, 0.14]], hatches: [14, 36, 52], sonar: [33, 60] },
  // 돌고래급: 작은 원통 선체에 낮은 등판, 앞쪽 낮은 세일
  dolgorae: { k: 2.2, L: 25, B: 2.1, nose: 2.7, col: '#23282a', sail: { at: 8.2, l: 3.6, w: 0.85, h: 1.75, taper: 0.86, fair: 0.1, masts: [[0.12, 2, 0.1, 'p'], [-0.04, 1.4, 0.07, 'a'], [-0.18, 1, 0.16, 's']] }, plane: 3.2, pa: 0.05, pspan: 0.42, tail: 7, fspan: 0.62, casing: [[1.4, 2.5, 21, 6, 0.6, 0.26]], hatches: [6, 14.5] },
  // ASDS: 네모에 가까운 둥근 단면, 세일 없이 짧은 관측탑, 꼬리 옆 추진기
  asds: { k: 2.4, L: 19.8, B: 2.06, nose: 2.2, np: 2.6, col: '#1e2225', sail: { at: 4.4, l: 1.7, w: 0.8, h: 0.5, taper: 0.8, fair: 0.2, masts: [[0.1, 1.5, 0.08, 'p'], [-0.2, 1.1, 0.06, 'a']] }, x: 1, tail: 4.6, fspan: 0.55, casing: [[1.2, 1.6, 17, 3.5, 0.86, 0.12]], hatches: [9.2] },
  t212: { L: 57.2, B: 6.8, nose: 8.4, col: '#2b3032', sail: { at: 17, l: 9.2, w: 2.3, h: 4.7, taper: 0.8, rake: -0.5, fair: 0.3 }, plane: 'sail', pspan: 0.42, py: 0.6, px: 0.1, x: 1, tail: 19, te: 1.5, fspan: 0.6, casing: [[5, 9, 44, 18, 0.62, 0.24]], hatches: [13, 29, 37] },
  dolphin: { L: 68.6, B: 6.8, nose: 8.2, col: '#2c3a36', sail: { at: 21, l: 9.6, w: 2.2, h: 5, taper: 0.88, fair: 0.14 }, plane: 9.6, pa: 0.05, pspan: 0.36, x: 1, tail: 20, fspan: 0.58, casing: [[4, 8, 54, 14, 0.62, 0.22]], hatches: [15, 35, 46], slots: [[11, 48, 0.95, 0.5, 0.2, 1.2]] },
  suffren: { L: 99.5, B: 8.8, nose: 11, col: '#1e2224', sail: { at: 28, l: 8.8, w: 2.2, h: 5.2, taper: 0.92, fair: 0.18 }, plane: 11, pa: 0.4, pspan: 0.32, x: 1, jet: 1, tail: 29, fspan: 0.6, casing: [[7, 12, 78, 20, 0.6, 0.13]], hatches: [18, 41, 62], extra(g, q) { const y = q.top(q.X(47)); put(g, new THREE.CapsuleGeometry(1.45, 7.5, 8, 22).rotateZ(Math.PI / 2), q.H, q.X(47), y + 0.8, 0) } },
}
export const SUB_IDS = Object.keys(DEF)
/** 아주 작은 잠수정(k)은 k배로 만든 뒤 줄여서 해치와 비트 같은 부속이 몸집에 맞게 한다 */
export function buildSub(id) {
  const p = DEF[id], k = p.k; if (!k) return build(p)
  const g = build({ ...p, L: p.L * k, B: p.B * k, nose: p.nose * k, tail: p.tail * k, plane: typeof p.plane === 'number' ? p.plane * k : p.plane, sail: { ...p.sail, at: p.sail.at * k, l: p.sail.l * k, w: p.sail.w * k, h: p.sail.h * k }, casing: p.casing.map(([a, b, c, d, w, h]) => [a * k, b * k, c * k, d * k, w, h]), hatches: p.hatches.map((h) => h * k) }), o = new THREE.Group()
  g.scale.setScalar(1 / k); o.add(g); o.userData = { ...g.userData, length: p.L, beam: p.B }; return o
}
