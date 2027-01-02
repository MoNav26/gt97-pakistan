from pathlib import Path
import json,numpy as np
from PIL import Image,ImageDraw
import importlib.util
sp=importlib.util.spec_from_file_location('repair','tools/window-fleet-b-import.py');m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m)
for c,targets in m.TARGET.items():
 d=json.loads(Path(f'scratch/window-b-{c}.json').read_text());bb=np.array(d['bbox'])
 for mi,ids in targets.items():
  mesh=next(x for x in d['meshes'] if x['mesh']==mi);p,f,l=m.groups(mesh)
  for cid in ids:
   of=f[l[f[:,0]]==cid];v,n,t,rec=m.pane(mesh,p,of,bb,c,cid);M=np.array(mesh['matrix']).reshape(4,4).T;wp=(np.c_[v,np.ones(len(v))]@M.T)[:,:3]
   q=p[np.unique(of)];origin=q.mean(0);_,_,vh=np.linalg.svd(q-origin,full_matrices=False)
   old=(p-origin)@vh[:2].T;new=(wp-origin)@vh[:2].T;lo=old[np.unique(of)].min(0);hi=old[np.unique(of)].max(0)
   def mask(x,tri):
    pix=(x-lo)/(hi-lo)*500+5;im=Image.new('1',(512,512));dr=ImageDraw.Draw(im)
    for face in tri:dr.polygon([tuple(pt) for pt in pix[face]],fill=1)
    return np.array(im,dtype=bool)
   orig,repair=mask(old,of),mask(new,t)
   miss=(orig&~repair).sum()/orig.sum();extra=(repair&~orig).sum()/orig.sum()
   assert miss<.003 and extra<.003,(c,mi,cid,miss,extra)
   print(c,mi,cid,'loss',round(miss,5),'extra',round(extra,5))
