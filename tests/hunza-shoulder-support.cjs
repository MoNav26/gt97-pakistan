'use strict';
// Actual surveyed Hunza terrain support for raised roadside shoulders.
// CPU only; compare instance bottom corners/centre against cut DEM.
const assert=require('node:assert/strict');global.window=global.self=global;
require('../vendor/gt-engine.js');
const grad=()=>({addColorStop(){}}),ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
for(const s of ['route-data','street-data','route-geometry','three-shaders','terrain','districts'])require('../vendor/'+s+'.js');
for(const s of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+s+'.js');
const stage=require('./track-catalogue.cjs').find(s=>s.id==='hunza'&&s.layout==='authentic');
const route=GTRouteGeometry.get(stage),N=route.N;
const segments=Array.from(route.junction,(junction,i)=>({junction,junctionGap:route.gap[i],clearanceLeft:route.left[i],clearanceRight:route.right[i],curve:5.4*Math.tanh(route.turn[i]*17)}));
const track={route,stage,segments,N,traffic:[]},race={stage,track,player:{x:0,z:0,speed:2,car:{}},rivals:[],fx:{rain:0}};
const path=Object.fromEntries(['xs','ys','zs','yaws','pitches'].map(k=>[k,new Float32Array(156)])),behind=10,project=()=>({x:0,y:0,z:0,yaw:0,pitch:0});
for(const tier of ['high','low']){
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x99aabb,.004);scene.add(new THREE.DirectionalLight());
 let total=0,worst=-Infinity,unsupported=[];
 const matrix=new THREE.Matrix4(),pos=new THREE.Vector3(),scale=new THREE.Vector3(),q=new THREE.Quaternion();
 for(let base=0;base<N;base+=32){
  GTRouteGeometry.sample(route,base,0,path,behind);race.time=base*.07;
  GTTerrain.update(scene,track,path,base,behind,tier,0);
  const surface=GTTerrain.surface(scene,route);
  Districts.update(THREE,scene,race,path,behind,base,tier,0,project);
  const yaw=route.heading[base],c=Math.cos(yaw),s=Math.sin(yaw);
  const dx=c*route.east[base]-s*route.north[base],dz=-s*route.east[base]-c*route.north[base],dy=-route.elevation[base];
  for(const m of scene.children.filter(o=>o.isInstancedMesh&&['District / verge','District / earth','District / paving'].includes(o.name))){
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
   const box=m.geometry.boundingBox;
   for(let id=0;id<m.count;id++){
    m.getMatrixAt(id,matrix);matrix.decompose(pos,q,scale);
    const width=Math.abs(scale.x*(box.max.x-box.min.x)),height=Math.abs(scale.y*(box.max.y-box.min.y));
    assert.ok(!(width>8.001&&height>=1.8&&height<=2.2),'Unexpected broad elevated outer land box '+m.name+' '+width+' × '+height+' at '+base);
    if(m.name!=='District / earth'||height<2||width<2)continue;
    total++;
    for(const x of [box.min.x,(box.min.x+box.max.x)*.5,box.max.x])for(const z of [box.min.z,(box.min.z+box.max.z)*.5,box.max.z]){
     const p=new THREE.Vector3(x,box.min.y,z).applyMatrix4(matrix);
     const xx=p.x-dx,zz=p.z-dz,g=surface(c*xx-s*zz,s*xx+c*zz);
     if(!g||g.water)continue;
     const gap=p.y-dy-g.y;worst=Math.max(worst,gap);
     if(gap>.25)unsupported.push({base,id,gap,width,height});
    }
   }
  }
 }
 console.log(tier,'narrow supported strips',total,'max bottom air gap',worst,'bad examples',unsupported.slice(0,5));
 assert.ok(total>2000);assert.equal(unsupported.length,0);
}
console.log('Hunza Authentic shoulder supports verified in both tiers.');
