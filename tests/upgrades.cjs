'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const {context}=require('./race-harness.cjs')({mapped:true});
const game=context.NFS_GAME;
const code=html.slice(html.indexOf('  const UPGRADE_MAX='),html.indexOf('  const defaultSave ='))+
  html.slice(html.indexOf('  function getCarUpgrades('),html.indexOf('  function applyUxSettings('))+
  '\nreturn {migrateUpgrades,getEffectiveCar,upgradePrice,UPGRADE_GAIN,UPGRADE_KEYS}';
const {migrateUpgrades,getEffectiveCar,upgradePrice,UPGRADE_GAIN,UPGRADE_KEYS}=new Function('CARS','save','clamp',code)(game.cars,game.save,(x,a,b)=>Math.min(b,Math.max(a,x)));
for(let i=2;i<UPGRADE_GAIN.length;i++)assert.ok(UPGRADE_GAIN[i]-UPGRADE_GAIN[i-1]<=UPGRADE_GAIN[i-1]-UPGRADE_GAIN[i-2]+1e-9);
for(const car of game.cars){
  const all=n=>Object.fromEntries(UPGRADE_KEYS.map(k=>[k,n]));
  const view=n=>getEffectiveCar(car,all(n));
  let prior=view(0);
  for(let n=1;n<=7;n++){
    const e=view(n);
    assert.ok(e.hp>=prior.hp && e.accel<=prior.accel && e.topSpeed>=prior.topSpeed);
    assert.ok(e.handling>=prior.handling && e.braking>=prior.braking && e.nitroCap>=prior.nitroCap);
    assert.ok(e.hp<=Math.round(car.hp*1.36)&&e.topSpeed<=Math.round(car.topSpeed*1.165+1e-8));
    assert.ok(e.handling<=99&&e.braking<=99&&e.nitroCap<=175&&e.accel>=4.5);
    prior=e;
  }
  for(let old=0;old<=3;old++){
    const migrated=migrateUpgrades({[car.id]:all(old)},1)[car.id];
    assert.equal(migrated.engine,[0,2,4,7][old]);
    assert.equal(migrateUpgrades({[car.id]:migrated},2)[car.id].engine,migrated.engine);
    assert.ok(getEffectiveCar(car,migrated).hp>=Math.round(car.hp*(1+.12*old)));
    assert.ok(getEffectiveCar(car,migrated).topSpeed>=Math.round(car.topSpeed*(1+.055*old)));
  }
}
for(const base of [30000,35000,40000,45000]){
  let previous=0;
  for(let n=0;n<7;n++){const price=upgradePrice(base,n);assert.ok(price>previous);previous=price;}
  assert.equal(upgradePrice(base,7),0);
}
const car=game.cars.find(c=>c.id==='civic96'),i=game.cars.indexOf(car);
for(let n=0;n<=7;n++){
  game.save.upgrades[car.id]=Object.fromEntries(UPGRADE_KEYS.map(k=>[k,n]));
  game.startRace('quick',i,0);
  assert.equal(game.race.player.eff.hp,getEffectiveCar(car,game.save.upgrades[car.id]).hp);
  assert.equal(game.race.player.nitroMax,Math.round(100+UPGRADE_GAIN[n]*25));
  assert.ok(game.race.rivals.every(v=>Object.values(v.upgrades).every(lv=>lv>=0&&lv<=n)),n);
}
console.log('Seven-tier progression, legacy migration, costs and race tuning passed for all 32 cars.');
