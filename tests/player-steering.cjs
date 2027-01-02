'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
for(const name of ['authentic-dem','authentic-paths'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/terrain-pipeline/'+name+'.js'),'utf8'),context);
const pilot=require('./player-steering-pilot.cjs');
const g=context.NFS_GAME, keys=g.keys;let now=0;
function launch(city,layout,car='civic96'){
 g.save.settings.handling='simulation';
 Object.assign(keys,{up:false,down:false,left:false,right:false,handbrake:false,nitro:false});context.NFSPlatform.getAxes=()=>null;
 g.startRace('time',g.cars.findIndex(c=>c.id===car),g.stages.findIndex(s=>s.id===city),{layout,seed:970421});
 now=runUntilRacing(now+50);const r=g.race;
 r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];r.rivals=[];r.fx.rain=0;r.fx.dust=0;r.fx.gust=0;
 return r;
}
function tick(){step(now+=50)}
function strongest(r,metres=45){ const n=Math.ceil(metres/r.track.metresPerSegment), turn=r.track.route.turn;let best=0,angle=0;for(let i=80;i<turn.length-n-80;i++){let sum=0;for(let j=0;j<n;j++)sum+=turn[i+j];if(Math.abs(sum)>Math.abs(angle)){best=i;angle=sum;}}return {best,n,angle}; }
function run(city,layout,mode,speed,assist=true){
 g.save.settings.assist=assist;
 const r=launch(city,layout), p=r.player, h=strongest(r);p.z=h.best*200;p.x=0;p.speed=speed;
 const end=p.z+h.n*200;let maxX=0,off=false,skid=0,heading=0,travel=0;
 for(let k=0;k<400&&p.z<end&&!p.wreckTimer;k++){
  if(mode==='pilot')pilot(r,context);
  if(mode==='wrong'){keys[h.angle>0?'left':'right']=true;}
  if(mode==='right'){keys[h.angle>0?'right':'left']=true;}
  tick();maxX=Math.max(maxX,Math.abs(p.x));off||=p.offroad||Math.abs(p.x)>1.02;skid=Math.max(skid,p.skid||0);heading=Math.max(heading,Math.abs(p.headingErr||0));travel=(p.z-h.best*200)/200*r.track.metresPerSegment;
 }
 const result={city,layout,mode,speed,assist,turn:Math.round(h.angle*180/Math.PI),endSpeed:+p.speed.toFixed(1),maxX:+maxX.toFixed(2),heading:+heading.toFixed(2),skid:+skid.toFixed(2),off,wreck:!!p.wreckTimer,travel:+travel.toFixed(1)};
 console.log(JSON.stringify(result)); return result;
}
for(const city of ['murree','hunza','saltrange'])for(const layout of ['arcade','authentic']){
 const neutral=run(city,layout,'neutral',80), correct=run(city,layout,'pilot',45), fast=run(city,layout,'right',135), wrong=run(city,layout,'wrong',70), disabled=run(city,layout,'neutral',80,false);
 assert.ok(neutral.off&&neutral.heading>.17&&neutral.maxX>1.02,city+' neutral should not magically follow tangent');
 assert.ok(!correct.off&&!correct.wreck&&correct.maxX<neutral.maxX&&correct.travel>=40,city+' deliberate steering and safe speed improve trajectory');
 assert.ok(fast.off||fast.skid>.35,city+' excessive speed/lock causes loss of control');
 assert.ok(wrong.maxX>correct.maxX,city+' wrong steering worsens path');
 assert.ok(Math.abs(neutral.maxX-disabled.maxX)<.02,'advice toggle cannot auto-steer');
}
const r=launch('karachi','arcade'),p=r.player;p.speed=80;p.z=0;p.x=0;
for(let i=0;i<30;i++)tick();assert.ok(Math.abs(p.x)<.1&&Math.abs(p.headingErr)<.02,'straight no-input remains straight');
// Old classic times and ghosts remain, but cannot block this era's new best.
g.save.best['karachi-osm1']={lap:1};g.save.ghosts['karachi-osm1']={lapTime:1,pts:[[0,0,0],[1,100,0]]};
g.save.best['karachi-osm1-steer1']={lap:2};g.save.ghosts['karachi-osm1-steer1']={lapTime:2,pts:[[0,0,0,0],[2,100,0,.2]]};
const previous=JSON.stringify([g.save.best['karachi-osm1-steer1'],g.save.ghosts['karachi-osm1-steer1']]);
const legacy=JSON.stringify([g.save.best['karachi-osm1'],g.save.ghosts['karachi-osm1']]);
const newRace=launch('karachi','arcade');
assert.equal(newRace.track.recordKey,'karachi-osm1-steer1-drift2-sim');assert.ok(!newRace.ghost);
newRace.player.z=newRace.track.length-2;newRace.player.speed=55;newRace.time=100;newRace.player.lapStart=0;
tick();assert.ok(newRace.player.lap===1);
assert.ok(g.save.best[newRace.track.recordKey]?.lap>1);
assert.equal(JSON.stringify([g.save.best['karachi-osm1'],g.save.ghosts['karachi-osm1']]),legacy);
assert.equal(JSON.stringify([g.save.best['karachi-osm1-steer1'],g.save.ghosts['karachi-osm1-steer1']]),previous);
// New ghost frames carry actual orientation; pre-era 3-coordinate frames still decode safely.
g.save.ghosts[newRace.track.recordKey]={lapTime:2,carId:'civic96',pts:[[0,0,0,0],[1,1000,.2,.6],[2,2000,.4,-.3]]};
const replay=launch('karachi','arcade');replay.time=.5;replay.player.lapStart=0;tick();
assert.ok(replay.ghost.bodyYaw*.35>.28&&replay.ghost.bodyYaw*.35<.4,'ghost heading interpolates independently');
g.save.ghosts[newRace.track.recordKey]={lapTime:2,carId:'civic96',pts:[[0,0,0],[1,1000,.2],[2,2000,.4]]};
const replayOld=launch('karachi','arcade');tick();assert.equal(replayOld.ghost.bodyYaw,0,'old three-value ghost remains finite');
for(const car of g.cars){
 const a=launch('karachi','arcade',car.id),v=a.player;v.speed=25;v.x=0;keys.right=true;
 for(let i=0;i<8;i++)tick();
 assert.ok(v.headingErr>0 && v.x>0 && !v.offroad,car.id+' keyboard responsive at urban speed');
 keys.right=false;keys.left=true;for(let i=0;i<8;i++)tick();assert.ok(v.yawRate<0,car.id+' countersteer changes actual yaw');
}
console.log('Physical player heading, steering dependence, braking, all-24 keyboard response, classic preservation and straight stability verified.');
