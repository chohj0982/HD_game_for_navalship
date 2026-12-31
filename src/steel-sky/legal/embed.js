// NOTICE.txt를 HTML 안에 넣는다. 파일 하나만 내려받아도 이용 조건이 함께 따라간다(MIT, OFL의 요구 사항).
import { readFileSync } from 'node:fs'

const notice = () => readFileSync(new URL('./NOTICE.txt', import.meta.url), 'utf8')
export const withNotice = (html) => html.replace('</body>', () => `<script type="text/plain" id="notices">\n${notice()}</script></body>`)
export const noticePlugin = () => ({ name: 'notice', transformIndexHtml: { order: 'post', handler: withNotice } })
