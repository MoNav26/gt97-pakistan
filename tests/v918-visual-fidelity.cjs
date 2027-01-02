'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const webgl1 = process.env.GT_WEBGL1 === '1';

function loadThree() {
  if (!webgl1) {
    global.window = global.self = global;
    require(path.join(root, 'vendor/gt-engine.js'));
    return { T: global.THREE, ctx: global };
  }
  const src = fs.readFileSync(path.join(root, 'vendor/three.min.js'), 'utf8');
  const ctx = { console, Math, Float32Array, Uint8Array, Uint16Array, Uint32Array, Int16Array, ArrayBuffer, DataView, WeakMap, Map, Set, Number, Object, Array, JSON, atob, btoa };
  ctx.window = ctx.self = ctx.globalThis = ctx;
  vm.runInNewContext(src, ctx);
  global.window = global.self = ctx;
  global.THREE = ctx.THREE;
  return { T: ctx.THREE, ctx };
}

const { T, ctx } = loadThree();
const rev = +T.REVISION;

// 1. Track 2: road-film.js bimodal puddle shader & unchanged physics
{
  const rfSrc = fs.readFileSync(path.join(root, 'vendor/road-film.js'), 'utf8');
  vm.runInNewContext(rfSrc, ctx);
  const GTRuts = ctx.window.GTRuts;
  assert.ok(GTRuts && typeof GTRuts.step === 'function' && typeof GTRuts.update === 'function');

  // Verify physics step output behaves identically (standing puddle slows/lowers grip, rut clears water)
  const race = {
    track: { N: 64, traffic: [] },
    fx: { rain: 0.9 },
    time: 1.0,
    mode: 'quick',
    player: { x: 0, z: 100, speed: 90, car: { dims: [4.2, 1.7, 1.4] } },
    rivals: []
  };
  GTRuts.step(race, 2.0);
  assert.ok(race.player.water > 0.5 && race.player.water <= 1.0, 'expected standing rain water');
  assert.ok(race.player.filmGrip > 0.85 && race.player.filmGrip <= 1.15, 'expected bounded wet grip');

  // Attach shader hook and verify chunks compile cleanly for active Three revision
  const mat = new T.MeshStandardMaterial({ map: new T.DataTexture(new Uint8Array(16), 2, 2, T.RGBAFormat) });
  mat.onBeforeCompile = () => {};
  GTRuts.update(T, mat, race, 50, 50);
  assert.equal(mat.customProgramCacheKey(), 'gt-road-film-3');
  const shader = {
    uniforms: {},
    vertexShader: T.ShaderLib.standard.vertexShader,
    fragmentShader: T.ShaderLib.standard.fragmentShader
  };
  mat.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /float gtPuddle=0\.;/);
  assert.match(shader.fragmentShader, /smoothstep\(\.34,\.78,/);
  assert.match(shader.fragmentShader, /roughnessFactor=mix\(dampRough,\.078,puddle\);/);
  const expectedNorm = rev >= 150 ? 'nonPerturbedNormal' : 'geometryNormal';
  assert.ok(shader.fragmentShader.includes(expectedNorm), 'expected ' + expectedNorm + ' for Three r' + rev);
  GTRuts.dispose(mat);
}

// 2. Track 2: three-postfx.js extended wet puddle SSR range
{
  const pfxSrc = fs.readFileSync(path.join(root, 'vendor/three-postfx.js'), 'utf8');
  assert.match(pfxSrc, /film>\.14/);
  assert.match(pfxSrc, /p\.z>-62\./);
  assert.match(pfxSrc, /smoothstep\(26\.,62\.,-p\.z\)/);
  assert.match(pfxSrc, /fresnel/);
}

// 3. Track 1: terrain.js rock micro-relief shader & 7/8-arg update compatibility
{
  const tSrc = fs.readFileSync(path.join(root, 'vendor/terrain.js'), 'utf8');
  assert.match(tSrc, /installRockRelief/);
  assert.match(tSrc, /gtSunDir/);
  assert.match(tSrc, /gtRain/);
  assert.match(tSrc, /gtSteep/);
  assert.match(tSrc, /cliffCrest/);
  // Confirm zero WebGL2-only derivatives inside rock relief
  const reliefBlock = tSrc.slice(tSrc.indexOf('const installRockRelief'), tSrc.indexOf('let fadeMesh=null'));
  assert.doesNotMatch(reliefBlock, /\bdFdx\b|\bdFdy\b|\btextureLod\b/);

  // Execute terrain shader compilation against active Three Lambert template
  for (const s of ['route-data.js', 'street-data.js', 'route-geometry.js', 'terrain.js', 'tracks/murree.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(root, 'vendor', s), 'utf8'), ctx);
  }
  const route = ctx.window.GTRouteGeometry.get({ id: 'murree' });
  const track = { stage: { id: 'murree' }, route, N: route.N };
  const buf = Object.fromEntries(['xs', 'ys', 'zs', 'yaws', 'pitches'].map(k => [k, new Float32Array(156)]));
  ctx.window.GTRouteGeometry.sample(route, 0, 0.5, buf, 10);
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(); sun.position.set(10, 14, 6); scene.add(sun);

  ctx.window.GTTerrain.update(scene, track, buf, 0, 10, 'high', 0.1, 0.85);
  const groupHigh = scene.children[1];
  const slopeHigh = groupHigh.children[0];
  assert.ok(slopeHigh.material.onBeforeCompile, 'expected rock relief on high tier');
  const ls = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
  slopeHigh.material.onBeforeCompile(ls);
  assert.match(ls.vertexShader, /gtWorldPos=/);
  assert.match(ls.fragmentShader, /gtRain/);
  assert.equal(ls.uniforms.gtRain.value, 0.85);
  ctx.window.GTTerrain.update(scene, track, buf, 0, 10, 'high', 0.2); // 7-arg backward compat
  assert.equal(ls.uniforms.gtRain.value, 0);
  ctx.window.GTTerrain.dispose(scene);

  ctx.window.GTTerrain.update(scene, track, buf, 0, 10, 'low', 0.1, 0.85);
  const groupLow = scene.children[1];
  const slopeLow = groupLow.children[0];
  assert.ok(!slopeLow.material.customProgramCacheKey?.().includes('relief'), 'low tier must skip rock relief');
  ctx.window.GTTerrain.dispose(scene);
}

// 4. Track 3: three-showroom.js monsoon mode structure, disposal & CSP toggle in index.html
{
  const srSrc = fs.readFileSync(path.join(root, 'vendor/three-showroom.js'), 'utf8');
  assert.match(srSrc, /function ensureMonsoon/);
  assert.match(srSrc, /function renderMonsoonReflection/);
  assert.match(srSrc, /STATE\.monsoon\.refRT|m\.refRT\?\.dispose/);
  assert.match(srSrc, /studio === 'monsoon'/);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /id="garageBackdropToggle"/);
  assert.match(html, /studio:\s*garageStudioMode/);
  assert.doesNotMatch(html, /garageBackdropToggle[^>]*onclick=/i);
  const sw = fs.readFileSync(path.join(root, 'nfs-sw.js'), 'utf8');
  assert.match(sw, /const CACHE_NAME = `\$\{CACHE_PREFIX\}v91\.(?:8|9|10)`;/);
  for (const mod of ['terrain.js', 'road-film.js', 'three-postfx.js', 'three-race.js', 'three-showroom.js']) {
    assert.ok(new RegExp(`\\.\\/vendor\\/${mod.replace('.', '\\.')}\\?v=91\\.(?:8|9)`).test(html), 'missing ?v=91.8/9 cache-bust for ' + mod);
  }
}

console.log('v91.8 visual fidelity checks passed on Three r' + rev + (webgl1 ? ' (WebGL1 fallback)' : ' (WebGL2 modern)'));
