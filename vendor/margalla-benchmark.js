/* Regional photo-material and relightable foliage system for GT '97.
 * Optional ?visual-benchmark retains the repeatable 480m Margalla test drive.
 * All scenery assets are visual only; original route and collision stay intact.
 */
(function(root){
 'use strict';
 const enabled=typeof location!=='undefined'&&new URLSearchParams(location.search).has('visual-benchmark');
 const start=2000,end=2200, ratio=4.556740965694189/4.966847652606666;
 const anchors=[[0.4699934768427919, 0.958904109589041], [0.5891916302875208, 0.958904109589041], [0.655081869751542, 0.958904109589041], [0.6300670953312832, 0.958904109589041], [0.5297965311100984, 0.958904109589041], [0.4108671722113503, 0.958904109589041], [0.3452004616388178, 0.958904109589041], [0.3699329046687168, 0.958904109589041]];
 const rollout=true;
 const cities=new Set(['karachi','lahore','islamabad','peshawar','quetta','murree']);
 const speciesByCity={karachi:['broad','palm'],lahore:['broad'],islamabad:['broad','pine'],peshawar:['broad','dry'],quetta:['dry','broad'],murree:['pine','broad']};
 const speciesPrefix={broad:'margalla-tree',pine:'murree-pine',dry:'dry-broadleaf',palm:'karachi-palm'};
 let assets=null,job=null,jobKey='',generation=0,facadeMat=null,groveMat=null;
 const installed=new WeakMap();
 const contains=(id,n)=>enabled&&id==='islamabad'&&n>=start&&n<end;
 const active=(id,n)=>rollout&&cities.has(id)&&assets?.city===id;
 const meta=()=>Object.assign({broad:{ratio,anchors}},root.GTRegionalTreeMeta||{});
 function freePack(pack){
  if(!pack)return;
  for(const value of Object.values(pack.trees||{}))for(const t of [value.albedo,value.normal])t?.dispose();
  for(const t of [pack.facade,pack.regional,pack.canopy])t?.dispose();
 }
 function freeMaterials(){
  if(facadeMat){facadeMat.map?.dispose();facadeMat.roughnessMap?.dispose();facadeMat.emissiveMap?.dispose();facadeMat.dispose();facadeMat=null;}
  if(groveMat){groveMat.dispose();groveMat=null;}
 }
 function load(T,id){
  if(!cities.has(id)||!T?.TextureLoader||+T.REVISION<187)return Promise.resolve();
  const small=root.NFSPlatform?.get?.('quality')==='low'||(root.navigator?.deviceMemory||8)<=4||/Android|iPhone|iPad/i.test(root.navigator?.userAgent||'');
  const key=id+'|'+(small?'low':'full');
  if(job&&jobKey===key)return job;
  jobKey=key;const token=++generation,loader=new T.TextureLoader(),ready={city:id,token,trees:{},small};
  async function map(file,kind){
   try{
    const t=await loader.loadAsync('./assets/benchmark/'+file);
    t.wrapS=t.wrapT=kind==='canopy'?T.RepeatWrapping:T.ClampToEdgeWrapping;
    t.anisotropy=small?2:8;
    if(kind!=='normal')t.colorSpace=T.SRGBColorSpace;
    t._nfsShared=true;return t;
   }catch(e){console.warn('Regional scenery fallback:',file);return null;}
  }
  const jobs=speciesByCity[id].map(async kind=>{
   const m=meta()[kind];
   // Missing optional botanical source must keep the original native tree.
   if(!m)return;
   const prefix=speciesPrefix[kind],suffix=small?'-low':'';
   const mapLod=(stem,kind)=>map(prefix+'-'+stem+suffix+'.webp',kind).then(t=>t||(!small?map(prefix+'-'+stem+'-low.webp',kind):null));
   const [albedo,normal]=await Promise.all([mapLod('albedo','albedo'),mapLod('normal','normal')]);
   if(!albedo){normal?.dispose();return;}
   ready.trees[kind]={albedo,normal,ratio:m.ratio||m.size?.[1]/m.extent||ratio,anchors:m.anchors||anchors};
  });
  jobs.push(map(id==='islamabad'?'margalla-facade.jpg':'regional-facades.jpg','facade').then(t=>{if(id==='islamabad')ready.facade=t;else ready.regional=t}));
  if(id==='islamabad'||id==='murree'){
   const canopyFile=id==='murree'&&root.GTRegionalTreeMeta?.pine?.canopy?'murree-canopy.webp':'margalla-canopy.webp';
   jobs.push(map(canopyFile,'canopy').then(t=>ready.canopy=t));
  }
  job=Promise.all(jobs).then(()=>{
    if(token!==generation){freePack(ready);return null;}
    freeMaterials();freePack(assets);assets=ready;return assets;
  });
  return job;
 }
 function tile(base,T,i){
  const a=base.clone();a.repeat.set(.25,.5);a.offset.set((i%4)*.25,i<4?.5:0);a.needsUpdate=true;
  a._nfsShared=true;return a;
 }
 function grass(T){
  const p=[],n=[],col=[];let state=9703;
  function rnd(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
  for(let i=0;i<26;i++){
   const a=rnd()*Math.PI*2,c=Math.cos(a),s=Math.sin(a),h=.13+rnd()*.40,w=.006+rnd()*.012,
    bend=.07+rnd()*.24,rx=(rnd()-.5)*.62,rz=(rnd()-.5)*.62;
   const c0=.61+rnd()*.34;
   function v(t,side){
    const width=w*(1-t)*side;
    p.push(rx+c*bend*t*t-s*width,h*t,rz+s*bend*t*t+c*width);
    n.push(-c*.33,.92,-s*.33);
    const l=c0*(.30+.70*Math.sqrt(t));
    col.push(l*.93,l,l*(.72+.11*t));
   }
   for(let k=0;k<2;k++){
    const u=k*.5,t=(k+1)*.5;v(u,-1);v(u,1);v(t,-1);
    if(k===0){v(u,1);v(t,1);v(t,-1);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return g;
 }
 function install(T,batch,pools,scene,id){
  if(!active(id,0))return false;
  if(installed.get(scene)===assets.token)return true;
  // Batches remain stable within a city and are explicitly reclaimed when
  // advancing to another circuit, rather than retaining all texture copies.
  for(const k of Object.keys(pools))if(/^benchTree|^regionTree|^benchTurf/.test(k)){
    const m=pools[k];scene.remove(m);m.geometry.dispose();
    m.material.map?.dispose();m.material.normalMap?.dispose();m.material.dispose();m.dispose?.();delete pools[k];
  }
  for(const [kind,tree] of Object.entries(assets.trees))for(let i=0;i<8;i++){
    const a=tree.anchors[i],g=new T.PlaneGeometry(1,1);
    g.translate(.5-a[0],a[1]-.5,0);
    const mat=new T.MeshStandardMaterial({map:tile(tree.albedo,T,i),
      normalMap:tree.normal?tile(tree.normal,T,i):null,alphaTest:.37,
      side:T.DoubleSide,roughness:.94,metalness:0,envMapIntensity:.14});
    if(mat.normalScale)mat.normalScale.set(.82,.82);
    mat.alphaToCoverage=true;mat.userData._nfsShared=true;
    const key='regionTree_'+kind+'_'+i;batch(key,g,112,mat);
    const m=pools[key];m.castShadow=!assets.small;m.receiveShadow=true;
  }
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  root.GTLighting?.foliage(m);batch('benchTurf',grass(T),720,m);
  installed.set(scene,assets.token);return true;
 }
 function tree(put,eye,frame,x,y,z,h,seed,wide=1,kind='broad'){
  const model=assets?.trees?.[kind];if(!model)return false;
  const px=frame.x+x*Math.cos(frame.yaw)+z*Math.sin(frame.yaw);
  const pz=frame.z-x*Math.sin(frame.yaw)+z*Math.cos(frame.yaw);
  const az=Math.atan2((eye?.x||0)-px,(eye?.z??-9)-pz);
  const phase=seed*2.39996323;
  const i=((Math.round((az-phase)*4/Math.PI)%8)+8)%8;
  const size=h/model.ratio,variation=.91+((seed>>>5)%19)*.009;
  const col=new root.THREE.Color().setScalar(variation);
  put('regionTree_'+kind+'_'+i,x,y,z,size*wide,size,1,col,az-frame.yaw);
  return true;
 }
 function groveMaterial(T,id){
  const kind=id==='murree'?'pine':id==='quetta'||id==='peshawar'?'dry':'broad';
  const model=assets?.trees?.[kind]||assets?.trees?.broad;if(!model)return null;
  if(!groveMat){groveMat=new T.MeshLambertMaterial({map:model.albedo,vertexColors:true,alphaTest:.38,side:T.DoubleSide});
    groveMat.alphaToCoverage=true;groveMat.userData.ratio=model.ratio;groveMat.userData.anchors=model.anchors;
  }
  return groveMat;
 }
 function facade(T,id){
  const im=assets?.city===id?(assets.facade||assets.regional)?.image:null;
  if(!im)return null;if(facadeMat)return facadeMat;
  const local=id==='islamabad',cols=local?2:3,cell=im.width/cols,scale=assets.small?1:2;
  function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  const colour=canvas(512*scale,1024*scale),ctx=colour.getContext('2d');
  ctx.scale(scale,scale);
  const finish=canvas(256,512),f=finish.getContext('2d'),lit=canvas(256,512),l=lit.getContext('2d');
  f.fillStyle='rgb(0,232,5)';f.fillRect(0,0,256,512);l.fillStyle='black';l.fillRect(0,0,256,512);
  const windows=local?[
   [[.235,.235,.53,.46]],[[.212,.225,.58,.52]],[[.25,.25,.50,.48]],[[.175,.25,.27,.41],[.56,.25,.27,.41]]
  ]:[
   [[.18,.25,.65,.46]],[[.30,.26,.40,.50]],[[.33,.27,.35,.40]],
   [[.33,.25,.34,.17]],[[.24,.22,.51,.52]],[[.18,.29,.25,.45],[.57,.29,.25,.45]]
  ];
  const primary=({karachi:0,lahore:1,peshawar:2,quetta:3,murree:4})[id]||0;
  for(let row=0;row<8;row++)for(let col=0;col<4;col++){
   let variant=local?(row*3+col*7+((row+col)%3))%4:((row*3+col*7)%7<5?primary:5);
   if(local&&row%3===1&&variant===2)variant=0;
   const x=col*128,y=row*128,flip=((row*9+col*5)%3===1);
   ctx.save();ctx.translate(x+(flip?128:0),y);ctx.scale(flip?-1:1,1);
   ctx.drawImage(im,(variant%cols)*cell,Math.floor(variant/cols)*cell,cell,cell,0,0,128,128);ctx.restore();
   const shade=.09+.045*Math.sin(row*13+col);
   ctx.fillStyle='rgba(52,48,38,'+shade+')';ctx.fillRect(x,y,128,3);
   for(const [wx,wy,ww,wh] of windows[variant]){
    const xx=flip?1-wx-ww:wx;
    f.fillStyle='rgb(0,105,45)';f.fillRect((x+xx*128)*.5,(y+wy*128)*.5,ww*64,wh*64);
    if((row*11+col*7)%6===1){l.fillStyle='rgb(88,53,26)';l.fillRect((x+xx*128)*.5,(y+wy*128)*.5,ww*64,wh*64);}
   }
  }
  function tex(c,srgb){let t=new T.CanvasTexture(c);t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;}
  const coating=tex(finish,false);
  facadeMat=new T.MeshStandardMaterial({map:tex(colour,true),vertexColors:true,side:T.DoubleSide,
    roughness:1,roughnessMap:coating,metalness:1,metalnessMap:coating,emissive:0xffffff,emissiveMap:tex(lit,true),emissiveIntensity:0,envMapIntensity:.5});
  facadeMat.userData._nfsShared=true;return facadeMat;
 }
 function setNight(n){if(facadeMat)facadeMat.emissiveIntensity=.02+n*.75;}
 function startDrive(){
  const g=root.NFS_GAME;if(!g)return;
  const car=Math.max(0,g.cars.findIndex(c=>c.id===g.save.carId));
  g.startRace('quick',car,g.stages.findIndex(s=>s.id==='islamabad'),{laps:2});
  const timer=setInterval(()=>{
   const r=g.race;if(!r||!document.querySelector('#raceLoading')?.hidden)return;
   clearInterval(timer);
   const z=(start+5)*200;
   Object.assign(r.player,{z,x:.03,speed:42,lap:0,respawnGhost:0,damage:0});r.countdown=0;r.state='racing';r.startBanner=0;
   r.rivals.forEach((v,i)=>Object.assign(v,{z:z+700+i*950,x:i%2?.52:-.49,speed:40+i*2,lap:0}));
  },120);
  setTimeout(()=>clearInterval(timer),120000);
 }
 if(enabled && typeof document!=='undefined'){
  root.addEventListener('load',()=>{
   const b=document.createElement('button');b.id='benchmarkDrive';b.textContent='MARGALLA 480m · TEST DRIVE';
   Object.assign(b.style,{position:'fixed',zIndex:99999,right:'16px',bottom:'16px',padding:'12px 18px',background:'#ead05a',color:'#14202a',font:'bold 14px sans-serif',border:'1px solid #95812b',borderRadius:'6px',cursor:'pointer'});
   b.onclick=()=>{b.hidden=true;startDrive();};document.body.appendChild(b);
   setInterval(()=>{b.hidden=!!root.NFS_GAME?.race||root.NFS_GAME?.screen!=='mainMenu'},500);
  });
 }
 function phaseOverride(id){
    if(!enabled||id!=='islamabad')return null;
    const p=new URLSearchParams(location.search).get('phase');
    return p==='golden'?.66:p==='day'?.35:p==='night'?.82:null;
  }
  root.GTBenchmark={enabled,rollout,start,end,ratio,anchors,contains,active,load,install,tree,groveMaterial,facade,setNight,startDrive,
    canopy:()=>assets?.canopy,version:id=>assets?.city===id?assets.token:0,phaseOverride};
})(window);
