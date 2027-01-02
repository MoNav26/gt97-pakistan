// Exercise the shipped racing AI in isolation, without scheduling or drawing frames.
'use strict';
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
function slice(a,b) {
  const pos=html.indexOf(a), end=html.indexOf(b,pos+1);
  assert.ok(pos>=0 && end>pos,'Missing game section '+a);
  return html.slice(pos,end);
}
global.window=global;
for(const name of ['route-data','street-data','route-geometry']) require('../vendor/'+name+'.js');
const make=new Function('city','carId','difficulty',`
const window={}, Math=Object.create(globalThis.Math);
const driverTag=()=>'You',raceSeed=65;
${slice('  function mulberry(seed)', '  const hashStr = s =>')}
const Art={mulberry};
let seed=65;
const rng=Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
${slice('window.NFS_CARS = [','window.NFS_TIPS = [')}
const CARS=window.NFS_CARS, RIVALS=window.NFS_RIVALS;
const findCar=id=>CARS.find(c=>c.id===id);
const stage=window.NFS_STAGES.find(c=>c.id===city), car=findCar(carId);
const save={settings:{traffic:true,handling:'simulation'},upgrades:{}}, mode='quick', SEG_LEN=200, TAU=Math.PI*2, LANES=[-.64,0,.64];
${slice('  const UPGRADE_MAX=', '  const defaultSave =')}
${slice('  function getCarUpgrades(', '  function applyUxSettings(')}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const route=GTRouteGeometry.get(stage), {N,step}=route;
const track={route:{...route,turn:route.turn.slice()},N,length:N*SEG_LEN,metresPerSegment:step,segments:Array.from(route.turn,(t,i)=>({curve:5.4*Math.tanh(t*17),hill:route.pitch[i]*18}))};
${slice('    track.traffic = [];','    // deterministic road potholes')}
${slice('  function gridSlot(','  const FALLBACK_ZONES')}
${slice('    const aiScale = difficulty','    // Ghost lap playback')}
const player={car,lap:0,z:0,x:0,speed:0};
const race={track,player,difficulty,rivals,laps:1,handling:'simulation',fx:{rain:stage.weather==='rain'?1:0,dust:0},time:0};
${slice('  function playerProgress()', '  function pollPlatformInput')}
function registerRivalHit(r){r.contacts=(r.contacts||0)+1;}
${slice('  function calcRpm(', '  function checkCollisions(')}
function stepAI(dt=1/30){race.time+=dt;updateRivals(dt);updateTraffic(dt);}
return {race,stepAI,window};`);
function lap(city,carId='civic96',difficulty='racer'){
  const {race,stepAI}=make(city,carId,difficulty);
  const {track,rivals,player}=race;
  // A non-interfering reference pace sets the race context.
  player.x=1.4;
  const goal=player.car.topSpeed*({rookie:.77,racer:.90,elite:.97})[difficulty];
  // Reference also plans the actual metric curvature, not impossible constant
  // speed along every hairpin. Braking forecast compares safe apex speed.
  const surface=1-(race.fx.rain||0)*.18, grip=9.81*1.27*Math.max(.69,Math.min(1.32,player.car.handling/76))*surface;
  const curveLimit=Float64Array.from(track.route.turn,t=>Math.min(goal,3.6*Math.sqrt(grip*.80/Math.max(.0001,Math.abs(t)/track.metresPerSegment))));
  for(let j=2*track.N-1;j>=0;j--){const i=j%track.N;curveLimit[i]=Math.min(curveLimit[i],Math.sqrt(curveLimit[(i+1)%track.N]**2+2*6.5*track.metresPerSegment*12.96));}
  while(race.time<500 && rivals.some(r=>!r.finished)) {
    stepAI();
    player.speed=Math.min(curveLimit[Math.floor(player.z/200)%track.N],player.speed+(245/player.car.accel)*Math.max(.08,1-player.speed/player.car.topSpeed)**.62/30);
    player.z+=player.speed/3.6*200/track.metresPerSegment/30;
    if(player.z>=track.length && !player.time) player.time=race.time;
    if(player.z>=track.length){player.z-=track.length;player.lap++;}
  }
  const times=rivals.map(r=>r.finishTime);
  const contacts=rivals.reduce((n,r)=>n+(r.contacts||0),0);
  console.log(city,carId,difficulty,'target',Math.round(player.time),'times', times.map(Math.round).join('/'),'contacts',contacts);
  for(const r of rivals){
    assert.ok(r.finished&&Number.isFinite(r.finishTime),r.name+' failed to finish');
    assert.ok(Math.abs(r.x)<=.9);
    assert.ok(r.finishTime<Math.min(...times)*1.40, r.name+' trapped for too long by traffic or static hazard');
  }
  const time=Math.min(...times);
  assert.ok(time>player.time*.82 && time<player.time*1.28,city+' pace outside the class benchmark');
  return {time,contacts};
}
let totalContacts=0;
for(const id of Object.keys(GTRoutesData)) totalContacts+=lap(id).contacts;
assert.ok(totalContacts<45,'frequent contact in the pack');
for(const car of ['mehran','accord03']){
  const times=['rookie','racer','elite'].map(level=>lap('karachi',car,level).time);
  assert.ok(times[0]>times[1]+4 && times[1]>times[2]+3,'difficulty should matter');
}

function straight(){
  const sim=make('karachi','civic96','racer');
  const {race}=sim;
  race.time=20;
  race.rivals.length=1;
  race.track.traffic=[];
  race.player.z=80000;
  race.track.segments.forEach(s=>s.curve=0);race.track.route.turn.fill(0);
  const bot=race.rivals[0];
  Object.assign(bot,{z:30000,x:0,targetX:0,speed:176});
  return {...sim,bot,track:race.track};
}
function bus(z,x,speed=40){
  return {kind:'bus',speed,z,x,baseLane:x,width:1.28};
}
// Overtake on the only open side, including when the obstacle wraps the lap seam.
for(const side of [-1,1]) {
  const {stepAI,bot,track,race}=straight();
  race.laps=2;
  bot.z=track.length-2800;
  track.traffic=[bus(1800,0),bus(500,-side*.64)];
  for(let i=0;i<50;i++) stepAI();
  assert.ok(bot.lap===1 && bot.x*side>.32 && !bot.contacts,'safe pass over lap seam');
}
{
  const {stepAI,bot,track}=straight();
  track.traffic=[-.64,0,.64].map(x=>bus(bot.z+6200,x));
  for(let i=0;i<180;i++) stepAI();
  assert.ok(bot.speed<45 && !bot.contacts,'brake for blocked lanes');
}
{
  const {stepAI,track,bot}=straight();
  track.traffic=[bus(900,0,25),bus(track.length-1200,0,72)];
  for(let i=0;i<120;i++) stepAI();
  const [lead,trail]=track.traffic;
  assert.ok(lead.z-trail.z>1000 && trail.speed<30,'traffic maintains following distance');
}
{
  const {stepAI,track,bot}=straight();
  for(let k=158;k<185;k++){ track.segments[k].curve=-5;track.route.turn[k]=-Math.atanh(5/5.4)/17; }
  stepAI();
  assert.ok(bot.braking && bot.speed<176,'brake before a tightening bend');
}
{
  const {stepAI,window,bot}=straight();
  bot.remote=true;
  bot.peerId='peer';
  stepAI();
  assert.equal(bot.z,30000,'no local AI for peers awaiting state');
  assert.ok(bot.respawnGhost>0);
  const pose={speed:95,lap:0,z:2000,x:.66,braking:true,steer:.6,drift:.1,at:performance.now()};
  window.NFSMultiplayer={getRemoteState:id=>id==='peer'?pose:null};
  stepAI();
  assert.equal(bot.x,pose.x);
  assert.equal(bot.respawnGhost,0);
  assert.equal(bot.speed,95);
  assert.ok(bot.braking && bot.bodyYaw>0);
  pose.at-=1000;
  stepAI();
  const frozen=bot.z;
  for(let i=0;i<15;i++) stepAI();
  assert.equal(bot.z,frozen,'stop prediction for stale peers');
  assert.ok(bot.respawnGhost>0);
  Object.assign(pose,{finished:true,finishTime:170,lap:1,z:2});
  stepAI();
  assert.ok(bot.finished && bot.z===2 && bot.lap===1 && bot.finishTime===170);
}
console.log('Passing, braking, traffic spacing and remote pose checks passed');
