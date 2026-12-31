import pickle,json,math,os,numpy as np,rasterio,concurrent.futures as cf
from rasterio.warp import reproject
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
from shapely.geometry import LineString,Polygon,box
from shapely.ops import unary_union
from PIL import Image
W,E,S,N=125.2,132.0,32.9,38.4
KX=math.cos(math.radians(35.65))*111320; KY=110950; CX=(W+E)/2; CY=(S+N)/2
o=pickle.load(open('apt.pkl','rb'))
nm={'RKPK':'김해국제공항','RKSI':'인천국제공항','RKSS':'김포국제공항','RKPC':'제주국제공항','RJFF':'후쿠오카공항','RKNY':'양양국제공항','RKJY':'여수공항'}
F=lambda ring,c:[int(round(v-c[i])) for p in ring for i,v in enumerate(p[:2])]
def polys(g):
    return [q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>60]
out=[]
for k,(c,rs,tx,ap,bs) in o.items():
    el=round(np.mean([r[5] for r in rs if r[5]>0]),1)
    if k=='RKPK':
        keep=lambda x,y:(-430<x<560 or (y>620 and x>0))
        tx=[g for g in tx if all(keep(p[0]-c[0],p[1]-c[1]) for p in g.coords)]
        ap=[g for g in ap if g.centroid.y-c[1]>600]+[box(c[0]+430,c[1]-600,c[0]+620,c[1]+150)]
        bs=[b for b in bs if (b[3].centroid.y-c[1]>700 and b[3].centroid.x-c[0]>300) or b[3].distance(LineString([rs[0][2],rs[0][3]]))>1150]
        bs+=[('격납고',14,None,box(c[0]+650,c[1]-560+i*120,c[0]+720,c[1]-480+i*120)) for i in range(5)]
    if not ap: ap=[]
    if k=='RKPC': # OSM에 계류장 면이 없어 여객터미널 앞을 채운다
        t=[b[3] for b in bs if b[0]=='제주국제공항'][0]; ap=[t.buffer(120).union(LineString([tuple(t.centroid.coords[0]),(t.centroid.x-350,t.centroid.y+190)]).buffer(110))]
    rl=[LineString([r[2],r[3]]).buffer(r[4]/2+8,cap_style=2) for r in rs]
    tz=unary_union([g.buffer(12.5,cap_style=1,join_style=1,quad_segs=2) for g in tx]).simplify(1.2)
    az=unary_union([g.buffer(0) for g in ap]).simplify(2) if ap else Polygon()
    pave=unary_union([tz,az])
    B=[]
    for n,H,f,g in bs:
        for q in polys(g):
            q=q.simplify(3)
            if q.is_empty or any(q.intersects(r) for r in rl) or q.intersection(pave).area>q.area*.5 and not(n and '터미널' in n or n and '공항' in n or q.area>8000): continue
            hh=H or (f*3.4 if f else None)
            term=bool(n and any(w in n for w in('터미널','청사','탑승동','국제공항','여수공항')) and '주차' not in n and '역' not in n)
            hh=hh or (18 if term else min(26,7+math.sqrt(q.area)*.09))
            B.append([1 if term else 0,round(hh),F(list(q.exterior.coords)[:-1],c)])
    B.sort(key=lambda b:-len(b[2])*0-abs(Polygon(list(zip(b[2][::2],b[2][1::2]))).area)); B=B[:260]
    out.append(dict(id=k,name=nm[k],x=c[0],z=c[1],el=el,
      rwy=[dict(a=r[0],b=r[1],p=F([r[2],r[3]],c),w=r[4]) for r in rs],
      taxi=[[F(list(q.exterior.coords)[:-1],c)]+[F(list(i.coords)[:-1],c) for i in q.interiors if Polygon(i).area>300] for q in polys(tz)],
      lines=[F(g.simplify(1.5).coords,c) for g in tx if g.length>25],
      apron=[F(list(q.exterior.coords)[:-1],c) for q in polys(az)], bld=B))
json.dump(out,open('airports.json','w'),separators=(',',':'),ensure_ascii=False); print(os.path.getsize('airports.json'),[(a['id'],a['el'],len(a['bld'])) for a in out])
# patches
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CURL_CA_BUNDLE=os.path.expanduser('~/.ccr/ca-bundle.crt'))
sz=768; span=16400
def patch(a):
    lo0=(a['x']-span/2)/KX+CX; lo1=(a['x']+span/2)/KX+CX; la1=-(a['z']-span/2)/KY+CY; la0=-(a['z']+span/2)/KY+CY
    tr=rasterio.transform.from_bounds(lo0,la0,lo1,la1,sz,sz)
    c=np.zeros((3,sz,sz),np.float32); m=np.full((sz,sz),80,np.uint8)
    for la in range(int(la0),int(la1)+1):
        for lo in range(int(lo0),int(lo1)+1):
            for kind in (0,1):
                u=(f'/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N{la}/ESA_WorldCover_10m_2021_v200_N{la}E{lo}_S2RGBNIR.tif' if kind==0 else f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{la//3*3}E{lo//3*3}_Map.tif')
                try:
                    with rasterio.open(u) as r:
                        d=np.zeros((3 if kind==0 else 1,sz,sz),np.float32)
                        reproject(rasterio.band(r,[1,2,3] if kind==0 else [1]),d,dst_transform=tr,dst_crs='EPSG:4326',resampling=Resampling.average if kind==0 else Resampling.nearest,dst_nodata=0)
                        if kind==0: c=np.where(d>0,d,c)
                        else: m=np.where(d[0]>0,d[0],m)
                except Exception as e: print(a['id'],la,lo,kind,str(e)[:60])
    return c.transpose(1,2,0),m
at=np.zeros((sz*2,sz*4,3),np.float32); wt=np.ones((sz*2,sz*4),np.float32)
from scipy.ndimage import gaussian_filter
sea=np.array([.05,.13,.2])
with cf.ThreadPoolExecutor(7) as ex:
    for i,(c,m) in enumerate(ex.map(patch,out)):
        if out[i]['id']=='RKPK': c=np.stack([gaussian_filter(c[...,q],1.1) for q in range(3)],-1)
        w=gaussian_filter((m==80).astype(np.float32),.8); c=np.clip(c/2300,0,1)**(1/1.75); c=c*(1-w[...,None])+sea*w[...,None]
        y,x=i//4*sz,i%4*sz; at[y:y+sz,x:x+sz]=c; wt[y:y+sz,x:x+sz]=w
Image.fromarray((at*255).astype(np.uint8)).save('patch.webp',quality=66,method=6); Image.fromarray((wt*255).astype(np.uint8)).save('patchw.webp',quality=60,method=6)
Image.fromarray((at*255).astype(np.uint8)).resize((1536,768)).save('prev.jpg')
print(os.path.getsize('patch.webp'),os.path.getsize('patchw.webp'))
