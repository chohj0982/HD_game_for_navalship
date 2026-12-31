"""세계 전면전 지도 2단계: 위상 자료(topo.json)와 고도로 게임 자료를 만든다.
사용: python3 build.py <작업 폴더> <저장소>/src/steel-sky/campaign
만드는 것: world-data.js(지역, 나라, 이웃, 바닷길, 외곽선), world.webp(기복 지도), relief.webp(지역별 32×32 고도)"""
import sys, json, math, base64, collections
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import elev
W, OUT = sys.argv[1:3]
S = json.load(open(f'{W}/regions.json')); R, N = S['regions'], S['nations']; T = json.load(open(f'{W}/topo.json'))
sx, sy = T['transform']['scale']; ox, oy = T['transform']['translate']
mil = lambda la: 1.25 * np.log(np.tan(np.pi / 4 + .4 * np.radians(la))) * 180 / np.pi
imil = lambda y: np.degrees(2.5 * (np.arctan(np.exp(.8 * np.radians(y))) - np.pi / 4))
arcs = [np.cumsum(np.array(a), 0) * [sx, sy] + [ox, oy] for a in T['arcs']]
geo = {g['id']: ([g['arcs']] if g['type'] == 'Polygon' else g['arcs']) for g in list(T['objects'].values())[0]['geometries']}
# ---- 이웃: 같은 경계선을 나눠 가진 지역 ----
use = collections.defaultdict(set)
for i, ps in geo.items():
    for p in ps:
        for ring in p:
            for a in ring: use[a if a >= 0 else ~a].add(i)
near = collections.defaultdict(float)
for a, s in use.items():
    if len(s) == 2: near[tuple(sorted(s))] += np.hypot(*np.diff(arcs[a], axis=0).T).sum()
land = sorted(k for k, v in near.items() if v > .06)
# ---- 바다: 0.5도 격자 ----
elev.fetch([(3, x, y) for x in range(8) for y in range(8)])
g = .5; lon = np.arange(-180 + g / 2, 180, g); lat = np.arange(82 - g / 2, -62, -g); LO, LA = np.meshgrid(lon, lat)
off = [(-.17, -.17), (.17, -.17), (0, 0), (-.17, .17), (.17, .17)]
sea = np.mean([elev.at(3, LO + a, LA + b) < -1 for a, b in off], 0) > .45
cell = lambda x, y: (int((82 - y) / g), int((x + 180) / g) % 720)
def carve(*p):
    for (x0, y0), (x1, y1) in zip(p, p[1:]):
        for t in np.linspace(0, 1, 60): sea[cell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)] = True
carve((32.4, 31.8), (32.5, 29.9), (33.6, 27.9)); carve((-80, 9.8), (-79.4, 8.6)); carve((-7, 36), (-4, 36)); carve((25.5, 39.8), (27.5, 40.7), (29.1, 41.4)); carve((42.6, 14), (43.4, 12.5), (45, 12)); carve((55, 26), (56.6, 26.5), (57, 25)); carve((99, 4), (101, 2.6), (103.6, 1.1), (105, 1.5)); carve((10, 57.8), (11, 56.5), (12.7, 55.6), (13, 54.8)); carve((36.4, 45), (36.6, 45.6), (38, 46.6)); carve((1, 50.6), (2, 51.4)); carve((140, 41.3), (141, 41.4)); carve((129, 34.6), (130.5, 35)); carve((130.6, 34), (131.5, 33.9), (133, 34.2), (135, 34.4)); carve((8, 54), (8, 57), (10, 58))
lab, n = nd.label(sea, np.ones((3, 3))); lab[:, 0] = lab[:, 0]
main = lab == np.bincount(lab[lab > 0]).argmax()
for l in np.unique(lab[main[:, -1] | main[:, 0], 0].tolist() + lab[main[:, 0] | main[:, -1], -1].tolist()):
    if l: main |= lab == l
main &= LA < 78
ny, nx = main.shape; idx = np.arange(ny * nx).reshape(ny, nx); I, J, D = [], [], []
for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
    b = np.roll(main, -dx, 1); c = np.roll(idx, -dx, 1)
    if dy: b, c, a, aa, la = b[1:], c[1:], main[:-1], idx[:-1], LA[:-1]
    else: a, aa, la = main, idx, LA
    m = a & b; d = np.hypot(dx * g * 111.3 * np.cos(np.radians(la)), dy * g * 110.6); I += [aa[m]]; J += [c[m]]; D += [d[m]]
G = coo_matrix((np.concatenate(D), (np.concatenate(I), np.concatenate(J))), shape=(ny * nx,) * 2).tocsr()
near_sea = nd.binary_dilation(main, np.ones((3, 3)))
dst, (ii, jj) = nd.distance_transform_edt(~main, return_indices=True)
# ---- 항구: 대표 도시와 가장 가까운 해안 ----
ports = {}
for i, r in enumerate(R):
    c = r['city']
    if i not in geo: ports[i] = (c['x'], c['y']); continue
    v = np.concatenate([arcs[a if a >= 0 else ~a] for p in geo[i] for q in p[:1] for a in q if len(use[a if a >= 0 else ~a]) == 1] or [np.zeros((0, 2))])
    if not len(v): continue
    la = imil(v[:, 1]); jx = ((v[:, 0] + 180) / g).astype(int) % 720; jy = np.clip(((82 - la) / g).astype(int), 0, ny - 1); ok = near_sea[jy, jx]
    if ok.sum() < 2: continue
    v, la = v[ok], la[ok]; k = np.hypot((v[:, 0] - c['x']) * np.cos(np.radians(c['y'])), la - c['y']).argmin(); ports[i] = (float(v[k, 0]), float(la[k]))
P = sorted(ports); node = [idx[ii[cell(*ports[i])], jj[cell(*ports[i])]] for i in P]
DM = dijkstra(G, False, node, limit=9000)[:, node]; pairs = {}
for a in range(len(P)):
    o = [b for b in np.argsort(DM[a]) if b != a and np.isfinite(DM[a, b])]
    for q, b in enumerate(o):
        if (DM[a, b] < 1400 and q < 12) or q < 4: pairs[tuple(sorted((P[a], P[b])))] = max(30, int(DM[a, b]))
# 바닷길로 대륙을 잇는 긴 항로. 나라의 큰 항구끼리
big = sorted(P, key=lambda i: -(N[R[i]['c']]['gdp'] * (.3 + min(1, R[i]['p'] / 1e7))))[:46]
for i in big:
    a = P.index(i); q = 0
    for j in sorted(big, key=lambda j: DM[a, P.index(j)]):
        d = DM[a, P.index(j)]
        if j != i and d > 1400 and np.isfinite(d) and q < 5: pairs.setdefault(tuple(sorted((i, j))), int(d)); q += 1
print('regions', len(R), 'land', len(land), 'ports', len(P), 'sea', len(pairs))
nb = collections.defaultdict(set)
for a, b in list(land) + list(pairs): nb[a].add(b); nb[b].add(a)
seen = {0}; st = [0]
while st:
    for q in nb[st.pop()]:
        if q not in seen: seen.add(q); st.append(q)
print('unreached', [R[i]['n'] for i in range(len(R)) if i not in seen])
kr = [i for i, r in enumerate(R) if r['c'] in ('KOR', 'PRK')]
for i in kr: print(R[i]['n'], [R[j]['n'] for a, b in land for j in ((b,) if a == i else (a,) if b == i else ())], '~', [(R[j]['n'], d) for (a, b), d in pairs.items() for j in ((b,) if a == i else (a,) if b == i else ())][:9])
# ---- 전투 지형 창 ----
Z = 7; M = 32
def wins(i):
    c = R[i]['city']; k = math.cos(math.radians(c['y'])) * 111.3; out = []
    for d in (0, 22, 40): out += [(c['x'] + math.cos(t) * d / k, c['y'] + math.sin(t) * d / 110.6) for t in np.arange(0, 6.28, 6.29 if d == 0 else .785)]
    return out
def grid(cx, cy, span, rot=0, m=M, sh=0):
    u = (np.arange(m) / (m - 1) - .5) * span; X, Y = np.meshgrid(u + sh, u) # X 동쪽, Y 남쪽
    e = X * math.cos(rot) - Y * math.sin(rot); s = X * math.sin(rot) + Y * math.cos(rot)
    return cx + e / (math.cos(math.radians(cy)) * 111.3), cy - s / 110.6
need = set()
for i in range(len(R)):
    c = R[i]['city']; need |= elev.keys(Z, *grid(c['x'], c['y'], 116, m=9))
    if i in ports: need |= elev.keys(Z, *grid(*ports[i], 90, m=9))
print('tiles', len(need)); elev.fetch(need)
atlas = np.zeros((32 * M, 32 * M), 'u1'); slot = 0; rel = {}
def put(h, lo, hi):
    global slot
    y, x = divmod(slot, 32); atlas[y * M:y * M + M, x * M:x * M + M] = h; slot += 1; return [slot - 1, int(lo), int(hi)]
for i, r in enumerate(R):
    best = None
    for q, (x, y) in enumerate(wins(i)):
        h = elev.at(Z, *grid(x, y, 36)); s = (h <= 0).mean() + (0 if q == 0 else .04 if q < 9 else .08)
        if best is None or s < best[0]: best = (s, h)
    h = np.maximum(best[1], 0); lo, hi = h.min(), max(h.max(), h.min() + 20); r['w'] = put(np.round(255 * np.sqrt((h - lo) / (hi - lo))), lo, hi)
    if i in ports and slot < 1024:
        X, Y = grid(*ports[i], 60, m=40); h = elev.at(Z, X, Y); sea_ = h <= 0
        if not .04 < sea_.mean() < .97: continue
        yy, xx = np.mgrid[:40, :40]; dx = xx[sea_].mean() - xx[~sea_].mean(); dy = yy[sea_].mean() - yy[~sea_].mean(); rot = math.atan2(dy, dx) - math.pi
        # 서쪽(−X)이 바다가 되게 돌리고, 해안선이 왼쪽 38%에 오게 옮긴다
        b = None
        for sh in range(-24, 30, 3):
            h = elev.at(Z, *grid(*ports[i], 40, rot, sh=sh)); s = h <= 0
            e = abs(s[:, :8].mean() - 1) + abs(s[:, 17:].mean()) + abs(s[:, 8:17].mean() - .5) * .6
            if b is None or e < b[0]: b = (e, h)
        h = b[1]; hi = max(30, h.max()); r['s'] = put(np.where(h <= 0, 0, np.maximum(1, np.round(255 * np.sqrt(np.maximum(h, 0) / hi)))), 0, hi)
print('slots', slot, 'no coast win', len([i for i in P if 's' not in R[i]]))
Image.fromarray(atlas[:math.ceil(slot / 32) * M]).save(f'{OUT}/relief.webp', lossless=True, method=6, quality=100)
# ---- 기복 지도 ----
w = 2048; y1, y0 = float(mil(np.array(80.))), float(mil(np.array(-57.))); hh = round((y1 - y0) / 360 * w)
elev.fetch([(4, x, y) for x in range(16) for y in range(16)])
X, Y = np.meshgrid(-180 + (np.arange(w) + .5) / w * 360, y1 - (np.arange(hh) + .5) / hh * (y1 - y0)); La = imil(Y); E = elev.at(4, X, La)
wet = E <= 0; Es = nd.gaussian_filter(E, .6); gy, gx = np.gradient(np.where(Es > 0, Es, Es * .25)); sh = np.clip((-gx - gy) / 380, -1, 1)
mix = lambda t, st: np.stack([np.interp(t, [q[0] for q in st], [q[1][k] for q in st]) for k in range(3)], -1)
dry = np.exp(-((np.abs(La) - 24) / 11) ** 2)
L = mix(E, [(0, (86, 96, 70)), (300, (104, 106, 76)), (1000, (128, 116, 84)), (2500, (142, 128, 104)), (4500, (178, 172, 160)), (6000, (225, 225, 222))]); L = L + dry[..., None] * [26, 14, -2] * 1.
snow = np.clip((np.abs(La) - 58) / 18, 0, 1)[..., None]; L = L * (1 - snow * .55) + np.array([196, 200, 198]) * snow * .55
O = mix(E, [(-9000, (9, 22, 34)), (-5500, (15, 34, 49)), (-3000, (22, 47, 63)), (-200, (36, 72, 87)), (0, (56, 98, 108))])
im = np.where(wet[..., None], O, L) * (1 + sh[..., None] * np.where(wet, .35, .75)[..., None]); Image.fromarray(np.clip(im, 0, 255).astype('u1')).save(f'{OUT}/world.webp', quality=58, method=6)
# ---- 외곽선 묶기: 지그재그 가변 길이 정수 ----
buf = bytearray()
def vi(n):
    n = n * 2 if n >= 0 else -n * 2 - 1
    while n > 127: buf.append(n & 127 | 128); n >>= 7
    buf.append(n)
vi(len(T['arcs']))
for a in T['arcs']:
    vi(len(a)); [(vi(x), vi(y)) for x, y in a]
for i in range(len(R)):
    ps = [r for p in geo.get(i, []) for r in p]; vi(len(ps))
    for ring in ps: vi(len(ring)); [vi(a) for a in ring]
cs = sorted(N, key=lambda c: -N[c]['gdp']); ci = {c: k for k, c in enumerate(cs)}
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
nat = [[N[c]['code'], N[c]['n'], round(N[c]['pop'] / 1e6, 2), round(N[c]['gdp'] / 1e3, 1), N[c]['cont'], N[c]['sub']] for c in cs]
reg = [[r['n'], ci[r['c']], round(r['a'] / 1e3, 1), round(r['p'] / 1e6, 2), round(r['city']['x'], 2), round(r['city']['y'], 2), int(r['cap']), r['city']['n'], [round(q, 2) for q in ports[i]] if i in ports else 0, r['w'], r.get('s', 0)] for i, r in enumerate(R)]
open(f'{OUT}/world-data.js', 'w').write(f"""// 자동 생성: tools/steel-sky-world/ (prep.py → mapshaper → build.py). 손으로 고치지 않는다.
// 경계·도시: Natural Earth 1:10m(퍼블릭 도메인). 고도: AWS Terrain Tiles(Mapzen, SRTM·ETOPO1·GMTED2010 외). 국경은 우리나라 공식 입장에 맞춤.
export const VIEW = {js(dict(sx=sx, sy=sy, ox=ox, oy=oy, y0=y0, y1=y1))}
// [코드, 이름, 인구(백만), GDP(십억 달러), 대륙, 지역]
export const NAT = {js(nat)}
// [이름, 나라, 넓이(천 km²), 도시 인구(백만), 경도, 위도, 수도, 대표 도시, 항구, 내륙 지형[칸, 최저, 최고], 해안 지형]
export const REG = {js(reg)}
export const LAND = {js([q for p in land for q in p])}
export const SEA = {js([q for (a, b), d in sorted(pairs.items()) for q in (a, b, d)])}
export const ARCS = '{base64.b64encode(bytes(buf)).decode()}'
""")
