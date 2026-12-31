"""세계 전면전 지도 1단계: Natural Earth 행정구역(1:10m, 퍼블릭 도메인)을 게임 지역으로 묶는다.
사용: python3 -I prep.py <Natural Earth 압축을 푼 폴더> <작업 폴더>
국경은 우리나라 공식 입장에 맞춘다: 크림은 우크라이나, 독도는 경북(울릉도와 함께 build.mjs에서 표시), 바다 이름은 동해."""
import sys, json, math, collections
import shapefile
from shapely.geometry import shape, Point, mapping
from shapely.ops import transform, unary_union
from shapely.strtree import STRtree
from shapely import make_valid
NE, OUT = sys.argv[1:3]
def rd(n, geo=True):
    r = shapefile.Reader(f'{NE}/{n}/{n}', encoding='utf-8'); f = [x[0] for x in r.fields[1:]]
    return [(dict(zip(f, s.record)), s.shape.__geo_interface__ if geo and s.shape.shapeType else None) for s in r.iterShapeRecords()]
A0 = {a['ADM0_A3']: a for a, _ in rd('ne_10m_admin_0_countries_kor')}
# 자치령은 본국에 붙인다. 아주 작은 자치령은 뺀다
SOV = dict(GRL='DNK', FRO='DNK', PRI='USA', NCL='FRA', PYF='FRA', HKG='CHN', MAC='CHN', FLK='GBR', ALD='FIN', CYN='CYP', SOL='SOM', KAS='IND', GUM='USA', IMN='GBR')
CODE = dict(KOR='kr', USA='us', JPN='jp', CHN='cn', RUS='ru', PRK='kp', DEU='de', FRA='fr', ISR='il', GBR='gb', ITA='it', POL='pl', UKR='ua', NOR='no', FIN='fi', ROU='ro', GRC='gr', TUR='tr', AUS='au', IND='in', SAU='sa', ARE='ae', EGY='eg', QAT='qa')
NAME = dict(PRK='북한', CHN='중국', TWN='대만', TUR='튀르키예', AUS='호주', ZAF='남아공', CAF='중앙아프리카', COD='콩고민주공화국', COG='콩고공화국', BIH='보스니아', DOM='도미니카공화국', GNQ='적도기니', VCT='세인트빈센트', PNG='파푸아뉴기니', ATG='앤티가바부다', KNA='세인트키츠네비스', STP='상투메프린시페', TTO='트리니다드토바고', FSM='미크로네시아')
KR = {'서울':['Seoul'],'경기':['Gyeonggi','Incheon'],'강원':['Gangwon'],'충북':['North Chungcheong'],'충남':['South Chungcheong','Daejeon','Sejong'],'전북':['North Jeolla'],'전남':['South Jeolla','Gwangju'],'경북':['North Gyeongsang','Daegu'],'경남':['South Gyeongsang','Busan','Ulsan'],'제주':['Jeju']}
KP = {'평양':["P'yŏngyang"],'평안남도':["P'yŏngan-namdo"],'평안북도':["P'yŏngan-bukto"],'자강도':['Chagang-do'],'량강도':['Ryanggang'],'함경북도':['Hamgyŏng-bukto','Rasŏn'],'함경남도':['Hamgyŏng-namdo'],'북강원도':['Kangwŏn-do'],'황해도':['Hwanghae-bukto','Hwanghae-namdo']}
JP = {'홋카이도':['Hokkaidō'],'도호쿠':['Aomori','Iwate','Miyagi','Akita','Yamagata','Fukushima'],'간토':['Ibaraki','Tochigi','Gunma','Saitama','Chiba','Kanagawa'],'도쿄':['Tokyo'],'주부':['Niigata','Toyama','Ishikawa','Fukui','Yamanashi','Nagano','Gifu','Shizuoka','Aichi'],'간사이':['Mie','Shiga','Kyōto','Ōsaka','Hyōgo','Nara','Wakayama'],'주고쿠':['Tottori','Shimane','Okayama','Hiroshima','Yamaguchi'],'시코쿠':['Tokushima','Kagawa','Ehime','Kōchi'],'규슈':['Fukuoka','Saga','Nagasaki','Kumamoto','Ōita','Miyazaki','Kagoshima'],'오키나와':['Okinawa']}
RN = {'키예프': '키이우', '생드니': '레위니옹', '누메아': '뉴칼레도니아', '산후안': '푸에르토리코', '앵커리지': '알래스카', '오스트레일리아 수도 준주': '캔버라', '이글루익': '누나부트', '허츠시': '광시', '광저우시': '광둥', '시안시': '산시(시안)', '항저우시': '저장', '프로빈스타운': '보스턴'}
FIX = {'KOR': KR, 'PRK': KP, 'JPN': JP}
def area(g):  # km²
    return transform(lambda x, y, z=None: ([a * 111.32 * math.cos(math.radians(b)) for a, b in zip(x, y)] if hasattr(x, '__iter__') else x * 111.32 * math.cos(math.radians(y)), [b * 110.57 for b in y] if hasattr(y, '__iter__') else y * 110.57), g).area
P = []
for a, g in rd('ne_10m_admin_1_states_provinces'):
    c = 'UKR' if a['name'] in ('Crimea', 'Sevastopol') else SOV.get(a['adm0_a3'], a['adm0_a3'])
    if g is None or c == 'ATA': continue
    s = make_valid(shape(g)).buffer(0)
    if c in ('RUS', 'FJI') : s = transform(lambda x, y, z=None: ([q + 360 if q < -160 else q for q in x], y) if hasattr(x, '__iter__') else (x + 360 if x < -160 else x, y), s)
    P.append(dict(c=c, src=a['adm0_a3'], name=a['name'] or '', ko=a['name_ko'] or '', g=s, a=area(s)))
P = [p for p in P if p['c'] in A0]
have = collections.Counter(p['c'] for p in P)
SKIP = {'IOT', 'PGA', 'GIB', 'GGY', 'JEY', 'IMN', 'SXM', 'CUW', 'ABW'}
sov = {k for k, v in A0.items() if v['TYPE'] in ('Sovereign country', 'Country', 'Disputed', 'Indeterminate') and k not in SOV and k not in SKIP}
P = [p for p in P if p['c'] in sov]
tree = STRtree([p['g'] for p in P])
cities = []
for a, g in rd('ne_10m_populated_places'):
    x, y = g['coordinates'][:2]
    if a['ADM0_A3'] == 'RUS' and x < -160: x += 360
    pt = Point(x, y); hit = [i for i in tree.query(pt) if P[i]['g'].contains(pt)] or [i for i in tree.query(pt.buffer(0.15)) if P[i]['g'].distance(pt) < 0.12]
    if hit: cities.append(dict(i=int(hit[0]), n=a['NAME_KO'] or a['NAME'], en=a['NAME'], pop=max(a['POP_MAX'], 0), cap=a['FEATURECLA'].startswith('Admin-0 cap'), x=round(x, 4), y=round(y, 4)))
for p in P: p['ct'] = []
for c in cities: P[c['i']]['ct'].append(c)
adj = collections.defaultdict(set)
for i, p in enumerate(P):
    for j in tree.query(p['g'].buffer(0.02)):
        if j > i and P[j]['c'] == p['c'] and p['g'].distance(P[j]['g']) < 0.015: adj[i].add(int(j)); adj[int(j)].add(i)
R, N = [], {}
for c in sorted({p['c'] for p in P}):
    ix = [i for i, p in enumerate(P) if p['c'] == c]; tot = sum(P[i]['a'] for i in ix); pop = A0[c]['POP_EST']; TP = sum(q['pop'] for i in ix for q in P[i]['ct']) or 1
    G = {}
    if c in FIX:
        for n, l in FIX[c].items():
            m = [i for i in ix if P[i]['name'] in l]; assert len(m) == len(l), (n, l, [P[i]['name'] for i in m]); G[m[0]] = dict(m=m, n=n)
    else:
        G = {i: dict(m=[i]) for i in ix}; nb = {i: set(adj[i]) for i in ix}
        k = 4.4 * (tot / 1e6) ** .5 + 1.15 * (pop / 1e7) ** .5
        k = max(1, round(k * (1 if c in CODE else .72)))
        w = lambda m: sum(P[i]['a'] for i in m) / tot + sum(q['pop'] for i in m for q in P[i]['ct']) / TP
        cen = {i: P[i]['g'].centroid for i in ix}
        dist = lambda a, b: math.hypot((cen[a].x - cen[b].x) * math.cos(math.radians(cen[a].y)), cen[a].y - cen[b].y)
        W = {i: w([i]) for i in ix}; far = set()
        while len(G) - len(far) > k:
            i = min((q for q in G if q not in far), key=W.get)
            if nb[i]: j = min(nb[i], key=lambda q: W[q] + dist(i, q) * .02)
            else:
                o = [q for q in G if q != i]; j = min(o, key=lambda q: dist(i, q)) if o else None
                if j is None: break
                if dist(i, j) > 14: # 본토에서 먼 영토
                    if P[i]['a'] > 1500: far.add(i); continue
                    G.pop(i); continue
            G[j]['m'] += G.pop(i)['m']; tw = W[i] + W[j]
            if P[i]['a'] > P[j]['a']: cen[j] = cen[i]
            W[j] = tw
            for q in nb.pop(i):
                nb[q].discard(i)
                if q != j: nb[q].add(j); nb[j].add(q)
        # 본토 밖 먼 영토는 붙은 채로 두지 않는다: 덩어리 사이가 멀면 나눈다
    recs = []
    for g in G.values():
        m = g['m']; ct = sorted((q for i in m for q in P[i]['ct']), key=lambda q: -q['pop']); top = ct[0] if ct else None
        u = unary_union([P[i]['g'].buffer(0.004) for i in m]); big = max(m, key=lambda i: P[i]['a'])
        capc = next((q for q in ct if q['cap']), None)
        n = g.get('n') or ((P[big]['ko'] or P[big]['name']) if len(m) == 1 else (capc or top or {}).get('n') or P[big]['ko'] or P[big]['name'])
        recs.append(dict(c=c, n=RN.get(n, n), a=round(sum(P[i]['a'] for i in m)), p=sum(q['pop'] for q in ct), city=capc or top, geom=u, cap=bool(capc)))
    if len(recs) == 1: recs[0]['n'] = NAME.get(c, A0[c]['NAME_KO'])
    caps = [r for r in recs if r['cap']]; caps.sort(key=lambda r: -r['p'])
    for r in recs: r['cap'] = r is caps[0] if caps else r is max(recs, key=lambda r: r['p'] + r['a'] * 1e-6)
    R += recs; N[c] = dict(code=CODE.get(c) or c.lower(), n=NAME.get(c, A0[c]['NAME_KO']), pop=pop, gdp=A0[c]['GDP_MD'], cont=A0[c]['CONTINENT'], sub=A0[c]['SUBREGION'])
mil = lambda la: 1.25 * math.log(math.tan(math.pi / 4 + .4 * math.radians(la))) * 180 / math.pi
fs = []
for i, r in enumerate(R):
    g = r.pop('geom'); r['id'] = i
    if not r['city']: q = g.representative_point(); r['city'] = dict(n=r['n'], x=q.x, y=q.y, pop=0)
    r['city'] = {k: r['city'][k] for k in ('n', 'x', 'y', 'pop')}
    pg = transform(lambda x, y, z=None: (x, [mil(max(-60, min(84, b))) for b in y]) if hasattr(y, '__iter__') else (x, mil(y)), g)
    fs.append(dict(type='Feature', properties=dict(id=i), geometry=mapping(pg)))
json.dump(dict(type='FeatureCollection', features=fs), open(f'{OUT}/regions.geojson', 'w'))
json.dump(dict(regions=R, nations=N), open(f'{OUT}/regions.json', 'w'), ensure_ascii=False)
print(len(R), len(N)); cc = collections.Counter(r['c'] for r in R); print(cc.most_common(200))
for c in ('KOR', 'USA', 'DEU', 'FRA', 'UKR', 'BRA', 'CHN'): print(c, [(r['n'], r['city']['n'], r['a'], r['cap']) for r in R if r['c'] == c])
print('missing sovereign', [A0[k]['NAME_KO'] for k in sov if k not in N])
print('dup caps', [c for c in N if sum(r['cap'] for r in R if r['c'] == c) != 1])
