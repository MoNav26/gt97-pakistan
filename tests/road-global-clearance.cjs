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
// v90 straight grids, quantized to 0.1 mm. Update only after verifying an
// intentional design change against the previous dimensions and road reserves.
const catalogue=require('./track-catalogue.cjs');
const fingerprints={
  "karachi:arcade": {
    "N": 2960,
    "step": 2.4,
    "sha": "5ccfa814ceed578a3b69c8f23d0b0c9178d6dc660a31b215ca167278731f868f"
  },
  "karachi:authentic": {
    "N": 2960,
    "step": 1.831131,
    "sha": "691110ad8fb3ee577cf2ba68768a3cc9c21f76d2fcb84285ee55df776127507d"
  },
  "lahore:arcade": {
    "N": 3560,
    "step": 2.4,
    "sha": "19bdcfe3f96dce1d0d87b57584a2cd8a2263d608938ae3f601e6d88557b53947"
  },
  "lahore:authentic": {
    "N": 3560,
    "step": 1.715278,
    "sha": "fae5618971f0c108b2e785d025f7f805632b0bbd3631d35fda3ba0859d3cdf24"
  },
  "islamabad:arcade": {
    "N": 4104,
    "step": 2.4,
    "sha": "cce9024c5df46d927719889a1a9a90d7964dfd223e6c9e933719bcfd9ee55b8e"
  },
  "islamabad:authentic": {
    "N": 4104,
    "step": 1.688434,
    "sha": "d5605efc48c69ab3ecf75c1b27d9ca32c277860cd46e6eb67f76d94cb70b7df9"
  },
  "peshawar:arcade": {
    "N": 3240,
    "step": 2.4,
    "sha": "27bb234b3e040f049e33ae82078ec3560ba75f2007b6e7d8d66d2b3fb34a0f61"
  },
  "peshawar:authentic": {
    "N": 3240,
    "step": 2.00741,
    "sha": "e00317786b38b69b07591b3bc407e0e8402ba6aaec425c97d806fddef49b26f7"
  },
  "quetta:arcade": {
    "N": 3536,
    "step": 2.4,
    "sha": "79ce210bdc273b0d623b063061a6e413d201b63a76ed1350e5b2a685a7159dab"
  },
  "quetta:authentic": {
    "N": 3536,
    "step": 1.910504,
    "sha": "dc71bb9c14f98d75ab5caea4fe1fa847cdcce8f9b1915f59379a9ee3fb99e319"
  },
  "murree:arcade": {
    "N": 2520,
    "step": 2.4,
    "sha": "66c27146fc01228b1519c0bedc7f43ff9cb54749c767c765777635958a0a7639"
  },
  "murree:authentic": {
    "N": 2520,
    "step": 1.942238,
    "sha": "91f2428d47081666322315755da5256dee05a2fa2d982ead2e8069bfbe68a623"
  },
  "gwadar:arcade": {
    "N": 2736,
    "step": 2.4,
    "sha": "87fe2e27207b9fc8bb8e04b6fc3e68f47db11d8c7101333aadb5a505c8638222"
  },
  "saltrange:arcade": {
    "N": 3840,
    "step": 2.4,
    "sha": "aee8aa39d6bf8e92b941d1cb79cdc51fcd332769c77a84efe6af98418a446094"
  },
  "swat:arcade": {
    "N": 2736,
    "step": 2.4,
    "sha": "cf9d4dab631001a2d1adbfa79da97b42bbad1461e568b078752cd5eb41c8d61c"
  },
  "hunza:arcade": {
    "N": 3752,
    "step": 2.4,
    "sha": "7ca0f341269439dda10185903cec4e7570bf1f317e2ad466bc9132a191073449"
  },
  "gwadar:authentic": {
    "N": 2736,
    "step": 2.31649,
    "sha": "ec231d7f49be468d1d420eebd9b37e2222455b5ace921dec8534e65e45627ca6"
  },
  "saltrange:authentic": {
    "N": 3840,
    "step": 2.293463,
    "sha": "e20563e91de71775abf5b970e7c6d27710938c7267470c9e2acd759ef37b43ec"
  },
  "swat:authentic": {
    "N": 2736,
    "step": 2.875113,
    "sha": "4b62ecc670888bf39efdd16ad653bef40efb42c957305a7311af5fbe992a8abb"
  },
  "hunza:authentic": {
    "N": 3752,
    "step": 2.082846,
    "sha": "6f5a5ae97bb93d232370ebb153ccc11564e1c72321caef24dd544f6a621a7870"
  }

};
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(171)]));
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
for(const stage of catalogue){
  const {id,layout}=stage,r=GTRouteGeometry.get(stage),{N,east,north,elevation,heading,left,right}=r;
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
assert.equal(catalogue.length,20);
console.log('Verified all 20 route shapes,',comparisons,'independent full-scan clearance values and',tested,'lane terrain/water samples.');
