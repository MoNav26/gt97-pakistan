// A stage is playable after all map data is present and its first view is GPU-ready.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const screen = el('raceLoading'), meter = screen.querySelector('.load-meter');
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const status = text => { el('loadStatus').textContent = text; };
  const ticks = [];
  for (let i=0; i<=100; i++) {
    const angle = i*2.64-132;
    const rad = angle*Math.PI/180, major = i%10===0;
    ticks.push(`<path transform="rotate(${angle})" d="M0 -146v${major?21:i%5===0?14:7}" stroke="${major?'#edffff':'#369df3'}" stroke-width="${major?3:1.4}"/>`);
    if (major) ticks.push(`<text x="${105*Math.sin(rad)}" y="${5-105*Math.cos(rad)}">${i}</text>`);
  }
  el('loadTicks').innerHTML = ticks.join('');
  el('loadBack').onclick = () => window.NFS_GAME.quitToMenu();

  function paint(value) {
    const n = Math.floor(value);
    meter.setAttribute('aria-valuenow',n);
    el('loadValue').textContent = n;
    el('loadArc').setAttribute('stroke-dashoffset',100-value);
    el('loadNeedle').setAttribute('transform','rotate('+(value*2.64-132)+')');
  }
  function hide() { screen.hidden = true; }

  async function start(race, ids, active, render, reveal, primeHud) {
    const {stage,seed} = race;
    screen.hidden = false;
    el('loadCity').textContent = stage.city;
    el('loadRoute').textContent = stage.name + '  ·  ' + race.player.name;
    status('Loading streets');
    paint(0);
    let target=8, value=0, last=performance.now(), failed=false;
    function sweep(now) {
      if (!active() || failed || value===100) return;
      const dt = Math.max(0, Math.min(60,now-last));
      last = now;
      if (value<target) {
        value = Math.min(target, value + dt * Math.min(.19,.035+(target-value)*.006));
        paint(value);
      }
      if (value<100) requestAnimationFrame(sweep);
    }
    requestAnimationFrame(sweep);
    const advance = weight => () => { target+=weight; };
    try {
      // Let the browser paint before creating textures or a WebGL context.
      await frame(); await frame();
      if (!active()) return;
      const blocks = window.GTCityBlocks.load(stage.id).then(advance(18));
      const cars = window.NFSCarModels.preloadCars(ids).then(advance(20));
      const people = Promise.all([window.NFSPeopleModels.preload(),window.GTDrivers?.preload(race.player.driverProfile)]).then(advance(5));
      const ground = window.Districts.loadSurfaces(stage.id).then(advance(5));
      const scenery = (async () => {
        await Promise.all([blocks,ground]);
        if (!active()) return;
        if (!window.GTInfill?.[stage.id]) throw new Error('City map unavailable');
        status('Lighting the city');
        await frame();
        if (!active()) return;
        await window.NFSThreeRace.prepare(stage);
        target+=18;
        if (active()) status('Preparing the field');
      })();
      await Promise.all([scenery,cars,people]);
      if (!active()) return;
      status('Warming up the grid');
      // The first frames upload buffers and compile pipelines. Exercise normal
      // draws again after the upload fence before handing the scene to the HUD.
      for (let i=0; i<6; i++) {
        await frame();
        if (!active()) return;
        render(i===0);
        if (i===1) await window.NFSThreeRace.waitForGrid();
        target+=i<2 ? 6 : 2;
      }
      await window.NFSThreeRace.waitForGrid();
      if (!active()) return;
      if (race.mode==='multiplayer' && window.NFSMultiplayer?.isActive()) {
        // Arrive with the same distance left on everyone's dial.
        while (active() && value<target) await frame();
        if (!active()) return;
        status('Waiting for drivers');
        await window.NFSMultiplayer.gridReady(seed);
        if (!active()) return;
      }
      target=100;
      status('Grid ready');
      while (active() && value<100) await frame();
      if (!active()) return;
      // Give the browser actual composite frames for the HUD, mirror and
      // touch layers before the first timed frame. Keep the grid frozen.
      const holdUntil=performance.now()+160;
      primeHud?.();
      for(let i=0;i<5;i++) {
        await frame();
        if (!active()) return;
      }
      const remaining=holdUntil-performance.now();
      if (remaining>0) await new Promise(resolve=>setTimeout(resolve,remaining));
      if (!active()) return;
      hide();
      reveal();
    } catch (error) {
      if (!active()) return;
      failed = true;
      console.warn('Grid preparation failed',error);
      status('Unable to start · Go back to retry');
    }
  }
  window.GTLoading = {start,hide};
})();
