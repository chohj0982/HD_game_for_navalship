import sys,json,os,pyarrow as pa,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely,functools,operator
A={'RKPK':(35.1797,128.938),'RKSI':(37.4625,126.439),'RKSS':(37.558,126.794),'RKPC':(33.509,126.493),'RJFF':(33.586,130.4505),'RKNY':(38.0613,128.669),'RKJY':(34.8423,127.617)}
kind=sys.argv[1]; pa.set_io_thread_count(64)
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'],tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
p='overturemaps-us-west-2/release/2026-12-16.0/'+('theme=base/type=infrastructure' if kind=='infra' else 'theme=buildings/type=building')
d=ds.dataset(p,filesystem=s,format='parquet')
f=functools.reduce(operator.or_,[(pc.field('bbox','xmin')>o-.055)&(pc.field('bbox','xmin')<o+.055)&(pc.field('bbox','ymin')>a-.04)&(pc.field('bbox','ymin')<a+.04) for a,o in A.values()])
cols=['id','class','subtype','names','geometry']+(['height','num_floors'] if kind!='infra' else [])
if kind=='infra': f=f&(pc.field('subtype')=='airport')
t=d.to_table(columns=cols,filter=f).to_pylist()
out=[[r['class'],r['subtype'],(r['names'] or {}).get('primary'),r.get('height'),r.get('num_floors'),json.loads(shapely.to_geojson(shapely.from_wkb(r['geometry'])))] for r in t]
json.dump(out,open(kind+'.json','w')); print(kind,len(out))
