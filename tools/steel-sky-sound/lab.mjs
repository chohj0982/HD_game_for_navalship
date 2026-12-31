import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
import { writeFileSync } from 'node:fs'
const phone = process.argv[2] === 'phone', b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const c = await b.newContext(phone ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' } : {}), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('con', m.text()))
await p.goto('http://localhost:5199/tools/steel-sky-sound/lab.html'); await p.waitForFunction(() => window.ready, null, { timeout: 30000 })
for (const s of process.argv.slice(3)) { const r = await p.evaluate((s) => window.run(s), s); writeFileSync(`${process.env.OUT ?? '/tmp/snd'}/lab_${phone ? 'ph_' : ''}${s}.f32`, Buffer.from(r.data, 'base64')); console.log(s, JSON.stringify(r.info)) }
await b.close()
