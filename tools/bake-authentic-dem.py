"""Bake 16-bit world-referenced DEM for authentic routes, using AWS Terrain Tiles.
Original dataset attribution: USGS SRTM, GMTED2010, NOAA ETOPO1.
30 m sampling; higher-resolution runtime interpolation is not survey data.
"""
import math,json,io,base64,urllib.request,concurrent.futures,tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
root=Path.cwd(); routes=json.loads((root/'tools/osm_routes.json').read_text(encoding='utf8'))
cache=Path(tempfile.gettempdir())/'gt97-terrarium';cache.mkdir(exist_ok=True)
def tile(key):
 z,x,y=key; f=cache/f'{z}-{x}-{y}.png'
 if not f.exists():
  req=urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',headers={'User-Agent':'GrandTrunk97-DEM/1.0'})
  with urllib.request.urlopen(req,timeout=45) as r: data=r.read()
  with Image.open(io.BytesIO(data)) as im: im.verify()
  f.write_bytes(data)
 with Image.open(f) as im: a=np.asarray(im.convert('RGB'),dtype=float)
 return a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
def bake(city):
 p=np.array(routes[city]['points']);lat,lon,alt=p[0]; east=111320*math.cos(math.radians(lat)); north=110540.
 xx=(p[:,1]-lon)*east;zz=(p[:,0]-lat)*north
 step=30; margin=1350
 x0=math.floor((xx.min()-margin)/step)*step;z0=math.floor((zz.min()-margin)/step)*step
 x1=math.ceil((xx.max()+margin)/step)*step;z1=math.ceil((zz.max()+margin)/step)*step
 xs=np.arange(x0,x1+step,step);zs=np.arange(z0,z1+step,step)
 z=13;n=256<<z;lonv=lon+xs/east;latv=np.radians(lat+zs/north)
 px=(lonv/360+.5)*n-.5;py=(.5-np.arcsinh(np.tan(latv))/(2*math.pi))*n-.5
 x,y=np.meshgrid(px,py);i0=np.floor(x).astype(int);j0=np.floor(y).astype(int)
 keys=[(z,i,j) for i in range(i0.min()//256,(i0.max()+1)//256+1) for j in range(j0.min()//256,(j0.max()+1)//256+1)]
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool: tiles=dict(zip(keys,pool.map(tile,keys)))
 dem=np.zeros_like(x)
 for dx in [0,1]:
  for dy in [0,1]:
   i,j=i0+dx,j0+dy; weight=(1-abs(x-i))*(1-abs(y-j))
   for (_,tx,ty),a in tiles.items():
    m=(i//256==tx)&(j//256==ty);dem[m]+=weight[m]*a[j[m]%256,i[m]%256]
 dem=gaussian_filter(dem,.5,mode='nearest');deci=np.rint((dem-alt)*10).astype('<i2')
 print(city,dem.shape,'altitude',float(dem.min()),float(dem.max()),'tiles',len(keys),flush=True)
 return dict(x0=x0,z0=z0,step=step,width=len(xs),height=len(zs),altitude=alt,data=base64.b64encode(deci.tobytes()).decode())
if __name__=='__main__':
 import sys
 cities=sys.argv[1:] or [city for city in routes if city not in ("gwadar","saltrange","swat","hunza")]; dest=root/'assets/terrain-pipeline/authentic-dem.js'
 out=json.loads(dest.read_text('utf8').split('window.GTAuthenticDEM=',1)[1].strip().rstrip(';')) if dest.exists() else {}
 for city in cities:
  if city in ("gwadar","saltrange","swat","hunza"):raise SystemExit("Use bake-expansion-survey.py for expansion near+far DEMs.")
  out[city]=bake(city)
 dest.write_text('// Real elevation data from https://registry.opendata.aws/terrain-tiles/ (SRTM/GMTED2010/ETOPO1).\nwindow.GTAuthenticDEM='+json.dumps(out,separators=(',',':'))+';\n',encoding='utf8')
