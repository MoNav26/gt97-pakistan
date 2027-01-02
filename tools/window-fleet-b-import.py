"""GT97 window fleet batch B: only mapped pane components, append independent
single exterior sheet geometry to original GLB, preserve untouched streams.
Run tests/window-fleet-b-dump.cjs on pristine base first (then this script).
Uses only existing local NumPy/SciPy, no network."""
import json,struct,math,hashlib
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
ROOT=Path(__file__).resolve().parents[1]
ASSET=ROOT/'assets/models'
SCRATCH=ROOT/'scratch'
# Components identified by connected position-welded topology and cabin bounds.
BASE_SHA256={
 'civic95':'915034ac9912c57f0835d812ad628d9be7bbbc07e9ffdb26c053544e5ce97654',
 'civic96':'4bfa285bd83dcf173a5696a383ab9680abf25dee4d9ee80d4f90e0bdb5b0907b',
 'corolla':'328f2009588c5d4c4f58050a2559726569140efbb23e24f2ce3c690d92500032',
 'sunny':'defe2fec89b875f9650bdcc33985e707cdfcfbd9cc4af82181f7412f1a422a9c',
}
TARGET={'civic95':{0:[2,3,4,5,9,10]},'civic96':{3:[1,2,3,4,7,8]},'corolla':{0:[3,4,5,6,9,17,18,19]},'sunny':{39:[0,1],40:[0,1,2,3]}}
def groups(m):
    p=np.array(m['positions']).reshape(-1,3); f=np.array(m['indices']).reshape(-1,3)
    unique,iv=np.unique(np.round(p,5),axis=0,return_inverse=True)
    w=iv[f];e=np.concatenate([w[:,[0,1]],w[:,[1,2]],w[:,[2,0]]])
    labels=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(unique),len(unique))).tocsr(),directed=False)[1][iv]
    return p,f,labels
def unit(a):
    return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-15)
def pane(m,p,f,bb,car,cid):
    """Keep precise boundary and authentic curvature, remove coincident
    front/back duplicates, replace unstable shading with a smooth fitted field."""
    vertices=p[np.unique(f)]
    center=vertices.mean(0); fraction=(center-bb[0])/(bb[1]-bb[0])
    if abs(fraction[0]-.5)>.22:
        outward=unit(np.array([np.sign(fraction[0]-.5),.38,0.]))
    else: outward=unit(np.array([0.,.8,np.sign(fraction[2]-.45)*.6]))
    normals=unit(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]))
    dots=normals@outward
    if car=='sunny':
        # Solid glazing exports a front and rear shell, connected through thin
        # edge walls. Keep the outward surface only: a single optical interface,
        # not two tinted layers. Use the original outer perimeter.
        exterior=f[dots>.25]
    else:
        # Existing open pane: keep original topology, normalize orientation.
        exterior=f.copy(); exterior[dots<0]=exterior[dots<0][:,[0,2,1]]
    assert len(exterior)>2,(car,cid)
    # Weld original decoded positions; no repeated face winding or microscopic
    # faces. Keep exact perimeter coordinates for glass/seal registration.
    q,inv=np.unique(np.round(p[exterior.ravel()],6),axis=0,return_inverse=True)
    tri=inv.reshape(-1,3)
    dupe=np.sort(tri,axis=1)
    _,i=np.unique(dupe,axis=0,return_index=True);tri=tri[np.sort(i)]
    cross=np.cross(q[tri[:,1]]-q[tri[:,0]],q[tri[:,2]]-q[tri[:,0]])
    tri=tri[np.linalg.norm(cross,axis=1)>1e-9]
    edges=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]); ue,counts=np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
    border=np.unique(ue[counts==1])
    # local tangent plane PCA, outer-facing normal. A quadratic function models
    # a laminated pane's gentle compound curvature, evaluated analytically.
    origin=q.mean(0);_,_,vh=np.linalg.svd(q-origin,full_matrices=False)
    nt=vh[-1];nt*=np.sign(nt@outward) or 1;ut=vh[0];vt=np.cross(nt,ut)
    x=(q-origin)@ut;y=(q-origin)@vt;z=(q-origin)@nt
    scale=max(np.ptp(x),np.ptp(y),1e-6);X=x/scale;Y=y/scale
    design=np.stack([np.ones(len(q)),X,Y,X*X,X*Y,Y*Y],axis=1)
    coeff=np.linalg.lstsq(design,z,rcond=None)[0]
    fit=design@coeff
    # Mild robust refit, allowing residuals no influence from interior spikes.
    residual=z-fit;mad=max(np.median(abs(residual))*2.7,scale*.001)
    weight=1/np.maximum(1,abs(residual)/mad)
    coeff=np.linalg.lstsq(design*weight[:,None],z*weight,rcond=None)[0];fit=design@coeff
    # Leave every gasket edge anchored. Small, bounded interior correction
    # smooths dents without ballooning or changing the pane edge.
    correction=np.clip(fit-z,-scale*.012,scale*.012)
    correction[border]=0
    q2=q+correction[:,None]*nt
    # Smooth analytic surface normals in world space; consistent outward.
    dx=(coeff[1]+2*coeff[3]*X+coeff[4]*Y)/scale
    dy=(coeff[2]+coeff[4]*X+2*coeff[5]*Y)/scale
    normals2=unit(nt-dx[:,None]*ut-dy[:,None]*vt)
    # Any existing face inverted relative to fit is exposed outward.
    cross=np.cross(q2[tri[:,1]]-q2[tri[:,0]],q2[tri[:,2]]-q2[tri[:,0]])
    flip=np.einsum('ij,ij->i',cross,normals2[tri].mean(1))<0
    tri[flip]=tri[flip][:,[0,2,1]]
    assert np.isfinite(normals2).all() and np.min(normals2@outward)>.12,(car,cid)
    # Exact edge placement and bounded relief in original source scale.
    assert np.max(abs(q2[border]-q[border]))<1e-9
    M=np.array(m['matrix']).reshape(4,4).T
    local=np.c_[q2,np.ones(len(q2))]@np.linalg.inv(M).T
    localn=unit(normals2 @ M[:3,:3])
    return local[:,:3],localn,tri,{'component':cid,'facesBefore':len(f),'facesAfter':len(tri),'vertices':len(q2),'boundary':len(border),'removedFaces':len(f)-len(tri),'maxReliefFraction':float(max(abs(correction))/scale),'maxFitResidualFraction':float(max(abs(fit-z))/scale),'minNormalDot':float(min(normals2@outward))}
class GLB:
    def __init__(self,path):
        b=path.read_bytes();n,t=struct.unpack_from('<II',b,12);self.j=json.loads(b[20:20+n]);self.buf=bytearray(b[28+n:]);self.path=path
    def acc(self,a,kind,typ,target):
        a=np.ascontiguousarray(a)
        off=len(self.buf);self.buf.extend(a.tobytes());self.buf.extend(b'\0'*((-len(self.buf))%4))
        views=self.j['bufferViews'];accs=self.j['accessors'];views.append(dict(buffer=0,byteOffset=off,byteLength=a.nbytes,target=target))
        d=dict(bufferView=len(views)-1,byteOffset=0,componentType=typ,count=len(a),type=kind)
        if kind=='VEC3':d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        accs.append(d);return len(accs)-1
    def indices(self,ix):
        return self.acc(ix.astype('<u2').reshape(-1),'SCALAR',5123,34963)
    def write(self):
        self.j['buffers'][0]['byteLength']=len(self.buf)
        text=json.dumps(self.j,separators=(',',':')).encode();text+=b' '*((-len(text))%4)
        self.path.write_bytes(struct.pack('<III',0x46546C67,2,28+len(text)+len(self.buf))+struct.pack('<II',len(text),0x4E4F534A)+text+struct.pack('<II',len(self.buf),0x004E4942)+self.buf)
def run(car,target):
    dump=json.loads((SCRATCH/f'window-b-{car}.json').read_text());bb=np.array(dump['bbox']);g=GLB(ASSET/(car+'.glb'));report=[]
    mid=len(g.j['materials']);g.j['materials'].append({'name':'Window_Glass_B','doubleSided':True,'alphaMode':'BLEND','pbrMetallicRoughness':{'baseColorFactor':[.035,.06,.085,.49],'metallicFactor':.09,'roughnessFactor':.13}})
    for mesh_id,cids in target.items():
        m=next(m for m in dump['meshes'] if m['mesh']==mesh_id)
        p,f,labels=groups(m);assert len(set(cids).intersection(labels))==len(cids)
        panes=[];normals=[];triangles=[];offset=0
        for cid in cids:
            pick=f[labels[f[:,0]]==cid]
            v,n,t,rec=pane(m,p,pick,bb,car,cid);panes.extend(v);normals.extend(n);triangles.extend(t+offset);offset+=len(v);report.append(rec)
        new=dict(attributes={'POSITION':g.acc(np.array(panes,dtype='<f4'),'VEC3',5126,34962),'NORMAL':g.acc(np.array(normals,dtype='<f4'),'VEC3',5126,34962)},indices=g.indices(np.array(triangles)),material=mid,mode=4)
        oldmesh=g.j['meshes'][mesh_id];old=oldmesh['primitives'][0]
        keep=f[~np.isin(labels[f[:,0]],cids)]
        if len(keep):
            old['indices']=g.indices(keep);oldmesh['primitives'].append(new)
        else:oldmesh['primitives'][0]=new
    g.write();print(car,json.dumps(report),flush=True)
    return report
if __name__=='__main__':
    for car,want in BASE_SHA256.items():
        assert hashlib.sha256((ASSET/(car+'.glb')).read_bytes()).hexdigest()==want, f'{car}: requires pristine e26aa758 source; refusing to repatch'
    result={c:run(c,t) for c,t in TARGET.items()}
    (SCRATCH/'window-b-import-report.json').write_text(json.dumps(result,indent=2))
