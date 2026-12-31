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
for(const f of ['route-data','street-data','route-geometry','terrain','city-blocks','tracks/islamabad','infill/islamabad','infill/islamabad-rc1','infill/islamabad-rc2-city'])require('../vendor/'+f+'.js');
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
 global.location={search:enabled?'?rc2-pilot=1':'?rc1-pilot=1'};
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x88bbee,.004);
 const results=[];
 const stations=[0,768,1632,1824,2208,2904,3168,3480,4008,route.N-1];
 for(const i of stations){
  GTRouteGeometry.sample(route,i,.5,path,10);
  GTTerrain.update(scene,track,path,i,10,low?'low':'high',0);
  GTCityBlocks.update(scene,track,path,i,10,low);
  const foreground=scene.children.filter(m=>m.visible&&(m.name==='Mapped façades'||m.name==='Regional photographic façades'||m.name==='Blosm roof batch'));
  const tiles=scene.children.filter(m=>m.name==='OpenCities middle-distance tile');
  const visible=tiles.filter(m=>m.visible);
  for(const mesh of tiles){assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite));}
  const vertices=visible.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  const near=foreground.reduce((n,m)=>n+Math.min(m.geometry.attributes.position.count,m.geometry.drawRange.count),0);
  results.push({station:i,near,nearDraws:foreground.length,draws:visible.length,tri:vertices/3,buildings:visible.reduce((n,m)=>n+m.userData.buildings,0),cached:tiles.length});
 }
 GTTerrain.dispose(scene);return results;
}
const d=GTRC2City;
assert.equal(d.N,route.N);assert.equal(d.start,route.start);assert.deepEqual(d.origin,[route.originE,route.originN]);assert.equal(d.stats.accepted,d.ids.length);assert.equal(new Set(d.ids).size,d.ids.length);
for(const low of [false,true]){
 const base=run(false,low),newer=run(true,low);
 assert.deepEqual(newer.map(v=>[v.near,v.nearDraws]),base.map(v=>[v.near,v.nearDraws]),'Foreground changed!');
 assert.ok(newer.some(v=>v.draws>0),'No city geometry drawn');
 assert.ok(newer.every(v=>v.tri<10000&&v.draws<60&&v.cached<90),'Unbounded render/cache cost');
 console.log(low?'Low':'High',JSON.stringify(newer));
}
console.log('RC2 city proof: same visible foreground vertices and draw counts, bounded finite city tiles.');
