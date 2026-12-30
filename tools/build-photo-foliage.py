from pathlib import Path
import random, math, argparse
import numpy as np
from PIL import Image,ImageDraw,ImageEnhance,ImageFilter
parser=argparse.ArgumentParser(description='Create the GT97 CC0 photographic tree atlas from the downloaded Poly Haven Tree Small 02 texture maps.')
parser.add_argument('--source-dir',type=Path,required=True,help='Directory with tree-leaves_diff.jpg, tree-leaves_alpha.jpg, tree-Diffuse.jpg')
parser.add_argument('--out-dir',type=Path,default=Path('assets/surfaces'))
args=parser.parse_args();SOURCE=args.source_dir;OUT=args.out_dir;OUT.mkdir(parents=True,exist_ok=True)
src=Image.open(SOURCE/'tree-leaves_diff.jpg').convert('RGB'); mask=Image.open(SOURCE/'tree-leaves_alpha.jpg').convert('L')
# Each crop is a real leaf, not UV bleed. Elliptical outer mask separates the stems
# below the lamina. Composite authentic leaf photographs into a small 1K atlas.
boxes=[(61,55,184,142),(235,64,337,112),(43,186,184,287),(583,290,696,374),(735,365,869,448),(734,497,851,570),(269,548,421,642)]
leaves=[]
for box in boxes:
 a=src.crop(box).convert('RGBA'); m=mask.crop(box)
 # Preserve the original alpha island but restrain the narrow stem and overscan
 ell=Image.new('L',a.size);d=ImageDraw.Draw(ell);d.ellipse((1,1,a.width-2,a.height-2),fill=255)
 m=np.minimum(np.array(m),np.array(ell));a.putalpha(Image.fromarray(m));leaves.append(a)
rng=random.Random(35)
canvas=Image.new('RGBA',(1024,1024),(75,100,44,0))
# Irregular tapered branch clusters, transparent holes between lobes.
lobes=[(-.20,-.13,.16),(.11,-.23,.17),(.22,.01,.16),(-.19,.16,.16),(.07,.22,.15),(.0,.03,.19)]
for j in range(2250):
 cx,cy,r=lobes[j%len(lobes)]; theta=rng.random()*2*math.pi; rad=math.sqrt(rng.random())*r
 x=cx+math.cos(theta)*rad;y=cy+math.sin(theta)*rad
 if x*x+y*y>.207:continue
 leaf=rng.choice(leaves); w=rng.randint(15,31); h=max(10,int(w*leaf.height/leaf.width*rng.uniform(.55,.85)))
 leaf=leaf.resize((w,h),Image.Resampling.LANCZOS)
 rgb=ImageEnhance.Brightness(leaf.convert('RGB')).enhance(rng.uniform(.72,1.3))
 rgb=ImageEnhance.Color(rgb).enhance(rng.uniform(.76,1.02));rgb.putalpha(leaf.getchannel('A'))
 rgb=rgb.rotate(rng.uniform(-180,180),resample=Image.Resampling.BICUBIC,expand=True)
 px=int(512+1024*x-rgb.width/2);py=int(512+1024*y-rgb.height/2)
 canvas.alpha_composite(rgb,(px,py))
# Prevent black mip fringes by extending leaf edge RGB into transparent texels.
arr=np.array(canvas); from scipy.ndimage import distance_transform_edt
empty=arr[:,:,3]<110; arr[empty,3]=0
inds=distance_transform_edt(empty,return_distances=False,return_indices=True)
arr[empty,:3]=arr[inds[0][empty],inds[1][empty],:3]
canvas=Image.fromarray(arr);canvas.save(OUT/'broadleaf_photo_atlas.png',optimize=True)
bark=Image.open(SOURCE/'tree-Diffuse.jpg').crop((35,335,222,1005)).resize((256,512),Image.Resampling.LANCZOS);bark.save(OUT/'broadleaf_bark.jpg',quality=89,optimize=True)
