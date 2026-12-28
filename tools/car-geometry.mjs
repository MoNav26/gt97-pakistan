import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile } from 'node:fs/promises';

const shapes = new Map(), sides = [-1,1];
const mix = (a,b,u)=>a+(b-a)*u;
const V = (...p)=>new T.Vector3(...p);
function material(name,color,metalness=.06,roughness=.45) {
  const mat = new T.MeshStandardMaterial({name,color,metalness,roughness,side:T.DoubleSide});
  shapes.set(mat,[]);
  return mat;
}
function add(mat,geo) {
  if (!mat.name.startsWith('Plate_')) geo.deleteAttribute('uv');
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
// Group solid colours with similar finishes in a single vertex-coloured mesh.
export function combineFinish(finish,materials) {
  finish.vertexColors=true;
  for(const mat of materials) {
    for(const geo of shapes.get(mat)) {
      const rgb=new Uint8Array(geo.attributes.position.count*3);
      const values=mat.color.toArray().map(v=>Math.round(255*v));
      for(let i=0;i<rgb.length;i+=3)rgb.set(values,i);
      geo.setAttribute('color',new T.BufferAttribute(rgb,3,true));
      shapes.get(finish).push(geo);
    }
    shapes.get(mat).length=0;
  }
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

// GLTFExporter expects browser FileReader for binary buffers.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer();
    this.onloadend();
  }
};

export async function saveCar(scene, id, {compress=false}={}) {
  let data=new Uint8Array(await new GLTFExporter().parseAsync(scene,{binary:true}));
  if (compress) {
    const {default:gltfpack}=await import('gltfpack');
    // Keep the wheel transforms and material names used by the race loader.
    const source=data;
    await gltfpack.pack(['-i','raw.glb','-o','packed.glb','-cc','-kn','-km','-kv','-vtf','-vp','16','-vn','12'],{
      read:()=>source,
      write:(path,bytes)=>{data=bytes.slice();}
    });
  }
  await writeFile(new URL('../assets/models/'+id+'.glb',import.meta.url),data);
  console.log(id,data.byteLength,'bytes');
}

export { T, sides, mix, V, material, add, box, line, patch, flush };
