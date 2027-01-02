'use strict';
// Actual district instance transforms across the full catalogue, no GPU needed.
const assert=require('node:assert/strict');global.window=global.self=global;
if(process.env.GT_WEBGL1)global.THREE=require('../vendor/three.min.js');else require('../vendor/gt-engine.js');
const grad=()=>({addColorStop(){}}),ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
for(const s of ['route-data','street-data','route-geometry','three-shaders','regional-trees','districts']) require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const catalogue=require('./track-catalogue.cjs');assert.equal(catalogue.length,20);
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)])),behind=10,project=()=>({x:0,y:0,z:0,yaw:0,pitch:0});
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x99aabb,.004);scene.add(new THREE.DirectionalLight());
const keys=['spray','pine','leaf','trunk','stem','palmStem'];
for(const stage of catalogue){
 const route=GTRouteGeometry.get(stage),N=route.N,segments=Array.from(route.junction,(junction,i)=>({junction,junctionGap:route.gap[i],clearanceLeft:route.left[i],clearanceRight:route.right[i],curve:5.4*Math.tanh(route.turn[i]*17)}));
 const track={route,stage,segments,N,traffic:[]},race={stage,track,player:{x:0,z:0,speed:2,car:{}},rivals:[],fx:{rain:stage.weather==='rain'?1:0}};
 const peak={};let samples=0;
 for(const tier of ['high','low'])for(let n=0;n<N;n+=48){
  GTRouteGeometry.sample(route,n,.33,path,behind);race.time=n*.07;Districts.update(THREE,scene,race,path,behind,n,tier,.2,project);samples++;
  for(const m of scene.children){
   if(!m.isInstancedMesh||!keys.includes(m.name.replace('District / ','')))continue;
   const key=m.name.replace('District / ','');peak[key]=Math.max(peak[key]||0,m.count);assert.ok(m.count<m.instanceMatrix.count,`${stage.id}/${stage.layout} ${tier} ${n} saturated ${m.name} ${m.count}`);
   const values=m.instanceMatrix.array;for(let j=0;j<m.count*16;j++)assert.ok(Number.isFinite(values[j]),`${stage.id}/${stage.layout} ${tier} invalid ${key} transform`);
  }
 }
 console.log(`${stage.id}/${stage.layout} ${samples} district samples`,JSON.stringify(peak));
}
