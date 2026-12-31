import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { LINE } from './owner.js'
import { withNotice } from './embed.js'

const R = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
test('저작권 표시 이름은 화면과 LICENSE.txt가 같다', () => assert.ok(R('LICENSE.txt').startsWith(`${LINE}.`)))
test('고지문에 MIT와 OFL 전문, 지도와 소리 출처가 있다', () => {
  const n = R('NOTICE.txt')
  for (const s of ['three.js authors', 'The above copyright notice and this permission notice', 'SIL OPEN FONT LICENSE', 'OpenStreetMap contributors', 'ESA WorldCover']) assert.ok(n.includes(s), s)
  for (const [u] of R('../assets/snd/SOURCES.md').matchAll(/https:\/\/freesound\.org\/people\S+/g)) assert.ok(n.includes(u), u)
})
test('빌드한 HTML 안에 고지문이 들어간다', () => assert.ok(withNotice('<body><main></main></body>').includes('three.js authors')))
