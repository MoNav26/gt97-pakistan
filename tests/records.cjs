'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing,local}=require('./race-harness.cjs')({mapped:true});
const game=context.NFS_GAME, {save}=game;
let now=0;
const car=game.cars.findIndex(c=>c.id==='civic96');
for (const [i,mode] of ['quick','champ','time','checkpoint','knockout','multiplayer'].entries()){
  const mp=mode==='multiplayer'?{seed:615,players:[{id:'self',name:'Self',carId:'civic96',color:1}],myId:'self',fillBots:true}:undefined;
  game.startRace(mode,car,i,mp);
  now=runUntilRacing(now+50);
  const r=game.race;
  r.player.bestLap=60+i;
  if(mode==='checkpoint')r.checkpoint.timer=.001;
  else if(mode==='knockout'){for(const a of r.rivals)a.eliminated=true;r.player.lap=r.laps;}
  else r.player.lap=r.laps;
  step(now+=50);
  assert.equal(r.state,'finished',mode);
  const row=save.runHistory.at(-1);
  assert.equal(row.mode,mode);
  assert.equal(row.track,game.stages[i].id);
  assert.equal(row.car,'civic96');
  assert.equal(row.bestLap,60+i);
  const n=save.runHistory.length;
  step(now+=50);
  assert.equal(save.runHistory.length,n,'A run must be logged once only');
}
game.startRace('quick',car,0);now=runUntilRacing(now+50);step(now+=50);game.quitToMenu();
assert.equal(save.runHistory.at(-1).status,'Abandoned');
assert.equal(save.runHistory.length,7);
assert.equal(JSON.parse(local.get('nfs2pk_save_v1')).runHistory.length,7);
console.log('All six modes, timeout, no duplicate finish records, abandoned race and persistence passed.');
