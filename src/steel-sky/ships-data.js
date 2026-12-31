// 함정·잠수함 자료. spec은 공개 제원(위키백과 영문판 각 항목, 2026-12-31 확인). 게임 수치는 전장 크기에 맞춘 단순화.
const W = 'https://en.wikipedia.org/wiki/'
const w = (name, kind, t, range, dmg, ap, reload, o = {}) => ({ name, kind, t, range, dmg, ap, reload, acc: 0.8, salvo: 1, gap: 0.2, splash: 0, ammo: 40, speed: 420, min: 0, ...o })
const gun = (mm, o = {}) => w(`${mm}mm 함포`, 'shell', 'GS', mm > 100 ? 900 : 760, mm > 100 ? 62 : 34, 48, mm > 100 ? 3.4 : 1.7, { acc: 0.7, splash: mm > 100 ? 14 : 8, ammo: 300, speed: 760, mount: 'gun', ...o })
/** 함대함미사일: 바다 위를 낮게 스쳐 날아가며, 상대의 요격을 뚫어야 맞는다 */
const asm = (name, n, o = {}) => w(name, 'asm', 'S', 2300, 250, 95, 16, { salvo: 2, gap: 1.1, acc: 0.86, ammo: n, speed: 210, min: 260, splash: 12, mount: 'ssm', ...o })
const cruise = (name, n, o = {}) => w(name, 'cruise', 'G', 3200, 260, 110, 30, { acc: 0.92, ammo: n, speed: 190, min: 400, splash: 30, mount: 'vls', ...o })
const sam = (name, range, n, pk, o = {}) => w(name, 'sam', 'A', range, 125, 60, 4.5, { acc: pk, ammo: n, speed: 470, min: 60, mount: 'vls', pkC: o.pkC ?? pk, ...o })
const ciws = (name = '근접방어포', o = {}) => w(name, 'gun', 'GAS', 300, 7, 18, 1.0, { salvo: 10, gap: 0.03, acc: 0.5, ammo: 1500, speed: 1000, mount: 'ciws', pkC: 0.35, est: true, ...o })
const ram = (name = 'RAM 근접방어유도탄') => w(name, 'sam', 'A', 420, 80, 50, 3, { acc: 0.7, ammo: 21, speed: 460, mount: 'ram', pkC: 0.6, est: true })
const asw = (name = '경어뢰') => w(name, 'torp', 'U', 620, 230, 90, 14, { acc: 0.6, ammo: 6, speed: 60, est: true, mount: 'side' })
const torp = (name, n = 12, o = {}) => w(name, 'torp', 'SU', 950, 420, 120, 16, { salvo: 2, gap: 1.6, acc: 0.72, ammo: n, speed: 46, est: true, mount: 'bow', min: 60, ...o })
const ship = (o) => ({ dom: 'sea', armor: [62, 46, 42], turn: 0.16, camo: { mode: 'plain', c: [0x858e94] }, ...o })
// SM-3 34/44(77%)·SM-6 7/8(88%): MDAA 공개 시험 기록
const sm3 = w('SM-3 요격미사일', 'sam', 'B', 2600, 150, 60, 7, { acc: 0.77, ammo: 8, speed: 620, min: 60, mount: 'vls' })
const heli = '헬기 갑판과 격납고'

export const SHIPS = {
  // ---- 구축함·호위함 ----
  sejong: ship({ name: '세종대왕급', nation: 'kr', cls: 'dd', cost: 26, hp: 980, speed: 12, view: 620, radar: 1700, sonar: 560, len: 166,
    weapons: [gun(127), asm('해성', 16), sam('SM-2', 1500, 48, 0.7, { est: true }), cruise('현무-3 순항미사일', 8), ram(), ciws('골키퍼 30mm'), asw('홍상어·청상어')], src: `${W}Sejong_the_Great-class_destroyer`,
    spec: [['만재배수량', '약 11,000 t'], ['길이 × 폭', '165.9 × 21.4 m'], ['속력', '30노트'], ['수직발사관', '128셀'], ['전투체계', '이지스'], ['취역', '2008년~']], note: '세계에서 손꼽히게 많은 수직발사관을 가진 한국 해군의 이지스 구축함이에요.', parts: [['v', '앞 수직발사관 48셀', [38, 11, 0]], ['r', 'SPY-1 위상배열 레이더', [22, 19, 7]], ['g', '127mm 함포', [53, 12, 0]]] }),
  jeongjo: ship({ name: '정조대왕급', nation: 'kr', cls: 'dd', cost: 30, hp: 1020, speed: 12, view: 620, radar: 1800, sonar: 640, len: 170,
    weapons: [gun(127), asm('해성', 8), sam('SM-6', 1900, 32, 0.8, { pkC: 0.8, est: true }), sm3, cruise('현무-3 순항미사일', 10), ciws('팰렁스 20mm'), asw('홍상어·청상어')], src: `${W}Sejong_the_Great-class_destroyer`,
    spec: [['만재배수량', '약 12,000 t'], ['길이 × 폭', '170 × 21 m'], ['속력', '30노트'], ['전투체계', '이지스 기준선 9'], ['취역', '2024년~']], note: '탄도미사일까지 요격하도록 만든 세종대왕급의 다음 세대. 울산에서 지었어요.', parts: [['v', '앞 수직발사관', [38, 11, 0]], ['r', '위상배열 레이더', [22, 19, 7]], ['b', '뒤쪽 대형 수직발사관', [-38, 14, 0]]] }),
  chungmugong: ship({ name: '충무공이순신급', nation: 'kr', cls: 'dd', cost: 20, hp: 760, speed: 12, view: 580, radar: 1300, sonar: 520, len: 154,
    weapons: [gun(127), asm('해성', 8), sam('SM-2', 1400, 32, 0.68, { est: true }), ram(), ciws('골키퍼 30mm'), asw()], src: `${W}Chungmugong_Yi_Sun-sin-class_destroyer`,
    spec: [['만재배수량', '약 5,520 t'], ['길이 × 폭', '150 × 17.4 m'], ['속력', '29노트'], ['함포', '127mm'], ['취역', '2003년~']], note: '청해부대로 아덴만을 오래 지킨 구축함이에요.', parts: [['g', '127mm 함포', [46, 12, 0]], ['r', 'RAM 발사기', [22, 17, 0]], ['h', heli, [-45, 12, 0]]] }),
  chungnam: ship({ name: '충남급', nation: 'kr', cls: 'dd', cost: 16, hp: 620, speed: 12.5, view: 560, radar: 1250, sonar: 600, len: 129,
    weapons: [gun(127), asm('해성', 8), sam('해궁', 700, 32, 0.72, { est: true }), ciws('CIWS-II 30mm'), asw('홍상어·청상어')], src: `${W}Chungnam-class_frigate`,
    spec: [['만재배수량', '약 4,300 t'], ['길이 × 폭', '129 × 14.8 m'], ['속력', '30노트'], ['레이더', '네 면 고정형'], ['취역', '2024년~']], note: '네 면 고정 레이더를 단 첫 국산 호위함이에요.', parts: [['m', '통합 마스트', [10, 26, 0]], ['g', '127mm 함포', [40, 10, 0]], ['h', heli, [-42, 9, 0]]] }),
  daegu: ship({ name: '대구급', nation: 'kr', cls: 'dd', cost: 14, hp: 560, speed: 12.5, view: 550, radar: 1100, sonar: 640, len: 122,
    weapons: [gun(127), asm('해성', 8), sam('해궁', 700, 16, 0.72, { est: true }), ciws('팰렁스 20mm'), asw('홍상어·청상어')], src: `${W}Daegu-class_frigate`,
    spec: [['만재배수량', '약 3,600 t'], ['길이 × 폭', '122 × 14 m'], ['속력', '30노트'], ['추진', '전기모터 + 가스터빈'], ['취역', '2018년~']], note: '평소에는 전기모터로 조용히 움직이며 잠수함을 찾는 호위함이에요.', parts: [['m', '팔각 마스트', [12, 24, 0]], ['b', '옆면 단정 칸', [-9, 11, 7]], ['h', heli, [-46, 10, 0]]] }),
  nampo: ship({ name: '남포급', nation: 'kr', cls: 'dd', cost: 11, hp: 520, speed: 9.5, view: 520, radar: 850, sonar: 420, len: 114,
    weapons: [gun(76), sam('해궁', 600, 4, 0.7, { est: true }), asw('청상어')], src: `${W}Nampo-class_minelayer`,
    spec: [['만재배수량', '약 4,240 t'], ['길이 × 폭', '114 × 17 m'], ['속력', '23노트'], ['임무', '기뢰 부설, 대잠'], ['취역', '2017년']], note: '바다에 기뢰를 깔아 길목을 막는 기뢰부설함이에요. HD현대중공업이 만들었어요.', parts: [['v', '해궁 발사대', [-28, 13, 0]], ['m', '기뢰 부설 문', [-56, 4, 5]], ['h', heli, [-42, 9, 0]]] }),
  burke: ship({ name: '알레이버크급', nation: 'us', cls: 'dd', cost: 27, hp: 960, speed: 12.5, view: 620, radar: 1700, sonar: 580, len: 155,
    weapons: [gun(127), sam('SM-2·SM-6', 1700, 48, 0.75, { pkC: 0.78, est: true }), sm3, cruise('토마호크', 16), asm('하푼', 4, { mount: 'vls' }), ciws('팰렁스 20mm'), asw()], src: `${W}Arleigh_Burke-class_destroyer`,
    spec: [['만재배수량', '약 9,300 t (IIA)'], ['길이 × 폭', '155 × 20 m'], ['속력', '30노트 이상'], ['수직발사관', '96셀'], ['건조', '70척 이상']], note: '뒤로 누운 마스트가 상징. 세계에서 가장 많이 지은 이지스함이에요.', parts: [['v', '앞 수직발사관 32셀', [35, 9, 0]], ['r', 'SPY-1 레이더', [22, 16, 7]], ['m', '뒤로 누운 마스트', [9, 32, 0]]] }),
  t055: ship({ name: '055형 (런하이급)', nation: 'cn', cls: 'dd', cost: 29, hp: 1040, speed: 12, view: 620, radar: 1700, sonar: 560, len: 180,
    weapons: [gun(130), asm('YJ-18', 16, { mount: 'vls', speed: 260 }), sam('HHQ-9', 1500, 48, 0.68, { est: true }), cruise('CJ-10', 10), sam('HHQ-10', 420, 24, 0.6, { mount: 'ram', est: true }), ciws('H/PJ-11 30mm'), asw()], src: `${W}Type_055_destroyer`,
    spec: [['만재배수량', '약 12,000~13,000 t'], ['길이 × 폭', '180 × 20 m'], ['속력', '30노트'], ['수직발사관', '112셀'], ['취역', '2020년~']], note: '레이더를 마스트 안에 숨긴 매끈한 모양의 대형 구축함이에요.', parts: [['v', '앞 수직발사관 64셀', [45, 10, 0]], ['m', '통합 마스트', [17, 30, 0]], ['f', '큰 연돌', [-8, 20, 0]]] }),
  maya: ship({ name: '마야급', nation: 'jp', cls: 'dd', cost: 28, hp: 980, speed: 12, view: 620, radar: 1750, sonar: 620, len: 170,
    weapons: [gun(127), asm('17식 대함유도탄', 8), sam('SM-2·SM-6', 1700, 48, 0.75, { est: true }), sm3, ciws('팰렁스 20mm'), asw('07식 수직발사 어뢰')], src: `${W}Maya-class_destroyer`,
    spec: [['만재배수량', '약 10,250 t'], ['길이 × 폭', '170 × 21 m'], ['속력', '30노트'], ['수직발사관', '96셀'], ['취역', '2020년~']], note: '탄도미사일 요격 임무를 맡는 일본의 이지스함이에요.', parts: [['r', 'SPY-1 레이더', [24, 17, 7]], ['m', '곧은 마스트', [13, 34, 0]]] }),
  tico: ship({ name: '타이콘데로가급', nation: 'us', cls: 'dd', cost: 28, hp: 940, speed: 12, view: 620, radar: 1700, sonar: 560, len: 173,
    weapons: [gun(127), sam('SM-2·SM-6', 1700, 64, 0.75, { pkC: 0.78, est: true }), sm3, cruise('토마호크', 24), asm('하푼', 8), ciws('팰렁스 20mm'), asw()], src: `${W}Ticonderoga-class_cruiser`,
    spec: [['만재배수량', '약 9,800 t'], ['길이 × 폭', '173 × 16.8 m'], ['속력', '32노트 이상'], ['수직발사관', '122셀'], ['취역', '1983년~']], note: '이지스 전투체계를 처음 실은 순양함이에요. 앞뒤 갑판에 발사관이 61셀씩 있어요.', parts: [['r', '고정 레이더 면', [34, 13, 3]], ['v', '앞 수직발사관', [48, 9, 0]], ['m', '뒤 격자 마스트', [-17, 24, 0]]] }),
  slava: ship({ name: '슬라바급', nation: 'ru', cls: 'dd', cost: 29, hp: 1000, speed: 12, view: 600, radar: 1500, sonar: 480, len: 186,
    weapons: [gun(130), asm('P-1000 불칸', 16, { mount: 'ssm', speed: 330, dmg: 320 }), sam('S-300F', 1400, 64, 0.66, { est: true }), ciws('AK-630 30mm'), asw()], src: `${W}Slava-class_cruiser`,
    spec: [['만재배수량', '약 11,500 t'], ['길이 × 폭', '186 × 20.8 m'], ['속력', '32노트'], ['대함미사일', '발사관 16개'], ['취역', '1982년~']], note: '양옆에 늘어선 커다란 발사관 열여섯 개가 한눈에 들어오는 순양함이에요.', parts: [['t', '대함미사일 발사관', [20, 11, 9]], ['m', '피라미드 마스트', [20, 32, 0]], ['v', 'S-300F 회전 발사기', [-46, 8, 2]]] }),
  kirov: ship({ name: '키로프급', nation: 'ru', cls: 'dd', cost: 36, hp: 1500, speed: 11.5, view: 640, radar: 1700, sonar: 560, len: 252,
    weapons: [gun(130), asm('P-700 그라니트', 20, { mount: 'vls', speed: 330, dmg: 340 }), sam('S-300F', 1500, 96, 0.68, { est: true }), ciws('카시탄 30mm'), asw()], src: `${W}Kirov-class_battlecruiser`,
    spec: [['만재배수량', '약 28,000 t'], ['길이 × 폭', '252 × 28.5 m'], ['속력', '32노트'], ['추진', '원자로 2기 + 증기터빈'], ['취역', '1980년~']], note: '항공모함을 빼면 지금 바다에 있는 가장 큰 수상 전투함이에요.', parts: [['v', '회전 발사기 덮개', [76, 14, 2]], ['m', '중앙 마스트', [7, 44, 0]], ['g', '130mm 쌍열포', [-72, 12, 0]]] }),
  gorshkov: ship({ name: '고르시코프급', nation: 'ru', cls: 'dd', cost: 20, hp: 680, speed: 12, view: 580, radar: 1350, sonar: 560, len: 135,
    weapons: [gun(130), asm('P-800 오닉스', 16, { mount: 'vls', speed: 340 }), sam('9M96', 1200, 32, 0.66, { est: true }), cruise('칼리브르', 8), ciws('팔라시 30mm'), asw()], src: `${W}Admiral_Gorshkov-class_frigate`,
    spec: [['만재배수량', '약 5,400 t'], ['길이 × 폭', '135 × 16 m'], ['속력', '29.5노트'], ['수직발사관', '대함·순항 16셀'], ['취역', '2018년~']], note: '빠른 초음속 대함미사일을 갖춘 러시아의 신형 호위함이에요.', parts: [['m', '네 면 레이더 마스트', [10, 25, 0]], ['g', '130mm 함포', [45, 10, 0]]] }),
  fremm: ship({ name: '아키텐급 (FREMM)', nation: 'fr', cls: 'dd', cost: 21, hp: 720, speed: 11.5, view: 580, radar: 1400, sonar: 700, len: 142,
    weapons: [gun(76), asm('엑조세 MM40', 8), sam('아스터 15·30', 1300, 32, 0.76, { est: true }), cruise('MdCN', 10), asw('MU90 어뢰')], src: `${W}FREMM_multipurpose_frigate`,
    spec: [['만재배수량', '약 6,000 t'], ['길이 × 폭', '142 × 20 m'], ['속력', '27노트 이상'], ['함포', '76mm'], ['취역', '2012년~']], note: '프랑스와 이탈리아가 함께 만들었어요. 잠수함을 잘 잡기로 유명해요.', parts: [['m', '피라미드 마스트', [13, 27, 0]], ['e', '엑조세 발사대', [-4, 14, 4]]] }),
  f125: ship({ name: '바덴뷔르템베르크급 (F125)', nation: 'de', cls: 'dd', cost: 18, hp: 800, speed: 11, view: 600, radar: 1250, sonar: 380, len: 149,
    weapons: [gun(127), asm('하푼', 8), ram(), ciws('27mm 원격포', { salvo: 6 })], src: `${W}Baden-W%C3%BCrttemberg-class_frigate`,
    spec: [['만재배수량', '약 7,200 t'], ['길이 × 폭', '149.5 × 18.8 m'], ['속력', '26노트'], ['함포', '127mm'], ['취역', '2019년~']], note: '본국을 떠나 오래 머물며 임무를 하도록 만든 호위함. 마스트가 앞뒤 둘이에요.', parts: [['m', '앞 마스트', [21, 28, 0]], ['m2', '뒤 마스트', [-27, 24, 0]]] }),
  saar6: ship({ name: '사르 6급', nation: 'il', cls: 'dd', cost: 15, hp: 460, speed: 12, view: 560, radar: 1300, sonar: 420, len: 90,
    weapons: [gun(76), asm('가브리엘 V', 16), sam('바라크 8', 1100, 32, 0.74, { est: true }), sam('C-돔', 520, 40, 0.8, { est: true }), ciws('25mm 원격포', { salvo: 6 }), asw()], src: `${W}Sa%27ar_6-class_corvette`,
    spec: [['만재배수량', '약 1,900 t'], ['길이 × 폭', '90 × 13 m'], ['속력', '26노트'], ['함포', '76mm'], ['취역', '2020년~']], note: '작은 배에 큰 레이더와 많은 미사일을 담은 초계함이에요. 독일에서 지었어요.', parts: [['m', '네 면 레이더', [6, 22, 0]]] }),
  // ---- 상륙함 ----
  dokdo: ship({ name: '독도급', nation: 'kr', cls: 'lhd', cost: 24, hp: 1300, speed: 9.5, view: 560, radar: 1000, sonar: 200, len: 199, cargo: ['k2', 'kaav'], waves: 3,
    weapons: [ram(), ciws('골키퍼 30mm')], src: `${W}Dokdo-class_amphibious_assault_ship`,
    spec: [['만재배수량', '약 19,500 t'], ['길이 × 폭', '199 × 31 m'], ['속력', '23노트'], ['탑재', '병력 720명, 공기부양정 2척'], ['취역', '2007년~']], note: '넓은 갑판에서 헬기를, 뒤쪽 도크에서 상륙정을 내보내는 대형수송함이에요.', parts: [['d', '비행갑판', [40, 18, -4]], ['i', '함교탑', [10, 34, 11]], ['k', '상륙정 도크 문', [-99, 7, 0]]] }),
  cheonwangbong: ship({ name: '천왕봉급', nation: 'kr', cls: 'lhd', cost: 15, hp: 820, speed: 9.5, view: 520, radar: 800, sonar: 150, len: 127, cargo: ['kaav', 'k21'], waves: 2,
    weapons: [w('40mm 쌍열포', 'gun', 'GAS', 460, 12, 32, 1.8, { salvo: 6, gap: 0.09, acc: 0.55, ammo: 900, speed: 900, splash: 2, mount: 'gun', pkC: 0.25, est: true }), sam('해궁', 600, 4, 0.7, { est: true })], src: `${W}Cheon_Wang_Bong-class_landing_ship`,
    spec: [['만재배수량', '약 7,140 t'], ['길이 × 폭', '127 × 19 m'], ['속력', '23노트'], ['탑재', '병력 300명, 상륙정 2척'], ['취역', '2014년~']], note: '상륙정과 장갑차를 싣고 해변 가까이 다가가는 상륙함이에요.', parts: [['c', '화물 크레인', [16, 18, 0]], ['h', '헬기 갑판', [-45, 12, 0]]] }),
  wasp: ship({ name: '와스프급', nation: 'us', cls: 'lhd', cost: 28, hp: 1600, speed: 9.5, view: 580, radar: 1100, sonar: 150, len: 257, cargo: ['m1', 'bradley'], waves: 4,
    weapons: [sam('시스패로', 700, 16, 0.65, { est: true, mount: 'ram' }), ram(), ciws('팰렁스 20mm')], src: `${W}Wasp-class_amphibious_assault_ship`,
    spec: [['만재배수량', '약 41,000 t'], ['길이 × 폭', '257 × 32 m'], ['속력', '22노트'], ['탑재', '해병 약 1,700명, 공기부양정 3척'], ['취역', '1989년~']], note: '항공모함처럼 보이는 미국의 강습상륙함. 해병대 한 부대를 통째로 실어요.', parts: [['d', '비행갑판', [60, 21, -4]], ['i', '함교탑', [0, 40, 11]]] }),
  mistral: ship({ name: '미스트랄급', nation: 'fr', cls: 'lhd', cost: 23, hp: 1300, speed: 9, view: 560, radar: 1000, sonar: 150, len: 199, cargo: ['leclerc', 'vbci'], waves: 3,
    weapons: [w('30mm 원격포', 'gun', 'GAS', 320, 9, 24, 1.4, { salvo: 6, gap: 0.08, acc: 0.5, ammo: 900, speed: 900, mount: 'deck', pkC: 0.2, est: true }), sam('미스트랄 단거리 유도탄', 420, 12, 0.6, { est: true, mount: 'deck' })], src: `${W}Mistral-class_landing_helicopter_dock`,
    spec: [['만재배수량', '약 21,300 t'], ['길이 × 폭', '199 × 32 m'], ['속력', '18.8노트'], ['탑재', '헬기 16대, 상륙정 4척'], ['취역', '2005년~']], note: '병원과 지휘소까지 갖춘 프랑스의 상륙함. 이집트도 두 척을 써요.', parts: [['d', '비행갑판', [40, 20, -4]], ['i', '함교탑', [10, 36, 11]]] }),
  type075: ship({ name: '075형 (위선급)', nation: 'cn', cls: 'lhd', cost: 27, hp: 1550, speed: 9.5, view: 580, radar: 1100, sonar: 150, len: 232, cargo: ['t99a', 'zbd04'], waves: 4,
    weapons: [sam('HHQ-10', 420, 24, 0.6, { mount: 'ram', est: true }), ciws('H/PJ-11 30mm')], src: `${W}Type_075_landing_helicopter_dock`,
    spec: [['만재배수량', '약 36,000~40,000 t'], ['길이 × 폭', '232 × 36.8 m'], ['속력', '23노트'], ['탑재', '헬기 약 30대'], ['취역', '2021년~']], note: '중국이 처음 지은 대형 강습상륙함이에요.', parts: [['d', '비행갑판', [50, 21, -5]], ['i', '함교탑', [0, 38, 13]]] }),
  osumi: ship({ name: '오스미급', nation: 'jp', cls: 'lhd', cost: 20, hp: 1050, speed: 9.5, view: 540, radar: 900, sonar: 150, len: 178, cargo: ['type10', 'type89'], waves: 3,
    weapons: [ciws('팰렁스 20mm')], src: `${W}%C5%8Csumi-class_tank_landing_ship`,
    spec: [['만재배수량', '약 14,000 t'], ['길이 × 폭', '178 × 25.8 m'], ['속력', '22노트'], ['탑재', '공기부양정 2척, 전차 10대'], ['취역', '1998년~']], note: '재난 구호에도 자주 나서는 일본의 수송함이에요.', parts: [['d', '뒤쪽 헬기 갑판', [-60, 16, -3]], ['i', '함교탑', [10, 34, 8]]] }),
  gren: ship({ name: '이반 그렌급', nation: 'ru', cls: 'lhd', cost: 17, hp: 860, speed: 8.5, view: 520, radar: 800, sonar: 120, len: 135, cargo: ['t90m', 'bmp3'], waves: 3,
    weapons: [w('AK-630 30mm', 'gun', 'GAS', 360, 9, 24, 1.1, { salvo: 9, gap: 0.04, acc: 0.52, ammo: 1500, speed: 950, mount: 'ciws', pkC: 0.3, est: true })], src: `${W}Ivan_Gren-class_landing_ship`,
    spec: [['만재배수량', '약 6,600 t'], ['길이 × 폭', '135 × 16.5 m'], ['속력', '18노트'], ['탑재', '전차 13대 또는 장갑차 36대'], ['취역', '2018년~']], note: '뱃머리를 해변에 대고 문을 열어 전차를 내리는 전차상륙함이에요.', parts: [['b', '앞 화물 갑판', [26, 11, 0]]] }),
  // ---- 잠수함 ----
  dosan: ship({ name: '도산안창호급', nation: 'kr', cls: 'sub', cost: 20, hp: 420, speed: 8, view: 520, sonar: 760, quiet: 0.42, len: 83.5, armor: [40, 34, 30],
    weapons: [torp('백상어·범상어', 14), asm('잠대함 해성', 6, { mount: 'bow', range: 1900 }), 
      // 수중 콜드론치 시험 성공(세계 7번째)과 발사관 6기 보도: https://www.newsis.com/view/NISX20210915_0001585559 , 사거리 약 500km 보도: https://www.newdaily.co.kr/site/data/html/2021/07/05/2021070500103.html
      w('현무 IV-4 SLBM', 'tbm', 'G', 3600, 380, 110, 70, { salvo: 1, acc: 0.88, splash: 58, ammo: 6, min: 500, speed: 520, evade: 1, mount: 'top', cold: true, est: true })], src: `${W}Dosan_Ahn_Changho-class_submarine`,
    spec: [['수중배수량', '약 3,750 t'], ['길이 × 지름', '83.5 × 9.6 m'], ['추진', '디젤전기 + 연료전지(AIP)'], ['수직발사관', '6기 (SLBM)'], ['취역', '2021년~']], note: '물속에서 탄도미사일을 쏘아 올리는 3,000톤급 국산 잠수함이에요.', parts: [['s', '세일', [18, 7, 0]], ['t', '함수 어뢰발사관', [40, 0, 0]]] }),
  sonwonil: ship({ name: '손원일급', nation: 'kr', cls: 'sub', cost: 15, hp: 320, speed: 8, view: 500, sonar: 720, quiet: 0.38, len: 65, armor: [40, 34, 30],
    weapons: [torp('백상어·범상어', 12), asm('잠대함 해성', 4, { mount: 'bow', range: 1900 })], src: `${W}Type_214_submarine`,
    spec: [['수중배수량', '약 1,860 t'], ['길이 × 지름', '65 × 6.3 m'], ['추진', '디젤전기 + 연료전지(AIP)'], ['어뢰발사관', '533mm 8문'], ['취역', '2007년~']], note: '작고 조용해서 찾기 어려운 214급 잠수함이에요.', parts: [['s', '세일', [12, 6, 0]]] }),
  virginia: ship({ name: '버지니아급', nation: 'us', cls: 'sub', cost: 25, hp: 560, speed: 9.5, view: 540, sonar: 900, quiet: 0.4, len: 115, armor: [44, 36, 32], weapons: [torp('Mk 48 어뢰', 20), cruise('토마호크', 12, { mount: 'top' })], src: `${W}Virginia-class_submarine`,
    spec: [['수중배수량', '약 7,900 t'], ['길이 × 지름', '115 × 10.4 m'], ['추진', '원자로'], ['어뢰발사관', '533mm 4문'], ['취역', '2004년~']], note: '숨을 쉬러 올라올 필요가 없는 원자력 공격잠수함이에요.', parts: [['s', '세일', [24, 8, 0]]] }),
  t212: ship({ name: '212A급', nation: 'de', cls: 'sub', cost: 15, hp: 300, speed: 7.5, view: 500, sonar: 720, quiet: 0.34, len: 57.2, armor: [40, 34, 30], weapons: [torp('DM2A4 어뢰', 13)], src: `${W}Type_212_submarine`,
    spec: [['수중배수량', '약 1,830 t'], ['길이 × 지름', '57.2 × 6.8 m'], ['추진', '디젤전기 + 연료전지'], ['어뢰발사관', '533mm 6문'], ['취역', '2005년~']], note: '자석에 끌리지 않는 강철로 지은 아주 조용한 잠수함이에요.', parts: [['x', 'X자 꼬리날개', [-25, 2, 2]]] }),
  suffren: ship({ name: '쉬프랑급', nation: 'fr', cls: 'sub', cost: 23, hp: 480, speed: 9, view: 530, sonar: 860, quiet: 0.4, len: 99.5, armor: [44, 36, 32], weapons: [torp('F21 어뢰', 16), asm('엑조세 SM39', 4, { mount: 'bow', range: 1600 }), cruise('MdCN', 6, { mount: 'bow' })], src: `${W}Suffren-class_submarine`,
    spec: [['수중배수량', '약 5,300 t'], ['길이 × 지름', '99.5 × 8.8 m'], ['추진', '원자로'], ['어뢰발사관', '533mm 4문'], ['취역', '2020년~']], note: '프랑스의 새 원자력 공격잠수함이에요.', parts: [['x', 'X자 꼬리날개', [-44, 3, 3]]] }),
  taigei: ship({ name: '다이게이급', nation: 'jp', cls: 'sub', cost: 19, hp: 400, speed: 8.5, view: 520, sonar: 800, quiet: 0.34, len: 84, armor: [42, 35, 31], weapons: [torp('18식 어뢰', 16), asm('하푼', 4, { mount: 'bow', range: 1700 })], src: `${W}Taigei-class_submarine`,
    spec: [['기준배수량', '약 3,000 t'], ['길이 × 지름', '84 × 9.1 m'], ['추진', '디젤전기 + 리튬이온 전지'], ['어뢰발사관', '533mm 6문'], ['취역', '2022년~']], note: '커다란 리튬이온 전지로 오래 잠항해요.', parts: [['x', 'X자 꼬리날개', [-37, 3, 3]]] }),
  dolphin: ship({ name: '돌핀 2급', nation: 'il', cls: 'sub', cost: 17, hp: 340, speed: 8, view: 510, sonar: 740, quiet: 0.36, len: 68.6, armor: [40, 34, 30], weapons: [torp('DM2A4 어뢰', 14), cruise('순항미사일', 3, { mount: 'bow' })], src: `${W}Dolphin-class_submarine`,
    spec: [['수중배수량', '약 2,400 t'], ['길이 × 지름', '68.6 × 6.8 m'], ['추진', '디젤전기 + 연료전지'], ['어뢰발사관', '10문'], ['취역', '2014년~']], note: '독일에서 지은 이스라엘의 잠수함이에요.', parts: [['s', '세일', [12, 6, 0]]] }),
  kilo: ship({ name: '개량 킬로급 (636.3)', nation: 'ru', cls: 'sub', cost: 16, hp: 400, speed: 8, view: 510, sonar: 700, quiet: 0.38, len: 73.8, armor: [42, 35, 31], weapons: [torp('53-65·TEST-71 어뢰', 14), cruise('칼리브르', 4, { mount: 'bow' })], src: `${W}Kilo-class_submarine`,
    spec: [['수중배수량', '약 3,950 t'], ['길이 × 지름', '73.8 × 9.9 m'], ['추진', '디젤전기'], ['어뢰발사관', '533mm 6문'], ['취역', '2014년~ (636.3)']], note: '통통한 몸과 고무 타일로 소리를 줄인 잠수함이에요.', parts: [['s', '긴 세일', [8, 7, 0]]] }),
  yuan: ship({ name: '039A형 (위안급)', nation: 'cn', cls: 'sub', cost: 16, hp: 380, speed: 8, view: 510, sonar: 700, quiet: 0.38, len: 77.6, armor: [42, 35, 31], weapons: [torp('Yu-6 어뢰', 14), asm('YJ-82', 4, { mount: 'bow', range: 1600 })], src: `${W}Type_039A_submarine`,
    spec: [['수중배수량', '약 3,600 t'], ['길이 × 지름', '77.6 × 8.4 m'], ['추진', '디젤전기 + AIP'], ['어뢰발사관', '533mm 6문'], ['취역', '2006년~']], note: '중국이 가장 많이 짓는 재래식 잠수함이에요.', parts: [['s', '세일', [14, 6, 0]]] }),
  // ---- 상륙정(상륙함이 내보낸다) ----
  lcac: ship({ name: '공기부양 상륙정', nation: 'us', cls: 'craft', cost: 4, hp: 170, armor: [12, 10, 8], speed: 21, turn: 0.8, view: 380, len: 26.8, hidden: true, swim: 21,
    weapons: [w('12.7mm 기관총', 'gun', 'GAS', 260, 3, 6, 1.6, { salvo: 6, gap: 0.09, acc: 0.35, ammo: 400, speed: 600, mount: 'deck' })], src: `${W}Landing_Craft_Air_Cushion`,
    spec: [['길이 × 폭', '26.8 × 14.3 m'], ['속력', '40노트 이상'], ['탑재', '약 60 t'], ['방식', '공기부양'], ['승무원', '5명']], note: '공기 방석을 타고 바다에서 모래사장까지 그대로 올라와 전차를 내려놓아요.', parts: [['f', '추진 프로펠러', [-11, 6, 4]]] }),
}
