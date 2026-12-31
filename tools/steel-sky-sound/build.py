# 강철과 하늘 소리 만들기. 실제 녹음(CC0)과 폭풍파 모형을 섞어 src/steel-sky/assets/snd/*.mp3로 굽는다.
# 실행: python3 build.py <녹음을 받아 둘 폴더>   (numpy, scipy, ffmpeg 필요)
import sys, os, json, subprocess, urllib.request
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve, welch

SR = 24000
RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/steel-sky/assets/snd')
BASE = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/'
R = np.random.default_rng(7)

def rec(name, a=0, b=5):
    p = os.path.join(RAW, name + '.wav')
    if not os.path.exists(p): urllib.request.urlretrieve(BASE + name + '.wav', p)
    sr, x = wavfile.read(p); x = x.astype(float) / 32768
    return resample_poly(x, 80, 147)[int(a * SR):int(b * SR)]

def N(d): return int(d * SR)
def t_(d): return np.arange(N(d)) / SR
def noise(d): return R.standard_normal(N(d))
def filt(x, lo=None, hi=None, o=2):
    if lo and hi: return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
    if lo: return sosfilt(butter(o, lo, 'high', fs=SR, output='sos'), x)
    return sosfilt(butter(o, min(hi, SR * .49), 'low', fs=SR, output='sos'), x)
def norm(x, p=.89): return x / (np.abs(x).max() + 1e-9) * p
def put(y, x, at=0, g=1.):
    i = max(0, int(at * SR)); n = min(len(x), len(y) - i)
    if n > 0: y[i:i + n] += x[:n] * g
    return y
def sat(x, k): return np.tanh(x * k) / np.tanh(k)
def fade(x, a=.0004, b=.06):
    x = x.copy(); i, j = max(1, N(a)), N(b); x[:i] *= np.linspace(0, 1, i); x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2; return x

def blast(T, d, neg=3.2):
    """프리들랜더 폭풍파: 순간 솟는 압력, 길이 T초의 양압 뒤에 옅고 긴 음압"""
    t = t_(d); return (1 - t / T) * np.exp(-neg * t / T / 1.6)
def swept(d, f0, f1, tau, k=1.):
    """어두워지며 사라지는 잡음. 여러 대역이 높은 쪽부터 먼저 꺼진다"""
    t = t_(d); y = np.zeros(N(d)); f = f0
    while f > f1:
        hi = min(f, SR * .48); lo = max(f / 1.9, 20); y += filt(noise(d), lo, hi) * np.exp(-t / (tau * (f1 * 2.2 / f) ** (.62 * k))); f /= 1.9
    return y / (np.abs(y).max() + 1e-9)
def field(x, d, wet=.3, dark=1800, echoes=7, spread=.9):
    """야외 울림: 땅 반사 하나, 멀리 언덕·건물에서 드문드문 돌아오는 메아리, 옅은 잔향"""
    y = np.zeros(N(d)); put(y, x); put(y, filt(x, hi=5200), .0068, .5)
    n = N(spread); ir = np.zeros(n); tt = np.arange(n) / SR; end = np.cos(np.linspace(0, np.pi / 2, n))
    for _ in range(echoes): # 메아리 하나하나는 언덕과 건물 면에서 번져 돌아온다
        q = .05 + (spread - .06) * R.random() ** 1.4; m = N(.012 + .05 * q); k = min(m, n - N(q)); s = R.standard_normal(m) * np.exp(-np.arange(m) / m * 3); s /= np.sqrt((s ** 2).sum()); ir[N(q):N(q) + k] += s[:k] * .8 * np.exp(-q / spread * 2.4)
    ir = (ir + R.standard_normal(n) * np.exp(-tt / (spread * .3)) * .03 * np.minimum(1, tt / .03)) * end
    w = filt(fftconvolve(x, ir), hi=dark, o=1); return put(y, w, 0, wet)
def present(x, r):
    """휴대폰 스피커는 300 Hz 아래를 거의 못 낸다. 그 위 대역이 전체 힘의 r만큼 되도록 맞춘다"""
    h = filt(x, 280); l = x - h; q = lambda g: ((g * h) ** 2).sum() / ((l + g * h) ** 2).sum(); a, b = .3, 30
    for _ in range(40): m = (a * b) ** .5; a, b = (m, b) if q(m) < r else (a, m)
    return sat(norm(l + a * h, 1), 1.5)

THUNDER = norm(rec('3-144891-B-19', .88, 5)); CRACKLE = norm(rec('5-156999-A-19', 1.12, 4.6)); RUMBLE = norm(rec('4-161519-A-19', 1.85, 5))
BANG = [norm(rec('2-117615-D-48', a, b)) for a, b in [(1.93, 2.9), (3.55, 4.5)]] + [norm(rec('2-117616-A-48', 1.9, 3.3))]
BANG[2] = norm(BANG[2] * np.exp(-np.arange(len(BANG[2])) / SR / .2))
def slow(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)

# ---- 총포 ----
def shot(T, bright, body, d, tail=.12, tau=.05, crack=0):
    """T: 폭풍파 길이, bright: 가스 분출 잡음의 높이, body: 저음 몸통 주파수"""
    y = np.zeros(N(d)); t = t_(d)
    put(y, blast(T, min(d, T * 9)), 0, 1.)
    y += swept(d, bright, 160, tau) * .75
    if body: y += np.sin(2 * np.pi * body * t * np.exp(-t * 1.6)) * np.exp(-t / (tau * 2.4)) * .55
    if crack: y += filt(noise(d), 3000) * np.exp(-t / .0016) * crack * .4
    return y
def burst(one, n, gap, d, wet, dark=2600, spread=.6, jit=.06):
    y = np.zeros(N(d))
    for i in range(n): put(y, slow(one(), 1 + (R.random() - .5) * jit), i * gap + (R.random() - .5) * gap * jit * .6, 1 - R.random() * .16)
    return field(sat(norm(y, 1), 1.6), d, wet, dark, 9, spread)
rifle = lambda: shot(.00055, 11000, 210, .16, tau=.017, crack=1)
lmg = lambda: shot(.0008, 10000, 165, .18, tau=.02, crack=1)
hmg = lambda: shot(.0014, 8500, 105, .24, tau=.03, crack=.8)
cannon = lambda: shot(.0026, 7500, 74, .34, tau=.045, crack=.4)

def gatling(rate, d, T, bright, wet):
    """회전포: 한 발씩 들리지 않고 발사 주기가 하나의 굵은 음으로 이어진다"""
    one = lambda: shot(T, bright, 0, .05, tau=.011); y = np.zeros(N(d + .1)); n = int(d * rate)
    for i in range(n): put(y, one(), i / rate + R.normal() * .0009, .8 + .2 * R.random())
    y = sat(norm(y, 1), 2.2); m = np.zeros(N(d + .8)); put(m, y); return field(m, d + .8, wet, 1700, 8, .7)

def biggun(T, bright, body, d, tau, drive, wet, th, sp=1.2):
    y = np.zeros(N(d)); put(y, shot(T, bright, body, min(d, 1.4), tau=tau)); y = sat(norm(y, 1), drive)
    y = field(y, d, wet, 900, 8, min(sp, d * .7)); put(y, slow(filt(THUNDER, hi=1100), .85), .05, th); return y

# ---- 폭발 ----
def explosion(d, T, slowk, bright, tau, body, bang, th, debris=.2, drive=2.6, wet=.35):
    y = np.zeros(N(d)); t = t_(d)
    y += swept(d, bright, 60, tau) * .8; put(y, blast(T, T * 8), 0, 1.1)
    y += np.sin(2 * np.pi * body * t * np.exp(-t * 1.1)) * np.exp(-t / (tau * 1.5)) * .8
    put(y, slow(BANG[bang], slowk), 0, .9); y = sat(norm(y, 1), drive)
    y = field(y, d, wet, 800, 9, min(1.6, d * .6)); put(y, slow(THUNDER if bang else CRACKLE, .8), .04, th)
    if debris:
        e = np.zeros(N(d))
        for _ in range(int(26 * d)): # 파편과 흙이 떨어지는 소리
            q = .25 + R.gamma(2., d * .13); f = 500 + R.random() ** 2 * 3500; put(e, filt(noise(.03), f, min(f * 1.8, 11000)) * np.exp(-t_(.03) / .006), q, R.random() ** 2)
        y += e * debris * .25
    return y

def whoosh(d, on, hold, lo, hi, dop=.35, crk=.5):
    """로켓 모터: 점화 파열 뒤 갈라지는 고압 분사음이 멀어지며 낮아진다"""
    t = t_(d); y = filt(noise(d), lo, hi, 1) + filt(noise(d), 60, 380) * 1.3
    c = filt(noise(d), hi=900); c = np.maximum(0, c / c.std() - 1.1) ** 1.5 * filt(noise(d), 700, 6000); y = y / y.std() + crk * c / (c.std() + 1e-9)
    env = np.minimum(1, t / on) * np.where(t < hold, 1, np.exp(-(t - hold) / (d * .22))); y = y * env
    dark = filt(y, hi=700, o=1); m = np.clip(t / d * 1.3, 0, 1); y = y * (1 - m) + dark * m * 1.3
    r = 1 - dop * np.clip(t / d, 0, 1); p = np.cumsum(r); return norm(np.interp(p, np.arange(len(y)), y), 1)

def clang():
    y = np.zeros(N(1.1)); t = t_(1.1)
    for f, g, k in [(212, 1, .16), (377, .8, .13), (691, .8, .1), (1130, .6, .08), (1874, .5, .05), (2950, .4, .035), (4310, .25, .02)]: y += g * np.sin(2 * np.pi * f * (1 + .004 * R.random()) * t + R.random() * 6) * np.exp(-t / k)
    put(y, shot(.0018, 9000, 85, .5, tau=.05), 0, 2.2); return field(sat(norm(y, 1), 2.2), 1.1, .3, 1800, 6, .7)
def dirt(d=.95):
    t = t_(d); y = swept(d, 3800, 60, .1) + np.sin(2 * np.pi * 62 * t * np.exp(-t * 2)) * np.exp(-t / .09) * 1.1; e = np.zeros(N(d))
    for _ in range(46): put(e, filt(noise(.02), 400, 3800) * np.exp(-t_(.02) / .004), .1 + R.gamma(2, .1), R.random() ** 2)
    return y + e * .16
def splash(d, lo, k=1.):
    t = t_(d); y = filt(noise(d), 300, 5200, 1) * (1 - np.exp(-t / .03)) * np.exp(-t / (.2 * k)) + filt(noise(d), 1400, 9000) * np.clip((t - .25 * k) / .2, 0, 1) * np.exp(-np.maximum(0, t - .4 * k) / (.24 * k)) * .7
    return y / y.std() * .2 + np.sin(2 * np.pi * lo * t * np.exp(-t * 2)) * np.exp(-t / .1) * .8
def under(d=3.):
    """물속 폭발: 먹먹한 충격이 먼저, 물기둥이 솟았다 쏟아진다"""
    t = t_(d); y = filt(swept(d, 700, 30, .4), hi=420) * 1.1 + np.sin(2 * np.pi * 38 * t * np.exp(-t * .7)) * np.exp(-t / .45); y = sat(norm(y, 1), 2.4)
    w = filt(noise(d), 350, 6500, 1); w = w / w.std() * .3 * np.clip((t - .12) / .5, 0, 1) * np.exp(-np.maximum(0, t - .9) / .7); return y + w

def sonic(gap=.11, d=2.4):
    n = N(gap); y = np.zeros(N(d)); w = np.zeros(n + N(.004)); w[:n] = np.linspace(1, -1, n); w = filt(w, hi=5200)
    put(y, w, 0, .9); put(y, swept(.5, 5200, 80, .05), 0, .5); put(y, swept(.5, 5200, 80, .05), gap, .5); y = sat(y, 2.2)
    y = field(y, d, .4, 700, 8, 1.4); put(y, slow(filt(RUMBLE, hi=500), .8), .1, .35); return y

# ---- 이어지는 소리 ----
def loop(x, d, xf=.5):
    """끝과 앞을 같은 세기로 겹쳐 이음매 없는 고리로"""
    n, m = N(d), N(xf); assert len(x) >= n + m, (len(x) / SR, d); y = x[:n].copy(); r = np.linspace(0, 1, m); y[:m] = x[:m] * np.sin(r * np.pi / 2) + x[n:n + m] * np.cos(r * np.pi / 2); return y
def level(x, w=.25):
    """지나가며 커졌다 작아지는 녹음을 고른 세기로"""
    e = np.sqrt(sosfiltfilt(butter(2, 1 / w, fs=SR, output='sos'), x ** 2).clip(1e-7)); return x / e * .2
def cyc(d, f): return np.round(f * d) / d # 고리 길이에 딱 맞는 주파수
def like(x, d):
    """녹음의 음색을 그대로 가진 고른 잡음 고리"""
    f, p = welch(x, SR, nperseg=2048); n = N(d); ff = np.fft.rfftfreq(n, 1 / SR); a = np.sqrt(np.interp(ff, f, p)); return np.fft.irfft(a * np.exp(2j * np.pi * R.random(len(ff))), n)
def rnoise(d, lo, hi, o=1.):
    n = N(d); f = np.fft.rfftfreq(n, 1 / SR); a = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) ** .5 / (1 + (f / hi) ** (4 * o)) ** .5; a[0] = 0; y = np.fft.irfft(a * np.exp(2j * np.pi * R.random(len(f))), n); return y / y.std()
def tones(d, fs):
    t = t_(d); return sum(g * np.sin(2 * np.pi * cyc(d, f) * t + R.random() * 6.28) for f, g in fs)

def tank(d=4.):
    x = level(rec('4-186936-A-44')); y = loop(x, d) / .2 + loop(level(rec('5-243773-B-44')), d) / .2 * .5; y = y / y.std()
    k = np.zeros(N(d)); m = 40 # 궤도 마디가 구르며 부딪히는 소리
    for i in range(m):
        c = np.zeros(N(.12)); s = t_(.12)
        for f in (640, 1180, 1930, 3100): c += np.sin(2 * np.pi * f * (1 + R.normal() * .03) * s) * np.exp(-s / .012) * R.random()
        c += filt(noise(.12), 900, 5000) * np.exp(-s / .015) * .9; j = (int(i / m * N(d)) + int(R.normal() * 90)) % N(d); a = .5 + .5 * R.random(); e = min(len(c), N(d) - j); k[j:j + e] += c[:e] * a; k[:len(c) - e] += c[e:] * a
    return y + k / k.std() * .42 + rnoise(d, 2400, 5200) * .1
def wheel(d=4.): x = loop(level(rec('5-243773-A-44')), d); y = x / x.std() + rnoise(d, 300, 1500) * .35; return y + tones(d, [(1460, .12), (2190, .06)])
def ship(d=5.): x = loop(slow(rec('5-243783-A-44', 0, 5), .72), d); return x / x.std() + rnoise(d, 40, 120) * .8 + rnoise(d, 500, 3200) * .33 + tones(d, [(52, .5), (104, .3), (780, .06)])
def heli(d=4.): return loop(rec('1-172649-D-40'), d, .077 * 6) # 날개 박자 13 Hz에 맞춰 잇는다
def heliin(d=4.): return loop(rec('5-177957-D-40'), d, .5)
def prop(d=4.):
    x = loop(level(rec('3-193767-A-47')), d); x = x / x.std(); b = 102; y = tones(d, [(b * k, 1 / k ** .8) for k in range(1, 11)]); t = t_(d); y = y / y.std() * (1 + .12 * np.sin(2 * np.pi * cyc(d, 1.1) * t))
    return y * .9 + x * .7 + rnoise(d, 400, 3500) * .3
def buzz(d=4.):
    b = 82; y = tones(d, [(b * k, 1 / k ** .55) for k in range(1, 24)] + [(b / 2 * k, .25 / k ** .5) for k in range(1, 30, 2)]); return y / y.std() + rnoise(d, 500, 3000) * .22
def jet(d=5.):
    x = like(rec('5-235956-A-47', 2.5, 5), d); y = x / x.std() + rnoise(d, 90, 900) * .75 + rnoise(d, 900, 5200) * .2; e = rnoise(d, .4, 5); return y * (1 + .1 * e.clip(-2, 2))
def after(d=5.):
    """에프터버너: 압력이 뾰족하게 한쪽으로 치솟는 제트 크래클"""
    y = rnoise(d, 45, 700); s = np.cumsum(np.maximum(0, y) ** 1.6); y2 = y / y.std(); c = np.maximum(0, y2 - .9) ** 1.7 * (1 + .6 * rnoise(d, 1200, 7000)); c -= c.mean(); lo = rnoise(d, 28, 160)
    return sat((y2 * .7 + c * 1.5 + lo * .9) * .45, 1.5)
def whine(d=4.): return tones(d, [(2150, 1), (2150 * 1.503, .5), (4300, .35), (6420, .12), (1075, .2)]) * (1 + .15 * rnoise(d, .5, 9).clip(-2, 2)) + rnoise(d, 1700, 4800) * .35
def saw(d=4.): return tones(d, [(74 * k, (1 / k ** .45) * (.4 + .6 * R.random())) for k in range(1, 30)]) # 큰 팬의 톱질 소리
def sea(d=9.):
    n = N(d); y = np.zeros(n); L = [rec('4-182613-A-11'), rec('5-208810-B-11'), rec('4-204618-A-11')]
    for i, x in enumerate(L):
        x = x / x.std(); m = len(x); w = np.sin(np.linspace(0, np.pi, m)) ** .7; j = (int(i * n / 3) + np.arange(m)) % n; y[j] += x * w
    return y
def rain(d=5.):
    a, b = rec('1-50060-A-10'), rec('5-198321-A-10'); f = .5; return loop(a / a.std(), 4.4) * .6 + loop(b / b.std(), 4.4) * .8
def wind(d=8.):
    x, y0 = rec('5-117773-A-16'), rec('3-117504-A-16'); n = N(d); y = np.zeros(n)
    for i, (q, g) in enumerate([(x, 1), (y0, .8), (slow(x, .9), 1), (slow(y0, .92), .8)]): q = q / q.std() * g; m = min(len(q), n); w = np.sin(np.linspace(0, np.pi, m)) ** .6; j = (int(i * n / 4) + np.arange(m)) % n; y[j] += q[:m] * w
    return y
def fire(): x, y = rec('5-213802-A-12'), rec('4-181563-A-12'); return loop(filt(x, 60) / x.std(), 4.4) * .5 + loop(filt(y, 250) / filt(y, 250).std(), 4.4) * .8
def battle(d=10.):
    """멀리 있는 여러 포성과 총성이 뭉친 배경. 부대가 많을 때 한 발씩 내는 대신 이 소리를 키운다"""
    n = N(d); y = np.zeros(n)
    def add(x, q, g): m = len(x); j = (int(q * SR) + np.arange(m)) % n; np.add.at(y, j, x * g)
    for i in range(15): add(fade(filt(slow([THUNDER, CRACKLE, RUMBLE][i % 3], .7 + .5 * R.random()), hi=260 + 700 * R.random(), o=1), .12, .5), R.random() * d, .25 + .6 * R.random() ** 2)
    for i in range(13):
        k = R.integers(4, 11); g = .06 + .03 * R.random(); q = R.random() * d; a = .05 + .11 * R.random()
        for j in range(k): add(filt(hmg(), hi=900, o=1), (q + j * g) % d, a)
    return y + rnoise(d, 30, 110) * .035
def roll(d=4.): t = t_(d); return rnoise(d, 40, 260) + rnoise(d, 700, 2500) * .15 + tones(d, [(19, .4), (38, .3)])
def screech(d=.7): t = t_(d); return (np.sin(2 * np.pi * np.cumsum(880 + 130 * filt(noise(d), hi=30) * 6) / SR) + filt(noise(d), 700, 3000) * 1.2) * np.minimum(1, t / .02) * np.exp(-t / .17)
def thump(d=.8): t = t_(d); return swept(d, 1500, 50, .08) + np.sin(2 * np.pi * 52 * t * np.exp(-t * 2)) * np.exp(-t / .12) * 1.3 + filt(noise(d), 1200, 5000) * np.exp(-((t - .06) / .02) ** 2) * .15

ONE = {
    'rifle': lambda: burst(rifle, 3, .1, .95, .5), 'lmg': lambda: burst(lmg, 3, .085, 1., .55, 2300), 'hmg': lambda: burst(hmg, 3, .09, 1.1, .55, 1800, .7),
    'ac': lambda: burst(cannon, 3, .16, 1.4, .5, 1500, .8), 'gat': lambda: gatling(75, .42, .0013, 7800, .45), 'gau': lambda: gatling(65, .62, .0022, 5200, .6),
    'tank': lambda: biggun(.0048, 9000, 58, 2.3, .11, 3.4, .5, .3), 'tank2': lambda: biggun(.0055, 7800, 52, 2.3, .12, 3.2, .55, .34), 'naval': lambda: biggun(.0045, 8000, 64, 2., .1, 3., .42, .28),
    'big': lambda: biggun(.013, 5200, 30, 4., .32, 4., .5, .5, 1.8), 'how': lambda: biggun(.008, 6000, 41, 2.8, .17, 3.4, .55, .42),
    'msl': lambda: put(whoosh(2.2, .05, .35, 700, 5200), shot(.002, 8000, 90, .4, tau=.04), 0, 1.3), 'rkt': lambda: put(whoosh(1.7, .02, .22, 500, 4600, .42, .8), shot(.003, 7000, 70, .5, tau=.06), 0, 1.6),
    'vls': lambda: put(whoosh(3.4, .12, 1., 350, 4200, .3, .8), explosion(1.4, .006, .8, 5000, .12, 46, 2, .2, 0), 0, .7), 'tbm': lambda: put(whoosh(4.6, .3, 2.2, 160, 3200, .25, 1.1), explosion(2, .01, .7, 3800, .2, 36, 2, .3, 0), 0, .7),
    'cold': lambda: put(np.pad(dirt(), (0, N(.1))), filt(noise(.9), 900, 6000) * np.exp(-t_(.9) / .16), 0, .7), 'torp': lambda: put(splash(1.6, 70), filt(noise(.4), 1200, 7000) * np.exp(-t_(.4) / .08), 0, .8),
    'exs': lambda: explosion(1.9, .004, 1.05, 8000, .12, 58, 0, .25, .3), 'exm': lambda: explosion(2.9, .007, .8, 7000, .22, 44, 1, .45, .35), 'exm2': lambda: explosion(2.9, .008, .72, 6200, .24, 40, 2, .45, .4), 'exl': lambda: explosion(4.4, .013, .55, 5600, .42, 30, 2, .7, .35, 3.4, .5),
    'air': lambda: explosion(2., .0035, 1.1, 7000, .09, 70, 0, .35, 0, 2., .6), 'far': lambda: put(filt(slow(THUNDER, .72), hi=420), filt(explosion(2.6, .02, .5, 900, .5, 34, 2, .4, 0), hi=300), 0, 1.), 'under': under, 'splash': lambda: splash(1.5, 58, 1.2),
    'clang': clang, 'dirt': dirt, 'flare': lambda: put(put(whoosh(.8, .01, .1, 1500, 7000, .2, .3), shot(.0012, 7000, 0, .2, tau=.02), 0, 2.), shot(.0012, 7000, 0, .2, tau=.02), .14, 1.6), 'boom2': sonic, 'thump': thump, 'screech': screech,
}
PRES = dict(rifle=.93, lmg=.9, hmg=.8, ac=.7, gat=.8, gau=.66, tank=.62, tank2=.58, naval=.62, big=.45, how=.54, exs=.5, exm=.42, exm2=.4, exl=.36, air=.55, far=.16, under=.42, clang=.6, dirt=.5, boom2=.4, thump=.4, vls=.6, tbm=.55)
LOOPS = {'tank_l': tank, 'wheel_l': wheel, 'ship_l': ship, 'heli_l': heli, 'heliin_l': heliin, 'prop_l': prop, 'buzz_l': buzz, 'jet_l': jet, 'after_l': after, 'whine_l': whine, 'saw_l': saw, 'sea_l': sea, 'rain_l': rain, 'wind_l': wind, 'fire_l': fire, 'battle_l': battle, 'roll_l': roll}

def enc(name, x, br):
    p = os.path.join(OUT, name + '.mp3'); raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', br, '-map_metadata', '-1', '-write_xing', '0', p], input=raw, check=True); return os.path.getsize(p)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); tot = 0; meta = {}
    for k, f in ONE.items(): x = filt(f(), 24); x = present(x, PRES[k]) if k in PRES else x; x = norm(fade(x), .92); tot += enc(k, x, '40k'); wavfile.write(os.path.join(RAW, 'out_' + k + '.wav'), SR, x.astype('f4')); meta[k] = round(len(x) / SR, 3)
    for k, f in LOOPS.items():
        x = f(); x = x - x.mean(); x = x / x.std() * .17; pk = np.abs(x).max(); x = np.tanh(x / .8) * .8 if pk > .8 else x; pre = N(.3); d = len(x)
        y = np.concatenate([x[-pre:], x, x[:N(.2)]]); tot += enc(k, y, '40k'); wavfile.write(os.path.join(RAW, 'out_' + k + '.wav'), SR, np.tile(x, 2).astype('f4')); meta[k] = [round(d / SR, 5)] # 고리 길이
    json.dump(meta, open(os.path.join(OUT, 'bank.json'), 'w')); print(tot, 'bytes', sum(v if isinstance(v, float) else v[0] for v in meta.values()), 's')
