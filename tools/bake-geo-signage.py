"""Bake location-identification signs from nearby named OpenStreetMap ways/places.

Data © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright
Coordinates are current map geography, not an archival 1997 street-name survey.
Default reuses scratch/geosignage-overpass.json; --refresh queries small city boxes.
Arcade signage follows the approximate source-road traversal rather than its
warped game-space positions; authentic signage uses the fitted GPS centrelines.
"""
import argparse,collections,concurrent.futures,json,math,re,urllib.parse,urllib.request
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent.parent
routes=json.loads((root/'tools/osm_routes.json').read_text('utf8'))
paths=json.loads((root/'assets/terrain-pipeline/authentic-paths.js').read_text('utf8').split('window.GTAuthenticPaths=',1)[1].strip().rstrip(';'))
expansion=("gwadar","saltrange","swat","hunza")
routes={k:v for k,v in routes.items() if k not in expansion}
cache=root/'scratch/geosignage-overpass.json'
def fetch(item):
 city,row=item;pts=row['points'];lat=[r[0] for r in pts];lon=[r[1] for r in pts]
 b=f"{min(lat)-.003:.6f},{min(lon)-.003:.6f},{max(lat)+.003:.6f},{max(lon)+.003:.6f}"
 q=f'[out:json][timeout:45];(way["highway"]["name"]["highway"!~"footway|path|cycleway|steps|pedestrian|service|track"]({b});node["place"~"suburb|quarter|neighbourhood|locality|village|town"]["name"]({b});way["place"~"suburb|quarter|neighbourhood|locality"]["name"]({b});relation["place"~"suburb|quarter|neighbourhood|locality"]["name"]({b});node["junction"]["name"]({b}););out geom;'
 params=urllib.parse.urlencode({'data':q})
 for endpoint in ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']:
  try:
   req=urllib.request.Request(endpoint+'?'+params,headers={'User-Agent':'GrandTrunk97-OSM-Geographic-Signage/1.0'})
   with urllib.request.urlopen(req,timeout=70) as r:data=json.load(r)
   if not data.get('elements'):raise ValueError(str(data.get('remark','empty')))
   print(city,len(data['elements']),flush=True);return city,data
  except Exception as e: print('retry',city,endpoint,e,flush=True)
 raise RuntimeError('No mapped data for '+city)

def source_name(tags):
 n=(tags.get('name:en') or tags.get('name') or '').strip()
 return re.sub(r'\s+',' ',n)[:64]
def normal(n):
 return re.sub(r'[\s.\-’\']+',' ',n.casefold()).strip()
def named_road(tags):
 n=source_name(tags)
 # Do not put post-period infrastructure/POI labels or unnamed service
 # roads on a historic-looking street sign; fall back to the nearby area.
 if len(n)<3 or re.search(r'(^exit\b|\bu[ -]?turn\b|\bservice road\b|metro ?bus|\bbrt\b|\bparking\b|\boffice\b|tertiary road|flyover|underpass|bahria|\blink\b)',n,re.I):return ''
 return n
def choose_mode(items):
 if not items:return ''
 return collections.Counter(items).most_common(1)[0][0]
def pack(rows,N):
 # Station runs, wrap at the canonical route start. Each row is [start, name, nearby place].
 out=[]
 for n,*v in rows:
  if not out or out[-1][1:]!=v:out.append([n,*v])
 return out
def bake(city,data):
 q=np.array(routes[city]['points']);lat,lon=q[0][:2];east=111320*np.cos(np.radians(lat));north=110540
 def project(coords):
  arr=np.array(coords,dtype=float)
  return np.column_stack(((arr[:,1]-lon)*east,(arr[:,0]-lat)*north))
 roads=[];areas=[];evidence={}
 for el in data['elements']:
  tags=el.get('tags',{});name=named_road(tags) if 'highway' in tags else source_name(tags)
  if not name:continue
  geom=el.get('geometry') or []
  geo=[[p['lat'],p['lon']] for p in geom if 'lat' in p and 'lon' in p]
  ref=f"{el['type']}/{el['id']}"
  if 'highway' in tags and len(geo)>1:
   pts=project(geo);d=np.diff(pts,axis=0);lens=np.linalg.norm(d,axis=1)
   key=normal(name)
   evidence.setdefault(key,{'name':name,'refs':set(),'kind':'road'})
   evidence[key]['refs'].add(ref)
   for a,b,l in zip(pts,d,lens):
    if l>.15:roads.append((a,b/l,l,key,1.5 if tags['highway']=='residential' else 0.))
  elif tags.get('place') in ['suburb','quarter','neighbourhood','locality','village','town']:
   if 'lat' in el:pt=project([[el['lat'],el['lon']]])[0]
   elif geo:pt=project(geo).mean(axis=0)
   else:continue
   key=normal(name)
   evidence.setdefault(key,{'name':name,'refs':set(),'kind':'place'})
   evidence[key]['refs'].add(ref)
   radius={'suburb':850,'quarter':450,'neighbourhood':425,'locality':300,'village':850,'town':1400}[tags['place']]
   # A place point is only a proximity hint, never a boundary or direction.
   areas.append((pt,key,radius))
 a=np.array([r[0] for r in roads]);u=np.array([r[1] for r in roads]);lens=np.array([r[2] for r in roads]);keys=[r[3] for r in roads];penalty=np.array([r[4] for r in roads])
 fit=paths[city];N=fit['count'];start=fit['start']
 real=np.column_stack((fit['east'],fit['north']))
 src=project(q[:,:2]);dist=np.r_[0,np.cumsum(np.linalg.norm(np.roll(src,-1,axis=0)-src,axis=1))]
 d=np.arange(N)*dist[-1]/N;arc=np.array([np.interp(d,dist,np.r_[src[:,i],src[0,i]]) for i in range(2)]).T
 arc=np.roll(arc,-start,axis=0)
 modes={}; audit={}; used=set()
 for layout,p in [('authentic',real),('arcade',arc)]:
  step=np.linalg.norm(np.roll(p,-1,axis=0)-p,axis=1).sum()/N
  stride=max(4,round(18/step));samples=[];distances=[]
  for n in range(0,N,stride):
   loc=p[n];t=p[(n+5)%N]-p[(n-5)%N];t/=max(np.linalg.norm(t),.001)
   v=loc-a;along=np.clip(np.sum(v*u,axis=1),0,lens)
   dd=np.linalg.norm(v-u*along[:,None],axis=1)
   score=dd+7*(1-np.abs(u@t))+penalty;k=int(np.argmin(score))
   # A match beyond 26 m may be a different parallel street. Use broad place instead.
   road=keys[k] if dd[k]<=26 and score[k]<=32 else ''
   near='';nearest=1e9
   for pt,key,radius in areas:
    ds=float(np.linalg.norm(pt-loc))
    if ds<radius and ds/radius<nearest:near=key;nearest=ds/radius
   samples.append([n,road,near])
   if road:distances.append(float(dd[k]))
  # Remove isolated junction-name flashes; preserve all longer actual roads.
  clean=[r[:] for r in samples]
  for j in range(1,len(samples)-1):
   if samples[j-1][1] and samples[j-1][1]==samples[j+1][1] and samples[j][1]!=samples[j-1][1]:
    clean[j][1]=samples[j-1][1]
  # Merge case/punctuation aliases under the exact source spelling chosen above.
  for n,road,near in clean:
   if road:used.add(road)
   if near:used.add(near)
  display=[[n,evidence[road]['name'] if road else '',evidence[near]['name'] if near else ''] for n,road,near in clean]
  modes[layout]=pack(display,N)
  # HUD identity changes at sensible 500–700m station blocks. Determine its
  # exact label from the current station when entering, not a fabricated area.
  actual_names=[r[1] for r in display if r[1]]
  audit[layout]={'route_samples':len(samples),'road_matches':len(distances),'median_error_m':round(float(np.median(distances)),2) if distances else None,'sign_runs':len(modes[layout]),'roads':dict(collections.Counter(actual_names).most_common())}
  print(city,layout,'match',len(distances),'/',len(samples),'names',list(dict.fromkeys(actual_names)),flush=True)
 return {'count':N,'modes':modes}, {'coverage':audit,'sources':[{**evidence[k],'refs':sorted(evidence[k]['refs'])} for k in sorted(used)]}

parser=argparse.ArgumentParser();parser.add_argument('--refresh',action='store_true');args=parser.parse_args()
if args.refresh or not cache.exists():
 cache.parent.mkdir(parents=True,exist_ok=True)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:raw=dict(ex.map(fetch,routes.items()))
 cache.write_text(json.dumps(raw,ensure_ascii=False),'utf8')
else:raw=json.loads(cache.read_text('utf8'))
existing=(root/'vendor/geo-signage.js').read_text('utf8')
m=re.search(r',data=(\{.*?\});\n',existing)
data={k:v for k,v in json.loads(m.group(1)).items() if k in expansion} if m else {}
audit={}
for city in routes:data[city],audit[city]=bake(city,raw[city])
source="© OpenStreetMap contributors, ODbL; https://www.openstreetmap.org/copyright"
(root/'tools/geosignage-audit.json').write_text(json.dumps({'source':source,'notes':'Current mapped road/place names; place proximity is not a boundary; uncertain matches use general city labels. Sources are public OSM object type/id.','cities':audit},ensure_ascii=False,indent=2)+'\n','utf8')
runtime=r"""
(function(root){
  'use strict';
  const cityLabels={karachi:'Karachi',lahore:'Lahore',islamabad:'Islamabad',peshawar:'Peshawar',quetta:'Quetta',murree:'Murree',gwadar:'Gwadar',saltrange:'Salt Range',swat:'Swat Valley',hunza:'Hunza'};
  function get(city,layout,station,N){
    const src=data[city], label=cityLabels[city]||String(city||'Pakistan');
    const generic={road:'',near:'',primary:label+' streets',secondary:label+' circuit',city:label,displayId:city+'-0'};
    if(!src||!src.modes[layout==='authentic'?'authentic':'arcade']){
      const track=root.NFSTracks?.[city];
      if(!track?.region)return generic;
      const f=((station%N+N)%N)/N;
      const sector=track.zones.find(z=>f>=z.startFrac&&f<z.endFrac);
      return sector?{...generic,city:track.city,primary:sector.name,secondary:track.city,displayId:city+'-'+sector.id}:generic;
    }
    const mode=layout==='authentic'?'authentic':'arcade', count=src.count;
    const shift=root.GTRouteGeometry?.gridOffset?.(city,layout)||0;
    const n=(((station%N+N)%N)/N*count+shift)%count, rows=src.modes[mode];
    let lo=0,hi=rows.length-1;
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(rows[mid][0]<=n)lo=mid;else hi=mid-1;}
    const [at,road,near]=rows[lo], hasNear=near&&near.toLowerCase()!==label.toLowerCase();
    const primary=road||(hasNear?'Near '+near:label+' streets');
    const secondary=road&&hasNear?'NEAR '+near+' · '+label:label+' circuit';
    // Longer station blocks avoid frequent banners at racing speed.
    const sectors=Math.max(6,Math.round(count/330));
    return {road,near,primary,secondary,city:label,displayId:city+'-'+mode+'-'+Math.floor(n/count*sectors)};
  }
  function zone(stage,station,N,original){
    if(!stage||!original||(stage.region&&stage.layout!=='authentic'))return original;
    const s=get(stage.id,stage.layout,station,N);
    // Original id retained for weather/audio and authored stage mechanics.
    return {...original,name:s.primary,subtitle:s.road?(s.near&&s.near!==s.city?'Near '+s.near+' · '+s.city:s.city+' · mapped road'):s.secondary,displayId:s.displayId};
  }
  const boardPlans=new Map();
  function roadBoards(city,layout,N,metres){
    const key=city+':'+layout+':'+N+':'+metres;
    if(boardPlans.has(key))return boardPlans.get(key);
    const runs=[],wrap=n=>(n%N+N)%N;
    const norm=s=>String(s||'').trim().toLowerCase();
    for(let n=0;n<N;n++){
      const label=norm(get(city,layout,n,N).primary);
      if(!runs.length||runs.at(-1).label!==label)runs.push({at:n,end:n+1,label});
      else runs.at(-1).end=n+1;
    }
    if(runs.length>1&&runs[0].label===runs.at(-1).label){
      const first=runs.shift();runs.at(-1).end=first.end+N;
    }
    const step=Math.max(.5,metres||2.4),margin=Math.max(8,Math.round(32/step)),minGap=Math.round(190/step),grid=Math.ceil(60/step);
    const candidates=[];
    for(const run of runs){
      const length=(run.end-run.at)*step;
      if(length<220)continue; // briefly crossed or unstable labels are not a new roadside stretch
      candidates.push({n:wrap(run.at+margin),entry:true,length});
      if(length>=440)candidates.push({n:wrap(run.end-margin),entry:false,length});
    }
    // A transition board can serve both the previous exit and next entrance.
    // Prioritise entrances and long, stable named stretches; deduplicate across
    // both sides of the loop so the lap seam never creates a pair of boards.
    const gap=(a,b)=>Math.min(Math.abs(a-b),N-Math.abs(a-b));
    const selected=[];
    for(const c of candidates.sort((a,b)=>Number(b.entry)-Number(a.entry)||b.length-a.length||a.n-b.n)){
      if(gap(c.n,0)<grid||selected.some(n=>gap(n,c.n)<minGap))continue;
      selected.push(c.n);
    }
    const plan=new Set(selected.sort((a,b)=>a-b));boardPlans.set(key,plan);return plan;
  }
  function placeRoadBoard(city,layout,n,N,metres){return roadBoards(city,layout,N,metres).has(n);}
  root.GTGeoSignage={get,zone,roadBoards,placeRoadBoard,source:SOURCE};
})(window);
"""
js='// Generated by tools/bake-geo-signage.py. '+source+'\n(function(){ const SOURCE='+json.dumps(source,ensure_ascii=False)+',data='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n'+runtime+'\n})();\n'
(root/'vendor/geo-signage.js').write_text(js,'utf8')
