'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { context, step, runUntilRacing } = require('./race-harness.cjs')({ mapped: true });
for (const name of ['authentic-dem', 'authentic-paths']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/terrain-pipeline/' + name + '.js'), 'utf8'), context);
}

const g = context.NFS_GAME;
const keys = g.keys;
let now = 0;

function launch(city, layout, carId, preset) {
  g.save.settings.handling = preset;
  Object.assign(keys, { up: false, down: false, left: false, right: false, handbrake: false, nitro: false });
  context.NFSPlatform.getAxes = () => null;
  g.startRace('time', g.cars.findIndex(c => c.id === carId), g.stages.findIndex(s => s.id === city), { layout, seed: 970421 });
  now = runUntilRacing(now + 50);
  const r = g.race;
  r.track.traffic = []; r.track.context = []; r.potholes = []; r.hazards = []; r.rivals = [];
  r.fx.rain = 0; r.fx.dust = 0; r.fx.gust = 0;
  return r;
}
const tick = () => step(now += 50);
function strongest(r, metres = 45) {
  const n = Math.ceil(metres / r.track.metresPerSegment), turn = r.track.route.turn;
  let best = 0, angle = 0;
  for (let i = 80; i < turn.length - n - 80; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum += turn[i + j];
    if (Math.abs(sum) > Math.abs(angle)) { best = i; angle = sum; }
  }
  return { best, n, angle };
}

// 1. Default preset and separate record keys
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
assert.match(html, /handling:\s*'arcade'/);
assert.match(html, /data-opt="handling" data-value="arcade"/);
assert.match(html, /data-opt="handling" data-value="simulation"/);
const arcRace = launch('karachi', 'arcade', 'civic96', 'arcade');
assert.equal(arcRace.handling, 'arcade');
assert.equal(arcRace.track.recordKey, 'karachi-osm1-steer1-drift2');
const simRace = launch('karachi', 'arcade', 'civic96', 'simulation');
assert.equal(simRace.handling, 'simulation');
assert.equal(simRace.track.recordKey, 'karachi-osm1-steer1-drift2-sim');
assert.notEqual(arcRace.track.recordKey, simRace.track.recordKey);

// 2. Simulation retains v91.4.2/v91.7.2 physical steering (zero road-following autopilot)
for (const city of ['murree', 'hunza', 'saltrange']) {
  const r = launch(city, 'authentic', 'civic96', 'simulation');
  const p = r.player, h = strongest(r);
  p.z = h.best * 200; p.x = 0; p.speed = 80;
  let maxX = 0, maxHead = 0, off = false;
  for (let k = 0; k < 400 && p.z < (h.best + h.n) * 200 && !p.wreckTimer; k++) {
    tick();
    maxX = Math.max(maxX, Math.abs(p.x));
    maxHead = Math.max(maxHead, Math.abs(p.headingErr || 0));
    off ||= p.offroad || Math.abs(p.x) > 1.02;
  }
  assert.ok(off && maxHead > 0.17 && maxX > 1.02, `simulation ${city} neutral input must NOT auto-steer`);
}

// 3. Arcade restores classic v91.4 (b2363c0) road-frame handling, drift, countersteer & mini-turbo
function driftRun(carId, preset, counter = false) {
  const r = launch('karachi', 'arcade', carId, preset);
  const p = r.player;
  const straight = r.track.segments.findIndex((s, i) => i > 50 && r.track.segments.slice(i, i + 15).every(q => Math.abs(q.curve) < 0.35));
  p.z = Math.max(0, straight) * 200; p.x = -0.65; p.speed = 85;
  Object.assign(keys, { up: true, right: true, handbrake: true });
  for (let i = 0; i < 10; i++) tick();
  const onset = { drift: p.drift, yaw: p.bodyYaw, speed: p.speed, headingErr: p.headingErr };
  Object.assign(keys, { right: false, left: counter, handbrake: false });
  for (let i = 0; i < 6; i++) tick();
  const recovered = { drift: p.drift, x: p.x };
  return { onset, recovered };
}
const rwdArcNeutral = driftRun('merc70', 'arcade', false);
const rwdArcCounter = driftRun('merc70', 'arcade', true);
const fwdArc = driftRun('civic96', 'arcade', false);
const fourArc = driftRun('pajero', 'arcade', false);
assert.equal(rwdArcNeutral.onset.headingErr, 0, 'Arcade uses v91.4 road-frame handling (headingErr === 0)');
assert.ok(rwdArcNeutral.onset.drift > fwdArc.onset.drift && fwdArc.onset.drift > fourArc.onset.drift, 'Arcade preserves RWD > FWD > 4WD drift personality');
assert.ok(rwdArcNeutral.recovered.drift > 0.5, 'Arcade retains drift momentum after releasing steering/handbrake');
assert.ok(rwdArcCounter.recovered.drift < rwdArcNeutral.recovered.drift * 0.6 && rwdArcCounter.recovered.drift > 0, 'Countersteer catches slide smoothly without reversing');

// 4. Arcade Murree curve drift stays on the road and awards mini-turbo
{
  const r = launch('murree', 'arcade', 'merc70', 'arcade');
  const p = r.player;
  p.z = 1072 * 200; p.x = -0.20; p.speed = 74;
  Object.assign(keys, { up: true, right: true, left: false, handbrake: true });
  for (let i = 0; i < 18; i++) {
    tick();
    assert.ok(Math.abs(p.x) < 1.02 && !p.wreckTimer, `Murree arcade curve drift stays on asphalt (frame ${i}, x=${p.x.toFixed(3)})`);
  }
  const charged = p.driftCharge;
  assert.ok(charged >= 0.65, 'Sustained curve drift earns mini-turbo: ' + charged);
  keys.handbrake = false;
  tick();
  assert.ok(p.driftBoostTimer > 0 && p.driftBoosts === 1, 'Releasing handbrake fires mini-turbo once');
}

// 5. Restore default setting
g.save.settings.handling = 'arcade';
console.log('Arcade (v91.4 classic) / Simulation (v91.7.2) handling presets verified.', {
  rwdPeak: +rwdArcNeutral.onset.drift.toFixed(3),
  fwdPeak: +fwdArc.onset.drift.toFixed(3),
  fourPeak: +fourArc.onset.drift.toFixed(3),
  neutralHold: +rwdArcNeutral.recovered.drift.toFixed(3),
  counterCatch: +rwdArcCounter.recovered.drift.toFixed(3)
});
