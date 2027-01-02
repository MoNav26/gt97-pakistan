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

// 2. Zero road-following autopilot in BOTH presets
for (const preset of ['arcade', 'simulation']) {
  for (const city of ['murree', 'hunza', 'saltrange']) {
    const r = launch(city, 'authentic', 'civic96', preset);
    const p = r.player, h = strongest(r);
    p.z = h.best * 200; p.x = 0; p.speed = 80;
    let maxX = 0, maxHead = 0, off = false;
    for (let k = 0; k < 400 && p.z < (h.best + h.n) * 200 && !p.wreckTimer; k++) {
      tick();
      maxX = Math.max(maxX, Math.abs(p.x));
      maxHead = Math.max(maxHead, Math.abs(p.headingErr || 0));
      off ||= p.offroad || Math.abs(p.x) > 1.02;
    }
    assert.ok(off && maxHead > 0.17 && maxX > 1.02, `${preset} ${city} neutral input must NOT auto-steer`);
  }
}

// 3. Modest Street car turn-in, grip & braking: Arcade feels noticeably livelier & more forgiving
function cornerTest(carId, preset, speed = 92) {
  const r = launch('karachi', 'arcade', carId, preset);
  const p = r.player;
  p.z = 0; p.x = 0; p.speed = speed;
  keys.up = true; keys.right = true;
  for (let i = 0; i < 8; i++) tick();
  const turnYaw = p.yawRate;
  const turnX = p.x;
  keys.right = false; keys.up = false;
  for (let i = 0; i < 6; i++) tick();
  return { turnYaw, turnX, settledYaw: Math.abs(p.yawRate) };
}
function brakeTest(carId, preset) {
  const r = launch('karachi', 'arcade', carId, preset);
  const p = r.player; p.speed = 110;
  keys.down = true;
  for (let i = 0; i < 16; i++) tick();
  return p.speed;
}
const mehranArc = cornerTest('mehran', 'arcade', 88);
const mehranSim = cornerTest('mehran', 'simulation', 88);
assert.ok(mehranArc.turnYaw > mehranSim.turnYaw * 1.12, `Mehran Arcade turn-in (${mehranArc.turnYaw.toFixed(3)}) must beat Sim (${mehranSim.turnYaw.toFixed(3)})`);
assert.ok(mehranArc.turnX > mehranSim.turnX * 1.1, 'Mehran Arcade carves tighter');
const brakeArc = brakeTest('mehran', 'arcade');
const brakeSim = brakeTest('mehran', 'simulation');
assert.ok(brakeArc < brakeSim, `Arcade braking (${brakeArc.toFixed(1)}) must stop stronger than Sim (${brakeSim.toFixed(1)})`);

// 4. Late-90s Arcade brake-tap drift entry + low speed-loss + RWD > FWD > 4WD personality
function driftRun(carId, preset, brakeTap = false) {
  const r = launch('karachi', 'arcade', carId, preset);
  const p = r.player;
  const straight = r.track.segments.findIndex((s, i) => i > 50 && r.track.segments.slice(i, i + 15).every(q => Math.abs(q.curve) < 0.35));
  p.z = Math.max(0, straight) * 200; p.x = -0.6; p.speed = 88;
  Object.assign(keys, { up: true, right: true, down: brakeTap, handbrake: !brakeTap });
  for (let i = 0; i < 10; i++) tick();
  const onset = { drift: Math.abs(p.drift), speed: p.speed };
  Object.assign(keys, { right: false, left: true, down: false, handbrake: false });
  for (let i = 0; i < 5; i++) tick();
  return { onset, afterCatch: Math.abs(p.drift) };
}
const rwdArc = driftRun('merc70', 'arcade');
const rwdSim = driftRun('merc70', 'simulation');
const fwdArc = driftRun('civic96', 'arcade');
const fourArc = driftRun('pajero', 'arcade');
const tapArc = driftRun('merc70', 'arcade', true);
const tapSim = driftRun('merc70', 'simulation', true);
assert.ok(rwdArc.onset.speed > rwdSim.onset.speed, 'Arcade drift carries more exit momentum than Sim');
assert.ok(rwdArc.onset.drift > fwdArc.onset.drift && fwdArc.onset.drift > fourArc.onset.drift, 'Arcade preserves RWD > FWD > 4WD drift personality');
assert.ok(tapArc.onset.drift > 0.25 && tapSim.onset.drift === 0, 'Late-90s brake-tap entry works in Arcade without altering Simulation');

// 5. Restore default setting
g.save.settings.handling = 'arcade';
console.log('Arcade/Simulation handling presets verified.', {
  mehranArc: { yaw: +mehranArc.turnYaw.toFixed(3), x: +mehranArc.turnX.toFixed(3) },
  mehranSim: { yaw: +mehranSim.turnYaw.toFixed(3), x: +mehranSim.turnX.toFixed(3) },
  brake110: { arcade: +brakeArc.toFixed(1), sim: +brakeSim.toFixed(1) },
  driftSpeed: { arcade: +rwdArc.onset.speed.toFixed(1), sim: +rwdSim.onset.speed.toFixed(1) },
  driftPeak: { rwd: +rwdArc.onset.drift.toFixed(3), fwd: +fwdArc.onset.drift.toFixed(3), '4wd': +fourArc.onset.drift.toFixed(3), brakeTap: +tapArc.onset.drift.toFixed(3) }
});
