'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {performance}=require('node:perf_hooks');
global.window=global.self=global;
if(process.env.GT_WEBGL1)global.THREE=require('../vendor/three.min.js');else require('../vendor/gt-engine.js');
for(const s of ['route-data','street-data','route-geometry','road-lane-data','road-markings'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const M=GTRoadMarkings,scene=new THREE.Scene(),count=170,behind=25;
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(count+1)]));
const road=new Float32Array((count+1)*6);
let frames=0,vertices=0,maxVertices=0,elapsed=0,tagged=0,unknown=0;
const sizes=new Set();
for(const stage of require('./track-catalogue.cjs')){
  const {id,layout}=stage,r=GTRouteGeometry.get(stage),N=r.N,track={stage,route:r,N};
  const profileCounts={};
  for(let ws=0;ws<N;ws++){
    const p=M.profile(id,layout,ws,N),l=M.lines(p,false);
    assert.ok(p===M.profile(id,layout,ws,N),'profile is not reused');
    assert.ok([1,2,3,4].includes(p.lanes));if(!p.oneway)assert.ok(p.lanes%2===0);
    if(id==='saltrange'&&layout==='arcade')assert.ok(p.lanes===3&&p.oneway);
    else if(layout==='arcade')assert.ok(p.lanes===2||p.lanes===4);
    if(p.lanes===3)assert.ok(p.oneway,'three lane must be a one-way carriageway');
    assert.equal(l.filter(x=>x.kind==='edge').length,2);
    if(!p.oneway)assert.ok(l.some(x=>x.kind==='centre'&&Math.abs(x.x)<.13));
    else assert.ok(!l.some(x=>x.kind==='centre'),'oneway must have no opposing-direction divider');
    for(const x of l)assert.ok(Math.abs(x.x)+x.width/2<7.6);
    sizes.add(p.lanes);if(p.tagged)tagged++;else unknown++;
    const label=p.lanes+(p.oneway?' one-way':' two-way');profileCounts[label]=(profileCounts[label]||0)+1;
  }
  let mesh;
  // Real curves and grades stress the exact triangle split. Include
  // peak heading change, peak grade and every lane-profile run.
  let sharp=0,steep=0;
  for(let k=1;k<N;k++){
    if(Math.abs(r.turn[k])>Math.abs(r.turn[sharp]))sharp=k;
    if(Math.abs(r.pitch[k])>Math.abs(r.pitch[steep]))steep=k;
  }
  const geometryFrames=new Set([0,Math.floor(sharp/24)*24,Math.floor(steep/24)*24]);
  for(let base=0;base<N;base+=24){
   GTRouteGeometry.sample(r,base,.45,path,behind);
   for(let i=0;i<=count;i++){
    const y=path.yaws[i],c=Math.cos(y),s=Math.sin(y),x=path.xs[i],z=path.zs[i],h=path.ys[i],j=i*6;
    road.set([x-c*7.6,h,z+s*7.6,x+c*7.6,h,z-s*7.6],j);
   }
   const at=performance.now(),m=M.update(THREE,scene,track,road,base,behind);
   elapsed+=performance.now()-at;
   if(mesh)assert.equal(m,mesh,'new mesh or material allocated per frame');
   mesh=m;const geo=m.geometry,n=geo.drawRange.count;
   assert.ok(n>0&&n%3===0,label(id,layout,base)+' no road paint');
   assert.ok(n<=geo.attributes.position.count&&n<=count*8*12);
   for(const attr of [geo.attributes.position,geo.attributes.color]){
     const range=attr.updateRanges?.[0]||attr.updateRange;
     assert.equal(range.count,n*3,'only active paint vertices should upload each frame');
   }
   for(let k=0;k<n*3;k++)assert.ok(Number.isFinite(geo.attributes.position.array[k]+geo.attributes.color.array[k]));
   if(geometryFrames.has(base)){
     // Check all triangle centroids against SOME actual underlying road
     // triangle at the same horizontal point (surface may overlap at joins).
     const arr=geo.attributes.position.array,eps=.0015;
     for(let k=0;k<n*3;k+=9){
       const x=(arr[k]+arr[k+3]+arr[k+6])/3,y=(arr[k+1]+arr[k+4]+arr[k+7])/3-.022,z=(arr[k+2]+arr[k+5]+arr[k+8])/3;
       let found=false;
       for(let j=0;j<count&&!found;j++){
         const q=j*6;
         for(const tri of [[q,q+6,q+3],[q+3,q+6,q+9]]){
           const [a,b,c]=tri,ax=road[a],az=road[a+2],bx=road[b]-ax,bz=road[b+2]-az,cx=road[c]-ax,cz=road[c+2]-az;
           const det=bx*cz-bz*cx;if(Math.abs(det)<1e-8)continue;
           const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
           if(u<-.0001||v<-.0001||u+v>1.0001)continue;
           const h=road[a+1]*(1-u-v)+road[b+1]*u+road[c+1]*v;
           if(Math.abs(h-y)<eps){found=true;break;}
         }
       }
       assert.ok(found,label(id,layout,base)+' paint centroid not on rendered triangle at '+x+','+z);
     }
   }
   maxVertices=Math.max(maxVertices,n);vertices+=n;frames++;
  }
  console.log(id,layout,JSON.stringify(profileCounts));
  const mat=mesh.material,geo=mesh.geometry;let retired=0;mat.addEventListener('dispose',()=>retired++);geo.addEventListener('dispose',()=>retired++);
  M.dispose(scene);assert.equal(scene.children.length,0);assert.equal(retired,2);
}
function label(id,layout,base){return id+'/'+layout+'/'+base}
assert.ok(sizes.has(2)&&sizes.has(3)&&sizes.has(4));
assert.ok(tagged>0&&unknown>0);
const html=fs.readFileSync('index.html','utf8'),worker=fs.readFileSync('nfs-sw.js','utf8'),shader=fs.readFileSync('vendor/three-shaders.js','utf8'),render=fs.readFileSync('vendor/three-race.js','utf8');
for(const f of ['road-markings.js','road-lane-data.js'])assert.ok(html.includes(f)&&worker.includes(f),'offline '+f);
const credits=fs.readFileSync('credits.html','utf8');
const credit=credits.match(/<tr data-file="vendor\/road-lane-data\.js">[\s\S]*?<\/tr>/)?.[0];
assert.ok(credit&&credit.includes('OpenStreetMap contributors')&&credit.includes('opendatacommons.org/licenses/odbl/1-0/')&&credit.includes('not a 1997 historical survey'),'lane tag provenance credits');
assert.ok(!shader.includes('Math.abs(x - 170.5)'),'old thirds divider in PBR texture');
assert.ok(!render.includes('c.fillRect(170, 0, 6, 128)'),'old fallback baked divider');
console.log('Valid lane profiles across every station; tagged',tagged,'approximate',unknown,'; frames',frames,'total submitted vertices',vertices,'peak triangles',maxVertices/3,'mean active upload bytes',Math.round(vertices/frames*24),'peak active upload bytes',maxVertices*24,'CPU mean ms',(elapsed/frames).toFixed(3));

