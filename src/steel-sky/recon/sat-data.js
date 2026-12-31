// 군사·정찰·항법 위성 자료. 공개된 궤도와 크기만 쓴다(위키백과 영문판, 미 우주군 자료표, 유용원·뉴스 보도, 2026-12-31 확인).
// guess: true는 정부가 밝히지 않은 값이나 겉모습을 공개 개념도·관측 보도에서 어림했다는 뜻이다. 지금 어디쯤 있는지(위상)는 모두 게임용 가상 값이다.
// 궤도: hp 근지점 고도(km), ha 원지점 고도(km), inc 경사각(도), geo 정지궤도 경도, n 위성 수, planes 궤도면 수
const W = 'https://en.wikipedia.org/wiki/'
export const KIND = {
  eo: { name: '광학 정찰', color: '#ffd166', tip: '큰 망원경으로 사진을 찍어요. 선명하지만 구름이 끼거나 밤이면 잘 안 보여요.' },
  sar: { name: '레이더 정찰', color: '#4cc9f0', tip: '전파를 쏘아 돌아온 메아리로 그림을 그려요. 구름과 밤을 가리지 않아요.' },
  ew: { name: '미사일 조기경보', color: '#ff6b6b', tip: '아주 높은 곳에서 로켓 불꽃의 열을 지켜보다가 발사되면 바로 알려요.' },
  nav: { name: '위성 항법', color: '#80ed99', tip: '정확한 시계 신호를 보내요. 네 대만 보이면 내 위치를 알 수 있어요.' },
  com: { name: '군 통신', color: '#c792ea', tip: '멀리 떨어진 부대와 배, 비행기를 이어 주는 하늘의 중계소예요.' },
  plane: { name: '무인 우주비행체', color: '#f4a261', tip: '로켓으로 올라가 몇 달에서 몇 년을 돌다가 비행기처럼 활주로에 내려요.' },
}
const eo = 'eo', sar = 'sar'
export const SATS = {
  k425eo: { name: '425 위성 1호기', nation: 'kr', kind: eo, hp: 500, ha: 500, inc: 97.4, n: 1, planes: 1, guess: true, src: `${W}425_Project`,
    spec: [['임무', '광학·적외선 정찰'], ['발사', '2023년 12월 1일'], ['발사장', '미국 반덴버그 우주군기지'], ['발사체', '팰컨 9'], ['궤도', '약 500 km 태양동기 (추정)']], note: '우리 군의 첫 독자 정찰위성. 낮에는 광학, 밤에는 적외선으로 봐요. 자세한 모습은 비공개라 공개 개념도로 어림했어요.' },
  k425sar: { name: '425 위성 2~5호기', nation: 'kr', kind: sar, hp: 500, ha: 500, inc: 45, n: 4, planes: 4, guess: true, src: `${W}425_Project`,
    spec: [['임무', '합성개구레이더(SAR) 정찰'], ['발사', '2024년 4월 ~ 2025년 11월'], ['안테나', '지름 약 5 m, 접힌 날개 24장'], ['식별', '약 30 cm 물체'], ['궤도', '저궤도 (고도·경사각 추정)']], note: '꽃잎처럼 접어 둔 안테나를 우주에서 활짝 펴요. 5호기까지 모두 올라가 한반도를 자주 들여다봐요.' },
  kompsat3a: { name: '아리랑 3A호', nation: 'kr', kind: eo, hp: 528, ha: 528, inc: 97.5, n: 1, planes: 1, src: `${W}KOMPSAT-3A`,
    spec: [['임무', '지구 관측 (민간)'], ['발사', '2015년 3월 26일'], ['해상도', '흑백 0.55 m'], ['무게', '약 1,100 kg'], ['고도', '528 km']], note: '과학·재난·국토 관측에 쓰는 민간 위성. 적외선 카메라도 실려 있어 밤에도 뜨거운 곳을 찾아요.' },
  anasis2: { name: '아나시스 2호', nation: 'kr', kind: 'com', geo: 116.2, n: 1, src: `${W}ANASIS-II`,
    spec: [['임무', '군 전용 통신'], ['발사', '2020년 7월 20일'], ['바탕', '에어버스 유로스타 E3000'], ['무게', '5,000~6,000 kg'], ['위치', '동경 116.2도 정지궤도']], note: '우리 군의 첫 전용 통신위성. 지구와 같은 빠르기로 돌아서 늘 같은 하늘에 떠 있어요.' },
  kh11: { name: 'KH-11 키홀', nation: 'us', kind: eo, hp: 260, ha: 1000, inc: 97.9, n: 3, planes: 3, guess: true, src: `${W}KH-11_KENNEN`,
    spec: [['임무', '광학 정찰'], ['첫 발사', '1976년'], ['거울 지름', '약 2.4 m (추정)'], ['길이', '약 19.5 m (추정)'], ['궤도', '타원 저궤도 (관측 추정)']], note: '허블 우주망원경과 비슷한 큰 망원경이 지구를 내려다본다고 알려져 있어요. 겉모습은 공개되지 않아 허블을 바탕으로 어림했어요.' },
  lacrosse: { name: '라크로스(퇴역)', nation: 'us', kind: sar, hp: 700, ha: 700, inc: 57, n: 1, planes: 1, old: true, guess: true, src: `${W}Lacrosse_(satellite)`,
    spec: [['임무', '레이더 정찰'], ['발사', '1988~2005년, 5기'], ['상태', '모두 퇴역'], ['태양전지 폭', '약 45 m (추정)'], ['궤도', '경사각 57도·68도']], note: '구름을 뚫고 보는 큰 레이더 위성. 태양전지판을 펴면 축구장 폭에 가까워요.' },
  sbirs: { name: 'SBIRS 조기경보위성', nation: 'us', kind: 'ew', geo: 145, n: 4, spread: [145, 70, -20, -100], src: `${W}Space-Based_Infrared_System`,
    spec: [['임무', '미사일 발사 탐지'], ['발사', '2011~2022년, 정지궤도 6기'], ['바탕', 'A2100M'], ['감지기', '훑는 적외선 + 응시 적외선'], ['궤도', '정지궤도 약 35,786 km']], note: '미사일 불꽃의 열을 몇 초 만에 알아채 지상에 알려요. 위성 위치는 대략으로만 나타냈어요.' },
  gps3: { name: 'GPS III', nation: 'us', kind: 'nav', hp: 20180, ha: 20180, inc: 55, n: 24, planes: 6, src: `${W}GPS_Block_III`,
    spec: [['임무', '위성 항법'], ['첫 발사', '2018년 12월'], ['발사 무게', '3,681 kg'], ['전력', '4,480 W'], ['고도', '20,180 km, 하루 두 바퀴']], note: '휴대폰 지도가 쓰는 바로 그 신호예요. 여섯 궤도면에 나눠 돌아 어디서나 네 대 이상 보여요.' },
  aehf: { name: 'AEHF 통신위성', nation: 'us', kind: 'com', geo: -90, n: 3, spread: [-90, 40, 160], src: `${W}Advanced_Extremely_High_Frequency`,
    spec: [['임무', '보호 군 통신'], ['발사', '2010~2020년, 6기'], ['바탕', 'A2100'], ['무게', '약 6,168 kg'], ['궤도', '정지궤도']], note: '방해 전파에 강한 통신을 맡아요. 위성끼리도 직접 신호를 주고받아요.' },
  x37b: { name: 'X-37B', nation: 'us', kind: 'plane', hp: 330, ha: 400, inc: 43.5, n: 1, planes: 1, guess: true, src: `${W}Boeing_X-37`,
    spec: [['길이', '8.9 m'], ['날개폭', '4.5 m'], ['높이', '2.9 m'], ['무게', '4,990 kg'], ['최장 비행', '908일']], note: '사람 없이 우주에서 몇 년을 보내고 활주로에 스스로 내려앉는 작은 우주왕복선이에요. 궤도는 임무마다 달라요.' },
  kondor: { name: '콘도르-FKA', nation: 'ru', kind: sar, hp: 500, ha: 510, inc: 97.4, n: 2, planes: 2, src: `${W}Kondor_(satellite)`,
    spec: [['임무', '레이더 관측'], ['첫 발사', '2023년 5월'], ['안테나', '지름 약 6 m 그물'], ['무게', '약 1,100 kg'], ['고도', '약 500 km']], note: '그물로 짠 큰 접시 안테나를 우산처럼 펼쳐 써요.' },
  eks: { name: 'EKS 툰드라', nation: 'ru', kind: 'ew', hp: 1600, ha: 38550, inc: 63.8, n: 4, planes: 4, guess: true, src: `${W}EKS_(satellite_system)`,
    spec: [['임무', '미사일 발사 탐지'], ['첫 발사', '2015년 11월'], ['궤도', '길쭉한 몰니야 궤도'], ['한 바퀴', '약 12시간'], ['겉모습', '공개 개념도로 추정']], note: '지구에서 멀 때는 천천히, 가까울 때는 쏜살같이 지나가요. 그래서 북쪽 하늘에 오래 머물러요.' },
  glonass: { name: 'GLONASS-K', nation: 'ru', kind: 'nav', hp: 19130, ha: 19130, inc: 64.8, n: 24, planes: 3, src: `${W}GLONASS-K`,
    spec: [['임무', '위성 항법'], ['첫 발사', '2011년 2월'], ['전력', '1,600 W'], ['고도', '19,130 km'], ['한 바퀴', '11시간 15분']], note: '경사각이 커서 북쪽 나라에서 신호가 더 잘 잡혀요.' },
  gaofen3: { name: '가오펀 3호', nation: 'cn', kind: sar, hp: 755, ha: 755, inc: 98.4, n: 3, planes: 3, src: `${W}Gaofen`,
    spec: [['임무', '레이더 지구 관측'], ['첫 발사', '2016년 8월'], ['해상도', '최고 1 m'], ['무게', '2,779 kg'], ['고도', '755 km']], note: '길게 펼친 판 안테나로 바다와 땅을 훑는 레이더 위성이에요.' },
  beidou3: { name: '베이더우 3호', nation: 'cn', kind: 'nav', hp: 21528, ha: 21528, inc: 55, n: 24, planes: 3, src: `${W}BeiDou`,
    spec: [['임무', '위성 항법'], ['완성', '2020년 6월'], ['중궤도 위성', '24기'], ['고도', '21,528 km'], ['추가', '정지·경사 궤도 위성도 함께 운용']], note: '짧은 글을 위성으로 보낼 수 있는 기능도 있어요.' },
  igs: { name: 'IGS 정보수집위성', nation: 'jp', kind: eo, hp: 490, ha: 490, inc: 97.4, n: 3, planes: 3, guess: true, src: `${W}Information_Gathering_Satellite`,
    spec: [['임무', '광학·레이더 정찰'], ['첫 발사', '2003년 3월'], ['운용', '내각위성정보센터'], ['궤도', '약 490 km (관측 추정)'], ['겉모습', '비공개, 추정']], note: '안보와 재난 대응에 함께 쓰는 일본 정부의 위성이에요.' },
  qzss: { name: '미치비키(QZSS)', nation: 'jp', kind: 'nav', hp: 32600, ha: 39000, inc: 41, n: 3, planes: 3, argp: 270, src: `${W}Quasi-Zenith_Satellite_System`,
    spec: [['임무', '위성 항법 보강'], ['첫 발사', '2010년 9월'], ['궤도', '준천정궤도'], ['한 바퀴', '23시간 56분'], ['땅에 그린 길', '비대칭 8자']], note: '일본 하늘 높은 곳에 오래 머물도록 땅 위에 8자를 그리며 돌아요.' },
  cso: { name: 'CSO', nation: 'fr', kind: eo, hp: 800, ha: 800, inc: 98.6, n: 3, planes: 3, src: `${W}Composante_Spatiale_Optique`,
    spec: [['임무', '광학 정찰'], ['발사', '2018·2020·2025년'], ['무게', '약 3,565 kg'], ['고도', '800 km (2호는 480 km)'], ['제작', '에어버스·탈레스 알레니아']], note: '몸을 재빨리 돌려 여러 곳을 잇달아 찍는 프랑스의 정찰위성이에요.' },
  sarlupe: { name: 'SAR-루페', nation: 'de', kind: sar, hp: 500, ha: 500, inc: 98.2, n: 5, planes: 3, src: `${W}SAR-Lupe`,
    spec: [['임무', '레이더 정찰'], ['발사', '2006~2008년, 5기'], ['무게', '770 kg'], ['안테나', '3 m 접시'], ['뒤를 잇는 위성', 'SARah']], note: '접시 안테나를 고정해 두고 위성 몸 전체를 돌려 땅을 겨눠요.' },
  galileo: { name: '갈릴레오', nation: 'eu', kind: 'nav', hp: 23222, ha: 23222, inc: 56, n: 24, planes: 3, src: `${W}Galileo_(satellite_navigation)`,
    spec: [['임무', '위성 항법 (민간 운영)'], ['첫 발사', '2011년 10월'], ['무게', '약 733 kg'], ['고도', '23,222 km'], ['한 바퀴', '14시간 5분']], note: '유럽이 만든 항법 위성. 군이 아니라 민간이 운영해요.' },
  ofek: { name: '오페크', nation: 'il', kind: sar, hp: 350, ha: 600, inc: 142, n: 2, planes: 2, guess: true, src: `${W}Ofeq`,
    spec: [['임무', '정찰'], ['첫 발사', '1988년'], ['발사체', '샤비트'], ['경사각', '약 142도 (서쪽으로 발사)'], ['겉모습', '공개 사진으로 추정']], note: '다른 나라 위로 로켓이 지나지 않도록 서쪽 바다로 쏘아서, 지구 자전과 거꾸로 돌아요.' },
  mrk1: { name: '만리경-1', nation: 'kp', kind: eo, hp: 497, ha: 508, inc: 97.4, n: 1, planes: 1, guess: true, src: `${W}Malligyong-1`,
    spec: [['임무', '정찰 (주장)'], ['발사', '2023년 11월 21일'], ['길이', '약 1.3 m'], ['궤도', '497 × 508 km'], ['성능', '확인된 자료 없음']], note: '북한이 궤도에 올린 작은 위성. 실제로 쓸 만한 사진을 보냈는지는 확인되지 않았어요.' },
}
for (const [id, s] of Object.entries(SATS)) { s.id = id; if (s.geo !== undefined) Object.assign(s, { hp: 35786, ha: 35786, inc: 0 }) }
/** 전투에서 나라마다 부를 수 있는 정찰위성. 없는 나라는 연합 위성을 빌린다. ew: 조기경보위성 */
const WEST = { opt: 'kh11', sar: 'sarlupe', ew: 'sbirs' }
export const SPACE = {
  kr: { opt: 'k425eo', sar: 'k425sar', ew: 'sbirs' }, us: { opt: 'kh11', sar: 'kh11', ew: 'sbirs' }, jp: { opt: 'igs', sar: 'igs', ew: 'sbirs' }, fr: { opt: 'cso', sar: 'sarlupe', ew: 'sbirs' }, de: { opt: 'cso', sar: 'sarlupe', ew: 'sbirs' }, il: { opt: 'ofek', sar: 'ofek', ew: 'sbirs' },
  ru: { opt: 'kondor', sar: 'kondor', ew: 'eks' }, cn: { opt: 'gaofen3', sar: 'gaofen3', ew: null }, kp: { opt: 'mrk1', sar: null, ew: null }, in: { opt: null, sar: null, ew: null },
}
export const spaceOf = (n) => SPACE[n] ?? WEST
