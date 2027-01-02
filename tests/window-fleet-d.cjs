const fs=require('fs'),cp=require('child_process'),assert=require('assert/strict'),vm=require('vm');
const {loader,ids,components,stats}=require('../tools/window-fleet-d-components.cjs');
require('../vendor/car-models.js');
const base='e26aa7581756a97bf59296ea0866f24e507c496a';
const expected={cuore2000:6,santro2000:6,baleno99:6,corolla02:6,civic01:8,accord03:8};
function unpack(raw){let n=raw.readUInt32LE(12);return {j:JSON.parse(raw.subarray(20,20+n)),bin:raw.subarray(28+n,28+n+raw.readUInt32LE(20+n))};}
const roster=vm.runInNewContext(fs.readFileSync('index.html','utf8').match(/window\.NFS_CARS\s*=\s*(\[[\s\S]*?\n\]);/)[1]);
(async()=>{for(const id of ids){const f='assets/models/'+id+'.glb',old=unpack(cp.execFileSync('git',['show',base+':'+f],{maxBuffer:20e6})),raw=fs.readFileSync(f),n=unpack(raw),j=n.j;
assert.ok(n.bin.subarray(0,old.bin.length).equals(old.bin),id+' original mesh/image byte prefix changed');
assert.deepEqual(j.nodes,old.j.nodes,id+' node transforms changed');
assert.deepEqual(j.bufferViews.slice(0,old.j.bufferViews.length),old.j.bufferViews);
assert.deepEqual(j.accessors.slice(0,old.j.accessors.length),old.j.accessors);
for(let k=0;k<old.j.meshes.length;k++){const src=old.j.meshes[k],dst=j.meshes[k];for(let i=0;i<src.primitives.length;i++){const a=src.primitives[i],b=dst.primitives[i];if(j.materials[b.material]?.name==='GT_PaneGlass')continue;assert.deepEqual(a,b,id+' non-pane primitive '+k+':'+i+' changed');}}
for(let k=0;k<old.j.materials.length;k++){let a=old.j.materials[k],b=j.materials[k];if((id==='baleno99'&&a.name==='glass_trim_low')||(id==='civic01'&&a.name==='darkglass'))continue;assert.deepEqual(a,b,id+' unrelated material changed');}
const {scene}=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');scene.updateMatrixWorld(true);let count=0,faces=0,lamps=0;
scene.traverse(o=>{if(!o.isMesh)return;if(o.material.name==='GlassLights')lamps+=o.geometry.index.count/3;if(o.material.name!=='GT_PaneGlass')return;assert(o.material.transparent&&o.material.opacity<.5&&o.material.side===THREE.DoubleSide);for(const part of components(o)){const s=stats(part);assert.equal(s.neg,0,id+' reversed pane');assert.equal(s.dup,0,id+' duplicate pane');assert.equal(s.nonmanifold,0,id+' nonmanifold pane');assert.equal(s.deg,0,id+' degenerate pane');assert(s.boundary>0,id+' double skin');
// A representative interior and exterior ray hits this same surface once,
// not two overlapping closed skins. Test each measured pane with real GLTFLoader.
const tri=part.tri[Math.floor(part.tri.length*.43)], [a,b,c]=tri.map(k=>part.p[k]),center=a.clone().add(b).add(c).divideScalar(3),normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),step=.002;
for(const sign of [-1,1]){const ray=new THREE.Raycaster(center.clone().addScaledVector(normal,step*sign),normal.clone().multiplyScalar(-sign),0,step*1.8);const hits=ray.intersectObject(o,false);assert(hits.length===1,id+' same-pane inside/outside ray expected one sheet, got '+hits.length);}
faces+=s.n;count++;}});
assert.equal(count,expected[id]);if(id==='santro2000')assert.equal(lamps,180);
NFSCarModels.registerExternalModel(id,scene);
const spec=roster.find(c=>c.id===id);assert(spec,id);
for(const detail of ['showroom','race']){const g=NFSCarModels.buildCar(spec,'#41678a',{detail,driver:true,livery:{tintStrength:0}});assert(g.userData.isExternalGLB);g.updateMatrixWorld(true);let panes=0;g.traverse(o=>{if(!o.isMesh||!o.visible)return;let m=o.material;if(m?.userData?.gtGlass){assert(m.transparent&&m.opacity<.9&&!m.depthWrite);panes++;}if(id==='santro2000'&&m?.name==='GlassLights')assert(!m.userData?.gtGlass);});assert(panes>0,id+' real runtime glazing');assert.equal(g.userData.wheels.length,4);}
console.log('PASS',id,count+' panes',faces+' triangles',lamps+' preserved lens triangles',raw.length+' bytes');}
})().catch(e=>{console.error(e);process.exit(1)});
