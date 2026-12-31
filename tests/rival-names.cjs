'use strict';
const assert = require('node:assert/strict');
const {context} = require('./race-harness.cjs')({mapped:true});
const {NFS_RIVALS:pool,NFSModelCode:code,NFS_GAME:game} = context;
assert.equal(pool.length,218);
assert.equal(new Set(pool.map(x=>x.name.toLowerCase())).size,pool.length);
const regional=pool.filter(x=>x.region);
assert.equal(new Set(regional.map(x=>x.region)).size,10);
assert.equal(regional.filter(x=>x.gender==='f').length,100);
assert.equal(regional.filter(x=>x.gender==='m').length,100);
assert.equal(new Set(game.cars.map(code)).size,24);
assert.ok(game.cars.every(c=>code(c).length>0&&code(c).length<=13));
assert.ok(pool.every(r=>game.cars.some(c=>c.id===r.carId)),'All rival preset car IDs must remain playable');
const car=game.cars.findIndex(x=>x.id==='civic96');
const seen=new Set(),regions=new Set(),genders=new Set();
for(let seed=100;seed<119;seed++){
  game.startRace('quick',car,seed%6,{seed});
  const field=game.race.rivals;
  assert.equal(field.length,7);
  assert.equal(new Set(field.map(r=>r.name.toLowerCase())).size,7);
  assert.ok(field.every(r=>r.name!==game.race.player.name&&code(r.car)));
  for(const r of field){
    seen.add(r.name);
    const entry=pool.find(p=>p.name===r.name);
    if(entry.region) regions.add(entry.region);
    if(entry.gender) genders.add(entry.gender);
  }
}
assert.ok(seen.size>=80,seen.size);
assert.equal(regions.size,10);
assert.equal(genders.size,2);
game.startRace('champ',car,0,{seed:100});
const season=game.race.rivals.map(r=>r.name).sort();
game.startRace('champ',car,1,{seed:101});
assert.deepEqual(game.race.rivals.map(r=>r.name).sort(),season);
console.log('218 names, 10 regions, 24 model abbreviations, diverse seeded draws, and stable championship roster passed.');
