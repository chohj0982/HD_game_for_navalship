import numpy as np, math, io, concurrent.futures as cf, urllib.request, os, rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
from PIL import Image
W,E,S,N=125.2,132.0,32.9,38.4
n=2048
lons=W+(np.arange(n)+.5)/n*(E-W); lats=N-(np.arange(n)+.5)/n*(N-S)
# heights
z=10; k=2**z
xt=lambda lo:(lo+180)/360*k
yt=lambda la:(1-np.log(np.tan(np.radians(la))+1/np.cos(np.radians(la)))/math.pi)/2*k
x0,x1=int(xt(W)),int(xt(E)); y0,y1=int(yt(N)),int(yt(S))
def get(a):
    x,y=a
    for i in range(4):
        try: d=urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',timeout=40).read(); break
        except Exception as e: err=e
    im=np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(np.float32)
    return a,im[...,0]*256+im[...,1]+im[...,2]/256-32768
if not os.path.exists('h.npy'):
    big=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    with cf.ThreadPoolExecutor(24) as ex:
        for (x,y),h in ex.map(get,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):
            big[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=h
    from scipy.ndimage import gaussian_filter,map_coordinates
    s=big.shape[1]/(x1-x0+1)*xt(1.)*0
    g=gaussian_filter(big,1.0)
    px=(xt(lons)-x0)*256-.5; py=(yt(lats)-y0)*256-.5
    PY,PX=np.meshgrid(py,px,indexing='ij')
    h=map_coordinates(g,[PY,PX],order=1); np.save('h.npy',h.astype(np.float32))
    print('h',h.min(),h.max())
# colour + landcover
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')
ca=os.path.expanduser('~/.ccr/ca-bundle.crt'); os.environ['CURL_CA_BUNDLE']=ca
rgb=np.zeros((n,n,3),np.float32); lc=np.zeros((n,n,3),np.float32) # built, tree, water
def tile(t):
    la,lo=t; out=[]
    u=f'/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N{la}/ESA_WorldCover_10m_2021_v200_N{la}E{lo}_S2RGBNIR.tif'
    i=np.where((lons>=lo)&(lons<lo+1))[0]; j=np.where((lats>=la)&(lats<la+1))[0]
    if not len(i) or not len(j): return None
    a=None;c=None
    try:
        with rasterio.open(u) as r:
            w=from_bounds(lons[i[0]]-.5*(E-W)/n,lats[j[-1]]-.5*(N-S)/n,lons[i[-1]]+.5*(E-W)/n,lats[j[0]]+.5*(N-S)/n,r.transform)
            a=r.read([1,2,3],window=w,out_shape=(3,len(j),len(i)),resampling=Resampling.average,boundless=True,fill_value=0).astype(np.float32)
    except Exception as e: print(t,'rgb',str(e)[:90])
    try:
        l3=la//3*3; o3=lo//3*3
        with rasterio.open(f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{l3}E{o3}_Map.tif') as r:
            w=from_bounds(lons[i[0]]-.5*(E-W)/n,lats[j[-1]]-.5*(N-S)/n,lons[i[-1]]+.5*(E-W)/n,lats[j[0]]+.5*(N-S)/n,r.transform)
            m=r.read(1,window=w,out_shape=(len(j)*4,len(i)*4),resampling=Resampling.nearest)
            c=np.stack([(m==q).reshape(len(j),4,len(i),4).mean((1,3)) for q in (50,10,80)],-1)
    except Exception as e: print(t,'lc',str(e)[:90])
    return i,j,a,c
with cf.ThreadPoolExecutor(12) as ex:
    for r in ex.map(tile,[(la,lo) for la in range(32,39) for lo in range(125,132)]):
        if r is None: continue
        i,j,a,c=r
        if a is not None: rgb[j[0]:j[-1]+1,i[0]:i[-1]+1]=a.transpose(1,2,0)
        if c is not None: lc[j[0]:j[-1]+1,i[0]:i[-1]+1]=c
np.save('rgb.npy',rgb); np.save('lc.npy',lc)
print(np.percentile(rgb,[1,25,50,75,99]),lc.mean((0,1)))
