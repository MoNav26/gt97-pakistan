'use strict';
// All-layout depth regression: test each actual generated panorama shader and
// its perspective depth precision, independently of the visual capture.
const assert=require('node:assert/strict');global.window=global.self=global;
require('../vendor/gt-engine.js');
for(const s of ['route-data','street-data','route-geometry','terrain'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const stages=require('./track-catalogue.cjs');
const fs=require('node:fs');
assert.ok(fs.readFileSync(require.resolve('../vendor/three-race.js'),'utf8').includes('gl_Position.z=gl_Position.w*.999999;'));
assert.ok(fs.readFileSync(require.resolve('../vendor/three-shaders.js'),'utf8').includes('gl_Position.z=gl_Position.w;'));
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
  const mountain=['murree','islamabad','quetta','peshawar'].includes(stage.region||stage.id);
  const expectedBlend=stage.id==='hunza'||(stage.layout==='authentic'&&(mountain||!!GTAuthenticDEM[stage.id]?.wide));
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
  if(precise){assert.ok(precise.material.transparent&&!precise.material.depthWrite&&precise.material.depthTest);assert.ok(precise.renderOrder<0);assert.ok(precise.material.vertexShader.includes('1.-.00020*depthScale'));}
  let destroyed=0;
  core.geometry.addEventListener('dispose',()=>destroyed++);
  const regional=!!GTAuthenticDEM[stage.id]?.wide&&stage.layout==='authentic';
  const u=atlas.material.uniforms;
  assert.equal(!!u.gtRelief,regional,'regional shading leaked into another layout');
  assert.equal(!!u.gtValley,regional);
  let releases=0;
  if(regional){
   const dem=GTAuthenticDEM[stage.id],water=Buffer.from(dem.water,'base64');
   assert.equal(atlas.material.defines['GT_'+stage.id.toUpperCase()],1);
   const {x:offset,y:span}=u.gtRange.value;
   const raw=Buffer.from(dem.wide.data,'base64');
   for(let i=0;i<raw.length;i+=2){
    const relative=raw.readInt16LE(i)*dem.wide.quantization+offset;
    assert.ok(relative>=0&&relative<=span,'height range clips DEM');
   }
   assert.equal(!!atlas.material.defines.GT_SURVEY_LOW,tier==='low');
   for(const tex of [u.gtRelief.value,u.gtValley.value]){
    assert.equal(tex.image.data.length,256*256*4);
    tex.addEventListener('dispose',()=>releases++);
   }
   // Test registration against the independently projected route. This
   // catches an east-west mirror or a missing local origin after a re-fit.
   const inset=u.gtInset.value;
   const mid=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
   const col=(inset.x+route.east[0]-mid(route.east))*inset.z*256;
   const row=(inset.y+route.north[0]-mid(route.north))*inset.z*256;
   assert.ok(Math.abs(col-.5-(route.originE+route.east[0]-dem.x0)/dem.step)<.001);
   assert.ok(Math.abs(row-.5-(route.originN+route.north[0]-dem.z0)/dem.step)<.001);
   let planted=0;
   for(let j=0;j<256;j++)for(let i=0;i<256;i++){
    const mask=u.gtValley.value.image.data[4*(j*256+i)+3];
    if(i>=dem.width||j>=dem.height||water[j*dem.width+i])assert.equal(mask,0,'vegetation outside dry survey');
    if(mask>100)planted++;
   }
   assert.ok((planted>0||stage.id==='gwadar')&&planted<dem.width*dem.height/2,'valley should remain local');
  }
  const shader=atlas.material.vertexShader;
  assert.ok(shader.includes('depthNear=abs(projectionMatrix[3][2])/(1.-projectionMatrix[2][2])'),'perspective near-plane derivation missing');
  assert.ok(shader.includes('gl_Position.w*(1.-.000015*depthScale)-.14*depthScale;'),'true view depth mapping missing');
  assert.ok(!shader.includes('.999991+.000007*remote'),'old radial quantization reintroduced');
  let bins=0;
  // Background band scales to the actual camera near plane, including the
  // close driver-seat camera and short mirror camera. Ordinary road and
  // scenery must retain their correct physical foreground occlusion.
  for(const [n,f,d] of [[.2,1000,260],[.028,1000,260],[.18,64,40]]){
   const scale=n/.2,depth=(w,precise=false)=>1-(precise?.00020:.000015)*scale-.14*scale/w;
   const code=w=>Math.round((depth(w)*.5+.5)*(2**24-1));
   const count=code(465)-code(300);if(n===.2)bins=count;
   assert.ok(count>(n===.028?180:1000),'insufficient 24-bit far-ridge depth precision');
   for(let w=100;w<1000;w+=1)assert.ok(depth(w+1)>depth(w)&&depth(w)<.999999);
   const foreground=(f+n)/(f-n)-2*f*n/((f-n)*d);
   assert.ok(depth(300)>foreground,'far atlas can paint over nearby foreground');
   assert.ok(depth(300,true)>foreground,'local geographic horizon can paint over nearby foreground');
   assert.ok(depth(300,true)<depth(300),'geographic layer must remain ahead of regional backdrop');
   assert.ok(depth(465)<.999999&&.999999<1,'fallback ground and sky must follow entire atlas');
  }
  GTTerrain.dispose(scene);assert.equal(destroyed,1,'shared geometry disposed more than once');
  assert.equal(releases,regional?2:0);
  console.log(stage.id,stage.layout,tier,'far-ridge depth bins',bins,'foreground/mirror depth and shared smooth transition passed');
 }
 GTTerrain.dispose(scene);
}
