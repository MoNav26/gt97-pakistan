'use strict';
// CPU-only fixture: independent dense point-in-polygon and edge distance.
// Test the actual mapped rows and a synthetic seam/return-leg case.
const assert=require('node:assert/strict');
global.window=global;global.self=global;
require('../assets/terrain-pipeline/authentic-dem.js');
require('../assets/terrain-pipeline/authentic-paths.js');
for(const n of ['route-data','street-data','route-geometry','city-blocks'])require('../vendor/'+n+'.js');
for(const id of Object.keys(GTRoutesData)){
  require('../vendor/tracks/'+id+'.js');require('../vendor/infill/'+id+'.js');
}
function minDistance(x,z,pts){
  let d=Infinity,inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [a,b]=pts[j],[c,e]=pts[i],dx=c-a,dz=e-b;
    const f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    d=Math.min(d,Math.hypot(x-a-f*dx,z-b-f*dz));
    if((e>z)!==(b>z)&&x<(a-c)*(z-e)/(b-e)+c)inside=!inside;
  }
  return inside?-d:d;
}
const seam={N:4,east:[0,0,30,30],north:[0,30,30,0]};
assert.equal(GTCityBlocks.roadClear(seam,[-16,-1,-14,-1,-14,1,-16,1]),false,'closing segment');
assert.equal(GTCityBlocks.roadClear(seam,[60,60,62,60,62,62]),true,'safe remote polygon');
assert.equal(GTCityBlocks.roadClear(seam,[-32,-2,-27,-2,-27,32,-32,32]),false,'continuous leg');
require('../tests/track-catalogue.cjs');
for(const id of Object.keys(GTRoutesData))for(const layout of ['arcade','authentic']){
  const r=GTRouteGeometry.get({id,layout}),rows=[...r.buildings,...GTInfill[id].buildings];
  const omit=new Set(GTInfill[id].period.omit);
  let accepted=0,rejected=0;
  for(let index=0;index<rows.length;index++){
    if(omit.has(index))continue;
    const [n,,...ring]=rows[index];
    const ok=GTCityBlocks.roadClear(r,ring,n);
    if(id==='peshawar'&&layout==='authentic'&&index===851)
      assert.equal(ok,false,'Bala Hisar approach building encroachment');
    if(!ok){rejected++;continue;}accepted++;
    const c=Math.cos(r.heading[n]),s=Math.sin(r.heading[n]),pts=[];
    for(let i=0;i<ring.length;i+=2)
      pts.push([-r.east[n]+c*ring[i]-s*ring[i+1],r.north[n]+s*ring[i]+c*ring[i+1]]);
    const minX=Math.min(...pts.map(p=>p[0]))-10.6,maxX=Math.max(...pts.map(p=>p[0]))+10.6,
      minZ=Math.min(...pts.map(p=>p[1]))-10.6,maxZ=Math.max(...pts.map(p=>p[1]))+10.6;
    for(let i=0;i<r.N;i++){
      const k=(i+1)%r.N;
      // Dense independent 0.6 m spacing on the real approximately 2.4 m segments.
      for(const f of [0,.25,.5,.75]){
        const x=-(r.east[i]*(1-f)+r.east[k]*f),z=r.north[i]*(1-f)+r.north[k]*f;
        if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
        assert.ok(minDistance(x,z,pts)>=10.6-1e-8,id+' '+layout+' plot '+index+' intrudes at '+i);
      }
    }
  }
  if(!['gwadar','saltrange','swat','hunza'].includes(id)||layout==='authentic'&&id!=='gwadar')assert.ok(accepted>0,id+' lost all mapped buildings');
  console.log(id,layout,'mapped accepted',accepted,'rejected',rejected);
}
console.log('Mapped ring road-clearance tests passed.');
