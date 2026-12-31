// 첫 화면의 '저작권과 출처' 창. 고지문은 빌드할 때 HTML 안에 들어간 NOTICE.txt를 그대로 보여 준다(vite.steel-sky.config.js).
import './legal.css'
import { LINE } from './owner.js'

export { LINE }
export function openLegal() {
  const box = document.createElement('dialog')
  box.className = 'legal'
  box.innerHTML = '<h2>저작권과 출처</h2><p></p><pre tabindex="0"></pre><form method="dialog"><button class="main" autofocus>닫기</button></form>'
  box.querySelector('p').textContent = `${LINE}. All rights reserved.`
  box.querySelector('pre').textContent = document.getElementById('notices')?.textContent.trim() ?? ''
  box.onclose = () => box.remove()
  document.body.append(box)
  box.showModal()
}
