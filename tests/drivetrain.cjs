'use strict';
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
const drive = new Function('clamp','damp',
  html.slice(html.indexOf('  function driveForces('),html.indexOf('  const RIVAL_PERSONALITIES'))+
  '\nreturn driveForces;')((x,a,b)=>Math.max(a,Math.min(b,x)),(a,b,k,t)=>b+(a-b)*Math.exp(-k*t));

function measure(layout, grip, corner=0, brake=0, hand=false, force=34) {
  const v={speed:95,car:{specs:{drive:layout}}};
  for(let i=0;i<60;i++) drive(v,force,grip,corner,brake,hand,1/60);
  return v.axles;
}

for (const grip of [1,.82,.56]) {
  const f=measure('FWD',grip,.6), r=measure('RWD',grip,.6);
  const a=measure('AWD',grip,.6), t=measure('4WD',grip,.6);
  assert.ok(f.turn<1 && f.frontRate>1 && f.rearRate===1);
  assert.ok(r.turn>1 && r.rearRate>1 && r.frontRate===1);
  assert.ok(a.accel>f.accel && a.accel>r.accel && a.accel>=t.accel-1e-6);
  assert.equal(t.split,.5);
  assert.ok(Math.abs(a.split-(.56-.0033*a.accel))<1e-5);
  assert.ok(measure('FWD',grip).accel>f.accel);
  console.log('Corner grip',grip,'acceleration FWD/RWD/4WD/AWD',...[f,r,t,a].map(v=>v.accel.toFixed(2)));
}
for (const layout of ['FWD','RWD','4WD','AWD']) {
  const brake=measure(layout,1,.3,1,false,0);
  assert.equal(brake.accel,0);
  assert.equal(brake.turn,1);
  assert.equal(brake.frontRate,1);
  assert.equal(brake.rearRate,1);
  assert.ok(measure(layout,1,0,0,true).rearRate<.1);
  assert.equal(measure(layout,.82,0,0,false,5).accel,5);
}
// Hard right, countersteer and lift on two surfaces. Steering should
// unload the right contact and the transient slide should settle.
for(const layout of ['FWD','RWD','AWD','4WD']){
  function corner(mu){
    const v={speed:115,steer:1,car:{dims:[4.2,1.7,1.5],weight:1200,specs:{drive:layout}}};
    for(let i=0;i<60;i++)drive(v,20,mu,.64,0,false,1/60);
    const a=v.axles;
    assert.ok(a.tyres[0].load>a.tyres[1].load);
    assert.ok(a.tyres[0].rate!==a.tyres[1].rate);
    assert.ok(Math.abs(a.tyres.reduce((n,w)=>n+w.load,0)-1)<1e-6);
    const slip=a.scrub;
    for(let i=0;i<90;i++){
      v.steer=i<15?-.5:0;
      drive(v,0,mu,.1,.5,false,1/60);
    }
    assert.ok(Math.abs(a.slide)<.01 && a.brake>0);
    return slip;
  }
  assert.ok(corner(.68)>=corner(1));
}
const {context,step,runUntilRacing}=require('./race-harness.cjs')({mapped:true});
const game=context.NFS_GAME;
let now=0;
const layouts={};
for (const [i,car] of game.cars.entries()) {
  const layout=car.specs.drive;
  assert.ok(['FWD','RWD','AWD','4WD'].includes(layout));
  layouts[layout]=(layouts[layout]||0)+1;
  game.startRace('quick',i,i%6);
  now=runUntilRacing(now+50);
  game.keys.up=true;
  for(let j=0;j<8;j++) step(now+=50);
  const {player,rivals}=game.race;
  assert.ok(player.speed>0 && player.axles.accel>0,car.id);
  assert.equal(player.car.id,car.id);
  for(const v of [player,...rivals.filter(r=>!r.ghost)]) {
    assert.ok(Number.isFinite(v.axles.accel));
    const split=v.axles.split;
    assert.ok(v.car.specs.drive==='AWD' ? split>0 && split<1 :
      split===({FWD:1,RWD:0,'4WD':.5})[v.car.specs.drive]);
  }
}
console.log('Player and AI axle checks passed',layouts);
