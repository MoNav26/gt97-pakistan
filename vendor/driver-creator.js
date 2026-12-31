/* Profile-local driver studio, rendered with the same mesh and material
 * builder used inside the cars. No WebGL work while the screen is closed. */
(function(root){
'use strict';
const $=id=>document.getElementById(id);
const defs={
 drivingStyle:['Steering style',[['casual','Relaxed street grip'],['sport','Focused two-hand grip']]],
 body:['Body',[['masculine','Masculine'],['feminine','Feminine']]],
 outfit:['Clothing',[['street','Casual streetwear'],['smart','Smart casual / formal'],['kurta','Long-sleeve kurta style']]],
 hairStyle:['Hair shape',[['natural','Natural'],['tidy','Tidy'],['short','Short']]],
 skin:['Complexion'],hair:['Hair color'],eyes:['Eye color'],shirt:['Top color'],pants:['Trouser color'],shoes:['Footwear color'],
 height:['Height'],faceWidth:['Face width'],jaw:['Jawline'],nose:['Nose bridge'],brow:['Brow height'],
 eyewear:['Eyewear',[['none','None'],['clear','Clear frames'],['aviator','Tinted aviators']]],
 headwear:['Headwear',[['none','None'],['cap','Baseball cap'],['pakol','Pakol cap'],['dupatta','Dupatta / scarf']]],
 facialHair:['Facial hair',[['none','Clean shaven'],['moustache','Moustache'],['stubble','Light stubble']]],
 watch:['Wristwatch',[['none','None'],['steel','Steel bracelet'],['leather','Leather strap']]]
};
const groups={appearance:['body','skin','hairStyle','hair','eyes','height','faceWidth','jaw','nose','brow'],wardrobe:['outfit','shirt','pants','shoes','drivingStyle'],accessories:['eyewear','headwear','facialHair','watch']};
let profile,onChange,active=false,tab='appearance',mode='full',auto=true,yaw=.23,pitch=.04,drag=null,renderID=0,version=0,rebuildTimer=null,actor,renderer,scene,camera,shadowTex;
function setActiveButton(){
 for(const b of document.querySelectorAll('[data-driver-tab]'))b.setAttribute('aria-pressed',String(b.dataset.driverTab===tab));
 for(const [id,flag] of [['driverFull',mode==='full'],['driverFace',mode==='portrait'],['driverRotate',auto]])$(id).setAttribute('aria-pressed',String(flag));
}
function lockState(){
 const D=root.GTDrivers,count=profile.locks.length,max=D.lockKeys.length;
 $('driverLockCount').textContent=count===max?'All '+max+' locked':count+' / '+max+' locked';
 $('driverLockToggle').textContent=count===max?'Unlock all':'Lock all';
 $('driverRandom').setAttribute('aria-disabled',String(count===max));
}
function lockButton(key,label){
 const b=document.createElement('button');b.type='button';b.className='driver-lock';b.id='driverLock_'+key;
 const set=()=>{
  const locked=profile.locks.includes(key);
  b.setAttribute('aria-pressed',String(locked));b.setAttribute('aria-label',(locked?'Unlock ':'Lock ')+label+' for randomizer');
  b.title=locked?'Locked: keep this setting when randomizing':'Unlocked: randomize this setting';
  b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="10" width="12" height="10" rx="2"/><path d="'+(locked?'M9 10V7a3 3 0 016 0v3':'M9 10V7a3 3 0 016 0')+'"/><circle cx="12" cy="15" r="1"/></svg>';
 };
 b.onclick=()=>{
  const locks=new Set(profile.locks);locks.has(key)?locks.delete(key):locks.add(key);
  profile=root.GTDrivers.normalize({...profile,locks:[...locks]});onChange?.(profile);set();lockState();
 };
 set();return b;
}
function field(key){
 const D=root.GTDrivers,[label,opts]=defs[key],wrapper=document.createElement('div'),name=document.createElement('label');
 wrapper.className='driver-control';name.textContent=label;name.htmlFor='driverField_'+key;wrapper.append(name,lockButton(key,label));
 let input;
 if(opts){
  input=document.createElement('select');
  for(const [value,text] of opts)input.add(new Option(text,value));
 }else if(D.colors.includes(key)){
  input=document.createElement('input');input.type='color';input.className='driver-color';
 }else{
  input=document.createElement('input');input.type='range';input.min='0';input.max='100';input.step='1';
 }
 input.id='driverField_'+key;input.value=profile[key];input.setAttribute('aria-label',label);
 wrapper.append(input);
 if(D.sliders.includes(key)){
  const value=document.createElement('output');value.value=profile[key];value.textContent=String(profile[key]);wrapper.append(value);
  input.addEventListener('input',()=>value.textContent=input.value);
 }
 const changed=()=>{profile=D.normalize({...profile,[key]:D.sliders.includes(key)?Number(input.value):input.value});onChange?.(profile);schedule();};
 input.addEventListener('input',changed);
 input.addEventListener('change',changed);
 return wrapper;
}
function fields(){
 const el=$('driverFields');el.replaceChildren(...groups[tab].map(field));
 if(tab==='appearance'){
  const swatch=document.createElement('div');swatch.className='driver-skin-palette';swatch.setAttribute('aria-label','Complexion presets');
  for(const hex of ['#e3b897','#ce9971','#b9815e','#a56843','#89583e','#75452e','#5c3829']){
   const b=document.createElement('button');b.type='button';b.style.background=hex;b.title=hex;b.setAttribute('aria-label','Complexion '+hex);b.onclick=()=>{profile=root.GTDrivers.normalize({...profile,skin:hex});onChange(profile);fields();schedule();};swatch.append(b);
  }
  el.prepend(swatch);
 }
 setActiveButton();lockState();
}
let canvasWired=false;
function prepare(){
 if(renderer)return true;
 const T=root.THREE,canvas=$('driverCanvas');
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(1.5,root.devicePixelRatio||1));
  if(T.SRGBColorSpace)renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  scene=new T.Scene();camera=new T.PerspectiveCamera(36,1,.03,30);
  const sky=new T.HemisphereLight(0xe6f2ff,0x92785e,2.05);scene.add(sky);
  const key=new T.DirectionalLight(0xffe5c0,2.2);key.position.set(-3,5,3);scene.add(key);
  const fill=new T.DirectionalLight(0xbad9ff,1.10);fill.position.set(2,2,-3);scene.add(fill);
  const front=new T.DirectionalLight(0xffffff,.48);front.position.set(2,2.7,4);scene.add(front);
  // Fine concentric stage markings and a feathered contact footprint.
  const floor=new T.Mesh(new T.CircleGeometry(1.25,72),new T.MeshStandardMaterial({color:0x25323f,roughness:.84,metalness:.12}));floor.rotation.x=-Math.PI/2;floor.position.y=-.018;scene.add(floor);
  const ring=new T.Mesh(new T.RingGeometry(1.005,1.015,96),new T.MeshBasicMaterial({color:0xb2884c,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=-.012;scene.add(ring);
  const cv=document.createElement('canvas');cv.width=cv.height=96;let c=cv.getContext('2d'),g=c.createRadialGradient(48,48,5,48,48,46);g.addColorStop(0,'rgba(0,0,0,.4)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,96,96);
  shadowTex=new T.CanvasTexture(cv);const shadow=new T.Mesh(new T.PlaneGeometry(1.25,1.05),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.006;scene.add(shadow);
  if(!canvasWired){canvasWired=true;canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};auto=false;setActiveButton();canvas.setPointerCapture?.(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw+=(e.clientX-drag.x)*.009;pitch=Math.max(-.24,Math.min(.42,pitch+(e.clientY-drag.y)*.005));drag={x:e.clientX,y:e.clientY};});
  const up=()=>drag=null;canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);}
  return true;
 }catch(e){console.warn('Driver preview unavailable',e);renderer?.dispose();renderer=null;$('driverStatus').textContent='3D preview unavailable on this renderer. Character choices are still saved.';return false;}
}
async function rebuild(){
 const token=++version,chosen=root.GTDrivers.normalize(profile);
 $('driverStatus').textContent='Preparing character...';
 await Promise.all([root.GTDrivers.load(root.GTDrivers.modelFor(chosen)),root.GTAnatomy?.preload()]);
 if(!active||token!==version)return;
 if(!prepare())return;
 if(actor)root.GTDrivers.dispose(actor);
 actor=root.GTDrivers.addActor(chosen);
 if(!actor){$('driverStatus').textContent='Character file unavailable. Your choices are saved; try again online.';return;}
 scene.add(actor.group);root.GTDrivers.idlePose(actor,0);$('driverStatus').textContent='Drag to inspect · actual in-game model';
}
function schedule(){clearTimeout(rebuildTimer);rebuildTimer=setTimeout(rebuild,110);}
function draw(now){
 if(!active)return;
 renderID=requestAnimationFrame(draw);
 if(!renderer||!actor)return;
 const canvas=$('driverCanvas'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(w<1||h<1)return;
 if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.updateProjectionMatrix();
 const t=now*.001,ay=auto?Math.sin(t*.28)*.36:yaw,portrait=mode==='portrait',top=actor.actual;
 const radius=portrait?.68:Math.max(2.9,2.55/camera.aspect);
 const lookY=portrait?actor.headOffset.y+.035:top*.50;
 camera.position.set(Math.sin(ay)*radius,lookY+(portrait?.09:.40)+pitch*radius,Math.cos(ay)*radius);
 camera.lookAt(0,lookY,0);
 root.GTDrivers.idlePose(actor,root.NFSPlatform?.reducedMotion?0:t);
 renderer.render(scene,camera);
}
function randomize(){
 if(profile.locks.length===root.GTDrivers.lockKeys.length)return;
 profile=root.GTDrivers.reroll(profile);
 onChange?.(profile);fields();schedule();
}
let wired=false;
function bind(){
 if(wired)return;wired=true;
 for(const b of document.querySelectorAll('[data-driver-tab]'))b.onclick=()=>{tab=b.dataset.driverTab;fields();};
 $('driverFull').onclick=()=>{mode='full';setActiveButton();};
 $('driverFace').onclick=()=>{mode='portrait';setActiveButton();};
 $('driverRotate').onclick=()=>{auto=!auto;setActiveButton();};
 $('driverRandom').onclick=randomize;
 $('driverLockToggle').onclick=()=>{const D=root.GTDrivers;profile=D.normalize({...profile,locks:profile.locks.length===D.lockKeys.length?[]:D.lockKeys});onChange?.(profile);fields();};
 $('driverReset').onclick=()=>{profile=root.GTDrivers.normalize();onChange?.(profile);fields();schedule();};
}
function open(data,name,changed){
 if(active)close();
 active=true;onChange=changed;profile=root.GTDrivers.normalize(data);tab='appearance';mode='full';bind();
 $('driverTagLabel').textContent=String(name||'Driver')+' · Personalized driving avatar';
 fields();prepare();schedule();renderID=requestAnimationFrame(draw);
}
function close(){
 active=false;version++;clearTimeout(rebuildTimer);cancelAnimationFrame(renderID);
 if(actor){root.GTDrivers.dispose(actor);actor=null;}
 if(scene)scene.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});shadowTex?.dispose();shadowTex=null;
 if(renderer){renderer.dispose();renderer.forceContextLoss();renderer=null;const old=$('driverCanvas');old.replaceWith(old.cloneNode(false));canvasWired=false;}scene=null;camera=null;
}
root.GTDriverCreator={open,close};
})(window);
