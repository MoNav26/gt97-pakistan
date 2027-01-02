'use strict';
const assert=require('node:assert/strict');
global.window=global.self=global;
for(const f of ['route-data','street-data','route-geometry','districts'])require('../vendor/'+f+'.js');
for(const f of ['authentic-dem','authentic-paths'])require('../assets/terrain-pipeline/'+f+'.js');
const stages=require('./track-catalogue.cjs'),edge=Districts.ruralRoadEdge;
let rural=0,settled=0,other=0,transitions=0;
for(const stage of stages){
  const route=GTRouteGeometry.get(stage),active=stage.id==='saltrange'&&stage.layout==='authentic';
  for(let n=0;n<route.N;n++){
    const actual=edge(stage.id,route,n);
    assert.equal(actual,active&&route.surveySettled?.[n]===0,stage.id+'/'+stage.layout+'/'+n);
    assert.equal(actual,edge(stage.id,route,n+route.N));
    assert.equal(actual,edge(stage.id,route,n-route.N));
    if(active){
      if(actual)rural++;else settled++;
      if(actual!==edge(stage.id,route,n-1))transitions++;
    }else {assert.equal(actual,false);other++;}
  }
}
assert.ok(rural>0&&settled>0&&transitions>=2&&other>0);
assert.equal(edge('saltrange',{layout:'authentic',N:3},0),false);
assert.equal(edge('saltrange',{layout:'authentic',N:3,surveySettled:Uint8Array.of(0)},0),false);
assert.equal(edge('saltrange',{layout:'authentic',N:3,surveySettled:Uint8Array.of(0,1,0)},NaN),false);
console.log('Surveyed visual road edge:',rural,'rural,',settled,'settled,',transitions,'transitions;',other,'other stations unchanged');
