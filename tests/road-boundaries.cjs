'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window=global.self=global;
if(process.env.GT_WEBGL1)global.THREE=require('../vendor/three.min.js');else require('../vendor/gt-engine.js');
const grad=()=>({addColorStop(){}}),ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
for(const s of ['route-data','street-data','route-geometry','three-shaders','regional-trees','districts','intersections'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const stages=require('./track-catalogue.cjs');
const G=GTRouteGeometry,rail=G.railOffset;
const pathBuf=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)])),behind=10,project=()=>({x:0,y:0,z:0,yaw:0,pitch:0});
let total=0,beams=0,posts=0,gaps=0,decks=0,open=0,sweeps=0,rendered=0,junctionSweeps=0,dockSweeps=0,branchRendered=0,branchCount=0;
const close=(a,b,eps=.006)=>assert.ok(Math.abs(a-b)<=eps,`${a} differs from ${b}`);
for(const stage of stages){
 const route=G.get(stage),N=route.N,track={route,stage,N,segments:Array.from(route.junction,(junction,i)=>({junction,junctionGap:route.gap[i],clearanceLeft:route.left[i],clearanceRight:route.right[i],curve:5.4*Math.tanh(route.turn[i]*17)})),traffic:[]};
 const mod=NFSTracks[stage.id],id=stage.region||stage.id,found=[];let nBeam=0,nOpen=0,nDeck=0;
 for(let n=0;n<N;n++)for(const side of [-1,1]){
  const spec=G.railSpec(track,n,side),seg=track.segments[n],j=(n+1)%N;
  // Independent oracle for the pre-change original district predicates.
  const zone=mod.zones.find(z=>n/N>=z.startFrac&&n/N<z.endFrac)?.id;
  const rural=route.surveySettled?!route.surveySettled[n]:((stage.id==='gwadar'&&zone!=='harbour')||(id==='murree'&&zone!=='mall-road')||(id==='quetta'&&zone!=='jinnah-road')||['margalla','shakarparian','iqbal_park'].includes(zone));
  const water=route.layout!=='authentic'&&side===1&&['clifton','dodarya','hanna-lake'].includes(zone);
  const clearance=side>0?seg.clearanceLeft:seg.clearanceRight;
  const branch=G.branchSpec(track,n,side);assert.equal(!!branch,!!(seg.junction&(side>0?1:2)),'branch closure follows actual side mask');if(branch){branchCount++;assert.equal(branch.beams.length,2);assert.equal(branch.posts.length,2);}
  const expected=!(seg.junctionGap&(side>0?1:2))&&clearance>=12.6&&(water||rural);
  assert.equal(!!spec,!!expected,`${stage.id} ${stage.layout} ${n} ${side} rail eligibility`);total++;
  if(!spec){if(seg.junctionGap&(side>0?1:2))gaps++;nOpen++;continue;}
  posts++;
  const h=route.heading[n],distE=route.east[j]-route.east[n],distN=route.north[j]-route.north[n];
  const turn=-Math.sin(route.turn[n]),stepZ=distE*Math.sin(h)+distN*Math.cos(h),radius=side*turn>0?stepZ/(side*turn):Infinity;
  const edge=Math.min(clearance,radius*.94,water?(id==='karachi'?105:stage.id==='hunza'?65:90):49);
  const grade=Math.atan2(route.elevation[j]-route.elevation[n],Math.hypot(distE,distN));
  const deck=water&&n%36===3&&!mod.landmarkPlacements?.some(l=>Math.abs(l.frac*N-n)<15)&&edge>25&&radius>50&&Math.abs(grade)<.052&&!track.segments[j].junctionGap&&!track.segments[(n+N-1)%N].junctionGap;
  assert.equal(spec.deck,!!deck);assert.equal(spec.beam,!deck);
  if(deck){
   decks++;nDeck++;
   // A compact probe fits exactly between the surviving dock posts. Full
   // cars are only permitted if their real envelope fits the opening.
   const dir=-side,z=(n+.5)*200;
   assert.equal(G.sweepRail(track,{z,x:dir*1.4,heading:0},{z,x:dir*2,heading:0},[.45,.45,.45]),null,'deck opening must retain no invisible beam');dockSweeps++;
  }else{beams++;nBeam++;}
  close(Math.hypot(spec.a[0]-route.east[n],spec.a[1]-route.north[n]),rail);close(Math.hypot(spec.b[0]-route.east[j],spec.b[1]-route.north[j]),rail);
  if(spec.beam&&n%17===0&&[-2,-1,0,1,2].every(d=>G.railSpec(track,n+d,side)?.beam)){
   found.push([n,side]);
  }
 }
 // Sweep representative actual contiguous rails for every stock body, both sides
 // and headings. Safe pose remains wholly outside rail contact, even when end
 // pose has crossed completely beyond a thin beam (no end-state tunnelling).
 for(const side of [-1,1]){
  const r=found.find(q=>q[1]===side);if(!r)continue;
  const n=r[0],start=n*200,dir=-side;
  for(const car of NFS_CARS)for(const heading of [0,dir*.52]){
   const from={z:start,x:0,heading},to={z:start+120,x:dir*2.65,heading};
   const hit=G.sweepRail(track,from,to,car.dims);assert.ok(hit,`${stage.id} ${stage.layout} ${car.id} ${side} swept contact`);
   assert.equal(hit.spec.side,side);assert.ok(hit.fraction>0&&hit.fraction<1);
   assert.ok(!G.railOverlap(track,hit.pose.z,hit.pose.x,hit.pose.heading,car.dims),'contact pose must not overlap');sweeps++;
  }
  // Exact nearest rendered beam centre: district matrices use independently
  // sampled local road frame, while the collision spec uses geographic metres.
  const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x88bbee,.004);scene.add(new THREE.DirectionalLight());
  G.sample(route,n,0,pathBuf,behind);
  const race={stage,track,player:{x:0,z:start,speed:2,car:{}},rivals:[],fx:{rain:0}};
  for(const tier of ['low','high']){
   Districts.update(THREE,scene,race,pathBuf,behind,n,tier,0,project);
   const spec=G.railSpec(track,n,side),sh=Math.sin(route.heading[n]),ch=Math.cos(route.heading[n]);
   const mx=(spec.a[0]+spec.b[0])*.5-route.east[n],mz=(spec.a[1]+spec.b[1])*.5-route.north[n];
   const expected=[sh*mz-ch*mx,sh*mx+ch*mz];
   const m=scene.getObjectByName('District / box'),matrix=new THREE.Matrix4(),pos=new THREE.Vector3(),scale=new THREE.Vector3(),q=new THREE.Quaternion();
   let nearest=Infinity;for(let k=0;k<m.count;k++){
    m.getMatrixAt(k,matrix);matrix.decompose(pos,q,scale);
    if(Math.abs(scale.x-.16)<.005&&Math.abs(scale.y-.18)<.005)nearest=Math.min(nearest,Math.hypot(pos.x-expected[0],pos.z-expected[1]));
   }
   assert.ok(nearest<.025,`${stage.id} ${stage.layout} ${tier} actual beam missing ${nearest}`);rendered++;
  }
 }
 for(const side of [-1,1]){
  const i=Array.from({length:N},(_,n)=>n).find(n=>[-5,-4,-3,-2,-1,0,1,2,3,4,5].every(d=>!G.railSpec(track,n+d,side)&&!G.branchSpec(track,n+d,side)));
  const junction=Array.from({length:N},(_,n)=>n).find(n=>(route.junction[n]&(side>0?1:2))&&G.railSpec(track,n-6,side)?.beam&&G.railSpec(track,n+6,side)?.beam);
  if(junction!==undefined){
   const dir=-side,z=junction*200,branch=G.branchSpec(track,junction,side),dims=[4.2,1.72,1.45];
   const hit=G.sweepRail(track,{z,x:dir*1.0,heading:dir*.6},{z:z+120,x:dir*2.02,heading:dir*.6},dims);
   assert.equal(hit?.spec.kind,'branch','visible side-road closure must stop full car');assert.ok(!G.railOverlap(track,hit.pose.z,hit.pose.x,hit.pose.heading,dims));junctionSweeps++;
   // The centre 0.7m opening is genuinely smaller than any stock car. A
   // narrow probe can pass between the two drawn beams without fake closure.
   assert.equal(G.sweepRail(track,{z,x:dir*1.3,heading:0},{z,x:dir*1.8,heading:0},[.25,.25,.25]),null,'narrow pedestrian gap remains physically open');
   const scene=new THREE.Scene();G.sample(route,junction,0,pathBuf,behind);GTIntersections.update(scene,track,pathBuf,behind,junction);
   const matrix=new THREE.Matrix4(),pos=new THREE.Vector3(),scale=new THREE.Vector3(),q=new THREE.Quaternion();
   const sh=Math.sin(route.heading[junction]),ch=Math.cos(route.heading[junction]);
   for(const beam of branch.beams){
    const e=(beam.a[0]+beam.b[0])*.5-route.east[junction],n=(beam.a[1]+beam.b[1])*.5-route.north[junction];const expected=[sh*n-ch*e,sh*e+ch*n];let nearest=Infinity;
    for(const m of scene.children)if(m.isInstancedMesh)for(let k=0;k<m.count;k++){m.getMatrixAt(k,matrix);matrix.decompose(pos,q,scale);if(Math.abs(scale.x-.18)<.005&&Math.abs(scale.y-.23)<.005&&Math.abs(scale.z-5.5)<.01)nearest=Math.min(nearest,Math.hypot(pos.x-expected[0],pos.z-expected[1]));}
    assert.ok(nearest<.025,`${stage.id} ${stage.layout} actual branch beam transform mismatch ${nearest}`);branchRendered++;
   }
  }
  if(i===undefined)continue;const dir=-side;
  assert.equal(G.sweepRail(track,{z:i*200,x:0,heading:dir*.6},{z:i*200+120,x:dir*2.03,heading:dir*.6},[4.2,1.72,1.45]),null,'open shoulder must not acquire invisible rail');open++;
 }
 console.log(stage.id,stage.layout,'beams',nBeam,'dock gaps',nDeck,'open sides',nOpen);
}
assert.ok(beams>15000&&posts>beams&&gaps>100&&decks>0&&open>=16&&sweeps>500&&rendered>30&&junctionSweeps>6&&dockSweeps===decks&&branchCount>100&&branchRendered>30);
console.log('Rail eligibility',total,'beams',beams,'posts',posts,'mapped junction slots',gaps,'dock gaps',decks,'open-side sweeps',open,'car sweeps',sweeps,'native instance matrix checks',rendered,'branch sides',branchCount,'branch sweeps',junctionSweeps,'branch beam matrices',branchRendered,'dock openings crossed',dockSweeps,'Three',THREE.REVISION);
// Actual game input loop: severe mapped bend first collision must be at a
// physical rail, not the old generic 2.20 outer wall reset. Load base stage
// modules in the VM, as the real HTML does.
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
for(const id of ['karachi','lahore','islamabad','peshawar','quetta','murree'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../vendor/tracks/'+id+'.js'),'utf8'),context);
for(const id of ['authentic-dem','authentic-paths','authentic-expansion-surroundings'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/terrain-pipeline/'+id+'.js'),'utf8'),context);
const game=context.NFS_GAME,geom=context.GTRouteGeometry;let now=0;
function scenario(layout){
 game.save.settings.handling='simulation';
 game.startRace('time',game.cars.findIndex(c=>c.id==='civic96'),game.stages.findIndex(s=>s.id==='murree'),{layout,seed:970421});
 now=runUntilRacing(now+50);const r=game.race,p=r.player,t=r.track,n=Math.ceil(45/t.metresPerSegment),turn=t.route.turn;
 r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];r.rivals=[];r.fx.rain=r.fx.dust=r.fx.gust=0;
 let best=0,angle=0;for(let i=80;i<turn.length-n-80;i++){let sum=0;for(let j=0;j<n;j++)sum+=turn[i+j];if(Math.abs(sum)>Math.abs(angle)){angle=sum;best=i;}}
 p.z=(best-Math.ceil(26/t.metresPerSegment))*200;p.x=0;p.speed=80;
 let hits=0,maxX=0,prevSpeed=80;
 for(let k=0;k<200;k++){
  const last=p.speed;step(now+=50);maxX=Math.max(maxX,Math.abs(p.x));
  if(p.railHits){hits=p.railHits;prevSpeed=last;break;}
  if(p.wreckTimer)break;
 }
 assert.equal(hits,1,layout+' actual rail hit before generic wreck');assert.ok(!p.wreckTimer&&Math.abs(p.x)<1.73&&Math.abs(p.x)>1.1,layout+' actual roadside contact '+p.x);assert.ok(p.speed<prevSpeed*.9&&p.damage>0,layout+' meaningful speed and damage');
 assert.equal(geom.railOverlap(t,p.z,p.x,p.bodyYaw*.45,p.car.dims),null,'no body penetration after actual impact');
 const hitX=p.x,speed=p.speed;const side=Math.sign(hitX);Object.assign(game.keys,{left:side>0,right:side<0,up:false,down:false});
 for(let q=0;q<20;q++)step(now+=50);
 assert.ok(Math.abs(p.x)<Math.abs(hitX),layout+' player steers away after impact');
 Object.assign(game.keys,{left:false,right:false});
 console.log('actual',layout,'approach rail x',hitX.toFixed(3),'speed',prevSpeed.toFixed(1),'->',speed.toFixed(1),'recovered lateral',p.x.toFixed(3));
}
scenario('arcade');scenario('authentic');
function branchOrOpen(mode){
 game.save.settings.handling='simulation';
 game.startRace('time',game.cars.findIndex(c=>c.id==='civic96'),game.stages.findIndex(s=>s.id==='murree'),{layout:'authentic',seed:970421});now=runUntilRacing(now+50);
 const r=game.race,p=r.player,t=r.track; r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];r.rivals=[];r.fx.rain=r.fx.dust=r.fx.gust=0;
 const n=mode==='branch'?1840:Array.from({length:t.N},(_,i)=>i).find(i=>i>250&&i<t.N-250&&[-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8].every(d=>!geom.railSpec(t,i+d,-1)&&!geom.branchSpec(t,i+d,-1))&&t.segments[i].clearanceRight>35);
 assert.ok(Number.isInteger(n));assert.equal(!!geom.branchSpec(t,n,-1),mode==='branch');
 p.z=n*200;p.x=1.12;p.speed=30;p.headingErr=.86;p.bodyYaw=.86/.45;p.yawRate=0;
 for(let k=0;k<100&&!p.railHits&&!p.wreckTimer&&p.x<1.78;k++)step(now+=50);
 if(mode==='branch'){assert.equal(p.boundaryKind,'branch');assert.equal(p.railHits,1);assert.ok(p.x<1.50&&p.damage>0&&!p.wreckTimer);assert.equal(geom.railOverlap(t,p.z,p.x,p.bodyYaw*.45,p.car.dims),null);}
 else{assert.equal(p.railHits||0,0);assert.ok(p.x>1.78&&!p.wreckTimer&&p.damage===0,'genuinely clear shoulder must not block lateral travel');}
 console.log('actual',mode,'station',n,'lateral',p.x.toFixed(3),'speed',p.speed.toFixed(1),'hits',p.railHits||0,'kind',p.boundaryKind||'none');
}
branchOrOpen('branch');branchOrOpen('open');
console.log('Actual engine guardrail/branch contact, damage, safe rebound, recovery and open shoulder passed.');
