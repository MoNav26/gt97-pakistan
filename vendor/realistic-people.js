/* Shared human anatomy visual layer. MakeHuman base mesh and young adult
 * targets released CC0; local game extraction and procedural detail.
 * Does not load or alter the pedestrian/driver skeleton itself. */
(function(root){
'use strict';
const base='./assets/models/people/',models=new Map();let readyPromise,skinDetail,hairDetail,irisDetail,fabricDetail;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const load=sex=>new root.THREE.GLTFLoader().loadAsync(base+'anatomy-'+sex+'.glb').then(g=>{
 const head=g.scene.getObjectByName('Head'),scalp=g.scene.getObjectByName('Scalp'),low=g.scene.getObjectByName('HeadLow'),hand=g.scene.getObjectByName('Hand'),scalpLow=g.scene.getObjectByName('ScalpLow');
 if(!head?.geometry||!scalp?.geometry)throw Error('Missing anatomical head or scalp');
 for(const mesh of [head,scalp,low,scalpLow,hand])if(mesh){mesh.geometry._nfsShared=true;mesh.geometry.userData._nfsShared=true;}
 models.set(sex,{head,scalp,low,scalpLow,hand,meta:head.userData});
}).catch(e=>console.warn('Anatomy unavailable:',sex,e));
function preload(){
 if(!readyPromise&&root.THREE?.GLTFLoader)readyPromise=Promise.all(['male','female'].map(load));
 return readyPromise||Promise.resolve();
}
function has(profile){return models.has(profile?.body==='feminine'?'female':'male');}
function seeded(n){return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function detailTexture(kind){
 const T=root.THREE,c=document.createElement('canvas'),rng=seeded(717);
 c.width=c.height=256;const x=c.getContext('2d'),im=x.createImageData(256,256);
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
  const q=(j*256+i)*4;let b;
  if(kind==='fabric')b=clamp(128+22*Math.sin(i*2.2)+21*Math.sin(j*2.2)+(rng()-.5)*18,0,255);
  else if(kind==='hair')b=clamp(128+39*Math.sin(i*.91+4*Math.sin(j*.028))+30*Math.sin(i*2.8+Math.sin(j*.011)*8)+(rng()-.5)*50,0,255);
  else if(kind==='iris'){
   const dx=i-127.5,dz=j-127.5,r=Math.hypot(dx,dz)/128,a=Math.atan2(dz,dx);
   b=clamp(196+34*Math.sin(a*127+r*32)+21*Math.sin(a*59-r*20)-85*Math.max(0,r-.75)*4+(rng()-.5)*23,0,255);
  }else b=clamp(127+(rng()-.5)*66+12*Math.sin(i*.39)*Math.sin(j*.43),0,255);
  im.data[q]=im.data[q+1]=im.data[q+2]=b;im.data[q+3]=255;
 }
 x.putImageData(im,0,0);const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 if(kind==='skin')tex.repeat.set(6,6);
 if(kind==='fabric')tex.repeat.set(9,9);
 tex.anisotropy=2;return tex;
}
function getDetail(kind){
 if(kind==='fabric')return fabricDetail||(fabricDetail=detailTexture(kind));
 if(kind==='skin')return skinDetail||(skinDetail=detailTexture(kind));
 if(kind==='hair')return hairDetail||(hairDetail=detailTexture(kind));
 return irisDetail||(irisDetail=detailTexture(kind));
}
function createMaterial(color,kind,low=false){
 const T=root.THREE,m=new T.MeshStandardMaterial({color,roughness:kind==='skin'?.72:kind==='hair'?.68:.5,metalness:0,vertexColors:kind!=='eye'});
 if(!low&&(kind==='skin'||kind==='hair')){m.bumpMap=getDetail(kind);m.bumpScale=kind==='skin'?.00042:.00135;}
 return m;
}
function mesh(group,geo,mat,x,y,z){
 const T=root.THREE,o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;group.add(o);return o;
}
function morphPoint(p,profile,meta){
 const e=meta.eyeL||[.03,.035,.08],fw=((Number(profile.faceWidth??50)-50)/50),jaw=((Number(profile.jaw??50)-50)/50),nose=((Number(profile.nose??50)-50)/50),brow=((Number(profile.brow??50)-50)/50);
 const jw=Math.exp(-Math.pow((p.y-(e[1]-.08))/.036,2)),front=clamp((p.z-.028)/.062,0,1);
 p.x*=1+fw*.095+jaw*.115*jw;
 p.z+=.010*nose*Math.exp(-Math.pow((p.y-(e[1]-.034))/.025,2)-Math.pow(p.x/.022,2))*front;
 p.y+=.0055*brow*Math.exp(-Math.pow((p.y-(e[1]+.022))/.013,2))*front;
 return p;
}
function morphGeometry(source,profile,meta,hair=false,low=false){
 const T=root.THREE,changed=['faceWidth','jaw','nose','brow'].some(k=>Number(profile[k]??50)!==50)||hair&&profile.hairStyle!=='tidy'||(!hair&&profile.facialHair&&profile.facialHair!=='none');
 if(!changed)return source;
 const geo=source.clone();geo._nfsShared=false;geo.userData={...geo.userData,_nfsShared:false};let a=geo.attributes.position;
 const c=geo.attributes.color,ey=meta.eyeL?.[1]||.035,mouth=meta.mouthY||ey-.066;
 for(let i=0;i<a.count;i++){
  const p=morphPoint(new T.Vector3(a.getX(i),a.getY(i),a.getZ(i)),profile,meta);
  if(hair){
   const thick=profile.hairStyle==='short'?-.0015:profile.hairStyle==='natural'?.003:.001;
   const n=new T.Vector3(p.x,p.y-.045,p.z-.014).normalize();p.addScaledVector(n,thick);
  }else if(c&&profile.facialHair==='stubble'){
   const w=Math.exp(-Math.pow((p.y-(mouth-.034))/.033,2))*clamp((p.z-.025)/.06,0,1)*clamp(1-Math.abs(p.x)/.076,0,1);
   c.setXYZ(i,c.getX(i)*(1-.34*w),c.getY(i)*(1-.35*w),c.getZ(i)*(1-.32*w));
  }
  a.setXYZ(i,p.x,p.y,p.z);
 }
 a.needsUpdate=true;if(c)c.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();if(!hair)geo.computeVertexNormals();
 return geo;
}
function surfaceZ(geometry,x,y){
 const a=geometry.attributes.position;let best=-Infinity,weight=0,sum=0;
 // For eyebrows and hairline only: local frontal surface near these coordinates.
 for(let i=0;i<a.count;i++){const z=a.getZ(i);if(z<.018)continue;const d=(a.getX(i)-x)**2+(a.getY(i)-y)**2;if(d<.00013){const w=Math.exp(-d/.000020)*Math.max(.1,z+.06);sum+=w*z;weight+=w;}if(d<.000055)best=Math.max(best,z);}
 return Number.isFinite(best)?best:weight?sum/weight:.080;
}
function eye(group,p,center,meta,low){
 const T=root.THREE,r=meta.eyeRadius||.0148,sclera=new T.MeshStandardMaterial({color:0xded9ce,roughness:.36,metalness:0});
 const ball=mesh(group,new T.SphereGeometry(r,low?12:22,low?8:14),sclera,center.x,center.y,center.z);
 const iris=new T.MeshStandardMaterial({color:p.eyes||'#392a20',roughness:.42,map:low?null:getDetail('iris')});
 const pupil=new T.MeshStandardMaterial({color:0x151313,roughness:.35});
 // Curved iris and pupil sit in front of the eyeball sphere, not a painted face.
 mesh(group,new T.SphereGeometry(1,low?14:22,8,0,Math.PI*2,0,Math.PI),iris,center.x,center.y,center.z+r*.886).scale.set(r*.45,r*.45,r*.10);
 mesh(group,new T.SphereGeometry(1,low?12:18,8),pupil,center.x,center.y,center.z+r*.986).scale.set(r*.208,r*.208,r*.038);
 // Tiny reflection in the cornea without emissive dots.
 if(!low)mesh(group,new T.SphereGeometry(.00075,8,6),new T.MeshBasicMaterial({color:0xc7d3da}),center.x-r*.11,center.y+r*.17,center.z+r*1.005);
 return ball;
}
function strip(group,points,width,material,low){
 const T=root.THREE,v=[],ix=[],uv=[],col=[];
 for(let i=0;i<points.length;i++){
  const p=points[i],w=width*Math.pow(Math.sin(Math.PI*(i+.5)/points.length),.65);
  v.push(p.x,p.y-w,p.z,p.x,p.y+w,p.z);uv.push(i/(points.length-1),0,i/(points.length-1),1);col.push(.74,.74,.73,1,1,1);
  if(i)ix.push((i-1)*2,(i-1)*2+1,i*2,i*2,(i-1)*2+1,i*2+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);g.computeVertexNormals();mesh(group,g,material,0,0,0);
}
function eyebrows(group,geometry,profile,meta,low){
 const T=root.THREE,m=createMaterial(profile.hair,'hair',low);m.side=T.DoubleSide;
 for(const sign of [-1,1]){
  const e=(sign>0?meta.eyeL:meta.eyeR),brow=Number(profile.brow??50)-50,points=[];
  for(let k=0;k<=12;k++){
   let t=k/12,x=sign*(.011+t*.049)*(1+(Number(profile.faceWidth??50)-50)/50*.095),y=e[1]+.0195+Math.sin(t*Math.PI)*.007+brow*.00011;
   points.push(new T.Vector3(x,y,surfaceZ(geometry,x,y)+.0009));
  }
  strip(group,points,profile.body==='feminine'?.0017:.0028,m,low);
 }
}
function facialHair(group,geometry,profile,meta,low){
 if(profile.facialHair!=='moustache')return;
 const T=root.THREE,m=createMaterial(profile.hair,'hair',low);m.side=T.DoubleSide;
 for(const sign of [-1,1]){
  const points=[];for(let k=0;k<=11;k++){
   const t=k/11,x=sign*(.002+.027*t),y=meta.mouthY+.013+.004*Math.sin(t*Math.PI)-.004*t;
   points.push(new T.Vector3(x,y,surfaceZ(geometry,x,y)+.001));
  }strip(group,points,.0036,m,low);
 }
}
function longHair(group,geometry,material,profile,meta,low){
 if(profile.body!=='feminine'||profile.hairStyle==='short')return;
 const T=root.THREE,verts=[],uv=[],colors=[],idx=[],rows=16,cols=low?22:42,front=1.10;
 // Continuous side/back hair drape with a part and tapered ends, rather than
 // a bundle of rigid primitive spikes. Front face remains open.
 const factor=profile.hairStyle==='tidy'?.72:1;
 for(let j=0;j<=rows;j++){
  const t=j/rows,ry=.071+.021*Math.sin(t*Math.PI*.73),rz=.080+.019*Math.sin(t*Math.PI*.75),y=.105-.205*t*factor;
  for(let i=0;i<=cols;i++){
   const u=i/cols,a=front+.14*t+u*(Math.PI*2-2*(front+.14*t)),wave=.0022*Math.sin(a*13+t*7)+.0011*Math.sin(a*23+t*3),x=Math.sin(a)*(ry+wave)*(1+.04*Math.sin(t*Math.PI)),z=.011+Math.cos(a)*(rz+wave);
   const taper=1-.045*Math.cos(a*4)*Math.pow(t,4);
   verts.push(x*taper,y+(Math.cos(a)*.01+.006*Math.sin(a*9))*Math.pow(t,2),z*taper);
   uv.push(u*3,t);const value=.86+.10*Math.sin(a*11+t*1.5)**2;colors.push(value,value,value);
   if(i&&j){let k=j*(cols+1)+i;idx.push(k,k-1,k-cols-2,k,k-cols-2,k-cols-1);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();material.side=T.DoubleSide;mesh(group,g,material,0,0,0);
}
function attachHead(actor,{low=false,scale=1,lift=0}={}){
 const T=root.THREE,p=actor.profile||{},source=models.get(p.body==='feminine'?'female':'male');
 if(!source||!actor.group||!actor.bones?.Head)return null;
 try{
  const meta=source.meta,container=new T.Group();container.name='Anatomical driver face';
  const head=mesh(container,morphGeometry((low&&source.low?source.low:source.head).geometry,p,meta,false,low),createMaterial(p.skin||'#b9815e','skin',low),0,0,0);
  head.material.side=T.DoubleSide;
  const hairMat=createMaterial(p.hair||'#251e1a','hair',low);
  mesh(container,morphGeometry((low&&source.scalpLow?source.scalpLow:source.scalp).geometry,p,meta,true,low),hairMat,0,0,0);
  for(const c of [meta.eyeL,meta.eyeR])eye(container,p,morphPoint(new T.Vector3(...c),p,meta),meta,low);
  eyebrows(container,head.geometry,p,meta,low);facialHair(container,head.geometry,p,meta,low);longHair(container,head.geometry,hairMat,p,meta,low);
  actor.group.updateMatrixWorld(true);
  container.scale.setScalar(scale);
  container.position.copy(actor.group.worldToLocal(actor.bones.Head.getWorldPosition(new T.Vector3())));container.position.y+=lift;
  const localCenter=container.position.clone();
  actor.group.add(container);actor.group.updateMatrixWorld(true);
  actor.bones.Head.attach(container);
  for(const part of actor.headParts||[])part.visible=false;
  actor.group.updateMatrixWorld(true);
  if(actor.headBox){
   const b=new T.Box3().setFromObject(container,true);
   actor.headBox.min.copy(actor.group.worldToLocal(b.min));actor.headBox.max.copy(actor.group.worldToLocal(b.max));
  }
  actor.anatomy={root:container,head,meta,localCenter,scale};
  return container;
 }catch(e){console.warn('Anatomical head failed; retaining existing rig',e);return null;}
}
function attachHands(actor,{scale=1,low=false}={}){
 const T=root.THREE,p=actor.profile||{},source=models.get(p.body==='feminine'?'female':'male');
 if(low||!source?.hand||!actor.anatomy||!actor.bones.HandL||!actor.bones.HandR)return;
 const g=actor.group,old=[],hands={};
 g.updateMatrixWorld(true);
 const world=b=>g.worldToLocal(b.getWorldPosition(new T.Vector3()));
 const wrists={L:world(actor.bones.HandL),R:world(actor.bones.HandR)};
 // Remove only the exported hand triangles from the existing skin mesh.
 // Exposed forearms/neck remain intact and still follow their original skin rig.
 g.traverse(o=>{
  if(!o.isSkinnedMesh||!/skin/i.test(o.material?.name||'')||!/body/i.test(o.parent?.name||''))return;
  const a=o.geometry.attributes.position,index=o.geometry.index;
  if(!a||!index)return;const cut=[],v=new T.Vector3(),keep=new Uint8Array(a.count);
  for(let i=0;i<a.count;i++){
   o.getVertexPosition(i,v);g.worldToLocal(o.localToWorld(v));
   keep[i]=v.x<=wrists.L.x+.004&&v.x>=wrists.R.x-.004;
  }
  for(let i=0;i<index.count;i+=3){const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);if(keep[a]&&keep[b]&&keep[c])cut.push(a,b,c);}
  if(cut.length<index.count){
   // Entirely hand-only exports (male casual) are removable; for mixed
   // forearm/hand exports, compact unused vertices as well as the index.
   if(!cut.length){old.push([o,null]);return;}
   const geo=new T.BufferGeometry(),used=[...new Set(cut)],mapping=new Map(used.map((i,j)=>[i,j]));
   for(const [name,attr] of Object.entries(o.geometry.attributes)){
    const src=attr.isInterleavedBufferAttribute?attr.data.array:attr.array;
    const arr=new src.constructor(used.length*attr.itemSize);
    for(let j=0;j<used.length;j++)for(let k=0;k<attr.itemSize;k++)arr[j*attr.itemSize+k]=src[attr.isInterleavedBufferAttribute?used[j]*attr.data.stride+attr.offset+k:used[j]*attr.itemSize+k];
    geo.setAttribute(name,new T.BufferAttribute(arr,attr.itemSize,attr.normalized));
   }
   geo.setIndex(cut.map(i=>mapping.get(i)));geo._nfsShared=false;geo.userData._nfsShared=false;old.push([o,geo]);
  }
 });
 if(!old.length)return;
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1,bone=actor.bones['Hand'+side],mid=actor.bones['Middle2'+side],index=actor.bones['Index2'+side],pinky=actor.bones['Pinky2'+side];
  if(!mid||!index||!pinky)return;
  const wrist=wrists[side],axis=world(mid).sub(wrist).normalize().multiplyScalar(sign);
  const across=world(index).sub(world(pinky));across.addScaledVector(axis,-across.dot(axis)).normalize();
  const up=across.clone().cross(axis).normalize();
  const handGeo=source.hand.geometry.clone();handGeo._nfsShared=false;handGeo.userData={...handGeo.userData,_nfsShared:false};
  const a=handGeo.attributes.position,delta=new Float32Array(a.count*3),palm=p.body==='feminine'?.072:.083;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i),d=Math.max(0,x-palm),f=clamp(d/.11,0,1);
   // Continuous finger curl while gripping the wheel. Palm/forearm seam
   // stay fixed; distal fingers curl around the rim rather than remaining flat.
   delta[i*3]=-d*.33*f;delta[i*3+1]=-.052*f*f;delta[i*3+2]=-z*.07*f;
  }
  handGeo.morphAttributes.position=[new T.Float32BufferAttribute(delta,3)];handGeo.morphTargetsRelative=true;
  const m=createMaterial(p.skin||'#b9815e','skin',false);m.side=T.DoubleSide;
  const hand=mesh(g,handGeo,m,wrist.x-sign*.002,wrist.y,wrist.z);
  hand.name='Anatomical '+side+' hand';hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(axis,up,across));hand.scale.set(sign*scale,scale,scale);hand.updateMorphTargets();hand.morphTargetInfluences[0]=.12;
  g.updateMatrixWorld(true);bone.attach(hand);hands[side]=hand;
 }
 for(const [o,geo] of old){if(geo){if(!o.geometry?._nfsShared&&!o.geometry?.userData?._nfsShared)o.geometry.dispose();o.geometry=geo;}else{o.parent?.remove(o);o.material?.dispose();}}
 actor.anatomy.hands=hands;
}
function poseHands(actor,left=.75,right=.75){
 const h=actor?.anatomy?.hands;if(!h)return;
 if(h.L?.morphTargetInfluences)h.L.morphTargetInfluences[0]=clamp(left,0,1);
 if(h.R?.morphTargetInfluences)h.R.morphTargetInfluences[0]=clamp(right,0,1);
}
root.GTAnatomy={preload,has,attachHead,attachHands,poseHands,createMaterial,getDetail};
})(window);
