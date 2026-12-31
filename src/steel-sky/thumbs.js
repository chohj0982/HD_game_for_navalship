// 카드용 작은 사진: 별도의 작은 렌더러로 한 대씩 찍어 둔다.
import * as THREE from 'three'
import fieldHdr from './assets/field.hdr?inline'
import { assemble } from './models.js'
import { loadHdr } from './studio.js'
import { IDS } from './data.js'
import baked from './assets/thumbs.json'

const W = 288, H = 168
export const thumbs = new Map()

/** 미리 찍어 둔 사진(tools/steel-sky-thumbs.mjs)을 쓰고, 거기 없는 무기만 그 자리에서 찍는다 */
export async function makeThumbs(useBaked, onOne) {
  const left = IDS.filter((id) => { if (!useBaked || !baked[id]) return true; thumbs.set(id, 'data:image/webp;base64,' + baked[id]); onOne(id) })
  if (!left.length) return
  const c = document.createElement('canvas'); c.width = W; c.height = H
  let r
  try { r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }) } catch { return }
  r.setSize(W, H, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.5, 3000)
  const hdr = await loadHdr(fieldHdr), pm = new THREE.PMREMGenerator(r)
  scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = 1.25
  const sun = new THREE.DirectionalLight(0xfff0dc, 4.2); sun.position.set(3, 6, 5); scene.add(sun)
  for (const id of left) {
    const u = assemble(id, { hi: false, quality: 1.01, studio: true })
    scene.add(u.root)
    const s = u.model.box.getSize(new THREE.Vector3()), air = Boolean(u.model.nozzles || !u.gear)
    const az = 0.62, el = air ? 0.36 : 0.2
    // 화면에 꽉 차게: 바운딩 상자를 카메라 방향으로 투영해 거리를 정한다
    const wide = s.x * Math.sin(az) + s.z * Math.cos(az), tall = s.y * Math.cos(el) + (s.x * Math.cos(az) + s.z * Math.sin(az)) * Math.sin(el)
    const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(tall / 2 / t, wide / 2 / (t * cam.aspect)) * (u.model.vertical || u.model.elev || u.model.pod ? 1.24 : 0.98) + s.x * 0.16
    cam.position.set(Math.cos(az) * Math.cos(el) * d, u.midY + Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d); cam.lookAt(0, u.midY, 0)
    r.render(scene, cam)
    thumbs.set(id, c.toDataURL('image/webp', 0.8))
    scene.remove(u.root)
    onOne(id)
    await new Promise((ok) => setTimeout(ok, 0))
  }
  pm.dispose(); hdr.dispose(); r.dispose(); r.forceContextLoss()
}
