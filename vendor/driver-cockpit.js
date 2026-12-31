/* Actual live player model's right-hand driver seat. No substitute cockpit,
 * wheel, body or 2-D hood. Only hide the avatar head and the local glazing
 * that would obscure a camera physically located behind the windshield. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function setup(carRoot){
 const T=root.THREE,d=carRoot.userData,a=d.driver,parent=a?.parent||d.sprungBody||carRoot;
 const h=d.hgt||1.42,w=d.width||1.65,l=d.len||4.1,
       f=a?.fit||{x:-w*.20,z:0,roof:h,wheelY:h*.61,scale:1};
 const scale=f.scale||1;
 // Real right-hand seat reference, forward of the head, just above wheel.
 // Leave clearance below roof and between eye and steering rim.
 const eye=new T.Vector3(f.x,Math.min(f.roof-.115,f.wheelY+.338*scale),f.z-.065*scale);
 const state={parent,eye,fit:f,active:false,heads:new Map(),glass:new Map(),panes:new Map(),cuts:[],extra:null};
 d.driverSeatView=state;return state;
}
function setActive(carRoot,active,p){
 if(!carRoot)return null;const d=carRoot.userData,state=d.driverSeatView||setup(carRoot),a=d.driver;
 if(state.active===active)return state;
 state.active=active;
 if(p?.car?.id){
  state.id=p.car.id;
  // Taller source dashboard/hood in these exports needs a few centimeters
  // more eye clearance and a flatter gaze; their road stays centered.
  const tall=['e46','accord03','sunny','merc70'].includes(state.id),f=state.fit;
  state.eye.y=Math.min(f.roof-.115,f.wheelY+(tall?.345:.338)*(f.scale||1));
  state.gaze=tall?.052:.098;
 }
 if(active){
  const hide=o=>{if(o&&!state.heads.has(o)){state.heads.set(o,o.visible);o.visible=false;}};
  if(a){
   // The cockpit eye has a dedicated two-handed wheel grip. Keep the
   // original per-profile informal animation and hand pose for exterior views.
   state.avatarVisible=a.group.visible;state.handRest=new Map();
   for(const hand of Object.values(a.anatomy?.hands||{}))state.handRest.set(hand,hand.quaternion.clone());
   a.cockpitGrip=true;
   // The current clothing/hand rig is calibrated for exterior views, not
   // close-up first person: even aligned palms leave visibly faceted, bulky
   // sleeves and open/crossing fingers during a turn. The approved cockpit
   // fallback hides only the local avatar, not its separate animated wheel.
   a.cockpitHandsQuality=false;a.cockpitGripOK=false;a.group.visible=false;
   for(const o of a.headParts||[])if(o.parent)hide(o);
   if(a.anatomy?.root)hide(a.anatomy.root);
   // Head-bound accessories (cap, eyewear, hair, etc.) are invisible to the
   // wearer's own camera but restored in every other view.
   a.bones?.Head?.traverse(o=>{if(o.isMesh)hide(o);});
  }
  const bodyCuts=new Set(['SF_Paint','Alto_Paint']); if(['swift','margalla'].includes(state.id))bodyCuts.add('Blackwork');if(state.id==='alto2000')bodyCuts.add('Trim');
  state.parent.updateWorldMatrix(true,true);const inv=state.parent.matrixWorld.clone().invert(),T=root.THREE;
  carRoot.traverse(o=>{
   if(!o.isMesh)return;
   const mats=Array.isArray(o.material)?o.material:[o.material];
   if(!Array.isArray(o.material)&&bodyCuts.has(o.material?.name)){
    // Three exports have a solid painted cabin shell behind their baked
    // windshield. Open only its measured glass-height band from inside;
    // the actual model's dashboard, bonnet, pillars and rest remain intact.
    const original=o.material,m=original.clone(),f=state.fit,d=carRoot.userData,
          space=inv.clone().multiply(o.matrixWorld),y0=f.wheelY+.10*(f.scale||1),y1=f.roof-.034,
          z0=f.z+.28*(f.scale||1),z1=f.z+(d.len||4.0)*.39,
          width=(d.width||1.65)*.405,compile=original.onBeforeCompile;
    m.onBeforeCompile=shader=>{
     compile.call(original,shader);
     shader.uniforms.gtSeatWindowSpace={value:space};shader.uniforms.gtSeatWindowBounds={value:new T.Vector4(y0,y1,z0,z1)};shader.uniforms.gtSeatWindowHalfWidth={value:width};
     shader.vertexShader='uniform mat4 gtSeatWindowSpace; varying vec3 gtSeatWindowP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngtSeatWindowP=(gtSeatWindowSpace*vec4(position,1.)).xyz;');
     shader.fragmentShader='varying vec3 gtSeatWindowP; uniform vec4 gtSeatWindowBounds; uniform float gtSeatWindowHalfWidth;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(abs(gtSeatWindowP.x)<gtSeatWindowHalfWidth && gtSeatWindowP.y>gtSeatWindowBounds.x && gtSeatWindowP.y<gtSeatWindowBounds.y && gtSeatWindowP.z>gtSeatWindowBounds.z && gtSeatWindowP.z<gtSeatWindowBounds.w)discard;');
    };
    m.customProgramCacheKey=()=>original.customProgramCacheKey()+'-gt97-driver-seat-window';
    o.material=m;state.cuts.push({o,original,m});
   }
   // Identified standalone redundant steering rim in the Mehran export.
   if(o.name==='Material3015'&&o.material?.name==='Color_M04'){
    state.panes.set(o,o.visible);o.visible=false;
   }
   for(const m of mats){
    if(m?.name==='Window_Glass'||state.id==='alto2000'&&m?.name==='Glass'){if(!state.panes.has(o)){state.panes.set(o,o.visible);o.visible=false;}continue;}
    if(!m?.userData?.gtGlass)continue;
    if(m.userData.gtDriverAtlas){
     // Shader-separated atlas pane only: opaque body/window frame pass stays.
     if(!state.panes.has(o)){state.panes.set(o,o.visible);o.visible=false;}
    }else if(m.transparent&&!state.glass.has(m)){
     state.glass.set(m,m.opacity);m.opacity=Math.min(.105,m.opacity);
    }
   }
  });
  if(!state.extra&&p?.car)state.extra=fillInterior(carRoot,state,p.car);
  if(state.extra)state.extra.group.visible=true;
 }else{
  if(a){a.cockpitGrip=false;a.cockpitGripOK=true;a.cockpitContactOK=true;a.group.visible=state.avatarVisible??true;
   for(const [hand,q] of state.handRest||[])hand.quaternion.copy(q);
   state.handRest?.clear();
  }
  for(const [o,visible] of state.heads)o.visible=visible;
  for(const [o,visible] of state.panes)o.visible=visible;
  for(const [m,opacity] of state.glass)m.opacity=opacity;
  for(const {o,original,m} of state.cuts){o.material=original;m.dispose();}
  state.cuts.length=0;
  if(state.extra)state.extra.group.visible=false;
  state.heads.clear();state.panes.clear();state.glass.clear();
 }
 return state;
}
function cameraEye(carRoot){
 const T=root.THREE,q=carRoot.userData.driverSeatView||setup(carRoot);
 q.parent.updateWorldMatrix(true,true);
 return {eye:q.parent.localToWorld(q.eye.clone()),forward:new T.Vector3(0,0,1).applyQuaternion(q.parent.getWorldQuaternion(new T.Quaternion())),fit:q.fit,gaze:q.gaze??.124};
}
// Only augment missing visible details: the actual car and actual RHD wheel
// are always rendered. Specific poor/baked/incomplete cabins get a modest
// instrument binnacle and, for those with exposed engine/body mesh, fascia.
const needPod=new Set(['merc70','w123','mehran','swift','margalla','starlet','potohar','alto2000','bolan','pajero','civic95','civic96','accord','accord03','cultus2000','baleno99','e30','e46','w210','city03','corolla02','lancer03','civic01']);
const needFascia=new Set(['starlet','accord','cultus2000','civic95']);
function fillInterior(carRoot,state,car){
 if(!needPod.has(car.id)&&!needFascia.has(car.id))return null;
 const T=root.THREE,f=state.fit,s=f.scale||1,d=carRoot.userData,g=new T.Group();
 g.name='Driver-seat missing dashboard details';state.parent.add(g);
 const m=new T.MeshStandardMaterial({color:0x202429,roughness:.86,metalness:.06,emissive:0x11171a,emissiveIntensity:.12});
 const trim=new T.MeshStandardMaterial({color:0x34393e,roughness:.72,metalness:.09});
 const mesh=(geo,ma,x,y,z)=>{const o=new T.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=false;g.add(o);return o;};
 const wid=.30*s,hei=.115*s,zy=f.wheelZ+.089*s,yy=f.wheelY+.096*s;
 if(needFascia.has(car.id)){
  const w=(d.width||1.6)*.77,shape=new T.Shape();
  shape.moveTo(-w*.5,-.115*s);shape.lineTo(w*.5,-.115*s);shape.lineTo(w*.49,.048*s);shape.quadraticCurveTo(0,.075*s,-w*.49,.048*s);shape.closePath();
  mesh(new T.ExtrudeGeometry(shape,{depth:.074*s,bevelEnabled:true,bevelSize:.012*s,bevelThickness:.008*s,bevelSegments:2}),m,0,f.wheelY+.015*s,zy+.04*s);
 }
 const pod=new T.Shape();pod.moveTo(-wid*.55,-hei*.58);pod.lineTo(wid*.55,-hei*.58);pod.lineTo(wid*.55,hei*.12);
 pod.quadraticCurveTo(wid*.48,hei*.62,wid*.24,hei*.61);pod.lineTo(-wid*.24,hei*.61);pod.quadraticCurveTo(-wid*.48,hei*.62,-wid*.55,hei*.12);pod.closePath();
 mesh(new T.ExtrudeGeometry(pod,{depth:.042*s,bevelEnabled:true,bevelSize:.007*s,bevelThickness:.004*s,bevelSegments:2}),m,f.x,yy,zy);
 const cv=document.createElement('canvas');cv.width=384;cv.height=144;const ctx=cv.getContext('2d'),texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace;texture._nfsOwned=true;
 const panel=mesh(new T.PlaneGeometry(wid*.98,hei*.91),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}),f.x,yy-.004*s,zy-.006*s);panel.rotation.y=Math.PI;
 return {group:g,cv,ctx,texture,last:-Infinity,car};
}
function updateGauges(carRoot,p,time){
 const q=carRoot?.userData?.driverSeatView?.extra;if(!q||!q.group.visible||time>=q.last&&time-q.last<.075)return;q.last=time;
 const ctx=q.ctx,top=Math.max(120,Math.ceil((p.eff?.topSpeed||q.car.topSpeed||180)/20)*20);
 ctx.fillStyle='#101619';ctx.fillRect(0,0,384,144);
 const old=q.car.dims?.[0]<3.6||q.car.id==='bolan';
 function dial(cx,max,val,unit,step){
  const cy=68,r=61;ctx.strokeStyle='#75817c';ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#c5d5ca';ctx.fillStyle='#c5d5ca';ctx.font='11px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<=max;i+=step){const a=Math.PI*.75+Math.PI*1.5*i/max;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*(r-3),cy+Math.sin(a)*(r-3));ctx.lineTo(cx+Math.cos(a)*(r-9),cy+Math.sin(a)*(r-9));ctx.stroke();if(i%(step*2)===0)ctx.fillText(String(i),cx+Math.cos(a)*(r-17),cy+Math.sin(a)*(r-17));}
  ctx.fillStyle='#8aa893';ctx.fillText(unit,cx,cy+31);const a=Math.PI*.75+Math.PI*1.5*Math.max(0,Math.min(1,val/max));ctx.strokeStyle='#ff724e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*(r-14),cy+Math.sin(a)*(r-14));ctx.stroke();
 }
 dial(old?108:96,top,p.speed||0,'km/h',20);
 if(!old)dial(288,8,(p.rpm||.15)*8,'rpm x1000',1);
 else{ctx.fillStyle='#9bad9d';ctx.font='15px monospace';ctx.textAlign='center';ctx.fillText('FUEL    TEMP',270,48);ctx.fillRect(229,63,81,4);ctx.fillStyle='#bed4bb';ctx.fillRect(229,63,55,4);}
 ctx.fillStyle='#8ba993';ctx.font='13px monospace';ctx.textAlign='center';ctx.fillText(String(p.gear||1)+'  '+Math.round(p.speed||0),192,135);q.texture.needsUpdate=true;
}
root.GTDriverCockpit={setActive,cameraEye,setup,updateGauges};
})(window);
