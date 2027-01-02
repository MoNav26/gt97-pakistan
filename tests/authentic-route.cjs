'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window=global;global.self=global;require('../vendor/gt-engine.js');
require('../assets/terrain-pipeline/authentic-dem.js');require('../assets/terrain-pipeline/authentic-paths.js');for(const n of ['route-data','street-data','route-geometry','terrain'])require('../vendor/'+n+'.js');require('../vendor/tracks/murree.js');
const old=GTRouteGeometry.get({id:'murree'}),stage={id:'murree',layout:'authentic'},r=GTRouteGeometry.get(stage);
assert.notEqual(r,old);assert.equal(r.N,old.N);assert.equal(r.start,old.start);assert.equal(r.layout,'authentic');assert.equal(old.layout,'arcade');
const raw=GTRoutesData.murree, cumulative=[0],src=[];
for(let i=0;i<raw.length;i+=3){src.push([raw[i]/10,raw[i+1]/10]);let j=(i+3)%raw.length;cumulative.push(cumulative.at(-1)+Math.hypot(raw[j]-raw[i],raw[j+1]-raw[i+1])/10);}
function deviation(route){
 const x=route.east,y=route.north;
 let ox=route.originE,oy=route.originN;
 if(route.layout!=='authentic'){
   const fit=GTAuthenticPaths.murree;ox=fit.east.reduce((a,b)=>a+b,0)/fit.count-x.reduce((a,b)=>a+b,0)/x.length;
   oy=fit.north.reduce((a,b)=>a+b,0)/fit.count-y.reduce((a,b)=>a+b,0)/y.length;
 }
 let err=0;
 for(let i=0;i<route.N;i++){
  const e=x[i]+ox,n=y[i]+oy;let best=Infinity;
  for(let j=0;j<src.length;j++){const a=src[j],b=src[(j+1)%src.length],dx=b[0]-a[0],dz=b[1]-a[1],sq=dx*dx+dz*dz;if(!sq)continue;
    const t=Math.min(1,Math.max(0,((e-a[0])*dx+(n-a[1])*dz)/sq));best=Math.min(best,Math.hypot(e-a[0]-t*dx,n-a[1]-t*dz));}
  err+=best*best/route.N;
 }
 return Math.sqrt(err);
}
const ea=deviation(old),eb=deviation(r);
assert.ok(eb<ea && eb<8,ea+' '+eb);assert.ok(Math.max(...r.turn.map(Math.abs))<.15);
assert.ok(Math.max(...r.pitch.map(Math.abs))<.22);
let differences=0;
for(let i=0;i<r.N;i++){
 const j=(i+1)%r.N;assert.ok(Math.abs(Math.hypot(r.east[j]-r.east[i],r.north[j]-r.north[i])-r.step)<.06);
 const height=GTTerrain.sampleAuthentic(r,'murree',-r.east[i],r.north[i]);assert.ok(Number.isFinite(height));
 differences+=Math.abs(height-r.elevation[i])/r.N;
}
const scene=new THREE.Scene(),buf=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)]));
const track={N:r.N,route:r,stage};let tris=[];
for(const tier of ['high','low']){
 for(let i=0;i<r.N;i+=17){
  GTRouteGeometry.sample(r,i,.5,buf,10);GTTerrain.update(scene,track,buf,i,10,tier,0);
  const terrain=scene.children.find(k=>k.name==='Terrain · murree').children[0];
  if(i===0)tris.push([tier,terrain.geometry.drawRange.count/3]);
  assert.ok(terrain.geometry.attributes.position.array.every(Number.isFinite));
  const h=GTTerrain.surface(scene)(-r.east[i],r.north[i]);assert.ok(h&&h.y<r.elevation[i]-1.2,'road clearance '+i+' '+h?.y+' '+r.elevation[i]);
  const ix=terrain.geometry.index.array,used=terrain.geometry.drawRange.count;assert.ok(used>0&&used<=ix.length);
  if(i%170===0)for(let k=0;k<used;k+=3){assert.notEqual(ix[k],ix[k+1]);assert.notEqual(ix[k+1],ix[k+2]);assert.notEqual(ix[k+2],ix[k]);}
 }
}
console.log('Murree geographic RMS error (metres): arcade',ea.toFixed(1),'authentic',eb.toFixed(1),'mean route vs terrain difference',differences.toFixed(1),'terrain LOD triangles',tris);
GTTerrain.dispose(scene);
const {context}=require('./race-harness.cjs')({mapped:true});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/terrain-pipeline/authentic-dem.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/terrain-pipeline/authentic-paths.js'),'utf8'),context);
const game=context.NFS_GAME,stageIdx=game.stages.findIndex(s=>s.id==='murree'),car=game.cars.findIndex(c=>c.id==='civic96');
game.save.settings.routeLayout='authentic';game.startRace('time',car,stageIdx);assert.equal(game.race.track.recordKey,'murree-authentic1-steer1-drift2');
game.startRace('time',car,stageIdx,{layout:'arcade'});assert.equal(game.race.track.recordKey,'murree-osm1-steer1-drift2');
game.startRace('multiplayer',car,stageIdx,{layout:'authentic'});assert.equal(game.race.track.recordKey,'murree-osm1-steer1-drift2');
console.log('Separate race keys, alternate layout override and multiplayer default passed.');
