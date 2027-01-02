'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing,getElement,local}=require('./race-harness.cjs')({mapped:true});
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
for(const file of ['authentic-dem','authentic-paths'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/terrain-pipeline/'+file+'.js'),'utf8'),context);
const game=context.NFS_GAME, {keys,save}=game;
let now=0;
save.settings.laps=1;
function launch(mode,city,car='civic96') {
  Object.assign(keys,{up:false,down:false,left:false,right:false,nitro:false,handbrake:false});
  game.startRace(mode,game.cars.findIndex(c=>c.id===car),game.stages.findIndex(s=>s.id===city));
  now=runUntilRacing(now+50);
  return game.race;
}
function tick() { step(now+=50); }
function results() {
  const cash=save.cash;
  for(let i=0;i<40&&game.screen!=='results';i++) tick();
  assert.equal(game.screen,'results');
  assert.equal(cash,save.cash);
}
function drive(race) {
  // Continuous simulated key presses through the real game loop, no teleports.
  const p=race.player;
  keys.up=true;
  let maxX=0;
  for(let i=0;i<36000 && race.state==='racing';i++) {
    const {track}=race;
    const at=Math.floor(p.z/200), step=p.speed/3.6/track.metresPerSegment;
    let ahead=0, bend=0;
    for(let j=0;j<=step*.73;j++){
      const turn=track.segments[(at+j)%track.N].curve;
      if (j<=step*.19) bend+=turn;
      ahead=Math.max(ahead,Math.abs(turn));
    }
    const advisory=p.eff.topSpeed*(1.06-.065*Math.max(0,ahead-.65))*(1-.065*race.fx.rain);
    keys.down=p.speed>advisory+4;
    keys.up=!keys.down;
    const offset=p.x+p.steer*.135-.012*bend;
    keys.right=offset<-.045;
    keys.left=offset>.045;
    tick();
    maxX=Math.max(maxX,Math.abs(p.x));
  }
  assert.equal(race.state,'finished');
  assert.equal(p.lap,race.laps,race.stage.id+' '+race.mode+' '+race.finishReason);
  assert.equal(race.lapSplits.length,race.laps);
  for (const lap of race.lapSplits) assert.ok(lap.length===4&&lap.every(t=>t>0));
  const sum=race.lapSplits.flat().reduce((a,b)=>a+b,0);
  assert.ok(Math.abs(sum-p.finishTime)<1e-5);
  console.log(race.stage.id,race.mode,p.finishTime.toFixed(2),'s, max lateral',maxX.toFixed(3),'rank',race.results.playerPos,race.medal||'');
  results();
}

for(const layout of ['arcade','authentic']){
 save.settings.routeLayout=layout;const r=launch('time','murree');drive(r);
 const key=r.track.recordKey;assert.ok(save.best[key].lap);assert.equal(save.ghosts[key].pts.at(-1)[1],r.track.length);
 assert.equal(save.runHistory.at(-1).route,key);
}
assert.ok(save.best['murree-osm1']);assert.ok(save.best['murree-authentic1']);
save.settings.routeLayout='authentic';const r=launch('time','murree');assert.ok(r.ghost);assert.equal(r.track.recordKey,'murree-authentic1');
save.settings.difficulty='rookie';drive(launch('quick','murree'));
console.log('Completed authentic and arcade timed laps and authentic full AI race; separate records and ghosts passed.');

for(const city of ['karachi','lahore','islamabad','peshawar','quetta','gwadar','saltrange','swat','hunza']){
  for(const layout of ['arcade','authentic']){
    save.settings.routeLayout=layout;
    const r=launch('time',city);drive(r);
    const key=city+(layout==='arcade'?(['gwadar','saltrange','swat','hunza'].includes(city)?'-arcade1':'-osm1'):city==='lahore'?'-authentic2':'-authentic1');
    assert.equal(r.track.recordKey,key);
    assert.ok(save.best[key].lap);
    assert.equal(save.ghosts[key].pts.at(-1)[1],r.track.length);
    assert.equal(save.runHistory.at(-1).route,key);
  }
  save.settings.routeLayout='authentic';save.settings.difficulty='rookie';
  drive(launch('quick',city));
}
console.log('All ten arcade and authentic timed laps, authentic AI races and separate saves passed.');

for(const city of ['gwadar','saltrange','swat','hunza']){
 save.settings.routeLayout='authentic'; const r=launch('time',city);assert.ok(r.ghost);assert.equal(r.track.recordKey,city+'-authentic1');
 game.startRace('multiplayer',game.cars.findIndex(c=>c.id==='civic96'),game.stages.findIndex(s=>s.id===city),{layout:'authentic'});assert.equal(game.race.track.recordKey,city+'-arcade1');
}
console.log('All expansion ghost reloads and multiplayer Arcade isolation passed.');
