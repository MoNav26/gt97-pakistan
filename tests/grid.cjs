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
  assert.equal(race.track.traffic.length,['lahore','karachi'].includes(s.id)?20:17);
  assert.equal(race.player.nitro,0);
  grid(race);
}
const upgrades={engine:3,handling:2,braking:1,nitro:3};
save.upgrades.civic96=upgrades;
for(const difficulty of ['rookie','racer','elite']){
  save.settings.difficulty=difficulty;
  game.startRace('quick',car,0);
  for(const r of game.race.rivals){
    assert.equal(r.nitro,0);
    assert.equal(r.eff.nitroCap,100+25*r.upgrades.nitro);
    assert.equal(r.eff.topSpeed,Math.round(r.car.topSpeed*(1+.055*r.upgrades.engine)));
    for(const [key,value] of Object.entries(upgrades)){
      const diff=value-r.upgrades[key];
      assert.ok(diff>=0 && diff<=({rookie:2,racer:1,elite:0})[difficulty]);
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
assert.ok(charge(3)>charge(0)*1.7);
console.log('Traffic, multiplayer grid, rival tuning and NOS progression passed');

global.window=global;
for(const script of ['route-data','street-data','route-geometry','rear-view'])require('../vendor/'+script+'.js');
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
