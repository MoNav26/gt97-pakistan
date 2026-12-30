'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {context}=require('./race-harness.cjs')({mapped:true});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../vendor/drivers.js'),'utf8'),context);
const D=context.GTDrivers,game=context.NFS_GAME,car=game.cars[10];
assert.equal(D.normalize({skin:'#abc',faceWidth:800,body:'bogus'}).faceWidth,100);
assert.equal(D.normalize({skin:'#abc',body:'bogus'}).body,'masculine');
assert.equal(D.normalize({skin:'#ffccaa'}).skin,'#ffccaa');
assert.equal(JSON.stringify(D.npc('97001|Zain')),JSON.stringify(D.npc('97001|Zain')));
assert.notEqual(JSON.stringify(D.npc('97001|Zain')),JSON.stringify(D.npc('97002|Zain')));
assert.equal(JSON.stringify(D.rivalLivery('series',car)),JSON.stringify(D.rivalLivery('series',car)));
function roster(){
 return JSON.stringify(game.race.rivals.filter(r=>!r.ghost).map(r=>[r.name,r.car.id,r.driverProfile,r.livery]).sort((a,b)=>a[0].localeCompare(b[0])));
}
game.startRace('quick',10,0,{seed:129});const a=roster();
game.startRace('quick',10,0,{seed:129});assert.equal(roster(),a);
game.startRace('quick',10,0,{seed:130});assert.notEqual(roster(),a);
game.startRace('champ',10,0,{seed:12});const season=roster();
game.startRace('champ',10,2,{seed:911});assert.equal(roster(),season);
assert.ok(game.save.champ.rivalSeed>=0);
console.log('Driver validation, deterministic online/quick rival appearance, and championship continuity passed.');
