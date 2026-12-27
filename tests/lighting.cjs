'use strict';
const assert=require('node:assert/strict');
global.window=global.self=global;
require('../vendor/gt-engine.js');
require('../vendor/route-data.js');
assert.equal(THREE.REVISION,'187');
const scene=new THREE.Scene();
let zeniths=new Set();
for(const id in GTRoutesData) {
  const noon=GTGeospatial.sample(scene,id,.36,0,5);
  zeniths.add(noon.vertical);
  const dir=noon.local.clone();
  assert.ok(noon.strength>1 && noon.vertical>.8);
  assert.ok(noon.probe.sh.coefficients[0].length()>.05);
  const reverse=GTGeospatial.sample(scene,id,.36,Math.PI,5);
  assert.ok(Math.abs(dir.x+reverse.local.x)<1e-5 && Math.abs(dir.z+reverse.local.z)<1e-5);
  for (let i=0;i<=100;i++) {
    const g=GTGeospatial.sample(scene,id,i/100,i/10,i);
    assert.ok(Math.abs(g.local.length()-1)<1e-5 && Number.isFinite(g.strength));
    assert.ok(g.probe.sh.coefficients.every(v=>v.toArray().every(Number.isFinite)));
  }
  assert.ok(GTGeospatial.sample(scene,id,.93,0).strength<.01);
}
assert.equal(zeniths.size,6);
assert.equal(scene.children.length,1);
console.log('WGS84 daylight, sky irradiance and heading checks passed for all six cities');
