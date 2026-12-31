// 비행 기종 자료: 길이·날개폭·무게·추력은 공개 제원, 속도 기준은 공개된 접근 속도를 바탕으로 한 게임용 값.
// 좌표는 기수 +x, 위 +y, 오른쪽 +z(m). nose/main의 d는 기수 끝에서 뒤로 잰 거리, h는 지면에서 동체 중심선까지 높이.
const KT = 0.514444

/** 보잉·에어버스. vref: 착륙 무게에서 접근 속도(kt), fbw: 비행제어 방식 */
const airliner = (o) => ({ cls: 'airliner', nMax: 2.5, nMin: 0, pMax: 15, spool: 3.2, kAlpha: 1.6, rate: 4, bankAP: 25, vsMax: 14, climb: 290, mach: 0.78, cd0: 0.0185, e: 0.8, mcr: 0.82, vmo: 340, mmo: 0.86, ceil: 41000, fl: 330, ...o })
const LINERS = {
  b738: airliner({ name: '보잉 737-800', maker: 'boeing', L: 39.5, span: 35.8, S: 125, mass: 62000, thrust: 2 * 117e3, vref: 138, nose: 4.1, main: 19.7, track: 5.7, h: 3.15, H: 12.55, mmo: 0.82, fbw: 'boeing', note: '세계에서 가장 많이 나는 단거리 여객기. 조종간을 직접 당기고 미는 손맛이 있어요.', spec: [['길이', '39.5 m'], ['날개폭', '35.8 m'], ['최대이륙중량', '79 t'], ['엔진', 'CFM56-7B 2기'], ['순항 속도', '마하 0.785']] }),
  b748: airliner({ name: '보잉 747-8', maker: 'boeing', L: 76.3, span: 68.4, S: 554, mass: 300000, thrust: 4 * 296e3, vref: 150, nose: 8.0, main: 37.6, track: 11, h: 5.7, H: 19.4, ceil: 43100, fbw: 'boeing', mach: 0.85, mcr: 0.87, mmo: 0.9, pMax: 13, kAlpha: 1.2, spool: 4, note: '앞쪽 2층이 솟은 하늘의 여왕. 엔진 네 개와 무거운 관성을 미리 계산해서 조종하세요.', spec: [['길이', '76.3 m'], ['높이', '19.4 m'], ['날개폭', '68.4 m'], ['최대이륙중량', '448 t'], ['엔진', 'GEnx-2B 4기'], ['순항 속도', '마하 0.855']] }),
  b77w: airliner({ name: '보잉 777-300ER', maker: 'boeing', L: 73.9, span: 64.8, S: 437, mass: 240000, thrust: 2 * 513e3, vref: 148, nose: 5.9, main: 37.1, track: 11, h: 5.7, H: 18.7, ceil: 43100, fbw: 'boeing', mach: 0.84, mcr: 0.86, mmo: 0.89, kAlpha: 1.3, spool: 4, note: '엔진 두 개로 태평양을 건너는 장거리 여객기. 엔진 하나가 737 동체만큼 굵어요.', spec: [['길이', '73.9 m'], ['날개폭', '64.8 m'], ['최대이륙중량', '351 t'], ['엔진', 'GE90-115B 2기'], ['순항 속도', '마하 0.84']] }),
  b789: airliner({ name: '보잉 787-9', maker: 'boeing', L: 62.8, span: 60.1, S: 377, mass: 185000, thrust: 2 * 316e3, vref: 142, nose: 5.6, main: 31.4, track: 9.8, h: 5.2, H: 17.02, ceil: 43100, fbw: 'boeing', mach: 0.85, mcr: 0.87, mmo: 0.9, kAlpha: 1.4, spool: 3.6, cd0: 0.017, note: '탄소섬유 동체와 위로 휘는 날개. 앞 유리 네 장으로 앞이 넓게 보여요.', spec: [['길이', '62.8 m'], ['날개폭', '60.1 m'], ['최대이륙중량', '259 t'], ['엔진', 'GEnx 또는 트렌트 1000 2기'], ['순항 속도', '마하 0.85']] }),
  a223: airliner({ name: '에어버스 A220-300', maker: 'airbus', L: 38.7, span: 35.1, S: 112, mass: 55000, thrust: 2 * 104e3, vref: 130, nose: 3.7, main: 18.9, track: 6.7, h: 3.2, H: 11.5, mmo: 0.82, fbw: 'airbus', note: '작고 조용한 신형 협동체. 사이드스틱으로 조종하고, 속도가 떨어져도 컴퓨터가 실속을 막아 줘요.', spec: [['길이', '38.7 m'], ['날개폭', '35.1 m'], ['최대이륙중량', '70.9 t'], ['엔진', 'PW1500G 2기'], ['순항 속도', '마하 0.78']] }),
  a20n: airliner({ name: '에어버스 A320neo', maker: 'airbus', L: 37.6, span: 35.8, S: 123, mass: 62000, thrust: 2 * 120e3, vref: 134, nose: 5.1, main: 17.7, track: 7.6, h: 3.6, H: 11.76, mmo: 0.82, ceil: 39800, fbw: 'airbus', note: '737의 맞수. 사이드스틱을 놓으면 그 자세를 그대로 지켜 줘요.', spec: [['길이', '37.6 m'], ['날개폭', '35.8 m'], ['최대이륙중량', '79 t'], ['엔진', 'LEAP-1A 또는 PW1100G 2기'], ['순항 속도', '마하 0.78']] }),
  a21n: airliner({ name: '에어버스 A321neo', maker: 'airbus', L: 44.5, span: 35.8, S: 125, mass: 74000, thrust: 2 * 143e3, vref: 142, nose: 5.1, main: 22.0, track: 7.6, h: 3.6, H: 11.76, mmo: 0.82, ceil: 39800, fbw: 'airbus', note: 'A320을 7m 늘린 기체. 꼬리가 길어서 이륙할 때 기수를 천천히 들어야 해요.', spec: [['길이', '44.5 m'], ['날개폭', '35.8 m'], ['최대이륙중량', '97 t'], ['엔진', 'LEAP-1A 또는 PW1100G 2기'], ['순항 속도', '마하 0.78']] }),
  a333: airliner({ name: '에어버스 A330-300', maker: 'airbus', L: 63.7, span: 60.3, S: 362, mass: 180000, thrust: 2 * 303e3, vref: 136, nose: 6.7, main: 32.1, track: 10.7, h: 5.2, H: 16.79, ceil: 41100, fbw: 'airbus', mach: 0.82, mcr: 0.85, kAlpha: 1.4, spool: 3.6, note: '중장거리 노선의 일꾼. 공군 공중급유기 KC-330의 바탕이 된 기체예요.', spec: [['길이', '63.7 m'], ['날개폭', '60.3 m'], ['최대이륙중량', '242 t'], ['엔진', '트렌트 700 등 2기'], ['순항 속도', '마하 0.82']] }),
  a359: airliner({ name: '에어버스 A350-900', maker: 'airbus', L: 66.8, span: 64.8, S: 442, mass: 200000, thrust: 2 * 374e3, vref: 140, nose: 5.0, main: 33.7, track: 10.6, h: 5.5, H: 17.05, ceil: 43100, fbw: 'airbus', mach: 0.85, mcr: 0.87, mmo: 0.89, kAlpha: 1.4, spool: 3.6, cd0: 0.017, note: '눈가의 검은 테와 휘어 올라간 날개 끝이 특징인 신형 장거리 기체.', spec: [['길이', '66.8 m'], ['날개폭', '64.8 m'], ['최대이륙중량', '283 t'], ['엔진', '트렌트 XWB 2기'], ['순항 속도', '마하 0.85']] }),
  a388: airliner({ name: '에어버스 A380-800', maker: 'airbus', L: 72.7, span: 79.8, S: 845, mass: 380000, thrust: 4 * 340e3, vref: 138, nose: 5.0, main: 36.9, track: 14.3, h: 6.2, H: 24.09, ceil: 43100, fbw: 'airbus', mach: 0.85, mcr: 0.87, mmo: 0.89, pMax: 13, kAlpha: 1.2, spool: 4, note: '전체가 2층인 세계에서 가장 큰 여객기. 크지만 접근 속도는 A320과 비슷해요.', spec: [['길이', '72.7 m'], ['날개폭', '79.8 m'], ['최대이륙중량', '575 t'], ['엔진', '트렌트 900 등 4기'], ['순항 속도', '마하 0.85']] }),
}

/** 민항기를 바탕으로 한 군용기와 수송기 */
const SUPPORT = {
  p8: { ...LINERS.b738, name: 'P-8A 포세이돈', cls: 'mil', maker: 'boeing', base: 'b738', nation: 'us', S: 128, span: 37.64, H: 12.83, thrust: 2 * 121e3, mass: 70000, vref: 145, bankAP: 30, note: '737을 바탕으로 만든 해상초계기. 우리 해군도 여섯 대를 들여왔어요.', spec: [['길이', '39.5 m'], ['날개폭', '37.6 m'], ['최대이륙중량', '85.8 t'], ['엔진', 'CFM56-7B 2기'], ['임무', '대잠·대함·정찰']] },
  e737: { ...LINERS.b738, name: 'E-737 피스아이', cls: 'mil', maker: 'boeing', base: 'b738', nation: 'kr', L: 33.6, thrust: 2 * 121e3, nose: 4.1, main: 16.7, mass: 62000, vref: 136, cd0: 0.022, note: '등에 위상배열 레이더를 얹은 공군의 공중조기경보통제기.', spec: [['길이', '33.6 m'], ['날개폭', '35.8 m'], ['최대이륙중량', '77.6 t'], ['엔진', 'CFM56-7B 2기'], ['임무', '공중조기경보통제']] },
  kc330: { ...LINERS.a333, name: 'KC-330 시그너스', cls: 'mil', maker: 'airbus', base: 'a333', nation: 'kr', L: 58.8, H: 17.39, nose: 6.7, main: 28.9, note: 'A330을 바탕으로 만든 공군의 공중급유 수송기.', spec: [['길이', '58.8 m'], ['날개폭', '60.3 m'], ['최대이륙중량', '233 t'], ['엔진', '트렌트 700 2기'], ['임무', '공중급유·수송']] },
  c130: airliner({ name: 'C-130J-30 슈퍼 허큘리스', cls: 'mil', prop: true, L: 34.4, span: 40.4, S: 162, mass: 58000, thrust: 4 * 95e3, power: 4 * 3.46e6, vref: 122, nose: 5.2, main: 15.2, track: 4.3, h: 2.4, H: 11.84, fbw: 'boeing', nMax: 3, pMax: 25, mach: 0.55, mcr: 0.62, mmo: 0.64, climb: 180, vmo: 250, cd0: 0.026, spool: 1.6, fl: 220, ceil: 28000, vsMax: 10, nation: 'kr', note: '프로펠러 네 개로 짧은 활주로에서도 뜨는 전술 수송기. 우리 공군은 동체를 늘린 J-30형을 써요.', spec: [['길이', '34.4 m'], ['날개폭', '40.4 m'], ['최대이륙중량', '74 t'], ['엔진', 'AE 2100 터보프롭 4기'], ['순항 속도', '644 km/h']] }),
  c17: airliner({ name: 'C-17 글로브마스터 III', cls: 'mil', L: 53, span: 51.7, S: 353, mass: 190000, thrust: 4 * 180e3, vref: 125, nose: 7.6, main: 26.2, track: 8.6, h: 3.7, H: 16.79, ceil: 45000, fbw: 'boeing', mach: 0.74, mcr: 0.8, cd0: 0.023, nation: 'us', note: '전차를 싣고 대양을 건너는 대형 수송기. 날개가 동체 위에 붙어 있어요.', spec: [['길이', '53 m'], ['날개폭', '51.7 m'], ['최대이륙중량', '265 t'], ['엔진', 'F117 4기'], ['순항 속도', '마하 0.74']] }),
}

/** 전투기: 모델은 본체 게임의 air.js 것을 그대로 쓴다 */
const jet = (o) => ({ cls: 'mil', ext: true, nMax: 9, nMin: -3, pMax: 220, spool: 1.1, kAlpha: 5, rate: 12, bankAP: 45, vsMax: 60, climb: 350, mach: 0.86, cd0: 0.019, e: 0.75, mcr: 0.92, vmo: 750, mmo: 1.8, ceil: 50000, fl: 300, fbw: 'fighter', ...o })
const F = {
  kf21: jet({ L: 16.9, span: 11.2, S: 46.5, mass: 17200, thrust: 2 * 58e3, ab: 2 * 98e3, vref: 140, nose: 4.7, main: 10.3, track: 2.9, h: 2.05 }),
  f35: jet({ L: 15.67, span: 10.7, S: 42.7, mass: 18500, thrust: 125e3, ab: 191e3, vref: 145, nose: 4.2, main: 9.6, track: 2.8, h: 2.1, mmo: 1.6 }),
  f22: jet({ L: 18.92, span: 13.56, S: 78, mass: 25000, thrust: 2 * 116e3, ab: 2 * 156e3, vref: 138, nose: 5.7, main: 11.8, track: 3.2, h: 2.05, mmo: 2.25, ceil: 65000 }),
  f16: jet({ L: 15.06, span: 9.96, S: 27.9, mass: 11500, thrust: 76e3, ab: 131e3, vref: 141, nose: 5.9, main: 9.5, track: 2.1, h: 1.95, mmo: 2.05 }),
  f15: jet({ L: 19.43, span: 13.05, S: 56.5, mass: 23000, thrust: 2 * 79e3, ab: 2 * 129e3, vref: 145, nose: 5.6, main: 11.2, track: 2.6, h: 2.25, mmo: 2.5, ceil: 60000 }),
  su57: jet({ L: 20.1, span: 14.1, S: 78.8, mass: 25000, thrust: 2 * 88e3, ab: 2 * 142e3, vref: 135, nose: 5.2, main: 11.8, track: 3.8, h: 2.1, mmo: 2, ceil: 65600 }),
  su35: jet({ L: 21.9, span: 15.3, S: 62, mass: 25300, thrust: 2 * 86e3, ab: 2 * 137e3, vref: 142, nose: 6.2, main: 12.2, track: 4.2, h: 2.35, mmo: 2.25, ceil: 59000 }),
  j20: jet({ L: 21.2, span: 13, S: 73, mass: 25000, thrust: 2 * 89e3, ab: 2 * 147e3, vref: 145, nose: 5.6, main: 13, track: 3.4, h: 2.15, mmo: 2, ceil: 65600 }),
  rafale: jet({ L: 15.27, span: 10.9, S: 45.7, mass: 15000, thrust: 2 * 50e3, ab: 2 * 75e3, vref: 125, nose: 4.6, main: 8.8, track: 2.7, h: 2.0, ceil: 51900 }),
  typhoon: jet({ L: 15.96, span: 10.95, S: 51.2, mass: 16000, thrust: 2 * 60e3, ab: 2 * 90e3, vref: 130, nose: 4.8, main: 9.6, track: 3.8, h: 2.05, mmo: 2, ceil: 55000 }),
  a10: jet({ L: 16.26, span: 17.5, S: 47, mass: 16000, thrust: 2 * 40e3, vref: 125, nose: 3.4, main: 7.9, track: 5.3, h: 2.0, nMax: 6, pMax: 90, mach: 0.5, mcr: 0.6, mmo: 0.7, vmo: 420, climb: 220, cd0: 0.03, vsMax: 18, spool: 2.5, fl: 180, ceil: 45000 }),
  b2: jet({ L: 21, span: 52.4, S: 478, mass: 115000, thrust: 4 * 77e3, vref: 140, nose: 4.4, main: 11, track: 7.2, h: 2.5, nMax: 2.5, nMin: 0, pMax: 25, mach: 0.8, mcr: 0.84, mmo: 0.88, vmo: 380, climb: 290, cd0: 0.012, vsMax: 14, kAlpha: 2, rate: 5, spool: 3, bankAP: 30 }),
  mq9: jet({ L: 11, span: 20, S: 24, mass: 3800, thrust: 9e3, power: 0.67e6, vref: 85, prop: true, nose: 2, main: 5.9, track: 2.2, h: 1.55, nMax: 3, nMin: 0, pMax: 40, mach: 0.3, mcr: 0.5, mmo: 0.45, vmo: 210, climb: 115, cd0: 0.028, vsMax: 6, kAlpha: 2.5, rate: 6, spool: 1.6, bankAP: 30, fl: 150, ceil: 50000 }),
  ah64: { cls: 'mil', ext: true, heli: true, L: 15.06, span: 14.6, mass: 8000, vne: 81, cruise: 73.6, nose: 14.2, main: 5.2, track: 2.2, h: 1.79, pMax: 60, fl: 30, ceil: 20000 },
  ch47: { name: 'CH-47F 치누크', cls: 'mil', ext: true, heli: true, L: 15.46, span: 18.3, mass: 16500, vne: 87, cruise: 80.8, nose: 5.3, main: 12.35, cgd: 8.6, track: 3.0, h: 1.8, pMax: 45, fl: 30, ceil: 20000, note: '회전날개 두 개가 앞뒤로 반대로 돌아 꼬리 회전날개가 필요 없어요. 병력 33명이나 화물 10톤을 옮겨요.', spec: [['동체 길이', '15.5 m'], ['회전날개 지름', '18.3 m, 2개'], ['최대이륙중량', '22.7 t'], ['엔진', 'T55 2기'], ['최고 속도', '315 km/h'], ['병력', '33명']] },
  uh60: { name: 'UH-60 블랙호크', cls: 'mil', ext: true, heli: true, L: 15.26, span: 16.36, mass: 7300, vne: 82, cruise: 78, nose: 12.85, main: 3.75, cgd: 4.95, track: 2.9, h: 1.32, pMax: 60, fl: 30, ceil: 19000, note: '무장 병력 11명을 태우는 기동헬기. 낮고 납작한 동체라 수송기에도 실려요.', spec: [['동체 길이', '15.3 m'], ['회전날개 지름', '16.4 m'], ['최대이륙중량', '10 t'], ['엔진', 'T700 2기'], ['최고 속도', '294 km/h'], ['병력', '11명']] },
  kuh: { name: 'KUH-1 수리온', cls: 'mil', ext: true, heli: true, L: 15.09, span: 15.8, mass: 7200, vne: 80, cruise: 72, nose: 1.93, main: 6.27, cgd: 4.75, track: 2.8, h: 1.57, pMax: 60, fl: 30, ceil: 15000, note: '우리나라가 처음으로 개발한 기동헬기. 병력 9명을 태우고 산악 지형에서도 제자리 비행을 해요.', spec: [['동체 길이', '15.1 m'], ['회전날개 지름', '15.8 m'], ['최대이륙중량', '8.7 t'], ['엔진', 'T700(국내 생산) 2기'], ['병력', '9명']] },
  ka52: { cls: 'mil', ext: true, heli: true, L: 14.2, span: 14.5, mass: 9000, vne: 87.5, cruise: 75, nose: 2.8, main: 7.6, track: 2.6, h: 1.9, pMax: 60, fl: 30, ceil: 18000 },
}
// F-15 계열: E·K는 막음 연료탱크를 단 무거운 기체, J는 가벼운 단좌 요격형. K 앞 물량은 F110-GE-129, 뒤 물량은 F100-229 엔진
F.f15ex = jet({ ...F.f15, mass: 23500, thrust: 2 * 76e3, ab: 2 * 131e3 })
F.f15se = jet({ ...F.f15, mass: 21500, vref: 140 })
F.f15k = jet({ ...F.f15, mass: 23600, thrust: 2 * 76e3, ab: 2 * 131e3 })
F.f15j = jet({ ...F.f15, mass: 19600, vref: 134, thrust: 2 * 78e3, ab: 2 * 111e3, ceil: 65600 })

export const CRAFT = { ...LINERS, ...SUPPORT, ...F }
export const LINER_IDS = Object.keys(LINERS), SUPPORT_IDS = Object.keys(SUPPORT)

/** 파생 값: 양력계수, 이착륙 속도, 바퀴 위치 */
for (const [id, c] of Object.entries(CRAFT)) {
  c.id = id
  const x = (d) => c.L / 2 - d
  // 무게중심은 주륜 조금 앞(공중에서도 땅에서도 자연스럽게 앉는 자리)
  const wb = c.heli ? Math.abs(c.main - c.nose) : c.main - c.nose
  c.cg = c.cgd ? x(c.cgd) : x(c.main) + wb * 0.09 * (c.heli && c.nose > c.main ? -1 : 1)
  c.pts = [[x(c.nose) - c.cg, -c.h, 0], [x(c.main) - c.cg, -c.h, -c.track / 2], [x(c.main) - c.cg, -c.h, c.track / 2]]
  c.wb = wb
  { const n = c.cgd ? Math.abs(c.main - c.cgd) / wb : 0.09; c.share = [n, (1 - n) / 2, (1 - n) / 2] }
  c.ky2 = (0.2 * c.L) ** 2; c.kx2 = (0.17 * c.span) ** 2; c.kz2 = (0.24 * c.L) ** 2
  if (c.heli) continue
  const q = 0.5 * 1.225 * (c.vref * KT / 1.23) ** 2
  c.ar = c.span ** 2 / c.S
  c.cla = c.id === 'b2' ? 4.4 : (2 * Math.PI * c.ar) / (2 + Math.sqrt(4 + c.ar ** 2)) * 1.02
  const full = c.mass * 9.81 / (q * c.S)
  const swept = c.fbw === 'fighter' && !c.prop && c.id !== 'a10' && c.id !== 'b2'
  c.clMax = [swept ? full * 0.92 : full * 0.6, swept ? full * 0.96 : full * 0.84, full] // 순항, 이륙, 착륙 플랩
  c.cl0 = [swept ? 0.03 : 0.2, swept ? full * 0.2 : Math.min(1.0, full * 0.32), swept ? full * 0.34 : full * 0.46]
  c.k = 1 / (Math.PI * c.ar * c.e)
  const vs = (cl) => Math.sqrt(2 * c.mass * 9.81 / (1.225 * c.S * cl)) / KT
  c.vs = c.clMax.map(vs)
  c.vr = Math.round(c.vs[1] * 1.1); c.v2 = Math.round(c.vs[1] * 1.22); c.vclean = Math.round(c.vs[0] * (swept ? 1.45 : 1.28))
  c.flapNames = swept || c.fbw === 'fighter' ? ['올림', '이륙', '착륙'] : c.maker === 'airbus' ? ['0', '2', 'FULL'] : ['0', '5', '30']
}
/** 제원 출처: 위키백과 영문판 각 항목(2026-12-31 확인) */
const W = 'https://en.wikipedia.org/wiki/', PAGE = { b738: 'Boeing_737_Next_Generation', b748: 'Boeing_747-8', b77w: 'Boeing_777', b789: 'Boeing_787_Dreamliner', a223: 'Airbus_A220', a20n: 'Airbus_A320neo_family', a21n: 'Airbus_A320neo_family', a333: 'Airbus_A330', a359: 'Airbus_A350', a388: 'Airbus_A380', p8: 'Boeing_P-8_Poseidon', e737: 'Boeing_E-7_Wedgetail', kc330: 'Airbus_A330_MRTT', c130: 'Lockheed_Martin_C-130J_Super_Hercules', c17: 'Boeing_C-17_Globemaster_III', ch47: 'Boeing_CH-47_Chinook', uh60: 'Sikorsky_UH-60_Black_Hawk', kuh: 'KAI_KUH-1_Surion' }
export const srcOf = (c) => (PAGE[c.id] ? W + PAGE[c.id] : null)
export { KT }
