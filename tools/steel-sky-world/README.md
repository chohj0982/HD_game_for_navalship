# 세계 전면전 지도 만들기

`src/steel-sky/campaign/`의 `world-data.js`, `world.webp`, `relief.webp`는 여기서 만든다. 손으로 고치지 않는다.

1. Natural Earth 1:10m 자료를 받아 이름과 같은 폴더에 푼다: `ne_10m_admin_1_states_provinces`, `ne_10m_populated_places`, `ne_10m_admin_0_countries_kor` (https://naturalearth.s3.amazonaws.com/10m_cultural/<이름>.zip)
2. `python3 -I prep.py <자료 폴더> <작업 폴더>`: 행정구역 4,596개를 게임 지역 640개로 묶는다.
3. 작업 폴더에서 `mapshaper-xl 4gb regions.geojson snap -clean -simplify weighted keep-shapes interval=0.045 planar -clean -filter-slivers min-area=0.0005 keep-shapes -o topo.json format=topojson quantization=20000 id-field=id`
4. `python3 build.py <작업 폴더> ../../src/steel-sky/campaign`: 이웃, 바닷길, 기복 그림, 지역별 고도를 만든다. 고도 타일은 `/tmp/geo/el`에 받아 둔다.

필요한 것: pyshp, shapely, numpy, scipy, pillow, mapshaper.

- 출처: Natural Earth(퍼블릭 도메인), AWS Terrain Tiles(Mapzen: SRTM, GMTED2010, ETOPO1 등). 게임 시작 화면에 적어 두었다.
- 국경은 우리나라 공식 입장에 맞춘다. 크림은 우크라이나, 독도는 경북과 같은 색으로 따로 표시, 바다 이름은 동해와 서해.
- 시험 화면: 개발 서버에서 `play.html`(지도, `?fake=win`이면 3D 전투를 이긴 것으로 침), `battle.html?to=북강원도&sea=1`(지역 전장).
