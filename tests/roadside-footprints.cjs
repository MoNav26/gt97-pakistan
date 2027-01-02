// CPU-only actual instanced roadside meshes, all 16 routes and both quality
// tiers, no frustum culling. Sample overlapping 24-station windows through
// the complete lap, most notably every Quetta station 933..945.
'use strict';
const assert=require('node:assert/strict');
global.window=global.self=global;if(process.env.GT_WEBGL1)global.THREE=require('../vendor/three.min.js');else require('../vendor/gt-engine.js');
require('../assets/terrain-pipeline/authentic-dem.js');require('../assets/terrain-pipeline/authentic-paths.js');
const grad=()=>({addColorStop(){}}),ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
for(const s of ['route-data','street-data','route-geometry','three-shaders','regional-trees','districts'])require('../vendor/'+s+'.js');
for(const id in GTRoutesData){require('../vendor/tracks/'+id+'.js');require('../vendor/infill/'+id+'.js');}
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)])),behind=10,project=()=>({x:0,y:0,z:0,yaw:0,pitch:0});
const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),proxy=new THREE.Mesh(undefined,mat),ray=new THREE.Raycaster(),matrix=new THREE.Matrix4(),box=new THREE.Box3(),cen=new THREE.Vector3(),sz=new THREE.Vector3();
proxy.matrixAutoUpdate=false;
for(const stage of require('./track-catalogue.cjs'))for(const tier of ['high','low']){
  const {id,layout}=stage,route=GTRouteGeometry.get(stage),segments=Array.from(route.junction,(junction,i)=>({junction,junctionGap:route.gap[i],clearanceLeft:route.left[i],clearanceRight:route.right[i],curve:5.4*Math.tanh(route.turn[i]*17)}));
  const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x88bbee,.004);scene.add(new THREE.DirectionalLight());
  const track={route,stage,segments,N:route.N,traffic:[]},race={stage,track,player:{x:0,z:0,speed:2,car:{}},rivals:[],fx:{rain:id==='murree'?1:0}};
  const bins=new Map(),cell=24;
  for(let n=0;n<route.N;n++){const k=Math.floor(route.east[n]/cell)+':'+Math.floor(route.north[n]/cell);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(n);}
  let shelves=0,checks=0,hits=[],edges=0,frames=0;
  const bases=new Set(Array.from({length:Math.ceil(route.N/24)},(_,i)=>i*24));bases.add(route.N-1);
  if(id==='quetta')for(let n=933;n<=945;n++)bases.add(n);
  for(const i of [...bases].sort((a,b)=>a-b)){
    GTRouteGeometry.sample(route,i,0,path,behind);race.time=i*.07;
    Districts.update(THREE,scene,race,path,behind,i,tier,0,project);frames++;
    const c=Math.cos(route.heading[i]),s=Math.sin(route.heading[i]),e=route.east[i],n=route.north[i],y0=route.elevation[i];
    for(const m of scene.children){
      if(!m.isInstancedMesh||!m.count||!m.visible)continue;
      const key=m.name.replace('District / ','');
      if(!['shelf','plaster','stone','verge','earth','gable','ledge','trunk','pine','cyl'].includes(key))continue;
      if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();proxy.geometry=m.geometry;
      for(let j=0;j<m.count;j++){
        m.getMatrixAt(j,matrix);box.copy(m.geometry.boundingBox).applyMatrix4(matrix);box.getSize(sz);box.getCenter(cen);
        if(key==='shelf')shelves++;else if(sz.y<.8||Math.max(sz.x,sz.z)<2.5)continue;
        const ce=e-c*cen.x+s*cen.z,cn=n+s*cen.x+c*cen.z,cr=Math.hypot(sz.x,sz.z)/2+8.8;
        checks++;proxy.matrixWorld.copy(matrix);
        for(let iz=Math.floor((cn-cr)/cell);iz<=Math.floor((cn+cr)/cell);iz++)
          for(let ix=Math.floor((ce-cr)/cell);ix<=Math.floor((ce+cr)/cell);ix++)
            for(const k of bins.get(ix+':'+iz)||[]){
              const de=route.east[k]-e,dn=route.north[k]-n,x=-de*c+dn*s,z=de*s+dn*c,y=route.elevation[k]-y0;
              if(x<box.min.x-7.7||x>box.max.x+7.7||z<box.min.z-7.7||z>box.max.z+7.7||box.min.y>y+2.8||box.max.y<y+.15)continue;
              const a=route.heading[i]-route.heading[k];
              for(let offset=-8;offset<=8;offset++){
                const off=offset*.95,xx=x+off*Math.cos(a),zz=z-off*Math.sin(a);
                if(xx<box.min.x||xx>box.max.x||zz<box.min.z||zz>box.max.z)continue;
                // For solid shelves/low objects, ray from their upper bounds:
                // if the object begins at body height, a tall surface is not
                // benign overhead art. Pine geometry uses transparent cards,
                // so report edge overhang separately and only test body height.
                const top=key==='pine'?y+2.8:Math.max(y+5,box.max.y+1);
                ray.far=top-(y+.15);
                ray.set(new THREE.Vector3(xx,top,zz),new THREE.Vector3(0,-1,0));
                const hit=ray.intersectObject(proxy,false)[0];
                if(hit){
                  if(key==='pine'&&Math.abs(off)>=7.6-1e-6)edges++;
                  else hits.push({key,base:i,station:k,off,delta:hit.point.y-y});
                }
              }
            }
      }
    }
  }
  console.log(id,layout,tier,{frames,shelves,checks,edgePine:edges,firstHits:hits.slice(0,8)});
  assert.equal(hits.length,0,id+' '+layout+' '+tier+' low road intersections');
}
console.log('Sampled actual district roadside footprint clearance passed.');
