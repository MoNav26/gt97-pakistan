'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
const g=context.NFS_GAME;
context.Math.random=()=>.01;
let now=0;
function setup(target){
  g.startRace('quick',g.cars.findIndex(c=>c.id==='civic96'),0,{seed:970321});
  now=runUntilRacing(now+100);
  const race=g.race, p=race.player, a=race.rivals[0], b=race.rivals[1];
  race.time=8;race.fx.rain=0;race.fx.dust=0;
  race.track.traffic=[];race.potholes=[];race.hazards=[];
  // Start on a genuinely clear and straight stretch.
  const idx=race.track.segments.findIndex((s,i)=>i>30&&i+30<race.track.N&&race.track.segments.slice(i,i+30).every(q=>Math.abs(q.curve)<.25));
  assert.ok(idx>=0);
  const z=idx*200;
  for(const [i,r] of race.rivals.entries()){
    Object.assign(r,{speed:83,z:z+25000+i*4000,x:.65,targetX:.65,cruiseLine:.65,planIn:0,bashReadyAt:Infinity,collisionCd:0,respawnGhost:0,wreckTimer:0});
  }
  Object.assign(p,{speed:83,z:target==='player'?z+20:z+14000,x:0,steer:0,collisionCd:0,respawnGhost:0,wreckTimer:0,damage:0});
  Object.assign(a,{speed:83,z,x:-.5,targetX:-.5,cruiseLine:-.5,personality:'aggressive',bashReadyAt:0,bashCheckAt:0,planIn:0});
  if(target==='rival')Object.assign(b,{speed:83,z:z+20,x:.02,targetX:.02,cruiseLine:.02,personality:'smooth',bashReadyAt:Infinity,planIn:1,pace:83,cap:145,decel:20});
  g.keys.up=true;
  return {race,p,a,b};
}
for(const target of ['player','rival']){
  const {a,p,b}=setup(target),victim=target==='player'?p:b;
  let attempted=false;
  for(let i=0;i<26;i++){
    step(now+=50);
    if(a.bashAttempts)attempted=true;
    if(a.bashHits)break;
  }
  console.log(target,a.bashAttempts,a.bashHits,'x',a.x,victim.x,'speed',a.speed,victim.speed,'damage',victim.damage||victim.hitCount);
  assert.ok(attempted,'No active swipe attempt');
  assert.ok(a.bashHits>=1,'No actual swipe collision');
  assert.ok(victim.damage>0||victim.hitCount>0,'No physical contact reaction');
  assert.ok(a.bashTarget==null && a.bashReadyAt>g.race.time,'No cooldown');
  assert.ok(Number.isFinite(a.speed)&&Math.abs(a.x)<.9);
  const attempts=a.bashAttempts;
  for(let i=0;i<20;i++)step(now+=50);
  assert.equal(a.bashAttempts,attempts,'Attacker repeated too soon');
}
{
 const {a,p}=setup('player');
 p.x=.87;
 for(let i=0;i<15;i++)step(now+=50);
 assert.ok(!a.bashAttempts,'Attacker targeted road-edge victim');
}
console.log('Rival-versus-player and rival-versus-rival active side-swipes and cooldown passed.');
