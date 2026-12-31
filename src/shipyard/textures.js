// 조선소 장면용 절차적 텍스처. 외부 이미지·사진을 쓰지 않고 캔버스로 그린다.
import * as THREE from 'three'

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const cache = new Map()

/** 같은 이름의 텍스처는 한 번만 그린다. */
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

export function canvasTexture(w, h, draw, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  draw(g, w, h)
  const tex = new THREE.CanvasTexture(c)
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = aniso
  return tex
}

function speckle(g, w, h, rand, count, colors, size = [0.5, 2.5], alpha = [0.03, 0.12]) {
  for (let i = 0; i < count; i += 1) {
    g.globalAlpha = alpha[0] + rand() * (alpha[1] - alpha[0])
    g.fillStyle = colors[Math.floor(rand() * colors.length)]
    const r = size[0] + rand() * (size[1] - size[0])
    g.beginPath()
    g.arc(rand() * w, rand() * h, r, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

/** 도크·안벽 콘크리트: 타설 이음(4m 간격 가정), 물때 얼룩, 잔골재. */
export function concreteTexture(tint = '#a9aaa6') {
  return cached('concrete' + tint, () =>
    canvasTexture(1024, 1024, (g, w, h) => {
      const rand = rng(1214)
      g.fillStyle = tint
      g.fillRect(0, 0, w, h)
      speckle(g, w, h, rand, 9000, ['#7d7e7a', '#c9c9c4', '#8f8c84'], [0.4, 1.6], [0.05, 0.2])
      for (let i = 0; i < 60; i += 1) {
        const x = rand() * w
        const y = rand() * h
        const r = 30 + rand() * 140
        const grad = g.createRadialGradient(x, y, 0, x, y, r)
        grad.addColorStop(0, rand() > 0.5 ? 'rgba(70,72,68,0.10)' : 'rgba(230,228,220,0.08)')
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = grad
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
      g.strokeStyle = 'rgba(60,60,58,0.55)'
      g.lineWidth = 2
      for (let i = 0; i <= 4; i += 1) {
        g.beginPath()
        g.moveTo((i * w) / 4, 0)
        g.lineTo((i * w) / 4, h)
        g.moveTo(0, (i * h) / 4)
        g.lineTo(w, (i * h) / 4)
        g.stroke()
      }
    }),
  )
}

/** 야드 바닥(아스팔트+콘크리트 포장)과 노란 작업 구획선. */
export function yardTexture() {
  return cached('yard', () =>
    canvasTexture(1024, 1024, (g, w, h) => {
      const rand = rng(77)
      g.fillStyle = '#7b7d7b'
      g.fillRect(0, 0, w, h)
      speckle(g, w, h, rand, 16000, ['#5e605f', '#9a9b97', '#6c6a64'], [0.4, 1.4], [0.08, 0.25])
      for (let i = 0; i < 90; i += 1) {
        const x = rand() * w
        const y = rand() * h
        const r = 20 + rand() * 120
        const grad = g.createRadialGradient(x, y, 0, x, y, r)
        grad.addColorStop(0, rand() > 0.6 ? 'rgba(40,36,30,0.16)' : 'rgba(160,150,135,0.10)')
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = grad
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
      // 판 이음
      g.strokeStyle = 'rgba(45,45,45,0.45)'
      g.lineWidth = 1.5
      for (let i = 0; i <= 8; i += 1) {
        g.beginPath()
        g.moveTo((i * w) / 8, 0)
        g.lineTo((i * w) / 8, h)
        g.stroke()
      }
    }),
  )
}

/**
 * 블록 강판: 숍 프라이머 위에 용접 이음선(판 이음 가로·세로), 마킹 분필선, 얼룩.
 * tint로 하부(적갈색 방청)·상부(회색) 블록을 구분한다.
 */
export function steelTexture(tint = '#8a5a46', seed = 3) {
  return cached('steel' + tint + seed, () =>
    canvasTexture(1024, 1024, (g, w, h) => {
      const rand = rng(seed * 991)
      g.fillStyle = tint
      g.fillRect(0, 0, w, h)
      speckle(g, w, h, rand, 5000, ['#000000', '#ffffff'], [0.4, 1.8], [0.02, 0.07])
      // 강판 한 장 단위의 미세한 색 차이(판 1장 = 텍스처 1/4)
      for (let i = 0; i < 4; i += 1) {
        for (let j = 0; j < 4; j += 1) {
          g.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${0.015 + rand() * 0.04})`
          g.fillRect((i * w) / 4, (j * h) / 4, w / 4, h / 4)
        }
      }
      // 용접 비드: 밝은 테두리 + 어두운 열 변색
      const bead = (x1, y1, x2, y2) => {
        g.strokeStyle = 'rgba(30,22,18,0.35)'
        g.lineWidth = 9
        g.beginPath()
        g.moveTo(x1, y1)
        g.lineTo(x2, y2)
        g.stroke()
        g.strokeStyle = 'rgba(205,195,180,0.45)'
        g.lineWidth = 2.5
        g.stroke()
      }
      for (let i = 0; i <= 4; i += 1) bead(0, (i * h) / 4, w, (i * h) / 4)
      for (let i = 0; i <= 4; i += 1) bead((i * w) / 4 + (i % 2) * 40, 0, (i * w) / 4 + (i % 2) * 40, h)
      // 분필 마킹
      g.strokeStyle = 'rgba(255,255,240,0.35)'
      g.lineWidth = 2
      for (let i = 0; i < 10; i += 1) {
        const x = rand() * w
        const y = rand() * h
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + 30 + rand() * 60, y + (rand() - 0.5) * 6)
        g.stroke()
      }
      // 빗물 자국
      for (let i = 0; i < 70; i += 1) {
        const x = rand() * w
        const y = rand() * h
        const len = 40 + rand() * 180
        const grad = g.createLinearGradient(x, y, x, y + len)
        grad.addColorStop(0, 'rgba(40,25,18,0.16)')
        grad.addColorStop(1, 'rgba(40,25,18,0)')
        g.fillStyle = grad
        g.fillRect(x, y, 2 + rand() * 5, len)
      }
    }),
  )
}

/** 도장 완료 선체: 회색 도막의 미세 얼룩(무늬 거의 없음). */
export function paintTexture(tint) {
  return cached('paint' + tint, () =>
    canvasTexture(512, 512, (g, w, h) => {
      const rand = rng(5)
      g.fillStyle = tint
      g.fillRect(0, 0, w, h)
      speckle(g, w, h, rand, 1500, ['#000000', '#ffffff'], [0.5, 2], [0.01, 0.035])
      g.strokeStyle = 'rgba(0,0,0,0.07)'
      g.lineWidth = 1.5
      for (let i = 0; i <= 4; i += 1) {
        g.beginPath()
        g.moveTo(0, (i * h) / 4)
        g.lineTo(w, (i * h) / 4)
        g.stroke()
      }
    }),
  )
}

/** 공장 외벽 골강판. */
export function corrugatedTexture(tint = '#c8ced3') {
  return cached('corr' + tint, () =>
    canvasTexture(512, 512, (g, w, h) => {
      const rand = rng(41)
      g.fillStyle = tint
      g.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 8) {
        const grad = g.createLinearGradient(x, 0, x + 8, 0)
        grad.addColorStop(0, 'rgba(0,0,0,0.13)')
        grad.addColorStop(0.5, 'rgba(255,255,255,0.10)')
        grad.addColorStop(1, 'rgba(0,0,0,0.13)')
        g.fillStyle = grad
        g.fillRect(x, 0, 8, h)
      }
      for (let i = 0; i < 40; i += 1) {
        const x = rand() * w
        const len = 60 + rand() * 260
        const grad = g.createLinearGradient(0, 0, 0, len)
        grad.addColorStop(0, 'rgba(70,60,50,0.18)')
        grad.addColorStop(1, 'rgba(70,60,50,0)')
        g.fillStyle = grad
        g.fillRect(x, 0, 3 + rand() * 6, len)
      }
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(0, 0, w, 3)
    }),
  )
}

/** 공장 측벽 상단 채광창 띠. */
export function windowBandTexture() {
  return cached('winband', () =>
    canvasTexture(512, 64, (g, w, h) => {
      g.fillStyle = '#3b4650'
      g.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 32) {
        const grad = g.createLinearGradient(0, 0, 0, h)
        grad.addColorStop(0, '#a7c4d6')
        grad.addColorStop(1, '#4d6474')
        g.fillStyle = grad
        g.fillRect(x + 3, 6, 26, h - 12)
      }
    }),
  )
}

/** 사무동 창: 층마다 가로 띠 창. */
export function officeTexture() {
  return cached('office', () =>
    canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#d9dcdc'
      g.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 32) {
        const grad = g.createLinearGradient(0, y, 0, y + 18)
        grad.addColorStop(0, '#5f7d92')
        grad.addColorStop(1, '#2c3d4a')
        g.fillStyle = grad
        g.fillRect(0, y + 8, w, 16)
        g.fillStyle = 'rgba(255,255,255,0.4)'
        for (let x = 0; x < w; x += 32) g.fillRect(x, y + 8, 2, 16)
      }
    }),
  )
}

/** 갑판 미끄럼 방지 도장(진회색). */
export function deckTexture() {
  return cached('deck', () =>
    canvasTexture(512, 512, (g, w, h) => {
      const rand = rng(9)
      g.fillStyle = '#53595d'
      g.fillRect(0, 0, w, h)
      speckle(g, w, h, rand, 6000, ['#000000', '#ffffff'], [0.4, 1.2], [0.03, 0.08])
      g.strokeStyle = 'rgba(0,0,0,0.2)'
      for (let i = 0; i <= 8; i += 1) {
        g.beginPath()
        g.moveTo(0, (i * h) / 8)
        g.lineTo(w, (i * h) / 8)
        g.stroke()
      }
    }),
  )
}

/** 블록 번호 표기(분필·페인트 마킹). */
export function labelTexture(text, { fg = '#f5f1e6', bg = null, w = 256, h = 128, font = 'bold 76px system-ui, sans-serif' } = {}) {
  return cached('label' + text + fg + bg + w + h, () =>
    canvasTexture(
      w,
      h,
      (g) => {
        if (bg) {
          g.fillStyle = bg
          g.fillRect(0, 0, w, h)
        }
        g.font = font
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = fg
        g.globalAlpha = 0.9
        g.fillText(text, w / 2, h / 2 + 4)
      },
      { repeat: false },
    ),
  )
}

/** 경고 줄무늬(크레인 다리 밑동·트롤리 끝단). */
export function hazardTexture() {
  return cached('hazard', () =>
    canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#f2c11a'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#1d1d1d'
      for (let i = -2; i < 4; i += 1) {
        g.beginPath()
        g.moveTo(i * 64, 0)
        g.lineTo(i * 64 + 32, 0)
        g.lineTo(i * 64 + 32 + h, h)
        g.lineTo(i * 64 + h, h)
        g.closePath()
        g.fill()
      }
    }),
  )
}

/**
 * 바다 물결 노멀맵(이음 없는 타일). 여러 방향의 사인파 합을 높이로 보고 기울기로 노멀을 만든다.
 */
export function waterNormals(size = 256) {
  return cached('waternormal', () => {
    const data = new Uint8Array(size * size * 4)
    const rand = rng(31)
    const waves = []
    for (let i = 0; i < 18; i += 1) {
      const kx = Math.round((rand() - 0.5) * 16)
      const ky = Math.round((rand() - 0.5) * 16)
      if (!kx && !ky) continue
      waves.push([kx, ky, 1 / Math.hypot(kx, ky) ** 1.1, rand() * Math.PI * 2])
    }
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let dx = 0
        let dy = 0
        for (const [kx, ky, a, p] of waves) {
          const ph = ((kx * x + ky * y) / size) * Math.PI * 2 + p
          const c = Math.cos(ph) * a
          dx += c * kx
          dy += c * ky
        }
        const n = new THREE.Vector3(-dx * 0.06, -dy * 0.06, 1).normalize()
        const i = (y * size + x) * 4
        data[i] = (n.x * 0.5 + 0.5) * 255
        data[i + 1] = (n.y * 0.5 + 0.5) * 255
        data[i + 2] = (n.z * 0.5 + 0.5) * 255
        data[i + 3] = 255
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.magFilter = THREE.LinearFilter
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.needsUpdate = true
    return tex
  })
}

/** 용접 불꽃·작업등용 부드러운 점. */
export function glowDot() {
  return cached('glow', () =>
    canvasTexture(
      64,
      64,
      (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
        grad.addColorStop(0, 'rgba(255,255,255,1)')
        grad.addColorStop(0.25, 'rgba(255,230,170,0.85)')
        grad.addColorStop(1, 'rgba(255,160,60,0)')
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
      },
      { repeat: false },
    ),
  )
}

/** 먼 산 능선 색(대기 원근). */
export function hillTexture() {
  return cached('hill', () =>
    canvasTexture(512, 512, (g, w, h) => {
      const rand = rng(12)
      g.fillStyle = '#4c6146'
      g.fillRect(0, 0, w, h)
      speckle(g, w, h, rand, 9000, ['#3b4d37', '#61775a', '#56684c', '#2e3b2b'], [1, 4], [0.2, 0.5])
    }),
  )
}
