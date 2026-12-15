// 해저지형 그리기(2D 캔버스): 수심 색 + 음영 기복 + 등심선. 지도 페이지와 각 게임의 작전 카드가 함께 쓴다.
import { elevationAt, regionAt } from './korea-seas.js'

// 수심 색(m) — 얕을수록 밝은 청록, 깊을수록 남색.
const SEA_STOPS = [
  [0, [168, 226, 232]], [20, [140, 212, 226]], [40, [108, 194, 220]], [100, [74, 166, 206]], [200, [46, 128, 186]],
  [1000, [30, 92, 160]], [2000, [22, 68, 136]], [4000, [14, 44, 104]], [6000, [9, 28, 76]], [9500, [4, 12, 40]],
]
const LAND_STOPS = [[0, [122, 160, 104]], [200, [148, 170, 110]], [600, [178, 168, 120]], [1200, [160, 134, 104]], [2500, [214, 206, 196]]]

function ramp(stops, v) {
  if (v <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i += 1) {
    const [b, cb] = stops[i]
    if (v <= b) {
      const [a, ca] = stops[i - 1]
      const t = (v - a) / (b - a)
      return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]
    }
  }
  return stops[stops.length - 1][1]
}

export const depthColor = (depth) => ramp(SEA_STOPS, depth)
export const landColor = (height) => ramp(LAND_STOPS, height)
export const ISOBATHS = [40, 200, 1000, 2000, 4000, 6000]

/**
 * 경위도 창을 캔버스에 그린다.
 * opts: { west, east, north, south, isobaths=true, shade=true, regions=false, landTint }
 */
export function paintRelief(canvas, { west, east, north, south, isobaths = true, shade = true, regions = false, exaggerate = 1 }) {
  const w = canvas.width
  const h = canvas.height
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const elev = new Float32Array(w * h)
  // 위도는 메르카토르 비례에 가깝게(작은 창에서는 차이가 작다)
  const yToLat = (y) => north - ((north - south) * (y + 0.5)) / h
  const xToLon = (x) => west + ((east - west) * (x + 0.5)) / w
  for (let y = 0; y < h; y += 1) {
    const lat = yToLat(y)
    for (let x = 0; x < w; x += 1) elev[y * w + x] = elevationAt(xToLon(x), lat)
  }
  const kmPerPx = ((east - west) * 111 * Math.cos((((north + south) / 2) * Math.PI) / 180)) / w
  const levelOf = (d) => { let k = 0; while (k < ISOBATHS.length && d >= ISOBATHS[k]) k += 1; return k }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x
      const e = elev[i]
      let col = e < 0 ? depthColor(-e) : landColor(e)
      if (shade) {
        const ex = elev[y * w + Math.min(w - 1, x + 1)] - elev[y * w + Math.max(0, x - 1)]
        const ey = elev[Math.min(h - 1, y + 1) * w + x] - elev[Math.max(0, y - 1) * w + x]
        const scale = (e < 0 ? 0.0011 : 0.0045) * exaggerate / Math.max(0.2, kmPerPx)
        // 여러 방향 빛(북서 주광 + 서·북 보조광)을 섞어 해구·해저산이 또렷하게
        const nw = (-ex - ey) * 0.7071
        const s = Math.max(-0.5, Math.min(0.5, (nw * 0.6 - ex * 0.2 - ey * 0.2) * scale))
        col = col.map((v) => v * (1 + s))
      }
      if (isobaths && e < 0 && x > 0 && y > 0) {
        const k = levelOf(-e)
        if (k !== levelOf(-Math.min(0, elev[i - 1])) || k !== levelOf(-Math.min(0, elev[i - w]))) col = col.map((v) => v * 0.7 + 255 * 0.3 * (k <= 1 ? 0.6 : 1))
      }
      if (e >= 0 && x > 0 && y > 0 && (elev[i - 1] < 0 || elev[i - w] < 0)) col = [40, 60, 50]
      if (regions && e < 0) {
        const r = regionAt(xToLon(x), yToLat(y))
        const rl = x > 0 ? regionAt(xToLon(x - 1), yToLat(y)) : r
        const ru = y > 0 ? regionAt(xToLon(x), yToLat(y - 1)) : r
        if ((rl && rl !== r) || (ru && ru !== r)) col = [255, 236, 170]
      }
      img.data[i * 4] = col[0]
      img.data[i * 4 + 1] = col[1]
      img.data[i * 4 + 2] = col[2]
      img.data[i * 4 + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return { lonToX: (lon) => ((lon - west) / (east - west)) * w, latToY: (lat) => ((north - lat) / (north - south)) * h }
}

