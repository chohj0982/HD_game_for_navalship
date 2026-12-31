// 항공모함 자료. spec은 위키백과 영문판 각 함급 문서의 공개 제원(2026-12-31 확인), 게임 수치와 무기 사거리는 단순화한 값.
// wing: 갑판에서 띄우는 함재기, waves: 한꺼번에 준비된 함재기 수
const W = 'https://en.wikipedia.org/wiki/'
const w = (name, kind, t, range, dmg, ap, reload, o = {}) => ({ name, kind, t, range, dmg, ap, reload, acc: 0.8, salvo: 1, gap: 0.2, splash: 0, ammo: 40, speed: 420, min: 0, est: true, ...o })
const ciws = (name) => w(name, 'gun', 'GAS', 300, 7, 18, 1.0, { salvo: 10, gap: 0.03, acc: 0.5, ammo: 1500, speed: 1000, mount: 'ciws', pkC: 0.35 })
const ram = (name = 'RAM 근접방어유도탄') => w(name, 'sam', 'A', 420, 80, 50, 3, { acc: 0.7, ammo: 21, speed: 460, mount: 'ram', pkC: 0.6 })
const sam = (name, range, n, mount = 'deck') => w(name, 'sam', 'A', range, 115, 60, 4.5, { acc: 0.66, ammo: n, speed: 460, min: 60, mount, pkC: 0.62 })
const cv = (o) => ({ dom: 'sea', cls: 'cv', armor: [70, 52, 44], turn: 0.1, camo: { mode: 'plain', c: [0x858e94] }, view: 600, radar: 1700, sonar: 120, waves: 6, ...o, src: W + o.wiki })
const deck = (x, y = 21) => ['d', '비행갑판', [x, y, -6]]
export const CARRIERS = {
  nimitz: cv({ name: '니미츠급', nation: 'us', cost: 46, hp: 2600, speed: 12, len: 332.8, wing: ['fa18e', 'ea18g'], wiki: 'Nimitz-class_aircraft_carrier', weapons: [sam('시스패로', 800, 16), ram(), ciws('팰렁스 20mm')],
    spec: [['만재배수량', '약 100,000 t 이상'], ['길이 × 폭', '332.8 × 76.8 m'], ['속력', '30노트 이상'], ['함재기', '85~90대'], ['추진', '원자로 2기'], ['취역', '1975년~']], note: '비행기 수십 대를 싣고 다니는 떠다니는 공군 기지. 10척이 만들어졌어요.', parts: [deck(60), ['i', '함교탑', [-26, 46, 26]], ['c', '증기 사출기', [110, 22, 10]], ['r', '착함 활주 구역', [-90, 22, -14]]] }),
  ford: cv({ name: '제럴드 R. 포드급', nation: 'us', cost: 50, hp: 2700, speed: 12, len: 332.8, waves: 8, wing: ['fa18e', 'f35', 'ea18g'], wiki: 'Gerald_R._Ford-class_aircraft_carrier', weapons: [sam('시스패로', 800, 16), ram(), ciws('팰렁스 20mm')],
    spec: [['만재배수량', '약 100,000 t'], ['길이 × 갑판 폭', '333~337 × 78 m'], ['속력', '30노트 이상'], ['함재기', '75대 이상'], ['추진', '원자로 2기'], ['취역', '2017년~']], note: '전자기 사출기로 비행기를 쏘아 올리는 새 항공모함. 함교탑을 작게 만들어 뒤로 물렸어요.', parts: [deck(60), ['i', '뒤로 물린 작은 함교탑', [-70, 44, 28]], ['c', '전자기 사출기', [110, 22, 10]]] }),
  cdg: cv({ name: '샤를 드골', nation: 'fr', cost: 36, hp: 1900, speed: 11, len: 261.5, waves: 5, wing: ['rafale'], wiki: 'French_aircraft_carrier_Charles_de_Gaulle', weapons: [sam('아스테르 15', 900, 32), sam('미스트랄 단거리 유도탄', 420, 12)],
    spec: [['만재배수량', '42,500 t'], ['길이 × 폭', '261.5 × 64.4 m'], ['속력', '27노트'], ['함재기', '30~40대'], ['추진', '원자로 2기'], ['취역', '2001년~']], note: '미국 말고 원자력 항공모함을 가진 나라는 프랑스뿐이에요. 함교탑이 앞쪽에 있어요.', parts: [deck(80, 19), ['i', '앞쪽 함교탑', [42, 40, 21]], ['l', '승강기 두 대', [-22, 18, 29]]] }),
  queen: cv({ name: '퀸 엘리자베스급', nation: 'eu', flag: 'gb', cost: 40, hp: 2200, speed: 11, len: 284, wing: ['f35'], wiki: 'Queen_Elizabeth-class_aircraft_carrier', weapons: [ciws('팰렁스 20mm')],
    spec: [['만재배수량', '약 80,600 t'], ['길이 × 물 위 폭', '284 × 39 m'], ['속력', '25노트 이상'], ['함재기', '평시 40대'], ['이함 방식', '스키점프'], ['취역', '2017년~']], note: '함교탑이 두 개인 영국 항공모함. 앞쪽은 배를 몰고 뒤쪽은 비행기를 지휘해요.', parts: [['s', '스키점프', [132, 27, -16]], ['i', '앞 함교탑', [50, 40, 28]], ['j', '뒤 함교탑', [-36, 40, 28]]] }),
  shandong: cv({ name: '산둥함', nation: 'cn', cost: 38, hp: 2100, speed: 12, len: 305, waves: 5, wing: ['j15'], wiki: 'Chinese_aircraft_carrier_Shandong', weapons: [sam('HHQ-10', 420, 48, 'ram'), ciws('H/PJ-11 30mm')],
    spec: [['만재배수량', '60,000~70,000 t'], ['길이 × 폭', '305 × 75 m'], ['속력', '31노트'], ['함재기', '40대 이상'], ['이함 방식', '스키점프'], ['취역', '2019년']], note: '중국이 스스로 지은 첫 항공모함. 뱃머리가 들린 스키점프로 비행기를 띄워요.', parts: [['s', '스키점프', [144, 26, 0]], ['i', '함교탑', [-6, 42, 25]], deck(20)] }),
  fujian: cv({ name: '푸젠함', nation: 'cn', cost: 45, hp: 2400, speed: 12, len: 316, wing: ['j15'], wiki: 'Chinese_aircraft_carrier_Fujian', weapons: [sam('HHQ-10', 420, 48, 'ram'), ciws('H/PJ-11 30mm')],
    spec: [['만재배수량', '80,000~85,000 t'], ['길이 × 폭', '316 × 76 m'], ['함재기', '50대 이상'], ['이함 방식', '전자기 사출기 3대'], ['취역', '2025년']], note: '스키점프 대신 평평한 갑판과 전자기 사출기를 쓰는 중국의 세 번째 항공모함이에요.', parts: [deck(90), ['c', '전자기 사출기', [110, 22, 9]], ['i', '함교탑', [-10, 42, 26]]] }),
  kuznetsov: cv({ name: '아드미랄 쿠즈네초프', nation: 'ru', cost: 34, hp: 2000, speed: 10.5, len: 305, waves: 4, wing: ['mig29'], wiki: 'Russian_aircraft_carrier_Admiral_Kuznetsov', weapons: [sam('킨잘', 800, 64), ciws('AK-630 30mm')],
    spec: [['경하배수량', '43,000 t'], ['길이 × 폭', '305 × 72 m'], ['속력', '29노트'], ['추진', '증기 터빈 4축'], ['이함 방식', '스키점프'], ['상태', '오랜 수리 중']], note: '러시아의 하나뿐인 항공모함. 2017년부터 오래 수리하고 있어 실제로는 바다에 나오지 못했어요.', parts: [['s', '스키점프', [144, 25, 0]], ['i', '크고 긴 함교탑', [-14, 42, 23]], deck(20, 20)] }),
  izumo: cv({ name: '이즈모급', nation: 'jp', cost: 27, hp: 1500, speed: 12, len: 248, waves: 3, radar: 1300, sonar: 560, wing: ['f35'], wiki: 'Izumo-class_destroyer', weapons: [ram('SeaRAM'), ciws('팰렁스 20mm')],
    spec: [['기준배수량', '19,500 t'], ['길이 × 폭', '248 × 38 m'], ['속력', '30노트'], ['함재기', '헬기 9대, F-35B 운용 개조'], ['취역', '2015년~']], note: '헬기를 싣던 호위함을 F-35B가 뜨고 내리도록 고치고 있어요. 처음부터 갑판이 뱃머리까지 평평해요.', parts: [deck(60, 18), ['i', '함교탑', [0, 36, 13]], ['l', '갑판 가운데 승강기', [56, 18, 3]]] }),
}
