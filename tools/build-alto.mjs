// Original 2000 Pakistan-market five-door Alto. Run with node tools/build-alto.mjs.
// World units are metres, +Z is the nose. Wheel centres are 2.36 m apart.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile } from 'node:fs/promises';

const scene = new T.Scene();
const shapes = new Map(), sides = [-1,1];
const {sin, cos, PI, sqrt, abs, max, min} = Math;
const mix = (a,b,u)=>a+(b-a)*u;
const V = (...p)=>new T.Vector3(...p);
function material(name,color,metalness=.06,roughness=.45) {
  const mat = new T.MeshStandardMaterial({name,color,metalness,roughness,side:T.DoubleSide});
  shapes.set(mat,[]);
  return mat;
}
const paint=material('Alto_Paint',0xc1cbcf,.43,.23);
const rubber=material('Trim',0x171c20), deep=material('Grille',0x090c10);
const windows=material('Glass',0x152030,.24,.16);
const alloy=material('Silver',0xa2a8ae,.69,.25);
const head=material('Headlights',0xfff6d8,.22,.16), tail=material('BrakeLights',0x970611,.14,.2);
const indicator=material('Signal',0xea8113,.2,.26), clear=material('Reverse',0xe1e3d9,.38,.21);
const plateF=material('Plate_Front',0xf3f2db), plateR=material('Plate_Rear',0xf3f2db);
const wheels=[-1.215,1.145];

function add(mat,geo) {
  if (mat!==plateF && mat!==plateR) geo.deleteAttribute('uv');
  shapes.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
}
function box(mat,at,size,fillet=0,rx=0,ry=0,rz=0) {
  const g=fillet ? new RoundedBoxGeometry(...size,1,fillet) : new T.BoxGeometry(...size);
  add(mat,g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(...at));
}
function line(mat,points,r=.005) {
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  add(mat,new T.TubeGeometry(path,points.length*2,r,5,false));
}
function patch(mat,m,n,fn) {
  const p=[],idx=[];
  for(let j=0;j<=n;j++) for(let i=0;i<=m;i++) {
    p.push(...fn(i/m,j/n));
    const a=j*(m+1)+i,b=a+m+1;
    if(i<m && j<n) idx.push(a,a+1,b,a+1,b+1,b);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  add(mat,geo);
}
function flush(target) {
  for (const [mat,list] of shapes) {
    if(!list.length) continue;
    const g=mergeVertices(mergeGeometries(list),.00001);
    const mesh=new T.Mesh(g,mat);
    mesh.name=mat.name;
    target.add(mesh);
    list.length=0;
  }
}

// Curved sides with rolled arch lips. Deliberately leave the wheel wells open.
const width=z=>.716-.055*Math.pow(abs(z)/1.663,12);
const belt=z=>.895-.012*z-.177*Math.pow(max(0,z-.72)/.943,1.62);
const sideX=(z,t)=>width(z)+.019*sin(PI*t)-.025*Math.pow(1-t,5)-.025*t**9;
const arch=z=>max(...wheels.map(w=>.27+sqrt(max(0,.316**2-(z-w)**2))));
const sill=.182;
const zs=[-1.663,-1.62,-1.57];
for(const w of wheels){
  if(w>0) zs.push(-.78,-.65,-.4,-.2,0,.24,.43,.6,.727);
  for(let k=0;k<=24;k++) zs.push(w-.316*cos(PI*k/24));
}
zs.push(1.51,1.56,1.61,1.64,1.663);
for(const s of sides) {
  patch(paint,zs.length-1,13,(u,v)=>{
    const z=zs[Math.round(u*(zs.length-1))];
    const bottom=wheels.some(w=>abs(z-w)<.31601)?arch(z):sill;
    const y=mix(bottom,belt(z),v);
    return [s*sideX(z,(y-sill)/(belt(z)-sill)),y,z];
  });
  for (const w of wheels) {
    patch(paint,24,4,(u,v)=>{
      const a=u*PI, r=.316+v*.034, z=w+r*cos(a), y=.27+r*sin(a);
      return [s*(sideX(z,(y-sill)/(belt(z)-sill))+.006+.009*sin(PI*v)),y,z];
    });
    patch(deep,24,1,(u,v)=>[s*mix(.46,width(w)+.007,v),.269+.318*sin(PI*u),w+.318*cos(PI*u)]);
  }
  box(paint,[s*.707,.213,-.035],[.053,.091,1.73],.023);
  for(const z of [-1.55,-.89,.82,1.48]) box(paint,[s*(width(z)-.04),.246,z],[.092,.125,.045],.013);
}
box(deep,[0,.266,-.035],[1.33,.176,1.75],.038);
box(deep,[0,.59,0],[1.23,.246,3.24],.062);

// The roof and glazing share boundary curves so there are no open pillars.
const end=(front,t)=>front ? .938-.715*t-.069*t**4 : -1.663+.239*t+.091*t**4;
const roofWidth=.522;
function cabin(z,t) {
  const x=mix(width(z)-.025,roofWidth,t)+.03*sin(PI*t);
  const y=mix(belt(z),1.398-.054*(z+.56)**2,t);
  return [x,y,z];
}
function endPoint(front,f,t) {
  const z=end(front,t), [w,y]=cabin(z,t);
  return [w*f,y+.024*(1-f*f),z+(front?1:-1)*(.043+.018*sin(t*PI))*(1-f*f)];
}
for (const s of sides) {
  patch(paint,18,9,(u,t)=>{
    const z=mix(end(false,t),end(true,t),u), [x,y]=cabin(z,t);
    return [s*x,y,z];
  });
  // Two door windows and the narrow fixed pane behind the rear door.
  for (const [left,right] of [
    [t=>end(false,t)+.152,t=>-1.12+.173*t],
    [t=>-1.095+.173*t,t=>-.276-.018*t],
    [t=>-.193-.012*t,t=>end(true,t)-.076]
  ]) {
    for (const rim of [true,false]) {
      patch(rim?rubber:windows,9,12,(u,v)=>{
        const t=mix(rim ? .035:.066,rim ? .936:.903,v);
        const round=.08*(Math.pow(abs(2*v-1),7))+(rim?0:.014);
        const z=mix(left(t)+round,right(t)-round,u),[x,y]=cabin(z,t);
        return [s*(x+(rim ? .006:.011)),y,z];
      });
    }
  }
  line(rubber,[-.237,-1.135].map(z=>[s*.698,belt(z)+.008,z]),.008);
  for(const [z,low] of [[-.237,-.237],[-1.136,-.82],[.799,.72]]) {
    const path=[[z,1],[z,.87],[z,.72],[mix(z,low,.48),.54],[low,.37],[low,.18],[low,.085]];
    line(rubber,path.map(([a,t])=>[s*(sideX(a,t)+.002),mix(sill,belt(a),t),a]),.0038);
  }
  for(const z of [-.94,-.073]) {
    box(rubber,[s*.737,.78,z],[.034,.046,.154],.016);
    box(alloy,[s*.757,.785,z],[.008,.011,.121]);
  }
  box(paint,[s*.732,.535,-.035],[.021,.039,1.74],.01);
  box(indicator,[s*.732,.685,1.024],[.014,.036,.074],.007);
  box(rubber,[s*.721,.952,.653],[.154,.044,.068],.016);
  box(rubber,[s*.811,.996,.669],[.177,.103,.099],.038,0,s*.25);
  box(alloy,[s*.805,.998,.621],[.149,.074,.011],.006,0,s*.25);
  line(rubber,[-1.256,-1.13,-.6,-.08,.104].map(z=>[s*.509,cabin(z,1)[1]+.002,z]),.006);
}
patch(paint,16,12,(u,v)=>{
  const f=u*2-1,z=mix(endPoint(false,f,1)[2],endPoint(true,f,1)[2],v);
  return [roofWidth*f,cabin(z,1)[1]+(.024+.028*sin(PI*v))*(1-f*f),z];
});
for(const front of [false,true]){
  const sign=front?1:-1;
  patch(paint,16,12,(u,t)=>endPoint(front,2*u-1,t));
  for(const rim of [true,false]) {
    patch(rim?rubber:windows,16,12,(u,v)=>{
      const t=mix(rim ? .033:.066,rim ? .955:.92,v);
      const f=(u*2-1)*((rim ? .956:.933)-(front ? .052:.128)*abs(2*v-1)**6);
      const [x,y,z]=endPoint(front,f,t);
      return [x,y+(front?(rim ? .006:.011):0),z+sign*(rim ? .006:.011)];
    });
  }
}
// Hood, hatch and pressed front apron.
patch(paint,20,14,(u,v)=>{
  const f=2*u-1,z=mix(endPoint(true,f,0)[2],1.663,v);
  return [(width(z)-.025)*f,belt(z)+(.024+.016*sin(PI*v))*(1-f*f),z];
});
for (const s of sides) {
  line(rubber,[.92,1.1,1.31,1.53,1.625].map(z=>[s*(width(z)-.106),belt(z)+.009,z]),.004);
  line(rubber,[[s*.052,.907,.855],[s*.298,.916,.829],[s*.551,.937,.768]],.009);
}
for (const front of [true,false]) {
  const s=front?1:-1;
  const z=s*1.663;
  patch(paint,24,12,(u,v)=>{
    const f=2*u-1;
    return [sideX(z,v)*f,mix(sill,belt(z),v)+.024*v*(1-f*f),z+s*.027*(1-f*f)];
  });
  box(paint,[0,.345,s*1.571],[1.405,.314,.345],.09);
  box(paint,[0,.218,s*1.709],[1.272,.034,.044],.015);
  box(paint,[0,.222,s*1.668],[1.31,.063,.13],.023);
}
box(paint,[0,.684,-1.614],[1.308,.466,.171],.082);
box(rubber,[0,.496,-1.706],[.977,.012,.006]);
box(rubber,[0,.327,-1.743],[.442,.162,.007]);
box(plateR,[0,.327,-1.749],[.372,.128,.008]);
box(rubber,[0,.718,-1.704],[.065,.062,.029],.014);
box(alloy,[0,.718,-1.721],[.019,.019,.007]);
for (let i=0;i<7;i++) {
  const t=.207+i*.086;
  line(rubber,[-.84,-.4,0,.4,.84].map(f=>{
    const [x,y,z]=endPoint(false,f,t); return [x,y,z-.012];
  }),.0018);
}
for (let j=0;j<3;j++) box(alloy,[-.452+j*.009,.711-.025*j,-1.705],[.093,.013,.009]);
box(alloy,[-.331,.176,-1.653],[.067,.058,.182],.015);
box(deep,[-.331,.176,-1.745],[.051,.043,.005]);
box(deep,[0,.325,1.742],[.902,.139,.009]);
box(paint,[0,.323,1.748],[.909,.027,.007]);
for (let i=-3;i<=3;i++) box(rubber,[i*.112,.325,1.747],[.009,.137,.005]);
box(plateF,[.19,.345,1.752],[.302,.117,.007]);
// Trapezoidal upper grille with two horizontal blades.
patch(deep,18,9,(u,v)=>{
  const f=u*2-1;
  return [f*(.276+.054*sqrt(v)),.515+.171*v+.028*f*f*(1-v),1.699-.021*f*f];
});
for (const t of [.341,.658]) {
  line(rubber,[-1,-.66,0,.66,1].map(f=>[f*(.276+.054*sqrt(t)),.515+.171*t+.028*f*f*(1-t),1.707-.021*f*f]),.011);
}
for (const s of sides) {
  // Both lamp clusters continue around the wing. The top edge of the
  // vertical rear lens follows the tapered seal of the back window.
  for(const seal of [true,false]) {
    patch(seal?rubber:head,16,10,(u,v)=>{
      const h=abs(v*2-1)**5;
      const a=mix(.39+.025*h-.019*v,.719-.017*h,u);
      return [s*a,.514+.170*v+.037*u*v+(seal?0:.008-.016*v),
        1.708-.026*u-.074*u**7+(seal?0:.007)+.012*sin(v*PI)];
    });
    patch(seal?rubber:tail,12,12,(u,v)=>{
      const x=.512+.199*u-.009*v+.057*v**5*(1-u);
      return [s*x,.555+(.268+.076*u)*v+(seal?0:.009-.017*v),
        -1.707+.075*u**6-(seal?0:.006)-.009*sin(v*PI)];
    });
  }
  for(const y of [.609,.706]) {
    patch(clear,10,5,(u,v)=>{
      const f=.081+.79*u-.066*(2*u-1)*abs(2*v-1)**4;
      return [s*(.505+.183*f),y+.048*(v-.5),-1.727+.075*f**6];
    });
  }
  patch(clear,7,6,(u,v)=>{
    const f=.72+.23*u;
    return [s*mix(.39-.019*v,.718,f),.528+.178*v,1.718-.026*f-.074*f**7+.012*sin(v*PI)];
  });
  for(let j=1;j<=6;j++){
    const u=j*.101;
    line(clear,[.08,.29,.52,.72,.913].map(v=>[
      s*mix(.39-.019*v,.718,u),.519+.165*v+.031*u*v,
      1.716-.026*u-.074*u**7+.012*sin(v*PI)]),.002);
  }
  line(rubber,[[s*.466,.498,-1.709],[s*.499,.539,-1.705],[s*.504,.754,-1.705],[s*.538,.814,-1.7]],.005);
  for (const [y,z] of [[.601,1.725],[.834,-1.71]]) {
    box(alloy,[0,y+s*.021,z],[.069,.016,.012],0,0,0,-.48);
    box(alloy,[0,y,z],[.064,.015,.012],0,0,0,.57);
  }
  box(rubber,[s*.324,.887,-.234],[.415,.49,.105],.042,-.11);
  box(rubber,[s*.324,1.145,-.25],[.213,.157,.092],.041);
}
box(deep,[0,.849,.563],[1.315,.109,.453],.047);
flush(scene);

// A shared revolved tyre and stamped hubcap with vents and four lugs.
const tire=material('Tire',0x1a1a1b,.01,.88);
const profile=[[.158,-.071],[.212,-.076],[.25,-.069],[.266,-.055],[.27,-.035],
  [.27,.035],[.266,.055],[.25,.069],[.212,.076],[.173,.074],[.158,.071]];
add(tire,new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),40).rotateZ(-PI/2));
function hub(mat,r,x,d,y=0,z=0,segs=32) {
  add(mat,new T.CylinderGeometry(r,r,d,segs).rotateZ(-PI/2).translate(x,y,z));
}
hub(alloy,.166,0,.141);
hub(rubber,.146,.071,.004);
hub(alloy,.139,.074,.006);
hub(alloy,.086,.078,.014);
hub(rubber,.031,.087,.008);
for(let j=0;j<12;j++) {
  const a=j*PI/6;
  hub(deep,.016,.078,.004,.115*cos(a),.115*sin(a),8);
  if(j%3===0) hub(rubber,.011,.087,.005,.053*cos(a),.053*sin(a),6);
}
const wheel=new T.Group();
flush(wheel);
for (const s of sides) for(const z of wheels) {
  const w=wheel.clone();
  w.position.set(s*.647,.27,z);
  w.rotation.y=s<0?PI:0;
  scene.add(w);
}

// GLTFExporter expects browser FileReader for binary buffers.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer();
    this.onloadend();
  }
};
const data=await new GLTFExporter().parseAsync(scene,{binary:true});
await writeFile(new URL('../assets/models/alto2000.glb',import.meta.url),new Uint8Array(data));
console.log('Alto VXR',data.byteLength,'bytes');
