"""Repair window fleet A from original GLBs without touching other primitives.

Run from repository root: node tools/window-fleet-a-dump.cjs && python tools/window-fleet-a-repair.py
Dependencies: numpy, scipy, shapely. Appends ordinary FLOAT accessors only; original
compressed buffers, material IDs, transforms, all non-glazing geometry stay intact.
"""
import json, struct, pathlib, hashlib, math, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely import constrained_delaunay_triangles

ROOT=pathlib.Path('.'); SRC=ROOT/'scratch-window-audit.json'
DATA=json.loads(SRC.read_text()); report={}; compare={}

def basis(p,center):
    centroid=p.mean(0)
    _,_,v=np.linalg.svd(p-centroid,full_matrices=False)
    if np.dot(v[-1],centroid-center)<0:v[-1]*=-1
    if np.dot(np.cross(v[0],v[1]),v[-1])<0:v[1]*=-1
    return centroid,v

def components(p,tri):
    scale=np.ptp(p,axis=0).max()
    pairs=np.array(list(cKDTree(p).query_pairs(scale*.0002))).reshape(-1,2)
    ed=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]],pairs])
    _,labels=connected_components(coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(len(p),len(p))),directed=False)
    return labels

def fit_design(xy):
    x,y=xy.T;return np.stack([np.ones_like(x),x,y,x*x,x*y,y*y],axis=1)

def reconstruct(p,n,t,center,id,name,comp):
    offset,B=basis(p,center); a=(p-offset)@B.T
    length=max(np.ptp(a[:,:2],axis=0))
    q=a/length
    tris=q[t]
    cross=np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0])
    projected=np.abs(cross[:,2])/2
    valid=projected>1e-10
    poly=[Polygon(r[:,:2]) for r in tris[valid]]
    poly=[x for x in poly if x.is_valid and x.area>1e-12]
    outline=unary_union(poly)
    ratio=float(projected.sum()/outline.area)
    # Source single-sided panes retain their real silhouette. Double-skinned
    # panes identify the outward layer by average *actual* depth, not winding.
    use=np.ones(len(t),bool)
    if ratio>1.65:
        def depth(mask):
            return float(np.average(tris[mask,:,2].mean(1),weights=projected[mask])) if mask.any() else -np.inf
        pos=(cross[:,2]>0)&valid; neg=(cross[:,2]<0)&valid
        use=pos if depth(pos)>=depth(neg) else neg
        face=unary_union([Polygon(r[:,:2]) for r in tris[use] if Polygon(r[:,:2]).is_valid])
        if face.area>=outline.area*.975: outline=face
        else: raise RuntimeError((id,name,comp,'outer skin insufficient',face.area/outline.area))
    # Eliminate tiny numerical slivers and holes from overlapping edge strips;
    # retain any substantial opening rather than blindly fill.
    polys=[outline] if outline.geom_type=='Polygon' else list(outline.geoms)
    polys=sorted([r for r in polys if r.geom_type=='Polygon' and r.area>outline.area*.00015],key=lambda x:-x.area)
    polys=[Polygon(r.exterior,[hole for hole in r.interiors if Polygon(hole).area>r.area*.006]).simplify(.0003,preserve_topology=True) for r in polys]
    # De-duplicate samples in projection. Retain outer face rather than average
    # two skins. The quadratic regression retains measured cambers and slopes.
    used=np.unique(t[use]); pts=q[used]; buckets={}
    for x,y,z in pts:
        key=(round(x,6),round(y,6))
        if key not in buckets or z>buckets[key][2]:buckets[key]=(x,y,z)
    sample=np.array(list(buckets.values()))
    if len(sample)<3:raise RuntimeError((id,name,comp,'too few points'))
    A=fit_design(sample[:,:2]); z=sample[:,2]
    if len(sample)<6 or np.linalg.cond(A)>1e5:
        coef=np.zeros(6);coef[:3]=np.linalg.lstsq(A[:,:3],z,rcond=None)[0]
    else:
        coef=np.linalg.lstsq(A,z,rcond=1e-6)[0]
        # Robust IRLS: edge-wall outliers do not create ripples.
        for _ in range(4):
            residual=z-A@coef; med=np.median(residual)
            sigma=max(.0006,1.4826*np.median(abs(residual-med)))
            w=np.minimum(1,2.5*sigma/np.maximum(abs(residual-med),1e-9))
            coef=np.linalg.lstsq(A*w[:,None],z*w,rcond=1e-6)[0]
    interp=LinearNDInterpolator(sample[:,:2],z)
    nearest=NearestNDInterpolator(sample[:,:2],z)
    vertices=[]; indices=[]; lookup={}
    def vertex(xy):
        k=tuple(np.round(xy,8))
        if k not in lookup:lookup[k]=len(vertices);vertices.append(np.array(xy))
        return lookup[k]
    # Constrained triangulation respects opening outline. Split each triangle
    # uniformly (shared midpoint vertices) for a tessellated, not faceted pane.
    for poly in polys:
        for face in constrained_delaunay_triangles(poly).geoms:
            pts=np.array(face.exterior.coords)[:3]
            if np.cross(np.r_[pts[1]-pts[0],0],np.r_[pts[2]-pts[0],0])[2]<0:pts=pts[[0,2,1]]
            indices.append(tuple(vertex(x) for x in pts))
    for _ in range(3):
        subdiv=[]
        for a,b,c in indices:
            ab=vertex((vertices[a]+vertices[b])*.5);bc=vertex((vertices[b]+vertices[c])*.5);ca=vertex((vertices[c]+vertices[a])*.5)
            subdiv.extend([(a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca)])
        indices=subdiv
    xy=np.array(vertices); iz=interp(xy); missing=~np.isfinite(iz)
    iz[missing]=nearest(xy[missing])
    smooth=fit_design(xy)@coef
    # Preserve edge fit, including model's existing seals. Relative bound
    # 0.005 is <= ~5-7mm in car-scale coordinates, not a re-shaped opening.
    height=np.clip(smooth,iz-.005,iz+.005)
    out=(np.column_stack([xy,height])*length)@B+offset
    x,y=xy.T;dx=coef[1]+2*coef[3]*x+coef[4]*y;dy=coef[2]+coef[4]*x+2*coef[5]*y
    norms=np.column_stack([-dx,-dy,np.ones(len(xy))])@B
    norms/=np.linalg.norm(norms,axis=1)[:,None]
    faces=np.array(indices,dtype=np.uint32)
    pm=np.column_stack([xy,height]); f=pm[faces]
    c=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0])
    assert np.all(c[:,2]>1e-12),(id,name,comp,'degenerate')
    # Single non-overlapping skin with smooth analytical outward normal.
    old_err=np.degrees(np.arccos(np.clip(np.abs(n@B[-1]),0,1)))
    new_err=np.degrees(np.arccos(np.clip(np.abs(norms@B[-1]),0,1)))
    rec=dict(component=int(comp),source_vertices=len(p),source_triangles=len(t),new_vertices=len(out),new_triangles=len(faces),projection_ratio=round(ratio,4),source_max_normal_angle=round(float(old_err.max()),2),repaired_max_normal_angle=round(float(new_err.max()),2),max_fit_displacement_rel=round(float(np.max(abs(height-iz))),6),outline_coverage=round(float(sum(r.area for r in polys)/outline.area),5),source_holes=sum(len(r.interiors) for r in polys))
    return out,norms,faces,rec

def pack(path, obj, bin_data):
    j=json.dumps(obj,separators=(',',':'),ensure_ascii=False).encode()
    j+=b' '*((-len(j))%4); bin_data+=b'\0'*((-len(bin_data))%4)
    out=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(bin_data))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(bin_data),b'BIN\0')+bin_data
    path.write_bytes(out)

def new_accessor(j,buf,arr,target,typ,component):
    align=(-len(buf))%4;buf.extend(b'\0'*align)
    a=np.ascontiguousarray(arr); offset=len(buf);data=a.tobytes();buf.extend(data)
    bv=len(j['bufferViews']);j['bufferViews'].append(dict(buffer=0,byteOffset=offset,byteLength=len(data),target=target))
    acc=dict(bufferView=bv,componentType=component,count=len(a),type=typ)
    if typ=='VEC3' and target==34962:
        acc['min']=a.min(0).astype(float).tolist();acc['max']=a.max(0).astype(float).tolist()
    j['accessors'].append(acc);return len(j['accessors'])-1

for id,meshes in DATA.items():
    if len(sys.argv)>1 and id not in sys.argv[1:]:continue
    path=ROOT/'assets/models'/f'{id}.glb'; old=path.read_bytes()
    n=struct.unpack_from('<I',old,12)[0];j=json.loads(old[20:20+n]);blen=struct.unpack_from('<I',old,20+n)[0]
    buf=bytearray(old[28+n:28+n+blen]); original_bin=bytes(buf)
    center=np.concatenate([np.array(m['p']) for m in meshes]).mean(0)
    if id=='khyber':center[0]=0
    report[id]=[]; compare[id]=[]
    for m in meshes:
        p=np.array(m['p']); n=np.array(m['n']); tri=np.array(m['tri']).reshape(-1,3)
        labels=components(p,tri);P=[];N=[];T=[];base=0; changed=False
        for k in sorted(set(labels)):
            ix=np.where(labels==k)[0]; q=p[ix]; nn=n[ix]
            t=tri[labels[tri[:,0]]==k]; remap={int(a):i for i,a in enumerate(ix)}
            ft=np.vectorize(remap.__getitem__,otypes=[int])(t)
            # FX and Mehran: strip overlapping double skins on entire vehicle.
            # Other cars: preserve pristine flat panes; repair documented rough
            # windscreens / side-edge or aft window issues only.
            repair=(id in ('fx','mehran') or
                    id=='khyber' and ('Back_glass' in m['name'] or 'Windscreen' in m['name']) or
                    id=='bolan' and k in (2,4,7) or
                    id=='starlet' and k==0 or
                    id=='hilux' and m['name'] not in ('material_6_16001','material_6_16004'))
            if repair:
                r,s,u,rec=reconstruct(q,nn,ft,center,id,m['name'],k);changed=True
                rec['mesh']=m['name'];rec['status']='rebuilt';report[id].append(rec)
            else:
                r,s,u=q,nn,ft
                report[id].append(dict(mesh=m['name'],component=int(k),status='preserved',source_vertices=len(q),source_triangles=len(ft)))
            P.append(r);N.append(s);T.append(u+base);base+=len(r)
        if not changed:continue
        P=np.concatenate(P);N=np.concatenate(N);T=np.concatenate(T)
        M=np.array(m['matrix']).reshape(4,4).T
        local=(np.column_stack([P,np.ones(len(P))])@np.linalg.inv(M).T)[:,:3]
        localN=N@M[:3,:3]
        localN/=np.linalg.norm(localN,axis=1)[:,None]
        pr=j['meshes'][m['node']['meshes']]['primitives'][m['node']['primitives']]
        assert set(pr['attributes'])=={'POSITION','NORMAL'}
        pr['attributes']['POSITION']=new_accessor(j,buf,local.astype('<f4'),34962,'VEC3',5126)
        pr['attributes']['NORMAL']=new_accessor(j,buf,localN.astype('<f4'),34962,'VEC3',5126)
        pr['indices']=new_accessor(j,buf,T.reshape(-1).astype('<u4'),34963,'SCALAR',5125)
        compare[id].append(dict(mesh=m['name'],old_p=p.tolist(),old_n=n.tolist(),old_t=tri.tolist(),new_p=P.tolist(),new_n=N.tolist(),new_t=T.tolist()))
    assert bytes(buf[:len(original_bin)])==original_bin
    if id=='mehran':
        # Original opaque 17-vertex, 13-triangle windshield backing runs
        # 11–15mm behind the glass and blocks the driver. Dedicated node only.
        assert j['nodes'][2]['mesh']==2 and j['materials'][j['meshes'][2]['primitives'][0]['material']]['name']=='material_19'
        assert j['accessors'][j['meshes'][2]['primitives'][0]['attributes']['POSITION']]['count']==17
        del j['nodes'][2]['mesh']
    if id=='bolan':
        # Dedicated window material; native garage and race upgrade the same panes.
        for material in j['materials']:
            if material.get('name')=='Material_326':material['name']='windowglass'
    j['buffers'][0]['byteLength']=len(buf)
    pack(path,j,buf)
    print(id, 'rebuilt',sum(r['status']=='rebuilt' for r in report[id]),'preserved',sum(r['status']=='preserved' for r in report[id]), 'bytes',len(old),'->',path.stat().st_size,flush=True)
old_report=ROOT/'scratch-window-a-report.json'
if len(sys.argv)>1 and old_report.exists():report={**json.loads(old_report.read_text()),**report}
old_report.write_text(json.dumps(report,indent=2))
old_compare=ROOT/'scratch-window-a-compare.json'
if len(sys.argv)>1 and old_compare.exists():compare={**json.loads(old_compare.read_text()),**compare}
old_compare.write_text(json.dumps(compare))
