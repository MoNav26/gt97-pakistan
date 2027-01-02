from pathlib import Path
import json,math,re,base64,collections
import numpy as np
import shapely
from shapely.geometry import Polygon,LineString
from shapely.ops import polygonize,unary_union
from scipy.spatial import cKDTree
cities=['gwadar','saltrange','swat','hunza']
labels={'gwadar':'Gwadar','saltrange':'Kallar Kahar','swat':'Mingora','hunza':'Aliabad'}
selected={'gwadar':1,'saltrange':0,'swat':4,'hunza':0}
root=Path('.');geometry=json.loads(Path('scratch/geometry.json').read_text('utf8'))
routes=json.loads(Path('tools/osm_routes.json').read_text('utf8'))
dems=json.loads(Path('assets/terrain-pipeline/authentic-dem.js').read_text('utf8').split('window.GTAuthenticDEM=',1)[1].strip().rstrip(';'))
lanes=json.loads(Path('vendor/road-lane-data.js').read_text('utf8').split('window.GTRoadLaneData=',1)[1].strip().rstrip(';'))
signpath=Path('vendor/geo-signage.js'); signs=signpath.read_text('utf8')
match=re.search(r',data=(\{.*?\});\n',signs); assert match
sign_data=json.loads(match.group(1))
surveys={};audit={}
def clean_name(t):
 n=(t.get('name:en') or t.get('name') or t.get('ref') or '').strip()
 if re.search(r'\b(parking|driveway|service road|u[ -]?turn|metro ?bus)\b',n,re.I):return ''
 return re.sub(r'\s+',' ',n)[:64]
def compress(rows):
 out=[]
 for n,*rest in rows:
  if not out or out[-1][1:]!=rest:out.append([int(n),*rest])
 return out
def lane(t):
 ow=t.get('oneway','').lower() in ('yes','1','true','-1') or t.get('junction')=='roundabout' or (t.get('highway') in ('motorway','motorway_link') and t.get('oneway')!='no')
 try:n=int(t.get('lanes','0'))
 except (ValueError,TypeError):n=0
 if ow and n in (1,2,3,4):return [n,1,1]
 if not ow and n in (2,4):return [n,0,1]
 return [2,int(ow),0]
def build(city):
 r=geometry[city];N=r['N'];p=np.c_[r['east'],r['north']];h=np.array(r['heading']);centres=p+[r['originE'],r['originN']]
 lat,lon=routes[city]['points'][0][:2];scale=111320*np.cos(np.radians(lat))
 project=lambda a:np.c_[(np.asarray(a)[:,1]-lon)*scale,(np.asarray(a)[:,0]-lat)*110540]
 target=LineString(np.r_[centres,centres[:1]])
 tree=cKDTree(centres)
 raw=np.array(routes[city]['points']);q=project(raw[:,:2]);a=q;b=np.roll(q,-1,axis=0);v=b-a;ls=(v*v).sum(axis=1)
 candidate=json.loads(Path(f'scratch/loops-{city}.json').read_text('utf8'))[selected[city]]
 tags=candidate['tags'];assert len(tags)==len(a)
 src=json.loads(Path(f'scratch/surroundings-{city}.json').read_text('utf8'))
 names=[];lane_rows=[]
 places=[(project([[la,lo]])[0],name) for _,la,lo,name,_ in src['places'] if name]
 for n in range(0,N,24):
  k=min(N-1,n+12);point=centres[k];frac=np.clip(((point-a)*v).sum(axis=1)/np.maximum(ls,.000001),0,1)
  d=np.linalg.norm(point-(a+frac[:,None]*v),axis=1);j=int(np.argmin(d))
  t=tags[j];road=clean_name(t) if d[j]<28 else ''
  near=labels[city]
  if places:
   ds=[np.linalg.norm(point-x) for x,_ in places];i=int(np.argmin(ds))
   if ds[i]<1700:near=places[i][1]
  names.append([n,road,near]);lane_rows.append([n,*lane(t)])
 lane_runs=compress(lane_rows);name_runs=compress(names)
 lanes[city]={'count':N,'runs':lane_runs}
 sign_data[city]={'count':N,'modes':{'authentic':name_runs}}
 # Actual water polygons, including joined outer relation members. Do not invent river width from a line.
 polygons=[];boundary=[]
 for wid,t,coords in src['water']:
  if t.get('natural')!='water' and t.get('waterway')!='riverbank':continue
  pts=project(coords)
  if len(pts)>3 and np.allclose(pts[0],pts[-1]):
   pg=Polygon(pts)
   if pg.is_valid and pg.area>20:polygons.append(pg)
  elif len(pts)>2:boundary.append(LineString(pts))
 if boundary:
  polygons.extend(p for p in polygonize(unary_union(boundary)) if p.area>20)
 mapped_water=unary_union(polygons) if polygons else None
 dem=dems[city];xx,zz=np.meshgrid(dem['x0']+dem['step']*np.arange(dem['width']),dem['z0']+dem['step']*np.arange(dem['height']))
 mask=np.zeros(xx.shape,np.uint8)
 if mapped_water is not None:mask=shapely.contains_xy(mapped_water,xx,zz).astype(np.uint8)
 if mask.any():dem['water']=base64.b64encode(mask.tobytes()).decode()
 # Keep compact real buildings from within the actual 220m strip, prioritize roadside.
 count_centres=[];rows=[];stats=collections.Counter()
 for wid,t,coords in src['buildings']:
  if t.get('building') in ('construction','ruins','demolished','roof'):continue
  pg=Polygon(project(coords));stats['source']+=1
  if not pg.is_valid or pg.area<16 or pg.area>15000:continue
  c=np.array(pg.centroid.coords[0]);dist,n=tree.query(c);n=int(n)
  if dist>230:continue
  count_centres.append(c)
  if pg.distance(target)<12.2 or abs(r['turn'][n])>.027:continue
  if mapped_water is not None and pg.intersects(mapped_water):continue
  pg=pg.simplify(.65,preserve_topology=True)
  if pg.geom_type!='Polygon' or len(pg.exterior.coords)>32:continue
  delta=np.array(pg.exterior.coords[:-1])-centres[n];sn,cs=math.sin(h[n]),math.cos(h[n])
  lateral=-delta[:,0]*cs+delta[:,1]*sn;along=delta[:,0]*sn+delta[:,1]*cs
  side=np.sign(lateral[0]);limit=(r['left'] if side>0 else r['right'])[n]
  if min(lateral*side)<17 or max(lateral*side)>limit-2:continue
  try:height=float(t.get('height',''))
  except (ValueError,TypeError):
   try:height=3.15*float(t.get('building:levels',''))
   except (ValueError,TypeError):height=0
  if not 2<=height<=18:height=0
  if height==0:height=round(min(9.4,3.15+max(0.,min(6.25,pg.area*.011))),1)
  row=[n,height,*np.round(np.c_[lateral,along].flatten(),2).tolist()]
  rows.append((float(dist),wid,row))
 rows.sort(key=lambda x:x[0]);rows=rows[:2000];rows.sort(key=lambda x:x[2][0])
 # Use mapped settlement density to guide existing regional art. Sparse map coverage stays explicitly stylised.
 if count_centres:
  density=np.asarray(cKDTree(count_centres).query_ball_point(centres,100,return_length=True))
 else:density=np.zeros(N)
 settled=(density>=5).astype(int)
 # Geographic intersections: only actual branches sharing an OSM node with the selected road traversal.
 road_ids=set(candidate['nodes']);branch={}
 road_rows=json.loads(Path(f'scratch/osm-{city}.online.json').read_text('utf8'))['roads']
 adjacent={n:set() for n in road_ids}
 for x,y in zip(candidate['nodes'],candidate['nodes'][1:]+candidate['nodes'][:1]):adjacent[x].add(y);adjacent[y].add(x)
 node_pos=dict(zip(candidate['nodes'],project(candidate['coords'])))
 for wid,t,coords in road_rows:
  for i,n in enumerate(coords):
   nid=n[0]
   if nid not in road_ids:continue
   d,k=tree.query(node_pos[nid]);k=int(k)
   if d>14:continue
   for j in [i-1,i+1]:
    if j<0 or j>=len(coords) or coords[j][0] in adjacent[nid]:continue
    diff=project([coords[j][1:]])[0]-node_pos[nid]
    lateral=-diff[0]*np.cos(h[k])+diff[1]*np.sin(h[k])
    if abs(lateral)>min(float(np.linalg.norm(diff))*.4,3):
     branch[k]=branch.get(k,0)|(1 if lateral>0 else 2)
 crossings=sorted([n,m] for n,m in branch.items())
 result={'N':N,'start':r['start'],'buildings':[row for _,_,row in rows],'crossings':crossings,'settled':base64.b64encode(bytes(settled.tolist())).decode()}
 audit[city]={'source_buildings':stats['source'],'nearby':len(count_centres),'placed':len(rows),'building_way_ids':[wid for _,wid,_ in rows],'mapped_crossing_candidates':len(crossings),'named_sign_runs':sum(bool(x[1]) for x in name_runs),'water_polygons':len(polygons),'water_grid_cells':int(mask.sum()),'lanes':dict(collections.Counter(tuple(row[1:]) for row in lane_rows)) if False else [list(k)+[v] for k,v in collections.Counter(tuple(row[1:]) for row in lane_rows).items()]}
 print(city,{k:v for k,v in audit[city].items() if k!='building_way_ids'},flush=True)
 return result
for city in cities:surveys[city]=build(city)
Path('assets/terrain-pipeline/authentic-expansion-surroundings.js').write_text('// © OpenStreetMap contributors, ODbL 1.0. Surveyed public road surroundings; transform and placement are game-safe.\nwindow.GTAuthenticSurroundings='+json.dumps(surveys,ensure_ascii=False,separators=(',',':'))+';\n','utf8')
Path('assets/terrain-pipeline/authentic-dem.js').write_text('// Real elevation data from https://registry.opendata.aws/terrain-tiles/ (SRTM/GMTED2010/ETOPO1); separately mapped OSM water cells are ODbL.\nwindow.GTAuthenticDEM='+json.dumps(dems,separators=(',',':'))+';\n','utf8')
Path('vendor/road-lane-data.js').write_text('// © OpenStreetMap contributors (ODbL). Contemporary cached way tags; 1997 lane counts are approximations.\nwindow.GTRoadLaneData='+json.dumps(lanes,separators=(',',':'))+';\n','utf8')
signpath.write_text(signs[:match.start(1)]+json.dumps(sign_data,ensure_ascii=False,separators=(',',':'))+signs[match.end(1):],'utf8')
Path('scratch/survey-audit.json').write_text(json.dumps(audit,indent=2,ensure_ascii=False),'utf8')
