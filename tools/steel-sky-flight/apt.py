import json,csv,math,collections
from shapely.geometry import shape,LineString,Point,Polygon,box
from shapely.ops import unary_union
W,E,S,N=125.2,132.0,32.9,38.4
KX=math.cos(math.radians(35.65))*111320; KY=110950; CX=(W+E)/2; CY=(S+N)/2
def P(lo,la): return ((lo-CX)*KX,-(la-CY)*KY)
def pr(g):
    from shapely.ops import transform
    return transform(lambda x,y,z=None:((x-CX)*KX,-(y-CY)*KY),g)
print('size',(E-W)*KX,(N-S)*KY)
A={'RKPK':'김해','RKSI':'인천','RKSS':'김포','RKPC':'제주','RJFF':'후쿠오카','RKNY':'양양','RKJY':'여수'}
rw=collections.defaultdict(list)
for r in csv.DictReader(open('runways.csv')):
    if r['airport_ident'] in A: rw[r['airport_ident']].append(r)
inf=[(a[0],a[1],a[2],pr(shape(a[5]))) for a in json.load(open('infra.json'))]
bld=[(a[0],a[2],a[3],a[4],pr(shape(a[5]))) for a in json.load(open('bld.json'))]
out={}
R=lambda pts,o:[round(v-o[i%2],1) for p in pts for i,v in enumerate(p[:2])]
import numpy as np
h=np.load('h.npy')
for k,nm in A.items():
    rs=[]; pts=[]
    for r in rw[k]:
        a=P(float(r['le_longitude_deg']),float(r['le_latitude_deg'])); b=P(float(r['he_longitude_deg']),float(r['he_latitude_deg']))
        rs.append([r['le_ident'],r['he_ident'],a,b,round(float(r['width_ft'])*.3048),float(r['le_elevation_ft'] or 0)*.3048,round(float(r['length_ft'])*.3048)]); pts+=[a,b]
    cx=sum(p[0] for p in pts)/len(pts); cy=sum(p[1] for p in pts)/len(pts); o=(round(cx),round(cy))
    rl=unary_union([LineString([r[2],r[3]]) for r in rs]); zone=rl.buffer(1500)
    osm=[g for c,s,n,g in inf if c=='runway' and g.intersects(zone)]
    print(k,nm,o,[(r[0],round(math.dist(r[2],r[3])),r[6],round(r[5])) for r in rs],'osm rwy',[(round(g.length)) for g in osm])
    tx=[g for c,s,n,g in inf if c in('taxiway','taxilane') and g.geom_type=='LineString' and g.within(zone)]
    ap=[g for c,s,n,g in inf if c=='apron' and g.intersects(zone)]
    bs=[(n,H,f,g) for c,n,H,f,g in bld if g.intersects(zone) and g.area>500 and g.distance(rl)<1300]
    print('  taxi',len(tx),round(sum(g.length for g in tx)),'apron',[(round(g.area),round(g.centroid.x-o[0]),round(g.centroid.y-o[1])) for g in ap][:12],'bld',len(bs),'named',[(n,round(g.centroid.x-o[0]),round(g.centroid.y-o[1])) for n,H,f,g in bs if n][:14])
    out[k]=(o,rs,tx,ap,bs)
import pickle; pickle.dump(out,open('apt.pkl','wb'))
