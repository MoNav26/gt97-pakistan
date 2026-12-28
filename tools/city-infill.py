"""Add infill from an urbn3d work/CITY directory (first argument).

Run with the builder's Python environment. Reads Overture Maps footprints, DLR WSF3D
heights and the matching urbn3d far.bin city model. No runtime dependencies or network requests.
"""
from pathlib import Path
import json
import math
import subprocess
import sys
import struct

import numpy as np
import pyarrow.parquet as pq
import shapely as geo
from settlement import period

ROOT = Path(__file__).resolve().parents[1]
WORK = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else ROOT / 'scratch/urbn3d-karachi/work/karachi'
city=WORK.name
water_end={'karachi':.4,'quetta':.2}.get(city,0)
# Read the exact route in the renderer, including the smoothed bends and grid offset.
route = json.loads(subprocess.check_output(['node','-e',"""
global.window=global;
for(const file of ['route-data','street-data','route-geometry'])require('./vendor/'+file+'.js');
const r=GTRouteGeometry.get({id:process.argv[1]});
console.log(JSON.stringify(r,(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v));
""",city],cwd=ROOT))
N=route['N']
raw=np.asarray(json.loads((ROOT/'tools/osm_routes.json').read_text())[city]['points'])[:,:2]
lat,lon=raw[0]
scale=np.array([111320*math.cos(math.radians(lat)),110540])
origin=np.array([lon,lat])
road=geo.LineString((raw[np.r_[0:len(raw),0],::-1]-origin)*scale)
smooth=np.column_stack((route['east'],route['north']))
course=geo.LineString(np.vstack([smooth,smooth[0]]))
H=np.array(route['heading'])
# Convert a ring from route-relative (left, forward) coordinates to world space.
def basis(a):
    return np.array([[-math.cos(a),math.sin(a)],[math.sin(a),math.cos(a)]])

def world(record):
    n=record[0]
    return geo.Polygon(np.array(record[2:]).reshape(-1,2)@basis(H[n])+smooth[n])

existing=geo.STRtree([world(row) for row in route['buildings']])
heights=np.load(WORK/'heights.npz')
dx,dy=heights['step']
def height(lng,latitude,tag,floors,area):
    if tag and tag>0: return round(min(110,max(3,tag)))
    if floors and floors>0: return round(min(110,3.25*floors))
    x=int((lng-heights['west'])/dx)
    y=int((heights['north']-latitude)/dy)
    field=heights['heights']
    if 0<=x<field.shape[1] and 0<=y<field.shape[0]:
        sample=field[y,x]*.1
        if sample>0:
            # A 90 m cell describes the block. Limit its influence on small lots.
            return round(min(78,max(3,sample),max(6,area*.14)))
    return 0

table=pq.read_table(WORK/'ov/building.parquet',columns=['id','geometry','height','num_floors','is_underground'])
data=geo.from_wkb(table['geometry'].to_numpy())
positions=geo.transform(data,lambda xy:(xy-origin)*scale)
candidates=np.flatnonzero((geo.area(positions)>38) & geo.dwithin(positions,road,145))
records=[]
for i in sorted(candidates,key=lambda i: table['id'][i].as_py()):
    if table['is_underground'][i].as_py(): continue
    poly=positions[i]
    if poly.geom_type!='Polygon' or not poly.is_valid or len(poly.interiors): continue
    point=poly.centroid
    dist=road.project(point)
    centre=road.interpolate(dist)
    if not 40<=centre.distance(point)<=145: continue
    n=(round(dist*N/road.length)-route['start'])%N
    direction=road.interpolate(dist+.2)
    angle=math.atan2(direction.x-centre.x,direction.y-centre.y)
    ring=geo.get_coordinates(poly.simplify(.65).exterior)[:-1]
    offsets=np.rint((ring-[centre.x,centre.y])@basis(angle))
    # Drop collapsed edges after quantization. Keep each plot on the original
    # side of the road, outside local promenades, junctions and sight lines.
    local=geo.remove_repeated_points(geo.Polygon(offsets))
    if not local.is_valid or local.area<36: continue
    offsets=geo.get_coordinates(local)[:-1].astype(int)
    side=1 if offsets[0,0]>0 else -1
    if side>0 and n/N<water_end: continue
    lateral=side*offsets[:,0]
    limit=route['left' if side>0 else 'right'][n]
    if lateral.min()<37 or lateral.max()>limit or np.abs(offsets[:,1]).max()>39: continue
    if abs(H[n]-angle)%(2*math.pi)>.34 and abs(H[n]-angle)%(2*math.pi)<2*math.pi-.34: continue
    if abs(route['turn'][n])>.027 or route['gap'][n] & (1 if side>0 else 2): continue
    lng,latitude=np.array([point.x,point.y])/scale+origin
    roof=height(lng,latitude,table['height'][i].as_py(),table['num_floors'][i].as_py(),poly.area)
    record=[n,roof,*offsets.ravel().tolist()]
    placed=world(record)
    if placed.distance(course)<34 or len(existing.query(placed,predicate='intersects')): continue
    records.append(record)
# Keep one copy at bends and on parallel streets. Sort by area first so a
# small outbuilding cannot displace an apartment block.
shapes=[world(row) for row in records]
tree=geo.STRtree(shapes)
keep=set()
for i in sorted(range(len(shapes)),key=lambda j:-shapes[j].area):
    if keep.isdisjoint(tree.query(shapes[i],predicate='intersects')): keep.add(i)
rows=sorted(records[i] for i in keep)
if not rows: raise RuntimeError('No eligible infill in this extract')
print(len(rows),'additional buildings,',sum(bool(row[1]) for row in rows),'with height data')
out=ROOT/'vendor/infill'/f'{city}.js'
out.parent.mkdir(exist_ok=True)
# Use the built urbn3d far-view data as the skyline, beyond the footprint band.
# Convert its east/south coordinates to west/north in the game's start frame.
urbn=WORK.parents[1]
metadata=json.loads((urbn/'cities'/city/'city.json').read_text(encoding='utf-8'))
binary_file=WORK/'race-far.bin'
if not binary_file.exists(): binary_file=urbn/'public/data'/city/'far.bin'
binary=binary_file.read_bytes()
grid=road.interpolate(road.length*route['start']/N)
sky=[]
for x,z,w,d,a,h in struct.iter_unpack('<hhBBBB',binary):
    W,D,height=round(160*(w/255)**2),round(160*(d/255)**2),round(200*(h/255)**2)
    if min(W,D)<5 or height<(13 if city=='karachi' else 9): continue
    east=(metadata['lon']+x/metadata['metresPerLon']-lon)*scale[0]-grid.x
    north=(metadata['lat']-z/metadata['metresPerLat']-lat)*scale[1]-grid.y
    point=geo.Point(east,north)
    distance=course.distance(point)
    if distance<162+math.hypot(W,D)*.5 or distance>min(810,285+height*6): continue
    n=round(course.project(point)/course.length*N)%N
    if n/N<water_end and ((np.array([east,north])-smooth[n])@basis(H[n]))[0]>0: continue
    # Width axis is clockwise in the source's south-positive coordinates.
    # Sample local grade for the skyline, particularly on Murree's switchbacks.
    floor=round(route['elevation'][n]) if city!='karachi' else 0
    sky.append([round(-east),round(north),W,D,height,round(-a*math.pi/256,3),floor])
# Keep the most visible silhouettes per 100 m cell before limiting the whole city.
if city!='karachi':
    cells={}
    for row in sky:
        cells.setdefault((row[0]//100,row[1]//100),[]).append(row)
    def priority(row): return row[4]*math.sqrt(row[2]*row[3])
    sky=[r for key in sorted(cells) for r in sorted(cells[key],key=priority,reverse=True)[:6]]
    sky=sorted(sky,key=priority,reverse=True)[:480]
print(len(sky),'distant buildings from urbn3d')
info={'N':N,'start':route['start'],'buildings':rows,'skyline':sky}
info['period']=period(city,route,route['buildings']+rows,sky,road,origin,scale)
out.write_text('// Settlement extent adapted from DLR WSF Evolution (CC BY 4.0).\n'
               '// Overture Maps including OpenStreetMap contributors, Google Open Buildings and Microsoft (ODbL 1.0).\n'
               '// Height estimates from DLR WSF3D (CC BY 4.0). Generated by tools/city-infill.py.\n'
               f'(window.GTInfill ||= {{}}).{city}='+json.dumps(info,separators=(',',':'))+';\n',encoding='utf-8')
