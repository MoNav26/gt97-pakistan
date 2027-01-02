"""Fit a game-safe closed centreline to surveyed road coordinates.
Local curvature and separation constraints correct GIS U-turn artifacts,
rather than globally deforming each district."""
import numpy as np,json,base64,subprocess,sys
from scipy.ndimage import gaussian_filter1d,map_coordinates
from scipy.spatial import cKDTree
from pathlib import Path
root=Path.cwd()
routes=json.loads((root/'tools/osm_routes.json').read_text(encoding='utf8'))
dems=json.loads((root/'assets/terrain-pipeline/authentic-dem.js').read_text(encoding='utf8').split('window.GTAuthenticDEM=',1)[1].rstrip().rstrip(';'))
# Read the actual arcade route parameters rather than maintaining duplicate lengths.
meta=json.loads(subprocess.check_output(['node','-e',"global.window=global;require('./vendor/route-data.js');require('./vendor/route-geometry.js');console.log(JSON.stringify(Object.fromEntries(Object.keys(GTRoutesData).map(id=>{let r=GTRouteGeometry.get({id});return [id,[r.N,r.start]]}))))"],text=True))
dest=root/'assets/terrain-pipeline/authentic-paths.js'
out=json.loads(dest.read_text(encoding='utf8').split('window.GTAuthenticPaths=',1)[1].rstrip().rstrip(';')) if dest.exists() else {}
def fit(city):
 q=np.array(routes[city]['points']);src=q[:,[1,0]].copy();src-=src[0];src[:,0]*=111320*np.cos(np.radians(q[0,0]));src[:,1]*=110540
 N,start=meta[city]
 print('Fitting',city,N,start,flush=True)
 def distance(p):return np.r_[0,np.cumsum(np.linalg.norm(np.roll(p,-1,axis=0)-p,axis=1))]
 def resample(p,attrs=None):
  c=distance(p);d=np.arange(N)*c[-1]/N
  result=np.array([np.interp(d,c,np.r_[p[:,i],p[0,i]]) for i in range(2)]).T
  if attrs is not None:return result,np.interp(d,c,np.r_[attrs,attrs[0]])
  return result
 c=distance(src);d=np.arange(N)*c[-1]/N;raw=np.array([np.interp(d,c,np.r_[src[:,i],src[0,i]]) for i in [0,1]]).T
 alt=np.interp(d,c,np.r_[q[:,2]-q[0,2],0.])
 raw=np.roll(raw,-start,axis=0);alt=np.roll(alt,-start)
 p=gaussian_filter1d(raw,7,axis=0,mode='wrap')
 # Prevent genuine GPS turnaround spurs from leaving a zero-radius cap.
 # A wider local curve fitted near a dead end is preferable to drawing a
 # fifteen-metre-wide road twice over itself.
 p,alt=resample(p,alt)
 def angle(p):
  v=np.roll(p,-1,axis=0)-p;t=np.arctan2(v[:,0],v[:,1]);return np.angle(np.exp(1j*(np.roll(t,-1)-t)))
 def repel(p,margin=18):
  pairs=cKDTree(p).query_pairs(margin,output_type='ndarray')
  if len(pairs)==0:return np.zeros_like(p),0
  idx=np.abs(pairs[:,1]-pairs[:,0]);pairs=pairs[np.minimum(idx,N-idx)>19]
  if len(pairs)==0:return np.zeros_like(p),0
  a,b=pairs[:,0],pairs[:,1];dq=p[a]-p[b];d=np.linalg.norm(dq,axis=1);force=dq/np.maximum(d[:,None],.05)*np.maximum(0,margin-d[:,None])*.5
  accum=np.zeros_like(p);count=np.zeros(N);np.add.at(accum,a,force);np.add.at(accum,b,-force);np.add.at(count,a,1);np.add.at(count,b,1)
  return accum/np.maximum(count[:,None],1),len(pairs)
 # A genuine at-grade crossing in the source loop cannot host two
 # simultaneous highway-width roads. Two-opt reconnects the traversed
 # road segments locally at the crossing, reversing the loop between
 # crossing arms while retaining the existing geographic centerlines.
 def crossings(p):
  pairs=cKDTree(p).query_pairs(6,output_type='ndarray')
  idx=np.abs(pairs[:,1]-pairs[:,0]);pairs=pairs[np.minimum(idx,N-idx)>5]
  if not len(pairs):return pairs
  a,b=pairs[:,0],pairs[:,1]
  q=np.roll(p,-1,axis=0)-p;da=q[a];db=q[b];r=p[b]-p[a]
  def cross(x,y):return x[:,0]*y[:,1]-x[:,1]*y[:,0]
  den=cross(da,db);den[np.abs(den)<1e-5]=np.nan
  t=cross(r,db)/den;u=cross(r,da)/den
  return pairs[(t>0)&(t<1)&(u>0)&(u<1)]
 def uncross(p,alt):
  for _ in range(30):
   cuts=crossings(p)
   if not len(cuts):break
   a,b=sorted(cuts[0])
   p[a+1:b+1]=p[a+1:b+1][::-1].copy();alt[a+1:b+1]=alt[a+1:b+1][::-1].copy()
  return resample(p,alt)
 # Keep the accepted Murree pilot reproducible with its original solver.
 if city=='murree':
  for it in range(400):
   turn=angle(p);force,num=repel(p,19)
   risk=gaussian_filter1d(np.maximum(abs(turn)-.12,0),3,mode='wrap')
   w=np.clip(risk*7,0,.75)[:,None]
   adv=gaussian_filter1d(p,5,mode='wrap',axis=0)
   p=p+(adv-p)*w+gaussian_filter1d(force,3,mode='wrap',axis=0)*.65
   if it%4==0:p,alt=resample(p,alt)
 else:
  # Let parallel return arms separate before detecting genuine crossings.
  for it in range(1100):
   if it in (125,200,300,450) and len(crossings(p)):
    print('reconnecting crossing arms',crossings(p).tolist(),flush=True)
    p,alt=uncross(p,alt)
    p=gaussian_filter1d(p,3,axis=0,mode='wrap')
    p,alt=resample(p,alt)
   turn=angle(p);force,num=repel(p,20)
   risk=gaussian_filter1d(np.maximum(abs(turn)-.115,0),3.5,mode='wrap')
   w=np.clip(risk*5,0,.5)[:,None]
   adv=gaussian_filter1d(p,5,mode='wrap',axis=0)
   p=p+(adv-p)*w+gaussian_filter1d(force,3,mode='wrap',axis=0)*.35
   if it%4==0:p,alt=resample(p,alt)
   if it%100==0:print(it, 'max',max(abs(turn)),'bad',sum(abs(turn)>.18),'pairs',num,'rms',np.sqrt(np.mean(cKDTree(raw).query(p)[0]**2)),flush=True)
   if it>450 and it%25==0 and max(abs(turn))<.124 and not repel(p,17)[1] and not len(crossings(p)):break
 p,alt=resample(p,alt);turn=angle(p);force,num=repel(p,17)
 print('final',distance(p)[-1],max(abs(turn)),sum(abs(turn)>.18),num,np.sqrt(np.mean(cKDTree(raw).query(p)[0]**2)),'crossings',crossings(p).tolist(),flush=True)
 if num or len(crossings(p)) or max(abs(turn))>.15:
  raise RuntimeError(f'{city} did not meet geometric clearance/curvature requirements')
 # Ground the fitted road in the same high-resolution terrain raster.
 # The previous Open-Meteo profile is retained at reduced weight to avoid
 # interpreting trees and roof elevations as road surface.
 dem=dems[city]
 a=np.frombuffer(base64.b64decode(dem['data']),dtype='<i2').reshape(dem['height'],dem['width']).astype(float)*.1
 coords=np.vstack(((p[:,1]-dem['z0'])/dem['step'],(p[:,0]-dem['x0'])/dem['step']))
 ground=map_coordinates(a,coords,order=3,mode='nearest')
 alt=.35*alt+.65*gaussian_filter1d(ground,4,mode='wrap')
 out={'city':city,'count':N,'start':start,'east':np.round(p[:,0],3).tolist(),'north':np.round(p[:,1],3).tolist(),'elevation':np.round(alt,3).tolist()}
 return out
if __name__=='__main__':
 for city in sys.argv[1:] or list(meta):
  if city not in meta:raise SystemExit("Use bake-expansion-survey.py for expansion routes.")
  out[city]=fit(city)
  # Keep existing valid cities and make progress durable after each fit.
  dest.write_text('// OSM centreline with local game-width constraints. See tools/fit-authentic-route.py.\nwindow.GTAuthenticPaths='+json.dumps(out,separators=(',',':'))+';\n',encoding='utf8')
