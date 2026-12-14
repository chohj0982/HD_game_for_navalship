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
}

// length·beam m, disp 톤(만재 기준 대표값), speed 노트, range 해리. 모르는 값은 null(화면에 '비공개'로 표시).
export const SPECS = {
  ddg: { length: 166, beam: 21.4, disp: '약 10,000', speed: 30, range: 5500, prop: '가스터빈 4기(COGAG)', crew: '약 300', arms: '이지스 전투체계·수직발사관 128셀급·함포·근접 방어', heli: '헬기 2대' },
  dda: { length: 150, beam: 16.9, disp: '약 5,500', speed: 29, range: 4000, prop: '디젤 2·가스터빈 2(CODOG)', crew: '약 200', arms: '수직발사관·함대함 유도탄·함포·RAM', heli: '헬기 1대' },
  ffg: { length: 129, beam: 15, disp: '약 3,600', speed: 30, range: 4500, prop: '전기모터+가스터빈(CODLOG)', crew: '약 120', arms: '수직발사관(함대공·대잠)·함대함·함포', heli: '헬기 1대' },
  fs: { length: 118, beam: 14.9, disp: '약 3,200', speed: 25, range: 4500, prop: '디젤 4기(CODAD)', crew: '약 110', arms: '수직발사관 16셀·함대함·함포·어뢰', heli: '헬기 1대' },
  opv: { length: 94, beam: 14.3, disp: '약 2,400', speed: 22, range: 3500, prop: '디젤 2기·가변 피치 프로펠러', crew: '약 80', arms: '76mm 함포·30mm 원격 무장(유도탄 없음)', heli: '헬기·무인기 갑판' },
  cg: { length: 117, beam: 15, disp: '3,000톤급', speed: 28, range: null, prop: '공개 자료 없음(게임에선 디젤 가정)', crew: null, arms: '경비용 함포·고속 단정·방수포', heli: '헬기 갑판' },
  aor: { length: 173, beam: 24.5, disp: '약 26,000', speed: 20, range: 6750, prop: '디젤+전기(CODLAD)', crew: '약 65', arms: '자체 방어용 원격 무장', heli: '헬기 1대(격납고)', cargo: '연료 8,000톤·항공유 1,500톤·컨테이너 22개' },
}

export const HULL_GROUPS = [
  ['combat', '전투함', '구축함·호위함·초계함'],
  ['patrol', '경비함', '원해경비함·해양경찰 경비함'],
  ['support', '지원함', '군수지원함'],
  ['sub', '잠수함', '은밀 타격'],
]
