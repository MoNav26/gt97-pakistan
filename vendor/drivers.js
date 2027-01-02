/* GT97 driver avatars. Original Quaternius CC0 modular skin rigs already
 * distributed with the game; posed, fitted and recoloured for the cabin.
 * One live rig for the player; distant opponents do not burn bone updates. */
(function(root){
'use strict';
const base='./assets/models/people/';
const defaults={body:'masculine',outfit:'street',drivingStyle:'casual',skin:'#b9815e',hair:'#251e1a',eyes:'#392a20',shirt:'#435b69',pants:'#26384e',shoes:'#37312d',hairStyle:'natural',faceWidth:50,jaw:50,nose:50,brow:50,height:50,eyewear:'none',headwear:'none',facialHair:'none',watch:'none'};
const options={drivingStyle:['casual','sport'],body:['masculine','feminine'],outfit:['street','smart','kurta'],hairStyle:['natural','tidy','short'],eyewear:['none','clear','aviator'],headwear:['none','cap','pakol','dupatta'],facialHair:['none','moustache','stubble'],watch:['none','steel','leather']};
const colors=['skin','hair','eyes','shirt','pants','shoes'];
const sliders=['faceWidth','jaw','nose','brow','height'];
const lockKeys=[...Object.keys(options),...colors,...sliders];
const finite=v=>Number.isFinite(Number(v));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const safeHex=(v,d)=>typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
function normalize(input){
 const p={...defaults,locks:[]};
 if(!input||typeof input!=='object'||Array.isArray(input))return p;
 for(const [k,a] of Object.entries(options))if(a.includes(input[k]))p[k]=input[k];
 for(const k of colors)p[k]=safeHex(input[k],p[k]);
 for(const k of sliders)if(input[k]!=null&&finite(input[k]))p[k]=clamp(Math.round(Number(input[k])),0,100);
 if(Array.isArray(input.locks))p.locks=lockKeys.filter(k=>input.locks.includes(k));
 return p;
}
// Reroll only unlocked fields. A selected color, shape or accessory stays
// byte-for-byte unchanged, including custom hexadecimal colors.
const rollPalettes={
 skin:['#dab08e','#c89367','#b9815e','#a66e49','#865538','#704531'],
 hair:['#201c19','#342720','#504136','#141616'],
 eyes:['#493322','#302c21','#6b5740','#392a20'],
 shirt:['#d8c7a5','#465e55','#5e3740','#283b5b','#7f734e','#dedbd1','#7b4631','#4b4a48'],
 pants:['#232a31','#404146','#7b705f','#334d6a'],
 shoes:['#3e342d','#201e1c','#645544']
};
function reroll(input,rng=Math.random){
 const p=normalize(input),locked=new Set(p.locks);
 const choose=(key,values)=>{
  if(locked.has(key))return;
  const alternatives=values.filter(v=>v!==p[key]);
  if(alternatives.length)p[key]=alternatives[Math.min(alternatives.length-1,Math.floor(rng()*alternatives.length))];
 };
 for(const key of ['body','outfit','drivingStyle','hairStyle','eyewear','watch'])choose(key,options[key]);
 for(const key of colors)choose(key,rollPalettes[key]);
 for(const key of sliders)choose(key,Array.from({length:101},(_,i)=>i));
 if(!locked.has('facialHair')&&p.body==='feminine')p.facialHair='none';else choose('facialHair',options.facialHair);
 choose('headwear',p.body==='feminine'?['none','cap','dupatta']:['none','cap','pakol']);
 return normalize(p);
}
function modelFor(p){return p.body==='feminine'?(p.outfit==='smart'?'q_woman_formal':'q_woman_casual'):(p.outfit==='street'?'q_man_casual':'q_man_casual2');}
const models=new Map(),pending=new Map();
function load(key){
 if(models.has(key))return Promise.resolve(models.get(key));
 if(pending.has(key))return pending.get(key);
 if(!root.THREE?.GLTFLoader)return Promise.resolve(null);
 const T=root.THREE,loader=new T.GLTFLoader();if(root.MeshoptDecoder)loader.setMeshoptDecoder(root.MeshoptDecoder);
 const job=loader.loadAsync(base+key+'.glb').then(g=>{
  g.scene.traverse(o=>{if(o.geometry){if(o.isMesh){smoothNormals(o.geometry, .19);if(o.material)o.material.flatShading=false;}o.geometry._nfsShared=true;o.geometry.userData._nfsShared=true;}});
  models.set(key,g.scene);return g.scene;
 }).catch(e=>{console.warn('Driver model unavailable',key,e);return null;}).finally(()=>pending.delete(key));
 pending.set(key,job);return job;
}
function preload(profile){return Promise.all([...([modelFor(normalize(profile)),'q_man_casual','q_man_casual2','q_woman_casual','q_woman_formal'].filter((x,i,a)=>a.indexOf(x)===i).map(load)),root.GTAnatomy?.preload()]);}
// Source skin and fabric meshes duplicate vertices at UV/normal seams.
 // Blend coincident normals only within a broad crease angle, keeping the
 // silhouette, hard hair ridges and material seams intact.
function smoothNormals(geo,cosLimit=.19){
 const a=geo.attributes?.position,n=geo.attributes?.normal;if(!a||!n)return;
 const T=root.THREE,groups=new Map(),keys=[];
 for(let i=0;i<a.count;i++){const key=[a.getX(i),a.getY(i),a.getZ(i)].map(v=>Math.round(v*1e7)).join('|');keys[i]=key;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);}
 const ns=Array.from({length:n.count},(_,i)=>new T.Vector3(n.getX(i),n.getY(i),n.getZ(i)).normalize());
 for(let i=0;i<a.count;i++){const base=ns[i],sum=new T.Vector3();for(const j of groups.get(keys[i])){if(base.dot(ns[j])>=cosLimit)sum.add(ns[j]);}if(sum.lengthSq()>.001){sum.normalize();n.setXYZ(i,sum.x,sum.y,sum.z);}}
 n.needsUpdate=true;
}
function cloneRig(source){
 const clone=source.clone(true),srcFor=new Map(),dstFor=new Map(),rigs=new Map();
 (function walk(a,b){srcFor.set(b,a);dstFor.set(a,b);for(let i=0;i<a.children.length;i++)walk(a.children[i],b.children[i]);})(source,clone);
 clone.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const original=srcFor.get(o);
  let rig=rigs.get(original.skeleton);
  if(!rig){rig=original.skeleton.clone();rig.bones=original.skeleton.bones.map(b=>dstFor.get(b));rigs.set(original.skeleton,rig);}
  o.bind(rig,original.bindMatrix);
 });
 return clone;
}
function materialName(o){return String(o.material?.name||'').toLowerCase();}
function meshRegion(o){
 for(let q=o;q;q=q.parent){const n=String(q.name||'').toLowerCase();if(/_head/.test(n))return 'head';if(/_legs/.test(n))return 'legs';if(/_feet/.test(n))return 'feet';if(/_body/.test(n))return 'body';}
 return '';
}
function paintMesh(o,p,region){
 const T=root.THREE,m=o.material.clone();m.userData={...m.userData,_nfsShared:false};m._nfsShared=false;
 const n=materialName(o),isSkin=/skin/.test(n),isHair=/hair|eyebrow/.test(n)||(region==='head'&&n==='red');
 const eye=/^eye$/.test(n)||region==='head'&&n==='brown';
 const color=isHair?p.hair:eye?p.eyes:isSkin?(region==='legs'?p.pants:region==='feet'?p.skin:p.skin):region==='legs'?p.pants:region==='feet'?p.shoes:p.shirt;
 if(m.color)m.color.set(color);
 if(m.roughness!==undefined)m.roughness=isSkin?.73:isHair?.82:eye?.47:.88;
 if(m.metalness!==undefined)m.metalness=0;
 if(region!=='head'&&!isSkin&&root.GTAnatomy){
  m.bumpMap=root.GTAnatomy.getDetail('fabric');m.bumpScale=.0009;m.roughness=.92;
 }
 if(isSkin&&/darker/.test(n))m.color.multiplyScalar(.74);
 if(region==='body'&&isSkin&&root.GTAnatomy?.has(p)){m.color.multiplyScalar(.79);m.bumpMap=root.GTAnatomy.getDetail('skin');m.bumpScale=.00032;}
 o.material=m;o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;
 if(region==='head' && o.geometry?.attributes?.position && (isSkin||eye||isHair)){
  const original=o.geometry,geo=original.clone();geo._nfsShared=false;geo.userData={...geo.userData,_nfsShared:false};
  const a=geo.attributes.position;geo.computeBoundingBox();const b=geo.boundingBox;
  const w=b.max.x-b.min.x,h=b.max.z-b.min.z,d=b.max.y-b.min.y;
  if(w>.0001&&h>.00002&&d>.00001){
   // The original Quaternius local head meshes use X lateral, Z up and -Y
   // forwards. Facial regions are softly deformed, preserving connected edges.
   const cx=(b.min.x+b.max.x)*.5,cy=(b.min.y+b.max.y)*.5;
   for(let i=0;i<a.count;i++){
    let x=a.getX(i),y=a.getY(i),z=a.getZ(i),v=(z-b.min.z)/Math.max(.00001,h);
    if(isSkin&&h>.001){
     const front=clamp((cy-y)/Math.max(.0001,d)*2+.35,0,1);
     const jawWeight=Math.exp(-Math.pow((v-.22)/.23,2));
     const face=((p.faceWidth-50)/50)*.11+(p.jaw-50)/50*.15*jawWeight;
     x=cx+(x-cx)*(1+face);
     const noseWeight=Math.exp(-Math.pow((v-.55)/.15,2)-Math.pow((x-cx)/(w*.24),2))*front;
     y-=d*.16*(p.nose-50)/50*noseWeight;
     z+=h*.055*(p.brow-50)/50*Math.exp(-Math.pow((v-.73)/.10,2))*front;
    }else if(isHair&&h>.00032&&p.hairStyle!=='natural'){
     const k=p.hairStyle==='short'?.86:.94;
     x=cx+(x-cx)*k;y=cy+(y-cy)*k;
     z=b.min.z+(z-b.min.z)*(p.hairStyle==='short'?.89:.96);
    }else if(eye||/eyebrow/.test(n)){
     x*=1+(p.faceWidth-50)/50*.10;
     z+=(p.brow-50)/50*.00009;
    }
    a.setXYZ(i,x,y,z);
   }
   a.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();geo.computeVertexNormals();smoothNormals(geo,isHair?.55:.08);
  }
  o.geometry=geo;
 }
}
function basis(actor){
 const T=root.THREE;
 const bones={};
 actor.group.traverse(o=>{if(o.isBone)bones[o.name.replace(/\./g,'')]=o;});
 actor.bones=bones;
 actor.rest=new Map(Object.values(bones).map(b=>[b,b.quaternion.clone()]));
 actor.group.updateMatrixWorld(true);
 return actor;
}
function pos(b){return b.getWorldPosition(new root.THREE.Vector3());}
function addActor(profile,{low=false}={}){
 const T=root.THREE,p=normalize(profile),src=models.get(modelFor(p));if(!src)return null;
 const raw=cloneRig(src),group=new T.Group(),normal=new T.Group();group.name='GT97 seated driver';
 group.add(normal);normal.add(raw);group.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(raw,true),height=bounds.max.y-bounds.min.y;
 const nominal=p.body==='feminine'?1.65:1.75,actual=nominal+(p.height-50)*.0026;
 const detailed=root.GTAnatomy?.has(p),headScale=actual/nominal;
 let baseScale=actual/Math.max(.01,height);
 if(detailed){let h=null;raw.traverse(o=>{if(o.isBone&&o.name==='Head')h=o;});
  if(h){const boneY=h.getWorldPosition(new T.Vector3()).y-bounds.min.y;const cap=(p.body==='feminine'?.143:.155)*headScale;
   baseScale=(actual-cap-.040*headScale)/Math.max(.5,boneY);
  }
 }
 normal.scale.setScalar(baseScale);normal.position.y=-bounds.min.y*normal.scale.y;
 let headParts=[];
 raw.traverse(o=>{
  if(!o.isMesh)return;
  const region=meshRegion(o);paintMesh(o,p,region);
  if(region==='head')headParts.push(o);
 });
 const actor=basis({group,normal,profile:p,headParts,actual,steer:0,gforce:0,shift:0,lastGear:null});
 if(!actor.bones.Hips||!actor.bones.Head||!actor.bones.HandL)return null;
 group.updateMatrixWorld(true);
 actor.hip=group.worldToLocal(pos(actor.bones.Hips));
 actor.footRest={};for(const side of ['L','R'])actor.footRest[side]=group.getWorldQuaternion(new T.Quaternion()).invert().multiply(actor.bones['Foot'+side].getWorldQuaternion(new T.Quaternion()));
 actor.headOffset=group.worldToLocal(pos(actor.bones.Head));
 actor.headBox=new T.Box3();
 // Measure the actual head skin and hair bounds in normalized actor space.
 for(const o of headParts)actor.headBox.union(new T.Box3().setFromObject(o,true));
 actor.headBox.min.copy(group.worldToLocal(actor.headBox.min));actor.headBox.max.copy(group.worldToLocal(actor.headBox.max));
 if(detailed&&root.GTAnatomy.attachHead(actor,{scale:headScale,lift:.040*headScale,low})){
  // Hidden old stylized head bounds must not affect the measured roof fit.
  for(const o of headParts){o.parent?.remove(o);if(!o.geometry?._nfsShared&&!o.geometry?.userData?._nfsShared)o.geometry?.dispose();o.material?.dispose();}
 }
 if(actor.anatomy&&!low)root.GTAnatomy.attachHands(actor,{scale:headScale,low});
 actor.headTop=actor.headBox.max.y;
 addClothes(actor);addAccessories(actor);group.updateMatrixWorld(true);actor.headTop=Math.max(actor.headTop,new T.Box3().setFromObject(group,true).max.y);
 return actor;
}
function mesh(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1){
 const m=new root.THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=false;m.receiveShadow=true;parent.add(m);return m;
}
function matte(color,roughness=.85,metalness=0){return new root.THREE.MeshStandardMaterial({color,roughness,metalness});}
function attachBone(actor,bone,object){
 actor.group.updateMatrixWorld(true);bone.attach(object);
}
function segment(parent,a,b,r1,r2,mat,n=12){
 const T=root.THREE,d=b.clone().sub(a),g=new T.CylinderGeometry(r2,r1,d.length(),n,1,false);
 const m=new T.Mesh(g,mat);m.position.copy(a).add(b).multiplyScalar(.5);
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.castShadow=false;m.receiveShadow=true;parent.add(m);return m;
}
function addClothes(a){
 if(a.profile.outfit!=='kurta'&&!(a.profile.body==='feminine'&&a.profile.outfit==='smart'))return;
 const T=root.THREE,group=a.group,garment=new T.Color(a.profile.shirt),skin=new T.Color(a.profile.skin);
 group.updateMatrixWorld(true);
 // Extend the existing anatomically posed arm mesh into a cloth sleeve;
 // no detached upper-arm cylinders or square shoulders. The armature's
 // actual forearm flexes through the same weighted geometry.
 group.traverse(o=>{
  if(!o.isSkinnedMesh||!/skin/i.test(o.material?.name||'')||!/body/i.test(o.parent?.name||''))return;
  let geo=o.geometry;
  if(geo._nfsShared||geo.userData?._nfsShared){geo=geo.clone();geo._nfsShared=false;geo.userData={...geo.userData,_nfsShared:false};o.geometry=geo;}
  const posAttr=geo.attributes.position,colors=new Float32Array(posAttr.count*3),v=new T.Vector3(),wrist=Math.abs(group.worldToLocal(pos(a.bones.HandL)).x),shoulder=Math.abs(group.worldToLocal(pos(a.bones.UpperArmL)).x);
  for(let i=0;i<posAttr.count;i++){
   o.getVertexPosition(i,v);group.worldToLocal(o.localToWorld(v));
   const lateral=Math.abs(v.x),fabric=lateral>=shoulder*.78&&lateral<=wrist-.015;
   const col=fabric?garment:skin;let tone=fabric?.94+.035*Math.sin(v.x*168+v.y*42):.72;
   colors.set([col.r*tone,col.g*tone,col.b*tone],i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3));o.material.color.set(0xffffff);o.material.vertexColors=true;
  if(root.GTAnatomy){o.material.bumpMap=root.GTAnatomy.getDetail('fabric');o.material.bumpScale=.0007;}
  o.material.roughness=.89;o.material.needsUpdate=true;
 });
 if(a.profile.outfit==='kurta'){
  const cloth=matte(a.profile.shirt,.92),seam=matte(new T.Color(a.profile.shirt).multiplyScalar(.77),.95);
  if(root.GTAnatomy){cloth.bumpMap=root.GTAnatomy.getDetail('fabric');cloth.bumpScale=.0012;seam.bumpMap=cloth.bumpMap;seam.bumpScale=.001;}
  cloth.side=T.DoubleSide;
  const center=a.hip,top=a.hip.y+.135,bottom=a.hip.y-.31,
    width=a.profile.body==='feminine'?.172:.192,depth=a.profile.body==='feminine'?.111:.123;
  const pos=[],uv=[],ix=[],delta=[],rows=13,cols=38;
  for(let j=0;j<=rows;j++){
   const v=j/rows;
   for(let i=0;i<=cols;i++){
    const u=i/cols,ang=u*Math.PI*2,fold=.0055*Math.sin(ang*9+v*4.2)*v+.003*Math.sin(ang*15-v*4)*v;
    let x=center.x+Math.sin(ang)*(width*(.70+.40*v)+fold),z=center.z+Math.cos(ang)*(depth*(.91+.29*v)+fold),y=top-(top-bottom)*v;
    // Side slit, subtle drape hem, sit-fold forward when installed.
    y+=.013*Math.sin(ang*4)*Math.pow(v,4);
    pos.push(x,y,z);uv.push(u*2,v);
    const lift=.25*v*v,forward=.26*v*v*Math.max(0,Math.cos(ang));
    delta.push(0,lift,forward);
    if(i&&j){const k=j*(cols+1)+i;ix.push(k,k-1,k-cols-2,k,k-cols-2,k-cols-1);}
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
  geo.morphAttributes.position=[new T.Float32BufferAttribute(delta,3)];geo.morphTargetsRelative=true;
  const tunic=mesh(group,geo,cloth,0,0,0);tunic.name='Draped kurta hem';tunic.updateMorphTargets();tunic.morphTargetInfluences[0]=0;attachBone(a,a.bones.Hips,tunic);a.kurtaHem=tunic;
 }
}
function addAccessories(a){
 const T=root.THREE,p=a.profile,g=a.group,b=a.headBox,head=a.bones.Head,ctr=b.getCenter(new T.Vector3()),sz=b.getSize(new T.Vector3());
 const faceY=a.anatomy?a.anatomy.localCenter.y+a.anatomy.meta.eyeL[1]*a.anatomy.scale:b.min.y+sz.y*.57,
 eyeZ=a.anatomy?a.anatomy.localCenter.z+(a.anatomy.meta.eyeL[2]+a.anatomy.meta.eyeRadius)*a.anatomy.scale+.005:b.max.z-.032,midX=ctr.x;
 const frame=matte(0x292724,.38,.32);
 if(p.eyewear!=='none'){
  const glass=new T.MeshStandardMaterial({color:p.eyewear==='aviator'?0x3d4d36:0xc7e2e1,roughness:.15,metalness:.18,transparent:true,opacity:p.eyewear==='aviator'?.62:.18,depthWrite:false});
  for(const sign of [-1,1]){
   const x=midX+sign*sz.x*.21,w=sz.x*.225,h=sz.y*(p.eyewear==='aviator'?.108:.089);
   const ring=mesh(g,new T.TorusGeometry(1,.063,7,28),frame,x,faceY,eyeZ,w,h,.036);
   attachBone(a,head,ring);
   const lens=mesh(g,new T.CircleGeometry(1,28),glass,x,faceY,eyeZ-.001,w*.94,h*.94,1);attachBone(a,head,lens);
   const arm=segment(g,new T.Vector3(x+sign*w,faceY+.004,eyeZ),new T.Vector3(midX+sign*sz.x*.49,faceY+.008,b.min.z+sz.z*.48),.0024,.0024,frame,6);attachBone(a,head,arm);
  }
  attachBone(a,head,segment(g,new T.Vector3(midX-.016,faceY+.009,eyeZ),new T.Vector3(midX+.016,faceY+.009,eyeZ),.003,.003,frame,8));
 }
 if(p.headwear!=='none'){
  const dye=matte(p.headwear==='pakol'?'#806447':p.shirt,.95),top=b.max.y;
  if(p.headwear==='cap'){
   attachBone(a,head,mesh(g,new T.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI/2+.15),dye,midX,top-.086,ctr.z,sz.x*.53,.095,sz.z*.54));
   const brim=mesh(g,new T.SphereGeometry(1,24,8),dye,midX,top-.08,b.max.z+.024,sz.x*.46,.012,.092);attachBone(a,head,brim);
  }else if(p.headwear==='pakol'){
   attachBone(a,head,mesh(g,new T.CylinderGeometry(sz.x*.51,sz.x*.57,.046,24),dye,midX,top-.043,ctr.z,1,1,sz.z/sz.x*.91));
   const ring=mesh(g,new T.TorusGeometry(sz.x*.51,.025,8,24),dye,midX,top-.059,ctr.z,1,sz.z/sz.x*.88,1);ring.rotation.x=-Math.PI/2;attachBone(a,head,ring);
  }else{
   // A compact draped dupatta covers the hair (not the face).
   const hood=new T.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI*.78);
   const scarf=mesh(g,hood,dye,midX,ctr.y+.014,ctr.z-.047,sz.x*.56,sz.y*.53,sz.z*.51);
   scarf.rotation.y=Math.PI;attachBone(a,head,scarf);
  }
 }
 if(!a.anatomy&&p.facialHair!=='none'){
  const hair=matte(p.hair,.93),y=b.min.y+sz.y*.26,z=b.max.z-.037;
  if(p.facialHair==='moustache'){
   for(const s of [-1,1]){let m=mesh(g,new T.SphereGeometry(1,12,8),hair,midX+s*.018,y+.037,z,.024,.009,.009);m.rotation.z=s*-.19;attachBone(a,head,m);}
  }else{
   const stubble=new T.MeshStandardMaterial({color:p.hair,roughness:1,transparent:true,opacity:.47,depthWrite:false});
   const beard=mesh(g,new T.SphereGeometry(1,18,10),stubble,midX,y+.012,z-.021,sz.x*.32,.035,.025);attachBone(a,head,beard);
  }
 }
 if(p.watch!=='none'){
  const hand=a.bones.HandL,fore=a.bones.LowerArmL,w=g.worldToLocal(pos(hand)),e=g.worldToLocal(pos(fore));
  const center=w.clone().lerp(e,.09),along=w.clone().sub(e).normalize(),mat=matte(p.watch==='steel'?0xaab2b7:0x6f4827,.53,p.watch==='steel'?.65:0);
  const band=mesh(g,new T.TorusGeometry(.043,.008,7,16),mat,center.x,center.y,center.z);
  band.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),along);attachBone(a,fore,band);
  const dial=mesh(g,new T.CylinderGeometry(.021,.022,.007,16),frame,center.x,center.y+.045,center.z);
  attachBone(a,fore,dial);
 }
}
function reset(actor){for(const [b,q] of actor.rest)b.quaternion.copy(q);actor.group.updateMatrixWorld(true);}
function worldRotate(b,q){
 if(!b||!b.parent)return;
 const inv=b.parent.getWorldQuaternion(new root.THREE.Quaternion()).invert();
 const delta=inv.clone().multiply(q).multiply(inv.clone().invert());
 b.quaternion.premultiply(delta);b.updateMatrixWorld(true);
}
function rotateInActor(a,b,x=0,y=0,z=0){
 if(!b)return;const T=root.THREE,local=new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')),q=a.group.getWorldQuaternion(new T.Quaternion());
 worldRotate(b,q.clone().multiply(local).multiply(q.invert()));
}
function aim(b,end,target){
 if(!b||!end)return;
 const T=root.THREE,origin=pos(b),v=pos(end).sub(origin).normalize(),d=target.clone().sub(origin).normalize();
 if(v.lengthSq()<.001||d.lengthSq()<.001)return;
 worldRotate(b,new T.Quaternion().setFromUnitVectors(v,d));
}
function solve2(a,b,c,target,pole){
 const T=root.THREE;if(!a||!b||!c)return;
 const A=pos(a),B=pos(b),C=pos(c),l1=A.distanceTo(B),l2=B.distanceTo(C);
 if(l1<1e-5||l2<1e-5)return;
 const dir=target.clone().sub(A),dist=clamp(dir.length(),Math.abs(l1-l2)+.0001,l1+l2-.0001);
 dir.normalize();
 let bend=pole.clone().sub(A);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
 if(bend.lengthSq()<.01)bend=new T.Vector3(0,0,1);
 const along=(l1*l1-l2*l2+dist*dist)/(2*dist),out=Math.sqrt(Math.max(0,l1*l1-along*along));
 const elbow=A.clone().addScaledVector(dir,along).addScaledVector(bend,out),end=A.clone().addScaledVector(dir,dist);
 aim(a,b,elbow);aim(b,c,end);
}
// Measured from the roof surface above each real normalized driver seat.
const roofCaps={"merc70":1.412,"w123":1.483,"fx":1.341,"khyber":1.201,"swift":1.299,"starlet":1.219,"margalla":1.337,"sunny":1.318,"hilux":1.618,"audi100":1.404,"pajero":1.759,"mehran":1.418,"bolan":1.649,"corolla":1.39,"civic95":1.368,"civic96":1.365,"baleno99":1.394,"alto2000":1.386,"cuore2000":1.361,"santro2000":1.524,"cultus2000":1.344,"civic01":1.375,"accord03":1.397,"corolla02":1.476};
// Pelvis anchors at driver-side seat cushions (metres, normalized car space).
// Calibrated against the actual source interior surfaces. Cars with baked or
// absent interior detail use a conservative seat location rather than the roof.
// Format: seat hip height, longitudinal hip anchor, base seatback rake (radians).
const seatAnchors={
 merc70:[.55,-.035,.28],w123:[.59,.045,.30],fx:[.50,-.075,.34],
 khyber:[.37,-.105,.32],swift:[.41,-.30,.28],starlet:[.37,-.10,.32],margalla:[.41,.015,.26],
 sunny:[.45,.055,.35],hilux:[.59,-.19,.25],
 audi100:[.54,-.038,.35],pajero:[.73,-.045,.18],mehran:[.53,-.055,.27],
 bolan:[.79,.69,.25],corolla:[.46,-.018,.33],civic95:[.43,-.14,.32],civic96:[.44,-.29,.39],
 baleno99:[.52,-.022,.37],alto2000:[.49,-.075,.22],cuore2000:[.43,-.09,.34],santro2000:[.55,-.12,.24],
 cultus2000:[.42,-.12,.28],civic01:[.50,.025,.34],accord03:[.54,-.145,.33],corolla02:[.56,.065,.35]};
// Calibrated ankle targets, not bare chassis coordinates. These heights use
// actual car-local underbody ray samples in the swept driver footwell and
// preserve the full-size shoes (sole below ankle) with a small safety margin.
// Retain individual seat, dashboard, and camera calibration unchanged.
const ankleFloors={merc70:.360,w123:.380,fx:.335,khyber:.235,swift:.250,starlet:.275,margalla:.250,sunny:.355,hilux:.580,audi100:.300,pajero:.520,mehran:.335,bolan:.715,corolla:.365,civic95:.330,civic96:.255,baleno99:.305,alto2000:.255,cuore2000:.285,santro2000:.280,cultus2000:.255,civic01:.255,accord03:.285,corolla02:.375};
// Car-forward is +Z, so positive X is the driver's left. Match the
// actual source cockpit before market convention; shell-only Pakistan
// variants have no modeled steering side and use their local RHD default.
// Source wheel/dash evidence is documented in DRIVER-HANDEDNESS.md.
const DRIVER_SIDES=Object.freeze({
 fx:-1,mehran:-1,khyber:-1,bolan:1,starlet:-1,hilux:-1,
 margalla:-1,swift:-1,civic95:-1,civic96:1,corolla:1,sunny:1,
 pajero:1,merc70:1,w123:1,audi100:1,alto2000:-1,cultus2000:-1,
 cuore2000:1,santro2000:-1,baleno99:1,corolla02:-1,civic01:1,accord03:-1
});
function driverSide(id){return DRIVER_SIDES[typeof id==='object'?id?.id:id]||-1;}
function cabinFit(car,d,actor){
 const h=d.hgt||car.dims?.[2]||1.4,w=d.width||car.dims?.[1]||1.65,l=d.len||car.dims?.[0]||4.1;
 const roof=Math.min(h,roofCaps[car.id]||h),high=['bolan','pajero','hilux'].includes(car.id),side=driverSide(car.id),x=side*clamp(w*.20,.29,.37);
 const legacyZ=l*(car.id==='bolan'?.245:car.id==='hilux'?.035:car.id==='pajero'?.018:-.012),sitHeight=actor.headTop-actor.hip.y;
 // Keep wheel/dashboard and direct camera calibration independent of avatar height;
 // the creator's real adult stature is already normalized by addActor().
 const legacyScale=clamp((roof-(high?.065:.055)-Math.max(.28,roof*(high?.42:.30)))/Math.max(.65,sitHeight),.72,.98),legacyHip=roof-.063-sitHeight*legacyScale;
 const [anchorY,anchorZ,seatRake]=seatAnchors[car.id]||[high?.61:.46,legacyZ-.08,.29];
 const scale=1;
 // Actual seat rake and small vertical adjustment provide headroom without
 // shrinking the head, arms, torso or feet into a child-sized avatar.
 const rake=clamp(Math.max(seatRake,Math.acos(clamp((roof-.045-anchorY)/Math.max(.65,sitHeight),0,1))*.72),seatRake,.45);
 const seatLift=clamp((1.75-actor.actual)*.37,0,.065),seatSlide=clamp((1.75-actor.actual)*.38,-.035,.09);
 const hipY=Math.min(anchorY+seatLift,roof-.039-sitHeight*(.55+.45*Math.cos(rake)));
 const z=anchorZ+seatSlide, radius=.165*legacyScale,wheelY=legacyHip+.37*legacyScale;
 // The mesh's existing separate steering column is retained, but the reach
 // is calibrated to the true seat position, as on an adjustable street car.
 const dashWheelZ=legacyZ+.32*legacyScale,wheelZ=Math.min(dashWheelZ,anchorZ+.365);
 return {x,side,handedness:side>0?'LHD':'RHD',shiftHand:side>0?'R':'L',y:hipY,z,roof,w,l,scale,rake,seatAnchor:{x,y:anchorY,z:anchorZ},radius,wheelScale:legacyScale,footFloor:ankleFloors[car.id]||(high?.40:.28),footReach:car.id==='bolan'?.30:.50,wheelY,wheelZ,dashWheelZ,viewZ:legacyZ,viewScale:legacyScale};
}
// Two source shells lack any closed underside in the front cabin. Add an
// opaque thin pressed-floor panel within their rocker sills so the fully
// modelled limbs cannot be seen through an otherwise open chassis.
function closeFootwell(parent,car,f){
 if(car.id!=='starlet'&&car.id!=='santro2000')return;
 const T=root.THREE,top=car.id==='starlet'?.188:.199,depth=1.38,halfW=f.w*.37,halfL=depth*.5,
  bottom=top-.014,lip=.43,midZ=f.z+.28;
 // The floor and its folded inner sills form one open-top tray; the lip
 // joins the existing door/footwell visually and stops oblique light leaks.
 // All edges stay recessed inside the body and between the wheel wells.
 const vertices=[-halfW,bottom,-halfL,halfW,bottom,-halfL,halfW,bottom,halfL,-halfW,bottom,halfL,
  -halfW,lip,-halfL,halfW,lip,-halfL,halfW,lip,halfL,-halfW,lip,halfL];
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setIndex([0,2,1,0,3,2,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]);geo.computeVertexNormals();
 const mat=matte(0x292b2c,.95);mat.side=T.DoubleSide;
 const pan=mesh(parent,geo,mat,0,0,midZ);pan.name='Recessed front cabin floor';pan.castShadow=true;
}
function makeWheel(parent,f){
 const T=root.THREE,m=matte(0x27282a,.78,.08),spoke=matte(0x333539,.68,.18),ws=f.wheelScale||f.scale;
 const mount=new T.Group(),wheel=new T.Group();mount.position.set(f.x,f.wheelY,f.wheelZ);mount.rotation.x=.22;mount.add(wheel);parent.add(mount);mount.name=(f.side>0?'Left':'Right')+'-hand-drive steering column';
 if(f.dashWheelZ-f.wheelZ>.025)segment(parent,new T.Vector3(f.x,f.wheelY,f.wheelZ+.018),new T.Vector3(f.x,f.wheelY-.045,f.dashWheelZ+.03),.038,.033,m,10);
 mesh(wheel,new T.TorusGeometry(f.radius,.019*ws,10,40),m,0,0,0);
 mesh(wheel,new T.CylinderGeometry(.070*ws,.065*ws,.047*ws,24),spoke,0,0,0).rotation.x=Math.PI/2;
 for(const angle of [Math.PI*.16,Math.PI*.84,Math.PI*1.5]){
  const a=new T.Vector3(Math.cos(angle)*f.radius*.34,Math.sin(angle)*f.radius*.34,0);
  const b=new T.Vector3(Math.cos(angle)*f.radius*.90,Math.sin(angle)*f.radius*.90,0);segment(wheel,a,b,.019*ws,.014*ws,spoke,8);
 }
 return wheel;
}
// Factory rim/hub/column components surveyed from exact normalized GLBs.
// Crop connected components by exact mesh name plus their six bounds; never
// hide an entire dashboard material. The synthetic steering wheel replaces
// these only when a real driver is installed, on the documented factory side.
const SOURCE_WHEEL_COMPONENTS={
 fx:[['Object_69',-.45431,.77315,.25418,-.12151,1.04866,.46812],['Object_69',-.35485,.80773,.32130,-.21697,.94503,.45382],['Object_66',-.37029,.63501,.39953,-.20057,.88383,.68976]],
 mehran:[['Material3015',-.50918,.66664,.29220,-.14049,1.01765,.43358],['Material3004',-.48562,.76999,.33604,-.16851,.89882,.45459],['Material3004',-.40859,.68621,.42568,-.25758,.84072,.58595]],
 bolan:[['Object_96',.12955,.77617,.95012,.51399,1.27776,1.34946]],
 civic96:[['Honda_Civic_Body_Black_MAT_0',.17374,.71462,.17065,.54597,1.04668,.38354],['Honda_Civic_Body_Black_MAT_0',.25890,.59384,.32195,.44234,.87770,.53163]],
 sunny:[['Object_10',.11206,.60861,.48231,.52957,.99756,.64612],['Object_10',.26835,.69932,.57643,.37430,.82470,.72918]],
 pajero:[['Object_4',.27758,.79661,.50761,.59296,1.09996,.61684],['Object_4',.29020,.82727,.51837,.57882,1.00529,.58653],['Object_4',.36281,.82149,.55792,.50895,1.00716,.76253]],
 merc70:[['Object_51',.22615,.78725,.36582,.59956,1.10954,.53993],['Object_51',.29362,.84958,.40129,.52819,1.05285,.51199]],
 w123:[['Object_30',.26345,.78957,.42798,.61172,1.09320,.60857]],
 audi100:[['Object_6',.21362,.64525,.47240,.64880,1.01664,.79244]],
 cuore2000:[['BODY_black_0',.17711,.68396,.26348,.43779,.93010,.37110],['BODY_black_0',.21548,.61773,.28407,.40528,.84812,.62012]],
 civic01:[['Object_57',.17805,.69917,.30616,.49153,.89508,.47345],['Object_57',.14574,.71728,.31216,.52999,1.02699,.46399],['Object_57',.13959,.7189,.31397,.2179,.89110,.40212],['Object_58',.25831,.55349,.42652,.42920,.84411,.84837]],
 accord03:[['Object_47',-.61347,.74095,.26153,-.23083,1.09309,.70550]],
 corolla02:[['Object_842',-.59702,.70944,.47266,-.19574,1.07628,.63227],['Object_850',-.53416,.77893,.49728,-.25945,.95037,.56589],['Object_871',-.53368,.76179,.49913,-.25703,.95036,.68131]]
};
const SOURCE_WHEEL_NODES={khyber:'Movsteer101_lambert2_0',baleno99:'steer_wheel_l_interior_low_0'};
function isFactorySteeringCandidate(id,name){return SOURCE_WHEEL_NODES[id]===name||!!SOURCE_WHEEL_COMPONENTS[id]?.some(b=>b[0]===name);}
// This never mutates shared source index/vertex buffers. Cache the filtered
// geometry once per exact shared mesh/normalized transform.
const factoryWheelCache=new WeakMap();
function hideFactorySteering(carRoot,id){
 const T=root.THREE,boxes=SOURCE_WHEEL_COMPONENTS[id]||[],node=SOURCE_WHEEL_NODES[id],
  report={components:0,triangles:0,nodes:0,expected:boxes.length+(node?1:0),matches:[]};
 if(!boxes.length&&!node)return report;
 carRoot.updateWorldMatrix(true,true);
 const inv=carRoot.matrixWorld.clone().invert(),v=new T.Vector3(),bb=new T.Box3();
 carRoot.traverse(o=>{
  if(!o.isMesh||!o.visible||!o.geometry?.attributes?.position)return;
  const g=o.geometry,p=g.attributes.position,I=g.index,n=I?I.count:p.count,
   matrix=inv.clone().multiply(o.matrixWorld);
  if(node===o.name){
   bb.setFromObject(o,true);carRoot.worldToLocal(bb.getCenter(v));
   if(Math.sign(v.x)===driverSide(id)&&Math.abs(v.x)<carRoot.userData.width*.48&&v.y>.4){o.visible=false;report.nodes++;report.triangles+=Math.floor(n/3);report.matches.push(o.name);}
   return;
  }
  const candidates=boxes.filter(b=>b[0]===o.name);
  if(!candidates.length)return;
  let cache=factoryWheelCache.get(g);
  if(!cache){cache=new Map();factoryWheelCache.set(g,cache);g.addEventListener('dispose',()=>{for(const cut of cache.values())cut.geo?.dispose();cache.clear();});}
  const key=id+'|'+o.name+'|'+matrix.elements.map(x=>x.toFixed(5)).join(',');
  let cut=cache.get(key);
  if(!cut){
   // Weld coincident seams in normalized metres before forming components.
   // A gauge bezel or neighbouring trim can be spatially close but is
   // never deleted unless its complete connected bounds match the survey.
   const parents=new Int32Array(p.count),weld=new Map(),coords=new Float64Array(p.count*3);
   for(let i=0;i<p.count;i++){parents[i]=i;v.fromBufferAttribute(p,i).applyMatrix4(matrix);coords[i*3]=v.x;coords[i*3+1]=v.y;coords[i*3+2]=v.z;}
   const find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
   const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parents[b]=a;};
   const ix=i=>I?I.getX(i):i,used=new Uint8Array(p.count);
   for(let i=0;i+2<n;i+=3){
    const a=ix(i),b=ix(i+1),c=ix(i+2);
    for(const j of [a,b,c])if(!used[j]){used[j]=1;const x=Math.round(coords[j*3]*3000),y=Math.round(coords[j*3+1]*3000),z=Math.round(coords[j*3+2]*3000),tag=x+','+y+','+z;
     if(weld.has(tag))join(j,weld.get(tag));else weld.set(tag,j);}
    join(a,b);join(b,c);
   }
   const parts=new Map();
   for(let i=0;i<p.count;i++)if(used[i]){
    const k=find(i),b=parts.get(k)||{bounds:[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],vertices:0};
    for(let j=0;j<3;j++){b.bounds[j]=Math.min(b.bounds[j],coords[i*3+j]);b.bounds[j+3]=Math.max(b.bounds[j+3],coords[i*3+j]);}b.vertices++;parts.set(k,b);
   }
   const remove=new Set(),matched=[];
   for(const box of candidates){
    let chosen=null,score=Infinity;
    for(const [k,part] of parts){if(remove.has(k))continue;
     const diff=Math.max(...part.bounds.map((x,i)=>Math.abs(x-box[i+1])));
     if(diff<.026&&diff<score){chosen=k;score=diff;}
    }
    if(chosen!==null){remove.add(chosen);matched.push({name:o.name,bounds:parts.get(chosen).bounds,error:score,vertices:parts.get(chosen).vertices});}
   }
   const out=[],groups=[],sourceGroups=g.groups.length?g.groups:[{start:0,count:n,materialIndex:0}];let triangles=0;
   for(const group of sourceGroups){
    const start=out.length,end=Math.min(n,group.start+group.count);
    for(let j=group.start;j+2<end;j+=3){const a=ix(j);if(remove.has(find(a))){triangles++;continue;}out.push(a,ix(j+1),ix(j+2));}
    if(out.length>start&&g.groups.length)groups.push({start,count:out.length-start,materialIndex:group.materialIndex});
   }
   let geo=null;
   if(triangles&&out.length){geo=g.clone();geo.setIndex(out);geo.clearGroups();for(const q of groups)geo.addGroup(q.start,q.count,q.materialIndex);geo.setDrawRange(0,Infinity);geo.userData._nfsShared=true;geo._nfsShared=true;}
   cut={geo,triangles,matches:matched};cache.set(key,cut);
  }
  if(cut.triangles){if(cut.geo)o.geometry=cut.geo;else o.visible=false;report.triangles+=cut.triangles;report.components+=cut.matches.length;report.matches.push(...cut.matches);}
 });
 return report;
}
// Three car exports bake glazing into an opaque atlas. Cut only the
// same cabin/window region used by the existing tint shaders; the solid pass
// still writes depth, and the transparent glass pass cannot draw body pixels.
function splitAtlasWindows(carRoot,car,livery){
 if(!['civic95','cultus2000'].includes(car.id))return;
 const T=root.THREE,d=carRoot.userData;
 carRoot.updateMatrixWorld(true);
 const rootInverse=carRoot.matrixWorld.clone().invert(),candidates=[];
 const len=d.len,hgt=d.hgt;
 carRoot.traverse(o=>{
  const m=o.material,key=m?.customProgramCacheKey?.()||'';
  if(o.isMesh&&!Array.isArray(m)&&(car.id==='cultus2000'&&key==='cultus-cabin'||car.id==='civic95'&&m?.name==='GlassLights'))candidates.push(o);
 });
 for(const o of candidates){
  const original=o.material,compile=original.onBeforeCompile,key=original.customProgramCacheKey?.()||'atlas',space=rootInverse.clone().multiply(o.matrixWorld);
  const roof=Math.min(hgt,roofCaps[car.id]||hgt);
  const opacity=clamp(.48+(livery?.tintStrength||0)*.51,.48,.86);
  function patch(m,pane){
   m.customProgramCacheKey=()=>key+'-driver-'+(pane?'pane':'shell');
   m.onBeforeCompile=shader=>{
    compile.call(original,shader);
    shader.uniforms.gtDriverSpace={value:space};shader.uniforms.gtDriverOpacity={value:opacity};
    shader.vertexShader='uniform mat4 gtDriverSpace; varying vec3 gtDriverPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngtDriverPos=(gtDriverSpace*vec4(position,1.)).xyz;');
    const mask=car.id==='cultus2000'?'smoothstep(-.003,.005,glass)':car.id==='civic95'?
      'step('+(.65*roof).toFixed(4)+',gtDriverPos.y)*step(-'+(.43*len).toFixed(4)+',gtDriverPos.z)*step(gtDriverPos.z,'+(.26*len).toFixed(4)+')':
      'step('+(.665*roof).toFixed(4)+',gtDriverPos.y)*step(gtDriverPos.y,'+(.986*roof).toFixed(4)+')*step(-'+(.40*len).toFixed(4)+',gtDriverPos.z)*step(gtDriverPos.z,'+(.245*len).toFixed(4)+')*(1.-coverage)*(1.-smoothstep(.21,.57,max(base.r,max(base.g,base.b))))*smoothstep(-.04,.018,base.b-base.r)';
    shader.fragmentShader='varying vec3 gtDriverPos; uniform float gtDriverOpacity;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat gtDriverGlass='+mask+';\n'+(pane?'if(gtDriverGlass<.46) discard; diffuseColor.a=gtDriverOpacity;':'if(gtDriverGlass>=.46) discard;'));
   };
  }
  // Non-glass parts retain their factory depth/opacity. Clone the actual
  // geometry object once, not its buffers, except mark the shared copy owned
  // by the car even if the original came from a generated race batch.
  const opaque=original.clone(),pane=original.clone();
  patch(opaque,false);opaque.transparent=false;opaque.opacity=1;opaque.depthWrite=true;
  patch(pane,true);pane.transparent=true;pane.opacity=opacity;pane.depthWrite=false;pane.side=T.DoubleSide;pane.userData.gtGlass=true;pane.userData.gtDriverAtlas=true;
  o.material=opaque;
  const clone=o.clone(false);clone.name='GT97 separated atlas glazing';clone.material=pane;clone.castShadow=false;clone.receiveShadow=false;clone.geometry=o.geometry; o.parent.add(clone);
 }
}
function install(carRoot,car,profile,livery,opponent=false){
 if(!carRoot||carRoot.userData.driver)return carRoot?.userData.driver||null;
 const p=normalize(profile),actor=addActor(p,{low:opponent});if(!actor)return null;
 const f=cabinFit(car,carRoot.userData,actor),parent=carRoot.userData.sprungBody||carRoot;
 actor.fit=f;actor.root=carRoot;actor.opponent=opponent;if(actor.kurtaHem?.morphTargetInfluences)actor.kurtaHem.morphTargetInfluences[0]=.9;splitAtlasWindows(carRoot,car,livery);
 actor.group.scale.setScalar(f.scale);
 actor.group.position.set(f.x-actor.hip.x*f.scale,f.y-actor.hip.y*f.scale,f.z-actor.hip.z*f.scale);
 parent.add(actor.group);closeFootwell(parent,car,f);carRoot.userData.factorySteering=hideFactorySteering(carRoot,car.id);
 actor.wheel=makeWheel(parent,f);actor.parent=parent;actor.gearShift=new root.THREE.Vector3(f.x-f.side*.25*f.scale,f.y+.12*f.scale,f.viewZ+.24*f.wheelScale);
 carRoot.userData.driver=actor;
 // Factory tint should disclose a human silhouette, not turn the windshield
 // into an opaque mirror. Retain the user-selected heavy tint as a limit.
 const seen=new Set();
 carRoot.traverse(o=>{
  if(!o.isMesh)return;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!m?.userData?.gtGlass||seen.has(m))continue;seen.add(m);
   m.opacity=clamp(.48+(livery?.tintStrength||0)*.51,.48,.86);m.depthWrite=false;
   if(m.color)m.color.lerp(new root.THREE.Color(0x61808c),.17);
  }
 });
 update(actor,{steer:0,gear:1,speed:0},.016,0,'high',true);
 return actor;
}
function idlePose(actor,time=0){
 reset(actor);const b=actor.bones,T=root.THREE,g=actor.group;
 const world=(x,y,z)=>g.localToWorld(new T.Vector3(x,y,z));
 // Hands rest naturally near the thighs. A relaxed character is much more
 // useful in the preview than the exported T-pose.
 for(const s of ['L','R']){const side=s==='L'?1:-1;
  solve2(b['UpperArm'+s],b['LowerArm'+s],b['Hand'+s],world(side*.23,actor.actual*.47,.07),world(side*.35,actor.actual*.70,-.04));
 }
 rotateInActor(actor,b.Torso,Math.sin(time*1.5)*.012,Math.sin(time*.47)*.012,Math.sin(time*.9)*.009);
 rotateInActor(actor,b.Head,Math.sin(time*.74)*.024,Math.sin(time*.53)*.075,0);
}
function update(actor,v,dt,time,tier='high',force=false){
 if(!actor||!actor.fit)return;
 const T=root.THREE,f=actor.fit,b=actor.bones,parent=actor.parent;
 if(actor.opponent&&!force){actor.clock=(actor.clock||0)+dt;if(actor.clock<.085)return;dt=actor.clock;actor.clock=0;}
 const reduced=!!root.NFSPlatform?.reducedMotion;
 const target=clamp(Number.isFinite(v.steer)?v.steer:-(Number(v.bodyYaw)||0)*1.5,-1,1);
 actor.steer+=(target-actor.steer)*(1-Math.exp(-dt*10));
 const gforce=clamp(-(Number(v.lean)||0)*.7-actor.steer*.10,-.23,.23);
 actor.gforce+=(gforce-actor.gforce)*(1-Math.exp(-dt*6));
 if(actor.lastGear!=null&&v.gear>0&&actor.lastGear!==v.gear&&!actor.opponent)actor.shift=.54;
 actor.lastGear=v.gear;actor.shift=Math.max(0,actor.shift-dt);
 const shiftWeight=actor.shift>0?Math.sin(Math.PI*actor.shift/.54)**1.25:0;
 const hard=Math.max(Math.abs(target),Math.abs(Number(v.bodyYaw)||0)*1.8,Math.abs(Number(v.drift)||0)*.95,(v.hitStop||v.wreckTimer>0)?.95:0);
 const easy=hard<.27 && !v.braking && !v.nitroActive && (v.speed||0)>15;
 const informal=easy&&actor.profile.drivingStyle!=='sport'?(.58+.42*(.5+.5*Math.sin(time*.23+(actor.opponent?2.8:0)))):0;
 actor.relax=(actor.relax||0)+(informal-(actor.relax||0))*(1-Math.exp(-dt*(easy?2.4:8)));
 const cockpit=!!actor.cockpitGrip,shiftRelax=cockpit?0:Math.max(actor.relax,shiftWeight);
 root.GTAnatomy?.poseHands(actor,cockpit?.9:.90-(f.shiftHand==='L'?shiftRelax*.68:0),cockpit?.9:.90-(f.shiftHand==='R'?shiftRelax*.68:0));
 actor.wheel.rotation.z=-actor.steer*1.18;
 reset(actor);
 const accel=clamp(Number(v.squat)||0,-.15,.15);
 rotateInActor(actor,b.Abdomen,-f.rake*.58+accel*.16,0,actor.gforce*.55);
 rotateInActor(actor,b.Torso,-f.rake*.42+accel*.14,actor.steer*.04,actor.gforce*.50);
 rotateInActor(actor,b.Head,f.rake*.82+(v.braking?-.08:0),actor.steer*.21+(reduced?0:Math.sin(time*.6)*.025),-actor.gforce*.65);
 parent.updateMatrixWorld(true);
 const world=(x,y,z)=>parent.localToWorld(new T.Vector3(x,y,z));
 let cockpitOK=true;
 for(const s of ['L','R']){
  const side=s==='L'?1:-1,angle=cockpit?(s==='L'?Math.PI*.08:Math.PI*.92):(s==='L'?Math.PI*.20-(f.shiftHand==='R'?actor.relax*.24:0):Math.PI*.89+(f.shiftHand==='L'?actor.relax*.24:0));
  const hand=b['Hand'+s],finger=b['Middle2'+s]||b['Middle1'+s],real=actor.anatomy?.hands?.[s];
  const grip=actor.wheel.localToWorld(new T.Vector3(Math.cos(angle)*f.radius,Math.sin(angle)*f.radius,-.052*f.scale));
  const pole=world(f.x+side*.26*f.scale,f.y+.23*f.scale,f.z+.035*f.scale);
  if(cockpit&&hand&&finger&&real){
   // Physically contact the near surface of the rotating rim with the
   // palm, not the wrist or fingertips. Both wrists approach from OUTSIDE
   // the rim, and fingers curl around it from the front. Use the actual
   // anatomical hand scale, never resize the steering/cabin to force grip.
   const wq=actor.wheel.getWorldQuaternion(new T.Quaternion());
   const radial=new T.Vector3(Math.cos(angle),Math.sin(angle),0).applyQuaternion(wq).normalize();
   const forward=new T.Vector3(0,0,1).applyQuaternion(wq).normalize();
   const along=radial.clone().multiplyScalar(-.67).addScaledVector(forward,.74).normalize();
   const palm=actor.wheel.localToWorld(new T.Vector3(Math.cos(angle)*(f.radius+.009*f.scale),Math.sin(angle)*(f.radius+.009*f.scale),-.029*f.scale));
   const palmLocal=actor.profile.body==='feminine'?.070:.082,handScale=Math.abs(real.getWorldScale(new T.Vector3()).x);
   const wrist=palm.clone().addScaledVector(along,-palmLocal*handScale);
   solve2(b['UpperArm'+s],b['LowerArm'+s],hand,wrist,pole);
   aim(hand,finger,palm.clone().addScaledVector(along,.075*handScale));
   const sign=real.scale.x<0?-1:1,xAxis=along.clone().multiplyScalar(sign);
   const curl=forward.clone().multiplyScalar(-.75).addScaledVector(radial,.45);
   curl.addScaledVector(xAxis,-curl.dot(xAxis)).normalize();
   const yAxis=curl.negate(),zAxis=xAxis.clone().cross(yAxis).normalize();yAxis.copy(zAxis).cross(xAxis).normalize();
   const desired=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xAxis,yAxis,zAxis));
   real.quaternion.copy(real.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(desired));real.updateWorldMatrix(true,false);
   const actualPalm=real.localToWorld(new T.Vector3(palmLocal,0,0));
   const error=actualPalm.distanceTo(palm);actor.cockpitContact=actor.cockpitContact||{};actor.cockpitContact[s]=error;
   if(!Number.isFinite(error)||error>.038*f.scale)cockpitOK=false;
  }else{
   if(cockpit)cockpitOK=false;
   // Original relaxed exterior grip/gear movement, independent of camera.
   if(s===f.shiftHand&&shiftRelax>.001)grip.lerp(parent.localToWorld(actor.gearShift.clone()),shiftRelax);
   solve2(b['UpperArm'+s],b['LowerArm'+s],hand,grip,pole);
   if(hand&&finger){
    const tip=actor.wheel.localToWorld(new T.Vector3(Math.cos(angle)*f.radius,Math.sin(angle)*f.radius,.015));
    if(s===f.shiftHand&&shiftRelax>.001)tip.lerp(parent.localToWorld(actor.gearShift.clone().add(new T.Vector3(-f.side*.008,-.065,0))),shiftRelax);
    aim(hand,finger,tip);
   }
  }
  const foot=world(f.x+side*.095*f.scale,Math.max(f.footFloor,f.y-.36*f.scale),f.viewZ+f.footReach*f.wheelScale-(s==='R'&&v.braking?.035:0));
  const ankle=b['Foot'+s];solve2(b['UpperLeg'+s],b['LowerLeg'+s],ankle,foot,world(f.x+side*.12*f.scale,f.y+.06*f.scale,f.z+.48*f.scale));
  // Feet retain their cabin-forward orientation instead of inheriting knee pitch.
  ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(actor.group.getWorldQuaternion(new T.Quaternion())).multiply(actor.footRest[s]));ankle.updateMatrixWorld(true);
 }
 if(cockpit){actor.cockpitContactOK=cockpitOK;actor.cockpitGripOK=cockpitOK&&actor.cockpitHandsQuality===true;actor.group.visible=actor.cockpitGripOK;}
}
function seeded(seed){
 let x=2166136261;for(const c of String(seed??'rival'))x=Math.imul(x^c.charCodeAt(0),16777619)>>>0;
 return ()=>{x+=0x6D2B79F5;let t=Math.imul(x^(x>>>15),x|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
function npc(seed){
 const rng=seeded(seed),pick=a=>a[Math.floor(rng()*a.length)],body=rng()<.36?'feminine':'masculine';
 return normalize({body,drivingStyle:pick(['casual','casual','sport']),outfit:pick(['street','street','smart','kurta']),skin:pick(['#d2a181','#b9815e','#ab714f','#85553b','#aa7e65','#6d4935']),shirt:pick(['#4b5c52','#6e4536','#4a5976','#ccc1a0','#472e36','#878065','#29404c','#aa774c']),pants:pick(['#383a39','#26384e','#796e55','#46342d']),hair:pick(['#25201c','#38271c','#141414']),eyes:pick(['#392a20','#57422c','#493326']),hairStyle:pick(options.hairStyle),height:Math.round(22+rng()*56),faceWidth:Math.round(20+rng()*60),jaw:Math.round(20+rng()*60),nose:Math.round(20+rng()*60),brow:Math.round(20+rng()*60),eyewear:pick(['none','none','none','clear','aviator']),headwear:pick(body==='feminine'?['none','none','none','dupatta']:['none','none','none','cap','pakol']),facialHair:body==='feminine'?'none':pick(['none','none','moustache','stubble']),watch:pick(['none','none','steel','leather'])});
}
function rivalLivery(seed,car){
 const rng=seeded(seed+'|livery'),pick=a=>a[Math.floor(rng()*a.length)],palette=car.colors||['#b7b4ae'];
 const preset=Math.floor(rng()*palette.length),neon=rng()<.24;
 return {preset,color:palette[preset],bodyFinish:pick(['factory','factory','gloss','metallic','satin','matte','pearl']),rimColor:pick([null,null,'#b9b8af','#424547','#a38145','#e1e0d8']),rimFinish:pick(['factory','factory','metallic','satin','polished']),tintColor:pick(['#24415b','#34352d','#574535','#253c32']),tintStrength:rng()*.40,underMode:neon?pick(['steady','pulse']):'off',underColor:pick(['#329bff','#fe768c','#20d0c0','#da8d43','#ba62de']),cabinMode:neon&&rng()<.4?'steady':'off',cabinColor:pick(['#36c7ff','#e5a94b','#da6cba'])};
}
function dispose(actor){
 if(!actor)return;
 const rigs=new Set(),mats=new Set(),geos=new Set();
 actor.group.traverse(o=>{if(o.isSkinnedMesh)rigs.add(o.skeleton);if(o.isMesh){if(!o.geometry?._nfsShared&&!o.geometry?.userData?._nfsShared)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
 actor.group.parent?.remove(actor.group);for(const q of rigs)q?.dispose?.();for(const m of mats)m?.dispose?.();for(const geo of geos)geo?.dispose?.();
}
function cleanupCar(carRoot){const a=carRoot?.userData?.driver;if(!a)return;const rigs=new Set();a.group.traverse(o=>{if(o.isSkinnedMesh)rigs.add(o.skeleton);});for(const r of rigs)r?.dispose?.();}
root.GTDrivers={driverSide,driverSides:DRIVER_SIDES,hideFactorySteering,isFactorySteeringCandidate,normalize,reroll,defaults,options,colors,sliders,lockKeys,preload,load,modelFor,addActor,install,update,cabinFit,idlePose,npc,rivalLivery,dispose,cleanupCar};
})(typeof window==='undefined'?globalThis:window);
