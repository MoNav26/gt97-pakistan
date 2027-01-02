from pathlib import Path
import math, json, sys, io, base64, urllib.request, time, concurrent.futures, tempfile
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates,gaussian_filter1d
from scipy.spatial import cKDTree
from shapely.geometry import LineString,Point,Polygon
from shapely import contains_xy
ROOT=Path.cwd();cache=Path(tempfile.gettempdir())/'gt97-terrarium';cache.mkdir(exist_ok=True)
def tile(key):
 z,x,y=key;f=cache/f'{z}-{x}-{y}.png'
 if not f.exists():
  request=urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',headers={'User-Agent':'GrandTrunk97-DEM/1.0'})
  err=None
  for tries in range(3):
   try:
    with urllib.request.urlopen(request,timeout=25) as resp:raw=resp.read()
    with Image.open(io.BytesIO(raw)) as im:im.verify()
    f.write_bytes(raw);break
   except Exception as e:err=e;time.sleep(2+tries)
  if not f.exists():raise RuntimeError(f'Unable to fetch verified DEM tile {key}: {err}')
 with Image.open(f) as im:
  pix=np.asarray(im.convert('RGB'),dtype=float)
 return pix[:,:,0]*256+pix[:,:,1]+pix[:,:,2]/256-32768
def sample_grid(lat,lon,x0,z0,x1,z1,step,z):
 east=111320*math.cos(math.radians(lat));north=110540.
 xs=np.arange(x0,x1+step*.5,step);zs=np.arange(z0,z1+step*.5,step)
 n=256<<z;lonv=lon+xs/east;latv=np.radians(lat+zs/north)
 px=(lonv/360+.5)*n-.5;py=(.5-np.arcsinh(np.tan(latv))/(2*math.pi))*n-.5
 x,y=np.meshgrid(px,py);i0=np.floor(x).astype(int);j0=np.floor(y).astype(int)
 keys=[(z,i,j) for i in range(i0.min()//256,(i0.max()+1)//256+1) for j in range(j0.min()//256,(j0.max()+1)//256+1)]
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:tiles=dict(zip(keys,pool.map(tile,keys)))
 dem=np.zeros_like(x)
 for dx in [0,1]:
  for dy in [0,1]:
   i,j=i0+dx,j0+dy;weight=(1-abs(x-i))*(1-abs(y-j))
   for (_,tx,ty),a in tiles.items():
    m=(i//256==tx)&(j//256==ty);dem[m]+=weight[m]*a[j[m]%256,i[m]%256]
 return gaussian_filter(dem,.5,mode='nearest')
def pack_grid(dem,x0,z0,step,alt):
 rel=dem-alt;quant=.1 if max(abs(rel.min()),abs(rel.max()))<=3276.6 else .2
 if max(abs(rel.min()),abs(rel.max()))>32767*quant:raise ValueError('relative DEM overflow')
 values=np.rint(rel/quant)
 assert values.min()>=-32768 and values.max()<=32767
 return dict(x0=int(x0),z0=int(z0),step=step,width=dem.shape[1],height=dem.shape[0],altitude=float(alt),quantization=quant,data=base64.b64encode(values.astype('<i2').tobytes()).decode())
def load_js(p,variable):
 return json.loads(Path(p).read_text('utf8').split(variable+'=',1)[1].strip().rstrip(';'))
def write_js(p,var,data,header):
 Path(p).write_text(header+'\nwindow.'+var+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n','utf8')
def bake(city,candidate):
 # preserve raw geographic datum, and derive actual route and surrounding terrain consistently.
 p=np.array(candidate['coords']);lat,lon=p[0]
 scale=111320*math.cos(math.radians(lat))
 raw=np.c_[(p[:,1]-lon)*scale,(p[:,0]-lat)*110540]
 q=np.array(candidate['fit']);fit=np.c_[(q[:,1]-lon)*scale,(q[:,0]-lat)*110540]
 margin=1450;step=30
 x0=math.floor((min(raw[:,0].min(),fit[:,0].min())-margin)/step)*step;z0=math.floor((min(raw[:,1].min(),fit[:,1].min())-margin)/step)*step
 x1=math.ceil((max(raw[:,0].max(),fit[:,0].max())+margin)/step)*step;z1=math.ceil((max(raw[:,1].max(),fit[:,1].max())+margin)/step)*step
 dem=sample_grid(lat,lon,x0,z0,x1,z1,step,13)
 def ground(xy):return map_coordinates(dem,np.vstack(((xy[:,1]-z0)/step,(xy[:,0]-x0)/step)),order=1,mode='nearest')
 alt=float(ground(raw[:1])[0]);rawAlt=ground(raw)
 heights=gaussian_filter1d(ground(fit)-alt,4,mode='wrap')
 near=pack_grid(dem,x0,z0,step,alt)
 # Real broader panorama: 15 km radius, 24 km for high Hunza ridges, coarse 120/180 m.
 extent=22500 if city=='hunza' else 12500;farstep=180 if city=='hunza' else 120
 centre=fit.mean(axis=0);a0=math.floor((centre[0]-extent)/farstep)*farstep;b0=math.floor((centre[1]-extent)/farstep)*farstep
 a1=math.ceil((centre[0]+extent)/farstep)*farstep;b1=math.ceil((centre[1]+extent)/farstep)*farstep
 wide=sample_grid(lat,lon,a0,b0,a1,b1,farstep,11)
 near['wide']=pack_grid(wide,a0,b0,farstep,alt)
 print(city,'DEM',dem.shape,'near absolute',round(float(dem.min()),1),round(float(dem.max()),1),'far absolute',round(float(wide.min()),1),round(float(wide.max()),1),'quanta',near['quantization'],near['wide']['quantization'],flush=True)
 # Record measured path data; raw source vertices and IDs independently verify connected path.
 distance=np.linalg.norm(np.roll(raw,-1,axis=0)-raw,axis=1);length=float(distance.sum())
 source=json.loads(Path(f'scratch/osm-{city}.online.json').read_text('utf8'))['roads']
 allowed=set();waytags={}
 for wid,t,ns in source:
  if wid not in candidate['way_ids']:continue
  ow=t.get('oneway','').lower();one=ow in ('yes','1','true','-1') or (t.get('highway') in ('motorway','motorway_link') and ow!='no') or t.get('junction')=='roundabout'
  for a,b in zip(ns,ns[1:]):
   if ow!='-1':allowed.add((wid,a[0],b[0]))
   if not one or ow=='-1':allowed.add((wid,b[0],a[0]))
  waytags[str(wid)]={k:t[k] for k in ('highway','oneway','junction','lanes','name:en','name','ref','surface','access','motor_vehicle','motorcar') if k in t}
 nodes=candidate['nodes'];pairs=list(zip(candidate['way_ids'],nodes,nodes[1:]+nodes[:1]))
 assert len(set(nodes))==len(nodes) and all(x in allowed for x in pairs),'disconnected or illegal route'

 row={'name':city,'source':'OpenStreetMap contributors / Overpass API retrieved 2027-01-02; AWS Terrain Tiles (SRTM/GMTED2010/ETOPO1)','license':'ODbL 1.0 (https://www.openstreetmap.org/copyright)','target_km':round(length/1000,2),'raw_distance_km':round(length/1000,3),'poly_distance_km':round(length/1000,3),'ele_min_m':round(float(rawAlt.min()),1),'ele_max_m':round(float(rawAlt.max()),1),'ele_gain_m':round(float(np.maximum(0,np.roll(rawAlt,-1)-rawAlt).sum()),1),'points':np.round(np.c_[p,rawAlt],7).tolist(),'osm_node_ids':candidate['nodes'],'osm_way_ids':candidate['way_ids'],'osm_way_tags':waytags,'verified_directed_edges':len(pairs)}
 path={'city':city,'count':len(fit),'start':0,'east':np.round(fit[:,0],3).tolist(),'north':np.round(fit[:,1],3).tolist(),'elevation':np.round(heights,3).tolist()}
 return row,near,path
if __name__=='__main__':
 routes=json.loads(Path('tools/osm_routes.json').read_text('utf8'))
 dems=load_js('assets/terrain-pipeline/authentic-dem.js','GTAuthenticDEM')
 paths=load_js('assets/terrain-pipeline/authentic-paths.js','GTAuthenticPaths')
 for city in sys.argv[1:]:
  candidate=json.loads(Path(f'scratch/loops-{city}.json').read_text('utf8'))[{'gwadar':1,'saltrange':0,'swat':4,'hunza':0}[city]]
  routes[city],dems[city],paths[city]=bake(city,candidate)
  Path('tools/osm_routes.json').write_text(json.dumps(routes,ensure_ascii=False,indent=2)+'\n','utf8')
  write_js('assets/terrain-pipeline/authentic-dem.js','GTAuthenticDEM',dems,'// Real elevation data from https://registry.opendata.aws/terrain-tiles/ (SRTM/GMTED2010/ETOPO1).')
  write_js('assets/terrain-pipeline/authentic-paths.js','GTAuthenticPaths',paths,'// OSM centreline with local game-width constraints. See tools/fit-authentic-route.py and tools/bake-expansion-survey.py.')
