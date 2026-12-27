'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing,getElement,local}=require('./race-harness.cjs')({mapped:true});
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
for (const {id} of game.stages) {
  const race=launch('time',id);
  drive(race);
  const key=race.track.recordKey;
  const ghost=save.ghosts[key];
  assert.equal(ghost.pts[0][1],0);
  assert.equal(ghost.pts.at(-1)[1],race.track.length);
  assert.equal(save.best[key].splits.length,4);
  assert.ok(race.bestTrace.every(s=>s>=0));
  assert.match(getElement('resultsTable').innerHTML,/km\/h peak/);
  assert.ok(save.medals[id]?.pace);
  const retry=launch('time',id);
  assert.ok(retry.ghost);
  tick();
  assert.equal(getElement('hudModeK').textContent,'S1 · Ghost');
}
save.settings.difficulty='rookie';
for (const {id} of game.stages) drive(launch('quick',id));
save.settings.difficulty='racer';
const blitz=launch('checkpoint','islamabad','mehran');
drive(blitz);
assert.equal(blitz.checkpoint.passed,12);
assert.ok(JSON.parse(local.get('nfs2pk_save_v1')).medals.islamabad.blitz);
const loss=launch('checkpoint','murree');
loss.checkpoint.timer=.005;
tick();
assert.equal(loss.finishReason,'TIME UP');
results();
const ko=launch('knockout','karachi');
for (let cut=1;cut<=4;cut++) {
  const racers=ko.rivals.filter(r=>!r.eliminated);
  const last=racers.pop();
  ko.player.lap=cut;
  tick();
  if(racers.length)assert.equal(last.eliminated,false,'A lone leader cannot eliminate someone');
  for (const rival of racers) rival.lap=cut;
  tick();
  assert.ok(last.eliminated);
}
const winner=ko.rivals.find(r=>!r.eliminated);
winner.lap=5;winner.finished=true;winner.finishTime=ko.time;
tick();
assert.ok(ko.player.eliminated);
assert.equal(ko.results.playerPos,2);
assert.equal(ko.results.rows.at(-1).name,ko.rivals.at(-1).name);
results();
assert.equal(getElement('resultsTitle').textContent,'Knocked Out');
save.settings.difficulty='rookie';
let points=0;
for (const [i,{id}] of game.stages.entries()) {
  const round=launch('champ',id);
  drive(round);
  assert.equal(round.laps,2);
  assert.equal(save.champ.round,i+1);
  points+=round.results.points;
  assert.equal(save.champ.points.You,points);
  assert.equal(save.champ.active,i<game.stages.length-1);
  if (save.medals[id]?.podium) assert.equal(round.medalBonus,0);
}
assert.ok(save.champ.winner);
assert.equal(JSON.parse(local.get('nfs2pk_save_v1')).champ.winner,save.champ.winner);
const win=launch('knockout','islamabad');
drive(win);
assert.equal(win.results.playerPos,1);
assert.equal(win.medal,'Knockout');
assert.equal(win.medalBonus,20000);
console.log('Season checks passed');
