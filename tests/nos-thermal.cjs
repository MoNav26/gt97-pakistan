'use strict';
const assert=require('node:assert/strict');
const makeHarness=require('./race-harness.cjs');
const {context,step,runUntilRacing,getElement}=makeHarness({mapped:true});
const game=context.NFS_GAME,{keys,save}=game;
let now=0;
const cIdx=game.cars.findIndex(c=>c.id==='civic96'),sIdx=game.stages.findIndex(s=>s.id==='karachi');
function fresh(mode){
  Object.assign(keys,{up:false,down:false,left:false,right:false,nitro:false,handbrake:false});
  save.settings.laps=3;save.settings.routeLayout='arcade';
  game.startRace(mode,cIdx,sIdx,{seed:970313,laps:3});
  now=runUntilRacing(now+50);
  const r=game.race;
  let best=0,score=Infinity;
  for(let i=0;i<r.track.N;i+=4){
    let sum=0;
    for(let j=0;j<160;j++)sum+=Math.abs(r.track.segments[(i+j)%r.track.N].curve);
    if(sum<score){score=sum;best=i;}
  }
  r.player.z=best*200;r.player.speed=85;r.player.x=0;r.player.lap=0;r.player.nitro=r.player.nitroMax;
  r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];
  r.player.collisionCd=0;r.player.respawnGhost=0;
  keys.up=true;
  return r;
}
function ticks(n,steer=true){
 for(let i=0;i<n;i++){
  const r=game.race,p=r.player;
  if(steer){
   const at=Math.floor(p.z/200),step=p.speed/3.6/r.track.metresPerSegment;
   let bend=0;
   for(let j=0;j<=Math.max(1,step*.19);j++)bend+=r.track.segments[(at+j)%r.track.N].curve;
   const offset=p.x+p.steer*.135-.012*bend;
   keys.right=offset<-.045;keys.left=offset>.045;
  }
  step(now+=50);
 }
}
let r=fresh('time'),p=r.player;
ticks(24);const normal=p.speed;
r=fresh('time');p=r.player;keys.nitro=true;ticks(24);
assert.ok(p.nosHeat>.20&&p.nosHeat<.55,p.nosHeat);
assert.ok(p.nosSpent>20&&p.nosFailures===0&&p.nosDamage===0);
assert.ok(p.speed>normal,'short boost '+p.speed+' vs '+normal);
console.log('1.2s burst: speed',normal.toFixed(1),'→',p.speed.toFixed(1),'km/h; heat',Math.round(p.nosHeat*100)+'%; no damage');
keys.nitro=false;ticks(70);assert.ok(p.nosHeat<.05&&p.nosDamage===0);
r=fresh('time');p=r.player;p.speed=p.eff.topSpeed*.95;keys.nitro=true;
ticks(48);
assert.ok(p.nosHeat>=.67&&p.nosHeat<1&&p.nosFailures===0,'warning threshold '+p.nosHeat);
assert.ok(getElement('hudNitroHeatLabel').textContent.startsWith('HEAT'));
ticks(26);
assert.equal(p.nosFailures,1);
assert.ok(p.nosTripped&&p.nosLock>0&&!p.nitroActive&&p.nosDamage>=.23);
console.log('Sustained NOS: engine cut; damage',p.nosDamage.toFixed(2),'heat',p.nosHeat.toFixed(2),'lock',p.nosLock.toFixed(2)+'s');
keys.nitro=false;p.speed=p.eff.topSpeed;ticks(20);
assert.ok(p.speed<p.eff.topSpeed*.94,'abuse should slow car '+p.speed+'/'+p.eff.topSpeed);
console.log('Damaged speed after 1s',p.speed.toFixed(1),'of normal cap',p.eff.topSpeed);
ticks(125);assert.equal(p.nosTripped,false);assert.equal(p.nosLock,0);
assert.ok(p.nosHeat<.38&&p.nosDamage>0,'cooldown should unlock boost but retain temporary reduced power');
p.nitro=p.nitroMax;keys.nitro=true;ticks(20);
assert.ok(p.nitroActive&&p.nosFailures===1,'cooldown should allow strategic boost again');
keys.nitro=false;ticks(620);
assert.ok(p.nosDamage<.01&&p.nosHeat<.01,'engine recovery '+p.nosDamage);
console.log('Cooling unlocks NOS; power recovers over roughly 25 seconds.');
// Short repeated bursts accumulate heat if driver never allows cooling.
r=fresh('time');p=r.player;
for(let i=0;i<4&&!p.nosFailures;i++){
 p.nitro=p.nitroMax;keys.nitro=true;ticks(23);keys.nitro=false;ticks(3);
}
assert.equal(p.nosFailures,1,'stacked bursts without cool-down must overheat');
console.log('Repeated rapid bursts triggered one thermal failure.');
// Run ordinary AI for 45s. No AI NOS charge supplied or behavior forced.
r=fresh('quick');p=r.player;r.rivals.forEach(v=>{v.nitro=0;v.nosSpent=0;});
keys.nitro=false;ticks(900);
const boosted=r.rivals.filter(v=>v.nosSpent>0);
assert.ok(boosted.length>0,'no rival chose NOS naturally');
console.log('Natural AI NOS use:',boosted.length,'of',r.rivals.length,'rivals; spent',boosted.map(v=>v.nosSpent.toFixed(0)).join(', '));
// Simulate a preheated rival already in a committed boost, then use the real
// updateRivals loop: the identical heat function must cut engine power.
r=fresh('quick');const v=r.rivals[0];p=r.player;
v.z=(p.z+2000)%r.track.length;v.speed=125;v.cap=180;v.pace=180;v.decel=25;
v.planIn=999;v.boostClear=true;v.burst=5;v.nitro=100;v.nitroActive=true;
v.nosHeat=.91;v.nosDamage=0;v.nosFailures=0;v.nosPlanSpeed=1;v.personality='aggressive';
ticks(12);
assert.equal(v.nosFailures,1,'rival abuse must trip same thermal function');
assert.ok(v.nosTripped&&v.nosDamage>=.23&&!v.nitroActive&&v.nosLock>0);
console.log('Preheated rival suffers same thermal failure, power loss',Math.round(v.nosDamage*100)+'%.');
console.log('Player/AI NOS heat, boost reward, sustained and repeated abuse, slowdown and recovery passed.');
