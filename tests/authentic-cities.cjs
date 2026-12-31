'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window=global;global.self=global;
require('../vendor/gt-engine.js');
require('../assets/terrain-pipeline/authentic-dem.js');require('../assets/terrain-pipeline/authentic-paths.js');
for(const n of ['route-data','street-data','route-geometry','terrain'])require('../vendor/'+n+'.js');
const cities=Object.keys(GTRoutesData);
for(const city of cities)require('../vendor/tracks/'+city+'.js');
function deviation(route,src,fit){
 let ox=route.originE,oy=route.originN;
 if(route.layout!=='authentic'){
   const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
   ox=avg(fit.east)-avg(route.east);oy=avg(fit.north)-avg(route.north);
 }
 let err=0;
 for(let i=0;i<route.N;i++){
  const e=route.east[i]+ox,n=route.north[i]+oy;let best=Infinity;
  for(let j=0;j<src.length;j++){
    const a=src[j],b=src[(j+1)%src.length],dx=b[0]-a[0],dz=b[1]-a[1],sq=dx*dx+dz*dz;if(!sq)continue;
    const t=Math.min(1,Math.max(0,((e-a[0])*dx+(n-a[1])*dz)/sq));
    best=Math.min(best,Math.hypot(e-a[0]-t*dx,n-a[1]-t*dz));
  }
  err+=best*best/route.N;
 }
 return Math.sqrt(err);
}
for(const city of cities){
 const old=GTRouteGeometry.get({id:city}),stage={id:city,layout:'authentic'},r=GTRouteGeometry.get(stage);
 assert.notEqual(r,old);assert.equal(r.N,old.N);assert.equal(r.start,old.start);assert.equal(r.layout,'authentic');assert.equal(old.layout,'arcade');
 const raw=GTRoutesData[city],src=Array.from({length:raw.length/3},(_,i)=>[raw[3*i]/10,raw[3*i+1]/10]);
 const ea=deviation(old,src,GTAuthenticPaths[city]),eb=deviation(r,src,GTAuthenticPaths[city]);
 assert.ok(eb<ea&&eb<8,city+' route error '+ea+' '+eb);
 const maxTurn=Math.max(...r.turn.map(Math.abs)),maxPitch=Math.max(...r.pitch.map(Math.abs));
 assert.ok(maxTurn<.15,city+' turn '+maxTurn);assert.ok(maxPitch<.22,city+' grade '+maxPitch);
 let differences=0,minSeparation=Infinity;
 for(let i=0;i<r.N;i++){
  const j=(i+1)%r.N;
  assert.ok(Math.abs(Math.hypot(r.east[j]-r.east[i],r.north[j]-r.north[i])-r.step)<.06,city+' segment '+i);
  const height=GTTerrain.sampleAuthentic(r,city,-r.east[i],r.north[i]);
  assert.ok(Number.isFinite(height),city+' DEM '+i);differences+=Math.abs(height-r.elevation[i])/r.N;
  // Test all distant-in-traversal point pairs; 15.2 m road ribbon clearance.
  for(let k=i+20;k<r.N;k++){
    if(r.N-(k-i)<20)continue;
    minSeparation=Math.min(minSeparation,Math.hypot(r.east[i]-r.east[k],r.north[i]-r.north[k]));
  }
 }
 assert.ok(minSeparation>=16.99,city+' nonlocal clearance '+minSeparation);
 const scene=new THREE.Scene(),buf=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)]));
 const track={N:r.N,route:r,stage};let tris=[];
 for(const tier of ['high','low']){
  for(let n=0;n<27;n++){
   const i=Math.floor(n*r.N/27);
   GTRouteGeometry.sample(r,i,.5,buf,10);GTTerrain.update(scene,track,buf,i,10,tier,0);
   const g=scene.children.find(k=>k.name==='Terrain · '+city),terrain=g.children[0];
   if(i===0)tris.push([tier,terrain.geometry.drawRange.count/3]);
   assert.ok(terrain.geometry.attributes.position.array.every(Number.isFinite),city+' terrain finite');
   const h=GTTerrain.surface(scene)(-r.east[i],r.north[i]);
   assert.ok(h&&h.y<r.elevation[i]-1.2&&!h.water,city+' road clearance '+i+' '+h?.y+' '+r.elevation[i]);
   const ix=terrain.geometry.index.array,used=terrain.geometry.drawRange.count;assert.ok(used>0&&used<=ix.length);
   if(n%9===0)for(let k=0;k<used;k+=3){assert.notEqual(ix[k],ix[k+1]);assert.notEqual(ix[k+1],ix[k+2]);assert.notEqual(ix[k+2],ix[k]);}
   if(city==='karachi'&&n===0){
    const water=g.children.find(o=>o.name==='Terrain · mapped sea');assert.ok(water,'mapped sea is absent');
    const coords=water.geometry.attributes.position.array;
    assert.ok(coords.length>0&&coords.every(Number.isFinite));
   }else if(city!=='karachi')assert.ok(!g.children.some(o=>o.name==='Terrain · mapped sea'));
  }
 }
 console.log(city, 'length km', (r.N*r.step/1000).toFixed(3),'RMS arcade/authentic',ea.toFixed(1),eb.toFixed(1),'min separation m',minSeparation.toFixed(2),'max turn/pitch',maxTurn.toFixed(3),maxPitch.toFixed(3),'mean terrain difference',differences.toFixed(2),'LOD triangles',tris);
 GTTerrain.dispose(scene);
}
console.log('Six authentic layouts and terrain LODs passed.');
