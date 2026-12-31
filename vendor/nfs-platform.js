/*!
 * nfs-platform.js — NFS2PK cross-platform polish (IIFE -> window.NFSPlatform). Feature-detected, never throws.
 *
 * EXISTING HOOKS IN NFS2PK.html THIS MODULE RELIES ON
 *  - window.NFS_GAME (created in init()): .screen ('race'|'pause'|'splash'|...), .togglePause(), .keys
 *  - Game's own keydown/keyup handler maps WASD/arrows/Shift/Space, Esc, C, V, R, M, H.
 *    Per #27, this module does NOT synthesize duplicate key events or mutate NFS_GAME.keys for gameplay driving;
 *    gameplay polls getAxes() / getButtons() directly. Only custom remapped non-default keys are intercepted.
 *  - DOM ids/classes: #tWheel, #tAccel, #tBrake, #tHand, #hud3d, #hudPause, #pauseResume, .tbtn, .twheel.
 *  - Storage key: 'nfs2pk.platform.v1' (independent of game's SAVE_KEY, with in-memory fallback).
 *
 * PUBLIC API (window.NFSPlatform)
 *  - init(opts?)                   : optional {game, hooks:{pause,camera,horn,nitro,restart,view3d,audioUnlock,resize,getScreen}}
 *                                    (auto-initializes on DOM ready so explicit init() is optional)
 *  - getAxes()                     : {steer:-1..1, throttle:0..1, brake:0..1, handbrake:bool, nitro:bool, active:bool, connected:bool}
 *  - getButtons()                  : edge flags {pause, camera, horn, restart, view3d} (consumed/cleared on read)
 *  - haptic(kind, strength0to1)    : kind = 'crash'|'curb'|'nitro'|'bump'|'finish'|'tap'
 *  - get(key) / set(key, val)      : persisted settings: quality('auto'|'low'|'med'|'high'), volume(0..1),
 *                                    scheme / controls('auto'|'wheel'|'buttons'|'gamepad'), invertSteer(bool),
 *                                    sensitivity(0.5..1.5), reducedMotion(bool|null), colorblind(bool), vibration(bool), deadzone
 *  - settings                      : {get, set, all, reset, isPersistent}
 *  - flags                         : {reducedMotion:bool, colorblind:bool} (live getter)
 *  - setRaceActive(bool)           : manages screen wake-lock + race touch guards (aliases: raceStart(), raceEnd())
 *  - toggleFullscreen()            : requests/exits fullscreen + landscape orientation lock on touch
 *  - isFullscreen() / fullscreenSupported()
 *  - remap(action, codes) / getKeymap()
 *  - unlockAudio() / setupPWA() / on(event, fn) / isTouch() / isPortrait() / gamepadConnected()
 *  - CSS vars on :root: --sat --sar --sab --sal (safe-area insets), --vh --vw (visualViewport)
 *  - HTML classes: nfs-reduced-motion, nfs-colorblind, nfs-touch, nfs-fs, nfs-racing
 */
(function (root) {
  'use strict';
  var W = typeof window !== 'undefined' ? window : root;
  var D = typeof document !== 'undefined' ? document : null;
  var N = typeof navigator !== 'undefined' ? navigator : {};
  var STORE_KEY = 'nfs2pk.platform.v1';
  function safe(fn, dflt) { try { return fn(); } catch (e) { return dflt; } }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- settings (localStorage w/ memory fallback) ---------- */
  var DEFAULTS = {
    quality: 'auto', volume: 0.8, scheme: 'auto', controls: 'auto', invertSteer: false, sensitivity: 1,
    reducedMotion: null, colorblind: false, vibration: true, deadzone: 0.15, padLayout:'auto',
    keymap: {
      up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
      handbrake: ['Space', 'ShiftLeft'], pause: ['Escape', 'KeyP'], camera: ['KeyC'], horn: ['KeyH'], nitro: ['KeyN'],
      restart: ['KeyR'], view3d: ['KeyV']
    }
  };
  var mem = {}, store = null, data = {}, listeners = {};
  function emit(t, a) { (listeners[t] || []).slice().forEach(function (f) { safe(function () { f(a); }); }); }
  function on(t, f) {
    (listeners[t] = listeners[t] || []).push(f);
    return function () { var l = listeners[t] || []; var i = l.indexOf(f); if (i >= 0) l.splice(i, 1); };
  }
  function mqMatch(q) { return !!safe(function () { return W.matchMedia(q).matches; }, false); }
  function loadStore() {
    store = safe(function () { var s = W.localStorage; s.setItem('__nfs_t', '1'); s.removeItem('__nfs_t'); return s; }, null);
    var raw = store ? safe(function () { return store.getItem(STORE_KEY); }, null) : mem[STORE_KEY];
    var o = raw ? safe(function () { return JSON.parse(raw); }, {}) : {};
    data = {};
    for (var k in DEFAULTS) data[k] = (o && o[k] !== undefined) ? o[k] : JSON.parse(JSON.stringify(DEFAULTS[k]));
    if (o && o.scheme !== undefined && o.controls === undefined) data.controls = o.scheme;
    if (o && o.controls !== undefined && o.scheme === undefined) data.scheme = o.controls;
  }
  function save() {
    var s = safe(function () { return JSON.stringify(data); }, '{}');
    if (store) { try { store.setItem(STORE_KEY, s); return; } catch (e) { store = null; } }
    mem[STORE_KEY] = s;
  }
  function getSetting(k) {
    if (k === 'reducedMotion') return data.reducedMotion === null ? mqMatch('(prefers-reduced-motion: reduce)') : !!data.reducedMotion;
    if (k === 'scheme' || k === 'controls') return data.scheme !== undefined ? data.scheme : data.controls;
    return data[k];
  }
  function setSetting(k, v) {
    if (!(k in DEFAULTS)) return false;
    if (k === 'sensitivity') v = clamp(+v || 1, 0.5, 1.5);
    if (k === 'volume') v = clamp(+v, 0, 1);
    if (k === 'deadzone') v = clamp(+v || 0.15, 0.05, 0.5);
    if(k==='padLayout'&&!['auto','standard','usb12','usb8'].includes(v))v='auto';
    if (k === 'scheme' || k === 'controls') { data.scheme = v; data.controls = v; }
    else data[k] = v;
    save(); applyClasses(); emit('settings', { key: k, value: v });
    return true;
  }
  var settings = {
    get: getSetting, set: setSetting,
    all: function () { var o = {}; for (var k in data) o[k] = getSetting(k); return o; },
    reset: function () { data = JSON.parse(JSON.stringify(DEFAULTS)); save(); applyClasses(); emit('settings', { key: '*' }); },
    isPersistent: function () { return !!store; }
  };

  /* ---------- state ---------- */
  var cfg = { game: null, hooks: {} }, inited = false, racing = false;
  var gpState = { connected: false, id: '', steer: 0, throttle: 0, brake: 0, lookX: 0, handbrake: false, nitro: false, active: false };
  var btnEdges = { pause: false, camera: false, horn: false, restart: false, view3d: false, musicNext:false,musicPrev:false,musicToggle:false };
  var menuEdges={up:false,down:false,left:false,right:false,confirm:false,back:false}, navHold={}, lastMenuScreen='';
  var remapHeld = { up: false, down: false, left: false, right: false, handbrake: false, nitro: false };
  var prevBtn = {}, raf = 0, lastGpActivity = 0, wakeLock = null, wakeVideo = null;
  var wakePending = false, wakeEpoch = 0, wakeRetryTimer = 0;

  function game() { return cfg.game || W.NFS_GAME || null; }
  function screen() { return safe(function () { return cfg.hooks.getScreen ? cfg.hooks.getScreen() : game().screen; }, ''); }
  function hook(n) { var f = cfg.hooks[n]; return typeof f === 'function' ? f : null; }
  function triggerEdge(name) {
    btnEdges[name] = true;
    var f = hook(name);
    if (f) safe(f);
  }
  function isRaceScreen() { return screen() === 'race'; }
  function isGameControlScreen() {
    var s = screen();
    return s === 'race' || s === 'pause';
  }
  function clearButtonEdges() {
    for(var k in btnEdges)btnEdges[k]=false;
  }
  function autoPause() {
    // togglePause() is intentionally a toggle, so never call it after the game
    // has already moved to its pause screen (for example after a second hide).
    if (!isRaceScreen()) return;
    var f = hook('pause') || (game() && game().togglePause);
    if (f) safe(f);
    else btnEdges.pause = true;
    emit('pause');
  }

  /* ---------- CSS / classes / safe area / viewport ---------- */
  function injectCss() {
    if (!D || D.getElementById('nfs-platform-css')) return;
    safe(function () {
      var s = D.createElement('style'); s.id = 'nfs-platform-css';
      s.textContent =
        ':root{--sat:env(safe-area-inset-top,0px);--sar:env(safe-area-inset-right,0px);--sab:env(safe-area-inset-bottom,0px);--sal:env(safe-area-inset-left,0px)}' +
        'html.nfs-touch,html.nfs-touch body,html.nfs-racing,html.nfs-racing body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
        '#threeRaceCanvas,#threeRaceOverlay{touch-action:none}' +
        '.tbtn,.twheel,#tAccel,#tBrake,#tHand,#tWheel{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
        'html.nfs-reduced-motion *,html.nfs-reduced-motion *::before,html.nfs-reduced-motion *::after{animation-duration:.001s!important;animation-iteration-count:1!important;transition-duration:.001s!important;scroll-behavior:auto!important}' +
        'html.nfs-colorblind{--cb-good:#0072b2;--cb-warn:#e69f00;--cb-bad:#d55e00}' +
        ':focus-visible{outline:3px solid #ffb347!important;outline-offset:2px!important}' +
        '.nfs-gp-hint{position:fixed;left:50%;bottom:calc(14px + var(--sab));transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;font:600 12px/1.3 system-ui,sans-serif;padding:8px 14px;border-radius:999px;z-index:99999;pointer-events:none;transition:opacity .4s;opacity:0;white-space:nowrap}' +
        '.nfs-gp-hint.show{opacity:1}';
      (D.head || D.documentElement).appendChild(s);
    });
  }
  function toggleCls(el, c, val) { if (el && el.classList) safe(function () { el.classList.toggle(c, !!val); }); }
  function applyClasses() {
    if (!D) return;
    var h = D.documentElement;
    toggleCls(h, 'nfs-reduced-motion', getSetting('reducedMotion'));
    toggleCls(h, 'nfs-colorblind', !!data.colorblind);
    toggleCls(h, 'nfs-touch', isTouch());
    toggleCls(h, 'nfs-fs', isFullscreen());
    toggleCls(h, 'nfs-racing', racing);
  }
  function isTouch() { return !!safe(function () { return ('ontouchstart' in W) || (N.maxTouchPoints > 0); }, false); }
  function isPortrait() { return safe(function () { return W.innerHeight > W.innerWidth; }, false); }
  function viewportUpdate() {
    if (!D) return;
    safe(function () {
      var vv = W.visualViewport;
      var hgt = vv ? vv.height : W.innerHeight;
      var wid = vv ? vv.width : W.innerWidth;
      D.documentElement.style.setProperty('--vh', (hgt * 0.01) + 'px');
      D.documentElement.style.setProperty('--vw', (wid * 0.01) + 'px');
    });
  }
  var rzTimer = 0;
  function onResizeLike() {
    viewportUpdate();
    clearTimeout(rzTimer);
    rzTimer = setTimeout(function () {
      var f = hook('resize'); if (f) safe(f);
      emit('orientation', { portrait: isPortrait() });
    }, 120);
  }

  /* ---------- fullscreen + wake lock ---------- */
  function isFullscreen() { return !!safe(function () { return D && (D.fullscreenElement || D.webkitFullscreenElement); }, false); }
  function fullscreenSupported() { return !!safe(function () { var e = D.documentElement; return !!(e.requestFullscreen || e.webkitRequestFullscreen); }, false); }
  function toggleFullscreen() {
    return safe(function () {
      var e = D.documentElement, p;
      if (isFullscreen()) { p = (D.exitFullscreen || D.webkitExitFullscreen).call(D); }
      else if (e.requestFullscreen) p = e.requestFullscreen({ navigationUI: 'hide' });
      else if (e.webkitRequestFullscreen) p = e.webkitRequestFullscreen();
      else return false;
      if (p && p.catch) p.catch(function () {});
      safe(function () { var o = W.screen && W.screen.orientation; if (o && o.lock && !isFullscreen() && isTouch()) o.lock('landscape').catch(function () {}); });
      return true;
    }, false);
  }
  function shouldHoldWake() {
    return !!(racing && isRaceScreen() && !(D && D.hidden));
  }
  function acquireWake() {
    if (!shouldHoldWake() || wakeLock || wakeVideo || wakePending) return;
    safe(function () {
      if (N.wakeLock && N.wakeLock.request) {
        var epoch = wakeEpoch;
        wakePending = true;
        N.wakeLock.request('screen').then(function (l) {
          wakePending = false;
          // A pending request can resolve after a pause, tab hide, or race exit.
          if (epoch !== wakeEpoch || !shouldHoldWake()) {
            safe(function () { l.release(); });
            return;
          }
          wakeLock = l;
          if (l && l.addEventListener) l.addEventListener('release', function () {
            if (wakeLock === l) wakeLock = null;
            // Browsers can release locks when interrupted. Restore only while
            // the race is visibly active, never from a menu or pause screen.
            if (shouldHoldWake()) {
              clearTimeout(wakeRetryTimer);
              wakeRetryTimer = setTimeout(acquireWake, 500);
            }
          });
        }).catch(function () { wakePending = false; });
      } else if (D && D.body && !wakeVideo && isTouch()) {
        var v = D.createElement('video'); v.setAttribute('playsinline', ''); v.muted = true; v.loop = true;
        v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9px;top:-9px';
        v.src = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQAAAAhtZGF0AAAA';
        D.body.appendChild(v); wakeVideo = v;
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
      }
    });
  }
  function releaseWake() {
    wakeEpoch++;
    wakePending = false;
    clearTimeout(wakeRetryTimer);
    safe(function () { if (wakeLock && wakeLock.release) wakeLock.release(); wakeLock = null; });
    safe(function () { if (wakeVideo) { wakeVideo.pause(); if (wakeVideo.parentNode) wakeVideo.parentNode.removeChild(wakeVideo); wakeVideo = null; } });
  }
  function setRaceActive(active) {
    racing = !!active;
    applyClasses();
    if (racing) acquireWake(); else releaseWake();
    return racing;
  }

  /* ---------- iOS audio unlock + visibility auto-pause ---------- */
  var unlocked = false;
  function unlockAudio() {
    if (unlocked) return; unlocked = true;
    safe(function () { var f = hook('audioUnlock'); if (f) f(); });
    safe(function () {
      var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return;
      var c = W.__nfsPlatCtx = W.__nfsPlatCtx || new AC();
      if (c.state === 'suspended' && c.resume) c.resume();
      var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
      s.buffer = b; s.connect(c.destination); s.start(0);
    });
  }
  function onVisibility() {
    if (!D) return;
    if (D.hidden) {
      for (var r in remapHeld) remapHeld[r] = false;
      clearButtonEdges();
      if (isRaceScreen()) autoPause();
      releaseWake();
    } else {
      // Visibility restoration must not resume a paused game or its audio.
      // Wake/audio are restored by the next active race frame after the player
      // explicitly resumes.
      if (isRaceScreen()) {
        acquireWake();
        safe(function () { if (W.__nfsPlatCtx && W.__nfsPlatCtx.state === 'suspended') W.__nfsPlatCtx.resume(); });
      }
    }
  }

  /* ---------- haptics (navigator.vibrate + Gamepad vibrationActuator) ---------- */
  var PATTERNS = { crash: [60, 30, 120], curb: [12], nitro: [25, 20, 25], bump: [30], finish: [40, 40, 40, 40, 200], tap: [8] };
  function haptic(kind, strength) {
    if (!data.vibration) return false;
    var i = clamp(strength == null ? 0.6 : +strength, 0, 1), ok = false;
    safe(function () {
      if (N.vibrate) {
        var p = (PATTERNS[kind] || PATTERNS.tap).map(function (v, ix) { return ix % 2 ? v : Math.max(5, Math.round(v * (0.4 + i))); });
        ok = N.vibrate(p) || ok;
      }
    });
    safe(function () {
      var pads = N.getGamepads ? N.getGamepads() : [];
      for (var g = 0; g < pads.length; g++) {
        var p = pads[g]; if (!p || !p.connected) continue;
        var a = p.vibrationActuator;
        var dur = kind === 'curb' ? 55 : kind === 'bump' ? 110 : 220;
        var strong = kind === 'crash' ? i : kind === 'bump' ? i * 0.7 : i * 0.4;
        if (a && a.playEffect) { a.playEffect('dual-rumble', { startDelay: 0, duration: dur, weakMagnitude: i * 0.6, strongMagnitude: strong }).catch(function () {}); ok = true; }
        else if (p.hapticActuators && p.hapticActuators[0] && p.hapticActuators[0].pulse) { p.hapticActuators[0].pulse(i, dur); ok = true; }
      }
    });
    return ok;
  }

  /* ---------- gamepad (Standard Xbox / PS / Switch layout) ---------- */
  function curve(v, dz) {
    var a = Math.abs(v); if (a < dz) return 0;
    var n = (a - dz) / (1 - dz);
    return (v < 0 ? -1 : 1) * Math.pow(n, 1.6);
  }
  function pickPad() {
    var pads = safe(function () { return N.getGamepads ? N.getGamepads() : []; }, []) || [];
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) return pads[i];
    return null;
  }
  function btn(p, i) {
    var b = p.buttons && p.buttons[i];
    if (!b) return 0;
    if (typeof b !== 'object') return +b || 0;
    return typeof b.value === 'number' ? b.value : (b.pressed ? 1 : 0);
  }
  function edge(name, down, fn, enabled) { if (enabled && down && !prevBtn[name]) fn(); prevBtn[name] = down; }
  // Standard Web Gamepad mapping, with explicit DirectInput USB fallback
  // profiles for common 12- and 8-button pads. USB and Bluetooth use the
  // same Gamepad API; no browser extension, pairing or driver is required
  // beyond Windows recognizing the actual device.
  function padLayout(p){
    var pref=data.padLayout||'auto';if(pref!=='auto')return pref;
    return p.mapping==='standard'?'standard':(p.buttons?.length||0)>=10?'usb12':'usb8';
  }
  function layoutInputs(p){
    var type=padLayout(p), down=i=>btn(p,i)>.5;
    var standard=type==='standard', short=type==='usb8';
    var a=p.axes||[], sx=Number.isFinite(a[0])?a[0]:0, sy=Number.isFinite(a[1])?a[1]:0;
    var dz=clamp(+data.deadzone||.15,.05,.5),steer=curve(sx,dz);
    var dpadL=down(14),dpadR=down(15),dpadU=down(12),dpadD=down(13);
    // Some DirectInput devices expose their D-pad as a second X/Y pair.
    // Never interpret unrecognized hat-switch axes as analog throttle.
    if(!steer&&(dpadL||dpadR))steer=dpadR?1:-1;
    var thr,brk,hb,nit,confirm,back,pause,cam,horn,restart,music;
    if(standard){thr=Math.max(btn(p,7),btn(p,0));brk=Math.max(btn(p,6),btn(p,2));hb=down(1)||down(5);nit=down(4);confirm=down(0);back=down(1);pause=down(9);cam=down(3);horn=down(10);restart=down(8);music=down(11);}
    else if(short){thr=btn(p,0);brk=btn(p,1);hb=down(2);nit=down(3);confirm=down(0);back=down(1);pause=down(5);cam=down(4);horn=down(6);restart=down(7);music=false;}
    else{thr=Math.max(btn(p,7),btn(p,1));brk=Math.max(btn(p,6),btn(p,0));hb=down(2)||down(5);nit=down(4);confirm=down(1);back=down(2);pause=down(9);cam=down(3);horn=down(10);restart=down(8);music=down(11);}
    // Right-stick X is a dedicated look axis, never part of steering or drive activity.
    var rx=a.length>=4&&Number.isFinite(a[2])?a[2]:0,lookX=curve(clamp(rx,-1,1),Math.max(.20,dz));
    return {type,lookX,steer:clamp(steer,-1,1),throttle:clamp(thr,0,1),brake:clamp(brk,0,1),hb,nit,confirm,back,pause,cam,horn,restart,music,dpadU,dpadD,
      up:dpadU||sy<-.65,down:dpadD||sy>.65,left:dpadL||sx<-.65,right:dpadR||sx>.65};
  }
  function navRepeat(key,held,enabled){
    var n=Date.now(), old=navHold[key]||0;
    if(!held||!enabled){delete navHold[key];return;}
    if(!old||n>=old){menuEdges[key]=true;navHold[key]=n+(old?125:330);}
  }
  function releasePad(){
    var had=gpState.connected;gpState.connected=false;gpState.active=false;gpState.steer=gpState.throttle=gpState.brake=gpState.lookX=0;gpState.handbrake=gpState.nitro=false;
    if(had){prevBtn={};navHold={};clearButtonEdges();for(var k in menuEdges)menuEdges[k]=false;if(isRaceScreen())autoPause();}
  }
  function pollGamepad() {
    var p=pickPad();
    if(!p){releasePad();return gpState;}
    var input=layoutInputs(p), sc=screen(), driving=sc==='race', menu=!driving;
    if(gpState.id!==p.id){prevBtn={};navHold={};gpState.id=p.id||'';}
    var any=Math.abs(input.steer)>.015||input.throttle>.025||input.brake>.025||input.hb||input.nit;
    if(any)lastGpActivity=Date.now();
    gpState.connected=true;gpState.layout=input.type;gpState.steer=input.steer;gpState.lookX=driving?input.lookX:0;gpState.throttle=input.throttle;gpState.brake=input.brake;
    gpState.handbrake=input.hb;gpState.nitro=input.nit;gpState.active=driving&&any;
    if(!sc)return gpState;
    if(lastMenuScreen!==sc){navHold={};lastMenuScreen=sc;for(var k in menuEdges)menuEdges[k]=false;}
    var controlsActive=isGameControlScreen();
    if(!controlsActive)clearButtonEdges();
    edge('start',input.pause,function(){triggerEdge('pause');},controlsActive);
    edge('camera',input.cam,function(){triggerEdge('camera');},driving);
    edge('horn',input.horn,function(){triggerEdge('horn');},driving);
    edge('restart',input.restart,function(){triggerEdge('restart');},driving);
    edge('mup',input.dpadU,function(){triggerEdge('musicNext');},driving);
    edge('mdown',input.dpadD,function(){triggerEdge('musicPrev');},driving);
    edge('musicToggle',input.music,function(){triggerEdge('musicToggle');},driving);
    edge('lb',input.nit,function(){var f=hook('nitro');if(f)safe(f);},driving);
    edge('menuConfirm',input.confirm||(sc==='splash'&&input.pause),function(){menuEdges.confirm=true;},menu);
    edge('menuBack',input.back,function(){menuEdges.back=true;},menu);
    for(var dir of ['up','down','left','right'])navRepeat(dir,input[dir],menu);
    return gpState;
  }
  function gpLoop(){raf=0;if(!pickPad()){releasePad();return;}pollGamepad();raf=(W.requestAnimationFrame||function(f){return setTimeout(f,16);})(gpLoop);}
  function startGpLoop(){if(!raf)raf=(W.requestAnimationFrame||function(f){return setTimeout(f,16);})(gpLoop);}

  var hintEl = null, hintTimer = 0;
  function showHint(text) {
    if (!D || !D.body) return;
    safe(function () {
      if (!hintEl) { hintEl = D.createElement('div'); hintEl.className = 'nfs-gp-hint'; hintEl.setAttribute('role', 'status'); D.body.appendChild(hintEl); }
      hintEl.textContent = text; hintEl.classList.add('show');
      clearTimeout(hintTimer); hintTimer = setTimeout(function () { hintEl.classList.remove('show'); }, 5000);
    });
  }
  function padKind(id) {
    id = (id || '').toLowerCase();
    return /054c|dualshock|dualsense|playstation|wireless controller/.test(id) ? 'ps'
      : /057e|nintendo|switch|pro controller/.test(id) ? 'switch' : 'xbox';
  }
  function onGpConnect(e) {
    var id = (e && e.gamepad && e.gamepad.id) || '', kind = padKind(id);
    gpState.connected = true; gpState.id = id; gpState.active = false; lastGpActivity = Date.now();
    var msg = kind === 'ps' ? 'R2 gas · L2 brake · ○ drift · L1 nitro · △ camera · Options pause'
      : kind === 'switch' ? 'ZR gas · ZL brake · A drift · L nitro · X camera · + pause'
      : 'RT gas · LT brake · B drift · LB nitro · Y camera · Menu pause';
    var layout=e?.gamepad?padLayout(e.gamepad):'standard';
    if(layout!=='standard')msg=layout==='usb8'?'Button 1 gas · 2 brake · 3 drift · 4 NOS · 6 pause':'USB layout · triggers or face buttons · Options → Controls';
    showHint('Controller connected — ' + msg + ' · Stick/D-pad menus');
    startGpLoop(); emit('gamepad', { connected: true, id: id, kind: kind });
  }
  function onGpDisconnect() {
    if(!pickPad())releasePad();
    showHint('Controller disconnected'); emit('gamepad', { connected: false });
  }

  /* ---------- keyboard remap (only non-default remapped codes + KeyP/KeyN) ---------- */
  var DEFAULT_CODES = {
    KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1,
    Space: 1, ShiftLeft: 1, ShiftRight: 1, Escape: 1, KeyC: 1, KeyV: 1, KeyR: 1, KeyM: 1, KeyH: 1, Enter: 1
  };
  function actionFor(code) {
    var km = data.keymap || {};
    for (var a in km) if (km[a] && km[a].indexOf(code) >= 0) return a;
    return null;
  }
  function onKey(e, down) {
    safe(function () {
      var code = e && e.code; if (!code) return;
      var a = actionFor(code); if (!a) return;
      // Never duplicate keys already handled natively by NFS2PK.html
      if (DEFAULT_CODES[code]) return;
      if (a in remapHeld) {
        remapHeld[a] = down;
        if (racing || screen() === 'race') e.preventDefault();
        return;
      }
      if (down && !e.repeat && (racing || screen() === 'race' || screen() === 'pause')) {
        if (a in btnEdges) { triggerEdge(a); e.preventDefault(); }
      }
    });
  }
  function remap(action, codes) {
    if (!(action in DEFAULTS.keymap)) return false;
    var km = data.keymap || JSON.parse(JSON.stringify(DEFAULTS.keymap));
    km[action] = Array.isArray(codes) ? codes.slice(0, 4) : [codes];
    data.keymap = km; save(); emit('settings', { key: 'keymap' });
    return true;
  }

  /* ---------- touch guards (prevent pull-to-refresh / zoom / long-press menu) ---------- */
  function installTouchGuards() {
    if (!D) return;
    var opt = { passive: false };
    safe(function () {
      D.addEventListener('touchmove', function (e) {
        // Paused and options panels are deliberately scrollable on touch.
        if (isRaceScreen() || (e.touches && e.touches.length > 1)) e.preventDefault();
      }, opt);
      ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { D.addEventListener(t, function (e) { e.preventDefault(); }, opt); });
      // Native touch-action on each control allows rapid taps on different buttons.
      D.addEventListener('contextmenu', function (e) {
        var t = e.target, tag = t && t.tagName;
        if (isTouch() || tag === 'CANVAS' || (t && t.closest && t.closest('.tbtn,.twheel,#touchControls'))) e.preventDefault();
      });
      D.addEventListener('dblclick', function (e) { if (isTouch() || racing) e.preventDefault(); });
      D.addEventListener('wheel', function (e) { if (e.ctrlKey) e.preventDefault(); }, opt);
    });
  }

  /* ---------- PWA (inline blob manifest + SW; http/https only, safe no-op on file://) ---------- */
  function setupPWA() {
    var proto = safe(function () { return W.location.protocol; }, '');
    if (proto !== 'http:' && proto !== 'https:') return false;
    if (!D || !D.head) return false;
    safe(function () {
      var icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="32" fill="#111"/><text x="96" y="124" font-size="72" font-family="Arial Black,sans-serif" font-weight="900" fill="#ffb347" text-anchor="middle">GT97</text></svg>');
      var man = { name: "Grand Trunk '97 — GT Pakistan", short_name: "GT '97", start_url: W.location.pathname || './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#000000', theme_color: '#111111', icons: [{ src: icon, sizes: '192x192 512x512', type: 'image/svg+xml', purpose: 'any' }] };
      if (!D.querySelector('link[rel="manifest"]') && W.URL && W.URL.createObjectURL && W.Blob) {
        var url = W.URL.createObjectURL(new W.Blob([JSON.stringify(man)], { type: 'application/manifest+json' }));
        var l = D.createElement('link'); l.rel = 'manifest'; l.href = url; D.head.appendChild(l);
      }
      if (!D.querySelector('meta[name="theme-color"]')) {
        var m = D.createElement('meta'); m.name = 'theme-color'; m.content = '#111111'; D.head.appendChild(m);
      }
    });
    safe(function () {
      if (!N.serviceWorker || (W.location && W.location.protocol === 'file:')) return;
      var swUrl = W.NFS_SW_URL || 'nfs-sw.js';
      N.serviceWorker.register(swUrl).catch(function () {});
    });
    return true;
  }

  /* ---------- public polling ---------- */
  function getAxes() {
    pollGamepad();
    if (isRaceScreen()) acquireWake();
    var rSteer = (remapHeld.right ? 1 : 0) - (remapHeld.left ? 1 : 0);
    var rActive = !!(remapHeld.up || remapHeld.down || remapHeld.left || remapHeld.right || remapHeld.handbrake || remapHeld.nitro);
    var active = gpState.active || rActive;
    var steer = gpState.active ? gpState.steer : rSteer;
    return {
      steer: active ? steer : 0,
      lookX: isRaceScreen()?gpState.lookX:0,
      throttle: gpState.active ? gpState.throttle : (remapHeld.up ? 1 : 0),
      brake: gpState.active ? gpState.brake : (remapHeld.down ? 1 : 0),
      handbrake: !!(gpState.handbrake || remapHeld.handbrake),
      nitro: !!(gpState.nitro || remapHeld.nitro),
      active: active,
      connected: gpState.connected
    };
  }
  function getButtons() {
    if (!isGameControlScreen()) {
      clearButtonEdges();
      return { pause:false,camera:false,horn:false,restart:false,view3d:false,musicNext:false,musicPrev:false,musicToggle:false };
    }
    if (pickPad() && !raf) pollGamepad();
    var out = Object.assign({},btnEdges);
    clearButtonEdges();
    return out;
  }

  function getMenuButtons(){
    pollGamepad();var out=Object.assign({},menuEdges);for(var k in menuEdges)menuEdges[k]=false;
    return out;
  }
  function padInfo(){var p=pickPad();return p?{connected:true,id:p.id||'USB controller',layout:padLayout(p),axes:p.axes?.length||0,buttons:p.buttons?.length||0}:{connected:false,id:'',layout:''};}

  function init(opts) {
    if (opts) {
      safe(function () {
        if (opts.game) cfg.game = opts.game;
        if (opts.hooks) for (var h in opts.hooks) cfg.hooks[h] = opts.hooks[h];
      });
    }
    if (inited) return api;
    inited = true;
    safe(loadStore); injectCss(); applyClasses(); viewportUpdate();
    if (!D) return api;
    safe(function () {
      W.addEventListener('resize', onResizeLike);
      W.addEventListener('orientationchange', function () { setTimeout(onResizeLike, 150); });
      if (W.visualViewport && W.visualViewport.addEventListener) W.visualViewport.addEventListener('resize', onResizeLike);
      D.addEventListener('visibilitychange', onVisibility);
      W.addEventListener('pagehide', function () { for (var r in remapHeld) remapHeld[r] = false; });
      ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (t) {
        D.addEventListener(t, function () { applyClasses(); onResizeLike(); if (!isFullscreen()) acquireWake(); });
      });
      ['pointerdown', 'touchend', 'keydown', 'click'].forEach(function (t) {
        D.addEventListener(t, unlockAudio, { once: true, passive: true, capture: true });
      });
      W.addEventListener('keydown', function (e) { onKey(e, true); }, true);
      W.addEventListener('keyup', function (e) { onKey(e, false); }, true);
      W.addEventListener('gamepadconnected', onGpConnect);
      W.addEventListener('gamepaddisconnected', onGpDisconnect);
      if (pickPad()) { startGpLoop(); gpState.connected = true; gpState.active = true; }
      var mq = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq && mq.addEventListener) mq.addEventListener('change', applyClasses);
      installTouchGuards();
      setupPWA();
    });
    return api;
  }

  var api = {
    version: 1, init: init,
    get: getSetting, set: setSetting, settings: settings, on: on,
    getAxes: getAxes, getLookX: function(){return isRaceScreen()?gpState.lookX:0;}, getButtons: getButtons, pollGamepad: pollGamepad, getMenuButtons:getMenuButtons, padInfo:padInfo,
    gamepadConnected: function () { return !!pickPad(); },
    remap: remap, getKeymap: function () { return JSON.parse(JSON.stringify(data.keymap || DEFAULTS.keymap)); },
    haptic: haptic, setRaceActive: setRaceActive,
    raceStart: function () { return setRaceActive(true); },
    raceEnd: function () { return setRaceActive(false); },
    toggleFullscreen: toggleFullscreen, isFullscreen: isFullscreen, fullscreenSupported: fullscreenSupported,
    unlockAudio: unlockAudio, setupPWA: setupPWA, isTouch: isTouch, isPortrait: isPortrait,
    get flags() { return { reducedMotion: !!getSetting('reducedMotion'), colorblind: !!data.colorblind }; },
    get reducedMotion() { return !!getSetting('reducedMotion'); },
    get colorblind() { return !!data.colorblind; },
    get wakeLockActive() { return !!(wakeLock || wakeVideo); }
  };

  safe(loadStore);
  W.NFSPlatform = api;
  // Auto-init safely in browser environments (still idempotent if gameplay calls init(opts) later)
  if (D && D.addEventListener) {
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { init(); }, { once: true });
    else safe(function () { init(); });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
