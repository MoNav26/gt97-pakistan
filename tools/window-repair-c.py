"""GT97 batch C glass repair, from exact original e26aa75. Uses source pane perimeter,
metric PCA frame, a continuous fitted curved surface, and non-overlapping triangulation.
Preserves original GLB buffer and all untreated primitives/nodes/material identities.
Run from repo root: python tools/window-repair-c.py (numpy/scipy/shapely, local Node renderer).
"""
import json,struct,subprocess,math
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import Delaunay,cKDTree
from shapely import Polygon,MultiPolygon,union_all,constrained_delaunay_triangles
from shapely.geometry import Point
from shapely.prepared import prep
from shapely import get_parts
BASE='e26aa7581756a97bf59296ea0866f24e507c496a'; IDS=['pajero','merc70','w123','audi100','alto2000','cultus2000']
class GLB:
 def __init__(self,id):
  b=subprocess.check_output(['git','show',f'{BASE}:assets/models/{id}.glb']);n=struct.unpack_from('<I',b,12)[0];self.g=json.loads(b[20:20+n]);self.buf=bytearray(b[28+n:]);self.id=id
 def add(self,a,typ,target=None):
  a=np.asarray(a,dtype='<u4' if typ=='SCALAR' else '<f4');self.buf.extend(b'\0'*(-len(self.buf)%4));off=len(self.buf);self.buf.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes};
  if target:v['target']=target
  i=len(self.g['bufferViews']);self.g['bufferViews'].append(v);acc={'bufferView':i,'componentType':5125 if typ=='SCALAR' else 5126,'count':len(a),'type':typ}
  if typ=='VEC3':acc.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  j=len(self.g['accessors']);self.g['accessors'].append(acc);return j
 def geometry(self,mesh,pts,norm,idx,uv=None):
  A=np.array(mesh['matrix']).reshape((4,4),order='F');mat=A[:3,:3];local=(pts-A[:3,3])@np.linalg.inv(mat).T;normal=norm@mat;normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-12)
  prim={'attributes':{'POSITION':self.add(local,'VEC3',34962),'NORMAL':self.add(normal,'VEC3',34962)},'indices':self.add(np.array(idx).ravel(),'SCALAR',34963)}
  if uv is not None:prim['attributes']['TEXCOORD_0']=self.add(uv,'VEC2',34962)
  return prim
 def original(self,m):return self.g['meshes'][m['assoc']['meshes']]['primitives'][m['assoc']['primitives']]
 def replace(self,m,prim):self.g['meshes'][m['assoc']['meshes']]['primitives'][m['assoc']['primitives']]=prim
 def save(self):
  self.buf.extend(b'\0'*(-len(self.buf)%4));self.g['buffers'][0]['byteLength']=len(self.buf);j=json.dumps(self.g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);out=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(self.buf))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(self.buf),b'BIN\0')+self.buf;Path('assets/models',self.id+'.glb').write_bytes(out)
def components(p,idx):
 _,ii=np.unique(np.round(p*10000).astype('i'),axis=0,return_inverse=True);tri=ii[idx];nv=len(np.unique(ii));A=coo_matrix((np.ones(tri.size),(tri.flatten(),np.roll(tri,-1,axis=1).flatten())),shape=(nv,nv));_,lab=connected_components(A,directed=False);return lab[ii]
def terms(u,v,degree):return np.stack([u**i*v**j for i in range(degree+1) for j in range(degree+1-i)],axis=-1)
def shape_poly(uv,idx):
 polys=[Polygon(t) for t in uv[idx] if abs(np.linalg.det(np.stack([t[1]-t[0],t[2]-t[0]])))>1e-10];p=union_all(polys).buffer(.00015).buffer(-.00015).simplify(.00045,preserve_topology=True);p=max(get_parts(p),key=lambda x:x.area);return Polygon(p.exterior)
def triangulate(poly,spacing=.04):
 boundary=np.asarray(poly.exterior.coords)[:-1];points=list(boundary);pr=prep(poly);a,b,c,d=poly.bounds
 for x in np.arange(a+spacing*.5,c,spacing):
  for y in np.arange(b+spacing*.5,d,spacing):
   if pr.contains(Point(x,y)):points.append([x,y])
 points=np.unique(np.round(np.array(points),7),axis=0);dt=Delaunay(points);pr=prep(poly.buffer(.000001));faces=[]
 for f in dt.simplices:
  if pr.covers(Polygon(points[f])):faces.append(f)
 cover=union_all([Polygon(points[f]) for f in faces]);miss=poly.difference(cover.buffer(.000001));lookup={tuple(v):i for i,v in enumerate(points)};points=list(points)
 if miss.area>1e-8:
  for pp in get_parts(miss):
   if pp.geom_type!='Polygon' or pp.area<1e-9:continue
   for t in get_parts(constrained_delaunay_triangles(pp)):
    inds=[]
    for v in list(t.exterior.coords)[:3]:
     key=tuple(np.round(v,7));ii=lookup.get(key)
     if ii is None:ii=len(points);points.append(key);lookup[key]=ii
     inds.append(ii)
    if len(set(inds))==3:faces.append(inds)
 return np.array(points),np.array(faces)
class Pane:
 def __init__(self,p,idx,center,poly=None,axis=None):
  self.c=p.mean(0);_,_,V=np.linalg.svd(p-self.c,full_matrices=False);V=V.copy();out=self.c-center;out[1]=max(0,out[1])*.25
  if axis is not None:out=np.asarray(axis)
  if np.dot(V[2],out)<0:V[2]*=-1
  if np.linalg.det(V)<0:V[1]*=-1
  self.V=V;uvw=(p-self.c)@V.T;self.poly=shape_poly(uvw[:,:2],idx) if poly is None else poly;self.uv=uvw[:,:2];self.tree=cKDTree(self.uv);self.w=uvw[:,2];scale=max(np.ptp(self.uv,axis=0));self.scale=scale
  u,v= (self.uv/scale).T;w=self.w;degree=4 if len(w)>70 else 3;self.degree=degree;X=terms(u,v,degree);q=np.linalg.lstsq(X,w,rcond=None)[0]
  for _ in range(4):
   err=w-X@q;mad=max(.0015,np.median(np.abs(err))*1.8);wt=np.minimum(1,mad/np.maximum(np.abs(err),1e-8));q=np.linalg.lstsq(X*wt[:,None],w*wt,rcond=None)[0]
  self.q=q;self.err=float(np.percentile(np.abs(w-X@q),95));self.raw=p
 def project(self,p):return (p-self.c)@self.V.T
 def height(self,uv):return terms(*(uv/self.scale).T,self.degree)@self.q
 def surface(self,uv,edge=True):
  w=self.height(uv);# Keep source perimeter fitted to frame; smooth interior away from noisy imported shell.
  if edge:
   dst=np.array([self.poly.boundary.distance(Point(x)) for x in uv]);dist,ii=self.tree.query(uv,k=min(5,len(self.uv)));near=np.sum(self.w[ii]/np.maximum(dist,.0001),axis=1)/np.sum(1/np.maximum(dist,.0001),axis=1);t=np.clip(1-dst/.035,0,1)**2;w+=np.clip(near-w,-.012,.012)*t
  return self.c+np.column_stack([uv,w])@self.V
 def mesh(self):
  uv,idx=triangulate(self.poly);p=self.surface(uv);n=[];h=.0001
  a=(self.height(uv+np.array([h,0]))-self.height(uv-np.array([h,0])))/(2*h);b=(self.height(uv+np.array([0,h]))-self.height(uv-np.array([0,h])))/(2*h);norm=np.column_stack([-a,-b,np.ones(len(a))])@self.V;norm/=np.linalg.norm(norm,axis=1,keepdims=True)
  for i,f in enumerate(idx):
   if np.dot(np.cross(p[f[1]]-p[f[0]],p[f[2]]-p[f[0]]),norm[f].mean(0))<0:idx[i]=f[[0,2,1]]
  return p,norm,idx

def pane_meshes(id,j,m):
 p=np.array(m['verts'])*np.array(j['size'])+np.array(j['min']);idx=np.array(m['idx']).reshape(-1,3);lab=components(p,idx);panes=[]
 for k in sorted(set(lab)):
  which=np.flatnonzero(lab==k);f=idx[lab[idx[:,0]]==k];ix={v:i for i,v in enumerate(which)}
  if len(which)<12:continue
  f=np.vectorize(ix.get)(f);pp=p[which];axis=None
  if id=='pajero' and m['name']=='Object_93':axis=[0,1,0]
  pane=Pane(pp,f,np.array(j['min'])+np.array(j['size'])*.5,axis=axis);panes.append(pane)
 # Sunroof glass exported as two overlapping sheets: retain largest full opening.
 if id=='pajero' and m['name']=='Object_93':panes=[max(panes,key=lambda p:p.poly.area)]
 return panes

def combine(glb,m,panes,material):
 pts=[];norm=[];idx=[];count=0
 for pane in panes:
  p,n,f=pane.mesh();idx.extend(f+count);pts.extend(p);norm.extend(n);count+=len(p);print(glb.id,m['name'],'pane',round(pane.poly.area,3),'m2',len(p),'vertices','fit p95 mm',round(pane.err*1000,1),flush=True)
 if glb.id=='cultus2000':
  # Coverage closure can create microscopic slivers at clipped edges. Filter in
  # the exact exported Float32 local coordinate space before committing indices.
  A=np.array(m['matrix']).reshape((4,4),order='F');local=((np.asarray(pts)-A[:3,3])@np.linalg.inv(A[:3,:3]).T).astype('<f4');idx=np.asarray(idx);q=local[idx];area=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)*.5;keep=area>=1e-8;print('Cultus sub-micron slivers filtered',int((~keep).sum()),'fractional area',float(area[~keep].sum()/area.sum()),flush=True);idx=idx[keep]
 prim=glb.geometry(m,np.array(pts),np.array(norm),idx);prim['material']=material;return prim


def split_tri(tri2,poly):
 src=Polygon(tri2)
 if not src.is_valid or src.area<1e-10:return None,None
 inside=src.intersection(poly)
 if inside.area<1e-10:return None,None
 outside=src.difference(poly);return inside,outside

def triangulated_parts(shape):
 for pp in get_parts(shape):
  if pp.geom_type!='Polygon' or pp.area<1e-10:continue
  for tri in get_parts(constrained_delaunay_triangles(pp)):
   x=np.array(tri.exterior.coords)[:3]
   if len(x)==3:yield x

def barycentric(x,tri):
 a=np.column_stack([tri[1]-tri[0],tri[2]-tri[0]]);bc=(x-tri[0])@np.linalg.inv(a).T;return np.column_stack([1-bc.sum(1),bc])

def original_world(m,j):
 p=np.array(m['verts'])*np.array(j['size'])+np.array(j['min']);A=np.array(m['matrix']).reshape((4,4),order='F');norm=np.array(m['normal'])@np.linalg.inv(A[:3,:3]);norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-10);return p,norm,np.array(m['uv']) if m['uv'] else None,np.array(m['idx']).reshape(-1,3)

def clip_body(g,j,m,openings,cultus=False):
 p,n,uv,idx=original_world(m,j);pp=p[idx];cent=pp.mean(1);cross=np.cross(pp[:,1]-pp[:,0],pp[:,2]-pp[:,0]);cross/=np.maximum(np.linalg.norm(cross,axis=1,keepdims=True),1e-10);normed=(cent-j['min'])/j['size'];addp=list(p);addn=list(n);adduv=list(uv) if uv is not None else None;new=[];cut=0;hits=[[] for _ in openings]
 # Pre-classify only real exterior surfaces immediately behind each pane.
 mappings=[]
 trim_backing=None
 if g.id=='alto2000' and m['name']=='Trim':
  labels=components(p,idx);sizes=np.bincount(labels);keep=[k for k in range(len(sizes)) if sizes[k] in (130,221) and p[labels==k,1].min()>.85];assert len(keep)==8,keep;trim_backing=np.isin(labels[idx[:,0]],keep)
 for k,op in enumerate(openings):
  if cultus:
   a,b,d,sign,poly=op;xy=(p-np.array(j['min']))/np.array(j['size']);xy=xy[:,[a,b]];vert=(normed[:,d]>(.71 if d==0 else .52)) if sign>0 else (normed[:,d]<(.29 if d==0 else .21));orient=np.abs(cross[:,d])>(.42 if d==0 else .25)
   near=vert&orient
   if d==0:near &= np.abs(np.abs(normed[:,0]-.5)-(.39-.39*(normed[:,1]-.64)))<.024
  else:
   q=op.project(p);xy=q[:,:2];c=op.project(cent);delta=c[:,2]-op.height(c[:,:2]);near=(delta>-.047)&(delta<.004)&(np.abs(cross@op.V[2])>.35);poly=op.poly.buffer(-.001)
   if trim_backing is not None:near &= trim_backing
  lo=np.min(xy[idx],axis=1);hi=np.max(xy[idx],axis=1);x0,y0,x1,y1=poly.bounds;sel=near&(hi[:,0]>x0)&(lo[:,0]<x1)&(hi[:,1]>y0)&(lo[:,1]<y1);mappings.append((np.flatnonzero(sel),xy,poly))
 candidates={}
 for k,(sel,xy,poly) in enumerate(mappings):
  for i in sel:candidates.setdefault(int(i),[]).append(k)
 for i,f in enumerate(idx):
  changed=False
  for k in candidates.get(i,[]):
   _,xy,poly=mappings[k];t=xy[f];inside,outside=split_tri(t,poly)
   if inside is None:continue
   # Assign the face's actual intersection to the single appropriate opening.
   for clip in triangulated_parts(inside):
    w=barycentric(clip,t);hits[k].append(w@p[f]);
   for clip in triangulated_parts(outside):
    w=barycentric(clip,t);v=w@p[f];nn=w@n[f];nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-10);vv=w@uv[f] if uv is not None else None
    if np.dot(np.cross(v[1]-v[0],v[2]-v[0]),cross[i])<0:v=v[[0,2,1]];nn=nn[[0,2,1]];vv=vv[[0,2,1]] if vv is not None else None
    base=len(addp);addp.extend(v);addn.extend(nn);new.append([base,base+1,base+2]);
    if adduv is not None:adduv.extend(vv)
   changed=True;cut+=1;break
  if not changed:new.append(f)
 if cut:
  prim=g.geometry(m,np.asarray(addp),np.asarray(addn),new,np.asarray(adduv) if adduv is not None else None);prim['material']=g.original(m)['material'];g.replace(m,prim)
 print(g.id,m['name'],'aperture clipped source faces',cut,'pane pieces',[len(x) for x in hits],flush=True);return hits

def cultus_openings():
 # Trace inside the original projected black gasket contour, not guessed cabin dimensions.
 # Coordinates live in the normalized source projection used for UV contour proof.
 def side(poly):return Polygon([((x-25)/650,(385-y)/(1.46280885743765*650/3.8499998128772503)) for x,y in poly])
 def end(poly):return Polygon([((x-25)/650,(835-y)/(1.46280885743765*650/2.05124910486723)) for x,y in poly])
 sides=[side([(100,214),(119,169),(143,154),(187,154),(168,217)]),side([(216,155),(282,154),(284,226),(210,224)]),side([(310,155),(352,155),(377,165),(429,207),(435,226),(310,232)])]
 # Native source front glass and rear glass each bordered by their trim/wiper band.
 front=end([(179,399),(528,399),(578,535),(124,535)]);rear=end([(174,413),(525,413),(571,540),(139,540)])
 return [(2,1,0,s,p) for s in (-1,1) for p in sides]+[(0,1,2,1,front),(0,1,2,-1,rear)]

def cultus(g,j):
 m=j['meshes'][0];openings=cultus_openings();hits=clip_body(g,j,m,openings,True);panes=[]
 for i,tri in enumerate(hits):
  assert len(tri)>6,(i,len(tri));p=np.concatenate(tri);f=np.arange(len(p)).reshape(-1,3);axis=np.eye(3)[openings[i][2]]*openings[i][3];pane=Pane(p,f,np.array(j['min'])+np.array(j['size'])*.5,axis=axis);panes.append(pane)
 mats=g.g['materials'];mat=len(mats);mats.append({'name':'GT_Window_Glass','alphaMode':'BLEND','doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[.055,.09,.12,.55],'metallicFactor':.1,'roughnessFactor':.13}})
 prim=combine(g,m,panes,mat);g.g['meshes'][m['assoc']['meshes']]['primitives'].append(prim)


def main():
 Path('scratch').mkdir(exist_ok=True);subprocess.run(['node','tools/window-repair-c-extract.cjs'],check=True,stdout=subprocess.DEVNULL)
 for id in IDS:
  j=json.loads(Path('scratch',id+'-audit.json').read_text());g=GLB(id);panes=[]
  if id=='cultus2000':cultus(g,j);g.save();continue
  for m in j['meshes']:
   if not (m['mat'].lower().startswith(('basic_glass','windowglass')) or m['mat']=='Glass'):continue
   if id=='pajero' and m['name']=='Object_69':continue
   ps=pane_meshes(id,j,m);panes+=ps;mat=g.original(m)['material'];g.replace(m,combine(g,m,ps,mat))
  if id=='alto2000':
   for m in j['meshes']:
    if m['mat'] in ('Alto_Paint','Trim'):clip_body(g,j,m,panes)
  g.save()
if __name__=='__main__':main()
