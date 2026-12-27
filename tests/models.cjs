const fs = require('node:fs');
const assert = require('node:assert/strict');
global.window = global.self = global;
if (process.env.GT_WEBGL1) {
  global.THREE = require('../vendor/three.min.js');
  global.MeshoptDecoder = require('../vendor/meshopt_decoder.js');
  require('../vendor/GLTFLoader.js');
} else {
  require('../vendor/gt-engine.js');
  assert.equal(THREE.REVISION,'187');
}
require('../vendor/car-models.js');
// Node has no image elements. Exercise real GLB parsing, decoding and transforms.
THREE.TextureLoader.prototype.load = function (url, done) { done(new THREE.Texture()); };
const loader = new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function triangleCount(root) {
  let count = 0;
  root.traverse(o => {
    if (o.isMesh) count += (o.geometry.index || o.geometry.attributes.position).count / 3;
  });
  return count;
}

function verifyWheels(id, model, wheels, scene) {
  assert.equal(wheels.length,4,id+' should have exactly four pivots');
  assert.equal(wheels.filter(w=>w.userData.front).length,2,id+' front axle');
  const corners=new Set(), moving=new Set();
  for (const wheel of wheels) {
    assert.ok(wheel.children.length,id+' empty wheel');
    wheel.traverse(o=>moving.add(o));
    const wheelBox=new THREE.Box3().setFromObject(wheel,true);
    const before=wheelBox.getCenter(new THREE.Vector3());
    corners.add(Math.sign(before.x)*(before.z>0?2:1));
    assert.ok(Math.abs(wheelBox.min.y)<.025,id+' tyre must reach road');
    assert.ok(wheel.userData.radius>.18 && wheel.userData.radius<.56,id+' wheel radius');
    assert.equal(wheel.userData.front,before.z>0,id+' steer front wheels');
    const sample=wheel.children[0];
    const original=sample.matrixWorld.clone();
    wheel.rotation.x=Math.PI/2;
    if (wheel.userData.front) wheel.rotation.y=.25;
    model.updateMatrixWorld(true);
    assert.ok(!original.equals(sample.matrixWorld),id+' wheel stayed static');
    const after=wheelBox.setFromObject(wheel,true).getCenter(new THREE.Vector3());
    assert.ok(before.distanceTo(after)<.065,id+' wheel shifted sideways');
    wheel.rotation.x=wheel.rotation.y=0;
  }
  assert.equal(corners.size,4,id+' each corner needs its own wheel');
  model.updateMatrixWorld(true);
  // A pivot can animate just a rim while leaving the entire tread behind.
  // The Khyber has a low-slung engine, so check its tyre meshes individually.
  model.traverse(o=>{
    if (!o.isMesh || moving.has(o)) return;
    if (id==='khyber' && !/tyre|tire|wheel/i.test(o.material.name)) return;
    assert.ok(new THREE.Box3().setFromObject(o,true).min.y>.05,id+' static tread on '+o.name);
  });
  if (['fx','mehran','swift','civic95','accord','lancer03'].includes(id)) {
    assert.equal(triangleCount(model),triangleCount(scene),id+' lost or duplicated triangles');
  }
}
async function run() {
  const html=fs.readFileSync('index.html','utf8');
  const roster=require('node:vm').runInNewContext(html.match(/window\.NFS_CARS\s*=\s*(\[[\s\S]*?\n\]);/)[1]);
  for (const spec of roster) {
    const id=spec.id, f=id+'.glb';
    const data=fs.readFileSync('assets/models/'+f);
    const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
    NFSCarModels.registerExternalModel(id,scene);
    const car=NFSCarModels.buildCar(spec,'#e46622',{detail:'high'});
    const model=car.children[0];
    const box=new THREE.Box3().setFromObject(model,true);
    const size=box.getSize(new THREE.Vector3());
    assert.ok(car.userData.isExternalGLB,id);
    assert.ok(Math.abs(size.z-spec.dims[0]) < .001,id+' length');
    assert.ok(Math.abs(box.min.y)<.001,id+' contact');
    assert.ok(Math.abs(box.min.x+box.max.x)<.001,id+' centering');
    const wheels=car.userData.wheels;
    verifyWheels(id,model,wheels,scene);
    if (!process.argv.includes('--silhouettes')) continue;
    const lines=Array.from({length:6},()=>Array(39).fill(' '));
    const v=new THREE.Vector3();
    model.traverse(o=>{
      if(!o.isMesh)return;
      const pos=o.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).sub(box.min);
        lines[5-Math.round(5*v.y/size.y)][Math.round(38*v.z/size.z)]='#';
      }
    });
    console.log(id,size.toArray().map(x=>x.toFixed(2)),car.userData.wheels.length);
    console.log(lines.map(l=>l.join('')).join('\n'));
  }
  assert.ok(roster.length>=32,'missing roster models');
  console.log(roster.length+' models verified, '+roster.length+' animated wheel sets');
}
run().catch(e=>{ console.error(e);process.exitCode=1; });
