'use strict';
// Hunza depth regression: test the actual generated panorama shader and
// its perspective depth precision, independently of the visual capture.
const assert=require('node:assert/strict');global.window=global.self=global;
require('../vendor/gt-engine.js');
for(const s of ['route-data','street-data','route-geometry','terrain'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const stages=require('./track-catalogue.cjs');
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)])),behind=10;
for(const stage of stages.filter(s=>s.id==='hunza')){
 const route=GTRouteGeometry.get(stage),scene=new THREE.Scene();
 scene.fog=new THREE.FogExp2(0x99aabb,.004);scene.add(new THREE.DirectionalLight());
 for(const tier of ['high','low']){
  GTRouteGeometry.sample(route,0,0,path,behind);
  GTTerrain.update(scene,{route,stage,N:route.N},path,0,behind,tier,0);
  const atlas=scene.children.find(o=>o.name.startsWith('Terrain')).children.find(o=>o.name==='Terrain · elevation atlas');
  const shader=atlas.material.vertexShader;
  const equation=/gl_Position\.z\s*=\s*gl_Position\.w\*([\d.]+)-([\d.]+);/.exec(shader);
  assert.ok(equation,'view depth mapping is absent');
  assert.ok(!shader.includes('.999991+.000007*remote'),'old radial quantization reintroduced');
  const [far,near]=equation.slice(1).map(Number);
  // After perspective division this is A-B/w: monotone in the exact
  // view-space depth w, regardless of which face was submitted first.
  const depth=w=>far-near/w;
  const code=w=>Math.round((depth(w)*.5+.5)*(2**24-1));
  const bins=code(465)-code(300);
  assert.ok(bins>1000,'insufficient 24-bit far-ridge depth precision');
  for(let w=100;w<1000;w+=1)assert.ok(depth(w+1)>depth(w)&&depth(w)<1);
  // Retain ordinary uncompressed foreground ordering for near scenery
  // in the main 0.2–1000m camera and actual shorter 0.18–64m rear camera.
  for(const [n,f,d] of [[.2,1000,100],[.2,1000,260],[.18,64,40]]){
   const foreground=(f+n)/(f-n)-2*f*n/((f-n)*d);
   assert.ok(depth(300)>foreground,'far atlas can paint over nearby foreground');
  }
  console.log(stage.layout,tier,'far-ridge depth bins',bins,'foreground/mirror depth ordering passed');
 }
 GTTerrain.dispose(scene);
}
