/* Isolated Margalla art-direction experiment: 480 actual route metres.
 * Enabled only with ?visual-benchmark. No physics or normal-stage changes.
 * Baked multi-view foliage is derived from CC0 Poly Haven Tree Small 02.
 */
(function(root){
 'use strict';
 const enabled=typeof location!=='undefined'&&new URLSearchParams(location.search).has('visual-benchmark');
 const start=2000,end=2200, ratio=4.556740965694189/4.966847652606666;
 const anchors=[[0.4699934768427919, 0.958904109589041], [0.5891916302875208, 0.958904109589041], [0.655081869751542, 0.958904109589041], [0.6300670953312832, 0.958904109589041], [0.5297965311100984, 0.958904109589041], [0.4108671722113503, 0.958904109589041], [0.3452004616388178, 0.958904109589041], [0.3699329046687168, 0.958904109589041]];
 let assets=null,job=null,facadeMat=null,groveMat=null;
 const contains=(id,n)=>enabled&&id==='islamabad'&&n>=start&&n<end;
 function load(T,id){
  if(!enabled||id!=='islamabad'||!T?.TextureLoader)return Promise.resolve();
  if(job)return job;
  const loader=new T.TextureLoader(),ready={};
  const small=root.NFSPlatform?.get?.('quality')==='low'||(root.navigator?.deviceMemory||8)<=4||/Android|iPhone|iPad/i.test(root.navigator?.userAgent||'');
  const files={tree:small?'margalla-tree-albedo-low.webp':'margalla-tree-albedo.webp',normal:small?'margalla-tree-normal-low.webp':'margalla-tree-normal.webp',facade:'margalla-facade.jpg',canopy:'margalla-canopy.webp'};
  job=Promise.all(Object.entries(files).map(async([key,file])=>{
   try{
    const t=await loader.loadAsync('./assets/benchmark/'+file);
    t.wrapS=t.wrapT=key==='canopy'?T.RepeatWrapping:T.ClampToEdgeWrapping;t.anisotropy=8;
    if(key!=='normal')t.colorSpace=T.SRGBColorSpace;
    t._nfsShared=true;ready[key]=t;
   }catch(e){console.warn('Benchmark asset unavailable:',file);}
  })).then(()=>assets=ready);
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
 function install(T,batch,pools){
  if(!enabled||!assets?.tree||pools.benchTree0)return false;
  for(let i=0;i<8;i++){
   const a=anchors[i],g=new T.PlaneGeometry(1,1);
   g.translate(.5-a[0],a[1]-.5,0);
   const mat=new T.MeshStandardMaterial({ map:tile(assets.tree,T,i),
    normalMap:assets.normal?tile(assets.normal,T,i):null,alphaTest:.37,
    side:T.DoubleSide,roughness:.94,metalness:0,envMapIntensity:.14});
   if(mat.normalScale)mat.normalScale.set(.82,.82);
   mat.alphaToCoverage=true;
   batch('benchTree'+i,g,200,mat);
   const m=pools['benchTree'+i];m.castShadow=true;m.receiveShadow=true;
  }
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  root.GTLighting?.foliage(m);
  batch('benchTurf',grass(T),720,m);
  return true;
 }
 function tree(put,eye,frame,x,y,z,h,seed,wide=1){
  const px=frame.x+x*Math.cos(frame.yaw)+z*Math.sin(frame.yaw);
  const pz=frame.z-x*Math.sin(frame.yaw)+z*Math.cos(frame.yaw);
  const az=Math.atan2((eye?.x||0)-px,(eye?.z??-9)-pz);
  const phase=seed*2.39996323;
  const i=((Math.round((az-phase)*4/Math.PI)%8)+8)%8;
  const size=h/ratio,variation=.91+((seed>>>5)%19)*.009;
  const col=new root.THREE.Color().setScalar(variation);
  put('benchTree'+i,x,y,z,size*wide,size,1,col,az-frame.yaw);
 }
 function groveMaterial(T){
  if(!assets?.tree)return null;
  if(!groveMat){groveMat=new T.MeshLambertMaterial({map:assets.tree,vertexColors:true,alphaTest:.38,side:T.DoubleSide});
   groveMat.alphaToCoverage=true;
  }
  return groveMat;
 }
 function facade(T){
  if(!assets?.facade)return null;
  if(facadeMat)return facadeMat;
  const im=assets.facade.image,half=im.width*.5, scale=(root.navigator?.deviceMemory||8)<=4||/Android|iPhone/i.test(root.navigator?.userAgent||'')?1:2;
  function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  const colour=canvas(512*scale,1024*scale),ctx=colour.getContext('2d');
  ctx.scale(scale,scale);
  const finish=canvas(256,512),f=finish.getContext('2d'),lit=canvas(256,512),l=lit.getContext('2d');
  f.fillStyle='rgb(0,232,5)';f.fillRect(0,0,256,512);l.fillStyle='black';l.fillRect(0,0,256,512);
  // The source is a generated representative facade artwork, not a map photo.
  // Every window and balcony is placed before baking the roughness/light masks.
  const windows=[
   [[.235,.235,.53,.46]],[[.212,.225,.58,.52]],
   [[.25,.25,.50,.48]],[[.175,.25,.27,.41],[.56,.25,.27,.41]]
  ];
  for(let row=0;row<8;row++)for(let col=0;col<4;col++){
   let variant=(row*3+col*7+((row+col)%3))%4;
   if(row%3===1&&variant===2)variant=0;
   const x=col*128,y=row*128;ctx.drawImage(im,(variant%2)*half,Math.floor(variant/2)*half,half,half,x,y,128,128);
   const shade=.10+.04*Math.sin(row*13+col);
   ctx.fillStyle='rgba(52,48,38,'+shade+')';ctx.fillRect(x,y,128,4);
   for(const [wx,wy,ww,wh] of windows[variant]){
    f.fillStyle='rgb(0,105,45)';f.fillRect((x+wx*128)*.5,(y+wy*128)*.5,ww*64,wh*64);
    if((row*11+col*7)%5===1){l.fillStyle='rgb(88,53,26)';l.fillRect((x+wx*128)*.5,(y+wy*128)*.5,ww*64,wh*64);}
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
  root.GTBenchmark={enabled,start,end,ratio,anchors,contains,load,install,tree,groveMaterial,facade,setNight,startDrive,
    canopy:()=>assets?.canopy,phaseOverride};
})(window);
