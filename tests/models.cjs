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
  root.traverseVisible(o => {
    if (o.isMesh) count += (o.geometry.index || o.geometry.attributes.position).count / 3;
  });
  return count;
}

function verifyWheels(id, model, wheels, scene, removedFactoryMirror=0) {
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
  if (['fx','mehran','swift','civic95'].includes(id)) {
    let tyreDelta=0;
    if(id==='fx'){
      let beforeTyres=0,afterTyres=0;
      scene.traverseVisible(o=>{if(o.isMesh&&o.material?.name==='tire')beforeTyres+=(o.geometry.index||o.geometry.attributes.position).count/3;});
      for(const w of wheels)w.traverseVisible(o=>{if(o.isMesh&&o.material?.name==='GT restored tyre rubber')afterTyres+=(o.geometry.index||o.geometry.attributes.position).count/3;});
      assert.ok(beforeTyres>0&&afterTyres>0,'FX restoration must replace actual tyres');
      tyreDelta=afterTyres-beforeTyres;
    }
    assert.equal(triangleCount(model),triangleCount(scene)-removedFactoryMirror+tyreDelta,id+' lost or duplicated non-mirror/non-restored-tyre triangles');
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
    const appearance=NFSCarModels.buildCar(spec,spec.colors[0],{detail:'race',livery:{tintColor:'#ff00ff',tintStrength:.55,cabinColor:'#18ffff',cabinMode:'pulse'}});
    assert.ok(appearance.userData.tintable,id+' no safe tint path');
    assert.ok(appearance.userData.cabinGlow?.isPointLight,id+' no cabin light');
    NFSCarModels.updateAppearance(appearance,0,1);
    const baseIntensity=appearance.userData.cabinGlow.intensity;
    NFSCarModels.updateAppearance(appearance,Math.PI/5,1);
    assert.ok(appearance.userData.cabinGlow.intensity>baseIntensity,id+' pulse did not react');
    NFSCarModels.updateAppearance(appearance,0,1,true);
    assert.ok(Math.abs(appearance.userData.cabinGlow.intensity-.36)<1e-4,id+' reduced motion not steady');
    const isolated=['cultus2000','pajero','w123','sunny','corolla'].includes(id);
    const livery=isolated?{rimColor:'#ffaa00',rimFinish:'polished',bodyFinish:'matte'}:undefined;
    const grid=NFSCarModels.buildCar(spec,'#e46622',{detail:'race',livery});
    if(isolated){
      assert.ok(NFSCarModels.isPaintable(id) && NFSCarModels.isWheelPaintable(id),id+' paint controls');
      for(const wheel of grid.userData.wheels){
        let rims=0;
        wheel.traverse(o=>{
          if(!o.isMesh)return;
          assert.ok(!o.material.userData.gtBodyPaint,id+' body finish on wheel');
          if(!o.material.userData.gtRimPaint)return;
          assert.ok(!/tire|tyre|brakedisk/i.test(o.material.name),id+' painted rubber or brakes');
          assert.ok(!o.material.transparent && o.material.roughness===.12,id+' rim finish');
          rims++;
        });
        assert.ok(rims,id+' unpainted wheel');
      }
      scene.traverse(o=>assert.ok(!o.material?.userData?.gtRimPaint,id+' shared material changed'));
    }
    // Opaque wheel, rocker, underbody, bumper and interior materials must
    // stay opaque in garage and race; the real Audi/Corolla panes remain glass.
    for (const root of [model,grid.children[0]]) {
      let solid=0,glazing=0;
      root.traverse(part=>{
        if(!part.isMesh)return;
        for(const m of [part.material].flat()){
          if(m.userData.gtGlass){
            assert.ok(m.transparent && m.opacity>0 && m.opacity<1 && !m.depthWrite,id+' cabin pane must stay genuinely transparent');
            assert.ok(!m.userData.gtBodyPaint && !m.userData.gtRimPaint,id+' glass incorrectly classified as paint');
            const n=part.geometry.attributes.normal, pos=part.geometry.attributes.position;
            assert.ok(n && pos && n.count===pos.count,id+' cabin pane lost normal data');
            for(let v=0;v<n.count;v++) assert.ok(Number.isFinite(n.getX(v)+n.getY(v)+n.getZ(v)),id+' nonfinite pane normal');
            glazing++;
          }
          const audiSolid=id==='audi100' && /^(chrome|mattemetal|rim|tire|mirror|black|interior|carpaint|Material__\d+)\.\d+$/.test(m.name);
          const corollaSolid=id==='corolla' && m.userData.gtSolidTrim;
          if(audiSolid||corollaSolid||m.userData.gtSolidTrim){
            assert.ok(!m.transparent && m.opacity===1 && m.depthWrite && !m.transmission,id+' transmissive solid '+m.name);
            solid++;
          }
        }
      });
      assert.ok(glazing>0,id+' genuine cabin glazing absent in garage or race');
      if(id==='audi100'||id==='corolla') {
        assert.ok(solid>=2,id+' expected repaired solids');
        assert.ok(glazing>0,id+' genuine window transparency lost');
      }
    }
    const gridModel=grid.children[0];
    const bounds=new THREE.Box3().setFromObject(gridModel,true);
    assert.equal(triangleCount(gridModel),triangleCount(model),id+' batching lost triangles');
    assert.ok(Math.abs(bounds.min.y)<.001 && Math.abs(bounds.min.x+bounds.max.x)<.001,id+' grid bounds');
    verifyWheels(id,gridModel,grid.userData.wheels,scene,grid.userData.factoryMirrorRemoved||0);
    let batches=0;
    gridModel.traverseVisible(part=>{
      if(!part.isMesh)return;
      batches++;
      for(const m of [part.material].flat())
        assert.ok(!m.transmission,id+' race lens scheduled a second scene render');
    });
    if(id==='civic96'){
      const lamps=grid.userData.brakeMats;
      assert.ok(lamps.length && lamps.every(m=>m.emissiveMap),'Civic diffuser');
      const sides=new Set(), point=new THREE.Vector3();
      gridModel.traverse(part=>{
        if(!part.isMesh || !Array.isArray(part.material))return;
        const {index,groups,attributes}=part.geometry;
        for(const group of groups) {
          if(!lamps.includes(part.material[group.materialIndex]))continue;
          for(let i=group.start;i<group.start+group.count;i++){
            point.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(part.matrixWorld);
            assert.ok(point.z< -1.6,'Civic lit non-tail geometry');
            sides.add(Math.sign(point.x));
          }
        }
      });
      assert.equal(sides.size,2,'Both Civic lamp clusters must respond');
    }
    const box=new THREE.Box3().setFromObject(model,true);
    const size=box.getSize(new THREE.Vector3());
    assert.ok(car.userData.isExternalGLB,id);
    assert.ok(Math.abs(size.z-spec.dims[0]) < .001,id+' length');
    assert.ok(Math.abs(box.min.y)<.001,id+' contact');
    assert.ok(Math.abs(box.min.x+box.max.x)<.001,id+' centering');
    if (NFSCarModels.isPaintable(id)) {
      let painted=0;
      const expected=new THREE.Color('#e46622');
      if (+THREE.REVISION<152 && THREE.ColorManagement?.legacyMode) expected.convertSRGBToLinear();
      model.traverse(o=>{
        if(!o.isMesh || !o.material.color?.equals(expected)) return;
        painted++;
        assert.ok(o.material.isMeshPhysicalMaterial,id+' clearcoat');
        const n=o.geometry.attributes.normal;
        assert.ok(n && n.count===o.geometry.attributes.position.count);
        for(let i=0;i<n.count;i++) assert.ok(Number.isFinite(n.getX(i)+n.getY(i)+n.getZ(i)));
      });
      assert.ok(painted,id+' advertised paint should reach a panel');
    }
    if (id==='khyber') {
      let panes=0;
      model.traverse(o=>{if(o.isMesh && /^Side_Glass/.test(o.name) && o.material.transparent) panes++;});
      assert.equal(panes,6);
      assert.ok(car.userData.brakeMats.length && car.userData.headMats.length);
    }
    const wheels=car.userData.wheels;
    if(id==='swift'||id==='margalla') {
      const paint=model.getObjectByName('SF_Paint');
      assert.ok(paint && NFSCarModels.isPaintable(id),id+' garage swatches');
      const base=wheels.map(w=>w.position.z);
      const target=id==='swift'?2.265:2.365;
      assert.ok(Math.abs(Math.max(...base)-Math.min(...base)-target)<.015,id+' wheelbase');
      assert.ok(Math.abs(size.y-spec.dims[2])<.025,id+' roofline');
      assert.equal(car.userData.brakeMats.length,1);
      assert.equal(car.userData.headMats.length,1);
      let panes=0, plates=0, batches=0;
      model.traverse(o=>{
        if(!o.isMesh)return;
        batches++;
        if(o.material.transparent)panes++;
        if(/^Plate_/.test(o.material.name)) {
          const uv=o.geometry.attributes.uv;
          assert.ok(uv,id+' compressed plate UVs');
          const extent=new THREE.Box2();
          for(let i=0;i<uv.count;i++) extent.expandByPoint(new THREE.Vector2().fromBufferAttribute(uv,i));
          assert.ok(extent.min.length()<.01 && extent.max.distanceTo(new THREE.Vector2(1,1))<.01,
            id+' dynamic plate must sample the entire texture');
          plates++;
        }
      });
      assert.ok(panes>0,id+' glass');
      assert.equal(plates,2);
      assert.ok(batches<=20,id+' draw budget');
      assert.equal(triangleCount(model),triangleCount(scene),id+' all parts accounted for');
    }
    if (id==='alto2000') {
      assert.equal(spec.hp,54);
      assert.equal(spec.weight,720);
      assert.ok(Math.abs(size.y-1.455)<.015);
      const wheelbase=Math.max(...wheels.map(w=>w.position.z))-Math.min(...wheels.map(w=>w.position.z));
      assert.ok(Math.abs(wheelbase-2.36)<.012,'Alto VXR wheelbase');
      assert.ok(car.userData.brakeMats.length && car.userData.headMats.length);
      for(const part of ['Plate_Front','Plate_Rear','Alto_Paint']) assert.ok(model.getObjectByName(part),part);
    }
    if (id==='bolan') {
      for (const w of wheels.filter(w=>w.userData.front)) {
        assert.ok(w.children.some(o=>/^Object_(9|61)$/.test(o.name)),'missing van rim');
        const size=new THREE.Box3().setFromObject(w,true).getSize(new THREE.Vector3());
        assert.ok(size.x<size.y*.5, 'baked steering was not undone');
      }
    }
    verifyWheels(id,model,wheels,scene,car.userData.factoryMirrorRemoved||0);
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
  // A new pedestrian must not replace an uploaded rig during a drive.
  require('../vendor/people-models.js');
  THREE.GLTFLoader.prototype.loadAsync=async url=>{
    const raw=fs.readFileSync(url.split('?')[0]);
    return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  };
  const people=NFSPeopleModels, street=new THREE.Scene();
  await people.preload();
  assert.equal(people.readyCount(),people.totalModels);
  people.warm(street);
  // Browser-only contact shadows are absent in this Node harness. Four
  // legacy GLBs are warmed; the near anatomical body pool is created lazily.
  const warmRigs=street.children[0].children.slice();
  assert.equal(warmRigs.length,4);
  const skeletons=new Set();
  let groups=0;
  for (const rig of warmRigs) rig.traverse(m=>{
    if (m.isSkinnedMesh) { skeletons.add(m.skeleton); groups++; }
  });
  assert.ok(skeletons.size>=warmRigs.length && skeletons.size<=groups);
  const walkers=Array.from({length:16},(_,i)=>({female:i%4===0,height:1.6+(i%3)*.04,
    skin:'#a97656',hair:'#25201d',kameez:'#b8ad98',shalwar:'#c6bdaa',shoe:'#33302b',
    hat:'none',role:'walker',stride:1.1,phase:i*.2}));
  let closeRigs;
  for (let f=0; f<24; f++) {
    people.beginFrame(street,'high');
    for (let i=0;i<walkers.length;i++) {
      const placed=people.place(walkers[i],i,0,1,0,.4,.7,.4,i*137+f,'murree');
      if(i<7)assert.equal(placed,true,'near pool includes both male and female pedestrians');
    }
    people.endFrame();
    const stats=people.crowdStats();
    assert.equal(stats.near,7);
    assert.ok(stats.nearTotal<=9 && stats.legacy<=8,'crowd pool remained bounded');
    warmRigs.forEach((rig,i)=>assert.equal(street.children[0].children[i],rig));
    if(!closeRigs)closeRigs=walkers.slice(0,7).map(p=>p.actor.group);
    else walkers.slice(0,7).forEach((p,i)=>assert.equal(p.actor.group,closeRigs[i],'near rig replaced on successive frame'));
  }
  for(const [tier,cap] of [['med',4],['low',2]]) {
    people.beginFrame(street,tier);
    for(let i=0;i<walkers.length;i++)people.place(walkers[i],i,0,1,0,.7,.5,.4,i*137,'murree');
    people.endFrame();
    assert.equal(people.crowdStats().near,cap,tier+' anatomical pedestrian budget');
  }
  people.dispose();
  assert.equal(street.children.length,0);
  assert.ok(roster.length===24,'24-car roster expected');
  console.log(roster.length+' models verified, '+roster.length+' animated wheel sets');
}
run().catch(e=>{ console.error(e);process.exitCode=1; });
