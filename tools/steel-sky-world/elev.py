"""고도 타일(AWS Terrain Tiles, terrarium)을 나란히 받아 둔다. 다른 단계에서 불러 쓴다."""
import os, math, io, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image
DIR = '/tmp/geo/el'
def get(k):
    z, x, y = k; f = f'{DIR}/{z}_{x}_{y}.png'
    if not os.path.exists(f):
        for t in range(4):
            try:
                d = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', timeout=30).read(); open(f + '.t', 'wb').write(d); os.rename(f + '.t', f); break
            except Exception as e:
                if t == 3: raise
    return f
def fetch(keys):
    with cf.ThreadPoolExecutor(32) as p: list(p.map(get, keys))
_c = {}
def tile(z, x, y):
    k = (z, x % 2 ** z, y)
    if k not in _c:
        a = np.asarray(Image.open(get(k)).convert('RGB')).astype('f4'); _c[k] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return _c[k]
def px(z, lon, lat):
    n = 256 * 2 ** z; la = np.radians(np.clip(lat, -85, 85)); return (np.asarray(lon) + 180) / 360 * n, (1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * n
def keys(z, lon, lat):
    x, y = px(z, lon, lat); return {(z, int(a) % 2 ** z, min(2 ** z - 1, max(0, int(b)))) for i in (-1, 1) for j in (-1, 1) for a, b in zip(((x + i) // 256).ravel(), ((y + j) // 256).ravel())}
def at(z, lon, lat):
    """이중선형 보간 고도(m)"""
    x, y = px(z, lon, lat); x = x - .5; y = np.clip(y - .5, 0, 256 * 2 ** z - 1.001); i = np.floor(x).astype(int); j = np.floor(y).astype(int); u, v = x - i, y - j; out = 0
    for di, dj, w in ((0, 0, (1 - u) * (1 - v)), (1, 0, u * (1 - v)), (0, 1, (1 - u) * v), (1, 1, u * v)):
        a, b = i + di, np.minimum(j + dj, 256 * 2 ** z - 1); tx, ty = (a // 256) % 2 ** z, b // 256; r = np.zeros(a.shape, 'f4')
        for k in set(zip(tx.ravel().tolist(), ty.ravel().tolist())):
            m = (tx == k[0]) & (ty == k[1]); r[m] = tile(z, *k)[b[m] % 256, a[m] % 256]
        out = out + r * w
    return out
