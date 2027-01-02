const fs=require('node:fs');global.window=global.self=global;require('../vendor/gt-engine.js');
THREE.TextureLoader.prototype.load=function(u,cb){cb(new THREE.Texture());};
const loader=new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
(async()=>{for(const id of ['margalla','swift','civic95','civic96','corolla','sunny']){
let b=fs.readFileSync('assets/models/'+id+'.glb'),g=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
g.scene.updateMatrixWorld(true);let bbox=new THREE.Box3().setFromObject(g.scene,true),sz=bbox.getSize(new THREE.Vector3()),cc=bbox.getCenter(new THREE.Vector3());
let meshes=[];g.scene.traverse(o=>{if(!o.isMesh)return;let p=o.geometry.attributes.position,n=o.geometry.attributes.normal;
let pos=[],norm=[],local=[],ind=[],v=new THREE.Vector3(),normalMatrix=new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);local.push(...v.toArray());v.applyMatrix4(o.matrixWorld);pos.push(...v.toArray());if(n)norm.push(...v.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix).toArray());}
let ix=o.geometry.index;for(let i=0;i<(ix?.count||p.count);i++)ind.push(ix?ix.getX(i):i);
meshes.push({name:o.name,mat:o.material.name,mesh:g.parser.associations.get(o)?.meshes,primitive:g.parser.associations.get(o)?.primitives,positions:pos,normals:norm,local,indices:ind,matrix:o.matrixWorld.elements});});
fs.writeFileSync('scratch/window-b-'+id+'.json',JSON.stringify({bbox:[bbox.min.toArray(),bbox.max.toArray()],meshes}));console.log(id,sz.toArray(),cc.toArray(),meshes.filter(x=>/glass/i.test(x.mat)).map(x=>[x.name,x.mat,x.mesh,x.positions.length/3]));}
})();
