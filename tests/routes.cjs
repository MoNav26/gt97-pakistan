// Full-lap sampling and Three.js scene construction without a GPU.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
global.self=global;
require('../vendor/gt-engine.js');
require('../assets/terrain-pipeline/blocks.js');
global.NFSTracks={};
global.document={createElement:()=>({getContext:()=>({
  beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},
  createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),scale(){},fillRect(){}
})})};
for (const script of ['route-data','street-data','route-geometry','intersections','terrain','city-blocks'])
  require('../vendor/'+script+'.js');
const scene=new THREE.Scene();
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)]));
const behind=10;
assert.equal(Object.keys(GTRoutesData).length,6);
for (const id in GTRoutesData) {
  require('../vendor/tracks/'+id+'.js');
  const stage={id};
  const r=GTRouteGeometry.get(stage);
  assert.equal(GTStreetData[id].N,r.N);
  assert.ok(r.junction.some(Boolean));
  assert.ok(r.buildings.length);
  {
    require('../vendor/infill/'+id+'.js');
    const extra=GTInfill[id];
    assert.equal(extra.N,r.N);
    assert.equal(extra.start,r.start);
    assert.ok(extra.buildings.length>100);
    for(const [indices,count] of [[extra.period.omit,r.buildings.length+extra.buildings.length],
                                 [extra.period.distant,extra.skyline.length]]){
      assert.equal(new Set(indices).size,indices.length);
      assert.ok(indices.every(i=>Number.isInteger(i) && i>=0 && i<count));
    }
    for(const [n,h,...ring] of extra.buildings) {
      assert.ok(n>=0 && n<r.N && h>=0 && h<=110);
      assert.ok(ring.length>=6 && !(ring.length%2));
      assert.ok(ring.every(Number.isFinite));
      const side=Math.sign(ring[0]);
      assert.ok(side<0 || n/r.N>=({karachi:.4,quetta:.2}[id]||0),'Keep water clear');
      assert.ok(!(r.gap[n]&(side>0?1:2)));
      for(let i=0;i<ring.length;i+=2) {
        assert.ok(side*ring[i]>=37 && side*ring[i]<=(side>0?r.left:r.right)[n]);
        assert.ok(Math.abs(ring[i+1])<=39);
      }
    }
    assert.ok(extra.skyline.length>0 && extra.skyline.length<=480);
    for(const row of extra.skyline) {
      const [x,z,w,d,h]=row;
      assert.ok(row.length===7 && row.every(Number.isFinite));
      assert.ok(w>=5 && d>=5 && h>=9);
      // Compare the skyline envelope to every segment, including the seam.
      for(let j=0;j<r.N;j++) {
        const dx=x+r.east[j],dz=z-r.north[j], margin=159+Math.hypot(w,d)/2;
        assert.ok(dx*dx+dz*dz>margin*margin);
      }
    }
    console.log(id,'supplemental footprints',extra.buildings.length,'skyline',extra.skyline.length);
  }
  assert.equal(GTBlockModels[id].length,r.buildings.length);
  for (const [vertices,indices,classes] of GTBlockModels[id]) {
    assert.ok(vertices.every(Number.isFinite));
    assert.ok(indices.length && indices.every(i=>i>=0 && i<vertices.length/3));
    assert.equal(indices.length,classes.length*3);
  }
  assert.ok(Math.abs(r.turn[0])<.01);
  assert.ok(Math.max(...r.pitch.map(Math.abs))<.161);
  assert.ok(Math.max(...r.turn.map(Math.abs))<.125);
  for(const zone of NFSTracks[id].zones){
    if(!['clifton','dodarya','hanna-lake'].includes(zone.id))continue;
    for(let n=Math.ceil(zone.startFrac*r.N);n<zone.endFrac*r.N;n++)
      assert.equal((r.junction[n]|r.gap[n])&1,0,id+' seaward junction '+n);
  }
  const track={stage,route:r,N:r.N,segments:Array.from(r.junction,junction=>({junction}))};
  let maxCount=0,trees=0;
  const checked=new WeakSet();
  for (let i=0;i<r.N;i++) {
    const j=(i+1)%r.N, f=.72;
    const dist=Math.hypot(r.east[j]-r.east[i],r.north[j]-r.north[i]);
    assert.ok(Math.abs(dist-r.step)<.001,id+' segment '+i);
    const min=GTRouteGeometry.sample(r,i,f,path,behind);
    assert.ok(Number.isFinite(min));
    for (const v of Object.values(path)) {
      assert.ok(v.every(Number.isFinite));
      if (v!==path.pitches) assert.ok(Math.abs(v[behind]*(1-f)+v[behind+1]*f)<1e-5);
    }
    if (i%24===0 || r.junction[i] || i===r.N-1) {
      GTIntersections.update(scene,track,path,behind,i);
      const low=i<r.N/2;
      GTTerrain.update(scene,track,path,i,behind,low?'low':'med',.2);
      GTCityBlocks.update(scene,track,path,i,behind,low);
      const ground=GTTerrain.surface(scene);
      for(const m of scene.children){
        if(m.name!=='Hillside canopy'||checked.has(m))continue;
        checked.add(m);
        const a=m.geometry.attributes.position;
        for(let j=0;j<a.count;j+=8){
          const x=(a.getX(j)+a.getX(j+1))*.5,z=(a.getZ(j)+a.getZ(j+1))*.5;
          const {y,k}=ground(x,z);
          assert.ok(Math.abs(a.getY(j)+.45-y)<.01,id+' tree separated from terrain');
          const dx=x+r.east[k],dz=z-r.north[k];
          assert.ok(Math.hypot(dx,dz)>32,id+' grove in street');
          trees++;
        }
      }
      const active=scene.children.filter(m=>m.name==='Mapped façades');
      assert.ok(active.length<=11,'Bound the live building batches');
      assert.ok(active.filter(m=>m.visible).length<=7);
      scene.updateMatrixWorld(true);
      for(const mesh of scene.children) {
        if (mesh.isInstancedMesh) {
          maxCount=Math.max(mesh.count,maxCount);
          assert.ok(mesh.count<mesh.instanceMatrix.count);
          assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        }
        assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
      }
    }
  }
  assert.ok(trees>0,id+' missing canopy');
  GTTerrain.dispose(scene);
  for (const m of scene.children) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(maxCount>0);
  console.log(id,r.N,'segments,',r.junction.filter(Boolean).length,'intersections,',r.buildings.length,'footprints,',trees,'trees sampled');
}
