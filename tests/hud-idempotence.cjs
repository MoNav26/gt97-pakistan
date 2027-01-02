'use strict';
const assert=require('node:assert/strict');
const {context,step,runUntilRacing,getElement}=require('./race-harness.cjs')({mapped:true});
const g=context.NFS_GAME;
const ids=['countdown','hudPos','hudPosOf','hudLap','hudTime','hudSpeed','hudGear','hudNitroVal','hudNitroHeatLabel','hudModeK','hudModeV','hudAssistK','hudAssistV','hudLiveBadge','hudStyleMult','hudStylePts','raceMsg','raceMsg2'];
const writes=Object.fromEntries(ids.map(id=>[id,0]));
for(const id of ids){
  const node=getElement(id);let text=node.textContent;
  Object.defineProperty(node,'textContent',{get:()=>text,set:v=>{text=v==null?'':String(v);writes[id]++;},configurable:true});
}
let now=0;
const reset=()=>{for(const id of ids)writes[id]=0;};
const car=g.cars.findIndex(c=>c.id==='civic96');
const stage=g.stages.findIndex(s=>s.id==='gwadar');
for(const mode of ['time','quick','checkpoint','knockout','champ']){
  g.startRace(mode,car,stage,{layout:'authentic',seed:970321});
  reset();
  now=runUntilRacing(now+50);
  assert.equal(getElement('countdown').textContent,'GO');
  assert.ok(writes.countdown<=7,'Stable countdown is rewritten every frame');
  const r=g.race;
  assert.equal(r.state,'racing');
  reset();
  for(let i=0;i<24;i++)step(now+=50);
  assert.equal(getElement('countdown').textContent,'');
  assert.equal(writes.countdown,1,mode+' repeated GO rewrites');
  assert.equal(getElement('hudLap').textContent,'1');
  assert.equal(writes.hudLap,0,mode+' rewrote stable lap');
  assert.ok(writes.hudTime>=20,mode+' clock stopped updating');
  assert.ok(getElement('hudTime').textContent);
  assert.equal(+getElement('hudSpeed').textContent,Math.round(r.player.speed));
  assert.ok(getElement('hudGear').textContent);
  if(mode==='time')assert.match(getElement('hudModeK').textContent,/Qualify/);
  if(mode==='checkpoint')assert.match(getElement('hudModeK').textContent,/Gate/);
  if(mode==='knockout')assert.match(getElement('hudModeK').textContent,/Knockout/);
  // A message clears once, but must not touch an empty node each frame.
  getElement('raceMsg').textContent='TEST ALERT';r.msgTimer=.06;
  reset();
  for(let i=0;i<5;i++)step(now+=50);
  assert.equal(getElement('raceMsg').textContent,'');
  assert.equal(writes.raceMsg,1,mode+' repeated clearing of empty message');
  console.log(mode,'HUD clock, countdown, mode, gear and message semantics pass');
}
