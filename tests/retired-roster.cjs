'use strict';
const assert=require('node:assert/strict');
const retired=new Set(['city03','e30','e46','lancer','lancer03','w210','accord','potohar']);
const run={track:'karachi',mode:'quick',car:'e30',driver:'OldDriver',when:1700000000000,total:95,laps:2,completed:2,position:1,field:8,bestLap:47.1,status:'Finished'};
const old={settings:{difficulty:'racer'},carId:'e30',color:3,cash:234567,upgradeLevelVersion:2,upgrades:{e30:{engine:7,handling:4,nitro:3},mehran:{engine:2,handling:1}},liveries:{e30:{color:'#123456',rimColor:'#654321'},mehran:{color:'#abcdef'}},runHistory:[run],best:{karachi:{lap:47.1}},ghosts:{karachi:{carId:'e30',lapTime:47.1,pts:[[0,0,0],[1,.1,0]]}},career:{races:12,wins:3},champ:{active:true,round:2,carId:'w210',points:{You:14,Kamran:12,Sana:8,Tariq:6,Usman:4,Bilal:3,Ayesha:2},cars:{Kamran:'e46',Sana:'civic95',Tariq:'accord',Usman:'potohar'},rivalSeed:12345}};
const {context,local}=require('./race-harness.cjs')({mapped:true,initialSave:old});const g=context.NFS_GAME;
const ids=new Set(g.cars.map(c=>c.id));assert.equal(ids.size,24);assert.ok([...retired].every(id=>!ids.has(id)));
assert.equal(g.save.carId,'merc70');assert.equal(g.save.cash,234567);assert.equal(g.save.career.races,12);assert.equal(g.save.champ.round,2);assert.equal(g.save.champ.points.You,14);assert.equal(g.save.champ.carId,'merc70');assert.ok(Object.values(g.save.champ.cars).every(id=>ids.has(id)));
assert.equal(g.save.retiredVehicles.e30.upgrades.engine,7);assert.equal(g.save.retiredVehicles.e30.livery.color,'#123456');assert.equal(g.save.upgrades.mehran.engine,2);assert.equal(g.save.liveries.mehran.color,'#abcdef');assert.ok(!('e30' in g.save.upgrades)&&!('e30' in g.save.liveries));
assert.equal(g.save.runHistory[0].car,'e30');assert.equal(g.save.best.karachi.lap,47.1);assert.equal(g.save.ghosts.karachi.carId,'e30');
const persisted=JSON.parse(local.get('nfs2pk_save_v1'));assert.equal(persisted.carId,'merc70');assert.equal(persisted.retiredVehicles.e30.upgrades.engine,7);
const imported=g.validateSaveFile(JSON.stringify({format:'gt97-save',version:1,profile:'Historic',save:old})).data;assert.equal(imported.carId,'merc70');assert.equal(imported.retiredVehicles.e30.upgrades.engine,7);assert.equal(imported.runHistory[0].car,'e30');assert.equal(imported.champ.round,2);
for(let i=0;i<g.cars.length;i++){
 g.startRace('quick',i,i%6,{seed:100+i});assert.equal(g.race.player.car.id,g.cars[i].id);assert.ok(g.race.rivals.every(r=>ids.has(r.car.id)));assert.ok(g.race.track.traffic.every(t=>!t.carId||ids.has(t.carId)));assert.equal(new Set(g.race.rivals.map(r=>r.car.id)).size,g.race.rivals.length);
}
const ci=g.cars.findIndex(c=>c.id==='merc70');g.startRace('champ',ci,2,{seed:301});const ordered=g.race.rivals.map(r=>[r.name,r.car.id]);assert.ok(ordered.every(([,id])=>ids.has(id)));assert.equal(g.save.champ.round,2);assert.equal(g.save.champ.points.You,14);
g.startRace('champ',ci,3,{seed:302});assert.deepEqual(g.race.rivals.map(r=>[r.name,r.car.id]),ordered);
console.log('24 retained cars, archive-safe legacy save/import, historical records/ghosts, championship continuity, all quick-race AI/traffic and no retired-car picks passed.');
