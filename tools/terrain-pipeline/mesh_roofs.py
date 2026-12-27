"""Weld roof seams, strip collapsed walls and pack offline Three.js roof meshes."""
import json
import math
from pathlib import Path
import sys
import numpy as np
import pymeshlab as ml

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(sys.argv[1]).resolve()
STREETS = json.loads((ROOT / 'vendor/street-data.js').read_text('utf8').split(' = ', 1)[1].strip().rstrip(';'))
OUTPUT = ROOT / 'assets/terrain-pipeline/blocks.js'

def clean_mesh(rows, city):
    # A single batched mesh per city is faster and keeps nearby lots disjoint.
    # Reserve 400 metres along X for each roof. Vertices stay in double precision.
    vv, ff = [], []
    for i, (verts, tris) in enumerate(rows):
        off = len(vv)
        vv.extend((x+i*400, y, z) for x,y,z in verts)
        ff.extend(tuple(j+off for j in tri) for tri in tris)
    ms = ml.MeshSet()
    ms.add_mesh(ml.Mesh(np.asarray(vv, dtype=np.float64), np.asarray(ff, dtype=np.int32)))
    ms.meshing_remove_duplicate_vertices()
    ms.meshing_remove_null_faces()
    ms.meshing_remove_duplicate_faces()
    ms.meshing_remove_unreferenced_vertices()
    mesh = ms.current_mesh()
    print(f'{city}: {len(vv)} -> {mesh.vertex_number()} vertices, {len(ff)} -> {mesh.face_number()} faces')
    parts = [([],[]) for r in rows]
    indices = []
    for x,y,z in mesh.vertex_matrix():
        idx = round(x/400)
        vertices = parts[idx][0]
        indices.append((idx,len(vertices)))
        vertices.append([round(x-idx*400,2),round(y,2),round(z,2)])
    for a,b,c in mesh.face_matrix():
        i,j,k = indices[a],indices[b],indices[c]
        assert i[0] == j[0] == k[0]
        # Blender Z-up to Three.js Y-up swaps two axes. Reverse winding
        # to restore the outward-facing normals in the game.
        parts[i[0]][1].append([i[1],k[1],j[1]])
    return parts

def dress(row, building, i):
    verts, tris = row
    segment,height,*ring = building
    assert tris and verts, 'Empty roof'
    pitched = any(y>.05 for x,y,z in verts)
    channels = [int(pitched)] * len(tris)
    seed = (segment*97 + i*7) % 131
    def roof_box(x,z,w,d,base,h,col,taper=0):
        off = len(verts)
        for y in [base,base+h]:
            for dx,dz in [(-1,-1),(-1,1),(1,1),(1,-1)]:
                verts.append([x+dx*w*.5,y+dx*taper,z+dz*d*.5])
        for a in range(4):
            b = (a+1)%4
            tris.extend([[off+a,off+b,off+b+4],[off+a,off+b+4,off+a+4]])
        tris.extend([[off+4,off+5,off+6],[off+4,off+6,off+7]])
        channels.extend([col]*10)
    if not pitched:
        # Use an inscribed rectangle inside the widest triangle of a roof.
        # On narrow parcels omit access rooms rather than overhang a wall.
        largest = max(tris,key=lambda t: abs(np.cross(np.subtract(verts[t[1]],verts[t[0]]),np.subtract(verts[t[2]],verts[t[0]]))[1]))
        points = [np.array(verts[j]) for j in largest]
        lengths = [np.linalg.norm(points[(j+1)%3]-points[(j+2)%3]) for j in range(3)]
        x,_,z = np.average(points,axis=0,weights=lengths).tolist()
        radius = np.linalg.norm(np.cross(points[1]-points[0],points[2]-points[0]))/sum(lengths)
        if radius>1.85 and (seed%3==1 or height>13):
            roof_box(x,z,2.2,2.7,0,2.35,2)
            roof_box(x,z,2.46,2.94,2.35,.16,4)
            if seed%4==0:
                roof_box(x,z,1.12,1.18,2.51,1.03,3)
        elif radius>1.28 and seed%3==2:
            roof_box(x,z,1.58,1.85,.2,.12,3,.19)
            roof_box(x,z,.12,1.48,0,.24,4)
        elif radius>1:
            roof_box(x,z,1.1,1.25,0,1.25,3)
        # Slim parapets are visibly distinct at the skyline. Keep only
        # edge faces so the distant roof batches have a low triangle count.
        if len(ring)<=28:
            pts=list(zip(ring[::2],ring[1::2]))
            idx={tuple(v):j for j,v in enumerate(verts)}
            off=len(verts)
            for a,b in pts:
                verts.append([a,.48+(seed%4)*.07,b])
            for j,(a,b) in enumerate(pts):
                k=(j+1)%len(pts)
                p,q=idx.get((a,0,b)),idx.get((pts[k][0],0,pts[k][1]))
                if p is None or q is None or p==q:
                    continue
                tris.extend([[p,q,off+k],[p,off+k,off+j]])
                channels.extend([2,2])
    def compact(n):
        n=round(n,2)
        return int(n) if n==int(n) else n
    pos=[compact(v) for vert in verts for v in vert]
    ids=[v for tri in tris for v in tri]
    assert all(math.isfinite(v) for v in pos)
    assert max(ids)<len(verts) and min(ids)>=0 and len(ids)==len(channels)*3
    return [pos,ids,channels]

def inspection_mesh(city, rows):
    """Save a MeshLab-friendly contact sheet, outside the game distribution."""
    palette = np.array([[174,162,140,255],[81,94,98,255],[211,193,164,255],
                        [44,67,84,255],[137,140,137,255]], dtype=np.float64)/255
    points,faces,colors=[],[],[]
    for i,(pos,idx,materials) in enumerate(rows):
        # Separate lots in a compact grid so that even odd outlines can be
        # inspected from any angle using MeshLab's own trackball.
        v = np.array(pos,dtype=np.float64).reshape((-1,3))
        v -= v.mean(axis=0)
        v += np.array([(i%25)*180,0,(i//25)*90])
        faces.extend(np.array(idx,dtype=np.int32).reshape((-1,3))+len(points))
        points.extend(v)
        colors.extend(palette[materials])
    ms=ml.MeshSet()
    ms.add_mesh(ml.Mesh(np.asarray(points),np.asarray(faces),f_color_matrix=np.asarray(colors)))
    ms.save_current_mesh(str(CACHE/(city+'.ply')),save_face_color=True)

def bake():
    output = {}
    for city,street in STREETS.items():
        rows=json.loads((CACHE/(city+'.json')).read_text('utf8'))
        assert len(rows)==len(street['buildings']) and all(rows)
        cleaned=clean_mesh(rows,city)
        output[city]=[dress(row,street['buildings'][i],i) for i,row in enumerate(cleaned)]
        inspection_mesh(city,output[city])
    OUTPUT.parent.mkdir(exist_ok=True,parents=True)
    OUTPUT.write_text('// © OpenStreetMap contributors, ODbL. Generated by tools/terrain-pipeline.\nwindow.GTBlockModels='+json.dumps(output,separators=(',',':'))+';\n',encoding='utf8')
    print('Output:',OUTPUT,OUTPUT.stat().st_size,'bytes')

if __name__=='__main__':
    bake()
