'use strict';
// Verify final runtime geometry against the source OSM polyline, not only the prefit array.
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global.self=global;
for(const f of ['vendor/route-data','vendor/street-data','vendor/route-geometry','assets/terrain-pipeline/authentic-dem','assets/terrain-pipeline/authentic-paths','vendor/road-lane-data','vendor/geo-signage'])require('../'+f+'.js');
const catalogue=require('./track-catalogue.cjs');
const raw=JSON.parse(fs.readFileSync(require.resolve('../tools/osm_routes.json'),'utf8'));
const ids=['gwadar','saltrange','swat','hunza'];
const expected=[{min:6,max:6.8,buildings:0},{min:8,max:9.3,buildings:10},{min:7.4,max:8.4,buildings:2000},{min:7.3,max:8.4,buildings:517}];
function distance(e,n,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],sq=dx*dx+dz*dz;if(!sq)return Math.hypot(e-a[0],n-a[1]);const t=Math.max(0,Math.min(1,((e-a[0])*dx+(n-a[1])*dz)/sq));return Math.hypot(e-a[0]-t*dx,n-a[1]-t*dz);}
for(let ci=0;ci<ids.length;ci++){
 const id=ids[ci],stage=catalogue.find(s=>s.id===id&&s.layout==='authentic'),r=GTRouteGeometry.get(stage),d=raw[id],e=expected[ci],dem=GTAuthenticDEM[id],survey=GTAuthenticSurroundings[id];
 assert.ok(d.points.length===d.osm_node_ids.length&&d.osm_way_ids.length===d.points.length);
 assert.equal(new Set(d.osm_node_ids).size,d.points.length,'source route repeats a node');
 assert.equal(d.verified_directed_edges,d.points.length,'unverified source edge');
 for(const way of d.osm_way_ids){const t=d.osm_way_tags[way];assert.ok(t&&t.highway&&!['footway','path','track','steps','cycleway','pedestrian'].includes(t.highway));assert.ok(!['private','no','customers'].includes(t.access)&&!['no','private'].includes(t.motor_vehicle)&&!['no','private'].includes(t.motorcar));}
 assert.ok(r.N*r.step/1000>=e.min&&r.N*r.step/1000<=e.max);
 const [lat,lon]=d.points[0],scale=111320*Math.cos(lat*Math.PI/180),src=d.points.map(p=>[(p[1]-lon)*scale,(p[0]-lat)*110540]),err=[];
 for(let i=0;i<r.N;i++){
  const x=r.east[i]+r.originE,z=r.north[i]+r.originN;let best=Infinity;
  for(let j=0;j<src.length;j++)best=Math.min(best,distance(x,z,src[j],src[(j+1)%src.length]));
  err.push(best);
 }
 const rms=Math.sqrt(err.reduce((a,b)=>a+b*b,0)/err.length),max=Math.max(...err),p95=err.slice().sort((a,b)=>a-b)[Math.floor(.95*err.length)];
 assert.ok(rms<3.2&&p95<5.5&&max<25,id+' inaccurate fitted path '+[rms,p95,max]);
 const grid=err.slice(0,47).concat(err.slice(-16));assert.ok(Math.max(...grid)<1.1,id+' geographic grid adjustment too large');
 for(const demData of [dem,dem.wide]){
  assert.ok(demData.width>50&&demData.height>50&&[.1,.2].includes(demData.quantization));
  const bytes=Buffer.from(demData.data,'base64');assert.equal(bytes.length,demData.width*demData.height*2);
  const min=Array.from({length:bytes.length/2},(_,j)=>bytes.readInt16LE(j*2));
  const lo=Math.min(...min)*demData.quantization+demData.altitude,hi=Math.max(...min)*demData.quantization+demData.altitude;
  assert.ok(lo>-100&&hi<8900&&min.every(n=>n!==-32768&&n!==32767),id+' DEM overflow or implausible survey altitudes');
 }
 assert.ok(survey&&survey.N===r.N&&survey.buildings.length===e.buildings&&r.surveySettled?.length===r.N);
 assert.ok(survey.crossings.length>0&&survey.crossings.every(([n,m])=>n>=0&&n<r.N&&m>0&&m<4));
 assert.ok(dem.water&&Buffer.from(dem.water,'base64').length===dem.width*dem.height);
 const lane=GTRoadLaneData[id];assert.equal(lane.count,r.N);assert.equal(lane.runs[0][0],0);
 assert.ok(GTGeoSignage.get(id,'authentic',0,r.N).city.length&&GTGeoSignage.get(id,'arcade',0,r.N).primary===NFSTracks[id].zones[0].name);
 console.log(id,'runtime geographic deviation RMS/p95/max',rms.toFixed(2),p95.toFixed(2),max.toFixed(2),'grid max',Math.max(...grid).toFixed(2),'mapped footprints',survey.buildings.length);
}
console.log('All four source/DEM/record-independent geometry checks passed.');
