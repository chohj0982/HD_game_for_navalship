// 함종별 공개 제원(대표값). 화면의 함명·함번은 모두 가상이고, 제원은 아래 공개 자료의 대표 함급 수치를 반올림해 옮겼다.
// 게임 능력치(data.js HULLS.base)는 이 제원을 '상대적으로' 반영한 추상값이다(실제 성능 비교 아님).
export const SPEC_SOURCES = {
  ddg: ['이지스 구축함(KDX-III) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Sejong_the_Great-class_destroyer'],
  dda: ['스텔스 구축함(KDX-II) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Chungmugong_Yi_Sun-sin-class_destroyer'],
  ffg: ['신형 호위함 3차형 공개 제원(Baird Maritime)', 'https://www.bairdmaritime.com/security/naval/naval-ships/vessel-review-roks-chungnam-republic-of-korea-navys-newest-frigate-boasts-improved-air-defence-and-anti-submarine-capabilities'],
  fs: ['수출형 초계함(3,200톤급) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Miguel_Malvar-class_frigate'],
  opv: ['수출형 원해경비함(2,400톤급) 공개 제원(Baird Maritime)', 'https://www.bairdmaritime.com/security/naval/naval-ships/vessel-review-brp-rajah-sulayman-philippine-navy-patrol-ship-boasts-long-endurance-and-anti-submarine-capability'],
  cg: ['해양경찰 3,000톤급 경비함 진수 보도자료(HD현대중공업 특수선)', 'https://naval-special.hhi.co.kr/en/media01_view/139'],
  aor: ['수출형 군수지원함(26,000톤급) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/HMNZS_Aotearoa'],
  ff1: ['첫 국산 호위함(울산급) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Ulsan-class_frigate'],
  ffe: ['수출형 호위함(2,600톤급) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Jose_Rizal-class_Frigate'],
  ml: ['대잠 기뢰부설함(MLS-II) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Nampo-class_minelayer'],
  lst: ['상륙함(LST-II) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Cheon_Wang_Bong-class_landing_ship'],
  ath: ['훈련함(ATH) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/ROKS_Hansando'],
  aoe: ['고속전투지원함(AOE-II) 공개 제원(위키백과)', 'https://en.wikipedia.org/wiki/Soyang-class_fast_combat_support_ship'],
}

// HD현대중공업 공식 사업 소개(건조 함종 목록: 구축함·호위함·잠수함·경비함·기뢰부설함·상륙함·전투지원함·훈련함·수출 호위함)
export const HHI_OFFICIAL = ['HD현대중공업 함정·특수선 사업 소개(공식)', 'https://hd-hhi.com/en/business/naval-special-ship']

// length·beam m, disp 톤(만재 기준 대표값), speed 노트, range 해리. 모르는 값은 null(화면에 '비공개'로 표시).
export const SPECS = {
  ddg: { length: 166, beam: 21.4, disp: '약 10,000', speed: 30, range: 5500, prop: '가스터빈 4기(COGAG)', crew: '약 300', arms: '이지스 전투체계·수직발사관 128셀급·함포·근접 방어', heli: '헬기 2대' },
  dda: { length: 150, beam: 16.9, disp: '약 5,500', speed: 29, range: 4000, prop: '디젤 2·가스터빈 2(CODOG)', crew: '약 200', arms: '수직발사관·함대함 유도탄·함포·RAM', heli: '헬기 1대' },
  ffg: { length: 129, beam: 15, disp: '약 3,600', speed: 30, range: 4500, prop: '전기모터+가스터빈(CODLOG)', crew: '약 120', arms: '수직발사관(함대공·대잠)·함대함·함포', heli: '헬기 1대' },
  fs: { length: 118, beam: 14.9, disp: '약 3,200', speed: 25, range: 4500, prop: '디젤 4기(CODAD)', crew: '약 110', arms: '수직발사관 16셀·함대함·함포·어뢰', heli: '헬기 1대' },
  opv: { length: 94, beam: 14.3, disp: '약 2,400', speed: 22, range: 3500, prop: '디젤 2기·가변 피치 프로펠러', crew: '약 80', arms: '76mm 함포·30mm 원격 무장(유도탄 없음)', heli: '헬기·무인기 갑판' },
  cg: { length: 117, beam: 15, disp: '3,000톤급', speed: 28, range: null, prop: '공개 자료 없음(게임에선 디젤 가정)', crew: null, arms: '경비용 함포·고속 단정·방수포', heli: '헬기 갑판' },
  ff1: { length: 104, beam: 12.5, disp: '약 2,200', speed: 34, range: 8000, prop: '가스터빈 2·디젤 2(CODOG)', crew: '약 186', arms: '76mm 함포 2문·함대함 유도탄 8기·어뢰·폭뢰', heli: '없음' },
  ffe: { length: 107, beam: 14, disp: '약 2,600', speed: 25, range: null, prop: '디젤 4기(CODAD)', crew: '약 65(최대 110 거주)', arms: '76mm 함포·함대함 유도탄 4기·단거리 함대공·어뢰', heli: '헬기 1대(격납고)' },
  ml: { length: 114, beam: 17, disp: '약 4,240', speed: 23, range: null, prop: '디젤(공개 상세 없음)', crew: '약 120', arms: '76mm 함포·수직발사관 16셀(해궁)·어뢰·기뢰', heli: '헬기 갑판·격납고' },
  lst: { length: 127, beam: 19.4, disp: '약 7,140', speed: 23, range: 8000, prop: '디젤 4기(CODAD)', crew: null, arms: '40mm 쌍열포·수직발사관 4셀(해궁)', heli: '헬기 갑판', cargo: '병력 300명·상륙정 2척' },
  ath: { length: 142, beam: 25, disp: '약 4,300', speed: 24, range: 6480, prop: '디젤+전기모터(하이브리드)', crew: '약 150(400명 이상 수용)', arms: '76mm 함포·40mm 함포', heli: '헬기 1대(격납고)', cargo: '수술실·병상(병원선 겸용)·강의실' },
  aoe: { length: 190, beam: 25, disp: '약 22,500', speed: 24, range: 5500, prop: '디젤+전기(CODLOD)', crew: '약 140', arms: '근접 방어포·기만체', heli: '헬기 1대(격납고)' },
  aor: { length: 173, beam: 24.5, disp: '약 26,000', speed: 20, range: 6750, prop: '디젤+전기(CODLAD)', crew: '약 65', arms: '자체 방어용 원격 무장', heli: '헬기 1대(격납고)', cargo: '연료 8,000톤·항공유 1,500톤·컨테이너 22개' },
}

export const HULL_GROUPS = [
  ['combat', '전투함', '구축함·호위함·초계함'],
  ['patrol', '경비함', '원해경비함·해양경찰 경비함'],
  ['special', '특수함', '기뢰부설함·상륙함·훈련함'],
  ['support', '지원함', '군수지원함·고속전투지원함'],
  ['sub', '잠수함', '은밀 타격'],
]
