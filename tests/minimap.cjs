'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window=global;
require('../assets/terrain-pipeline/authentic-dem.js');
require('../assets/terrain-pipeline/authentic-paths.js');
for(const n of ['route-data','street-data','route-geometry'])require('../vendor/'+n+'.js');
// Execute the actual inline map projection, compass, and heading functions.
const text=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const begin=text.indexOf('  function mapFitter('),end=text.indexOf('  function drawTrackMap(',begin);
assert.ok(begin>=0&&end>begin);
const ctx=vm.createContext({Math,SEG_LEN:200});
vm.runInContext(text.slice(begin,end),ctx);
const {mapFitter,mapPlayerHeading,drawNorthCompass}=ctx;
const angleError=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const ids=['karachi','lahore','islamabad','peshawar','quetta','murree'];
for(const id of ids){
 require('../vendor/tracks/'+id+'.js');
 for(const layout of ['arcade','authentic']){
  const r=GTRouteGeometry.get({id,layout});
  assert.equal(r.layout,layout);
  const m=mapFitter(r.map,320,180,15);
  const origin=m([0,0]),east=m([100,0]),north=m([0,-100]);
  assert.ok(east[0]>origin[0]&&north[1]<origin[1]);
  assert.equal(east[1],origin[1]);assert.equal(north[0],origin[0]);
  assert.ok(Math.abs((east[0]-origin[0])-(origin[1]-north[1]))<1e-9);
  for(let i=0;i<r.N;i+=8){
   assert.equal(r.map[i/8][0],r.east[i]);assert.equal(r.map[i/8][1],-r.north[i]);
  }
  for(let i=0;i<r.N;i+=13){
   const j=(i+1)%r.N,k=(i+r.N-1)%r.N;
   const heading=mapPlayerHeading(r,i*200,0);
   const tangent=Math.atan2(-(r.north[j]-r.north[k]),r.east[j]-r.east[k]);
   assert.ok(angleError(heading,tangent)<.085,id+' '+layout+' '+i+' heading');
   assert.ok(angleError(mapPlayerHeading(r,i*200,.4),heading+.18)<1e-9);
   assert.ok(angleError(mapPlayerHeading(r,(i+r.N)*200,0),heading)<1e-9);
  }
 }
 console.log(id,'arcade/authentic north-up geographic projection and player heading passed');
}
for(const big of [true,false]){
 const calls=[],proxy=new Proxy({},{get:(_,k)=>(...a)=>calls.push([k,...a]),set:()=>true});
 drawNorthCompass(proxy,140,110,big);
 assert.ok(calls.some(([k,v])=>k==='fillText'&&v==='N'));
 assert.ok(!calls.some(([k])=>k==='rotate'),'Compass must never rotate');
}
console.log('Both map compass variants fixed north-up.');
