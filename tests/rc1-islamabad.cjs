// RC1-only slice: compare actual renderer batches in both modes.
'use strict';
const assert=require('node:assert/strict');
global.window=global;global.self=global;
require('../vendor/gt-engine.js');
require('../assets/terrain-pipeline/blocks.js');
require('../assets/terrain-pipeline/authentic-dem.js');
require('../assets/terrain-pipeline/authentic-paths.js');
const grad=()=>({addColorStop(){}});
const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(obj,key)=>obj[key]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
for(const f of ['route-data','street-data','route-geometry','terrain','city-blocks','tracks/islamabad','infill/islamabad','infill/islamabad-rc1'])require('../vendor/'+f+'.js');
const stage={id:'islamabad',layout:'authentic'},route=GTRouteGeometry.get(stage);
const rc=GTRC1Islamabad;
assert.equal(rc.N,route.N);assert.equal(rc.start,route.start);assert.deepEqual(rc.origin,[route.originE,route.originN]);assert.ok(rc.buildings.length>250);assert.equal(new Set(rc.ids).size,rc.buildings.length);
for(const [n,h,...ring] of rc.buildings){
 assert.ok(h>=4&&h<=12&&n>=0&&n<route.N);
 assert.ok(ring.length>=6&&ring.length%2===0&&ring.every(Number.isFinite));
 const side=Math.sign(ring[0]);
 assert.equal(route.gap[n]&(side>0?1:2),0);
 for(let j=0;j<ring.length;j+=2){
  assert.ok(ring[j]*side>=37&&ring[j]*side<=(side>0?route.left:route.right)[n]-4+1e-6);
  assert.ok(Math.abs(ring[j+1])<=38);
 }
}
const track={stage,route,N:route.N,segments:Array.from(route.junction,junction=>({junction}))};
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)]));
function run(enabled,low) {
 global.location={search:enabled?'?city-infill=near':'?city-infill=off'};
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x88bbee,.004);
 const results=[];
 // Sampling actual footage geometry for the densest area, plus the lap seam.
 const stations=[0,Math.floor(route.N*.125),Math.floor(route.N*.25),Math.floor(route.N*.375),Math.floor(route.N*.5),Math.floor(route.N*.625),Math.floor(route.N*.75),Math.floor(route.N*.875),route.N-1];
 for(const i of stations){
  GTRouteGeometry.sample(route,i,.5,path,10);
  GTTerrain.update(scene,track,path,i,10,low?'low':'high',0);
  GTCityBlocks.update(scene,track,path,i,10,low);
  const active=scene.children.filter(m=>m.name==='Mapped façades'||m.name==='Regional photographic façades'||m.name==='Blosm roof batch');
  assert.ok(active.length<=34);
  for(const mesh of active){assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite));}
  const visible=active.filter(m=>m.visible);
  const vertices=visible.reduce((n,m)=>n+Math.min(m.geometry.attributes.position.count,m.geometry.drawRange.count),0);
  results.push({station:i,draws:visible.length,vertices});
 }
 GTTerrain.dispose(scene);return results;
}
for(const low of [false,true]){
 const base=run(false,low),newer=run(true,low);
 assert.ok(newer.some((v,i)=>v.vertices>base[i].vertices),'No imported geometry visible');
 assert.ok(newer.every(v=>v.draws<=24),'Unbounded visible draw count');
 console.log(low?'Low':'High',JSON.stringify({baseline:base,rc1:newer}));
}
console.log('RC1 route checks and actual renderer batch comparison passed.');
