'use strict';
// All-layout depth regression: test each actual generated panorama shader and
// its perspective depth precision, independently of the visual capture.
const assert=require('node:assert/strict');global.window=global.self=global;
require('../vendor/gt-engine.js');
for(const s of ['route-data','street-data','route-geometry','terrain'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const stages=require('./track-catalogue.cjs');
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)])),behind=10;
for(const stage of stages){
 const route=GTRouteGeometry.get(stage),scene=new THREE.Scene();
 scene.fog=new THREE.FogExp2(0x99aabb,.004);scene.add(new THREE.DirectionalLight());
 for(const tier of ['high','low']){
  GTRouteGeometry.sample(route,0,0,path,behind);
  GTTerrain.update(scene,{route,stage,N:route.N},path,0,behind,tier,0);
  const group=scene.children.find(o=>o.name.startsWith('Terrain'));
  const atlas=group.children.find(o=>o.name==='Terrain · elevation atlas');
  const core=group.children.find(o=>o.name==='Terrain · cut slopes');
  const blend=group.children.find(o=>o.name==='Terrain · cut slope blend');
  const expectedBlend=stage.id==='hunza'||(stage.layout==='authentic'&&!!GTAuthenticDEM[stage.id]?.wide);
  assert.ok(core);assert.equal(!!blend,expectedBlend,stage.id+' transition contract');
  if(blend){
  assert.equal(blend.geometry,core.geometry,'duplicated terrain geometry allocation');
  assert.equal(core.material.depthWrite,true);
  assert.equal(core.material.transparent,false);
  assert.equal(blend.material.depthWrite,false);
  assert.equal(blend.material.depthTest,true);
  assert.equal(blend.material.transparent,true);
  assert.equal(blend.material.side,THREE.FrontSide);
  assert.ok(blend.renderOrder<0,'fade must precede unrelated transparency');
  const probe=mat=>{
   const gl={vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <alphatest_fragment>\n#include <fog_fragment>'};
   mat.onBeforeCompile(gl);
   assert.ok(!gl.fragmentShader.includes('gl_FragCoord'),'screen-door tearing reintroduced');
   return gl.fragmentShader;
  };
  const solidSource=probe(core.material),blendSource=probe(blend.material);
  assert.ok(solidSource.includes('if(gtCoverage<.999)discard;'));
  assert.ok(blendSource.includes('if(gtCoverage>=.999||gtCoverage<=.001)discard; diffuseColor.a*=gtCoverage;'));
  assert.notEqual(core.material.customProgramCacheKey(),blend.material.customProgramCacheKey());
  }
  const precise=group.children.find(o=>o.name==='Terrain · geographic horizon');
  if(precise){assert.ok(precise.material.transparent&&!precise.material.depthWrite&&precise.material.depthTest);assert.ok(precise.renderOrder<0);assert.ok(precise.material.vertexShader.includes('gl_Position.w*.99980-.14'));}
  let destroyed=0;
  core.geometry.addEventListener('dispose',()=>destroyed++);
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
  GTTerrain.dispose(scene);assert.equal(destroyed,1,'shared geometry disposed more than once');
  console.log(stage.id,stage.layout,tier,'far-ridge depth bins',bins,'foreground/mirror depth and shared smooth transition passed');
 }
 GTTerrain.dispose(scene);
}
