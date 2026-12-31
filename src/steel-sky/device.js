// 어떤 기기에서 열렸는지 보고 알맞은 화질 단계와 메모리 한도를 정한다
const mm = (q) => globalThis.matchMedia?.(q).matches ?? false
const nav = globalThis.navigator ?? {}, ua = nav.userAgent ?? ''
const coarse = mm('(pointer:coarse)') && !mm('(any-pointer:fine)')
const side = Math.min(globalThis.screen?.width ?? 1e4, globalThis.screen?.height ?? 1e4)
export const KIND = /iPhone|Android.+Mobile/.test(ua) || (coarse && side < 560) ? 'phone' : coarse || /iPad|Android/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) ? 'tablet' : 'pc'
export const LEAN = KIND !== 'pc'

/** 그래픽카드 이름으로 단계를 고른다. 0 가볍게, 1 보통, 2 높음, 3 최고 */
export function levelFor(kind, gpu = '') {
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 0
  if (kind === 'phone') return 0 // 가볍게 시작하고, 잘 돌아가면 app.js가 한 단계 올린다
  if (kind === 'tablet') return 1
  if (/nvidia|geforce|quadro|\b[rg]tx\b|radeon (rx|pro)|\barc\b.*\b[ab]\d{3}|apple (m\d|gpu)/i.test(gpu)) return /\b(mx\d{3}|gtx? ?[4-9]\d\d\b|gt ?\d{3,4})/i.test(gpu) ? 2 : 3
  if (/intel/i.test(gpu) && !/iris|arc/i.test(gpu)) return 1
  return 2
}
/** 지난번에 화면을 띄우다 꺼졌거나 3D를 잃었으면 더 가볍게 연다. 0이면 평소대로 */
const FAIL = 'steel-sky-fail'
const read = () => { try { return Number(localStorage.getItem(FAIL)) || 0 } catch { return 0 } }
export const setFail = (n) => { try { if (n) localStorage.setItem(FAIL, String(n)); else localStorage.removeItem(FAIL) } catch { /* 저장소 없음 */ } }
export const fails = read()
export const gpu = { name: '', auto: levelFor(KIND) }
export function readGpu(gl) {
  try { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu.name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '') } catch { /* 이름을 숨기는 브라우저 */ }
  gpu.auto = fails ? 0 : levelFor(KIND, gpu.name)
}

/** 화면 배율. 기기 화소 밀도와 단계별 상한, 전체 화소 수 한도 안에서 고른다. 최고 단계의 컴퓨터는 일반 모니터에서도 1.5배로 그려 줄인다 */
export function pixelRatio(q, w, h, dpr = 1, kind = KIND) {
  const pc = kind === 'pc', want = pc ? [Math.min(dpr, 1), Math.min(dpr, 1.5), Math.min(dpr, 2), Math.min(Math.max(dpr, 1.5), 3)][q] : Math.min(dpr, [1.25, 1.6, 2, 2.5][q])
  return Math.min(want, Math.sqrt((pc ? [2.1e6, 3.7e6, 8.3e6, 14.8e6] : [fails ? 0.35e6 : 0.7e6, 1.3e6, 2.2e6, 3.4e6])[q] / Math.max(1, w * h)))
}
/** 큰 그림은 휴대폰과 태블릿에서 반으로 줄여 올린다 */
export const texSize = (n) => (LEAN && n >= 2048 ? n / (fails ? 4 : 2) : n)

/** 오래 안 본 모델을 내려놓는 보관함. 아직 화면에 있는 모델을 내려놓아도 다음에 그릴 때 그래픽 메모리에 다시 올라간다 */
export function keepFew(max, drop) {
  const m = new Map()
  return {
    has: (k) => m.has(k),
    get(k) { const v = m.get(k); if (v !== undefined) { m.delete(k); m.set(k, v) } return v },
    set(k, v) { m.delete(k); m.set(k, v); while (m.size > max) { const [k0, v0] = m.entries().next().value; m.delete(k0); drop(v0, k0) } },
    get size() { return m.size },
  }
}
