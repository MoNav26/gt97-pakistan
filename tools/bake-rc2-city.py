"""Bounded world-space Islamabad middle-distance pack (base scene unchanged in RC2).
No network; input is verified local RC2 data dir, output is visual-only.
"""
from pathlib import Path
import json,gzip,base64,math,subprocess,sys,hashlib
from collections import Counter,defaultdict
from shapely.geometry import Polygon,LineString
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
import numpy as np
P=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2: raise SystemExit("Usage: python tools/bake-rc2-city.py <RC2 data directory>")
data_dir=Path(sys.argv[1])
def parse(name):
    source=(data_dir/name).read_bytes()
    return source,json.JSONDecoder().raw_decode(source.decode("utf-8-sig").split("=",1)[1])[0]
blob,bundle=parse("islamabad-now.js")
assert hashlib.sha256(blob).hexdigest()=="e120d361ce25466da5db09227451bcab1d133c4fdcfc34d1fd90b5244be37564"
scene=json.loads(gzip.decompress(base64.b64decode(bundle["data"]["scene.json"])))
centerLat,centerLon=bundle["center"]
# Frontage recipes added by RC2: use the screened presence as a finish cue,
# not as literal ground-level geometry or proof of historical construction.
extension_blob,extension=parse("islamabad-extension.js")
assert len(extension["fronts"])==1233
def ringkey(v):return tuple(sorted((round(x*2),round(y*2)) for x,y in zip(v[::2],v[1::2])))
fronts={ringkey(f[8:16]) for f in extension["fronts"]}
lat,lon=json.loads((P/"tools/osm_routes.json").read_text(encoding="utf-8"))["islamabad"]["points"][0][:2]
js="""global.window=global;for(const f of ['vendor/route-data.js','vendor/street-data.js','assets/terrain-pipeline/authentic-dem.js','assets/terrain-pipeline/authentic-paths.js','vendor/route-geometry.js','vendor/infill/islamabad.js','vendor/infill/islamabad-rc1.js'])require('./'+f);console.log(JSON.stringify({r:GTRouteGeometry.get({id:'islamabad',layout:'authentic'}),extra:GTInfill.islamabad,rc1:GTRC1Islamabad},(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v))"""
obj=json.loads(subprocess.check_output(["node","-e",js],cwd=P))
r=obj["r"]; extra=obj["extra"]
east=np.asarray(r["east"]);north=np.asarray(r["north"]);heading=np.asarray(r["heading"])
points=np.column_stack((east,north))
road=LineString(points.tolist()+[points[0].tolist()])
near=cKDTree(points)
def xy(x,y):
    return ((centerLon+x/(111320*math.cos(math.radians(centerLat)))-lon)*111320*math.cos(math.radians(lat))-r["originE"],(centerLat+y/111320-lat)*110540-r["originN"])
def world(row):
    n=row[0]; c,s=math.cos(heading[n]),math.sin(heading[n])
    return Polygon([(east[n]-c*x+s*z,north[n]+s*x+c*z) for x,z in zip(row[2::2],row[3::2])])
old=[world(row) for row in r["buildings"]+extra["buildings"]+obj["rc1"]["buildings"]]
old=[g for g in old if g.is_valid and not g.is_empty]
index=STRtree(old)
stats=Counter(); candidates=[]
for ordinal,(identifier,height,*flat) in enumerate(scene["buildings"]):
    meters=height/2
    if not (3<=meters<=18) or len(flat)<6 or len(flat)%2:continue
    g=Polygon([xy(x/2,y/2) for x,y in zip(flat[::2],flat[1::2])])
    if not g.is_valid or not 32<=g.area<=1800:continue
    # For actual middle-distance gaps 95m+; runtime reserves existing procedural buildings and tree trunks.
    if not 95<=g.distance(road)<=440:continue
    stats["corridor"]+=1
    g=g.simplify(.85,preserve_topology=True)
    if g.geom_type!="Polygon" or not g.is_valid or len(g.interiors) or len(g.exterior.coords)>18:continue
    coords=[(round(x,1),round(y,1)) for x,y in list(g.exterior.coords)[:-1]]
    g=Polygon(coords)
    if not g.is_valid or g.distance(road)<94.8:continue
    if any(g.distance(old[i])<1.8 for i in index.query(g.buffer(1.8))):
        stats["old_rows_reserved"]+=1;continue
    # Candidate geometry is expressed directly in GT97 x=-east,z=north.
    # Keep a deterministic source ID and lightweight visual treatment flag.
    n=int(near.query([g.centroid.x,g.centroid.y])[1])
    tag=int(ringkey([v/2 for v in flat]) in fronts)
    candidates.append((str(identifier)+":"+str(ordinal),[round(meters,1),tag,*[p for x,y in coords for p in (-x,y)]],g,n))
# Reject coincident source polygons using one spatial tree rather than overlapping.
tree=STRtree([c[2] for c in candidates]); selected=set(); tiles=defaultdict(list); ids=[]
for i,(identifier,row,g,n) in enumerate(candidates):
    if any(j in selected and g.distance(candidates[j][2])<.65 for j in tree.query(g.buffer(.65))):
        stats["duplicate_rejected"]+=1;continue
    selected.add(i); ids.append(identifier)
    key=(math.floor(-g.centroid.x/192),math.floor(g.centroid.y/192))
    tiles[key].append(row)
    stats["accepted"]+=1;stats["rc2_finish_hint"]+=row[1];stats["mid_95_154"]+=int(g.distance(road)<154)
# Tiles hold rows in absolute GT97 world coordinates so they neither bend
# nor wrap with track stations. Existing route/environment rows remain unchanged.
out={"schema":1,"source":"OpenCities Islamabad base map, identical in RC1/RC2; RC2 frontages are finish cues only",
"sourceSha256":hashlib.sha256(blob).hexdigest(),"extensionSha256":hashlib.sha256(extension_blob).hexdigest(),
"origin":[r["originE"],r["originN"]],"N":r["N"],"start":r["start"],"tileSize":192,"stats":dict(stats),"tiles":[[x,z,rows] for (x,z),rows in sorted(tiles.items())],"ids":ids}
assert len(ids)>500 and len(ids)==len(set(ids))
(P/"vendor/infill/islamabad-rc2-city.js").write_text("/* Derived open map data. RC1/RC2 base scene identical. Visual-only. See RC2-CITY.md. */\nwindow.GTRC2City="+json.dumps(out,separators=(",",":"))+";\n",encoding="utf-8")
print(json.dumps(stats),"tiles",len(tiles),"bytes",(P/"vendor/infill/islamabad-rc2-city.js").stat().st_size)
# Dense forward views for screenshot selection.
centers=np.array([[c[2].centroid.x,c[2].centroid.y] for i,c in enumerate(candidates) if i in selected])
rank=[]
for n in range(0,len(points),24):
    d=centers-points[n]; f=d[:,0]*math.sin(heading[n])+d[:,1]*math.cos(heading[n]); lateral=d[:,0]*math.cos(heading[n])-d[:,1]*math.sin(heading[n]); count=np.count_nonzero((f>130)&(f<410)&(abs(lateral)<f*.7))
    rank.append((int(count),n))
chosen=[]
for q in sorted(rank,reverse=True):
    if all(abs(q[1]-p[1])>140 for p in chosen):chosen.append(q)
    if len(chosen)==8:break
print("dense forward station candidates",chosen)
