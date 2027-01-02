'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
const game=context.NFS_GAME,{save,keys}=game;
const car=game.cars.findIndex(c=>c.id==='civic96');
let now=0;
function grid(race){
  const field=[race.player,...race.rivals.filter(r=>!r.ghost)].sort((a,b)=>a.z-b.z);
  for(let i=1;i<field.length;i++) {
    assert.equal(field[i].z-field[i-1].z,450);
    assert.ok(field[i].x*field[i-1].x<0);
  }
}
for(const [i,s] of game.stages.entries()){
  game.startRace('quick',car,i);
  const race=game.race;
  assert.equal(race.track.traffic.length,({karachi:32,lahore:34,islamabad:27,peshawar:31,quetta:24,murree:24,gwadar:26,saltrange:26,swat:26,hunza:26})[s.id]);
  assert.equal(race.player.nitro,0);
  grid(race);
}
// Repeat a single city and verify that every slot varies without duplicating drivers or cars.
const lineups=Array.from({length:12},()=>{
  game.startRace('quick',car,0);
  const race=game.race, field=race.rivals;
  grid(race);
  assert.equal(new Set(field.map(r=>r.car.id)).size,7);
  assert.equal(new Set(field.map(r=>r.name)).size,7);
  assert.ok(field.every(r=>r.color===r.car.colors[r.colorIdx] && r.car.id!==race.car.id));
  assert.ok(race.track.traffic.every((t,i,a)=>t.z>6000 && t.z<race.track.length-2500 && (!i||t.z>a[i-1].z+500)));
  return race;
});
for(let slot=0;slot<7;slot++){
  assert.ok(new Set(lineups.map(r=>r.rivals[slot].name)).size>3);
  assert.ok(new Set(lineups.map(r=>r.rivals[slot].car.id)).size>3);
}
assert.equal(new Set(lineups.map(r=>r.track.traffic[0].z)).size,lineups.length);
assert.equal(new Set(lineups.map(r=>r.potholes[0].z)).size,1);
const gain=[0,.56,1.06,1.55,2.02,2.42,2.75,3];
const upgrades={engine:7,handling:5,braking:4,nitro:6};
save.upgrades.civic96=upgrades;
for(const difficulty of ['rookie','racer','elite']){
  save.settings.difficulty=difficulty;
  game.startRace('quick',car,0);
  for(const r of game.race.rivals){
    assert.equal(r.nitro,0);
    assert.equal(r.eff.nitroCap,Math.round(100+25*gain[r.upgrades.nitro]));
    assert.equal(r.eff.topSpeed,Math.round(r.car.topSpeed*(1+.055*gain[r.upgrades.engine])));
    for(const [key,value] of Object.entries(upgrades)){
      const diff=value-r.upgrades[key];
      assert.ok(({rookie:[2,3],racer:[0,1],elite:[0]})[difficulty].includes(diff));
    }
  }
}
const players=['a','b','c'].map(id=>({id,name:id,carId:'civic96',color:0}));
for(const [i,{id}] of players.entries()){
  game.startRace('multiplayer',car,0,{players,myId:id,fillBots:true});
  assert.equal(game.race.player.z,i*450);
  grid(game.race);
  assert.ok(game.race.rivals.filter(r=>r.remote).every(r=>!r.upgrades));
}
function onlineGrid(seed,id){
  game.startRace('multiplayer',car,0,{players,myId:id,fillBots:true,seed});
  const race=game.race;
  grid(race);
  return [{id,z:race.player.z},...race.rivals.map(r=>({id:r.peerId||r.name,z:r.z,
    ...(r.isAI?{model:r.car.id,color:r.color}:{})}))].sort((a,b)=>a.z-b.z);
}
const hostGrid=onlineGrid(711,'a');
for (const {id} of players) assert.deepEqual(onlineGrid(711,id),hostGrid);
assert.notDeepEqual(onlineGrid(712,'a'),hostGrid);
save.settings.traffic=false;
game.startRace('quick',car,0);
assert.equal(game.race.track.traffic.length,0);
function charge(level){
  save.upgrades.civic96={nitro:level};
  game.startRace('time',car,0);
  const r=game.race,p=r.player;
  assert.equal(p.x,0);
  assert.equal(p.nitro,0);
  keys.nitro=false;
  now=runUntilRacing(now+50);
  for(let i=0;i<24;i++)step(now+=50);
  assert.equal(p.nitro,0,'No idle charging');
  p.speed=90;
  keys.up=true;
  for(let i=0;i<30;i++)step(now+=50);
  assert.ok(p.nitro>0 && p.nitro<16);
  const gained=p.nitro;
  keys.nitro=true;
  step(now+=50);
  assert.ok(!p.nitroActive,'Wait until there is enough for a continuous burst');
  p.nitro=28;
  step(now+=50);
  assert.ok(p.nitroActive && p.nitro<28);
  keys.nitro=keys.up=false;
  return gained;
}
assert.ok(charge(7)>charge(0)*1.7);
console.log('Traffic, multiplayer grid, rival tuning and NOS progression passed');

// Script an opponent through the live race loop. Match speed to test
// sustained drafting, then vary longitudinal clearance to finish a pass.
save.upgrades.civic96={};
function duel(){
  game.startRace('quick',car,0);
  now=runUntilRacing(now+50);
  const race=game.race, p=race.player, r=race.rivals[0];
  race.rivals=[r];
  race.time=5;
  race.laps=3;
  race.potholes=[];
  p.z=25000;
  function frame(gap,dx,speed=100){
    Object.assign(p,{x:0,speed:110,steer:0});
    const z=p.z+gap, length=race.track.length;
    Object.assign(r,{x:dx,targetX:dx,z:(z+length)%length,lap:p.lap+Math.floor(z/length),
      speed,pace:speed,planIn:1,cap:190,decel:15,personality:'smooth'});
    step(now+=50);
  }
  return {race,p,r,frame};
}
{
  const {race,p,frame}=duel();
  for(let i=0;i<14;i++)frame(450,0,110);
  assert.equal(p.combo,0);
  for(let i=0;i<8;i++)frame(450,0,110);
  assert.equal(p.combo,18);
  assert.ok(p.nitro>=22,'tailgate and draft stack');
  for(let i=0;i<12;i++)frame(450,0,110);
  assert.equal(p.draftSlingshots,1);
  assert.equal(p.combo,44,'tailgate only pays once while following');
  frame(125,.32);
  frame(-90,.32);
  assert.equal(p.nearMissCount,0,'wait for full clearance');
  const cash=race.cashEarned, tank=p.nitro;
  frame(-340,.32);
  assert.equal(p.nearMissCount,1);
  assert.equal(race.cashEarned,cash+150);
  assert.ok(p.nitro>=tank+18);
  for(const gap of [420,50,-370])frame(gap,.32);
  assert.equal(p.nearMissCount,1,'no rapid double payout');
}
{
  const {p,race,frame}=duel();
  p.z=race.track.length-230;
  p.nitro=99;
  for(const gap of [500,90,-90,-380])frame(gap,.32);
  assert.equal(p.lap,1);
  assert.equal(p.nearMissCount,1,'clean pass across lap seam');
  assert.equal(p.nitro,100,'respect tank size');
}
{
  const {p,frame}=duel();
  for(let i=0;i<10;i++)frame(450,0,110);
  frame(450,.4,110);
  for(let i=0;i<10;i++)frame(450,0,110);
  assert.equal(p.combo,0,'leaving the slipstream resets the continuous hold');
}
{
  const {p,r,frame}=duel();
  r.remote=true;
  r.peerId='absent';
  for(let i=0;i<32;i++)frame(450,0,110);
  assert.equal(p.combo,0,'disconnected peers cannot pay');
  assert.equal(p.draftCharge,0);
}

for(const scenario of ['contact','wide','passed','ghost','respawnGhost','eliminated','finished']){
  const {p,r,frame}=duel();
  if(['ghost','respawnGhost','eliminated','finished'].includes(scenario))r[scenario]=2;
  for(const gap of scenario==='passed'?[-370,0,450]:[450,80,-370]){
    frame(gap,scenario==='contact'?.05:scenario==='wide'?.7:.32,scenario==='passed'?130:100);
  }
  assert.equal(p.nearMissCount,0,scenario);
  if(scenario==='contact')assert.ok(p.collisionCd>0);
}
// A slow car scraping the same bus used to take a new hit every 380 ms,
// trapping it in repeated wrecks on the second Islamabad checkpoint lap.
{
  const {race,p}=duel();
  race.rivals=[];
  const bus={kind:'bus',width:1.1,x:.05,baseLane:.05,speed:43,z:p.z};
  race.track.traffic=[bus];
  function scrape(gap){
    Object.assign(p,{x:0,speed:43,steer:0});
    bus.z=p.z+gap;
    step(now+=50);
  }
  scrape(0);
  const first=p.damage;
  assert.ok(first>0);
  for(let i=0;i<60;i++) scrape(0);
  assert.equal(p.damage,first,'continuous scrape only deals damage once');
  assert.equal(p.nearMissCount,0);
  scrape(900);
  scrape(0);
  assert.ok(p.damage>first,'separation re-arms damage');
}
console.log('Rival tailgating, close passes, collisions and repeat payout checks passed');

global.window=global;
for(const script of ['route-data','street-data','route-geometry','rear-view'])require('../vendor/'+script+'.js');
require('./track-catalogue.cjs');
const gradient={addColorStop(){}};
const ctx=new Proxy({createLinearGradient:()=>gradient},{get:(obj,key)=>obj[key]??(()=>{})});
const canvas={getContext:()=>ctx};
let cars=[];
global.NFSArt={drawCarSprite:(c,car,color,x,y,width)=>cars.push({id:car.id,x,y,width})};
for(const stage of game.stages){
  const route=GTRouteGeometry.get(stage);
  const track={route,traffic:[],length:route.N*200};
  cars=[];
  const player={x:0,z:100};
  const rivals=[{x:.43,z:track.length-900,car:{id:'right'}},
    {x:-.43,z:track.length-900,car:{id:'left'}},{x:0,z:750,car:{id:'ahead'}},
    {x:0,z:track.length-950,ghost:true,car:{id:'ghost'}}];
  GTRearView.draw(canvas,{stage,track,player,rivals,time:1},200,'high');
  assert.equal(cars.length,2);
  assert.ok(cars.find(c=>c.id==='right').x>210 && cars.find(c=>c.id==='left').x<210);
  assert.ok(cars.every(c=>Number.isFinite(c.y)&&c.width>0));
}
console.log('Rear-view ordering and lap seam passed in all cities');
