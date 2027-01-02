'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
for(const f of ['vendor/route-data','vendor/street-data','vendor/route-geometry','assets/terrain-pipeline/authentic-dem','assets/terrain-pipeline/authentic-paths','vendor/geo-signage'])require('../'+f+'.js');
const catalogue=require('./track-catalogue.cjs');let before=0,after=0;
for(const stage of catalogue){
 const r=GTRouteGeometry.get(stage),boards=GTGeoSignage.roadBoards(stage.id,stage.layout,r.N,r.step),a=[...boards];
 assert.ok(a.length>=1&&a.length<=Math.floor(r.N/48)*.4,stage.id+'/'+stage.layout+' too frequent or absent');
 assert.equal(GTGeoSignage.roadBoards(stage.id,stage.layout,r.N,r.step),boards,'placement plan reused');
 for(let i=0;i<a.length;i++){
  const n=a[i],next=a[(i+1)%a.length],gap=(next-n+r.N)%r.N;
  assert.ok(a.length===1||gap*r.step>=188,stage.id+' boards too close');
  assert.ok(Math.min(n,r.N-n)*r.step>=59,stage.id+' board crowds the starting grid');
  assert.ok(GTGeoSignage.placeRoadBoard(stage.id,stage.layout,n,r.N,r.step));
  const label=GTGeoSignage.get(stage.id,stage.layout,n,r.N).primary;
  // The projected board must sit inside a stable named stretch, not at noise.
  const d=Math.round(18/r.step);
  assert.ok(label===GTGeoSignage.get(stage.id,stage.layout,(n+r.N-d)%r.N,r.N).primary||label===GTGeoSignage.get(stage.id,stage.layout,(n+d)%r.N,r.N).primary);
 }
 before+=Math.floor(r.N/48);after+=a.length;console.log(stage.id,stage.layout,Math.floor(r.N/48),'former repetitive district boards ->',a.length,'stretch boards');
}
assert.equal(catalogue.length,20);
assert.ok(after<before*.3);
const districts=fs.readFileSync('vendor/districts.js','utf8'),race=fs.readFileSync('vendor/three-race.js','utf8');
assert.ok(districts.includes('Math.abs(bend) > 1.7 && side === Math.sign(bend)'),'curve chevrons removed');
assert.ok(districts.includes('boardPlan.has(n)')&&districts.includes('boardPadding')&&race.includes('Districts owns the single stretch-entrance/exit placement policy'));
console.log(before,'old regular boards ->',after,'stretch entrance/exit boards; curve warnings retained.');
