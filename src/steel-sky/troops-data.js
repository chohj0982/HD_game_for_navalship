// 보병 분대와 수송헬기 자료. 제원은 위키백과 영문판 각 소총·헬기 항목의 정보상자(2026-12-31 확인).
// 분대 인원·사거리·명중률은 게임용 단순화이며 실제 편제나 교전 거리가 아니다.
import { HELI_CAMO } from './flight/heli-camo.js'

const W = 'https://en.wikipedia.org/wiki/'
const w = (name, kind, t, range, dmg, ap, reload, o = {}) => ({ name, kind, t, range, dmg, ap, reload, acc: 0.8, salvo: 1, gap: 0.2, splash: 0, ammo: 40, speed: 420, min: 0, ...o })
const cam = (mode, c, scale) => ({ mode, c, scale, dust: 0.12, panel: 0, cell: 0.017 })

/** 한 분대: [이름, 나라, 위장, 소총, 기관총, 대전차, 휴대용 방공, 그 밖] */
const squad = (name, nation, camo, gun, mg, at, sam, o) => ({
  dom: 'land', cls: 'inf', name, nation, camo, cost: 3, hp: 84, armor: [4, 4, 4], speed: 7.5, view: 440, capture: 2, stealth: 0.9, men: 8, kit: o.kit,
  weapons: [
    w(gun, 'gun', 'G', 235, 2.1, 4, 1.5, { salvo: 7, gap: 0.12, acc: 0.42, ammo: 1200, speed: 800 }),
    w(mg, 'gun', 'G', 300, 2.6, 5, 1.7, { salvo: 8, gap: 0.08, acc: 0.36, ammo: 1000, speed: 820 }),
    w(at, 'atgm', 'G', 470, 125, 112, 17, { acc: 0.84, ammo: 3, speed: 180, min: 40 }),
    w(sam, 'aam', 'A', 430, 92, 50, 16, { acc: 0.6, ammo: 2, speed: 380, est: true }),
  ],
  src: o.src, spec: [...o.spec, ['분대 기관총', mg], ['대전차', at], ['휴대용 방공', sam]], note: o.note,
  parts: [['r', gun, [0.75, 1.42, 0.12]], ['h', '방탄모', [0.05, 1.82, 0.02]], ['v', '방탄조끼와 탄입대', [0.2, 1.25, -0.05]], ['a', at.split(' ')[0], o.kit.at === 'tripod' ? [0.7, 0.62, 2.35] : [0.5, 1.12, 2.4]]],
})

export const TROOPS = {
  infkr: squad('육군 보병 분대', 'kr', cam('digital', [0x77765f, 0x565745, 0x2f2f28, 0x988a69], 7.56), 'K2C1 소총', 'K15 기관총', '현궁 대전차미사일', '신궁 휴대용 대공미사일', {
    kit: { gun: 'k2c1', at: 'tripod', boot: 0x5b4934, vest: 0x9d9a86, helmet: 'cover' }, src: `${W}Daewoo_Precision_Industries_K2`,
    spec: [['소총', 'K2C1'], ['구경', '5.56×45mm'], ['소총 길이', '1,014 mm (개머리판 폈을 때)'], ['총열', '465 mm'], ['무게', '3.6 kg (탄창 빼고)'], ['발사 속도', '분당 700~900발']],
    note: 'K2의 개량형 K2C1을 들어요. 총열덮개에 레일이 있어 조준경과 손잡이를 달 수 있어요.' }),
  markr: squad('해병대 보병 분대', 'kr', cam('digital', [0x75704f, 0x4d5638, 0x2a2c20, 0x8f7b55], 6.12), 'K2 소총', 'K3 기관총', '현궁 대전차미사일', '신궁 휴대용 대공미사일', {
    kit: { gun: 'k2', at: 'tripod', boot: 0x5b4934, vest: 0x8f8a6c, helmet: 'cover', pack: 1.15 }, src: `${W}Daewoo_Precision_Industries_K2`,
    spec: [['소총', 'K2'], ['구경', '5.56×45mm'], ['소총 길이', '980 mm (접으면 730 mm)'], ['총열', '465 mm'], ['무게', '3.4 kg (탄창 빼고)'], ['발사 속도', '분당 700~900발']],
    note: 'KAAV와 상륙정, 헬기로 바다에서 뭍으로 들어가는 부대. 해변 거점을 맡기 좋아요.' }),
  infus: squad('미 육군 보병 분대', 'us', cam('blob', [0x8f8462, 0x6a6a48, 0x54422f], 9), 'M4A1 카빈', 'M249 기관총', '재블린 대전차미사일', '스팅어 휴대용 대공미사일', {
    kit: { gun: 'm4', at: 'shoulder', boot: 0x86704e, vest: 0xb8ab8c, helmet: 'cover' }, src: `${W}M4_carbine`,
    spec: [['소총', 'M4 계열'], ['구경', '5.56×45mm'], ['소총 길이', '838 mm (개머리판 폈을 때)'], ['총열', '368 mm'], ['무게', '2.92 kg (빈 총)'], ['발사 속도', '분당 700~970발']],
    note: '짧은 총열과 늘어나는 개머리판 덕분에 차량과 헬기에서 다루기 쉬워요.' }),
  marus: squad('미 해병대 분대', 'us', cam('digital', [0x59603f, 0x6f5c40, 0x282a20, 0x8d8662], 6.48), 'M27 소총', 'M240 기관총', '재블린 대전차미사일', '스팅어 휴대용 대공미사일', {
    kit: { gun: 'm27', at: 'shoulder', boot: 0x86704e, vest: 0xa28e68, helmet: 'cover', can: true }, src: `${W}M27_Infantry_Automatic_Rifle`,
    spec: [['소총', 'M27 IAR'], ['구경', '5.56×45mm'], ['소총 길이', '840~940 mm'], ['총열', '419 mm'], ['무게', '3.6 kg (빈 총)'], ['발사 속도', '분당 700~900발']],
    note: 'HK416을 바탕으로 만든 총을 들고, 끝에 소음기를 달기도 해요.' }),
  infde: squad('독일 연방군 보병 분대', 'de', cam('blob', [0x6d7250, 0x4a3a28, 0x23281c], 16.2), 'G36 소총', 'MG5 기관총', '스파이크 LR 대전차미사일', '스팅어 휴대용 대공미사일', {
    kit: { gun: 'g36', at: 'tripod', boot: 0x241f1b, vest: 0x8c8f70, helmet: 'cover' }, src: `${W}Heckler_%26_Koch_G36`,
    spec: [['소총', 'G36'], ['구경', '5.56×45mm'], ['소총 길이', '999 mm (접으면 758 mm)'], ['총열', '480 mm'], ['무게', '3.63 kg'], ['발사 속도', '분당 750발']],
    note: '반투명 탄창과 손잡이에 들어간 조준경이 특징이에요. 점무늬 위장복은 플렉타른이라고 불러요.' }),
  inffr: squad('프랑스 육군 보병 분대', 'fr', cam('blob', [0x8a8059, 0x5a5f3f, 0x4a3826], 6.48), 'HK416F 소총', 'FN 미니미 기관총', '아케론 MP 대전차미사일', '미스트랄 대공미사일', {
    kit: { gun: 'hk416', at: 'tripod', boot: 0x5f4a33, vest: 0xa09a78, helmet: 'cover' }, src: `${W}Heckler_%26_Koch_HK416`,
    spec: [['소총', 'HK416 계열'], ['구경', '5.56×45mm'], ['소총 길이', '709~1,030 mm (A5, 총열에 따라)'], ['총열', '280~510 mm'], ['무게', '3.12~3.85 kg (A5, 탄창 빼고)'], ['발사 속도', '분당 850발']],
    note: '가스 피스톤으로 움직여 오래 쏴도 약실이 덜 더러워지는 총이에요.' }),
  infjp: squad('육상자위대 보통과 분대', 'jp', cam('blob', [0x5f6b45, 0x7a6242, 0x2b3022], 14.4), '20식 소총', '미니미 기관총', '01식 경대전차유도탄', '91식 휴대지대공유도탄', {
    kit: { gun: 'h20', at: 'shoulder', boot: 0x231f1c, vest: 0x8f9570, helmet: 'cover' }, src: `${W}Howa_Type_20`,
    spec: [['소총', '호와 20식'], ['구경', '5.56×45mm'], ['소총 길이', '780~850 mm'], ['총열', '330 mm'], ['무게', '3.5 kg'], ['발사 속도', '분당 650~850발']],
    note: '바닷물에 젖어도 잘 견디도록 만든 짧은 소총이에요.' }),
  infil: squad('이스라엘 보병 분대', 'il', cam('plain', [0x6b6b48], 1.8), 'X95 소총', '네게브 기관총', '스파이크 대전차미사일', '스팅어 휴대용 대공미사일', {
    kit: { gun: 'x95', at: 'tripod', boot: 0x54402c, vest: 0xc2c0a0, helmet: 'net' }, src: `${W}IWI_Tavor_X95`,
    spec: [['소총', 'X95 (마이크로 타보르)'], ['구경', '5.56×45mm'], ['소총 길이', '580~714 mm'], ['총열', '330~419 mm'], ['무게', '3.3~3.62 kg'], ['발사 속도', '분당 750~950발']],
    note: '탄창이 손잡이 뒤에 있는 불펍 소총. 총은 짧지만 총열은 그대로 길어요. 헐렁한 방탄모 덮개가 눈에 띄어요.' }),
  infru: squad('러시아 보병 분대', 'ru', cam('digital', [0x5d6844, 0x3c4a30, 0x231f19, 0x7a7452], 7.92), 'AK-12 소총', 'PKP 기관총', '코넷 대전차미사일', '베르바 휴대용 대공미사일', {
    kit: { gun: 'ak12', at: 'tripod', boot: 0x1f1c19, vest: 0x8c9270, helmet: 'cover' }, src: `${W}AK-12`,
    spec: [['소총', 'AK-12'], ['구경', '5.45×39mm'], ['소총 길이', '922 mm (접으면 688 mm)'], ['총열', '415 mm'], ['무게', '3.7 kg (빈 총)'], ['발사 속도', '분당 700발']],
    note: '휘어진 탄창은 AK 계열 그대로, 위쪽에 긴 레일을 얹어 조준경을 달아요.' }),
  infkp: squad('북한 보병 분대', 'kp', cam('blob', [0x6a6a48, 0x8a7a54, 0x3a3b28], 12), '88식 보총', '73식 기관총', '불새 대전차미사일', '휴대용 대공미사일', {
    kit: { gun: 't88', at: 'tripod', boot: 0x241f1b, vest: 0x5c5a3c, helmet: 'bare' }, src: `${W}Type_88_assault_rifle`,
    spec: [['소총', '88식 보총'], ['구경', '5.45×39mm'], ['바탕', 'AK-74 계열'], ['탄창', '휘어진 탄창 (일부 부대는 원통형 대용량 탄창)']],
    note: 'AK-74를 바탕으로 북한에서 만든 소총을 들어요. 길이와 무게는 공개 자료에 없어 모델은 AK-74 비례로 만들었어요.' }),
  infcn: squad('중국 육군 보병 분대', 'cn', cam('digital', [0x6f7450, 0x4a4f38, 0x2f2a20, 0x958c68], 9), 'QBZ-191 소총', 'QJB-95 기관총', '훙젠-12 대전차미사일', 'QW-2 휴대용 대공미사일', {
    kit: { gun: 'q191', at: 'shoulder', boot: 0x4e3f2d, vest: 0x9a9a78, helmet: 'cover' }, src: `${W}QBZ-191`,
    spec: [['소총', 'QBZ-191'], ['구경', '5.8×42mm'], ['총열', '368 mm'], ['무게', '3.1 kg (빈 탄창 포함)'], ['발사 속도', '분당 750발']],
    note: '불펍이던 QBZ-95를 대신하는 총이에요. 탄창이 다시 손잡이 앞으로 왔어요.' }),
}

const lift = (o) => ({ dom: 'air', cls: 'thel', alt: 34, turn: 0.9, view: 480, radar: 0, stealth: 0.95, weapons: [w('문 기관총', 'gun', 'G', 250, 2.6, 6, 1.4, { salvo: 9, gap: 0.07, acc: 0.34, ammo: 1200, speed: 800 })], ...o })
export const LIFT = {
  uh60: lift({ name: 'UH-60 블랙호크', nation: 'us', camo: HELI_CAMO.uh60, cost: 8, hp: 110, speed: 40, lift: 1, sit: 2.1, src: `${W}Sikorsky_UH-60_Black_Hawk`,
    spec: [['역할', '중형 수송헬기'], ['회전날개 지름', '16.36 m'], ['태우는 인원', '무장 병력 11명'], ['엔진', 'T700 터보샤프트 2기'], ['최고속도', '294 km/h']],
    note: '한 개 분대를 태우고 언덕을 넘어 거점 바로 옆에 내려놓아요. 방공이 살아 있으면 위험해요.', parts: [['r', '네 날 회전날개', [0, 3.6, 0]], ['d', '미닫이 문', [0.3, 1.5, 1.3]], ['t', '기울어진 꼬리 회전날개', [-9, 3.6, 0.4]]] }),
  kuh: lift({ name: 'KUH-1 수리온', nation: 'kr', camo: HELI_CAMO.kuh, cost: 8, hp: 110, speed: 38, lift: 1, sit: 2.5, src: `${W}KAI_KUH-1_Surion`,
    spec: [['역할', '국산 기동헬기'], ['만든 곳', '한국항공우주산업(KAI)'], ['전장(회전날개 포함)', '19 m'], ['최고속도', '270~283 km/h'], ['태우는 인원', '무장 병력 9명'], ['엔진', 'T700 계열 터보샤프트 2기']],
    note: '산이 많은 우리 지형에 맞춘 국산 헬기. 해병대가 쓰는 마린온도 이 헬기에서 나왔어요.', parts: [['r', '네 날 회전날개', [0, 3.6, 0]], ['d', '미닫이 문', [0.3, 1.5, 1.3]], ['t', '꼬리 회전날개', [-8.5, 3.6, -0.4]]] }),
  ch47: lift({ name: 'CH-47 치누크', nation: 'us', camo: HELI_CAMO.ch47, cost: 13, hp: 165, speed: 41, turn: 0.75, lift: 3, sit: 2.8, src: `${W}Boeing_CH-47_Chinook`,
    spec: [['역할', '대형 수송헬기'], ['회전날개 지름', '18 m, 두 개'], ['태우는 인원', '병력 33~55명'], ['엔진', 'T55 터보샤프트 2기'], ['최고속도', '310 km/h']],
    note: '앞뒤 회전날개가 반대로 돌아 꼬리 날개가 없어요. 세 개 분대를 한 번에 내려 주지만 크고 눈에 잘 띄어요.', parts: [['f', '앞 회전날개', [6, 4.6, 0]], ['a', '뒤 회전날개', [-5.8, 5.8, 0]], ['d', '뒤쪽 경사문', [-7.6, 1.4, 0]]] }),
}
