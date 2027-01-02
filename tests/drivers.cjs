'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {context}=require('./race-harness.cjs')({mapped:true});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../vendor/drivers.js'),'utf8'),context);
const D=context.GTDrivers,game=context.NFS_GAME,car=game.cars[10];
// Source wheel/gauge evidence wins over model-name market conventions.
// +X is car-left with its nose pointing +Z. Synthetic shell-only cars
// use documented Pakistan RHD default; all 24 IDs must remain explicit.
const left=['bolan','civic96','corolla','sunny','pajero','merc70','w123','audi100','cuore2000','baleno99','civic01'];
assert.equal(Object.keys(D.driverSides).length,24);
for(const c of game.cars){
 const side=left.includes(c.id)?1:-1;
 assert.ok(Object.hasOwn(D.driverSides,c.id),c.id+' missing explicit side');
 assert.equal(D.driverSide(c.id),side,c.id);
 const fit=D.cabinFit(c,{}, {headTop:1.75,hip:{y:.86},actual:1.75});
 assert.equal(Math.sign(fit.x),side,c.id+' seat/steering side');
 assert.equal(fit.seatAnchor.x,fit.x);
 assert.equal(fit.shiftHand,side>0?'R':'L',c.id+' inboard shifting hand');
 assert.equal(fit.handedness,side>0?'LHD':'RHD');
}
assert.equal(game.cars.filter(c=>D.driverSide(c.id)>0).length,11);

assert.equal(D.normalize({skin:'#abc',faceWidth:800,body:'bogus'}).faceWidth,100);
assert.equal(D.normalize({skin:'#abc',body:'bogus'}).body,'masculine');
assert.equal(D.normalize({skin:'#ffccaa'}).skin,'#ffccaa');
const locked=D.normalize({skin:'#aabbcc',body:'feminine',outfit:'kurta',height:100,locks:['skin','body','outfit','height','skin','bogus']});
assert.equal(locked.locks.length,4);
const rolled=D.reroll(locked,()=>.31);
for(const k of locked.locks)assert.equal(rolled[k],locked[k]);
assert.notEqual(rolled.hair,locked.hair);assert.notEqual(rolled.nose,locked.nose);
const allLocked=D.normalize({...locked,locks:D.lockKeys});
assert.equal(JSON.stringify(D.reroll(allLocked,()=>.2)),JSON.stringify(allLocked));
assert.equal(D.normalize({locks:'skin'}).locks.length,0);
assert.equal(D.normalize().locks.length,0);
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
