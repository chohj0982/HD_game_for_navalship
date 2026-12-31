import numpy as np
from PIL import Image
h=np.load('h.npy');rgb=np.load('rgb.npy');lc=np.load('lc.npy');n=2048
has=rgb.sum(-1)>0
water=np.where(has,lc[...,2],1.0); water=np.where((h<=-2)&(~has|(lc[...,2]>.2)),1,water)
hh=np.clip(h,0,1960)*(1-np.clip(water*2-1,0,1)*(h<8))
v=np.round(np.sqrt(hh/1960)*255).astype(np.uint8)
Image.fromarray(v).save('/tmp/geo/height.webp',lossless=True,quality=100,method=6)
c=np.clip(rgb/2300,0,1)**(1/1.75)
sea=np.array([.05,.13,.2]); c=c*(1-water[...,None])+sea*water[...,None]
Image.fromarray((c*255).astype(np.uint8)).save('color.webp',quality=72,method=6)
Image.fromarray((np.clip(water,0,1)*255).astype(np.uint8)).save('water.webp',quality=70,method=6)
m=np.stack([lc[...,0],lc[...,1],lc[...,0]*0],-1).reshape(1024,2,1024,2,3).mean((1,3))
Image.fromarray((m*255).astype(np.uint8)).save('cover.webp',quality=70,method=6)
Image.fromarray((c*255).astype(np.uint8)).resize((1000,1000)).save('prev.jpg')
