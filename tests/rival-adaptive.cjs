'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const assert=require('node:assert/strict');
const checkout=path.resolve(__dirname,'..');
const {context,step,runUntilRacing}=require(path.join(checkout,'tests/race-harness.cjs'))({mapped:true});
context.atob=atob;context.btoa=btoa;
for(const n of ['authentic-dem','authentic-paths','authentic-expansion-surroundings'])vm.runInContext(fs.readFileSync(path.join(checkout,'assets/terrain-pipeline/'+n+'.js'),'utf8'),context);
const g=context.NFS_GAME;let now=0;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function drive(r){
 const p=r.player, car=p.eff, t=r.track, v=p.speed/3.6, seg=t.segments[Math.floor(p.z/200)%t.N], surface=1-(r.fx.rain>.25?r.fx.rain*.18:0)-(r.fx.dust>.25?r.fx.dust*.1:0);
 const speedPct=p.speed/car.topSpeed, grip=clamp(car.handling/76,.56,1.42)*surface;
 const cent=seg.curve*.132*Math.pow(clamp(p.speed/110,0,2.5),1.52)/Math.max(.83,surface);
 const steer=clamp(cent/Math.max(.45,(.76+1.05*speedPct)*grip*.90)-p.x*1.5,-1,1);
 const weather=1-.088*r.fx.rain-.04*r.fx.dust;let target=car.topSpeed;
 for(let i=0;i<Math.ceil((v*v/13+18)/t.metresPerSegment);i+=3){
  let c=Math.abs(t.segments[(Math.floor(p.z/200)+i)%t.N].curve);
  const apex=Math.max(58,car.topSpeed*(1.03+clamp((car.handling-65)*.002,-.065,.065)-.077*Math.max(0,c-.65))*weather);
  target=Math.min(target,Math.sqrt(apex*apex+2*6.6*i*t.metresPerSegment*12.96));
 }
 const brake=clamp((p.speed-target)/7,0,1);
 context.NFSPlatform.getAxes=()=>({active:true,steer,throttle:brake>.12?0:1,brake,handbrake:false,nitro:false});
}
const scores=new Map();
const cases=[['murree','arcade','civic96'],['karachi','arcade','accord03'],['saltrange','authentic','mehran']];
for(const [city,layout,id] of cases)for(const mode of ['rookie','racer','elite']){
 g.save.settings.handling='arcade';g.save.settings.difficulty=mode;g.save.settings.laps=1;g.save.settings.traffic=false;
 Object.assign(g.keys,{up:false,down:false,left:false,right:false,handbrake:false,nitro:false});context.NFSPlatform.getAxes=()=>null;
 g.startRace('quick',g.cars.findIndex(c=>c.id===id),g.stages.findIndex(s=>s.id===city),{layout,seed:970421});now=runUntilRacing(now+50);const r=g.race,p=r.player;
 r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];r.fx.rain=0;r.fx.dust=0;r.fx.gust=0;
 let maxX=0;let bestGap=-Infinity;
 while(r.state==='racing'&&r.time<420){
  const old=r.rivals.map(b=>[b.lap*r.track.length+b.z,b.speed]);
  drive(r);step(now+=50);
  for(let i=0;i<old.length;i++){
    const b=r.rivals[i],advance=(b.lap*r.track.length+b.z-old[i][0])*r.track.metresPerSegment/200;
    assert.ok(advance<=(Math.max(b.speed,old[i][1])/3.6*.051+.12),'rivals move by speed and timestep, not position jumps');
  }
  maxX=Math.max(maxX,Math.abs(p.x));bestGap=Math.max(bestGap,Math.max(...r.rivals.map(b=>(b.lap-p.lap)*r.track.length+b.z-p.z))*r.track.metresPerSegment/200);}
 const lead=r.rivals.reduce((a,b)=>b.lap*r.track.length+b.z>a.lap*r.track.length+a.z?b:a);
 const gap=((lead.lap-p.lap)*r.track.length+lead.z-p.z)*r.track.metresPerSegment/200;
 const bestTime=Math.min(...r.rivals.filter(a=>a.finished&&Number.isFinite(a.finishTime)).map(a=>a.finishTime));
 const score=Number.isFinite(bestTime)?r.time/bestTime:lead.lap+lead.z/r.track.length;
 assert.equal(r.state,'finished');assert.ok(maxX<1.02);
 assert.ok(r.rivals.every(a=>a.z>=0&&a.z<r.track.length&&a.nosSpent>=0&&Math.abs(a.x)<=.9));
 if(mode==='rookie')assert.ok(score>=.72&&score<.95,city+' approachable rookie '+score);
 if(mode==='racer')assert.ok(score>=.84&&score<1.09,city+' competitive racer '+score);
 if(mode==='elite')assert.ok(score>=.96&&score<1.23,city+' tight elite '+score);
 const key=city+'-'+id;const list=scores.get(key)||[];list.push(score);scores.set(key,list);
 if(city==='karachi'&&mode==='elite')assert.equal(r.rivals.filter(a=>a.car.id===id).length,1,'one equivalent top-end contender');
 console.log(JSON.stringify({city,layout,id,mode,time:r.time,state:r.state,hit:p.hitCount,maxX:+maxX.toFixed(2),gap:+gap.toFixed(1),leader:lead.car.id,leadTime:lead.finishTime,leaderPct:+((lead.lap+lead.z/r.track.length)*100).toFixed(1),bestGap:+bestGap.toFixed(1),rivals:r.rivals.map(a=>[a.car.id,+((a.lap+a.z/r.track.length)*100).toFixed(1),a.finishTime,a.hitCount])}));
}

for(const [key,values] of scores){assert.ok(values[0]+.025<values[1]&&values[1]+.015<values[2],key+' ordered difficulty');}
function scene(city='gwadar',layout='authentic'){
 g.save.settings.handling='arcade';g.save.settings.difficulty='elite';g.save.settings.laps=3;g.save.settings.traffic=true;
 context.NFSPlatform.getAxes=()=>null;
 g.startRace('quick',g.cars.findIndex(c=>c.id==='civic96'),g.stages.findIndex(s=>s.id===city),{layout,seed:970421});now=runUntilRacing(now+50);
 const r=g.race,b=r.rivals[0];r.rivals=[b];r.track.traffic=[];r.track.context=[];r.potholes=[];r.hazards=[];r.fx.rain=0;r.fx.dust=0;r.fx.gust=0;
 r.player.z=r.track.length*.48;r.player.x=1.3;r.player.speed=0;
 r.time=15;return {r,b,t:r.track};
}
function tick(n){for(let i=0;i<n;i++)step(now+=50);}
function prepare(r,b,k,speed=145){Object.assign(b,{z:k*200,x:0,speed,lap:0,finished:false,eliminated:false,targetX:0,cruiseLine:0,planIn:0,laneLock:0,collisionCd:0,respawnGhost:0,wreckTimer:0,hitCount:0,nitro:0});r.player.x=1.3;}
function bus(t,k,x,speed=40){return {kind:'bus',z:k*200,x,baseLane:x,width:1.28,speed,cruise:speed,slowAt:-1,slowSpeed:speed,weaveAmp:0};}
{
 const {r,b,t}=scene();const k=t.segments.findIndex((_,i)=>i>70&&t.segments.slice(i,i+Math.ceil(130/t.metresPerSegment)).every(v=>Math.abs(v.curve)<.25));
 assert.ok(k>0);prepare(r,b,k,145);
 const gap=Math.ceil(28/t.metresPerSegment);t.traffic=[bus(t,k+gap,0)];
 const start=b.z;tick(66);
 console.log('actual traffic pass',{k,learned:b.learnedPasses,confidence:b.passConfidence,contacts:b.aiContacts,x:b.x,advanced:(b.z-start)/200*t.metresPerSegment});
 assert.ok(b.learnedPasses>=1&&b.passConfidence>0,'successful safe pass changes later encounter confidence');
 assert.ok(!b.aiContacts&&b.z>start,'safe pass earns no collision benefit');
 // A completely blocked road must brake rather than pass through traffic.
 prepare(r,b,k,145);t.traffic=[-.64,0,.64].map(x=>bus(t,k+Math.ceil(95/t.metresPerSegment),x,30));tick(125);
 assert.ok(b.speed<55&&!b.wreckTimer,'blocked lanes enforce following pace');
}
{
 const {r,b,t}=scene('murree','arcade');const k=t.segments.findIndex((v,i)=>i>80&&Math.abs(v.curve)>3.1&&t.segments.slice(i,i+4).every(q=>Math.abs(q.curve)>2.9));assert.ok(k>0);
 prepare(r,b,k,80);t.context=[{z:k*200,x:0,r:.45,halfLen:300,hard:true,speed:0}];tick(1);
 const sector=Math.floor(b.z/t.length*32)%32;
 assert.ok(b.aiContacts>0&&b.courseRisk?.[sector]?.risk>0,'real contact creates bounded course memory');
 t.context=[];const mem=b.courseRisk[sector];prepare(r,b,k,80);b.lap=1;mem.lap=1;tick(1);const unlearned=b.pace;
 prepare(r,b,k,80);b.lap=1;mem.lap=0;tick(1);const learned=b.pace;
 console.log('actual next lap memory',{sector,unlearned,learned,risk:mem.risk});
 assert.ok(learned<unlearned&&learned>unlearned*.90,'memory is bounded cautious pace, not speed cheat');
}
console.log('Solo Arcade actual input, class pace, difficulty, traffic outcomes and bounded learning passed.');
