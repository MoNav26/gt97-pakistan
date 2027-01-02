'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
for(const name of ['authentic-dem','authentic-paths'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/terrain-pipeline/'+name+'.js'),'utf8'),context);
const pilot=require('./player-steering-pilot.cjs');
const g=context.NFS_GAME,keys=g.keys;let now=0;
function launch(car,wet=0){
 g.save.settings.handling='simulation';
 Object.assign(keys,{up:false,down:false,left:false,right:false,handbrake:false,nitro:false});
 context.NFSPlatform.getAxes=()=>null;
 g.startRace('time',g.cars.findIndex(c=>c.id===car),g.stages.findIndex(s=>s.id==='murree'),{layout:'arcade',seed:970421});
 now=runUntilRacing(now+50);const r=g.race,p=r.player;
 r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];r.rivals=[];r.fx.rain=wet;r.fx.dust=0;r.fx.gust=0;
 // 31 degree mapped arc over 36m, same stationary entry as baseline.
 p.z=1072*200;p.x=-.20;p.speed=74;return r;
}
function tick(){step(now+=50)}
function axes(steer,throttle,handbrake=false){
 context.NFSPlatform.getAxes=()=>({active:true,steer,throttle,brake:0,handbrake});
}
function exercise(id,wet=0,keyboard=false,holdHand=false){
 const r=launch(id,wet),p=r.player;let maxSlip=0,frames=0,turn=0;
 for(let i=0;i<24;i++){
  if(keyboard)Object.assign(keys,{up:true,right:i<8,left:false,handbrake:holdHand||i<8});
  else axes(i<8?1:-.18,1,holdHand||i<8);
  const x=p.x,z=p.z;tick();
  const angle=Math.atan2((p.x-x)*6.84,(p.z-z)/200*r.track.metresPerSegment);
  const slip=p.bodyYaw*.45-angle;maxSlip=Math.max(maxSlip,Math.abs(slip));if(slip>.18)frames++;
  turn+=p.yawRate*.05;
  assert.ok(Math.abs(p.x)<1.02 && !p.wreckTimer,id+' stays on asphalt through entry and sustained phase');
 }
 const hold={drift:p.drift,body:p.bodyYaw*.45,x:p.x,turn,frames,maxSlip,charge:p.driftCharge};
 if(holdHand)assert.ok(hold.charge>=.65,'genuine sustained handbrake slide earns turbo');
 if(keyboard){Object.assign(keys,{up:false,right:false,left:true,handbrake:false});}
 else axes(-.85,0);
 for(let i=0;i<5;i++)tick();
 const catchSlip=p.drift;
 if(holdHand)assert.equal(p.driftBoosts,1,'releasing held handbrake pays earned turbo exactly once');
 assert.ok(catchSlip>=0 && catchSlip<hold.drift*.65,id+' deliberate catch reduces slip without reversing');
 Object.assign(keys,{up:false,left:false});
 // Once caught, a test-only normal driver deliberately follows the real
 // road using the regular input API; the runtime receives only controller axes.
 for(let i=0;i<31;i++){pilot(r,context,0);tick();}
 assert.ok(Math.abs(p.drift)<.035,id+' slide settles with throttle/handbrake released');
 // RWD is demonstrably recoverable from the chosen line; faster FWD and
 // tall 4WD need a different driver line and are not expected to drift alike.
 if(id==='merc70'&&!wet&&!keyboard&&!holdHand)assert.ok(!p.offroad&&!p.wreckTimer&&Math.abs(p.x)<1.02,'RWD catch followed by normal steering exits the arc');
 return {...hold,catchSlip,final:p.drift};
}
const rwd=exercise('merc70'),fwd=exercise('civic96'),four=exercise('pajero'),wet=exercise('merc70',.65),keysResult=exercise('merc70',0,true),held=exercise('merc70',0,false,true);
assert.ok(rwd.drift>.50&&rwd.frames>=14&&rwd.maxSlip>.34&&rwd.turn>.22,'actual sustained sideways motion, not cosmetic slip scalar');
assert.ok(rwd.body>.17&&rwd.x>-.55,'sustained drift still points into the bend, not simply off-road');
assert.ok(rwd.drift>fwd.drift*1.6&&fwd.drift>four.drift,'drive layout influences retained slip');
assert.ok(wet.maxSlip>=rwd.maxSlip-.06,'wet grip can initiate and sustain a slide');
assert.ok(keysResult.drift>.45&&keysResult.frames>=14,'keyboard release of turn key retains throttle-loaded drift');
assert.ok(held.drift>.42&&held.frames>=14&&held.charge>=.65,'moderate opposite lock maintains genuine drift while SHIFT held');
console.log('Actual curved-road slip, analog/keyboard hold, power-over, wet grip, full catch and recovery passed.',{rwd,fwd,four,wet,keysResult,held});
