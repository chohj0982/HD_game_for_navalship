// 전투기·전자전기·폭격기·공중급유기·수송기 자료. spec은 공개 제원(위키백과 영문판, 2026-12-31 확인), 무기 사거리·명중률·내구도는 게임용으로 줄인 값(est).
// 게임용 능력: jam 이 거리 안 아군 항공기를 노리는 방공의 명중률을 낮춤, tanker 이 거리 안 아군 항공기에 급유, supply 이 거리 안 아군 지상 부대에 탄약 투하.
import { MORE_DIMS } from './more-dims.js'

const W = 'https://en.wikipedia.org/wiki/'
const w = (name, kind, t, range, dmg, ap, reload, o = {}) => ({ name, kind, t, range, dmg, ap, reload, acc: 0.8, salvo: 1, gap: 0.2, splash: 0, ammo: 40, speed: 420, min: 0, est: true, ...o })
const far = (name, n = 4, range = 820) => w(name, 'aam', 'A', range, 108, 50, 6, { acc: 0.6, ammo: n, speed: 410 })
const near = (name, n = 2) => w(name, 'aam', 'A', 420, 95, 50, 4, { acc: 0.66, ammo: n, speed: 380 })
const bomb = (name, n = 4, o = {}) => w(name, 'bomb', 'G', 270, 155, 95, 3, { acc: 0.85, ammo: n, splash: 28, ...o })
const agm = (name, n = 2, o = {}) => w(name, 'agm', 'G', 620, 145, 105, 6, { acc: 0.86, ammo: n, speed: 260, splash: 9, ...o })
const ship = (name, n = 2, o = {}) => w(name, 'asm', 'S', 1100, 220, 100, 12, { acc: 0.78, ammo: n, speed: 150, splash: 8, mount: 'side', ...o })
const cruise = (name, n = 6, o = {}) => w(name, 'agm', 'G', 1500, 230, 130, 3, { acc: 0.86, ammo: n, speed: 150, splash: 26, ...o })
const jet = (a, b, u) => ({ mode: 'twotone', c: [a, b, u], scale: 0.28, dust: 0, panel: 0.85 })
const plain = (c, panel = 0.4) => ({ mode: 'plain', c: [c], dust: 0, panel })
const F = { cls: 'fighter', view: 540, radar: 950, stealth: 1, turn: 0.55, hp: 105, speed: 126, alt: 230, cost: 14 }, A = { ...F, cls: 'strike', radar: 800, turn: 0.46, hp: 115 }
const B = { cls: 'strike', view: 480, radar: 500, stealth: 1.5, turn: 0.24, fuel: 170, hp: 220, speed: 92, alt: 340, cost: 26 }, T = { cls: 'support', view: 460, radar: 0, stealth: 1.4, turn: 0.26, fuel: 220, hp: 150, speed: 74, alt: 300, cost: 12, weapons: [] }
const u = (id, base, o) => {
  const [L, S, H] = MORE_DIMS[id], est = o.guess ?? [], v = (k, n) => `${n} m${est.includes(k) ? ' (추정)' : ''}`
  return { dom: 'air', ...base, ...o, src: W + o.wiki, spec: [['전장', v('L', L)], [o.swing ? '날개폭(폈을 때)' : '날개폭', v('S', S)], ['높이', v('H', H)], ...o.s], parts: o.p.map(([n, d, y, z], i) => [`p${i}`, n, [L / 2 - d, y, z]]) }
}
const def = {
  fa50: [F, { name: 'FA-50 파이팅 이글', nation: 'kr', camo: jet(0x79828a, 0x646d76, 0x959ca2), cost: 10, hp: 85, speed: 114, turn: 0.58, radar: 720, wiki: 'KAI_T-50_Golden_Eagle', s: [['최대이륙중량', '10.7 t (T-50)'], ['엔진', 'F404 터보팬 1기'], ['최고속도', '마하 1.5']],
    weapons: [near('AIM-9 공대공미사일'), agm('매버릭 공대지미사일'), bomb('유도폭탄', 2)], note: '초음속 훈련기 T-50에서 나온 우리 경공격기예요. 값이 싸서 여러 대를 빨리 띄울 수 있어요. 폴란드와 필리핀 등에도 수출했어요.', p: [['긴 2인승 조종석', 4.2, 3.0, 0], ['날개 뿌리 밑 흡입구', 4.9, 1.5, 1], ['날개끝 미사일', 8.9, 1.9, 4.6], ['F404 노즐', 12.9, 1.8, 0.4]] }],
  f4e: [A, { name: 'F-4E 팬텀 II (퇴역)', old: true, nation: 'kr', camo: { mode: 'blob', c: [0x5f6670, 0x4d555f, 0x7f878e], scale: 0.26, dust: 0, panel: 0.8 }, cost: 11, hp: 120, speed: 124, turn: 0.38, wiki: 'McDonnell_Douglas_F-4_Phantom_II', s: [['최대이륙중량', '28.0 t'], ['엔진', 'J79 터보제트 2기'], ['최고속도', '마하 2.23']],
    weapons: [cruise('팝아이 공대지미사일', 1, { range: 900 }), bomb('재래식 폭탄', 6, { acc: 0.6 }), near('AIM-9 공대공미사일')], note: '1969년부터 우리 하늘을 지키다 2024년에 모두 은퇴한 전투기. 끝이 꺾여 올라간 날개와 아래로 처진 꼬리날개로 알아볼 수 있어요.', p: [['꺾여 올라간 날개끝', 12.6, 1.9, 5.3], ['처진 꼬리날개', 17.6, 1.7, 1.9], ['기수 밑 기관포', 1.3, 1.1, 0.1], ['네모난 흡입구', 6, 2, 1.6]] }],
  f5e: [F, { name: 'F-5E 타이거 II', nation: 'kr', camo: jet(0x7b848b, 0x69727a, 0x98a0a6), cost: 7, hp: 75, speed: 114, turn: 0.55, radar: 520, stealth: 0.85, fuel: 90, wiki: 'Northrop_F-5', s: [['최대이륙중량', '11.2 t'], ['엔진', 'J85 터보제트 2기'], ['최고속도', '마하 1.63']],
    weapons: [near('AIM-9 공대공미사일'), bomb('재래식 폭탄', 2, { acc: 0.6 })], note: '작고 가벼운 전투기. 우리나라에서 면허 생산한 KF-5는 제공호라고 불렀어요.', p: [['바늘 같은 기수', 1, 1.4, 0.2], ['짧고 얇은 날개', 9.4, 1.3, 3], ['날개끝 미사일', 9.6, 1.3, 4.1], ['작은 엔진 두 개', 14.2, 1.5, 0.3]] }],
  fa18e: [F, { name: 'F/A-18F 슈퍼 호넷', nation: 'us', camo: jet(0x7d868d, 0x6d767e, 0x979fa5), cost: 15, hp: 118, wiki: 'Boeing_F/A-18E/F_Super_Hornet', s: [['최대이륙중량', '29.9 t'], ['엔진', 'F414 터보팬 2기'], ['전투행동반경', '약 1,030 km (대지 임무)']],
    weapons: [far('AIM-120 공대공미사일'), near('AIM-9X 공대공미사일'), bomb('JDAM 유도폭탄', 2), ship('하푼 대함미사일')], note: '미국 항공모함의 주력 전투기. 하늘 싸움과 지상 공격, 급유까지 두루 맡아요. 두 명이 타는 F형 모습이에요.', p: [['바깥으로 기운 꼬리', 14.6, 4, 1.8], ['네모난 흡입구', 7.2, 1.5, 1.2], ['넓은 앞전 연장부', 6.5, 2.3, 1.2], ['접히는 날개', 11.6, 2.2, 4.4]] }],
  ea18g: [A, { name: 'EA-18G 그라울러', nation: 'us', camo: jet(0x7d868d, 0x6d767e, 0x979fa5), cost: 17, hp: 112, speed: 120, jam: 620, sead: true, elint: 900, wiki: 'Boeing_EA-18G_Growler', s: [['최대이륙중량', '30.0 t'], ['엔진', 'F414 터보팬 2기'], ['최고속도', '마하 1.8']],
    weapons: [w('AGM-88 대레이더미사일', 'agm', 'G', 980, 140, 90, 8, { acc: 0.88, ammo: 2, speed: 380, radarOnly: true, splash: 12 }), far('AIM-120 공대공미사일', 2)], note: '전파방해 포드를 매단 전자전기. 곁에 있는 아군 비행기를 노리는 방공 미사일이 잘 빗나가요.', p: [['전파방해 포드', 10.6, 0.8, 0.2], ['날개끝 전파 수신기', 11.6, 2.2, 6.7], ['대레이더미사일', 11.4, 1.7, 5], ['바깥으로 기운 꼬리', 14.6, 4, 1.8]] }],
  j10c: [F, { name: 'J-10C', nation: 'cn', camo: jet(0x79848c, 0x67727a, 0x99a2a8), cost: 13, hp: 98, wiki: 'Chengdu_J-10', s: [['엔진', 'WS-10B 터보팬 1기'], ['최고속도', '마하 1.8'], ['전투행동반경', '1,240 km']],
    weapons: [far('PL-15 공대공미사일', 4, 900), near('PL-10 공대공미사일'), bomb('유도폭탄', 2)], note: '앞쪽 작은 날개와 삼각날개를 쓰는 중국의 단발 전투기예요.', p: [['카나드', 6.6, 2.4, 1.8], ['턱밑 흡입구', 5.2, 1, 0], ['삼각날개', 12.4, 1.8, 3.4], ['큰 수직꼬리', 14.6, 4.2, 0]] }],
  j15: [F, { name: 'J-15', nation: 'cn', camo: jet(0x7b858c, 0x6b757c, 0x9aa2a8), cost: 16, hp: 122, wiki: 'Shenyang_J-15', s: [['최대이륙중량', '33 t'], ['엔진', 'AL-31 또는 WS-10 터보팬 2기'], ['전투행동반경', '1,270 km']],
    weapons: [far('PL-12 공대공미사일'), near('PL-8 공대공미사일'), ship('YJ-83 대함미사일')], note: '중국 항공모함에서 뜨는 전투기. 카나드와 꼬리 갈고리가 있고 날개를 접을 수 있어요.', p: [['카나드', 8.2, 2.6, 2.4], ['꼬리 갈고리', 20.4, 1.9, 0], ['쌍수직꼬리', 16.8, 4.2, 2], ['접히는 날개', 14, 2.4, 5]] }],
  su34: [A, { name: 'Su-34', nation: 'ru', camo: jet(0x4f6478, 0x3f5163, 0x9db8c8), cost: 18, hp: 150, speed: 118, turn: 0.36, wiki: 'Sukhoi_Su-34', s: [['최대이륙중량', '45.1 t'], ['엔진', 'AL-31FM1 터보팬 2기'], ['전투행동반경', '1,100 km']],
    weapons: [bomb('유도폭탄', 6), agm('Kh-29 공대지미사일'), near('R-73 공대공미사일')], note: '납작한 코가 오리 부리를 닮은 전폭기. 두 조종사가 나란히 앉아요.', p: [['오리 부리 기수', 1.4, 2.2, 0.5], ['나란히 앉는 조종석', 5.1, 3.7, 0], ['카나드', 8.6, 2.6, 2.4], ['긴 꼬리 침', 22.4, 2.7, 0]] }],
  mig31: [F, { name: 'MiG-31', nation: 'ru', camo: jet(0x7e868b, 0x70787d, 0x949ca1), cost: 17, hp: 135, speed: 142, alt: 300, turn: 0.32, radar: 1350, stealth: 1.5, wiki: 'Mikoyan_MiG-31', s: [['최대이륙중량', '46.2 t'], ['엔진', 'D-30F6 터보팬 2기'], ['최고속도', '3,000 km/h']],
    weapons: [far('R-33 공대공미사일', 4, 1050), near('R-60 공대공미사일')], note: '세계에서 가장 빠른 축에 드는 요격기. 선회는 굼뜨지만 멀리서 먼저 쏴요.', p: [['큰 레이더 기수', 1.6, 2.2, 0.3], ['넓은 흡입구', 7.2, 2.4, 1.9], ['굵은 노즐', 21, 2.5, 0.8], ['배 밑 장거리 미사일', 10.4, 1.3, 0.5]] }],
  tornado: [A, { name: '토네이도 IDS', nation: 'eu', camo: { mode: 'blob', c: [0x596063, 0x474e4c, 0x7a8184], scale: 0.26, dust: 0, panel: 0.8 }, cost: 13, hp: 115, speed: 116, alt: 150, turn: 0.4, sead: true, swing: true, wiki: 'Panavia_Tornado', s: [['날개폭(접었을 때)', '8.6 m'], ['최대이륙중량', '27.2 t'], ['엔진', 'RB199 터보팬 2기'], ['최고속도', '2,400 km/h']],
    weapons: [cruise('타우러스 순항미사일', 2), w('AGM-88 대레이더미사일', 'agm', 'G', 980, 140, 90, 8, { acc: 0.86, ammo: 2, speed: 380, radarOnly: true, splash: 12 })], note: '날개를 폈다 접는 가변익 전폭기. 영국, 독일, 이탈리아가 함께 만들었어요.', p: [['움직이는 날개', 10, 2.7, 4], ['아주 큰 수직꼬리', 14.2, 4.6, 0], ['네모난 흡입구', 6, 2, 1.2], ['2인승 조종석', 4.6, 3.1, 0]] }],
  f2: [A, { name: 'F-2A', nation: 'jp', camo: { mode: 'blob', c: [0x3f5f86, 0x2f4a6e, 0x6e8aa6], scale: 0.24, dust: 0, panel: 0.8 }, cost: 15, hp: 105, turn: 0.52, guess: ['H'], wiki: 'Mitsubishi_F-2', s: [['최대이륙중량', '22.1 t'], ['엔진', 'F110 터보팬 1기'], ['최고속도', '마하 2.0'], ['전투행동반경', '833 km']],
    weapons: [ship('ASM-2 대함미사일', 4), near('AAM-3 공대공미사일'), bomb('유도폭탄', 2)], note: 'F-16을 바탕으로 날개를 넓힌 일본 전투기. 바다 위에서 함정을 노리는 파란 위장색이에요.', p: [['넓힌 날개', 10.6, 1.9, 3.6], ['세 조각 앞유리', 3.9, 2.6, 0], ['대함미사일', 9.4, 1.2, 2], ['턱밑 흡입구', 5.3, 1, 0]] }],
  gripen: [F, { name: 'F-39E 그리펜', nation: 'br', camo: jet(0x737c82, 0x636c72, 0x8f979c), cost: 13, hp: 92, turn: 0.6, stealth: 0.8, guess: ['L', 'S', 'H'], wiki: 'Saab_JAS_39_Gripen', s: [['최대이륙중량', '16.5 t'], ['엔진', 'F414 터보팬 1기'], ['최고속도', '마하 2'], ['치수 근거', 'JAS 39E 공개값']],
    weapons: [far('미티어 공대공미사일', 4, 940), near('IRIS-T 공대공미사일'), bomb('유도폭탄', 2)], note: '스웨덴에서 만든 작은 전투기로 브라질 공군도 써요. 도로에서도 뜨고 내리도록 설계했어요.', p: [['카나드', 6, 2.3, 1.8], ['옆 흡입구', 5.4, 1.8, 1.1], ['삼각날개', 11, 1.8, 3], ['F414 노즐', 14.6, 1.8, 0.4]] }],
  m2000: [F, { name: '미라주 2000', nation: 'fr', camo: jet(0x6d8396, 0x5c7184, 0x97a9b6), cost: 11, hp: 90, turn: 0.56, radar: 820, wiki: 'Dassault_Mirage_2000', s: [['최대이륙중량', '17 t'], ['엔진', 'M53-P2 터보팬 1기'], ['최고속도', '마하 2.2']],
    weapons: [far('MICA 공대공미사일', 4, 720), near('매직 2 공대공미사일'), bomb('유도폭탄', 2)], note: '꼬리날개 없이 큰 삼각날개 하나로 나는 프랑스 전투기. 흡입구 앞의 반원뿔이 특징이에요.', p: [['큰 삼각날개', 11, 1.5, 3], ['반원뿔 흡입구', 4.9, 1.9, 0.9], ['급유 막대', 1.6, 2.8, 0.3], ['수직꼬리', 12.4, 3.9, 0]] }],
  b52: [B, { name: 'B-52H 스트래토포트리스', nation: 'us', camo: plain(0x565d60), cost: 30, hp: 300, stealth: 2, wiki: 'Boeing_B-52_Stratofortress', s: [['최대이륙중량', '221.3 t'], ['엔진', 'TF33 터보팬 8기'], ['최고속도', '1,050 km/h'], ['전투행동반경', '14,200 km']],
    weapons: [cruise('JASSM 순항미사일', 8), bomb('재래식 폭탄', 12, { reload: 0.5, acc: 0.62, splash: 32 })], note: '1950년대에 처음 난 뒤 지금도 현역인 폭격기. 엔진 여덟 개가 두 개씩 짝지어 매달려 있어요.', p: [['두 개씩 묶은 엔진', 19, 2.4, 10.4], ['날개끝 보조 바퀴', 35, 1.4, 25.4], ['편평한 옆면', 12, 2.6, 1.5], ['기수 밑 카메라', 1.5, 1, 0.6]] }],
  b1b: [B, { name: 'B-1B 랜서', nation: 'us', camo: plain(0x4d555b), cost: 29, hp: 220, speed: 116, turn: 0.3, stealth: 0.8, alt: 220, swing: true, wiki: 'Rockwell_B-1_Lancer', s: [['날개폭(접었을 때)', '24.1 m'], ['최대이륙중량', '216.4 t'], ['엔진', 'F101 터보팬 4기'], ['최고속도', '마하 1.25']],
    weapons: [bomb('JDAM 유도폭탄', 20, { reload: 0.5 }), cruise('JASSM 순항미사일', 4)], note: '날개를 접고 낮게 빨리 파고드는 폭격기. 미국 폭격기 가운데 가장 많은 폭탄을 실어요.', p: [['움직이는 날개', 23.4, 2.8, 12], ['기수 옆 작은 날개', 3.4, 1.7, 1.5], ['두 개씩 묶은 엔진', 24, 1.2, 3.1], ['무장창', 14, 1.1, 0]] }],
  tu95: [B, { name: 'Tu-95MS', nation: 'ru', camo: plain(0xa4abae), cost: 25, hp: 250, speed: 84, stealth: 2.2, wiki: 'Tupolev_Tu-95', s: [['최대이륙중량', '188 t'], ['엔진', 'NK-12 터보프롭 4기'], ['최고속도', '925 km/h']],
    weapons: [cruise('Kh-101 순항미사일', 8)], note: '프로펠러 두 겹이 서로 반대로 도는 폭격기. 소리가 아주 크기로 유명해요.', p: [['서로 반대로 도는 프로펠러', 14.6, 3.2, 6.2], ['뒤로 젖힌 날개', 27, 3, 18], ['급유 막대', 0.2, 3.6, 0], ['바퀴 덮개', 27, 2.6, 6.2]] }],
  tu160: [B, { name: 'Tu-160', nation: 'ru', camo: plain(0xd7dcdc, 0.3), cost: 32, hp: 250, speed: 128, turn: 0.26, stealth: 1.2, swing: true, wiki: 'Tupolev_Tu-160', s: [['최대이륙중량', '275 t'], ['엔진', 'NK-321 터보팬 4기'], ['최고속도', '2,220 km/h']],
    weapons: [cruise('Kh-101 순항미사일', 12)], note: '세계에서 가장 크고 무거운 초음속 폭격기. 하얀 색 때문에 백조라고도 불러요.', p: [['움직이는 날개', 31, 3.4, 16], ['통째로 움직이는 꼬리', 49, 9, 0], ['두 개씩 묶은 엔진', 32, 1.6, 4.1], ['긴 기수', 5, 3, 0.6]] }],
  tu22m: [B, { name: 'Tu-22M3', nation: 'ru', camo: { mode: 'twotone', c: [0x868e92, 0x7b8387, 0xd9dcdb], scale: 0.28, dust: 0, panel: 0.4 }, cost: 24, hp: 190, speed: 122, turn: 0.3, stealth: 1.4, swing: true, wiki: 'Tupolev_Tu-22M', s: [['최대이륙중량', '126 t'], ['엔진', 'NK-25 터보팬 2기'], ['최고속도', '1,997 km/h'], ['전투행동반경', '2,500 km']],
    weapons: [ship('Kh-22 대함미사일', 2, { dmg: 330, range: 1300, speed: 260 }), bomb('재래식 폭탄', 12, { reload: 0.5, acc: 0.6 })], note: '큰 네모 흡입구가 달린 초음속 폭격기. 바다 멀리 있는 큰 함정을 노려요.', p: [['네모난 흡입구', 12.8, 2.8, 2.6], ['움직이는 날개', 24, 2.5, 10], ['긴 등지느러미', 30, 5, 0], ['배 밑 대함미사일', 20, 1, 0]] }],
  h6k: [B, { name: 'H-6K', nation: 'cn', camo: plain(0x8b9498), cost: 24, hp: 190, speed: 90, turn: 0.28, stealth: 1.8, wiki: "Xi'an_H-6", s: [['최대이륙중량', '95 t'], ['엔진', 'D-30KP-2 터보팬 2기'], ['최고속도', '1,050 km/h']],
    weapons: [cruise('CJ-20 순항미사일', 6), ship('YJ-12 대함미사일', 2)], note: '옛 Tu-16을 바탕으로 새로 고친 중국 폭격기. 굵은 엔진이 날개 뿌리에 박혀 있어요.', p: [['날개 뿌리 엔진', 8, 2.4, 1.9], ['순항미사일 여섯 발', 16, 1.4, 8.6], ['뒤로 젖힌 날개', 19, 2.1, 12], ['기수 레이더', 0.4, 2, 0]] }],
  kc330: [T, { name: 'KC-330 시그너스', nation: 'kr', camo: plain(0xa9b1b5, 0.3), cost: 14, hp: 190, tanker: 1000, wiki: 'Airbus_A330_MRTT', s: [['바탕 기체', '에어버스 A330-200'], ['엔진', '터보팬 2기'], ['임무', '공중급유·병력 수송']],
    note: '하늘의 주유소. 곁에 있는 아군 비행기의 연료를 채워 더 오래 싸우게 해요. 2021년 아프가니스탄 협력자 구출 작전에도 나섰어요.', p: [['꼬리 급유 막대', 50, 2.2, 0], ['날개 밑 급유 장치', 31, 4, 20.2], ['터보팬 엔진', 21, 1.8, 9.4], ['휘어 올라간 날개끝', 37.6, 7, 30]] }],
  kc135: [T, { name: 'KC-135R 스트래토탱커', nation: 'us', camo: plain(0x8f979b, 0.3), hp: 150, tanker: 900, wiki: 'Boeing_KC-135_Stratotanker', s: [['최대이륙중량', '146.3 t'], ['엔진', 'F108 터보팬 4기'], ['최고속도', '933 km/h']],
    note: '1950년대부터 날고 있는 미국의 공중급유기. 급유 담당이 배를 깔고 엎드려 막대를 조종해요.', p: [['꼬리 급유 막대', 37, 1.8, 0], ['급유 조작실', 32, 1.4, 0], ['F108 엔진', 16, 1.4, 8.2]] }],
  c17: [T, { name: 'C-17 글로브마스터 III', nation: 'us', camo: plain(0x8d9599, 0.3), cost: 15, hp: 230, supply: 420, alt: 220, wiki: 'Boeing_C-17_Globemaster_III', s: [['최대이륙중량', '265.4 t'], ['엔진', 'F117 터보팬 4기'], ['임무', '전략 수송·공중 투하']],
    note: '전차도 실어 나르는 큰 수송기. 아군 부대 위를 돌며 탄약을 떨어뜨려 줘요.', p: [['T자 꼬리', 49, 15.4, 3], ['뒤쪽 화물문', 38, 2, 0], ['터보팬 엔진', 16, 3.6, 8], ['세운 날개끝', 31, 6, 25]] }],
  c130j: [T, { name: 'C-130J 슈퍼 허큘리스', nation: 'kr', camo: { mode: 'blob', c: [0x5c6358, 0x4b5148, 0x6d7468], scale: 0.14, dust: 0, panel: 0.4 }, cost: 9, hp: 130, supply: 360, alt: 170, speed: 62, turn: 0.36, wiki: 'Lockheed_Martin_C-130J_Super_Hercules', s: [['최대이륙중량', '74.4 t'], ['엔진', 'AE 2100 터보프롭 4기'], ['최고속도', '670 km/h']],
    note: '짧은 흙길에서도 뜨고 내리는 수송기. 아군 부대 위를 돌며 탄약을 떨어뜨려 줘요.', p: [['6날 프로펠러', 7, 4, 4.9], ['뒤쪽 화물문', 21, 1.4, 0], ['바퀴 덮개', 13, 0.8, 2.4], ['높이 단 날개', 12, 4.3, 14]] }],
  a400m: [T, { name: 'A400M 아틀라스', nation: 'eu', camo: plain(0x8b9397, 0.3), cost: 12, hp: 180, supply: 400, alt: 200, speed: 68, turn: 0.3, wiki: 'Airbus_A400M_Atlas', s: [['최대이륙중량', '141 t'], ['엔진', 'TP400 터보프롭 4기'], ['최고속도', '마하 0.72']],
    note: '유럽 여러 나라가 함께 만든 수송기. 한쪽 날개의 두 프로펠러가 서로 반대로 돌아요.', p: [['8날 프로펠러', 13, 5, 6.1], ['T자 꼬리', 42, 12.8, 3], ['뒤쪽 화물문', 32, 2, 0]] }],
}
export const MORE_UNITS = Object.fromEntries(Object.entries(def).map(([id, [b, o]]) => [id, u(id, b, o)]))
/** 실제로 쓰는 나라만. 퇴역한 F-4E는 data.js의 OLD에 넣는다 */
export const MORE_ARMIES = {
  kr: ['fa50', 'f5e', 'kc330', 'c130j'], us: ['fa18e', 'ea18g', 'b52', 'b1b', 'kc135', 'c17', 'c130j', 'nimitz', 'ford'], jp: ['f2', 'c130j', 'izumo'], cn: ['j10c', 'j15', 'h6k', 'shandong', 'fujian'], ru: ['su34', 'mig31', 'tu95', 'tu160', 'tu22m', 'kuznetsov'],
  de: ['tornado', 'a400m', 'c130j'], fr: ['m2000', 'a400m', 'c130j', 'cdg'], gb: ['a400m', 'c17', 'queen'], it: ['tornado', 'c130j'], il: ['c130j'], pl: ['fa50'], tr: ['a400m'], au: ['fa18e', 'ea18g', 'c17', 'c130j'], in: ['m2000', 'c17', 'c130j'], gr: ['m2000'], ae: ['m2000', 'c17'], qa: ['c17', 'c130j'], eg: ['m2000'], sa: ['tornado'],
}
