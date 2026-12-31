// 태극기와 대한민국 군용기 표식. 비행 쪽에서 태극을 그리는 곳은 모두 이 파일을 거친다.
//  방향 기준: 태극기 규격(대한민국국기법 시행령, commons Flag_of_South_Korea.svg). 빨강이 위, 파랑이 아래이고
//  왼쪽에서 빨강 머리가 내려오고 오른쪽에서 파랑 머리가 올라가며 화면 기준 시계 방향으로 atan(2/3) 기운다.
//  기체 좌우 어느 면에서도 거울처럼 뒤집거나 돌리지 않는다.
import { taeguk, taegukgi } from '../insignia.js'

const A = Math.atan(2 / 3)
/** 태극기. (x, y)가 가운데, h는 세로 길이 */
export function flagKr(g, x, y, h) { g.save(); g.translate(x - h * 0.75, y - h / 2); taegukgi(g, h * 1.5, h); g.restore() }
/** 저시인성 표식: 태극 원판과 양옆 세 줄 막대(수리온·F-15K 실기 영상). dark 위쪽과 테두리, light 아래쪽 */
export function markKr(g, x, y, r, dark, light) {
  g.fillStyle = dark; g.beginPath(); g.arc(x, y, r * 1.07, 0, 7); g.fill()
  taeguk(g, x, y, r, A, dark, light)
  g.fillStyle = dark
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) g.fillRect(s > 0 ? x + r * 1.18 : x - r * 2.13, y + r * (k * 0.31 - 0.095), r * 0.95, r * 0.19)
}
/** 색을 살린 표식: 빨강 위, 파랑 아래, 검은 막대(해군 P-8A 실기 사진) */
export function markKrColor(g, x, y, r) {
  taeguk(g, x, y, r, A, '#c0303a', '#1d3f78'); g.fillStyle = '#20262b'
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) g.fillRect(s > 0 ? x + r * 1.25 : x - r * 2.05, y + r * (k * 0.31 - 0.085), r * 0.8, r * 0.17)
}
