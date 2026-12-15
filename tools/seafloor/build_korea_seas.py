"""한반도 주변 해저지형 게임 격자 만들기.

공개 데이터: AWS Open Data 'Terrain Tiles'(Mapzen/Tilezen, terrarium 인코딩).
이 타일의 바다 수심은 공개 전지구 자료(GEBCO, ETOPO1, SRTM15+ 등)를 합친 것이다.
https://registry.opendata.aws/terrain-tiles/

줌 6 타일(약 2.5km 화소)을 0.0625도(약 6~7km) 격자로 평균 내 게임용으로 단순화한다.
번들 크기를 줄이려고 고도는 1바이트 제곱근 눈금(얕은 곳일수록 촘촘)으로, 해역은 길이 부호화(RLE)로 저장한다.
상세 해도·항로·시설 정보는 넣지 않는다.

사용: python3 tools/seafloor/build_korea_seas.py [타일 캐시 폴더]
결과: src/seafloor/korea-seas-data.js
"""
import base64
import math
import os
import sys
import urllib.request
from collections import deque

import numpy as np
from PIL import Image

Z = 6
TILE_X = list(range(52, 58))
TILE_Y = list(range(23, 28))
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
LON0, LON1, LAT0, LAT1, STEP = 117.0, 146.0, 24.0, 44.0, 0.0625
SEA_MAX, LAND_MAX = 9800.0, 3000.0
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'src', 'seafloor', 'korea-seas-data.js')

# 해역 번호: 1 황해(발해 포함) 2 동중국해 3 남해(대한해협) 4 동해 5 태평양(필리핀해 포함)
SEEDS = {
    1: [(124, 37), (120.5, 39), (122, 38.3)],
    2: [(125, 29.5), (127, 30.5)],
    3: [(127.5, 34.0), (129, 34.6)],
    4: [(134, 40), (131, 38), (138, 42)],
    5: [(140, 30), (144, 38), (135, 27)],
}


def load_tiles(cache):
    os.makedirs(cache, exist_ok=True)
    rows = []
    for y in TILE_Y:
        row = []
        for x in TILE_X:
            path = os.path.join(cache, f't_{x}_{y}.png')
            if not os.path.exists(path):
                urllib.request.urlretrieve(URL.format(z=Z, x=x, y=y), path)
            row.append(np.asarray(Image.open(path).convert('RGB')).astype(np.float64))
        rows.append(np.concatenate(row, axis=1))
    a = np.concatenate(rows, axis=0)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def build_grid(elev):
    n = 2 ** Z
    x0, y0 = TILE_X[0] * 256, TILE_Y[0] * 256
    px = lambda lon: (lon + 180) / 360 * 256 * n - x0
    def py(lat):
        r = math.radians(lat)
        return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 256 * n - y0
    cols = round((LON1 - LON0) / STEP)
    rows = round((LAT1 - LAT0) / STEP)
    out = np.zeros((rows, cols))
    for j in range(rows):  # 0행 = 북쪽
        la1 = LAT1 - j * STEP
        ya, yb = int(math.floor(py(la1))), int(math.ceil(py(la1 - STEP)))
        for i in range(cols):
            lo0 = LON0 + i * STEP
            xa, xb = int(math.floor(px(lo0))), int(math.ceil(px(lo0 + STEP)))
            blk = elev[ya:yb, xa:xb]
            if (blk > 0).mean() >= 0.5:
                out[j, i] = max(1, np.median(blk[blk > 0]))
            else:
                out[j, i] = min(-1, np.mean(blk[blk <= 0]))
    return out


def classify(g):
    rows, cols = g.shape
    ij = lambda lon, lat: (int((LAT1 - lat) / STEP), int((lon - LON0) / STEP))
    reg = np.zeros(g.shape, int)
    q = deque()
    for k, pts in SEEDS.items():
        for lo, la in pts:
            j, i = ij(lo, la)
            reg[j, i] = k
            q.append((j, i))
    while q:  # 물길로 가장 가까운 씨앗의 해역
        j, i = q.popleft()
        for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = j + dj, i + di
            if 0 <= a < rows and 0 <= b < cols and g[a, b] < 0 and reg[a, b] == 0:
                reg[a, b] = reg[j, i]
                q.append((a, b))
    for j in range(rows):  # 게임용 경계 규칙(대략적인 일반 지리 구분)
        la = LAT1 - (j + .5) * STEP
        for i in range(cols):
            if g[j, i] >= 0:
                continue
            lo = LON0 + (i + .5) * STEP
            if lo > 121.5 and la < 24.3 + (lo - 122) * (6.9 / 9.5) and la < 34:
                reg[j, i] = 5  # 류큐 열도 바깥
            elif reg[j, i] in (2, 3) and lo > 130.9 and la < 34.7:
                reg[j, i] = 5
            elif reg[j, i] == 3 and la > 35.4:
                reg[j, i] = 4 if lo > 128.3 else 1
            elif reg[j, i] in (1, 2, 3):
                if 33.3 <= la <= 35.4 and 126.1 <= lo <= 129.6 and not (lo > 129.2 and la > 35.0):
                    reg[j, i] = 3
                elif la >= 33.3 and lo < 126.1:
                    reg[j, i] = 1
                else:
                    reg[j, i] = 2
    return reg


def b64(arr):
    return base64.b64encode(arr.tobytes()).decode()


def encode_elevation(g):
    """0~200: 수심 d = SEA_MAX*(code/200)^2, 201~255: 고도 h = LAND_MAX*((code-201)/54)^2."""
    sea = np.clip(np.round(np.sqrt(np.clip(-g, 0, SEA_MAX) / SEA_MAX) * 200), 1, 200)
    land = 201 + np.clip(np.round(np.sqrt(np.clip(g, 0, LAND_MAX) / LAND_MAX) * 54), 0, 54)
    return np.where(g < 0, sea, land).astype(np.uint8)


def rle(arr):
    out = []
    flat = arr.ravel()
    i = 0
    while i < len(flat):
        v = flat[i]
        j = i
        while j < len(flat) and flat[j] == v and j - i < 255:
            j += 1
        out += [int(v), j - i]
        i = j
    return np.array(out, dtype=np.uint8)


def main():
    cache = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache', f'terrain-tiles-z{Z}')
    g = build_grid(load_tiles(cache))
    reg = classify(g)
    code = encode_elevation(g)
    rows, cols = code.shape
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// 자동 생성: tools/seafloor/build_korea_seas.py. 직접 고치지 말 것.\n')
        f.write(f'// 출처: AWS Terrain Tiles(GEBCO·ETOPO1 등 공개 수심 합성), {STEP}도 격자로 단순화한 게임용 값.\n')
        f.write(f'export const GRID = {{ lon0: {LON0}, lat1: {LAT1}, step: {STEP}, cols: {cols}, rows: {rows}, seaMax: {SEA_MAX}, landMax: {LAND_MAX} }}\n')
        f.write('// 행 우선(0행 = 북쪽 끝), 1바이트 코드. 0~200 수심(제곱근 눈금), 201~255 육지 고도.\n')
        f.write(f"export const ELEVATION_B64 = '{b64(code)}'\n")
        f.write('// 해역 RLE(값, 길이 쌍). 0 육지, 1 황해, 2 동중국해, 3 남해, 4 동해, 5 태평양\n')
        f.write(f"export const REGION_RLE_B64 = '{b64(rle(reg.astype(np.uint8)))}'\n")
    print(OUT, cols, rows, os.path.getsize(OUT))


if __name__ == '__main__':
    main()
