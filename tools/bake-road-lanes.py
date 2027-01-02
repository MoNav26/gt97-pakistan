"""Bake modern OSM carriageway annotations into the fitted authentic loop.
No network access. Usage: python tools/bake-road-lanes.py PATH_TO_RAW_OSM_CACHE
Source tags are contemporary OSM, never asserted as historic 1997 facts.
"""
import sys,json,math
from pathlib import Path
import numpy as np
from collections import Counter
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1])
routes=json.loads((root/'tools/osm_routes.json').read_text(encoding='utf8'))
fits=json.loads((root/'assets/terrain-pipeline/authentic-paths.js').read_text(encoding='utf8').split('window.GTAuthenticPaths=',1)[1].rstrip().rstrip(';'))
out=root/"vendor/road-lane-data.js"
result=json.loads(out.read_text("utf8").split("window.GTRoadLaneData=",1)[1].strip().rstrip(";")) if out.exists() else {}
for city,fit in fits.items():
    if city in ("gwadar","saltrange","swat","hunza"):continue # expansion source tags are packed separately
    lat,lon,_=routes[city]['points'][0]; scale=111320*math.cos(math.radians(lat))
    xy=np.c_[fit['east'],fit['north']]; N=len(xy)
    a,b,tag=[],[],[]
    for item in json.loads((source/(city+'.json')).read_text(encoding='utf8'))['elements']:
        t=item.get('tags',{})
        if not t.get('highway') or not item.get('geometry'): continue
        pts=np.array([[(x['lon']-lon)*scale,(x['lat']-lat)*110540] for x in item['geometry']])
        for u,v in zip(pts[:-1],pts[1:]):
            if np.linalg.norm(v-u)>.1:a.append(u);b.append(v);tag.append(t)
    a=np.asarray(a);b=np.asarray(b);v=b-a;ls=np.sum(v*v,axis=1);unit=v/np.sqrt(ls)[:,None]
    # Conservative 1997-inspired fallback: undivided two-lane road; where
    # unambiguous modern OSM tags exist, use those as layout guidance.
    def classify(t):
        way=t.get('oneway','').lower() in ('yes','1','true','-1')
        if t.get('junction')=='roundabout': way=True
        try:n=int(t.get('lanes','0'))
        except ValueError:n=0
        if way and n in (1,2,3,4):return (n,1,1)
        if not way and n in (2,4):return (n,0,1)
        if way:return (2,1,0)
        return (2,0,0)
    raw=[]
    size=24
    for i in range(0,N,size):
        j=(i+size//2)%N;p=xy[j];heading=xy[(j+3)%N]-xy[(j-3)%N];heading/=max(.001,np.linalg.norm(heading))
        f=np.clip(np.sum((p-a)*v,axis=1)/ls,0,1)
        d=np.linalg.norm(p-(a+v*f[:,None]),axis=1);al=np.abs(unit@heading)
        score=np.where((d<=14)&(al>=.84),d+(1-al)*10,np.inf)
        q=int(np.argmin(score));raw.append(classify(tag[q]) if np.isfinite(score[q]) else (2,0,0))
    # Suppress one-sample tag noise (usually near junction/parallel ways)
    # without extrapolating a tagged count across untagged stretches.
    clean=raw.copy()
    for i in range(len(raw)):
        x,y,z=raw[i-1],raw[i],raw[(i+1)%len(raw)]
        if x[:2]==z[:2] and y[:2]!=x[:2]:clean[i]=(x[0],x[1],0)
    runs=[]
    for i,profile in enumerate(clean):
        if not runs or tuple(runs[-1][1:])!=profile:runs.append([i*size,*profile])
    result[city]={'count':N,'runs':runs}
    counts=Counter((n,w,c) for n,w,c in clean)
    print(city,'segments',len(raw),'runs',len(runs),'sample categories',dict(counts))
out=root/'vendor/road-lane-data.js'
out.write_text("// © OpenStreetMap contributors (ODbL). Contemporary cached way tags; 1997 lane counts are approximations.\nwindow.GTRoadLaneData="+json.dumps(result,separators=(',',':'))+";\n",encoding='utf8')
