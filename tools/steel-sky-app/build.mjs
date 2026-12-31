// dist/steel-sky.html로 휴대폰용 두 가지를 만든다.
//   docs/warzenith/      홈 화면에 설치하는 웹앱(아이폰·안드로이드). 주소에 올려야 쓸 수 있고, 한 번 열면 인터넷 없이 켜진다
//   dist/warzenith.apk   안드로이드 설치 파일. 준비물: apt install aapt apksigner zipalign dalvik-exchange, ANDROID_JAR=(android-all 14 jar), KEY=(서명 열쇠 파일), KEYPASS=(열쇠 비밀번호)
// 글꼴은 Black Han Sans와 IBM Plex Sans KR(SIL Open Font License 1.1)을 fonts/에 줄여 담았다.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const here = import.meta.dirname, root = join(here, '../..'), out = join(root, 'docs/warzenith'), R = (f) => readFileSync(join(here, f), 'utf8')
const face = (n, w, f) => `@font-face{font-family:"${n}";font-weight:${w};font-display:swap;src:url(fonts/${f}.woff2) format("woff2")}`
const css = face('Black Han Sans', 400, 'black') + [400, 500, 700].map((w) => face('IBM Plex Sans KR', w, `plex-${w}`)).join('')
let html = readFileSync(join(root, 'dist/steel-sky.html'), 'utf8')
const cut = (re) => { if (!re.test(html)) throw new Error(`찾지 못함: ${re}`); html = html.replace(re, '') }
cut(/<link rel="preconnect"[^>]*>/); cut(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/)
cut(/<link rel="icon" href="data:,">/)
const page = (extra) => html.replace('</title>', () => `</title><link rel="stylesheet" href="fonts.css">${extra}`)
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
cpSync(join(here, 'fonts'), join(out, 'fonts'), { recursive: true }); for (const s of [180, 192, 512]) cpSync(join(here, `icon-${s}.png`), join(out, `icon-${s}.png`))
writeFileSync(join(out, 'fonts.css'), css)
// 공개용에서는 항공사 도장을 가상 도장으로 시작한다
const pub = '<script>window.OPEN_EDITION=true</script>'
writeFileSync(join(out, 'index.html'), page(`${pub}<meta name="robots" content="noindex"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">`).replace('</body>', () => `<script>${R('install.js')}</script></body>`))
writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify({ id: './', name: '워제니스 WARZENITH', short_name: '워제니스', description: '육해공 총력전 전략 시뮬레이션', lang: 'ko', start_url: './', scope: './', display: 'fullscreen', orientation: 'any', background_color: '#11140e', theme_color: '#11140e', icons: [192, 512].map((s) => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any maskable' })) }))
writeFileSync(join(out, 'sw.js'), R('sw.js').replace('VERSION', createHash('sha256').update(readFileSync(join(out, 'index.html'))).digest('hex').slice(0, 12)))

const { ANDROID_JAR, KEY, KEYPASS } = process.env
if (ANDROID_JAR && KEY && KEYPASS) {
  const w = '/tmp/warzenith-apk', run = (c, ...a) => execFileSync(c, a, { stdio: 'inherit', cwd: w })
  rmSync(w, { recursive: true, force: true }); mkdirSync(join(w, 'res/drawable-nodpi'), { recursive: true }); mkdirSync(join(w, 'assets')); mkdirSync(join(w, 'cls'))
  cpSync(join(here, 'icon-512.png'), join(w, 'res/drawable-nodpi/icon.png')); cpSync(join(here, 'fonts'), join(w, 'assets/fonts'), { recursive: true }); writeFileSync(join(w, 'assets/fonts.css'), css); writeFileSync(join(w, 'assets/index.html'), page(''))
  run('javac', '--release', '8', '-nowarn', '-cp', ANDROID_JAR, '-d', 'cls', join(here, 'android/kr/warzenith/game/Main.java'))
  run('dalvik-exchange', '--dex', '--min-sdk-version=26', '--output=classes.dex', 'cls')
  run('aapt', 'package', '-f', '-M', join(here, 'AndroidManifest.xml'), '-S', 'res', '-A', 'assets', '-I', ANDROID_JAR, '-F', 'raw.apk'); run('aapt', 'add', 'raw.apk', 'classes.dex')
  run('zipalign', '-f', '-p', '4', 'raw.apk', 'aligned.apk')
  if (!existsSync(KEY)) run('keytool', '-genkeypair', '-keystore', KEY, '-storepass', KEYPASS, '-keypass', KEYPASS, '-alias', 'game', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Warzenith')
  run('apksigner', 'sign', '--ks', KEY, '--ks-pass', `pass:${KEYPASS}`, '--out', join(root, 'dist/warzenith.apk'), 'aligned.apk'); run('apksigner', 'verify', '--print-certs', join(root, 'dist/warzenith.apk'))
}
console.log(readdirSync(out).join(' '))
