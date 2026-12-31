'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.window=global.self=global;
require('../vendor/gt-engine.js');require('../vendor/car-models.js');
THREE.TextureLoader.prototype.load=function(url,done){done(new THREE.Texture())};
const loader=new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const roster=vm.runInNewContext(fs.readFileSync('index.html','utf8').match(/window\.NFS_CARS\s*=\s*(\[[\s\S]*?\n\]);/)[1]);
const multi={lancer:2,merc70:2,e30:2,audi100:2,e46:4};
const added=new Set(['fx','khyber','bolan','hilux','civic95','sunny','w123','cultus2000','cuore2000','santro2000']);
function closestVertex(root,point){
 let best=Infinity;const v=new THREE.Vector3(),b=new THREE.Box3();
 root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;
  b.setFromObject(o);if(b.distanceToPoint(point)>best)return;
  const pos=o.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);best=Math.min(best,v.distanceTo(point));}
 });return best;
}
(async()=>{let count=0;for(const spec of roster){
 const id=spec.id,data=fs.readFileSync('assets/models/'+id+(['e30','city03','lancer','lancer03','e46','w210','accord','potohar'].includes(id)?'-original':'')+'.glb'),{scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
 NFSCarModels.registerExternalModel(id,scene);
 const high=NFSCarModels.buildCar(spec,spec.colors[0],{detail:'high'}),race=NFSCarModels.buildCar(spec,spec.colors[0],{detail:'race'});
 const a=high.userData.exhaustOutlets;
 assert.equal(a.length,multi[id]||1,id+' exhaust count');
 assert.deepEqual(race.userData.exhaustOutlets,a,id+' LOD must retain identical positions');
 assert.deepEqual(race.userData.exhaustLocal,a[0].slice(0,3));
 const tips=high.children.filter(o=>o.name==='GT97 tailpipe');
 assert.equal(tips.length,added.has(id)?1:0,id+' missing/duplicate authored tip');
 for(const [x,y,z,r] of a){
  assert.ok([x,y,z,r].every(Number.isFinite)&&Math.abs(x)<spec.dims[1]/2&&y>=.10&&y<.65&&z<-spec.dims[0]*.33&&r>=.02&&r<=.05,id+' invalid outlet');
  const point=new THREE.Vector3(x,y,z),dist=closestVertex(high,point);
  assert.ok(dist<.12,id+' outlet separated from mesh by '+dist.toFixed(3)+' m');
  if(added.has(id))assert.ok(tips.some(o=>o.position.distanceTo(point)<.00001));
  count++;
 }
 console.log(id,a.length,'outlet(s)',added.has(id)?'physical tip fitted':'existing geometry');
}
assert.equal(roster.length,32);console.log('All 32 measured models:',count,'outlets.');})().catch(e=>{console.error(e);process.exit(1)});
