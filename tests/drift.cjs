'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
const g=context.NFS_GAME;
let now=0;
function launch(id, wet=0){
  Object.assign(g.keys,{up:false,down:false,left:false,right:false,handbrake:false,nitro:false});
  g.startRace('time',g.cars.findIndex(c=>c.id===id),0);
  now=runUntilRacing(now+50);
  const r=g.race,p=r.player;
  const i=r.track.segments.findIndex((s,i)=>i>50&&r.track.segments.slice(i,i+15).every(q=>Math.abs(q.curve)<.35));
  p.z=Math.max(0,i)*200;p.x=-.65;p.speed=85;r.fx.rain=wet;
  return p;
}
function ticks(n){for(let i=0;i<n;i++)step(now+=50);}
function measure(id,counter,hand=true,wet=0){
  const p=launch(id,wet);
  Object.assign(g.keys,{up:true,right:true,handbrake:hand});ticks(10);
  const onset={drift:p.drift,yaw:p.bodyYaw,x:p.x,speed:p.speed};
  Object.assign(g.keys,{right:false,left:counter,handbrake:false});ticks(6);
  const recovered={drift:p.drift,yaw:p.bodyYaw,x:p.x};
  Object.assign(g.keys,{left:false,up:false});ticks(20);
  assert.ok(Math.abs(p.drift)<.09,id+' settles after release');
  assert.ok(Math.abs(p.x)<1.02,id+' stays on asphalt');
  return {onset,recovered};
}
const ordinary=measure('merc70',false,false);
const rearNeutral=measure('merc70',false),rearCounter=measure('merc70',true);
const front=measure('civic96',false),four=measure('pajero',false);
assert.equal(ordinary.onset.drift,0);
assert.ok(rearNeutral.onset.drift>front.onset.drift&&front.onset.drift>four.onset.drift);
assert.ok(rearNeutral.onset.yaw>ordinary.onset.yaw*2);
assert.ok(rearNeutral.recovered.drift>.5,'Momentum must remain after steering/handbrake release');
assert.ok(rearCounter.recovered.drift<rearNeutral.recovered.drift*.6,'Countersteer catches rather than instantly flips slide');
assert.ok(rearCounter.recovered.drift>0,'Momentum still exists during catch');
assert.ok(rearNeutral.onset.speed<ordinary.onset.speed,'Sliding costs speed');
const wet=measure('merc70',true,true,.7);
assert.ok(wet.onset.drift>=rearCounter.onset.drift-.03,'Reduced wet grip does not make drifting harder');
const p=launch('merc70');p.x=-.8;
Object.assign(g.keys,{up:true,right:true,handbrake:true});ticks(10);
g.keys.right=false;ticks(12);
const charged=p.driftCharge;
assert.ok(charged>=.65,'Sustained actual slip earns mini turbo: '+charged);
g.keys.handbrake=false;ticks(1);
assert.ok(p.driftBoostTimer>0&&p.driftBoosts===1,'Release pays turbo once');
console.log('Normal grip, sustained drift, drivetrain differences, wet grip, countersteer, speed loss and actual-slip turbo passed.',{dry:rearNeutral.onset,wet:wet.onset,charged});
