// Sample every district, gap and lap boundary with the actual drawing batches.
// Canvas painting is stubbed. Texture colour metadata and all transforms are real.
'use strict';
const assert = require('node:assert/strict');
global.window=global.self=global;
if(process.env.GT_WEBGL1) global.THREE=require('../vendor/three.min.js');
else require('../vendor/gt-engine.js');
const grad=()=>({addColorStop(){}});
const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad}, {
  get:(object,key)=>object[key]??(()=>{})
});
global.document={createElement:()=>({getContext:()=>ctx})};
for(const s of ['route-data','street-data','route-geometry','three-shaders','regional-trees','districts'])
  require('../vendor/'+s+'.js');
const scene=new THREE.Scene();
scene.fog=new THREE.FogExp2(0x88bbee,.004);
scene.add(new THREE.DirectionalLight());
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)]));
const behind=10;
const camera=new THREE.PerspectiveCamera(57,16/9,.1,950);
camera.position.set(0,2.78,-7);
camera.lookAt(0,1.7,24);
camera.updateMatrixWorld();
const frustum=new THREE.Frustum().setFromProjectionMatrix(
  new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
const project=()=>({x:0,y:0,z:0,yaw:0,pitch:0});
for(const id in GTRoutesData) {
  require('../vendor/tracks/'+id+'.js');
  require('../vendor/infill/'+id+'.js');
  const stage={id,city:id}, route=GTRouteGeometry.get(stage);
  const segments=Array.from(route.junction,(junction,i)=>({
    junction, junctionGap:route.gap[i],clearanceLeft:route.left[i],clearanceRight:route.right[i],
    curve:5.4*Math.tanh(route.turn[i]*17)
  }));
  const track={route,stage,segments,N:route.N,traffic:[]};
  const plan=Districts.layout(track,id);
  assert.equal(plan.period.year,1997);
  assert.equal(plan.period.verge.length,Math.ceil(route.N/6));
  assert.ok(plan.sites.some(Boolean));
  assert.equal(Districts.layout(track,id),plan);
  plan.sites.forEach((kind,index)=>{
    const n=index>>1, bit=index%2 ? 1 : 2;
    for(let j=n-3;j<=n+3;j++)assert.equal(segments[j].junctionGap&bit,0,id+' '+kind);
    const zone=NFSTracks[id].zones.find(z=>n/route.N>=z.startFrac && n/route.N<z.endFrac);
    if(bit===1)assert.ok(!['hanna-lake','clifton','dodarya'].includes(zone.id));
  });
  const race={stage,track,player:{x:0,z:0,speed:2,car:{}},rivals:[],fx:{rain:id==='murree'?1:0}};
  const used=new Set();
  let samples=0, before=0, after=0;
  for(let i=0;i<route.N;i++) {
    if(i%62 && !route.junction[i] && i!==route.N-1) continue;
    GTRouteGeometry.sample(route,i,.33,path,behind);
    race.time=i*.07;
    const tier=samples++%2?'low':'high';
    Districts.update(THREE,scene,race,path,behind,i,tier,i/route.N,project);
    if (samples%4===1) {
      const total=()=>scene.children.reduce((n,m)=>n+(m.isInstancedMesh?m.count:0),0);
      const unculled=total();
      Districts.update(THREE,scene,race,path,behind,i,tier,i/route.N,project,null,frustum);
      before+=unculled;
      after+=total();
      assert.ok(total()>0 && total()<=unculled);
      for(const m of scene.children) if(m.isInstancedMesh) assert.equal(m.visible,m.count>0);
    }
    for(const m of scene.children) {
      if(!m.isInstancedMesh || !m.count) continue;
      used.add(m.name.replace('District / ',''));
      for(const attr of [m.instanceMatrix,m.instanceColor]) {
        assert.ok(m.count<=attr.count,m.name);
        const values=attr.array, end=m.count*attr.itemSize;
        for(let p=0;p<end;p++) if(!Number.isFinite(values[p])) assert.fail(id+' '+i+' '+m.name);
      }
    }
  }
  for(const key of ['paving','glass','shade','plaster',id==='murree'?'pine':id==='karachi'?'leaf':'spray'])
    assert.ok(used.has(key),id+' lacks '+key);
  if(id==='karachi'||id==='quetta') assert.ok(used.has(id==='karachi'?'sea':'lake'));
  assert.ok(after<before,'Expected off-camera scenery to be excluded');
  console.log(id,samples,'district samples,',used.size,'active batches,',before-after,'instances excluded');
}
const map=scene.getObjectByName('District / pine').material.map;
if(process.env.GT_WEBGL1) assert.equal(map.encoding,THREE.sRGBEncoding);
else assert.equal(map.colorSpace,THREE.SRGBColorSpace);

require('../vendor/car-models.js');
const bus=NFSCarModels.buildTrafficBox('#b5313d','bus',false);
const lamps=bus.children.filter(child=>bus.userData.brakeMats.includes(child.material));
assert.equal(lamps.length,4);
assert.equal(bus.userData.wheels.length,4);
for(const lamp of lamps) {
  const ray=new THREE.Raycaster(new THREE.Vector3(lamp.position.x,lamp.position.y,-6),new THREE.Vector3(0,0,1));
  bus.updateMatrixWorld(true);
  const hit=ray.intersectObject(bus,true)[0];
  assert.ok(hit?.object===lamp,'Bus tail lamp is hidden behind the body');
}
console.log('Traffic bus lamp visibility passed');
