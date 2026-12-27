'use strict';
const assert = require('node:assert/strict');
const harness = require('./race-harness.cjs')();
const { context, step, runUntilRacing, local } = harness;

// Finish a real race and assert persistent rewards are written by the engine.
context.NFS_GAME.startRace('quick', 0, 0);
let now = runUntilRacing(50);
let race = context.NFS_GAME.race;
race.laps = 1;
race.player.z = race.track.length - 10;
race.player.speed = 180;
const cashBefore = context.NFS_GAME.save.cash;
step(now += 50);
race = context.NFS_GAME.race;
assert.equal(race.state, 'finished', 'Crossing the final line must finish the race');
assert.ok(race.totalCashAwarded > 0, 'A completed race must award cash');
assert.ok(context.NFS_GAME.save.cash > cashBefore, 'Cash must persist after a finish');
assert.equal(context.NFS_GAME.save.career.races, 1, 'Career race count must increment');
assert.ok(local.has('nfs2pk_save_v1'), 'Race rewards must be saved');

// A paused race must not advance, and must resume through the real frame loop.
context.NFS_GAME.startRace('quick', 0, 0);
now = runUntilRacing(now + 50);
race = context.NFS_GAME.race;
race.player.speed = 120;
const beforePause = race.player.z;
context.NFS_GAME.togglePause();
assert.equal(context.NFS_GAME.screen, 'pause', 'Pause must open the pause screen');
step(now += 50);
assert.equal(race.player.z, beforePause, 'Paused gameplay must not advance player progress');
context.NFS_GAME.togglePause();
assert.equal(context.NFS_GAME.screen, 'race', 'Resume must restore the race screen');
step(now += 50);
assert.ok(race.player.z > beforePause, 'Resumed gameplay must advance player progress');

// Only obstacles in the closing lane should supersede corner guidance.
race.time = 4;
race.player.speed = 112;
race.track.traffic = [];
race.potholes = [{x: race.player.x,z:race.player.z+3200,r:.4}];
race.assist.timer = 0;
step(now += 50);
assert.equal(race.assist.label, 'POTHOLE');
race.potholes[0].x = .92;
race.assist.timer = 0;
step(now += 50);
assert.equal(race.assist.alert, '');
race.hazards.push({x:race.player.x,z:race.player.z+3700,ttl:8,r:.22});
race.assist.timer = 0;
step(now += 50);
assert.equal(race.assist.label, 'ROCKFALL');
assert.ok(harness.webglFrames > 0, 'The WebGL race renderer should receive game frames');
const render = context.NFSThreeRace.render;
context.NFSThreeRace.render = () => false;
step(now += 50);
assert.equal(context.NFS_GAME.screen, 'pause', 'Losing WebGL must pause the race');
const frozen = race.time;
step(now += 50);
assert.equal(race.time, frozen);
context.NFSThreeRace.render = render;
context.NFS_GAME.togglePause();
step(now += 50);
assert.equal(context.NFS_GAME.screen, 'race');
assert.ok(race.time > frozen);
console.log('race smoke test passed');
