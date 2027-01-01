'use strict';
// Independent full-route regression; no game source rewriting or rendering stubs.
// CPU triangle interpolation uses the same terrain surface interface exposed
// to the real renderer; exhaustive all-pairs route oracle deliberately does
// not reuse the production spatial bins or old +/-155 traversal window.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
global.window=global.self=global;
require('../vendor/gt-engine.js');
for(const s of ['route-data','street-data','route-geometry','terrain'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
// Measured live v88 centreline/height/heading fingerprints, quantized 0.1 mm.
// This is a clearance-only repair: preserve original shapes, speed scale,
// elevation and steering. Regenerate deliberately if a future route is redesigned.
const fingerprints={
  "karachi:arcade": {
    "N": 2960,
    "step": 2.4,
    "sha": "2da548b421f0c33f833f06a877754a922437479b329d2f18aa3f876ab7bb5183"
  },
  "karachi:authentic": {
    "N": 2960,
    "step": 1.831131,
    "sha": "32b2c84b4654432c23d9a12055dc8dc275bcd58521048f487989a7c69fc86727"
  },
  "lahore:arcade": {
    "N": 3560,
    "step": 2.4,
    "sha": "204250cbd3c262f8aa51cabecd693272f0c7bfc3f3b0846801128651c36f0a8c"
  },
  "lahore:authentic": {
    "N": 3560,
    "step": 1.715278,
    "sha": "209919578bc5d149140a268522abb1be69265abff9e5954559ee8b2804b25af2"
  },
  "islamabad:arcade": {
    "N": 4104,
    "step": 2.4,
    "sha": "013ca4abae50a9e768d1ba063c640631718c997e1063f65280ace931a6acc1f9"
  },
  "islamabad:authentic": {
    "N": 4104,
    "step": 1.688434,
    "sha": "2cc1a47313b4f186cc8199bd9934841119fef6840e48b00d51008ba3f15eb230"
  },
  "peshawar:arcade": {
    "N": 3240,
    "step": 2.4,
    "sha": "ee8653fab83403ea9871a30235973b523c13ad46b8f6f664215dce172273b80e"
  },
  "peshawar:authentic": {
    "N": 3240,
    "step": 2.00741,
    "sha": "5ba7f3eab0eaac3e3007eb396cbe7b8e65bbea1defcdf021b2e6f9be620b8b36"
  },
  "quetta:arcade": {
    "N": 3536,
    "step": 2.4,
    "sha": "61924bcdae5e6c25b32345ec2567ea76d8e58a8a27ad0ecae94a525cca89f7e9"
  },
  "quetta:authentic": {
    "N": 3536,
    "step": 1.910504,
    "sha": "495d17937819e7666e77993d6f415f01a3832b3e056a09ac85d8ea0b6b881235"
  },
  "murree:arcade": {
    "N": 2520,
    "step": 2.4,
    "sha": "4ff8ea5f6b85372cf0b19a71d021536eaf3a12bc24bc88c84458a35494434e13"
  },
  "murree:authentic": {
    "N": 2520,
    "step": 1.942238,
    "sha": "c190cf63fb94526f9b18c8a0cea755c47de8ccbbed03cae93f8e52dbcb004213"
  }
};
const ids=Object.keys(GTRoutesData),path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(171)]));
const scene=new THREE.Scene(),offsets=[-7.6,-5.7,-3.8,-1.9,0,1.9,3.8,5.7,7.6];
let tested=0,comparisons=0;
function fingerprint(r){
 const h=crypto.createHash('sha256');
 for(const a of [r.east,r.north,r.elevation,r.heading,r.turn,r.pitch]){
  const b=Buffer.alloc(a.length*4);
  for(let i=0;i<a.length;i++)b.writeInt32LE(Math.round(a[i]*10000),i*4);
  h.update(b);
 }
 return h.digest('hex');
}
for(const id of ids){
 require('../vendor/tracks/'+id+'.js');
 for(const layout of ['arcade','authentic']){
  const stage={id,layout},r=GTRouteGeometry.get(stage),{N,east,north,elevation,heading,left,right}=r;
  const label=id+'/'+layout,expected=fingerprints[id+':'+layout];
  assert.equal(N,expected.N,label+' station count');
  assert.ok(Math.abs(r.step-expected.step)<5.1e-7,label+' route length scale');
  assert.equal(fingerprint(r),expected.sha,label+' original route shape/height changed');
  for(let i=0;i<N;i++){
   const s=Math.sin(heading[i]),c=Math.cos(heading[i]);let l=160,rr=160;
   for(let j=0;j<N;j++){
    if(Math.min(Math.abs(j-i),N-Math.abs(j-i))<13)continue;
    const de=east[j]-east[i],dn=north[j]-north[i];
    // Distance >200m cannot reduce a capped clearance of 160m,
    // but keep this oracle otherwise independent of the production bins.
    if(Math.abs(de)>200||Math.abs(dn)>200)continue;
    if(Math.abs(de*s+dn*c)>18)continue;
    const lateral=dn*s-de*c,d=Math.max(0,Math.abs(lateral)-10);
    if(lateral>0)l=Math.min(l,d);else rr=Math.min(rr,d);
   }
   assert.ok(Math.abs(left[i]-l)<1e-6,label+' left reserve '+i+' expected '+l+' got '+left[i]);
   assert.ok(Math.abs(right[i]-rr)<1e-6,label+' right reserve '+i+' expected '+rr+' got '+right[i]);
   comparisons+=2;
  }
  if(id==='quetta'&&layout==='arcade')for(let i=933;i<=945;i++){
   assert.ok(right[i]>7&&right[i]<8.1,'Quetta reported road obstruction at station '+i+' requires the real opposite-leg clearance');
  }
  for(const tier of ['low','high']){
   GTRouteGeometry.sample(r,0,0,path,25);GTTerrain.update(scene,{stage,route:r,N},path,0,25,tier,0);
   const surface=GTTerrain.surface(scene,r);assert.ok(surface,label+' actual terrain surface missing');
   let closest=-Infinity;
   for(let i=0;i<N;i++)for(const f of [0,.5]){
    const j=(i+1)%N,angle=heading[i]+r.turn[i]*f,e=east[i]*(1-f)+east[j]*f,n=north[i]*(1-f)+north[j]*f,y=elevation[i]*(1-f)+elevation[j]*f;
    for(const off of offsets){
     // Real world projection is X=-east/Z=north; lateral is the
     // inverse renderer yaw applied to its road-width offset.
     const x=-e+Math.cos(angle)*off,z=n+Math.sin(angle)*off,q=surface(x,z);
     assert.ok(q&&Number.isFinite(q.y),label+' absent/invalid terrain '+i);
     assert.ok(!q.water,label+' terrain water in road reserve '+i);
     const delta=q.y-y;
     assert.ok(delta<-.05,label+'/'+tier+' terrain cuts pavement '+i+' offset '+off+' height '+delta);
     closest=Math.max(closest,delta);tested++;
    }
   }
   console.log(label,tier,'road surface clearance >=',(-closest).toFixed(3),'m');
   GTTerrain.dispose(scene);
  }
 }
}
assert.equal(ids.length,6);
console.log('Verified all 12 unchanged route shapes,',comparisons,'independent full-scan clearance values and',tested,'lane terrain/water samples.');
