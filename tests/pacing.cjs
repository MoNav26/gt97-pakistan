'use strict';
// Exercise the real Auto controller under a slow clock without slowing a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const js = fs.readFileSync(require.resolve('../vendor/three-race.js'), 'utf8');
for (const choice of ['auto', 'high', 'recovered']) {
  const window = {NFSPlatform: {get: () => choice === 'high' ? choice : 'auto'}};
  vm.runInNewContext(js.replace('window.NFSThreeRace = {',
    'window.NFSThreeRace = {S, PERF, perfFrame,'), {window});
  const {S, PERF, perfFrame, prepare} = window.NFSThreeRace;
  Object.assign(S, {ok:true, stageKey:'test', stageLayout:'arcade', renderer:{shadowMap:{enabled:true}}, sun:{}});
  let now = 0;
  for (let i=0; i<650; i++) perfFrame(now+=36);
  assert.equal(PERF.resScale, PERF.minScale);
  assert.equal(PERF.tier, 'med');
  assert.equal(S.renderer.shadowMap.enabled, true);
  assert.equal(PERF.nextTier, 'low');
  if (choice==='recovered') for (let i=0; i<300; i++) perfFrame(now+=16);
  prepare({id:'test'});
  assert.equal(PERF.tier, choice==='auto' ? 'low' : 'med');
  assert.equal(S.renderer.shadowMap.enabled, choice!=='auto');
  assert.equal(PERF.nextTier, null);
  assert.equal(PERF.ftn, 0);
  assert.equal(PERF.lastT, 0);
}
console.log('Automatic shadow tier changes are deferred until loading and respect recovery and overrides');
