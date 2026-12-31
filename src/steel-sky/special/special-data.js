// 특수부대·정보부대·국가원수 의전 차량·소형 잠수함.
// 제원 출처(2026-12-31 확인): 위키백과 영문판 Daewoo K1(K13 항목), Close Quarters Battle Receiver, Genesis G90, United States presidential state car, Chevrolet Suburban,
// Dolgorae-class submarine, Advanced SEAL Delivery System. 의전 차량의 방호 수준·편성·동선은 다루지 않고, 전투 수치는 모두 게임용으로 지은 값이다.
const W = 'https://en.wikipedia.org/wiki/'
const w = (name, kind, t, range, dmg, ap, reload, o = {}) => ({ name, kind, t, range, dmg, ap, reload, acc: 0.8, salvo: 1, gap: 0.2, splash: 0, ammo: 40, speed: 420, min: 0, ...o })
const cam = (mode, c, scale) => ({ mode, c, scale, dust: 0.1, panel: 0, cell: 0.017 })
const inf = (o) => ({ dom: 'land', cls: 'inf', cost: 5, hp: 92, armor: [5, 5, 5], speed: 9, view: 520, capture: 3, stealth: 0.55, men: 6, ...o })
const rifle = (name, o = {}) => w(name, 'gun', 'G', 250, 2.8, 5, 1.3, { salvo: 7, gap: 0.1, acc: 0.58, ammo: 1100, speed: 820, ...o })
const mg = (name) => w(name, 'gun', 'G', 300, 2.7, 5, 1.6, { salvo: 8, gap: 0.08, acc: 0.42, ammo: 900, speed: 820 })
const at = (name) => w(name, 'atgm', 'G', 380, 135, 105, 14, { acc: 0.82, ammo: 4, speed: 190, min: 30, est: true })
const men = (gun) => [['r', gun, [0.75, 1.42, 0.12]], ['h', '방탄모와 야간투시경', [0.12, 1.86, 0.02]], ['v', '가벼운 전술 조끼', [0.2, 1.25, -0.05]]]
const car = (o) => ({ dom: 'land', cls: 'guard', view: 430, speed: 23, stealth: 1, armor: [30, 24, 20], ...o })
const sub = (o) => ({ dom: 'sea', cls: 'sub', turn: 0.24, camo: { mode: 'plain', c: [0x858e94] }, armor: [26, 22, 18], waves: 1, ...o })

export const SPECIAL_UNITS = {
  sfkr: inf({ name: '육군 특전대', nation: 'kr', camo: cam('digital', [0x5a5b50, 0x3c3e37, 0x1e1f1c, 0x7d7a68], 7), kit: { gun: 'k13', at: 'shoulder', boot: 0x2a2724, vest: 0x55564a, helmet: 'cover', pack: 0.75, nvg: true, can: true },
    weapons: [rifle('K13 기관단총'), mg('K15 기관총'), at('대전차로켓')], src: `${W}Daewoo_K1`,
    spec: [['총', 'K13 (STC-16)'], ['구경', '5.56×45mm'], ['총열', '292 mm'], ['작동', '짧은 행정 가스 피스톤'], ['게임 능력', '잘 들키지 않고 거점을 세 배 빨리 점령']], note: '적 뒤로 조용히 돌아가 거점을 빼앗는 부대예요. 인원이 적으니 정면 승부는 피하세요.', parts: men('K13 기관단총') }),
  udt: inf({ name: '해군 특전전단 팀', nation: 'kr', camo: cam('digital', [0x6a6c5c, 0x49503f, 0x25271f, 0x8d866c], 6.6), kit: { gun: 'mk18', at: 'shoulder', boot: 0x33302b, vest: 0x4b4d42, helmet: 'cover', pack: 0.7, nvg: true, can: true }, hp: 88, speed: 9.4,
    weapons: [rifle('단축형 카빈'), mg('경기관총'), at('대전차로켓')], src: `${W}Close_Quarters_Battle_Receiver`,
    spec: [['구경', '5.56×45mm'], ['총열', '262 mm (단축형 카빈 계열)'], ['투입', '소형 잠수함, 헬기, 고무보트'], ['게임 능력', '잘 들키지 않고 거점을 세 배 빨리 점령']], note: '바다에서 뭍으로 스며드는 해군 특수부대. 소형 잠수함이 해변에 내려 주기도 해요.', parts: men('단축형 카빈') }),
  seal: inf({ name: '네이비 실 팀', nation: 'us', camo: cam('blob', [0x7d755a, 0x5a5a40, 0x453828], 11), kit: { gun: 'mk18', at: 'shoulder', boot: 0x7a6648, vest: 0x8d7c5c, helmet: 'cover', pack: 0.7, nvg: true, can: true }, hp: 92, speed: 9.4,
    weapons: [rifle('Mk 18 카빈'), mg('Mk 48 기관총'), at('대전차로켓')], src: `${W}Close_Quarters_Battle_Receiver`,
    spec: [['총', 'Mk 18'], ['구경', '5.56×45mm'], ['총열', '262 mm'], ['투입', '잠수정, 헬기, 낙하산'], ['게임 능력', '잘 들키지 않고 거점을 세 배 빨리 점령']], note: '바다, 하늘, 땅 어디로든 들어가는 미 해군 특수부대예요.', parts: men('Mk 18 카빈') }),
  intkr: inf({ name: '정보부대 정찰반', nation: 'kr', camo: cam('digital', [0x77765f, 0x565745, 0x2f2f28, 0x988a69], 7.56), kit: { gun: 'k2c1', at: 'shoulder', boot: 0x5b4934, vest: 0x7f7c68, helmet: 'cover', pack: 1.25 }, hp: 60, men: 4, cost: 4, view: 620, capture: 1, stealth: 0.45, scout: 1.6,
    weapons: [rifle('K2C1 소총', { acc: 0.45 })], src: `${W}Daewoo_Precision_Industries_K2`,
    spec: [['총', 'K2C1'], ['임무', '적 부대 관측과 정보 수집'], ['게임 능력', '멈춰서 6초가 지나면 시야가 1.6배']], note: '싸우기보다 보는 부대. 언덕 숲에 숨어 멈추면 자주포와 로켓의 눈이 돼요. 실제 부대의 편제나 장비는 다루지 않았어요.', parts: [['r', 'K2C1 소총', [0.75, 1.42, 0.12]], ['p', '관측 장비 배낭', [-0.35, 1.35, 0]]] }),
  g90: car({ name: '국가원수 의전 세단 (제네시스 G90 L)', nation: 'kr', vip: true, camo: { mode: 'plain', c: [0x0b0d10], dust: 0 }, cost: 6, hp: 460, armor: [44, 38, 34], speed: 20, view: 330, capture: 0, weapons: [], src: `${W}Genesis_G90`,
    spec: [['길이', '5,465 mm'], ['너비 × 높이', '1,930 × 1,490 mm'], ['축간거리', '3,370 mm'], ['바탕', '공개 판매 차량 겉모습']], note: '나라 행사에서 국가원수와 귀빈이 타는 긴 세단. 무기가 없으니 경호 차량으로 둘러싸 지켜야 해요. 방호 성능은 공개되지 않아 게임용 값이에요.', parts: [['g', '방패 모양 그릴', [2.7, 0.62, 0]], ['f', '깃발 다는 깃대', [2.1, 1.12, 0.86]], ['w', '긴 뒷좌석 문', [-0.7, 0.8, 0.98]]] }),
  beast: car({ name: '미국 대통령 전용차 (비스트)', nation: 'us', vip: true, camo: { mode: 'plain', c: [0x090a0c], dust: 0 }, cost: 7, hp: 560, armor: [52, 46, 40], speed: 18, view: 330, capture: 0, weapons: [], src: `${W}United_States_presidential_state_car`,
    spec: [['별명', '더 비스트'], ['무게', '약 6.8~9.1 t (언론 추정)'], ['탑승', '7명'], ['첫 운행', '2018년 9월 24일']], note: '트럭 뼈대에 캐딜락 모양 차체를 씌운 커다란 리무진. 길이는 공개되지 않아 사진 비율로 맞췄어요.', parts: [['g', '캐딜락 모양 그릴', [2.8, 0.85, 0]], ['d', '두꺼운 문', [0.2, 1.0, 1.05]], ['f', '깃발 다는 깃대', [2.2, 1.4, 0.92]]] }),
  suvkr: car({ name: '경호 SUV (대형 국산 SUV)', nation: 'kr', camo: { mode: 'plain', c: [0x0d0f12], dust: 0 }, cost: 4, hp: 170, view: 470, capture: 1,
    weapons: [w('경호 요원 기관단총', 'gun', 'GA', 260, 4, 8, 1.1, { salvo: 7, gap: 0.09, acc: 0.55, ammo: 1400, speed: 780 })], src: `${W}Genesis_GV80`,
    spec: [['모양', '국산 대형 SUV를 참고한 가상 차량'], ['임무', '의전 차량 앞뒤 경호'], ['게임 능력', '빠르고 시야가 넓음']], note: '의전 차량 앞뒤를 지키는 검은 SUV. 실제 경호 차량의 편성은 공개되지 않아 모양과 성능은 지어냈어요.', parts: [['l', '숨은 경광등', [1.35, 1.38, 0.4]], ['r', '통신 안테나', [-1.4, 1.95, 0]]] }),
  suvus: car({ name: '경호 SUV (쉐보레 서버번)', nation: 'us', camo: { mode: 'plain', c: [0x0b0c0e], dust: 0 }, cost: 4, hp: 185, view: 470, capture: 1,
    weapons: [w('경호 요원 소총', 'gun', 'GA', 265, 4.2, 8, 1.1, { salvo: 7, gap: 0.09, acc: 0.55, ammo: 1400, speed: 800 })], src: `${W}Chevrolet_Suburban`,
    spec: [['차종', '쉐보레 서버번 (12세대 겉모습)'], ['좌석', '7~9석'], ['임무', '의전 차량 앞뒤 경호']], note: '행렬 하면 떠오르는 길고 네모난 검은 SUV예요.', parts: [['l', '그릴 속 경광등', [2.8, 0.95, 0.4]], ['r', '통신 안테나', [-1.6, 2.05, 0]]] }),
  dolgorae: sub({ name: '돌고래급 잠수정', nation: 'kr', old: true, cost: 8, hp: 150, speed: 7.5, view: 430, sonar: 420, quiet: 0.3, len: 25, frog: 'udt',
    weapons: [w('406mm 어뢰', 'torp', 'SU', 700, 300, 100, 18, { salvo: 2, gap: 1.6, acc: 0.68, ammo: 2, speed: 44, est: true, mount: 'bow', min: 60 })], src: `${W}Dolgorae-class_submarine`,
    spec: [['배수량', '175 t'], ['길이 × 폭', '25 × 2.1 m'], ['속력', '16노트'], ['승조원', '14명'], ['어뢰발사관', '406mm 2문'], ['운용', '1985~2016년']], note: '우리나라가 처음 만든 작은 잠수정. 세 척 모두 퇴역했고 한 척은 서울함 공원에서 볼 수 있어요. 게임에서는 해변에 특전전단 팀을 한 번 내려 줘요.', parts: [['s', '작은 세일', [2, 2.6, 0]], ['p', '프로펠러', [-12.6, 0, 0]]] }),
  asds: sub({ name: 'ASDS 특수전 잠수정', nation: 'us', old: true, cost: 6, hp: 110, speed: 5.5, view: 400, sonar: 380, quiet: 0.24, len: 19.8, frog: 'seal', weapons: [], src: `${W}Advanced_SEAL_Delivery_System`,
    spec: [['배수량', '약 61 t'], ['길이 × 폭', '19.8 × 2.06 m'], ['속력', '8노트'], ['추진', '전기 모터 67마력'], ['승조원', '2명 + 특수부대']], note: '큰 잠수함 등에 업혀 가다 떨어져 나와 특수부대를 해변까지 데려다주던 잠수정. 무기는 없어요.', parts: [['h', '출입 구획', [0, 1.2, 0]], ['p', '추진기', [-9.6, 0, 0]]] }),
}
export const SPECIAL_ARMIES = { kr: ['sfkr', 'udt', 'intkr', 'g90', 'suvkr'], us: ['seal', 'beast', 'suvus'] }
export const SPECIAL_OLD = { kr: ['dolgorae'], us: ['asds'] }
export const ESCORT = { name: '귀빈 호송', kind: 'escort', sky: 'field', seed: 34, time: 720, start: 80, income: 1.6, foe: 0.42, zones: 3, nations: true, difficulty: 3,
  text: '길목 세 곳을 차례로 빼앗아 의전 차량을 끝까지 데려가세요. 차가 부서지면 져요.', tip: '차량은 우리가 차지한 길목까지만 스스로 가고, 맞으면 물러나요. 전차와 특전대로 다음 길목부터 여세요.' }
