const fs=require('fs'),crypto=require('crypto'); global.window=global.self=global; require('../vendor/route-data.js');require('../vendor/route-geometry.js'); require('../assets/terrain-pipeline/authentic-dem.js');require('../assets/terrain-pipeline/authentic-paths.js');require('../tests/track-catalogue.cjs');
const out={};
for(const stage of NFS_STAGES.slice(-4)){
const r=GTRouteGeometry.get({...stage,layout:'authentic'}), h=crypto.createHash('sha256');
for(const a of [r.east,r.north,r.elevation,r.heading,r.turn,r.pitch]){const b=Buffer.alloc(a.length*4);for(let i=0;i<a.length;i++)b.writeInt32LE(Math.round(a[i]*10000),i*4);h.update(b);}
out[stage.id]={N:r.N,step:r.step,start:r.start,originE:r.originE,originN:r.originN,east:Array.from(r.east),north:Array.from(r.north),heading:Array.from(r.heading),turn:Array.from(r.turn),pitch:Array.from(r.pitch),elevation:Array.from(r.elevation),left:Array.from(r.left),right:Array.from(r.right),sha:h.digest('hex')};
}
fs.writeFileSync('scratch/geometry.json',JSON.stringify(out));
