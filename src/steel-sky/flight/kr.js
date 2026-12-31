// 태극기와 대한민국 군용기 표식. 비행 쪽에서 태극을 그리는 곳은 모두 이 파일을 거친다.
//  방향 기준: 태극기 규격(대한민국국기법 시행령, commons Flag_of_South_Korea.svg). 빨강이 위, 파랑이 아래이고
//  왼쪽에서 빨강 머리가 내려오고 오른쪽에서 파랑 머리가 올라가며 화면 기준 시계 방향으로 atan(2/3) 기운다.
//  기체 좌우 어느 면에서도 거울처럼 뒤집거나 돌리지 않는다.
import { taeguk } from '../insignia.js'

const A = Math.atan(2 / 3)
/** 태극기. h: 세로 길이(가로는 1.5배). 규격 그림의 144×96 칸에 그대로 그린다 */
export function flagKr(g, x, y, h) {
  g.save(); g.translate(x, y); g.scale(h / 96, h / 96)
  g.fillStyle = '#fff'; g.fillRect(-72, -48, 144, 96)
  g.fillStyle = '#111'
  // [기울기, 왼쪽 세 줄, 오른쪽 세 줄] 1은 이어진 줄, 0은 끊어진 줄: 건·곤, 리·감
  for (const [a, l, r] of [[A, [1, 1, 1], [0, 0, 0]], [-A, [1, 0, 1], [0, 1, 0]]]) {
    g.save(); g.rotate(a)
    ;[...l, ...r].forEach((on, i) => { const bx = [-52, -46, -40, 36, 42, 48][i]; if (on) g.fillRect(bx, -12, 4, 24); else { g.fillRect(bx, -12, 4, 11); g.fillRect(bx, 1, 4, 11) } })
    g.restore()
  }
  taeguk(g, 0, 0, 24); g.restore()
}
/** 저시인성 표식: 태극 원판과 양옆 세 줄 막대(수리온·F-15K 실기 영상). dark 위쪽과 테두리, light 아래쪽 */
export function markKr(g, x, y, r, dark, light) {
  g.fillStyle = dark; g.beginPath(); g.arc(x, y, r * 1.07, 0, 7); g.fill()
  taeguk(g, x, y, r, A, dark, light)
  g.fillStyle = dark
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) g.fillRect(s > 0 ? x + r * 1.18 : x - r * 2.13, y + r * (k * 0.31 - 0.095), r * 0.95, r * 0.19)
}
