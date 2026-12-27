// Test camera-relative terrain geometry and lifecycle on the shipped Three bundle.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
global.self=global;
require('../vendor/gt-engine.js');
for(const script of ['route-data','street-data','route-geometry','terrain'])
  require('../vendor/'+script+'.js');
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)]));
const behind=10;
const scene=new THREE.Scene();
const sun=new THREE.DirectionalLight();
sun.position.set(12,18,0);
scene.add(sun);
const vector=new THREE.Vector3();
let retired=0;
assert.equal(Object.keys(GTRoutesData).length,6);
for(const id of Object.keys(GTRoutesData)) {
  require('../vendor/tracks/'+id+'.js');
  const stage={id}, r=GTRouteGeometry.get(stage);
  const track={stage,route:r,N:r.N};
  const mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
  const cx=mean(r.east), cz=mean(r.north), cy=mean(r.elevation);
  for(const tier of ['low','high']) {
    scene.fog=tier==='low'?new THREE.Fog(0xffccaa,20,155):new THREE.FogExp2(0xd0e2eb,.0042);
    let group;
    for(let i=0;i<r.N;i++) {
      GTRouteGeometry.sample(r,i,.66,path,behind);
      GTTerrain.update(scene,track,path,i,behind,tier,i/r.N);
      scene.updateMatrixWorld(true);
      assert.equal(scene.children.length,2);
      if(!group) {
        group=scene.children[1];
        assert.equal(group.children.length,2);
        for(const mesh of group.children) {
          mesh.geometry.addEventListener('dispose',()=>retired++);
          mesh.material.addEventListener('dispose',()=>retired++);
          for(const a of Object.values(mesh.geometry.attributes))
            assert.ok(a.array.every(Number.isFinite),id+' finite terrain geometry');
        }
        const [slopes,distant]=group.children;
        assert.equal(slopes.material.map,distant.material.uniforms.detail.value);
        slopes.material.map.addEventListener('dispose',()=>retired++);
        assert.ok(slopes.geometry.attributes.position.count>1000);
        assert.ok(distant.geometry.index.count/3<=32768);
        assert.ok(!distant.material.fragmentShader.includes('undefined'));
        assert.ok(distant.material.uniforms.sun.value.distanceTo(sun.position.clone().normalize())<1e-6);
        assert.ok(distant.material.uniforms.haze.value.equals(scene.fog.color));
        assert.ok(distant.material.uniforms.weather.value>0);
      }
      assert.equal(scene.children[1],group);
      const [slopes,distant]=group.children;
      const pos=slopes.geometry.attributes.position;
      assert.equal(distant.material.uniforms.night.value,i/r.N);
      // Transform three points on the route to verify that the terrain moves
      // and turns in lockstep with the ribbon, including the finish seam.
      for(const k of [-5,0,76]) {
        const n=(i+k+r.N)%r.N, j=behind+k;
        vector.set(cx-r.east[n],r.elevation[n]-cy,r.north[n]-cz).applyMatrix4(group.matrixWorld);
        assert.ok(Math.hypot(vector.x-path.xs[j],vector.y-path.ys[j],vector.z-path.zs[j])<.001,id+' detached terrain');
      }
      const ix=slopes.geometry.index.array;
      const width=ix[1]-ix[0],cell=pos.getX(1)-pos.getX(0);
      const x=(cx-r.east[i]-pos.getX(0))/cell,z=(r.north[i]-cz-pos.getZ(0))/cell;
      const first=Math.floor(x)+Math.floor(z)*width;
      assert.ok(first>ix[0] && first<ix.at(-1));
      for(const n of [first,first+1,first+width,first+width+1]) {
        assert.ok(n>=0 && n<pos.count);
        assert.ok(pos.getY(n)+cy<r.elevation[i]-1.2,id+' terrain penetrates road');
      }
    }
  }
  console.log(id,'fog, terrain clearance and camera alignment passed');
}
GTTerrain.dispose(scene);
GTTerrain.dispose(scene);
assert.equal(scene.children.length,1);
assert.equal(retired,6*2*5,'stage or tier switch leaked terrain resources');
