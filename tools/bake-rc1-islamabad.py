from pathlib import Path
import json,gzip,base64,math,subprocess,sys,hashlib
from collections import Counter
from shapely.geometry import Polygon,LineString
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
import numpy as np
P=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2: raise SystemExit("Usage: python tools/bake-rc1-islamabad.py <RC1 Streets/data/islamabad-now.js>")
source=Path(sys.argv[1])
blob=source.read_bytes()
bundle=json.JSONDecoder().raw_decode(blob.decode("utf-8-sig").split("=",1)[1])[0]
assert bundle["id"]=="islamabad"
scene=json.loads(gzip.decompress(base64.b64decode(bundle["data"]["scene.json"])))
centerLat,centerLon=bundle["center"]
lat,lon=json.loads((P/"tools/osm_routes.json").read_text(encoding="utf-8"))["islamabad"]["points"][0][:2]
js="""global.window=global;for(const f of ['vendor/route-data.js','vendor/street-data.js','assets/terrain-pipeline/authentic-dem.js','assets/terrain-pipeline/authentic-paths.js','vendor/route-geometry.js','vendor/infill/islamabad.js'])require('./'+f);console.log(JSON.stringify({route:GTRouteGeometry.get({id:'islamabad',layout:'authentic'}),extra:GTInfill.islamabad},(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v))"""
obj=json.loads(subprocess.check_output(["node","-e",js],cwd=P))
r=obj["route"];extra=obj["extra"]
east=np.asarray(r["east"]);north=np.asarray(r["north"]);heading=np.asarray(r["heading"])
points=np.column_stack((east,north))
road=LineString(points.tolist()+[points[0].tolist()])
near=cKDTree(points)
def xy(x,y):
    return ((centerLon+x/(111320*math.cos(math.radians(centerLat)))-lon)*111320*math.cos(math.radians(lat))-r["originE"],(centerLat+y/111320-lat)*110540-r["originN"])
def world(row):
    n=row[0]; c,s=math.cos(heading[n]),math.sin(heading[n])
    return Polygon([(east[n]-c*x+s*z,north[n]+s*x+c*z) for x,z in zip(row[2::2],row[3::2])])
# All existing rows, including period omissions, reserve their footprints.
# Never reintroduce a deliberately retired site.
old=[world(row) for row in r["buildings"]+extra["buildings"]]
old=[g for g in old if g.is_valid and not g.is_empty]
index=STRtree(old)
stats=Counter(); candidates=[]
for ordinal,(identifier,height,*flat) in enumerate(scene["buildings"]):
    meters=height/2
    if not (4<=meters<=12) or len(flat)<6 or len(flat)%2: continue
    g=Polygon([xy(x/2,y/2) for x,y in zip(flat[::2],flat[1::2])])
    if not g.is_valid or g.area<35 or g.area>1100: continue
    if not 38<=g.distance(road)<=145: continue
    stats["corridor"]+=1
    g=g.simplify(.25,preserve_topology=True)
    if not g.is_valid or g.geom_type!="Polygon" or len(g.interiors): continue
    _,n=near.query([g.centroid.x,g.centroid.y]); n=int(n)
    c,s=math.cos(heading[n]),math.sin(heading[n])
    local=[(round(-(x-east[n])*c+(z-north[n])*s,1),round((x-east[n])*s+(z-north[n])*c,1)) for x,z in list(g.exterior.coords)[:-1]]
    side=1 if local[0][0]>0 else -1
    limit=(r["left"] if side>0 else r["right"])[n]
    if min(x*side for x,z in local)<37 or max(x*side for x,z in local)>limit-4 or max(abs(z) for x,z in local)>38 or abs(r["turn"][n])>.027 or r["gap"][n]&(1 if side>0 else 2):
        stats["road_clearance_rejected"]+=1;continue
    row=[n,round(meters,2),*[v for pt in local for v in pt]]
    q=world(row)
    if not q.is_valid or q.distance(road)<37.5: continue
    if any(q.distance(old[i])<2 for i in index.query(q.buffer(2))):
        stats["existing_or_retired_rejected"]+=1;continue
    candidates.append((str(identifier)+":"+str(ordinal),row,q))
# Stable selection, preserve separation between new footprints too.
retained=[]
for identifier,row,q in sorted(candidates,key=lambda item:item[0]):
    if any(q.distance(other)<.8 for _,_,other in retained):
        stats["duplicate_new_rejected"]+=1;continue
    retained.append((identifier,row,q))
retained.sort(key=lambda item:item[1][0])
stats["accepted"]=len(retained)
data={"schema":1,"source":"OpenCities Twin Streets RC1 82732d6c49ec85b3cc3f64ba83fabd217cede1dd; Islamabad scene","sourceSha256":hashlib.sha256(blob).hexdigest(),"origin":[r["originE"],r["originN"]],"N":r["N"],"start":r["start"],"layout":"authentic","stats":dict(stats),"ids":[x[0] for x in retained],"buildings":[x[1] for x in retained]}
assert len(retained)>100
out=P/"vendor/infill/islamabad-rc1.js"
out.write_text("/* Derived open map data: see RC1-ISLAMABAD.md. Visual-only, not a 1997 survey. */\nwindow.GTRC1Islamabad="+json.dumps(data,separators=(",",":"))+";\n",encoding="utf-8")
print(json.dumps(stats),"bytes",out.stat().st_size)

