'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window=global.self=global;
require('../vendor/gt-engine.js');
require('../vendor/three-shaders.js');
require('../vendor/light-transport.js');
const T=THREE;
const shell=fs.readFileSync(path.join(__dirname,'../nfs-sw.js'),'utf8');
for (const [,file] of shell.matchAll(/^  '(\.\/[^']+)'/gm))
  assert.ok(fs.existsSync(path.join(__dirname,'..',file)),file);

const pending=[];
T.HDRLoader.prototype.load=function(file,done) {
  assert.ok(shell.includes(file));
  pending.push(()=>{
    const raw=fs.readFileSync(path.join(__dirname,'..',file));
    const {data,width,height}=this.parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    assert.deepEqual([width,height],[1024,512]);
    const tex=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);
    let disposed=false;
    tex.addEventListener('dispose',()=>{disposed=true;});
    done(tex);
    return ()=>disposed;
  });
};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.6,.1,750);
camera.position.set(0,3,0);
camera.lookAt(0,0,25);
const u={};
for(const key of ['uPanorama','uSkyWeight','uPhotoGain','uPanoramaYaw','uNight','uSunDir']) u[key]={value:0};
u.uSunDir.value=new T.Vector3(1,2,3).normalize();
const sky={material:{uniforms:u}};
const load=id=>GTLighting.loadSky(T,scene,{id},sky);
load('karachi');
load('quetta');
const stale=pending.shift()();
assert.ok(stale(),'late HDR load should release its texture');
assert.equal(scene.environment,null);
const active=pending.shift()();
assert.equal(active(),false);

const oldTarget={};
let target=oldTarget,draws=0;
const renderer={
  shadowMap:{autoUpdate:true},
  extensions:{has:()=>true},
  getRenderTarget:()=>target,
  setRenderTarget:t=>{target=t;},
  clear(){},
  render(scene,mirror) {
    draws++;
    assert.equal(mirror.position.y,-5);
    assert.equal(renderer.shadowMap.autoUpdate,false);
    assert.equal(scene.children[0].visible,false);
    assert.ok(mirror.projectionMatrix.elements.every(Number.isFinite));
    assert.equal(target.width,512);
  }
};
for(const [id,type] of [['karachi','sea'],['quetta','lake'],['murree',null]]) {
  load(id);
  const disposed=pending.shift()();
  const frame=(tier='high')=>GTLighting.update(T,renderer,scene,camera,{id},tier,1);
  draws=0;
  frame();
  assert.equal(draws,0);
  assert.equal(scene.environment,u.uPanorama.value);
  assert.equal(u.uSkyWeight.value,.77);
  assert.ok(Number.isFinite(scene.environmentRotation.y));
  const pixels=scene.environment.image.data;
  let max=0;
  for(let i=0;i<pixels.length;i+=4) max=Math.max(max,pixels[i]);
  assert.ok(max>0 && max<=T.DataUtils.toHalfFloat(4.5));
  if(type) {
    const water=new T.InstancedMesh(new T.PlaneGeometry(),NFSThreeShaders.createWaterMaterial(T,{preset:type}),2);
    water.name='District / '+type;
    water.setMatrixAt(0,new T.Matrix4().makeTranslation(15,-1,24));
    water.setMatrixAt(1,new T.Matrix4().makeTranslation(80,-5,62));
    scene.add(water);
    frame('low');frame('med');
    assert.equal(draws,0);
    frame();
    assert.equal(draws,1);
    assert.equal(water.material.uniforms.uMirrorStrength.value,.72);
    assert.ok(water.visible && renderer.shadowMap.autoUpdate && target===oldTarget);
    water.count=0;
    frame();
    assert.equal(draws,1);
    assert.equal(water.material.uniforms.uMirrorStrength.value,0);
    scene.remove(water);
  }
  GTLighting.dispose(scene);
  assert.ok(disposed());
  assert.equal(scene.environment,null);
}
const shader={fragmentShader:T.ShaderLib.lambert.fragmentShader};
GTLighting.foliage(new T.MeshLambertMaterial()).onBeforeCompile(shader);
assert.match(shader.fragmentShader,/float transmitted/);
console.log('HDR decode, sky switching, water reflection, foliage and offline shell checks passed');
