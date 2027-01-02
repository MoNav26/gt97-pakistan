'use strict';
const assert=require('node:assert/strict');global.window=global.self=global;
if(process.env.GT_WEBGL1)global.THREE=require('../vendor/three.min.js');else require('../vendor/gt-engine.js');
const grad=()=>({addColorStop(){}}),ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
require('../vendor/three-shaders.js');require('../vendor/regional-trees.js');require('../vendor/env-models.js');
const {choose}=GTRegionalTrees,seen=new Set(),mats=new Map();let checked=0;
for(const zone of ['spur','summit','exposed','hanna-lake','jinnah-road','urak-valley'])for(let seed=0;seed<48;seed++){
 const r=choose('hunza',zone,seed,true,'tree');if(r.key==='poplar')continue; // retained licensed columnar GLB, not loaded in CPU-only test
 const obj=NFSEnvModels.getProp('hunza','tree',seed,{id:zone},true);
 assert.ok(obj?.userData._isFoliageGLB&&obj.userData.regionalSpecies===r.key);
 obj.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(obj),size=box.getSize(new THREE.Vector3());
 assert.ok(box.min.y>=-.12&&box.min.y<.12,`${r.key} root ${box.min.y}`);
 assert.ok(size.y>=1.2&&size.y<=9&&size.x<=7&&size.z<=7,`${r.key} implausible ${size.toArray()}`);
 const trunk=new THREE.Box3().setFromObject(obj.children[0]);let leaves=0;
 for(const leaf of obj.children.filter(x=>x.material?.alphaTest)){
  leaves++;const b=new THREE.Box3().setFromObject(leaf);
  assert.ok(b.min.y<=trunk.max.y&&b.max.y>=trunk.min.y,`${r.key} floating crown`);
  assert.ok(leaf.material.userData._nfsShared);
  if(mats.has(r.key))assert.equal(leaf.material,mats.get(r.key));else mats.set(r.key,leaf.material);
 }
 assert.ok(leaves>=3&&leaves<=4);if(r.key==='tamarisk'||r.key==='juniper')assert.ok(Math.max(size.x,size.z)/size.y<1.5,`Dry highland ${r.key} umbrella`);
 seen.add(r.key);checked++;
}
for(const key of ['tamarisk','juniper','apricot','mulberry','willow'])assert.ok(seen.has(key),key);
console.log(`Verified ${checked} compact grounded regional props on Three r${THREE.REVISION}; ${seen.size} Hunza forms, shared materials and connected trunk/crown bounds.`);
