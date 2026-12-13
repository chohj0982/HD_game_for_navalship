// 캔버스로 만드는 절차적 텍스처(외부 이미지 없음).
import * as THREE from 'three'

function canvas(size) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  return c
}

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/**
 * 흡음 타일 표면. 색(map), 거칠기(roughnessMap), 요철(bumpMap) 세 장을 같은 배치로 만든다.
 * 타일마다 미세하게 색·거칠기를 바꾸고, 줄눈은 어둡고 낮게 그린다.
 */
export function tileTextures(tilesX = 16, tilesY = 16, size = 1024) {
  const rand = rng(20261213)
  const color = canvas(size)
  const rough = canvas(size)
  const bump = canvas(size)
  const cc = color.getContext('2d')
  const rc = rough.getContext('2d')
  const bc = bump.getContext('2d')
  const tw = size / tilesX
  const th = size / tilesY
  cc.fillStyle = '#3a3e42'
  cc.fillRect(0, 0, size, size)
  rc.fillStyle = '#d0d0d0'
  rc.fillRect(0, 0, size, size)
  bc.fillStyle = '#6a6a6a'
  bc.fillRect(0, 0, size, size)
  const gap = Math.max(1.5, size / 512)
  for (let y = 0; y < tilesY; y += 1) {
    const offset = (y % 2) * tw * 0.5
    for (let x = -1; x < tilesX; x += 1) {
      const px = x * tw + offset
      const py = y * th
      const v = 63 + rand() * 2.5
      cc.fillStyle = `rgb(${v},${v + 3},${v + 6})`
      cc.fillRect(px + gap, py + gap, tw - gap * 2, th - gap * 2)
      const r = 205 + rand() * 25
      rc.fillStyle = `rgb(${r},${r},${r})`
      rc.fillRect(px + gap, py + gap, tw - gap * 2, th - gap * 2)
      const grad = bc.createLinearGradient(px, py, px + tw, py + th)
      grad.addColorStop(0, '#acacac')
      grad.addColorStop(1, '#a2a2a2')
      bc.fillStyle = grad
      bc.fillRect(px + gap, py + gap, tw - gap * 2, th - gap * 2)
    }
  }
  // 오래된 도막 얼룩과 결
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const r = 2 + rand() * 18
    const a = rand() * 0.05
    cc.fillStyle = rand() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(120,130,140,${a * 0.7})`
    cc.beginPath()
    cc.ellipse(x, y, r * 2.4, r, 0, 0, Math.PI * 2)
    cc.fill()
  }
  const make = (c, srgb) => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  return { map: make(color, true), roughnessMap: make(rough, false), bumpMap: make(bump, false) }
}

/** 위가 밝고 아래가 어두운 부드러운 원형 점(부유물·기포). */
export function softDot(size = 64) {
  const c = canvas(size)
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(c)
}

/** 바닥 격자(도크 검토 모드). */
export function gridTexture(size = 1024) {
  const c = canvas(size)
  const g = c.getContext('2d')
  g.fillStyle = '#d9dee3'
  g.fillRect(0, 0, size, size)
  g.strokeStyle = 'rgba(60,80,100,0.16)'
  g.lineWidth = 1
  const step = size / 20
  for (let i = 0; i <= 20; i += 1) {
    g.beginPath()
    g.moveTo(i * step, 0)
    g.lineTo(i * step, size)
    g.moveTo(0, i * step)
    g.lineTo(size, i * step)
    g.stroke()
  }
  g.strokeStyle = 'rgba(60,80,100,0.3)'
  g.lineWidth = 2
  g.strokeRect(1, 1, size - 2, size - 2)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
