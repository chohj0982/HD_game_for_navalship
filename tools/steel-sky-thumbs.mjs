// 무기 카드 사진을 미리 찍어 assets/thumbs.json에 넣는다. 모델을 고친 뒤 다시 돌린다.
// 쓰는 법: 개발 서버(--config vite.steel-sky.config.js)를 켜고 node tools/steel-sky-thumbs.mjs http://localhost:5199
import { createRequire } from 'module'
import { writeFileSync } from 'fs'
const { chromium } = createRequire('/usr/')('playwright')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } })
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto(`${process.argv[2]}/steel-sky.html?bake`, { waitUntil: 'domcontentloaded' })
let n = 0
for (;;) { await p.waitForTimeout(3000); const k = await p.evaluate(() => window.steelSky?.thumbs.size ?? 0); console.log(k); if (k && k === n && k >= 196) break; n = k }
const o = await p.evaluate(() => Object.fromEntries([...window.steelSky.thumbs].map(([k, v]) => [k, v.split(',')[1]])))
writeFileSync(new URL('../src/steel-sky/assets/thumbs.json', import.meta.url), JSON.stringify(o)); await b.close()
