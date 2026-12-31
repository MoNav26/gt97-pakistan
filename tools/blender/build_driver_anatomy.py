"""Build compact game-ready head anatomy from MakeHuman CC0 base mesh and
adult macro targets. Source assets from makehumancommunity/makehuman (see
assets/models/README.txt). The input files are not redistributed: run with
scratch/makehuman/{base.obj,male.target,female.target}. Requires numpy."""
import numpy as np, json, struct, collections, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
src=ROOT/'scratch'/'makehuman'
dst=ROOT/'assets/models/people'
v=[];uv=[];groups=collections.defaultdict(list);g=None
for line in (src/'base.obj').read_text().splitlines():
 w=line.split()
 if not w:continue
 if w[0]=='v':v.append(tuple(map(float,w[1:4])))
 elif w[0]=='vt':uv.append(tuple(map(float,w[1:3])))
 elif w[0]=='g':g=w[1]
 elif w[0]=='f':groups[g].append([tuple(int(i)-1 if i else -1 for i in q.split('/')) for q in w[1:]])
v=np.array(v);uv=np.array(uv)
def center(a,name):
 idx=list(set(q[0] for f in groups[name] for q in f));return a[idx].mean(axis=0)
def pack_glb(name,meshes,extras):
 data=bytearray();views=[];acc=[];prims=[];nodes=[]
 def accessor(a,typ,component,target):
  while len(data)%4:data.append(0)
  index=len(views);offset=len(data);data.extend(a.tobytes())
  views.append({'buffer':0,'byteOffset':offset,'byteLength':a.nbytes,'target':target})
  q={'bufferView':index,'componentType':component,'count':len(a),'type':typ}
  if typ=='VEC3':
   q['min']=a.min(0).tolist();q['max']=a.max(0).tolist()
  acc.append(q);return len(acc)-1
 for label,p,n,c,tex,ix in meshes:
  attributes={'POSITION':accessor(p.astype('<f4'),'VEC3',5126,34962),'NORMAL':accessor(n.astype('<f4'),'VEC3',5126,34962),'COLOR_0':accessor(c.astype('<f4'),'VEC3',5126,34962),'TEXCOORD_0':accessor(tex.astype('<f4'),'VEC2',5126,34962)}
  prims.append({'name':label,'primitives':[{'attributes':attributes,'indices':accessor(ix.astype('<u2'),'SCALAR',5123,34963),'mode':4}]})
  nodes.append({'name':label,'mesh':len(prims)-1,'extras':extras if label=='Head' else {}})
 gltf={'asset':{'version':'2.0','generator':'GT97 MakeHuman CC0 anatomy builder'},'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':prims,'buffers':[{'byteLength':len(data)}],'bufferViews':views,'accessors':acc}
 js=json.dumps(gltf,separators=(',',':')).encode()
 js+=b' '*((-len(js))%4);data+=b'\0'*((-len(data))%4)
 out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\0')+data
 (dst/name).write_bytes(out)
def unit(a): return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def clustered(mesh,cell=.005,name='HeadLow'):
 label,p,n,c,t,ix=mesh
 # Vertex clustering keeps anatomical shape, averages smooth normals and
 # diffuse color, and avoids carrying the full lip/eyelid topology at race LOD.
 keys=np.floor(p/cell+.5).astype(int)
 mapping={};idx=[];pp=[];nn=[];cc=[];tt=[];count=[]
 for i,k in enumerate(keys):
  key=tuple(k);j=mapping.get(key)
  if j is None:j=len(pp);mapping[key]=j;pp.append(p[i].copy());nn.append(n[i].copy());cc.append(c[i].copy());tt.append(t[i].copy());count.append(1)
  else:pp[j]+=p[i];nn[j]+=n[i];cc[j]+=c[i];tt[j]+=t[i];count[j]+=1
  idx.append(j)
 seen=set();tri=[]
 for a,b,c0 in np.array(idx)[ix].reshape((-1,3)):
  if a==b or b==c0 or a==c0:continue
  k=tuple(sorted((a,b,c0)))
  if k not in seen:seen.add(k);tri.extend((a,b,c0))
 counts=np.array(count)[:,None]
 return name,np.array(pp)/counts,unit(np.array(nn)),np.array(cc)/counts,np.array(tt)/counts,np.array(tri)
for sex in ['male','female']:
 a=v.copy()
 for line in (src/(sex+'.target')).read_text().splitlines():
  if not line or line.startswith('#'):continue
  i,*xyz=line.split();a[int(i)]+=np.array(list(map(float,xyz)))
 root=center(a,'joint-head');neck=center(a,'joint-neck');eyeL=center(a,'joint-l-eye');eyeR=center(a,'joint-r-eye')
 # Actual neck junction, not a cut at the chin. Include all appropriate body faces.
 boundary=neck[1]-.10
 fs=[f for f in groups['body'] if min(a[q[0],1] for q in f)>=boundary and max(abs(a[q[0],0]) for q in f)<1.5]
 local=(a-root)*.1
 # smooth normals on anatomical topology, preserve UV seams
 normals=np.zeros_like(local)
 for f in fs:
  ids=[q[0] for q in f]
  for i in range(1,len(ids)-1):
   u,b,c=ids[0],ids[i],ids[i+1];n=np.cross(local[b]-local[u],local[c]-local[u])
   for j in (u,b,c):normals[j]+=n
 normals=unit(normals)
 def skincolor(i):
  x,y,z=local[i];ey=(eyeL[1]-root[1])*.1;ez=(eyeL[2]-root[2])*.1
  # photo-inspired regional color variation; selected skin tone is applied in game.
  front=max(0,min(1,(z-.035)/.045))
  lips=np.exp(-((y-(ey-.066))/.010)**2-(x/.027)**4)*front
  cheeks=np.exp(-((abs(x)-.047)/.025)**2-((y-(ey-.035))/.028)**2)*front
  socket=np.exp(-((abs(x)-.030)/.025)**2-((y-(ey+.001))/.015)**2)*front
  nostril=np.exp(-((abs(x)-.012)/.008)**2-((y-(ey-.040))/.006)**2)*max(0,min(1,(z-.10)/.020))
  chin=np.exp(-((y-(ey-.090))/.024)**2-(x/.048)**4)*front if sex=='male' else 0
  tone=np.array([.98,.96,.94]) - np.array([.08,.25,.25])*lips - np.array([.00,.10,.12])*cheeks - np.array([.10,.11,.12])*socket - np.array([.28,.28,.27])*nostril - np.array([.12,.13,.10])*chin
  tone+=.015*math.sin(i*12.9898)
  return np.clip(tone,.35,1)
 def build(fs,label,inflate=0):
  p=[];n=[];c=[];t=[];ix=[];lookup={}
  for f in fs:
   row=[]
   for i,k in f:
    key=(i,k);j=lookup.get(key)
    if j is None:
     j=len(p);lookup[key]=j
     d=local[i].copy()
     if inflate:
      d+=normals[i]*inflate*(.65+.35*math.sin(i*.75)**2)
      col=np.array([.8,.8,.8])*(.8+.2*math.sin(i*.51)**2)
      tex=(.5+math.atan2(d[0],d[2]-.015)/(2*math.pi),np.clip((d[1]+.08)/.25,0,1))
     else:col=skincolor(i);tex=uv[k]
     p.append(d);n.append(normals[i]);c.append(col);t.append(tex)
    row.append(j)
   for i in range(1,len(row)-1):ix.extend((row[0],row[i],row[i+1]))
  return label,np.array(p),np.array(n),np.array(c),np.array(t),np.array(ix)
 # Actual anatomical scalp topology. Trim front above natural temples;
 # sides gradually extend back/down behind the ears and across the nape.
 ey=(eyeL[1]-root[1])*.1
 def scalp(i):
  x,y,z=local[i]
  threshold=ey+.045 if z>.075 else ey+.025 if z>.04 else ey-.003 if z>0 else ey-.05
  threshold+=.008*(abs(x)/.09)**2 if z>.055 else 0
  return y>=threshold
 # A contour-following groom: cast rays from the cranial interior onto
 # the actual mesh, then trace a smooth natural hairline over that surface.
 head=build(fs,'Head');tri=head[1][head[5].reshape(-1,3)]
 origin=np.array([0.,.055,.010])
 edge1=tri[:,1]-tri[:,0];edge2=tri[:,2]-tri[:,0];delta=origin-tri[:,0]
 crossq=np.cross(delta,edge1)
 pp=[];tt=[];cc=[];ii=[]
 rings=18;segs=64
 for j in range(rings+1):
  frac=j/rings
  for k in range(segs+1):
   u=k/segs;ang=u*2*math.pi
   # forehead, temples and nape form a seamless continuous hairline.
   front=math.cos(ang)
   thetaMax=(1.04 if front>.65 else 1.12 if front>.4 else 1.32 if front>-.1 else 1.62 if front>-.6 else 1.95)
   # interpolate cleanly rather than stair-stepping the edge.
   thetaMax=np.interp(front,[-1.,-.60,-.10,.40,.65,1.],[2.00,1.79,1.39,1.16,1.10,1.03])
   thetaMax+=.025*math.sin(ang*5)+.012*math.sin(ang*13)
   theta=.0004+(thetaMax-.0004)*frac
   d=np.array([math.sin(theta)*math.sin(ang),math.cos(theta),math.sin(theta)*math.cos(ang)])
   h=np.cross(d,edge2);det=np.sum(edge1*h,axis=1);good=abs(det)>1e-10;inv=np.zeros_like(det);inv[good]=1/det[good]
   baryU=inv*np.sum(delta*h,axis=1);baryV=inv*np.sum(crossq*d,axis=1);dist=inv*np.sum(edge2*crossq,axis=1)
   valid=good&(baryU>=0)&(baryV>=0)&(baryU+baryV<=1)&(dist>0)
   r=max(dist[valid]) if np.any(valid) else .085
   # Realistic volume, soft crown sweep, finer nape.
   added=(.004+.005*(1-frac)**.68+.0017*math.sin(ang*9+frac*6)**2)*(1 if sex=='male' else 1.12)
   pp.append(origin+d*(r+added));tt.append((u*3,frac))
   tone=.87+.10*math.sin(ang*3+frac*8)**2;cc.append([tone,tone,tone])
   if k and j:
    i=j*(segs+1)+k;ii.extend((i,i-segs-1,i-1,i-1,i-segs-1,i-segs-2))
 # geometry normals built on this smooth grafted surface
 pp=np.array(pp);ii=np.array(ii);nn=np.zeros_like(pp)
 for ia,ib,ic in ii.reshape((-1,3)):
  n=np.cross(pp[ib]-pp[ia],pp[ic]-pp[ia])
  if np.dot(n,pp[ia]-origin)<0:n=-n
  nn[ia]+=n;nn[ib]+=n;nn[ic]+=n
 nn=unit(nn);hair=('Scalp',pp,nn,np.array(cc),np.array(tt),ii)
 ecL=((eyeL-root)*.1).tolist();ecR=((eyeR-root)*.1).tolist()
 extras={'eyeL':ecL,'eyeR':ecR,'eyeRadius':.0152,'neck':((neck-root)*.1).tolist(),'mouthY':ey-.066,'gender':sex}
 # Actual five-finger, relaxed human hand. Align to wrist/palm basis so
 # the runtime can graft it onto the existing wrist bone of either side.
 wrist=center(a,'joint-l-hand');middle=center(a,'joint-l-finger-3-1')
 index=center(a,'joint-l-finger-2-1');pinky=center(a,'joint-l-finger-5-1')
 axis=unit(middle-wrist);across=index-pinky;across=unit(across-axis*np.dot(across,axis));up=unit(np.cross(across,axis))
 frame=np.stack((axis,up,across),axis=1);handLocal=((a-wrist)@frame)*.1
 handFaces=[f for f in groups['body'] if min(handLocal[q[0],0] for q in f)>=-.009 and min(a[q[0],0] for q in f)>wrist[0]-.24]
 hlookup={};hp=[];ht=[];hc=[];hi=[]
 for f in handFaces:
  row=[]
  for i,u in f:
   k=(i,u);j=hlookup.get(k)
   if j is None:
    j=len(hp);hlookup[k]=j;pos=handLocal[i];hp.append(pos);ht.append(uv[u])
    tone=.94+.04*math.sin(i*4.232);nail=.035 if pos[0]>.14 and pos[1]>.008 else 0;hc.append([tone+nail,tone+nail*.6,tone+nail*.6])
   row.append(j)
  for j in range(1,len(row)-1):hi.extend((row[0],row[j],row[j+1]))
 hp=np.array(hp);hi=np.array(hi);hn=np.zeros_like(hp)
 for ia,ib,ic in hi.reshape((-1,3)):
  n=np.cross(hp[ib]-hp[ia],hp[ic]-hp[ia]);hn[ia]+=n;hn[ib]+=n;hn[ic]+=n
 hn=unit(hn)
 hand=('Hand',hp,hn,np.array(hc),np.array(ht),hi)
 print('hand',len(hp),len(hi)//3,'bounds',hp.min(0),hp.max(0))
 low=clustered(head,.009);hairLow=clustered(hair,.012,'ScalpLow');pack_glb('anatomy-'+sex+'.glb',[head,hair,low,hairLow,hand],extras)
 print('low',len(low[1]),len(low[5])//3)
 print(sex,'head',len(head[1]),len(head[5])//3,'hair',len(hair[1]),len(hair[5])//3,'eyes',ecL,ecR, 'bounds',head[1].min(0),head[1].max(0))
