/* Actual live player model's right-hand driver seat. No substitute cockpit,
 * wheel, body or 2-D hood. Only hide the avatar head and the local glazing
 * that would obscure a camera physically located behind the windshield. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Limited natural head turn: mouse wheel accumulates a small offset;
// right stick is independent of throttle/steer and auto-centers on release.
let currentSeat=null;
const LOOK_LIMIT=Math.PI*29/180,look={owner:null,active:false,yaw:0,target:0,wheel:0,mode:'wheel',hint:null,timer:0};
function canLook(){const g=root.NFS_GAME,r=g?.race;return !!(look.active&&g?.screen==='race'&&g.save?.settings?.camera==='hood'&&r&&!r.loading&&!r.cameraShot);}
function showLookHint(){
 if(root.NFSPlatform?.isTouch?.())return;
 const hud=document.getElementById('hud');if(!hud)return;
 if(!look.hint){const e=document.createElement('div');e.id='cabinLookHint';e.setAttribute('role','status');e.textContent='Mouse wheel / Right stick to look';
  Object.assign(e.style,{position:'absolute',top:'clamp(69px,9.3vh,103px)',left:'50%',transform:'translateX(-50%)',
   background:'rgba(10,18,27,.72)',border:'1px solid rgba(210,220,228,.18)',borderRadius:'5px',color:'#d6e0e6',
   padding:'6px 10px',font:'600 11px system-ui',letterSpacing:'.035em',whiteSpace:'nowrap',pointerEvents:'none',
   zIndex:'9',opacity:'0',transition:'opacity .35s ease'});
  hud.appendChild(e);look.hint=e;
 }
 clearTimeout(look.timer);look.hint.style.display='block';requestAnimationFrame(()=>{if(canLook())look.hint.style.opacity='1';});
 look.timer=setTimeout(()=>{if(look.hint)look.hint.style.opacity='0';},2750);
}
function clearLookHint(){clearTimeout(look.timer);if(look.hint){look.hint.style.opacity='0';look.hint.style.display='none';}}
function leaveLook(){look.owner=null;look.active=false;look.yaw=look.target=look.wheel=0;look.mode='wheel';clearLookHint();
 const out=document.getElementById('rearView');if(out)out.style.visibility='';
}
function lookStep(delta,mode=0){
 if(!Number.isFinite(delta)||delta===0)return look.target;
 const n=mode===1?delta*28:mode===2?delta*180:delta;
 const step=Math.sign(n)*clamp(Math.abs(n)*.00135,.025,.112);
 look.mode='wheel';look.wheel=clamp(look.yaw+step+((look.target-look.yaw)*.80),-LOOK_LIMIT,LOOK_LIMIT);look.target=look.wheel;return look.target;
}
function advanceLook(race,dt,stickOverride){
 if(!race||race.loading||race.cameraShot||root.NFS_GAME?.screen!=='race'){if(look.active)leaveLook();return 0;}
 if(!look.active||look.owner!==race){look.owner=race;look.active=true;look.yaw=look.target=look.wheel=0;look.mode='wheel';showLookHint();}
 const stick=Number(stickOverride??root.NFSPlatform?.getLookX?.()??0)||0;
 if(Math.abs(stick)>.008){look.mode='stick';look.wheel=0;look.target=clamp(stick,-1,1)*LOOK_LIMIT;}
 else if(look.mode==='stick'){look.target=0;look.wheel=0;}
 const k=1-Math.exp(-Math.min(.05,Math.max(0,dt||0))*10);
 look.yaw=clamp(look.yaw+(look.target-look.yaw)*k,-LOOK_LIMIT,LOOK_LIMIT);
 return look.yaw;
}
root.addEventListener('wheel',e=>{
 if(!canLook()||e.ctrlKey||e.metaKey||e.target?.closest?.('button,input,select,textarea,[role=dialog],#songPanel,#musicPanel,.song-panel,.music-panel'))return;
 const delta=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX;if(!delta)return;
 e.preventDefault();lookStep(delta,e.deltaMode);
},{passive:false});
root.addEventListener('mousedown',e=>{if(e.button===1&&canLook()){e.preventDefault();look.target=look.wheel=0;look.mode='wheel';}},{passive:false});
root.addEventListener('blur',leaveLook);
document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveLook();});

function setup(carRoot){
 const T=root.THREE,d=carRoot.userData,a=d.driver,parent=a?.parent||d.sprungBody||carRoot;
 const h=d.hgt||1.42,w=d.width||1.65,l=d.len||4.1,
       f=a?.fit?{...a.fit,z:a.fit.viewZ??a.fit.z,scale:a.fit.viewScale??a.fit.scale}:{x:-w*.20,z:0,roof:h,wheelY:h*.61,scale:1};
 const scale=f.scale||1;
 // Real right-hand seat reference, forward of the head, just above wheel.
 // Leave clearance below roof and between eye and steering rim.
 const eye=new T.Vector3(f.x,Math.min(f.roof-.115,f.wheelY+.338*scale),f.z-.065*scale);
 const state={parent,eye,fit:f,mirrorAnchor:d.cabinMirrorAnchor,active:false,heads:new Map(),glass:new Map(),panes:new Map(),cuts:[],extra:null};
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
  currentSeat=state;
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
  stopWipers(state);if(state.mirror)state.mirror.group.visible=false;if(currentSeat===state)currentSeat=null;leaveLook();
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
// Measure an actual front-glass plane rather than putting wipers over
// screen-fixed pixels. Original glass/roof/doors remain part of the car.
function glassIntersection(carRoot,q,x,y){
 const T=root.THREE,ray=new T.Raycaster(),meshes=[];
 carRoot.traverse(o=>{if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];
  if(mats.some(m=>m?.userData?.gtGlass||/window.?glass|windscreen|windshield|^glass$/i.test(m?.name||'')))meshes.push(o);});
 if(!meshes.length)return null;
 q.parent.updateWorldMatrix(true,true);
 const a=q.parent.localToWorld(new T.Vector3(x,y,q.fit.z-.09)),b=q.parent.localToWorld(new T.Vector3(x,y,q.fit.z+2.6));
 ray.set(a,b.sub(a).normalize());const hit=ray.intersectObjects(meshes,false).find(h=>h.distance>.28&&h.distance<2.25);
 return hit?q.parent.worldToLocal(hit.point.clone()):null;
}
function createWipers(carRoot,q){
 const T=root.THREE,f=q.fit,d=carRoot.userData,s=f.scale||1,half=(d.width||1.65)*.5,g=new T.Group();
 g.name='Weather-driven windshield wipers';q.parent.add(g);
 const m=new T.MeshStandardMaterial({color:0x171b20,roughness:.82,metalness:.10}),rubber=new T.MeshStandardMaterial({color:0x0b0c10,roughness:.98});
 const pivots=[],original=new Map();
 carRoot.traverse(o=>{if(!o.isMesh||!(/wiper|essuie.glace|scheibenwisch|limpiaparabrisas/i.test(o.name+' '+(o.material?.name||''))))return;
  const bb=new T.Box3().setFromObject(o,true),sz=bb.getSize(new T.Vector3());if(sz.y<.40&&sz.z<.8&&sz.x<2.0)original.set(o,o.visible);
 });
 for(const side of [-1,1]){
  const x=side*half*.48,y=Math.max(f.wheelY+.12*s,q.eye.y-.24*s);
  const hit=glassIntersection(carRoot,q,x,y),above=glassIntersection(carRoot,q,x,y+.13*s);
  const z=hit?hit.z-.018:Math.min((d.len||4.1)*.43,f.wheelZ+.45*s);
  const slope=hit&&above?clamp((above.z-hit.z)/(.13*s),-.80,.05):['bolan','potohar'].includes(q.id)?-.13:-.50;
  const mount=new T.Group(),pivot=new T.Group();
  mount.position.set(x,y+.006,z);mount.rotation.x=Math.atan(slope);g.add(mount);mount.add(pivot);
  const len=clamp(f.roof-y-.085,.25,.49),arm=len*.62,blade=len*.56;
  const bar=new T.Mesh(new T.BoxGeometry(arm,.010*s,.008*s),m);bar.position.set(arm*.5,0,0);pivot.add(bar);
  const end=new T.Mesh(new T.BoxGeometry(blade,.014*s,.010*s),rubber);end.position.set(arm*.86,0,0);pivot.add(end);
  const cap=new T.Mesh(new T.CylinderGeometry(.013*s,.013*s,.009*s,8),m);cap.rotation.x=Math.PI/2;pivot.add(cap);
  pivots.push(pivot);
 }
 g.visible=false;return {group:g,pivots,original,rain:false,phase:0,age:0};
}
function stopWipers(q){const w=q?.wipers;if(!w)return;w.group.visible=false;w.rain=false;w.phase=0;w.age=0;for(const [o,visible] of w.original)o.visible=visible;}
function updateWipers(carRoot,race,rain,dt){
 const q=carRoot?.userData?.driverSeatView,wet=!!(q?.active&&(race.stage?.weather==='rain'||rain>.16));if(!q)return 0;
 if(!wet){stopWipers(q);return 0;}
 if(!q.wipers)q.wipers=createWipers(carRoot,q);
 const w=q.wipers;w.rain=true;w.group.visible=true;
 for(const o of w.original.keys())o.visible=false;
 // Heavy rain: continuous; light showers leave an intermittent pause.
 w.age+=(Math.max(0,Math.min(.05,Number(dt)||0)));
 const period=rain>.65?1.16:rain>.35?1.75:2.3,t=(w.age/period)%1,sweep=t>.79?0:Math.pow(Math.sin(Math.PI*t/.79),2);
 w.phase=sweep;
 for(const pivot of w.pivots)pivot.rotation.z=.045+sweep*1.37;
 return sweep;
}
// One live rear-scene render feeds both the original HUD canvas and this
// small physical in-car mirror. The HUD copy is hidden only when the
// actual mirror is safely visible; portrait/occluded views use the HUD.
function createMirror(q,out){
 const T=root.THREE,f=q.fit,s=f.scale||1,group=new T.Group(),frameMat=new T.MeshStandardMaterial({color:0x191d22,roughness:.86});
 const a=q.mirrorAnchor, w=clamp(a?.[3]||.25,.20,.285)*s,h=.065*s,frame=new T.Mesh(new T.BoxGeometry(w+.014,h+.013,.018),frameMat);
 const texture=new T.CanvasTexture(out);texture.colorSpace=T.SRGBColorSpace;texture._nfsOwned=true;
 const surface=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.FrontSide,toneMapped:false,fog:false}));surface.position.z=.010;
 group.add(frame,surface);group.name='Live cabin rear-view mirror';
 // Center of actual windshield, mesh-facing the measured eye, with enough
 // setback to sit on the interior side of the roof-mounted glass.
 group.position.set(clamp(a?.[0]||0,-.045,.045),Math.min(f.roof-.105*s,Math.max(f.roof-.155*s,a?.[1]||f.roof-.115*s)),Math.max(f.z+.52*s,a?.[2]||0));
 // The rear-facing normal is nearly opposite +Z; use an explicit cabin-up
 // reference to avoid rolling the rectangular mirror diagonally.
 group.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(q.eye,group.position,new T.Vector3(0,1,0)));
 // One slim mount for the replacement housing rather than a floating screen.
 const localUp=q.eye.clone().set(0,Math.max(.045,f.roof-.020-group.position.y),.035).applyQuaternion(group.quaternion.clone().invert());
 const mountEnd=new T.Vector3(0,h*.25,-.012),mountTop=localUp,delta=mountTop.clone().sub(mountEnd);
 const stem=new T.Mesh(new T.CylinderGeometry(.009*s,.012*s,delta.length(),8),frameMat);stem.position.copy(mountEnd).addScaledVector(delta,.5);stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());group.add(stem);
 const mount=new T.Mesh(new T.BoxGeometry(.045*s,.014*s,.035*s),frameMat);mount.position.copy(mountTop);group.add(mount);
 q.parent.add(group);group.visible=false;return {group,surface,texture,w};
}
function updateMirror(carRoot,camera,enabled,out){
 const q=carRoot?.userData?.driverSeatView;
 if(!out)return false;
 if(!q?.active||!enabled||out.dataset?.fallback==='1'||!camera){if(q?.mirror)q.mirror.group.visible=false;out.style.visibility='';return false;}
 if(!q.mirror)q.mirror=createMirror(q,out);
 const m=q.mirror,T=root.THREE,center=m.group.getWorldPosition(new T.Vector3()).project(camera),
  a=m.surface.localToWorld(new T.Vector3(-m.w*.5,0,0)).project(camera),b=m.surface.localToWorld(new T.Vector3(m.w*.5,0,0)).project(camera);
 const pretty=Number.isFinite(center.x)&&center.z>-1&&center.z<1&&Math.abs(center.x)<.82&&center.y<.84&&center.y>-.70&&Math.abs(a.x-b.x)>.12&&Math.abs(a.x)<.99&&Math.abs(b.x)<.99;
 m.group.visible=pretty;out.style.visibility=pretty?'hidden':'';return pretty;
}
function refreshMirror(carRoot){const m=carRoot?.userData?.driverSeatView?.mirror;if(m?.group.visible)m.texture.needsUpdate=true;}
root.GTDriverCockpit={setActive,cameraEye,setup,updateGauges,advanceLook,leaveLook,lookStep,lookState:()=>({active:look.active,yaw:look.yaw,target:look.target,mode:look.mode}),updateWipers,updateMirror,refreshMirror,viewStatus:()=>({active:!!currentSeat?.active,mirror:!!currentSeat?.mirror?.group.visible,wipers:!!currentSeat?.wipers?.group.visible,wiperPhase:currentSeat?.wipers?.phase||0})};
})(window);
