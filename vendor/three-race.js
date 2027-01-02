/* ============================================================================
 * NFS II — PAKISTAN : vendor/three-race.js
 * Three.js WebGL racing renderer (r187, r149 compatibility path).
 * - ACESFilmic tone mapping + per-stage procedural PMREM environment
 * - Full 360° un-mirrored sky cylinder with no ceiling seam
 * - Un-mirrored START · FINISH gantry anchored at segment 0
 * - ID-keyed trafficPool + full disposeObj() VRAM cleanup
 * - webglcontextlost recovery, dt-driven pause-safe camera/rain/wheel spin
 * - Pakistani crescent-and-star flag, auto-fitted billboards, slope normals
 * - Outward body lean, squat/bounce/hill pitch, 3D-projected exhaust backfire
 * ============================================================================ */
(function () {
  'use strict';

  const ROAD_SEG_LEN = 2.4;
  const ROAD_HALF_W = 7.6;
  const LOOK_AHEAD = 145;
  const LOOK_BEHIND = 25;
  const TOTAL_SEGS = LOOK_AHEAD + LOOK_BEHIND;

  // Deterministic 0..1 hash for world-anchored grass, grates, delineators & puddle rings
  function seeded01(a, b) {
    let h = Math.imul((a | 0) + 17, 374761393) ^ Math.imul((b | 0) + 31, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // City-specific grounded biome palettes (grass/scrub, berm soil, dust motes, mist, fireflies)
  const CITY_BIOME = {
    Karachi:   { grass: 0x9b9256, grassAlt: 0xb5a662, berm: '#b49a70', dust: false, dustCol: 0xffd29a, mist: false, fireflies: false, grates: true },
    Lahore:    { grass: 0x43742d, grassAlt: 0x5d8a3c, berm: '#5d5345', dust: false, dustCol: 0xffd8a8, mist: false, fireflies: true,  grates: true },
    Islamabad: { grass: 0x3b7d31, grassAlt: 0x589844, berm: '#585c52', dust: false, dustCol: 0xffe0b0, mist: false, fireflies: true,  grates: true },
    Peshawar:  { grass: 0x7c7545, grassAlt: 0x948752, berm: '#7d6950', dust: true,  dustCol: 0xffc684, mist: false, fireflies: false, grates: true },
    Quetta:    { grass: 0x82704a, grassAlt: 0x9c8456, berm: '#856b50', dust: true,  dustCol: 0xffc992, mist: false, fireflies: false, grates: false },
    Murree:    { grass: 0x24552f, grassAlt: 0x386e40, berm: '#464d42', dust: false, dustCol: 0xd0d8e0, mist: true,  fireflies: true,  grates: false }
  };

  // Persistent path buffers (zero per-frame Float32Array allocations!)
  const BUF = {
    xs: new Float32Array(TOTAL_SEGS + 1),
    ys: new Float32Array(TOTAL_SEGS + 1),
    zs: new Float32Array(TOTAL_SEGS + 1),
    yaws: new Float32Array(TOTAL_SEGS + 1),
    pitches: new Float32Array(TOTAL_SEGS + 1),
    fwdX: new Float32Array(LOOK_AHEAD + 1),
    fwdY: new Float32Array(LOOK_AHEAD + 1),
    fwdZ: new Float32Array(LOOK_AHEAD + 1)
  };

  const S = {
    ok: false,
    canvas: null,
    overlayCanvas: null,
    overlayCtx: null,
    renderer: null,
    scene: null,
    camera: null,
    stageKey: '',
    sun: null,
    hemi: null,
    envTex: null,
    skyMesh: null,
    groundMesh: null,
    roadGeo: null,
    roadMat: null,
    postFx: null,
    leftRumbleGeo: null,
    rightRumbleGeo: null,
    rumbleMat: null,
    leftBermGeo: null,
    rightBermGeo: null,
    bermMat: null,
    grassMesh: null,
    grassMat: null,
    grateMesh: null,
    grateMat: null,
    delinPostMesh: null,
    delinCapMesh: null,
    delinCapMat: null,
    baseRoadRoughness: 0.78,
    baseRoadMetalness: 0.08,
    baseRoadNormalScale: 0.16,
    activeBiome: null,
    sunScreen: null,
    lastRainAmt: 0,
    gantryGroup: null,
    playerGroup: null,
    playerKey: '',
    rivalPool: [],
    trafficMap: new Map(),
    stageMod: null,
    stageObj: null,
    currentZone: null,
    wsPropMap: new Map(),
    wsLampMap: new Map(),
    smashedSet: new Set(),
    flyingProps: [],
    debrisPool: [],
    debrisGeo: null,
    smashCd: 0,
    visibleProps: [],
    visibleLamps: [],
    nightEmissiveMats: new Set(),
    landmarkPool: [],
    potholePool: [],
    contextPool: [],
    potholeGeo: null,
    potholeRimGeo: null,
    potholeDryMat: null,
    potholeMudMat: null,
    potholeRimMat: null,
    chevronPool: [],
    chevronGeo: null,
    chevronPoleGeo: null,
    chevronPoleMat: null,
    chevronMat: null,
    rivalPips: [],
    sunOrb: null,
    sunHalo: null,
    moonOrb: null,
    starPoints: null,
    beamParams: null,
    beamLight: null,
    todColors: null,
    dayNightCfg: null,
    todState: { progress: 0.15, nightFactor: 0, label: 'MORNING' },
    lastNightFac: -1,
    lastTrackN: 0,
    rainLines: null,
    rainFarLines: null,
    splashPool: [],
    splashGeo: null,
    splashTex: null,
    dustPoints: null,
    dustSeeds: null,
    fireflyPoints: null,
    fireflySeeds: null,
    mistPool: [],
    mistGeo: null,
    mistMat: null,
    lampHaloPool: [],
    lampHaloGeo: null,
    lampHaloMat: null,
    lampHaloTex: null,
    softGlowTex: null,
    mistTex: null,
    tmpObj: null,
    tmpColor: null,
    tmpColor2: null,
    billboardCache: new Map(),
    // Smooth dt-damped state
    skyYaw: 0,
    rig: null,
    tyreFX: null,
    lastCamMode: '',
    lastW: 0,
    lastH: 0,
    lastDpr: 0,
    isMob: false,
    lastPz: null,
    totalZ: 0,
    tmpVec: null
  };

  let _cachedSupport = null;
  let _lastError = '';
  function isSupported() {
    if (!window.THREE) { _lastError = 'three.min.js missing'; return false; }
    if (_cachedSupport !== null) return _cachedSupport;
    try {
      const t = document.createElement('canvas');
      const gl = t.getContext('webgl2', { failIfMajorPerformanceCaveat: false })
              || t.getContext('webgl', { failIfMajorPerformanceCaveat: false })
              || t.getContext('experimental-webgl');
      if (gl) {
        // Immediately release probe context so Android never hits simultaneous-context limits!
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
        _cachedSupport = true;
        return true;
      }
      _lastError = 'No WebGL context';
    } catch (e) { _lastError = String(e && e.message || e); }
    _cachedSupport = false;
    return false;
  }

  function disposeObj(obj) {
    if (!obj) return;
    window.GTDrivers?.cleanupCar(obj);
    obj.traverse(child => {
      const geoShared = child.geometry && (child.geometry._nfsShared || (child.geometry.userData && child.geometry.userData._nfsShared));
      if (child.isInstancedMesh) child.dispose();
      if (child.geometry && !geoShared) child.geometry.dispose();
      if (child.material) {
        const list = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of list) {
          const matShared = m && (m._nfsShared || (m.userData && m.userData._nfsShared));
          if (!m || matShared) continue;
          if (m.emissiveMap?._nfsOwned && !m.emissiveMap._nfsShared) m.emissiveMap.dispose();
          if (m.map && m.map._nfsOwned && !(m.map.userData && m.map.userData._nfsShared)) m.map.dispose();
          if (m.roughnessMap && m.roughnessMap._nfsOwned && !(m.roughnessMap.userData && m.roughnessMap.userData._nfsShared)) m.roughnessMap.dispose();
          m.dispose();
        }
      }
    });
  }

  function disposeEnvDetails() {
    const rmAndDispose = (obj) => {
      if (!obj) return;
      if (obj.parent) obj.parent.remove(obj);
      disposeObj(obj);
    };
    if (S.tyreFX) {
      rmAndDispose(S.tyreFX.wakes.mesh);
      rmAndDispose(S.tyreFX.marks.mesh);
      S.tyreFX = null;
    }
    S.beamParams = null;
    if (S.fieldShadow) {
      rmAndDispose(S.fieldShadow);
      S.fieldShadow = null;
    }
    S.beamLight?.dispose?.();
    S.beamLight = null;
    rmAndDispose(S.grassMesh);
    rmAndDispose(S.grateMesh);
    rmAndDispose(S.delinPostMesh);
    rmAndDispose(S.delinCapMesh);
    rmAndDispose(S.rainFarLines);
    rmAndDispose(S.dustPoints);
    rmAndDispose(S.fireflyPoints);
    for (const sp of S.splashPool) if (sp && sp.mesh) rmAndDispose(sp.mesh);
    for (const mp of S.mistPool) if (mp && mp.mesh) rmAndDispose(mp.mesh);
    for (const lh of S.lampHaloPool) if (lh) rmAndDispose(lh);
    if (S.leftBermGeo) S.leftBermGeo.dispose();
    if (S.rightBermGeo) S.rightBermGeo.dispose();
    if (S.bermMat) {
      if (S.bermMat.map && S.bermMat.map._nfsOwned) S.bermMat.map.dispose();
      S.bermMat.dispose();
    }
    if (S.splashGeo) S.splashGeo.dispose();
    if (S.splashTex) S.splashTex.dispose();
    if (S.mistGeo) S.mistGeo.dispose();
    if (S.mistMat) S.mistMat.dispose();
    if (S.lampHaloGeo) S.lampHaloGeo.dispose();
    if (S.lampHaloMat) S.lampHaloMat.dispose();
    if (S.lampHaloTex) S.lampHaloTex.dispose();
    if (S.softGlowTex) S.softGlowTex.dispose();
    if (S.mistTex) S.mistTex.dispose();
    if (S.grassMat) S.grassMat.dispose();
    if (S.grateMat) {
      if (S.grateMat.map && S.grateMat.map._nfsOwned) S.grateMat.map.dispose();
      S.grateMat.dispose();
    }
    S.grassMesh = null; S.grassMat = null;
    S.grateMesh = null; S.grateMat = null;
    S.delinPostMesh = null; S.delinCapMesh = null; S.delinCapMat = null;
    S.leftBermGeo = null; S.rightBermGeo = null; S.bermMat = null;
    S.rainFarLines = null;
    S.splashPool = []; S.splashGeo = null; S.splashTex = null;
    S.dustPoints = null; S.dustSeeds = null;
    S.fireflyPoints = null; S.fireflySeeds = null;
    S.mistPool = []; S.mistGeo = null; S.mistMat = null; S.mistTex = null;
    S.lampHaloPool = []; S.lampHaloGeo = null; S.lampHaloMat = null; S.lampHaloTex = null;
    S.softGlowTex = null;
    S.tmpObj = null; S.tmpColor = null; S.tmpColor2 = null;
    S.sunScreen = null;
  }

  function makeRoadTexture(isRain) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = isRain ? '#181e26' : '#292c33';
    c.fillRect(0, 0, 512, 256);
    // Subtle dark rubberized tire tracks
    c.fillStyle = isRain ? 'rgba(8,10,14,0.34)' : 'rgba(10,12,16,0.22)';
    for (const tx of [100, 185, 325, 410]) c.fillRect(tx - 16, 0, 32, 256);
    // Asphalt aggregate grain
    for (let i = 0; i < 1600; i++) {
      const x = (i * 97.3) % 512, y = (i * 53.7) % 256;
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.036)' : 'rgba(0,0,0,0.09)';
      c.fillRect(x, y, 2, 2);
    }
    // Lane marking geometry is shared with the PBR renderer.
    const tex = new window.THREE.CanvasTexture(cv);
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex._nfsOwned = true;
    return tex;
  }

  function makeWetRoughnessMap() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#707070'; // damp asphalt base
    c.fillRect(0, 0, 256, 256);
    // Glossy puddles (dark = smooth mirror sheen)
    for (let i = 0; i < 14; i++) {
      const px = (i * 73) % 220 + 18, py = (i * 119) % 220 + 18;
      const r = 18 + (i % 5) * 10;
      const g = c.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, '#141414'); g.addColorStop(1, 'rgba(112,112,112,0)');
      c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
    }
    const tex = new window.THREE.CanvasTexture(cv);
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex._nfsOwned = true;
    return tex;
  }

  function makeRumbleTexture(colA, colB, ruralAtlas=false) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const c = cv.getContext('2d');
    const a = '#c7af74', b = '#333337';
    // Painted concrete kerb blocks with mortar seams, grit & rubber scuff marks
    c.fillStyle = a; c.fillRect(0, 0, 128, 128);
    c.fillStyle = b; c.fillRect(0, 128, 128, 128);
    for (let i = 0; i < 650; i++) {
      const gx = (i * 53.7) % 128, gy = (i * 31.3) % 256;
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(18,14,12,0.12)';
      c.fillRect(gx, gy, 2.5, 2.5);
    }
    // Concrete block joint lines + beveled edge highlight
    c.fillStyle = 'rgba(15,12,10,0.42)';
    c.fillRect(0, 0, 128, 4); c.fillRect(0, 126, 128, 4); c.fillRect(0, 252, 128, 4);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(0, 0, 8, 256);
    c.fillStyle = 'rgba(10,10,12,0.28)';
    c.fillRect(114, 0, 14, 256);
    // Diagonal tire scrub streaks
    c.fillStyle = 'rgba(12,12,14,0.22)';
    for (const sy of [38, 168]) {
      c.fillRect(14, sy, 68, 7);
      c.fillRect(28, sy + 11, 52, 4);
    }
    // One atlas / one map sample: the original urban paint stays on the
    // left unchanged; the right is weathered unpainted concrete/road-edge
    // aggregate. No extra mesh, material slot, or sampler.
    let source=cv;
    if(ruralAtlas) {
      source=document.createElement('canvas');source.width=256;source.height=256;
      const g=source.getContext('2d');
      g.drawImage(cv,0,0);
      g.save();g.translate(128,0);
      g.fillStyle='#9f998c';g.fillRect(0,0,128,256);
      for(let i=0;i<900;i++){
        const x=(i*53.7)%128,y=(i*31.3)%256;
        g.fillStyle=i%3?'rgba(52,47,42,.12)':'rgba(236,227,206,.18)';
        g.fillRect(x,y,1.3+i%3,1.6+i%2);
      }
      const edge=g.createLinearGradient(0,0,128,0);
      edge.addColorStop(0,'rgba(50,45,37,.19)');edge.addColorStop(.24,'rgba(50,45,37,0)');
      edge.addColorStop(.76,'rgba(50,45,37,0)');edge.addColorStop(1,'rgba(50,45,37,.19)');
      g.fillStyle=edge;g.fillRect(0,0,128,256);
      // Faint material joints and dirty patches, rather than alternating paint.
      g.fillStyle='rgba(58,51,43,.20)';g.fillRect(0,0,128,2);g.fillRect(0,254,128,2);
      g.fillStyle='rgba(84,74,58,.12)';
      for(const y of [32,104,190])g.fillRect(12,y,27,7);
      g.restore();
    }
    const tex = new window.THREE.CanvasTexture(source);
    if ('colorSpace' in tex) tex.colorSpace = window.THREE.SRGBColorSpace;
    else tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = ruralAtlas?window.THREE.ClampToEdgeWrapping:window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.anisotropy = PERF.tier === 'low' ? 1 : PERF.tier === 'med' ? 2 : 8;
    tex._nfsOwned = true;
    return tex;
  }

  function makeBermTexture(baseHex) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = baseHex || '#5f5648';
    c.fillRect(0, 0, 128, 128);
    // Subtle concrete-edge curb strip on inner side (x: 0..22) blending into compacted gravel/earth
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0.0, 'rgba(195,190,178,0.28)');
    g.addColorStop(0.18, 'rgba(140,132,118,0.12)');
    g.addColorStop(0.75, 'rgba(18,16,12,0.12)');
    g.addColorStop(1.0, 'rgba(10,12,8,0.34)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const gx = (i * 47.3) % 128, gy = (i * 29.7) % 128;
      c.fillStyle = i % 3 === 0 ? 'rgba(255,245,220,0.10)' : 'rgba(12,10,8,0.14)';
      c.fillRect(gx, gy, 2, 2);
    }
    const tex = new window.THREE.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = window.THREE.SRGBColorSpace;
    else tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.ClampToEdgeWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.anisotropy = PERF.tier === 'low' ? 1 : 2;
    tex._nfsOwned = true;
    return tex;
  }

  function makeGrateTexture() {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = '#3a3d42'; c.fillRect(0, 0, 64, 128);
    c.strokeStyle = '#5c6068'; c.lineWidth = 5; c.strokeRect(2, 2, 60, 124);
    c.fillStyle = '#090b0f';
    for (let y = 12; y < 116; y += 14) {
      c.fillRect(10, y, 44, 7);
    }
    // Subtle center rib
    c.fillStyle = '#484c52';
    c.fillRect(29, 4, 6, 120);
    const tex = new window.THREE.CanvasTexture(cv);
    tex._nfsOwned = true;
    return tex;
  }

  function makeSoftGlowTexture(innerRgba, midRgba, outerRgba) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, innerRgba || 'rgba(255,244,210,0.95)');
    g.addColorStop(0.42, midRgba || 'rgba(255,198,118,0.38)');
    g.addColorStop(1, outerRgba || 'rgba(255,140,60,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const tex = new window.THREE.CanvasTexture(cv);
    tex._nfsOwned = true;
    return tex;
  }

  function makeSplashRingTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    const g = c.createRadialGradient(64, 64, 26, 64, 64, 58);
    g.addColorStop(0.0, 'rgba(210,235,255,0)');
    g.addColorStop(0.55, 'rgba(215,238,255,0.28)');
    g.addColorStop(0.76, 'rgba(235,246,255,0.88)');
    g.addColorStop(0.90, 'rgba(190,222,250,0.22)');
    g.addColorStop(1.0, 'rgba(190,222,250,0)');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
    // Subtle inner ripple ring
    c.strokeStyle = 'rgba(230,245,255,0.52)';
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(64, 64, 28, 0, Math.PI * 2); c.stroke();
    const tex = new window.THREE.CanvasTexture(cv);
    tex._nfsOwned = true;
    return tex;
  }

  // Lightweight 3-plane crossed grass/scrub tuft (9 tris, grounded at y=0, vertex AO root->tip)
  function makeGrassTuftGeometry() {
    const THREE = window.THREE;
    const pos = [];
    const col = [];
    const norm = [];
    const blades = [
      { a: 0.0,  w: 0.24, h: 0.56, lean: 0.09 },
      { a: 1.05, w: 0.20, h: 0.48, lean: 0.14 },
      { a: 2.15, w: 0.22, h: 0.62, lean: 0.11 }
    ];
    for (const b of blades) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a);
      const nx = -sa, nz = ca;
      const hw = b.w * 0.5;
      const x0 = -ca * hw, z0 = -sa * hw;
      const x1 =  ca * hw, z1 =  sa * hw;
      const tx = nx * b.lean, tz = nz * b.lean;
      // Split into 2 angled side-leaf triangles + 1 tall central blade triangle
      const pushV = (x, y, z, r, g, bl) => {
        pos.push(x, y, z);
        col.push(r, g, bl);
        norm.push(nx * 0.35, 0.92, nz * 0.35);
      };
      // Central tall blade
      pushV(x0, 0, z0, 0.38, 0.38, 0.34);
      pushV(x1, 0, z1, 0.38, 0.38, 0.34);
      pushV(tx, b.h, tz, 1.0, 1.0, 0.92);
      // Left fanning blade
      pushV(x0, 0, z0, 0.36, 0.36, 0.32);
      pushV(x0 * 0.2, 0, z0 * 0.2, 0.40, 0.40, 0.36);
      pushV(x0 * 1.9 + tx * 0.5, b.h * 0.72, z0 * 1.9 + tz * 0.5, 0.92, 0.94, 0.85);
      // Right fanning blade
      pushV(x1 * 0.2, 0, z1 * 0.2, 0.40, 0.40, 0.36);
      pushV(x1, 0, z1, 0.36, 0.36, 0.32);
      pushV(x1 * 1.9 - tx * 0.5, b.h * 0.68, z1 * 1.9 - tz * 0.5, 0.92, 0.94, 0.85);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    return geo;
  }

  const STAGE_ENV_CACHE = new Map();
  function makeStageEnv(renderer, stage) {
    const THREE = window.THREE;
    const p = (stage && stage.palette) || {};
    const sky = p.sky || ['#0c1730', '#3f355c', '#e68c52'];
    const envKey = `${sky.join(',')}|${p.sun || ''}|${p.accent || ''}`;
    if (STAGE_ENV_CACHE.has(envKey)) return STAGE_ENV_CACHE.get(envKey);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    // Spherical sky dome gradient so clearcoat cars & glass reflect true zenith -> horizon -> ground!
    const domeGeo = new THREE.SphereGeometry(24, 32, 16);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        cTop: { value: new THREE.Color(sky[0] || '#0c1730') },
        cMid: { value: new THREE.Color(sky[1] || '#3f355c') },
        cHor: { value: new THREE.Color(sky[2] || '#e68c52') },
        cGnd: { value: new THREE.Color('#0c101a') },
        cSun: { value: new THREE.Color(p.sun || '#ffc984') }
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'precision mediump float;',
        'varying vec3 vDir;',
        'uniform vec3 cTop, cMid, cHor, cGnd, cSun;',
        'void main(){',
        '  float y = vDir.y;',
        '  vec3 col = y > 0.0',
        '    ? mix(cHor, mix(cMid, cTop, smoothstep(0.18, 0.78, y)), smoothstep(0.0, 0.32, y))',
        '    : mix(cHor * 0.45, cGnd, smoothstep(0.0, -0.35, y));',
        '  float sunDot = max(1e-4, dot(vDir, normalize(vec3(-0.35, 0.22, 0.90))));',
        '  col += cSun * (pow(sunDot, 12.0) * 0.9 + pow(sunDot, 140.0) * 3.2);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    // Soft sodium streetlamp accent strips along horizon for racing-car shoulder highlights
    const lampMat = new THREE.MeshBasicMaterial({ color: p.accent || '#ffb860' });
    const stripGeo = new THREE.PlaneGeometry(3.5, 0.75);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const strip = new THREE.Mesh(stripGeo, lampMat);
      strip.position.set(Math.cos(a) * 14, 2.2, Math.sin(a) * 14);
      strip.lookAt(0, 0, 0);
      envScene.add(strip);
    }
    const rt = pmrem.fromScene(envScene, 0.025);
    domeGeo.dispose(); domeMat.dispose(); stripGeo.dispose(); lampMat.dispose();
    pmrem.dispose();
    rt.texture._nfsShared = true;
    STAGE_ENV_CACHE.set(envKey, rt.texture);
    return rt.texture;
  }

  function makeGroundTexture(stage) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    const p = (stage && stage.palette) || {};
    const baseHex = p.ground || '#2e3124';
    const city = (stage && stage.city) || '';
    const isKarachi = city === 'Karachi';
    const isMurree = city === 'Murree';
    const isQuetta = city === 'Quetta';

    c.fillStyle = baseHex;
    c.fillRect(0, 0, 512, 512);

    // Deterministic seeded noise so textures are consistent & tile cleanly (wrap across 0/512)
    let seed = 1337;
    for (let i = 0; i < (stage && stage.id ? stage.id.length : 0); i++) seed = (seed * 31 + stage.id.charCodeAt(i)) | 0;
    const rnd = () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const drawWrapped = (fn, x, y, r) => {
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          const px = x + ox, py = y + oy;
          if (px + r < 0 || px - r > 512 || py + r < 0 || py - r > 512) continue;
          fn(px, py);
        }
      }
    };

    // Broad organic soil/sand/moss patches
    const lightPatch = isKarachi ? 'rgba(255,232,188,0.11)' : isQuetta ? 'rgba(220,196,158,0.11)' : isMurree ? 'rgba(68,108,64,0.16)' : 'rgba(130,136,92,0.12)';
    const darkPatch  = isKarachi ? 'rgba(24,20,14,0.12)' : 'rgba(8,10,8,0.18)';
    for (let i = 0; i < 48; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 24 + rnd() * 58;
      const col = i % 2 === 0 ? lightPatch : darkPatch;
      drawWrapped((px, py) => {
        const g = c.createRadialGradient(px, py, r * 0.1, px, py, r);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
      }, x, y, r);
    }

    // Fine directional ripples (Karachi sand) or mossy striations (Murree)
    if (isKarachi) {
      c.strokeStyle = 'rgba(255,238,200,0.06)';
      c.lineWidth = 2;
      for (let y = 0; y < 512; y += 16) {
        c.beginPath();
        for (let x = 0; x <= 512; x += 32) {
          const yy = y + Math.sin((x / 512) * Math.PI * 4) * 3.5;
          if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
        }
        c.stroke();
      }
    }

    // Gravel, pebbles, dry grass blades, or pine needles
    const speckLight = isKarachi ? 'rgba(255,240,210,0.14)' : isMurree ? 'rgba(92,138,76,0.22)' : 'rgba(215,198,162,0.13)';
    const speckDark  = 'rgba(10,12,8,0.22)';
    for (let i = 0; i < 1800; i++) {
      const x = rnd() * 512, y = rnd() * 512;
      const sz = 1.5 + rnd() * 2.8;
      c.fillStyle = i % 3 === 0 ? speckLight : speckDark;
      c.fillRect(x, y, sz, isMurree ? sz * 0.55 : sz * 0.85);
    }

    // Scattered scrub tufts / stones
    const tuftCol = isMurree ? 'rgba(34,68,38,0.34)' : isQuetta ? 'rgba(98,82,62,0.28)' : isKarachi ? 'rgba(94,102,64,0.26)' : 'rgba(54,74,38,0.30)';
    c.fillStyle = tuftCol;
    for (let i = 0; i < 110; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 3 + rnd() * 7;
      drawWrapped((px, py) => {
        c.beginPath(); c.ellipse(px, py, r * 1.2, r * 0.7, 0, 0, Math.PI * 2); c.fill();
      }, x, y, r * 1.4);
    }

    const tex = new window.THREE.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = window.THREE.SRGBColorSpace;
    else tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.repeat.set(96, 96);
    tex.anisotropy = PERF.tier === 'low' ? 1 : PERF.tier === 'med' ? 2 : 8;
    tex._nfsOwned = true;
    return tex;
  }

  function makeStageSkyTexture(stage) {
    const cv = document.createElement('canvas');
    const sw = PERF.tier === 'low' ? 1024 : PERF.tier === 'med' ? 1536 : 2048;
    const sh = PERF.tier === 'low' ? 256 : PERF.tier === 'med' ? 384 : 512;
    cv.width = sw; cv.height = sh;
    const c = cv.getContext('2d');
    c._cssW = sw; c._cssH = sh;
    const p = (stage && stage.palette) || {};
    if (window.NFSArt && window.NFSArt.drawBackground) {
      window.NFSArt.drawBackground(c, stage, { t: 0, horizon: 0.62, scroll: 0, curve: 0, ambient: false, seamless: true });
      const gg = c.createLinearGradient(0, sh * 0.61, 0, sh);
      gg.addColorStop(0, p.ground || '#2a2d24');
      gg.addColorStop(1, p.ground || '#1a1d18');
      c.fillStyle = gg; c.fillRect(0, sh * 0.62, sw, sh * 0.38);
    } else {
      const sky = p.sky || ['#0c1530', '#5e3c72', '#e89d5a'];
      const g = c.createLinearGradient(0, 0, 0, sh);
      g.addColorStop(0, sky[0]); g.addColorStop(0.55, sky[1] || sky[0]); g.addColorStop(0.62, sky[2] || '#d89060'); g.addColorStop(1, p.ground || '#242620');
      c.fillStyle = g; c.fillRect(0, 0, sw, sh);
    }
    const tex = new window.THREE.CanvasTexture(cv);
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.anisotropy = PERF.tier === 'low' ? 1 : PERF.tier === 'med' ? 2 : 4;
    tex._nfsOwned = true;
    return tex;
  }

  function makeBillboardTex(label, sub) {
    const key = label + '|' + sub;
    if (S.billboardCache.has(key)) return S.billboardCache.get(key);
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#faf0d6'); g.addColorStop(0.55, '#ead8b0'); g.addColorStop(1, '#cfb382');
    c.fillStyle = g; c.fillRect(0, 0, 512, 256);
    // Subtle retro halftone paper grain
    for (let i = 0; i < 600; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(60,40,20,0.06)';
      c.fillRect((i * 73) % 512, (i * 41) % 256, 3, 2);
    }
    const hdr = c.createLinearGradient(0, 0, 512, 0);
    hdr.addColorStop(0, '#8e1e28'); hdr.addColorStop(0.5, '#c22e3c'); hdr.addColorStop(1, '#8e1e28');
    c.fillStyle = hdr; c.fillRect(0, 0, 512, 38);
    c.fillStyle = '#0e6b40'; c.fillRect(0, 224, 512, 32);
    c.fillStyle = '#f8e9b8'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('PAKISTAN · EST. 1997', 256, 19);
    c.strokeStyle = '#1c222b'; c.lineWidth = 8; c.strokeRect(4, 4, 504, 248);
    // Corner bolts / frame rivets
    c.fillStyle = '#5a6270';
    for (const [bx, by] of [[16, 16], [496, 16], [16, 240], [496, 240]]) {
      c.beginPath(); c.arc(bx, by, 4, 0, Math.PI * 2); c.fill();
    }
    // Headline with crisp drop shadow
    c.font = 'bold 62px "Arial Narrow", Arial, sans-serif';
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fillText(label || '101 FM', 259, 121, 460);
    c.fillStyle = '#161d28';
    c.fillText(label || '101 FM', 256, 118, 460);
    c.fillStyle = '#0e6b40'; c.font = 'bold 30px sans-serif';
    c.fillText(sub || 'PAKISTAN ZINDABAD', 256, 186, 450);
    const tex = new window.THREE.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = window.THREE.SRGBColorSpace;
    else tex.encoding = window.THREE.sRGBEncoding;
    tex.anisotropy = 8;
    S.billboardCache.set(key, tex);
    return tex;
  }

  // Offline mapped street/area labels use identification boards, not
  // invented destination arrows. Shared textures keep the local signs cheap.
  function makeMappedSignTex(primary,secondary){
    const T=window.THREE,key='mapped|'+primary+'|'+secondary;
    if(S.billboardCache.has(key))return S.billboardCache.get(key);
    const cv=document.createElement('canvas');cv.width=512;cv.height=128;
    const c=cv.getContext('2d');c.scale(2/3,.5);
    c.fillStyle='#07543e';c.fillRect(0,0,768,256);
    c.strokeStyle='#e1dfce';c.lineWidth=8;c.strokeRect(12,12,744,232);
    c.fillStyle='#f8f5e9';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 77px "Arial Narrow", Arial, sans-serif';
    c.fillText(String(primary).toUpperCase(),384,92,710);
    c.fillStyle='#e8e5cc';c.font='bold 36px Arial, sans-serif';
    c.fillText(String(secondary).toUpperCase(),384,183,708);
    const tex=new T.CanvasTexture(cv);
    if('colorSpace' in tex)tex.colorSpace=T.SRGBColorSpace;else tex.encoding=T.sRGBEncoding;
    tex.anisotropy=8;S.billboardCache.set(key,tex);return tex;
  }
  function buildMappedSign(kind,location){
    const T=window.THREE,g=new T.Group(),tall=/billboard|overheadbanner/i.test(kind);
    const w=tall?5.35:3.7,h=tall?1.82:1.35,y=tall?4.4:3.05;
    const pole=new T.MeshLambertMaterial({color:0x4c5657});
    for(const x of [-w*.34,w*.34]){
      const p=new T.Mesh(new T.BoxGeometry(.15,y,.15),pole);p.position.set(x,y*.5,0);g.add(p);
    }
    const board=new T.Mesh(new T.BoxGeometry(w+.12,h+.12,.14),pole);board.position.set(0,y,0);g.add(board);
    const face=new T.MeshBasicMaterial({map:makeMappedSignTex(location.primary,location.secondary)});
    for(const side of [-1,1]){
      const m=new T.Mesh(new T.PlaneGeometry(w,h),face);m.position.set(0,y,side*.079);
      m.rotation.y=side<0?Math.PI:0;g.add(m);
    }
    g.userData.kind=kind;g.userData.geoSign={road:location.road,primary:location.primary,near:location.near};
    return g;
  }

  function makePakistanFlagTex() {
    const cv = document.createElement('canvas');
    cv.width = 320; cv.height = 200;
    const c = cv.getContext('2d');
    c.fillStyle = '#f5f1e6'; c.fillRect(0, 0, 80, 200);
    c.fillStyle = '#0b6639'; c.fillRect(80, 0, 240, 200);
    // White crescent
    c.fillStyle = '#f5f1e6';
    c.beginPath(); c.arc(196, 100, 48, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0b6639';
    c.beginPath(); c.arc(210, 90, 40, 0, Math.PI * 2); c.fill();
    // White 5-point star
    c.fillStyle = '#f5f1e6';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * (Math.PI / 5);
      const r = i % 2 === 0 ? 18 : 8;
      const x = 236 + Math.cos(a) * r, y = 74 + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.fill();
    // Soft cloth fold shading & woven fiber texture
    const fg = c.createLinearGradient(0, 0, 320, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0.12)');
    fg.addColorStop(0.28, 'rgba(255,255,255,0.08)');
    fg.addColorStop(0.55, 'rgba(0,0,0,0.14)');
    fg.addColorStop(0.8, 'rgba(255,255,255,0.06)');
    fg.addColorStop(1, 'rgba(0,0,0,0.10)');
    c.fillStyle = fg; c.fillRect(0, 0, 320, 200);
    c.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 200; y += 4) c.fillRect(0, y, 320, 1);
    const tex = new window.THREE.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = window.THREE.SRGBColorSpace;
    else tex.encoding = window.THREE.sRGBEncoding;
    tex._nfsOwned = true;
    return tex;
  }

  function makeGantryMesh(stage, mod) {
    const THREE = window.THREE;
    const g = new THREE.Group();
    const gs = (mod && mod.gantryStyle) || {};
    const accentCol = gs.accent || gs.accentColor || gs.trimColor || (stage && stage.palette && stage.palette.accent) || '#ff9a2e';
    const trimCol = gs.trimColor || gs.borderHex || gs.primaryColor || gs.primary || accentCol;
    const pillarCol = gs.pillarColor != null ? gs.pillarColor : (gs.postColor != null ? gs.postColor : (gs.pillar != null ? gs.pillar : 0x383e48));
    const beamCol = gs.beamColor != null ? gs.beamColor : (gs.trussColor != null ? gs.trussColor : (gs.secondary != null ? gs.secondary : pillarCol));
    const bannerTop = gs.bannerBg || gs.bgTop || gs.secondaryColor || gs.bgHex || '#10141c';
    const bannerBot = gs.bgBot || gs.bannerBg || gs.secondaryColor || gs.primary || '#10141c';
    const titleText = gs.title || gs.topText || gs.textTop || 'START  ·  FINISH';
    const mapped=(!stage.region||stage.layout==='authentic')&&window.GTGeoSignage?.get(stage.id,stage.layout,0,1);
    const subText = mapped ? mapped.primary+' · '+mapped.city : gs.subtitle || gs.bottomText || gs.textBottom || (typeof gs.subText === 'string' && !gs.subText.startsWith('#') ? gs.subText : '');
    const textCol = gs.text || gs.textColor || gs.bannerText || '#f5ecd4';
    const subCol = gs.subColor || (typeof gs.subText === 'string' && gs.subText.startsWith('#') ? gs.subText : accentCol);
    const checkA = gs.checkA || '#eee6d4';
    const checkB = gs.checkB || '#16191f';

    const pillarMat = new THREE.MeshStandardMaterial({ color: pillarCol, metalness: 0.55, roughness: 0.48 });
    const beamMat = new THREE.MeshStandardMaterial({ color: beamCol, metalness: 0.62, roughness: 0.44 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimCol, metalness: 0.35, roughness: 0.55 });
    const span = ROAD_HALF_W * 2 + 3.2;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.55, 0.55), pillarMat);
      post.position.set(sx * (span / 2), 2.775, 0);
      g.add(post);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.76), trimMat);
      collar.position.set(sx * (span / 2), 5.05, 0);
      g.add(collar);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 0.44, 0.52), beamMat);
    beam.position.set(0, 5.4, 0);
    g.add(beam);

    if (gs.glowLights) {
      const glowMat = new THREE.MeshBasicMaterial({ color: gs.glowColor != null ? gs.glowColor : accentCol });
      for (let i = -2; i <= 2; i++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), glowMat);
        bulb.position.set(i * (span * 0.16), 4.55, -0.34);
        g.add(bulb);
      }
    }

    // Properly oriented START · FINISH banner facing the player (toward -Z) at crisp 2x DPI!
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 224;
    const c = cv.getContext('2d');
    const bg = c.createLinearGradient(0, 0, 0, 224);
    bg.addColorStop(0, bannerTop);
    bg.addColorStop(1, bannerBot);
    c.fillStyle = bg; c.fillRect(0, 0, 1024, 224);
    // Subtle dark scrim so ivory lettering always stays legible against sky & sun glare
    c.fillStyle = 'rgba(6, 10, 20, 0.42)';
    c.fillRect(0, 18, 1024, 188);
    c.fillStyle = accentCol;
    c.fillRect(0, 0, 1024, 18); c.fillRect(0, 206, 1024, 18);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(0, 0, 0, 0.82)';
    c.shadowBlur = 10;
    c.shadowOffsetY = 3;
    if (subText) {
      c.fillStyle = textCol;
      c.font = 'italic bold 80px "Arial Narrow", Arial, sans-serif';
      c.fillText(titleText, 512, 88, 960);
      c.fillStyle = subCol;
      c.font = 'bold 42px "Arial Narrow", Arial, sans-serif';
      c.fillText(subText, 512, 164, 940);
    } else {
      c.fillStyle = textCol;
      c.font = 'italic bold 88px "Arial Narrow", Arial, sans-serif';
      c.fillText(titleText, 512, 112, 960);
    }
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    const signTex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) signTex.colorSpace=THREE.SRGBColorSpace;
    signTex.anisotropy = 8;
    signTex._nfsOwned = true;
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: false, opacity: 1.0 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(span * 0.78, 1.72), signMat);
    sign.position.set(0, 5.38, -0.30);
    sign.rotation.y = Math.PI; // Faces -Z (player approaching along +Z) WITHOUT mirroring!
    g.add(sign);

    // Keep a clear sightline from the chase camera under the truss. The
    // finish structure remains on the real timing line when coming back.
    for(const part of g.children) {
      if(part.geometry.parameters.height===5.55) {
        part.scale.y=8.35/5.55;
        part.position.y=8.35/2;
      } else part.position.y+=2.8;
    }
    // A worn paint stencil follows the asphalt rather than a luminous slab.
    const ck = document.createElement('canvas');
    ck.width=1536; ck.height=96;
    const kc=ck.getContext('2d');
    for(let j=0;j<32;j++) {
      kc.fillStyle=checkA;
      kc.fillRect(j*48,(j%2)*48,48,48);
    }
    kc.fillRect(0,0,1536,3);
    kc.fillRect(0,93,1536,3);
    kc.globalCompositeOperation='destination-out';
    for(let i=0;i<5800;i++) {
      const x=seeded01(i,123)*1536;
      const worn=Math.abs((x%512)-256);
      kc.globalAlpha=.25+.65*seeded01(i,32);
      kc.fillRect(x,seeded01(i,47)*96,1+seeded01(i,78)*3,
        (Math.abs(worn-74)<26 ? 14:4)*seeded01(i,79));
    }
    const ckTex=new THREE.CanvasTexture(ck);ckTex._nfsOwned=true;ckTex.anisotropy=4;
    const ckMesh=new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF_W*1.86,.96),
      new THREE.MeshStandardMaterial({map:ckTex,transparent:true,opacity:.56,roughness:.68,
        depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
    );
    ckMesh.receiveShadow=true;
    ckMesh.rotation.x=-Math.PI/2;
    ckMesh.position.y=.018;
    g.add(ckMesh);
    return g;
  }

  function getZoneForFrac(mod, frac) {
    if (!mod || !mod.zones || !mod.zones.length) return null;
    const f = ((frac % 1) + 1) % 1;
    for (let i = 0; i < mod.zones.length; i++) {
      const z = mod.zones[i];
      if (f >= z.startFrac && f < z.endFrac) return z;
    }
    return mod.zones[mod.zones.length - 1];
  }

  // Spacing of 6, 7 or 9 segments must not lock variations to the same
  // index every time a prop builder takes seed modulo its palette length.
  function roadsideSeed(ws,side) {
    let n=Math.imul(ws+13,0x9e3779b1) ^ Math.imul(side,0x5bd1e995);
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return (n^(n>>>16))>>>0;
  }

  // District façades and survey blocks own the building plots. Leave the
  // previous random building slots vacant so the street props stay put.
  const retiredBuilding = /^(tower|arcade|brickFacade|jharokaHouse|officeBlock|marketArcade|timberBalcony|mudHouse|mudCompound|cottage)$/i;
  function pickZonePropKind(zone, sideKey, ws) {
    if (!zone) return 'neem';
    const bias = zone.sideBias && zone.sideBias[sideKey];
    const rawList = (bias && bias.length) ? bias : (zone.props || []);
    const list = rawList.filter(k => !String(k || '').toLowerCase().includes('parked'));
    if (!list.length) return 'neem';
    const side=sideKey==='left' ? -1 : 1;
    const h=roadsideSeed(ws,side);
    const choice=list[h%list.length];
    const isBoard=k=>/^(sign|billboard|overheadbanner|neonsign)$/i.test(k);
    if (!isBoard(choice)) return choice;
    // Districts owns the single stretch-entrance/exit placement policy.
    // Decorative route-board props used to duplicate a location every few
    // metres and on both sides, competing with curve warnings. Keep the
    // original non-board art selection; safety chevrons are independent.
    if(window.GTGeoSignage?.placeRoadBoard)return null;
    return choice;
  }

  function propOffsetForKind(kind, ws) {
    const k = String(kind || '').toLowerCase();
    if (k.includes('dhaba') || k.includes('tower') || k.includes('office') || k.includes('facade') ||
        k.includes('house') || k.includes('cottage') || k.includes('compound') || k.includes('arcade') ||
        k.includes('shrine') || k.includes('gazebo') || k.includes('hut') || k.includes('shelter')) {
      return ROAD_HALF_W + 8.6 + ((ws * 7) % 3);
    }
    if (k === 'overheadbanner') {
      const sid = S.stageObj && S.stageObj.id;
      return sid === 'murree' ? 13.4 : sid === 'quetta' ? 13.1 : 12.9;
    }
    if (k.includes('cliff')) {
      return ROAD_HALF_W + 9.8 + ((ws * 5) % 3);
    }
    if (k.includes('wire') || k.includes('lanternarch') || k.includes('pennants')) {
      return ROAD_HALF_W + 5.6 + ((ws * 3) % 2);
    }
    if (k.includes('stall') || k.includes('wall') || k.includes('rock') || k.includes('pillar')) {
      return ROAD_HALF_W + 7.2 + ((ws * 5) % 3);
    }
    if (k.includes('lamp')) {
      return ROAD_HALF_W + 5.1;
    }
    if (k.includes('barrier') || k.includes('sign') || k.includes('cart') || k.includes('beacon')) {
      return ROAD_HALF_W + 5.8 + ((ws * 3) % 2);
    }
    if (k.includes('parked')) {
      return ROAD_HALF_W + 6.4 + ((ws * 3) % 2) * 0.6;
    }
    return ROAD_HALF_W + 6.0 + ((ws * 7) % 4);
  }

  function isSpanningProp(kind) {
    const k = String(kind || '').toLowerCase();
    // Utility poles ('wire'), narrow arches ('lanternarch'), and 'pennants'
    // have ground poles inside ±4.5m and MUST sit off-road on the shoulders.
    return k.includes('bunting');
  }

  // Push any roadside prop or building outward once at build time so the road
  // AND the entire raised footpath (7.97..12.57m) stay completely clear for pedestrians.
  function ensureRoadClearance(obj, side, baseOff, yaw, isLamp) {
    if (!obj || !window.THREE) return baseOff;
    const minClear = isLamp ? 12.6 : 12.85;
    obj.position.set(baseOff, 0, 0);
    obj.rotation.y = yaw || 0;
    obj.updateMatrixWorld(true);
    const box = new window.THREE.Box3();
    let push = 0;
    obj.traverse(ch => {
      if (!ch.isMesh) return;
      box.setFromObject(ch);
      if (box.min.y >= 3.8) return;
      if (side < 0 && box.max.x > -minClear) push = Math.max(push, box.max.x + minClear);
      if (side > 0 && box.min.x < minClear) push = Math.max(push, minClear - box.min.x);
    });
    return baseOff + (side < 0 ? -push : push);
  }

  // Every circuit can loop back to another road leg. Test the complete
  // low mesh footprint against the closed metric route. Landmarks and
  // terrain-like props also include their upper masses.
  const roadClearanceBins=new WeakMap(), roadClearanceCell=48;
  function routeClearance(route, ws, obj, offset, yaw, height=0, full=false, pad=ROAD_HALF_W+1.25) {
    if(!route || !obj) return true;
    const T=window.THREE, box=new T.Box3(), part=new T.Box3();
    obj.position.set(offset,height,0); obj.rotation.y=yaw||0;
    obj.updateMatrixWorld(true);
    obj.traverse(ch=>{if(ch.isMesh){part.setFromObject(ch);if(full||part.min.y<4.5+height)box.union(part);}});
    if(box.isEmpty())return true;
    const c=Math.cos(route.heading[ws]),s=Math.sin(route.heading[ws]);
    let bins=roadClearanceBins.get(route);
    const cell=roadClearanceCell,key=(x,z)=>x+','+z;
    if(!bins){
      bins=new Map();
      for(let j=0;j<route.N;j++){
        const k=key(Math.floor(route.east[j]/cell),Math.floor(route.north[j]/cell));
        let list=bins.get(k);if(!list)bins.set(k,list=[]);list.push(j);
      }
      roadClearanceBins.set(route,bins);
    }
    const e=route.east[ws],n=route.north[ws],ex=[],nz=[];
    for(const x of [box.min.x-pad,box.max.x+pad])for(const z of [box.min.z-pad,box.max.z+pad]){
      ex.push(e-x*c+z*s);nz.push(n+x*s+z*c);
    }
    for(let v=Math.floor(Math.min(...nz)/cell);v<=Math.floor(Math.max(...nz)/cell);v++)
      for(let u=Math.floor(Math.min(...ex)/cell);u<=Math.floor(Math.max(...ex)/cell);u++)
        for(const j of bins.get(key(u,v))||[]){
          const de=route.east[j]-e,dn=route.north[j]-n;
          const x=-de*c+dn*s,z=de*s+dn*c;
          const dx=Math.max(box.min.x-x,0,x-box.max.x),dz=Math.max(box.min.z-z,0,z-box.max.z);
          if(dx*dx+dz*dz<pad*pad && route.elevation[j]-route.elevation[ws]>box.min.y-4.5 && route.elevation[j]-route.elevation[ws]<box.max.y+1.5)return false;
        }
    return true;
  }

  function buildModProp(mod, kind, seed, zone, side, stage, station, N, route) {
    const THREE = window.THREE;
    if(stage&&Number.isFinite(station)&&N>0&&/^(sign|billboard|overheadbanner|neonsign)$/i.test(kind)){
      const mapped=window.GTGeoSignage?.get(stage.id,stage.layout,station,N);
      if(mapped)return buildMappedSign(kind,mapped);
    }
    const rural=route?.surveySettled?!route.surveySettled[station]:/forest|mountain|valley|margalla|shakarparian|spur|summit|bluff|makran|cut|ramp|bolan|koh-e-murdar/.test(zone?.id||'');
    const treeZone=stage?.id==='hunza'&&route?.surveySettled&&rural&&Math.abs(route.pitch[station])>.065?{id:'exposed'}:zone;
    if (window.NFSEnvModels?.getProp) {
      const glb = window.NFSEnvModels.getProp(stage && stage.id, kind, seed, treeZone, rural);
      if (glb) {
        if (!glb.userData._isFoliageGLB) {
          const inner = glb.children[0] || glb;
          inner.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        }
        glb.userData.kind = kind;
        glb.userData._nfsEnvGLB = true;
        return glb;
      }
    }
    // The same local silhouette palette survives unavailable GLBs/WebGL1.
    if(window.GTRegionalTrees&&/^(?:tree|palm(?:cluster)?|neem|jacaranda|cypress|acacia|orchardtree|pine(?:cluster)?|tallcedar|foliagecluster|cedar|banyan|pipal|gulmohar)$/i.test(kind)&&window.NFSThreeShaders?.makeFoliageTree){
      const r=window.GTRegionalTrees.choose(stage?.id,treeZone?.id,seed,rural,kind);
      const form=r.form==='palm'?'palm':r.form==='conifer'||r.form==='chir'?'pine':'neem';
      const m=window.NFSThreeShaders.makeFoliageTree(THREE,form,seed);
      m.scale.set(r.width,r.height,r.width);m.userData.kind=kind;m.userData.regionalSpecies=r.key;m.userData._isFoliageGLB=true;return m;
    }
    try {
      const m = mod.buildProp(THREE, kind, { THREE, seed, zone, side, stage });
      if (m) {
        m.userData.kind = kind;
        return m;
      }
    } catch (err) {
      console.warn('[NFSThreeRace] buildProp failed:', kind, err);
    }
    return buildPropMesh(kind, seed);
  }

  // Release scenery left behind, retaining a buffer for the chase camera and lap seam.
  function trimScenery(base, count) {
    for (const map of [S.wsLampMap,S.wsPropMap]) {
      for (const [ws, pair] of map) {
        const delta = (ws - base + count) % count;
        if (delta <= LOOK_AHEAD + 24 || delta >= count - 40) continue;
        const objects = pair.obj ? [pair.obj] : [pair.left,pair.right];
        if (objects.some(obj => obj && S.flyingProps.some(fp => fp.obj === obj))) continue;
        for (const obj of objects) {
          if (!obj) continue;
          S.scene.remove(obj);
          disposeObj(obj);
        }
        map.delete(ws);
      }
    }
  }

  function clearStageMaps(keepLandmarks = false) {
    for (const pair of S.wsPropMap.values()) {
      if (pair.left) { S.scene.remove(pair.left); disposeObj(pair.left); }
      if (pair.right) { S.scene.remove(pair.right); disposeObj(pair.right); }
    }
    S.wsPropMap.clear();
    S.visibleProps.length = 0;

    for (const entry of S.wsLampMap.values()) {
      if (entry.obj) { S.scene.remove(entry.obj); disposeObj(entry.obj); }
    }
    S.wsLampMap.clear();
    S.visibleLamps.length = 0;

    if (keepLandmarks) return;
    for(const e of S.contextPool){S.scene.remove(e.obj);disposeObj(e.obj);}
    S.contextPool=[];
    S.smashedSet.clear();
    for (const fp of S.flyingProps) { if (fp.obj && fp.obj.parent) fp.obj.parent.remove(fp.obj); }
    S.flyingProps.length = 0;
    for (const db of S.debrisPool) { db.active = false; if (db.mesh) db.mesh.visible = false; }
    S.nightEmissiveMats.clear();
    if (S.chevronMat) S.nightEmissiveMats.add(S.chevronMat);
    if (S.delinCapMat) S.nightEmissiveMats.add(S.delinCapMat);
    if (S.cityRing) S.nightEmissiveMats.add(S.cityRing.material);

    for (const lm of S.landmarkPool) {
      if (lm.obj) { S.scene.remove(lm.obj); disposeObj(lm.obj); }
    }
    S.landmarkPool = [];
  }

  // Small, unmistakable road hazards. Patch meshes follow the road ribbon
  // vertically and laterally; their footprint uses the physics dimensions.
  function buildContextHazard(h) {
    const T=window.THREE, w=h.r*ROAD_HALF_W;
    if(!h.hard){
      const canvas=document.createElement('canvas');canvas.width=160;canvas.height=256;
      const c=canvas.getContext('2d'), palette={sand:['#b79b69','#d7be8a'],spray:['#546779','#9ab3bc'],leaves:['#62543b','#9b823d'],gravel:['#84796c','#baaea0'],dust:['#947e5a','#c8ad85']}[h.kind];
      const rand=i=>{const v=Math.sin(i*91.337+h.z*.013)*43758.5453;return v-Math.floor(v);};
      const g=c.createRadialGradient(80,128,8,80,128,122);g.addColorStop(0,palette[0]+'b3');g.addColorStop(.57,palette[0]+'73');g.addColorStop(1,palette[0]+'00');c.fillStyle=g;c.fillRect(0,0,160,256);
      for(let i=1;i<=950;i++){
        const x=12+rand(i*5)*136,y=9+rand(i*5+1)*238;
        if(((x-80)/78)**2+((y-128)/127)**2>1.02)continue;
        const leaf=h.kind==='leaves', n=leaf?1.3+rand(i*5+2)*3.8:.4+rand(i*5+2)*2.3;
        c.save();c.translate(x,y);c.rotate(rand(i*5+3)*Math.PI);c.fillStyle=palette[i%2];c.globalAlpha=.25+rand(i*5+4)*.57;
        c.beginPath();c.ellipse(0,0,n,leaf?n*.41:n*.73,0,0,Math.PI*2);c.fill();c.restore();
      }
      const texture=new T.CanvasTexture(canvas);if(T.SRGBColorSpace)texture.colorSpace=T.SRGBColorSpace;else texture.encoding=T.sRGBEncoding;texture._nfsOwned=true;
      const sections=6, geo=new T.BufferGeometry(), pos=new T.Float32BufferAttribute(new Float32Array((sections+1)*2*3),3), uv=[],idx=[];
      for(let j=0;j<=sections;j++){uv.push(0,j/sections,1,j/sections);if(j<sections){let k=j*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}}
      geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
      const mat=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
      const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;obj.renderOrder=3;return {obj,texture,sections};
    }
    const obj=new T.Group(), box=(x,y,z,sx,sy,sz,color)=>{const b=new T.Mesh(new T.BoxGeometry(sx,sy,sz),new T.MeshLambertMaterial({color}));b.position.set(x,y,z);obj.add(b);return b;};
    const cone=(x,z)=>{box(x,.055,z,.43,.11,.43,0x29292b);const orange=new T.Mesh(new T.ConeGeometry(.22,.64,12),new T.MeshLambertMaterial({color:0xff861a,emissive:0x743308,emissiveIntensity:.20}));orange.position.set(x,.39,z);obj.add(orange);const band=new T.Mesh(new T.CylinderGeometry(.095,.148,.11,12),new T.MeshLambertMaterial({color:0xfff1d3,emissive:0x504125,emissiveIntensity:.25}));band.position.set(x,.40,z);obj.add(band);};
    if(h.kind==='rock'){
      for(let i=0;i<3;i++){
        const rad=w*(i===0?.60:.32), b=new T.Mesh(new T.IcosahedronGeometry(rad,0),new T.MeshLambertMaterial({color:[0x66594b,0x746657,0x514c43][i],flatShading:true}));
        b.scale.set(1,.62,.83);b.position.set(i===0?-.17*w:i===1?.56*w:-.66*w,rad*.43,i*.32-.4);b.rotation.set(.17*i,1.2*i,.23*i);obj.add(b);
      }
    }else if(h.kind==='works'){
      box(0,.48,0,w*1.9,.70,.38,0xf1c451);
      for(let i=0;i<5;i++){const stripe=box((i-2)*w*.33,.49,-.201,w*.18,.48,.025,0x9c3430);stripe.rotation.z=.41;box((i-2)*w*.35,.13,.14,w*.21,.14,.65,0x51504c);}
    }else{
      // Loading and bazaar obstructions: stacked crates on a small handcart.
      box(0,.29,0,w*1.7,.26,1.32,0x614b34);
      for(let i=0;i<3;i++){
        const crate=box((i-1)*w*.49,.68+(i%2)*.16,.06,w*.47,.49+(i%2)*.30,.93,h.kind==='market'?0xb38952:0x8c6943);
        for(let j=0;j<2;j++)box(crate.position.x,.53+j*.23,-.42,w*.43,.038,.035,0x60492f);
      }
      for(const x of [-w*.74,w*.74]){const wheel=new T.Mesh(new T.CylinderGeometry(.30,.30,.11,12),new T.MeshLambertMaterial({color:0x292b29}));wheel.rotation.z=Math.PI/2;wheel.position.set(x,.28,.38);obj.add(wheel);}
    }
    cone(-w*.8,-1.45);cone(w*.8,-1.45);
    obj.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=true;}});
    return {obj};
  }

  function buildPropMesh(kind, seed) {
    const THREE = window.THREE;
    if (window.NFSThreeShaders && window.NFSThreeShaders.makeFoliageTree && (kind === 'palm' || kind === 'pine' || kind === 'neem')) {
      return window.NFSThreeShaders.makeFoliageTree(THREE, kind, seed);
    }
    const g = new THREE.Group();
    if (kind === 'palm') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.30, 7.2, 7), new THREE.MeshLambertMaterial({ color: 0x5c4632 }));
      trunk.position.y = 3.6; trunk.rotation.z = (seed % 2 ? 0.07 : -0.06); g.add(trunk);
      const frondMat = new THREE.MeshLambertMaterial({ color: 0x224a2b, side: THREE.DoubleSide });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const fr = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.6, 4), frondMat);
        fr.position.set(Math.cos(a) * 1.35, 6.7, Math.sin(a) * 1.35);
        fr.rotation.z = -Math.cos(a) * 1.25; fr.rotation.x = Math.sin(a) * 1.25;
        g.add(fr);
      }
    } else if (kind === 'neem') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 4.2, 7), new THREE.MeshLambertMaterial({ color: 0x3b2c1f }));
      trunk.position.y = 2.1; g.add(trunk);
      const crownMat = new THREE.MeshLambertMaterial({ color: 0x214025 });
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), crownMat); c1.position.y = 5.0; g.add(c1);
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), crownMat); c2.position.set(1.2, 4.4, 0.4); g.add(c2);
    } else if (kind === 'billboard') {
      const steel = new THREE.MeshLambertMaterial({ color: 0x3a3e46 });
      for (const sx of [-1.8, 1.8]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 0.25), steel);
        p.position.set(sx, 2.1, 0); g.add(p);
      }
      const texts = [['101 FM', 'PAKISTAN ZINDABAD'], ['CHAI DHABA', 'OPEN ALL NIGHT'], ['KARACHI GT', 'STREET RACING'], ['AUTO BAZAAR', 'GENUINE PARTS']];
      const pick = texts[Math.abs(seed) % texts.length];
      // Solid backing box + front-only mapped plane facing -Z!
      const backing = new THREE.Mesh(new THREE.BoxGeometry(6.9, 3.3, 0.22), steel);
      backing.position.set(0, 5.4, 0); g.add(backing);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.0), new THREE.MeshBasicMaterial({ map: makeBillboardTex(pick[0], pick[1]) }));
      face.position.set(0, 5.4, -0.14); face.rotation.y = Math.PI; g.add(face);
    } else if (kind === 'flag') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 6.4, 6), new THREE.MeshLambertMaterial({ color: 0x454a52 }));
      pole.position.y = 3.2; g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.35), new THREE.MeshBasicMaterial({ map: makePakistanFlagTex(), side: THREE.DoubleSide }));
      flag.position.set(1.1, 5.65, 0); g.add(flag);
    } else if (kind === 'dhaba') {
      const hut = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 3.4), new THREE.MeshLambertMaterial({ color: 0x3b2d22 }));
      hut.position.y = 1.3; g.add(hut);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 4.2), new THREE.MeshLambertMaterial({ color: 0x6b4528 }));
      roof.position.y = 2.74; g.add(roof);
      // Warm fairy light bulbs under the awning
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc864 });
      for (let i = -2; i <= 2; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), bulbMat);
        b.position.set(i * 1.1, 2.52, -2.0); g.add(b);
      }
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.6, 7), new THREE.MeshLambertMaterial({ color: 0x3a2a1e }));
      trunk.position.y = 1.8; g.add(trunk);
      const mat = new THREE.MeshLambertMaterial({ color: 0x1b3725 });
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1 - i * 0.45, 3.0, 7), mat);
        cone.position.y = 3.8 + i * 1.45; g.add(cone);
      }
    }
    g.userData.kind = kind;
    return g;
  }

  function makeRibbonGeo(segCount) {
    const THREE = window.THREE;
    const verts = new Float32Array((segCount + 1) * 2 * 3);
    const normals = new Float32Array((segCount + 1) * 2 * 3);
    const uvs = new Float32Array((segCount + 1) * 2 * 2);
    const idx = [];
    for (let i = 0; i <= segCount; i++) {
      normals[i * 6 + 1] = 1; normals[i * 6 + 4] = 1;
      uvs[i * 4 + 0] = 0; uvs[i * 4 + 1] = i * 0.5;
      uvs[i * 4 + 2] = 1; uvs[i * 4 + 3] = i * 0.5;
      if (i < segCount) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    return geo;
  }

  // ---------- Performance: device tier, adaptive resolution, shared resources ----------
  const PERF = {
    tier: 'med', resScale: 1, minScale: 0.67, ahead: 1, lampSkip: false, skyDetail: 64,
    ft: new Float32Array(60), fti: 0, ftn: 0, lastT: 0, lastChange: 0, evalCount: 0, floorStrikes: 0, fps: 0,
    dprCap: 1.5
  };
  const TIER_CFG = {
    low:  { dprCap: 1.0,  ahead: 0.5,  lampSkip: true,  propStep: 9, skyDetail: 20, fogMul: 1.3, aa: false },
    med:  { dprCap: 1.5,  ahead: 0.78, lampSkip: false, propStep: 7, skyDetail: 36, fogMul: 1.1, aa: false },
    high: { dprCap: 2.0,  ahead: 1.0,  lampSkip: false, propStep: 6, skyDetail: 64, fogMul: 1.0, aa: true }
  };
  function applyTier(t) {
    if (PERF.tier !== t && S.ok) {
      // A tier change can leave the same DPR, but still requires new targets.
      S.lastDpr = 0;
      const enabled = t !== 'low';
      if (S.renderer.shadowMap) S.renderer.shadowMap.enabled = enabled;
      if (S.sun.shadow) {
        const shadow = S.sun.shadow;
        const size = t === 'high' ? 2048 : 1024;
        S.sun.castShadow = enabled;
        if (shadow.map && (!enabled || shadow.mapSize.x !== size)) {
          shadow.map.dispose();
          shadow.map = null;
        }
        shadow.mapSize.set(size,size);
      }
    }
    PERF.tier = t;
    const c = TIER_CFG[t];
    PERF.dprCap = c.dprCap; PERF.ahead = c.ahead; PERF.lampSkip = c.lampSkip;
    PERF.propStep = c.propStep; PERF.skyDetail = c.skyDetail;
  }
  function detectTier() {
    const ua = navigator.userAgent || '';
    const mob = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ''));
    let score = mob ? 2 : 4;
    const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency || 4;
    if (mem) score += mem >= 8 ? 1 : mem <= 2 ? -2 : 0;
    score += cores >= 8 ? 1 : cores <= 2 ? -1 : 0;
    const px = (screen.width || 1280) * (screen.height || 720) * Math.pow(window.devicePixelRatio || 1, 2);
    if (px > 8e6) score -= 1;
    try {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl') || c.getContext('experimental-webgl');
      const ext = g && g.getExtension('WEBGL_debug_renderer_info');
      const r = ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (/SwiftShader|llvmpipe|Software|Mali-4|Mali-T[0-6]|Adreno \(TM\) [2-4]\d\d|PowerVR SGX|VideoCore/i.test(r)) score -= 3;
      else if (/Mali-G[3-5]\d|Adreno \(TM\) 5\d\d|Apple GPU/i.test(r) && mob) score += 0;
      const lose = g && g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) { /* ignore */ }
    // Core count and RAM alone don't justify a full second scene for water
    // reflections on a phone. High remains available as an explicit choice.
    return score <= 1 ? 'low' : mob || score <= 3 ? 'med' : 'high';
  }
  function resolutionLimit(w, h) {
    const cw = Math.max(1, w || window.innerWidth || 1280);
    const ch = Math.max(1, h || window.innerHeight || 720);
    const high = PERF.manualHigh && !S.isMob;
    const long = high ? 2560 : 1920, short = high ? 1440 : 1080;
    const maxW = ch > cw ? short : long;
    const maxH = ch > cw ? long : short;
    return Math.min(maxW / cw, maxH / ch);
  }
  function effectiveDpr(w, h) {
    if(S.attractMode)return Math.max(.33,Math.min(1,1280/Math.max(1,w),720/Math.max(1,h)));
    const dev = window.devicePixelRatio || 1;
    const limit = resolutionLimit(w, h);
    const mobCap = S.isMob ? Math.min(1.5, PERF.dprCap) : PERF.dprCap;
    // Supersample smaller desktop views within the current quality budget.
    const want = (!S.isMob && PERF.tier === 'high') ? limit : Math.min(dev, mobCap);
    const base = Math.min(want, limit, mobCap);
    const scaled = Math.min(limit, Math.max(0.33, base * PERF.resScale));
    return Math.floor(scaled * 1000) / 1000;
  }
  // Rolling frame-time average with hysteresis; never changes faster than every 2.5s.
  function perfFrame(nowMs) {
    const last = PERF.lastT; PERF.lastT = nowMs;
    if (!last) { PERF.lastChange = nowMs; return; }
    const d = nowMs - last;
    if (d > 250 || d <= 0) return; // tab switch / stall, ignore
    PERF.ft[PERF.fti] = d; PERF.fti = (PERF.fti + 1) % 60; if (PERF.ftn < 60) PERF.ftn++;
    if (PERF.ftn < 30) return;
    let sum = 0; for (let i = 0; i < PERF.ftn; i++) sum += PERF.ft[i];
    const avg = sum / PERF.ftn;
    PERF.fps = 1000 / avg;
    if (++PERF.evalCount % 20 !== 0 || nowMs - PERF.lastChange < 2500) return;
    if (avg > 24 && PERF.resScale > PERF.minScale + 0.001) {
      PERF.resScale = Math.max(PERF.minScale, PERF.resScale - 0.1); PERF.lastChange = nowMs; PERF.ftn = 0; PERF.fti = 0; PERF.floorStrikes = 0;
    } else if (avg > 24) {
      // Changing the shadow pipeline recompiles materials. Only do that during
      // the next stage preparation, never while driving or on the grid.
      if (++PERF.floorStrikes >= 3 && PERF.tier !== 'low') {
        PERF.nextTier = PERF.tier === 'high' ? 'med' : 'low';
      }
    } else {
      PERF.nextTier = null;
      PERF.floorStrikes = 0;
    }
    if (avg < 16.2 && PERF.resScale < 1) {
      PERF.resScale = Math.min(1, PERF.resScale + 0.05); PERF.lastChange = nowMs; PERF.ftn = 0; PERF.fti = 0;
    }
  }
  // Share identical geometries/materials across props (fewer VRAM objects, program/state switches).
  const _geoCache = new Map(), _matCache = new Map();
  function shareResources(root) {
    if (!root) return root;
    root.traverse(ch => {
      if (ch.geometry && ch.geometry.parameters && !ch.geometry.userData._nfsShared) {
        const g = ch.geometry;
        const key = g.type + JSON.stringify(g.parameters);
        const hit = _geoCache.get(key);
        if (hit) { if (hit !== g) { g.dispose(); ch.geometry = hit; } }
        else { g.userData._nfsShared = true; _geoCache.set(key, g); }
      }
      const m = ch.material;
      if (m && !Array.isArray(m) && !m.map && m.onBeforeCompile === window.THREE.Material.prototype.onBeforeCompile && !m.userData._nfsShared && !m.alphaMap && !m.emissiveMap && !m.vertexColors) {
        const neTag = (ch.userData && ch.userData.nightEmissive) ? '1' : '0';
        const key = [m.type, m.color && m.color.getHex(), m.emissive && m.emissive.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.opacity, m.transparent, m.side, m.flatShading, m.fog, m.depthWrite, neTag].join('|');
        const hit = _matCache.get(key);
        if (hit) { if (hit !== m) { m.dispose(); ch.material = hit; } }
        else { m.userData._nfsShared = true; if (neTag === '1') m.userData._nfsNightEmissive = true; _matCache.set(key, m); }
      }
      if (ch.userData && ch.userData.nightEmissive && ch.material) {
        const list = Array.isArray(ch.material) ? ch.material : [ch.material];
        for (const mat of list) {
          if (mat.userData) mat.userData._nfsNightEmissive = true;
          S.nightEmissiveMats.add(mat);
        }
      }
    });
    return root;
  }

  // Safely merge static sibling/nested meshes that share the same material into one BufferGeometry
  // to cut draw calls on multi-part props, lamps, and landmarks without altering visuals.
  function mergeStaticGroup(root) {
    const THREE = window.THREE;
    if (!root || !THREE || !THREE.BufferGeometry) return root;
    try {
      root.updateMatrixWorld(true);
      const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
      const buckets = new Map();
      root.traverse(ch => {
        if (!ch.isMesh || ch.isSkinnedMesh || ch.isInstancedMesh) return;
        if (ch.userData && (ch.userData.animated || ch.userData.keepSeparate || ch.userData.wheels)) return;
        if (!ch.geometry || !ch.material || Array.isArray(ch.material)) return;
        const pos = ch.geometry.attributes && ch.geometry.attributes.position;
        if (!pos || !pos.count) return;
        let list = buckets.get(ch.material);
        if (!list) { list = []; buckets.set(ch.material, list); }
        list.push(ch);
      });
      const tmpMat = new THREE.Matrix4();
      const tmpNormMat = new THREE.Matrix3();
      const v3 = new THREE.Vector3();
      for (const [mat, meshes] of buckets.entries()) {
        if (meshes.length < 2) continue;
        // Require consistent normal/uv presence across bucket for clean attribute merge
        const hasNorm = meshes.every(m => !!m.geometry.attributes.normal);
        const hasUv = meshes.every(m => !!m.geometry.attributes.uv);
        let totalVerts = 0;
        const prepared = [];
        for (const m of meshes) {
          const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
          const pAttr = g.attributes.position;
          if (!pAttr) continue;
          totalVerts += pAttr.count;
          prepared.push({ mesh: m, geo: g, tempGeo: g !== m.geometry });
        }
        if (prepared.length < 2 || totalVerts === 0) {
          for (const it of prepared) if (it.tempGeo) it.geo.dispose();
          continue;
        }
        const posOut = new Float32Array(totalVerts * 3);
        const normOut = hasNorm ? new Float32Array(totalVerts * 3) : null;
        const uvOut = hasUv ? new Float32Array(totalVerts * 2) : null;
        let off = 0;
        for (const it of prepared) {
          tmpMat.multiplyMatrices(rootInv, it.mesh.matrixWorld);
          if (normOut) tmpNormMat.getNormalMatrix(tmpMat);
          const pA = it.geo.attributes.position;
          const nA = normOut ? it.geo.attributes.normal : null;
          const uA = uvOut ? it.geo.attributes.uv : null;
          for (let i = 0; i < pA.count; i++) {
            v3.fromBufferAttribute(pA, i).applyMatrix4(tmpMat);
            const o3 = (off + i) * 3;
            posOut[o3] = v3.x; posOut[o3 + 1] = v3.y; posOut[o3 + 2] = v3.z;
            if (normOut && nA) {
              v3.fromBufferAttribute(nA, i).applyMatrix3(tmpNormMat).normalize();
              normOut[o3] = v3.x; normOut[o3 + 1] = v3.y; normOut[o3 + 2] = v3.z;
            }
            if (uvOut && uA) {
              const o2 = (off + i) * 2;
              uvOut[o2] = uA.getX(i); uvOut[o2 + 1] = uA.getY(i);
            }
          }
          off += pA.count;
          if (it.tempGeo) it.geo.dispose();
        }
        const mergedGeo = new THREE.BufferGeometry();
        mergedGeo.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
        if (normOut) mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
        if (uvOut) mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvOut, 2));
        mergedGeo.computeBoundingSphere();
        const mergedMesh = new THREE.Mesh(mergedGeo, mat);
        for (const it of prepared) {
          if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
          if (it.mesh.geometry && !it.mesh.geometry.userData._nfsShared) it.mesh.geometry.dispose();
        }
        root.add(mergedMesh);
      }
    } catch (e) { /* keep original meshes on any unexpected geometry layout */ }
    return root;
  }

  function optimizeProp(root) {
    shareResources(root);
    mergeStaticGroup(root);
    return root;
  }

  function teardownForRestore() {
    window.GTRuts?.dispose(S.roadMat);
    window.StreetLife?.dispose();
    if (S.scene) window.GTTerrain?.dispose(S.scene);
    if (S.scene) window.GTRoadMarkings?.dispose(S.scene);
    if (S.scene) window.GTLighting?.dispose(S.scene);
    disposeEnvDetails();
    try { if (S.postFx) S.postFx.dispose(); } catch (e) { /* ignore */ }
    try { if (S.envTex) S.envTex.dispose(); } catch (e) { /* ignore */ }
    try { if (S.renderer) S.renderer.dispose(); } catch (e) { /* ignore */ }
    if (S.canvas && S.canvas.parentNode) S.canvas.parentNode.removeChild(S.canvas);
    if (S.overlayCanvas && S.overlayCanvas.parentNode) S.overlayCanvas.parentNode.removeChild(S.overlayCanvas);
    S.renderer = null; S.scene = null; S.camera = null; S.canvas = null; S.overlayCanvas = null; S.overlayCtx = null;
    S.postFx = null;
    S.envTex = null; S.stageKey = ''; S.playerKey = ''; S.playerGroup = null; S.gantryGroup = null;
    S.rivalPool = []; S.trafficMap.clear(); S.hazardPool = []; S.potholePool = []; S.contextPool = []; S.chevronPool = [];
    S.rivalPips = [];
    S.wsPropMap.clear(); S.wsLampMap.clear();
    S.visibleProps.length = 0; S.visibleLamps.length = 0; S.nightEmissiveMats.clear();
    S.landmarkPool = [];
    S.billboardCache.clear(); S.lastTrackN = 0; S.lastW = 0; S.lastH = 0; S.lastDpr = 0;
    S.rainLines = null; S.rig = null; S.frustum = null; S.projScreenMat = null; S.tmpSphere = null;
    S.hazardGeo = null; S.hazardMat = null; S.baseFogDensity = 0; S.baseFogFar = 0;
    S.potholeGeo = null; S.potholeRimGeo = null; S.potholeDryMat = null; S.potholeMudMat = null; S.potholeRimMat = null;
    S.chevronGeo = null; S.chevronPoleGeo = null; S.chevronPoleMat = null; S.chevronMat = null;
    S.sunOrb = null; S.sunHalo = null; S.moonOrb = null; S.starPoints = null; S.beamParams = null;
    S.todColors = null; S.dayNightCfg = null; S.lastNightFac = -1;
    _geoCache.clear(); _matCache.clear();
    PERF.lastT = 0; PERF.ftn = 0; PERF.fti = 0;
    S.ok = false;
  }

  // Drops drift through two wrapping volumes. A velocity-aligned tail and
  // per-vertex coverage keep distant rain fine against a bright sky.
  function rainLayer(T,count,far) {
    const geo=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(count*6),3);
    const tint=new T.BufferAttribute(new Float32Array(count*8).fill(1),4);
    geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',tint.setUsage(T.DynamicDrawUsage));
    const lines=new T.LineSegments(geo,new T.LineBasicMaterial({
      color:far?0xb1c5d5:0xd7e7ee,vertexColors:true,transparent:true,depthWrite:false
    }));
    lines.visible=false;
    lines.frustumCulled=false;
    const span=far?94:34, height=far?27:14, z0=far?32:-5, length=far?85:40;
    const sizes=new Float32Array(count);
    for(let n=0;n<count;n++) {
      const i=n+(far?800:0);
      pos.setXYZ(n*2,(seeded01(i,11)-.5)*span,seeded01(i,29)*height,z0+seeded01(i,7)*length);
      sizes[n]=seeded01(i,83);
    }
    lines.userData={span,height,z0,length,sizes,far};
    return lines;
  }

  function advanceRain(lines,dt,wind,velocity,intensity,eye) {
    const {span,height,z0,length,sizes,far}=lines.userData;
    const {position:pos,color:tint}=lines.geometry.attributes;
    const a=pos.array,c=tint.array;
    const opacity=(far ? .24 : .55)*Math.min(1,intensity*1.4);
    for(let n=0,i=0;n<sizes.length;n++,i+=6) {
      const size=sizes[n], fall=6.2+size*3.9;
      let x=a[i]+wind*dt, y=a[i+1]-fall*dt, z=a[i+2]-velocity*dt;
      if(x>span*.5)x-=span;
      if(x< -span*.5)x+=span;
      if(y<0)y+=height;
      if(z<z0)z+=length;
      const shutter=(.019+size*.026)*(far?1.6:1);
      a[i]=x; a[i+1]=y; a[i+2]=z;
      a[i+3]=x+wind*shutter; a[i+4]=y-fall*shutter; a[i+5]=z-velocity*shutter;
      const depth=z-eye.z;
      const fade=Math.min(1,Math.max(0,(depth-1)*.30),y*2,(height-y)*.5);
      const alpha=opacity*(.42+.58*size)*fade*(1-.60*Math.min(1,Math.max(0,y-eye.y)*.21));
      c[n*8+3]=alpha*.08;
      c[n*8+7]=alpha;
    }
    pos.needsUpdate=tint.needsUpdate=true;
  }

  function ensureInit() {
    if (S.ok) return true;
    if (S.lost) return false;
    if (!PERF.detected) {
      PERF.detected = true;
      const choice = window.NFSPlatform?.get?.('quality');
      PERF.manualHigh = choice === 'high';
      PERF.autoTier = detectTier();
      applyTier(['low','med','high'].includes(choice) ? choice : PERF.autoTier);
    }
    if (!isSupported()) return false;
    const THREE = window.THREE;

    try {
      const canvas = document.createElement('canvas');
      canvas.id = 'threeRaceCanvas';
      canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:none;pointer-events:none;z-index:6;';
      const overlay = document.createElement('canvas');
      overlay.id = 'threeRaceOverlay';
      overlay.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:none;pointer-events:none;z-index:7;';
      const app = document.getElementById('app');
      document.body.insertBefore(canvas, app || null);
      document.body.insertBefore(overlay, app || null);

      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); S.ok = false; S.lost = true; }, false);
      canvas.addEventListener('webglcontextrestored', () => { teardownForRestore(); S.lost = false; }, false);

      const isMob = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const glOpts = {
        antialias: !isMob && TIER_CFG[PERF.tier].aa,
        alpha: false,
        depth: true,
        stencil: false,
        powerPreference: isMob ? 'default' : 'high-performance',
        failIfMajorPerformanceCaveat: false
      };
      // Try WebGL2/default first; fall back explicitly to WebGL1 on older/restricted Android WebViews
      let gl = canvas.getContext('webgl2', glOpts)
            || canvas.getContext('webgl', glOpts)
            || canvas.getContext('experimental-webgl', glOpts);
      if (!gl) {
        _lastError = 'WebGL disabled in browser/WebView';
        S.ok = false;
        return false;
      }
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: glOpts.antialias, powerPreference: glOpts.powerPreference });
      S.isMob = isMob;
      const dpr = effectiveDpr();
      renderer.info.autoReset = false;
      renderer.setPixelRatio(dpr);
      if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
      else renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = PERF.tier !== 'low';
        renderer.shadowMap.type = THREE.PCFShadowMap;
      }

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 1000);

      const hemi = new THREE.HemisphereLight(0xdfefff, 0x223240, 0.55);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff0d2, 2.35);
      sun.position.set(28, 42, 36);
      if (sun.shadow && sun.shadow.camera) {
        const sm = PERF.tier === 'high' ? 2048 : 1024;
        sun.castShadow = PERF.tier !== 'low';
        sun.shadow.mapSize.set(sm, sm);
        sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
        sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
        sun.shadow.camera.near = 2; sun.shadow.camera.far = 140;
        sun.shadow.bias = -0.0006;
        sun.shadow.normalBias = 0.08;
        sun.shadow.radius = 3.2;
      }
      scene.add(sun);

      // Physically-inspired GLSL atmospheric sky dome (falls back to 360° sky cylinder)
      const skyMesh = (window.NFSThreeShaders && window.NFSThreeShaders.makeAtmosphericSkyMesh)
        ? window.NFSThreeShaders.makeAtmosphericSkyMesh(THREE)
        : (function () {
            const skyGeo = new THREE.CylinderGeometry(480, 480, 420, PERF.skyDetail, 1, true);
            const m = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: THREE.BackSide, depthWrite:false }));
            m.material.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z=gl_Position.w;');};
            m.material.customProgramCacheKey=()=> 'gt-sky-far-depth';
            m.renderOrder=1000;
            m.position.set(0, 78, 0);
            return m;
          })();
      scene.add(skyMesh);

      const groundMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1800, 1800),
        new THREE.MeshLambertMaterial({ color: 0x2e3124 })
      );
      // This flat plane is only a visual fallback for uncovered Arcade
      // terrain, never the authoritative ground depth. Keep it behind the
      // compressed mountain atlas but ahead of the far-depth sky. Its old
      // physical depth cut across entire mountain faces with a fogged stripe.
      groundMesh.material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z=gl_Position.w*.999999;');
      };
      groundMesh.material.customProgramCacheKey=()=> 'gt-arcade-fallback-depth';
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = -2.0;
      scene.add(groundMesh);

      const roadGeo = makeRibbonGeo(TOTAL_SEGS);
      const roadMat = new THREE.MeshStandardMaterial({ map: makeRoadTexture(false), roughness: 0.78, metalness: 0.08, side: THREE.DoubleSide });
      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.frustumCulled = false;
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);

      const leftRumbleGeo = makeRibbonGeo(TOTAL_SEGS);
      const rightRumbleGeo = makeRibbonGeo(TOTAL_SEGS);
      for(const geo of [leftRumbleGeo,rightRumbleGeo]){
        geo.setAttribute('gtEdgeStyle',new THREE.BufferAttribute(new Float32Array((TOTAL_SEGS+1)*2),1).setUsage(THREE.DynamicDrawUsage));
      }
      const rumbleMat = new THREE.MeshLambertMaterial({ map: makeRumbleTexture('#f0e6ce', '#b82a30'), side: THREE.DoubleSide });
      const leftRumble = new THREE.Mesh(leftRumbleGeo, rumbleMat);
      const rightRumble = new THREE.Mesh(rightRumbleGeo, rumbleMat);
      leftRumble.frustumCulled = false; rightRumble.frustumCulled = false;
      scene.add(leftRumble); scene.add(rightRumble);

      const rainCount = PERF.tier === 'low' ? 120 : PERF.tier === 'med' ? 240 : 360;
      const rainLines = rainLayer(THREE, rainCount, false);
      scene.add(rainLines);

      S.ok = true;
      S.canvas = canvas;
      S.overlayCanvas = overlay;
      S.overlayCtx = overlay.getContext('2d');
      S.renderer = renderer;
      S.scene = scene;
      S.camera = camera;
      S.hemi = hemi;
      S.sun = sun;
      S.skyMesh = skyMesh;
      S.groundMesh = groundMesh;
      S.roadGeo = roadGeo;
      S.roadMat = roadMat;
      S.postFx = window.NFSThreePostFX ? window.NFSThreePostFX.create(renderer) : null;
      S.leftRumbleGeo = leftRumbleGeo;
      S.rightRumbleGeo = rightRumbleGeo;
      S.rumbleMat = rumbleMat;
      S.rainLines = rainLines;
      S.lastDpr = dpr;
      S.isMob = isMob;
      S.tmpVec = new THREE.Vector3();
      S.frustum = new THREE.Frustum();
      S.projScreenMat = new THREE.Matrix4();
      S.tmpSphere = new THREE.Sphere();
      S.hazardPool = [];
      S.hazardGeo = new THREE.DodecahedronGeometry(1, 0);
      S.hazardGeo.userData._nfsShared = true;
      S.hazardMat = new THREE.MeshLambertMaterial({ color: 0x6b6156, flatShading: true });
      S.hazardMat.userData._nfsShared = true;

      // Pooled 3D road pothole decals (high-contrast pale crumbled rim + deep core so readable at speed)
      S.potholePool = [];
      S.potholeGeo = new THREE.CircleGeometry(1, 10);
      S.potholeGeo.rotateX(-Math.PI / 2);
      S.potholeGeo.userData._nfsShared = true;
      S.potholeRimGeo = new THREE.RingGeometry(0.86, 1.14, 14);
      S.potholeRimGeo.rotateX(-Math.PI / 2);
      S.potholeRimGeo.userData._nfsShared = true;
      S.potholeDryMat = new THREE.MeshLambertMaterial({ color: 0x252526, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      S.potholeMudMat = new THREE.MeshStandardMaterial({ color: 0x1d1711, roughness: 0.12, metalness: 0.45, emissive: 0x1c2836, emissiveIntensity: 0.18, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      S.potholeRimMat = new THREE.MeshLambertMaterial({ color: 0x56504a, emissive: 0x15130e, emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      S.potholeDryMat.userData._nfsShared = true; S.potholeMudMat.userData._nfsShared = true; S.potholeRimMat.userData._nfsShared = true;

      // Pooled 3D outside-corner reflective chevron signboards
      const chCv = document.createElement('canvas'); chCv.width = 128; chCv.height = 96;
      const chc = chCv.getContext('2d');
      chc.fillStyle = '#181a1f'; chc.fillRect(0, 0, 128, 96);
      chc.strokeStyle = '#ffbf36'; chc.lineWidth = 5; chc.strokeRect(3, 3, 122, 90);
      chc.fillStyle = '#ffbf36';
      chc.beginPath(); chc.moveTo(28, 12); chc.lineTo(66, 12); chc.lineTo(104, 48); chc.lineTo(66, 84); chc.lineTo(28, 84); chc.lineTo(66, 48); chc.closePath(); chc.fill();
      const chTex = new THREE.CanvasTexture(chCv); chTex._nfsOwned = true;
      S.chevronPool = [];
      S.chevronGeo = new THREE.BoxGeometry(1.45, 1.05, 0.08);
      S.chevronGeo.userData._nfsShared = true;
      S.chevronPoleGeo = new THREE.CylinderGeometry(0.055, 0.065, 1.9, 6);
      S.chevronPoleGeo.userData._nfsShared = true;
      S.chevronPoleMat = new THREE.MeshLambertMaterial({ color: 0x565a62 });
      S.chevronPoleMat.userData._nfsShared = true;
      S.chevronMat = new THREE.MeshStandardMaterial({ map: chTex, emissiveMap: chTex, emissive: 0xffd058, emissiveIntensity: 0.48, roughness: 0.35, metalness: 0.1 });
      S.chevronMat.userData._nfsShared = true;
      S.nightEmissiveMats.add(S.chevronMat);
      for (let i = 0; i < 12; i++) {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(S.chevronPoleGeo, S.chevronPoleMat); pole.position.y = 0.95;
        const board = new THREE.Mesh(S.chevronGeo, S.chevronMat); board.position.y = 1.68;
        g.add(pole); g.add(board); g.visible = false;
        scene.add(g); S.chevronPool.push(g);
      }

      // Celestial Day-to-Night rig: Sun orb + additive halo + Moon orb + Night starfield + Headlight ground glow
      const haloCv = document.createElement('canvas'); haloCv.width = 128; haloCv.height = 128;
      const hc = haloCv.getContext('2d');
      const hg = hc.createRadialGradient(64, 64, 4, 64, 64, 64);
      hg.addColorStop(0, 'rgba(255,244,210,0.95)');
      hg.addColorStop(0.35, 'rgba(255,190,110,0.45)');
      hg.addColorStop(1, 'rgba(255,120,60,0)');
      hc.fillStyle = hg; hc.fillRect(0, 0, 128, 128);
      const haloTex = new THREE.CanvasTexture(haloCv); haloTex._nfsOwned = true;
      S.sunOrb = new THREE.Mesh(new THREE.SphereGeometry(16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c8, fog: false }));
      S.sunHalo = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      S.sunOrb.add(S.sunHalo);
      S.sunOrb.position.set(-80, 150, 410);
      scene.add(S.sunOrb);

      S.moonOrb = new THREE.Mesh(new THREE.SphereGeometry(11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xdce8ff, fog: false }));
      S.moonOrb.position.set(110, -40, 410);
      S.moonOrb.visible = false;
      scene.add(S.moonOrb);

      const starCount = PERF.tier === 'low' ? 90 : 210;
      const sPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const a = (i * 2.399963) % (Math.PI * 2);
        const el = 0.14 + ((i * 73) % 100) / 100 * 0.72;
        const r = 445;
        sPos[i * 3] = Math.cos(a) * Math.cos(el) * r;
        sPos[i * 3 + 1] = Math.sin(el) * r;
        sPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      S.starPoints = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xeef4ff, size: 3.4, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      S.starPoints.visible = false;
      scene.add(S.starPoints);

      // Project directly onto the textured asphalt and kerbs on every tier.
      // No transparent decal, depth fighting or extra fullscreen pass.
      S.beamParams = {value:new THREE.Vector4()};
      installDippedBeam(roadMat);
      installDippedBeam(rumbleMat);
      S.beamLight = new THREE.SpotLight(0xffe1b2,0,62,.43,.82,2);
      scene.add(S.beamLight,S.beamLight.target);

      S.todColors = {
        skyDay: new THREE.Color(0xffffff),
        skyDusk: new THREE.Color(0xffb880),
        skyNight: new THREE.Color(0x283558),
        bgDay: new THREE.Color(0x0b1330),
        bgDusk: new THREE.Color(0x4a2538),
        bgNight: new THREE.Color(0x060916),
        fogDay: new THREE.Color(0x6c5a52),
        fogDusk: new THREE.Color(0x88483c),
        fogNight: new THREE.Color(0x0d1224),
        sunDay: new THREE.Color(0xffe0ad),
        sunDusk: new THREE.Color(0xff7e3a),
        sunNight: new THREE.Color(0x526ea8),
        hemiDay: new THREE.Color(0xdce8ff),
        hemiNight: new THREE.Color(0x223056),
        tmp1: new THREE.Color(),
        tmp2: new THREE.Color()
      };
      S.lastNightFac = -1;

      // Grounded environment pools: shoulder berms, instanced grass tufts, drainage grates,
      // reflector delineators, far misty rain curtain, puddle splashes, dust motes, fireflies,
      // valley mist wisps, and sodium-lamp glow halos (tier-aware for smooth 60 fps!)
      S.tmpObj = new THREE.Object3D();
      S.tmpColor = new THREE.Color();
      S.tmpColor2 = new THREE.Color();

      S.leftBermGeo = makeRibbonGeo(TOTAL_SEGS);
      S.rightBermGeo = makeRibbonGeo(TOTAL_SEGS);
      S.bermMat = new THREE.MeshLambertMaterial({ map: makeBermTexture('#5f5648'), side: THREE.DoubleSide });
      const leftBerm = new THREE.Mesh(S.leftBermGeo, S.bermMat);
      const rightBerm = new THREE.Mesh(S.rightBermGeo, S.bermMat);
      leftBerm.frustumCulled = false; rightBerm.frustumCulled = false;
      leftBerm.receiveShadow = true; rightBerm.receiveShadow = true;
      scene.add(leftBerm); scene.add(rightBerm);

      // 3D Instanced Grass Tufts / Coastal Grass / Arid Scrub (1 draw call!)
      const grassCap = PERF.tier === 'low' ? 140 : PERF.tier === 'med' ? 280 : 460;
      const grassGeo = makeGrassTuftGeometry();
      S.grassMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
      S.grassMesh = new THREE.InstancedMesh(grassGeo, S.grassMat, grassCap);
      S.grassMesh.count = 0;
      S.grassMesh.frustumCulled = false;
      S.grassMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Pre-initialize instanceColor buffer so setColorAt never reallocates mid-race
      S.grassMesh.setColorAt(0, new THREE.Color(0xffffff));
      scene.add(S.grassMesh);

      // Curbside Iron Drainage Grates (1 draw call, flush in road gutter)
      const grateCap = PERF.tier === 'low' ? 14 : PERF.tier === 'med' ? 24 : 34;
      const grateGeo = new THREE.PlaneGeometry(0.62, 1.15);
      grateGeo.rotateX(-Math.PI / 2);
      S.grateMat = new THREE.MeshStandardMaterial({
        map: makeGrateTexture(), roughness: 0.55, metalness: 0.68,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      S.grateMesh = new THREE.InstancedMesh(grateGeo, S.grateMat, grateCap);
      S.grateMesh.count = 0;
      S.grateMesh.frustumCulled = false;
      S.grateMesh.renderOrder = 1;
      S.grateMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(S.grateMesh);

      // Slim Highway Reflector Delineator Posts along outer shoulder berm (2 draw calls total)
      const delinCap = PERF.tier === 'low' ? 30 : PERF.tier === 'med' ? 52 : 76;
      const delinPostGeo = new THREE.BoxGeometry(0.11, 0.88, 0.08);
      const delinPostMat = new THREE.MeshLambertMaterial({ color: 0xd8d4ca });
      const delinTipGeo = new THREE.BoxGeometry(0.125, 0.16, 0.095);
      S.delinCapMat = new THREE.MeshStandardMaterial({
        color: 0xffb83c, emissive: 0xffa028, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.2
      });
      S.nightEmissiveMats.add(S.delinCapMat);
      S.delinPostMesh = new THREE.InstancedMesh(delinPostGeo, delinPostMat, delinCap);
      S.delinCapMesh = new THREE.InstancedMesh(delinTipGeo, S.delinCapMat, delinCap);
      S.delinPostMesh.count = 0; S.delinCapMesh.count = 0;
      S.delinPostMesh.frustumCulled = false; S.delinCapMesh.frustumCulled = false;
      S.delinPostMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      S.delinCapMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(S.delinPostMesh); scene.add(S.delinCapMesh);

      // Far misty angled rain curtain (layered depth behind close fast streaks)
      const rainFarCount = PERF.tier === 'low' ? 80 : PERF.tier === 'med' ? 165 : 260;
      S.rainFarLines = rainLayer(THREE, rainFarCount, true);
      scene.add(S.rainFarLines);

      // Wet-road puddle splash rings ahead of car (pooled shared geometry + texture)
      S.splashGeo = new THREE.PlaneGeometry(1, 1);
      S.splashGeo.rotateX(-Math.PI / 2);
      S.splashGeo.userData._nfsShared = true;
      S.splashTex = makeSplashRingTexture();
      S.splashPool = [];
      const splashCap = PERF.tier === 'low' ? 8 : PERF.tier === 'med' ? 16 : 24;
      for (let i = 0; i < splashCap; i++) {
        const smat = new THREE.MeshBasicMaterial({ map: S.splashTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
        const sm = new THREE.Mesh(S.splashGeo, smat);
        sm.visible = false;
        sm.renderOrder = 3;
        scene.add(sm);
        S.splashPool.push({
          mesh: sm,
          life: (i / splashCap) % 1,
          speed: 1.65 + (i % 5) * 0.28,
          lat: ((seeded01(i, 11) - 0.5) * 1.72),
          dist: 3 + seeded01(i, 29) * 34,
          rad: 0.42 + seeded01(i, 47) * 0.55
        });
      }

      // Soft shared textures for dust motes, fireflies, lamp halos, and valley mist wisps
      S.softGlowTex = makeSoftGlowTexture('rgba(255,244,206,0.96)', 'rgba(255,194,108,0.40)', 'rgba(255,130,50,0)');
      S.mistTex = makeSoftGlowTexture('rgba(218,228,236,0.42)', 'rgba(198,210,222,0.20)', 'rgba(180,196,212,0)');

      // Golden floating dust motes (Peshawar, Quetta, Karachi sunset / dust squalls)
      const dustCap = PERF.tier === 'low' ? 40 : PERF.tier === 'med' ? 85 : 140;
      const dPos = new Float32Array(dustCap * 3);
      S.dustSeeds = new Float32Array(dustCap * 3);
      for (let i = 0; i < dustCap; i++) {
        const sx0 = (seeded01(i, 3) - 0.5) * 52;
        const sy0 = 0.8 + seeded01(i, 7) * 9.5;
        const sz0 = 2 + seeded01(i, 13) * 68;
        dPos[i * 3] = sx0; dPos[i * 3 + 1] = sy0; dPos[i * 3 + 2] = sz0;
        S.dustSeeds[i * 3] = sx0; S.dustSeeds[i * 3 + 1] = sy0; S.dustSeeds[i * 3 + 2] = sz0;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      S.dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({
        map: S.softGlowTex, color: 0xffd29a, size: 0.16, transparent: true, opacity: 0.18,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: true
      }));
      S.dustPoints.visible = false;
      scene.add(S.dustPoints);

      // Warm twilight fireflies along lush verdant shoulders (Murree, Islamabad, Lahore)
      const ffCap = PERF.tier === 'low' ? 16 : PERF.tier === 'med' ? 32 : 54;
      const ffPos = new Float32Array(ffCap * 3);
      S.fireflySeeds = new Float32Array(ffCap * 3);
      for (let i = 0; i < ffCap; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const fx0 = side * (ROAD_HALF_W + 1.8 + seeded01(i, 61) * 9.5);
        const fy0 = 0.6 + seeded01(i, 67) * 3.8;
        const fz0 = 3 + seeded01(i, 71) * 58;
        ffPos[i * 3] = fx0; ffPos[i * 3 + 1] = fy0; ffPos[i * 3 + 2] = fz0;
        S.fireflySeeds[i * 3] = fx0; S.fireflySeeds[i * 3 + 1] = fy0; S.fireflySeeds[i * 3 + 2] = fz0;
      }
      const ffGeo = new THREE.BufferGeometry();
      ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
      S.fireflyPoints = new THREE.Points(ffGeo, new THREE.PointsMaterial({
        map: S.softGlowTex, color: 0xffea7c, size: 0.48, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: true
      }));
      S.fireflyPoints.visible = false;
      scene.add(S.fireflyPoints);

      // Drifting translucent valley mist wisps (Murree & foggy conditions)
      S.mistGeo = new THREE.PlaneGeometry(24, 9);
      S.mistGeo.userData._nfsShared = true;
      S.mistMat = new THREE.MeshBasicMaterial({ map: S.mistTex, transparent: true, opacity: 0.24, depthWrite: false, fog: false, side: THREE.DoubleSide });
      S.mistMat.userData._nfsShared = true;
      S.mistPool = [];
      const mistCap = PERF.tier === 'low' ? 5 : PERF.tier === 'med' ? 9 : 13;
      for (let i = 0; i < mistCap; i++) {
        const mm = new THREE.Mesh(S.mistGeo, S.mistMat);
        mm.visible = false;
        scene.add(mm);
        S.mistPool.push({
          mesh: mm,
          side: i % 2 === 0 ? -1 : 1,
          offX: 11 + seeded01(i, 83) * 18,
          offY: 1.6 + seeded01(i, 89) * 4.8,
          baseZ: 14 + i * 9.5,
          phase: seeded01(i, 97) * Math.PI * 2
        });
      }

      // Subtle tight warm additive streetlamp glow halos near closest lamps at dusk/night
      const lhCv = document.createElement('canvas'); lhCv.width = 128; lhCv.height = 128;
      const lhc = lhCv.getContext('2d');
      const lhg = lhc.createRadialGradient(64, 64, 1, 64, 64, 58);
      lhg.addColorStop(0.0,  'rgba(255,244,212,0.88)');
      lhg.addColorStop(0.22, 'rgba(255,204,122,0.34)');
      lhg.addColorStop(0.52, 'rgba(255,152,68,0.08)');
      lhg.addColorStop(0.82, 'rgba(255,118,36,0.0)');
      lhc.fillStyle = lhg; lhc.fillRect(0, 0, 128, 128);
      S.lampHaloTex = new THREE.CanvasTexture(lhCv);
      S.lampHaloTex._nfsOwned = true;
      S.lampHaloGeo = new THREE.PlaneGeometry(1.85, 1.85);
      S.lampHaloGeo.userData._nfsShared = true;
      S.lampHaloMat = new THREE.MeshBasicMaterial({
        map: S.lampHaloTex, color: 0xffd288, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: true
      });
      S.lampHaloMat.userData._nfsShared = true;
      S.lampHaloPool = [];
      const haloCap = PERF.tier === 'low' ? 6 : PERF.tier === 'med' ? 12 : 18;
      for (let i = 0; i < haloCap; i++) {
        const hm = new THREE.Mesh(S.lampHaloGeo, S.lampHaloMat);
        hm.visible = false;
        scene.add(hm);
        S.lampHaloPool.push(hm);
      }

      return true;
    } catch (err) {
      console.warn('[NFSThreeRace] WebGL init failed:', err);
      S.ok = false;
      return false;
    }
  }

  function resetDestructibles() {
    for (const mesh of S.trafficMap.values()) { S.scene.remove(mesh); disposeObj(mesh); }
    S.trafficMap.clear();
    S.smashedSet.clear();
    for (const fp of S.flyingProps) { if (fp.obj && fp.obj.parent) fp.obj.parent.remove(fp.obj); }
    S.flyingProps.length = 0;
    for (const db of S.debrisPool) { db.active = false; if (db.mesh) db.mesh.visible = false; }
    S.lastPz = null;
    S.totalZ = 0;
    try { window.StreetLife && window.StreetLife.reset && window.StreetLife.reset(); } catch (e) {}
  }

  function buildSkyline(stage) {
    if (S.cityRing) {
      S.scene.remove(S.cityRing);
      if (S.cityRing.material) { S.nightEmissiveMats.delete(S.cityRing.material); }
      disposeObj(S.cityRing);
      S.cityRing = null;
    }
    // Historic skyline instances were anchored to the arcade deformation.
    // Do not show floating legacy towers on the survey-aligned circuit.
    if(stage.layout==='authentic')return;
    const infill=window.GTInfill?.[stage.id];
    const route=infill && window.GTRouteGeometry?.get(stage);
    const anchored=infill?.skyline?.length && route?.N===infill.N && route.start===infill.start;
    const later=new Set(infill?.period?.distant);
    const skyRows = anchored && infill.skyline.filter((row,i)=>!later.has(i));
    if (Array.isArray(skyRows) && skyRows.length && window.THREE) {
      const THREE = window.THREE;
      const cv=document.createElement('canvas');cv.width=128;cv.height=256;
      const cx=cv.getContext('2d');
      const emCv=document.createElement('canvas');emCv.width=128;emCv.height=256;
      const ex=emCv.getContext('2d');
      const urban=stage.id==='karachi'||stage.id==='islamabad';
      cx.fillStyle=urban?'#777b7a':'#91806b';cx.fillRect(0,0,128,256);
      ex.fillStyle='#000';ex.fillRect(0,0,128,256);
      for(let r=0;r<16;r++){
        const y=r*16;
        const wash=cx.createLinearGradient(0,y,0,y+16);
        wash.addColorStop(0,'#53534e');wash.addColorStop(.2,urban?'#a7aaa5':'#a79880');
        wash.addColorStop(.82,urban?'#8d9593':'#a28e73');wash.addColorStop(1,'#6e695c');
        cx.fillStyle=wash;cx.fillRect(0,y,128,16);
        for(let j=0;j<10;j++){
          const hash=Math.sin(r*73.12+j*43.69)*9876, light=hash-Math.floor(hash);
          const x=j*12.8+2,w=urban?8.5:6.6;
          cx.fillStyle=urban?'#383e42':'#534d43';cx.fillRect(x-.5,y+3,w+1,10);
          cx.fillStyle=light>.78?'#9b876c':'#25333e';cx.fillRect(x,y+4,w,7.5);
          if(light<.35){cx.fillStyle='#647780';cx.fillRect(x+.4,y+4,w*.46,7.5);}
          cx.fillStyle='#c0b9a8';cx.fillRect(x-.7,y+12,w+1.4,1);
          if(light>.78){
            ex.fillStyle=light>.92?'#fff3ca':'#c48954';ex.fillRect(x,y+4,w,7.5);
          }
        }
        cx.fillStyle='rgba(58,49,37,.2)';cx.fillRect(0,y+14,128,1);
      }
      const fTex = new THREE.CanvasTexture(cv); fTex._nfsOwned = true;
      const eTex = new THREE.CanvasTexture(emCv); eTex._nfsOwned = true;
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.translate(0, 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({
        map: fTex,
        emissiveMap: eTex,
        emissive: 0xffb854,
        emissiveIntensity: 0.45,
        roughness: 0.86,
        metalness: 0.04,
        fog: true
      });
      {
        // Keep storeys and glass on a metre scale, even when towers vary in
        // size. Fade into the sky before the far clip instead of a hard wall.
        fTex.wrapS=fTex.wrapT=eTex.wrapS=eTex.wrapT=THREE.RepeatWrapping;
        mat.transparent=true;
        mat.onBeforeCompile=shader=>{
          shader.vertexShader='attribute float gtCoastFade; varying float vGtCoastFade;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
            #include <uv_vertex>
            vGtCoastFade=gtCoastFade;
            float blockWidth=mix(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz),abs(normal.x));
            vec2 repeats=max(vec2(.2),vec2(blockWidth/30.,length(instanceMatrix[1].xyz)/53.));
            vec2 coord=uv*repeats+fract(instanceMatrix[3].xz*.067);
            ${+THREE.REVISION>=187?'vMapUv=coord; vEmissiveMapUv=coord;':'vUv=coord;'}
          `);
          shader.fragmentShader='varying float vGtCoastFade;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
            #ifdef USE_FOG
              float haze=smoothstep(120.,750.,vFogDepth);
              gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.21+.66*haze);
              gl_FragColor.a*=1.-smoothstep(450.,890.,vFogDepth);
            #endif
            gl_FragColor.a*=vGtCoastFade;
          `);
        };
        mat.customProgramCacheKey=()=> 'gt-city-skyline-2';
      }
      const inst = new THREE.InstancedMesh(geo, mat, skyRows.length);
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const bounds = [], bases=[];
      const coastFade=new THREE.InstancedBufferAttribute(new Float32Array(skyRows.length).fill(1),1);
      coastFade.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('gtCoastFade',coastFade);
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      const swatches=({
        karachi:[0xd4c7b0,0xaab4c2,0xcab096,0xb8c0bd],
        lahore:[0xc59170,0xd0a581,0xbb765b,0xd8c2a4],
        islamabad:[0xd5dce0,0xd9d4bf,0xb3c1c8,0xc6cdc9],
        peshawar:[0xcaa076,0xdfbb8e,0xaf8260,0xc4966b],
        quetta:[0xd0bd9f,0xc5a88a,0xb9a48a,0xceba92],
        murree:[0xc3c3ae,0xd3c5ac,0x9e8c73,0xc2bda4]
      })[stage.id]||[0xd4c7b0,0xaab4c2,0xcab096,0x99a5b6];
      for (let i = 0; i < skyRows.length; i++) {
        const [bx, bz, bw, bd, bh, brot, base] = skyRows[i];
        bases.push(base);
        dummy.position.set(bx,base-12,bz);
        dummy.scale.set(bw,bh+12,bd);
        bounds.push(new THREE.Sphere(new THREE.Vector3(bx,base+(bh-12)*.5,bz),
          Math.hypot(bw,bd,bh+12)*.5));
        dummy.rotation.set(0,brot,0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        tint.setHex(swatches[i % swatches.length]);
        inst.setColorAt(i, tint);
      }
      inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
      inst.userData.source = {bounds,bases,coastFade,matrices:inst.instanceMatrix.array.slice(),
        colors:inst.instanceColor.array.slice(), local:new THREE.Frustum(), clip:new THREE.Matrix4()};
      inst.frustumCulled = false;
      S.cityRing = inst;
      S.nightEmissiveMats.add(mat);
      S.scene.add(inst);
    }

  }

  function prepare(stage) {
    if (!ensureInit()) throw new Error(_lastError || 'WebGL unavailable');
    if (PERF.nextTier && (window.NFSPlatform?.get('quality') || 'auto') === 'auto') {
      applyTier(PERF.nextTier);
      PERF.resScale = 1;
    }
    PERF.nextTier = null;
    PERF.lastT = PERF.fti = PERF.ftn = PERF.floorStrikes = PERF.evalCount = 0;
    S.rig = null;
    try { applyStage(stage); }
    catch (error) { S.stageKey=''; throw error; }
    return S.stageReady;
  }

  // Never stall the main thread waiting for the GPU to upload the starting scene.
  function waitForGrid() {
    const gl = S.renderer.getContext();
    if (gl.isContextLost()) throw new Error('WebGL context lost');
    if (!gl.fenceSync) return; // WebGL 1 uses the warm-up frames alone.
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    return new Promise((resolve,reject) => {
      function poll() {
        const result=gl.clientWaitSync(fence,0,0);
        if (result===gl.TIMEOUT_EXPIRED) return requestAnimationFrame(poll);
        gl.deleteSync(fence);
        if (result===gl.WAIT_FAILED || gl.isContextLost()) return reject(new Error('WebGL upload interrupted'));
        PERF.lastT = 0;
        resolve();
      }
      requestAnimationFrame(poll);
    });
  }

  function applyStage(stage) {
    const key = stage.id || 'default';
    const layout=stage.layout||'arcade';
    // A layout change shares models and city identity but not stations,
    // footprints, clearance or landmark eligibility. Rebuild the placement
    // caches so switching back and forth cannot retain stale roadside props.
    if (S.stageKey === key && S.stageLayout===layout) return;
    let pack;
    S.stageKey = key;S.stageLayout=layout;
    // Clear the new terrain at the corners of wide viewports.
    S.skyMesh.scale.setScalar(stage.region?1.65:1);
    // Surveyed expansion horizons write their background depth before the
    // transparent near-DEM layer. Draw the sky first: a later opaque sky
    // could erase the farther ridge and expose a false floating shelf.
    // Hunza's perspective-depth panorama must also be in front of sky
    // on the Arcade/WebGL1 fallback; the sky is always an underlay.
    const geographicBackdrop=stage.id==='hunza'||(!!stage.region&&layout==='authentic');
    S.skyMesh.renderOrder=geographicBackdrop?-1000:(S.skyMesh.userData.isAtmosphericSky?1000:0);
    S.skyMesh.material.depthWrite=!geographicBackdrop&&!S.skyMesh.userData.isAtmosphericSky;
    S.envModelVer = (window.NFSEnvModels && window.NFSEnvModels.getVersion) ? (window.NFSEnvModels.getVersion(key) || 0) : 0;
    if (window.NFSEnvModels && window.NFSEnvModels.preload) {
      // Refresh once after the stage pack resolves, including return visits to cached cities.
      S.envModelVer = -1;
      S.envReady = false;
      pack = window.NFSEnvModels.preload(key).then(() => {
        if (S.stageKey === key) S.envReady = true;
      }).catch(() => { if (S.stageKey === key) S.envReady = true; });
    }
    S.rig = null; S.skyYaw = 0;
    S.lastPz = null; S.totalZ = 0;
    const p = stage.palette || {};
    const isRain = stage.weather === 'rain';

    // Dispose old stage resources cleanly (skip shared/cached maps)
    if (S.skyMesh.material && S.skyMesh.material.map && !S.skyMesh.material.map._nfsShared) S.skyMesh.material.map.dispose();
    if (S.groundMesh.material.map && !S.groundMesh.material.map._nfsShared) S.groundMesh.material.map.dispose();
    if (S.roadMat.map && !S.roadMat.map._nfsShared) S.roadMat.map.dispose();
    if (S.roadMat.normalMap) { if (!S.roadMat.normalMap._nfsShared) S.roadMat.normalMap.dispose(); S.roadMat.normalMap = null; }
    if (S.roadMat.roughnessMap) { if (!S.roadMat.roughnessMap._nfsShared) S.roadMat.roughnessMap.dispose(); S.roadMat.roughnessMap = null; }
    if (S.rumbleMat.map && !S.rumbleMat.map._nfsShared) S.rumbleMat.map.dispose();
    if (S.envTex && !S.envTex._nfsShared) S.envTex.dispose();

    S.envTex = makeStageEnv(S.renderer, stage);
    S.scene.environment = S.envTex;
    const sky = window.GTLighting?.loadSky(window.THREE,S.scene,stage,S.skyMesh);
    const photo = window.GTPhotoMaterials?.load(window.THREE);
    const benchmark=window.GTBenchmark?.load(window.THREE,key);
    S.stageReady = Promise.all([pack, sky, photo, benchmark]).then(()=>{
      if(S.stageKey!==key||!S.roadMat)return;
      const maps=window.GTPhotoMaterials?.roadMaps();
      if(maps && S.roadMat.map && +window.THREE.REVISION>=187){
        if (S.roadMat.normalMap && !S.roadMat.normalMap._nfsShared) S.roadMat.normalMap.dispose();
        if (S.roadMat.roughnessMap && !S.roadMat.roughnessMap._nfsShared) S.roadMat.roughnessMap.dispose();
        S.roadMat.normalMap=maps.normal; S.roadMat.roughnessMap=maps.rough;
        S.baseRoadNormalScale=isRain?.15:.31;
        S.roadMat.normalScale.setScalar(S.baseRoadNormalScale);
        S.roadMat.needsUpdate=true;
      }
    });
    S.scene.background = new window.THREE.Color((p.sky && p.sky[0]) || '#0b1330');
    if (S.skyMesh.userData && S.skyMesh.userData.isAtmosphericSky && S.skyMesh.material.uniforms) {
      const u = S.skyMesh.material.uniforms;
      const sk = p.sky || ['#131b3d', '#7b3f6e', '#f2a65a'];
      u.uSkyTop.value.set(sk[0] || '#131b3d');
      u.uSkyMid.value.set(sk[1] || sk[0] || '#7b3f6e');
      u.uSkyHor.value.set(sk[2] || p.haze || '#f2a65a');
      u.uSunColor.value.set(p.sun || '#ffd27a');
      u.uCloudDensity.value = isRain ? 0.85 : stage.weather === 'dust' ? 0.52 : 0.36;
    } else {
      S.skyMesh.material.map = makeStageSkyTexture(stage);
      S.skyMesh.material.needsUpdate = true;
    }
    const fogCol = p.fog || p.haze || '#6c5a52';
    S.baseFogDensity = (isRain ? (layout==='authentic'?.0038:.0068) : 0.0036) * TIER_CFG[PERF.tier].fogMul;
    S.baseFogFar = isRain ? (layout==='authentic'?300:185) : 310;
    if (PERF.tier === 'low') {
      S.scene.fog = new window.THREE.Fog(fogCol, 28, S.baseFogFar);
    } else {
      S.scene.fog = new window.THREE.FogExp2(fogCol, S.baseFogDensity);
    }
    S.groundMesh.material.color.set(0xffffff);
    const cover = window.Districts?.surfaceMap?.(key,'cover')?.clone();
    if (cover) cover.repeat.set(96,96);
    S.groundMesh.material.map = cover || makeGroundTexture(stage);
    S.groundMesh.material.needsUpdate = true;
    S.sun.color.set(p.sun || '#ffe0ad');
    S.renderer.toneMappingExposure = ['islamabad','quetta','peshawar'].includes(stage.id) ? .84 : 1.0;
    S.sun.intensity = isRain ? 1.05 : 1.72;
    S.hemi.intensity = isRain ? 0.50 : 0.52;
    const isKarachiShowcase = stage && stage.id === 'karachi';
    if (window.NFSThreeShaders && window.NFSThreeShaders.makeRoadPBR) {
      const skipSecondary = +window.THREE.REVISION >= 187 && !!window.GTPhotoMaterials;
      const pbr = window.NFSThreeShaders.makeRoadPBR(window.THREE, stage, { skipSecondary });
      S.roadMat.map = pbr.map;
      S.roadMat.normalMap = pbr.normalMap;
      S.roadMat.normalScale.setScalar(isRain ? 0.05 : isKarachiShowcase ? 0.055 : 0.07);
      S.roadMat.roughnessMap = pbr.roughnessMap;
      S.roadMat.roughness = isRain ? 0.84 : 0.94;
      S.roadMat.metalness = isRain ? 0.06 : 0.02;
      S.baseRoadNormalScale = isRain ? 0.05 : isKarachiShowcase ? 0.055 : 0.07;
    } else {
      S.roadMat.map = makeRoadTexture(isRain);
      S.roadMat.roughnessMap = isRain ? makeWetRoughnessMap() : null;
      S.roadMat.roughness = isRain ? 0.85 : 0.82;
      S.roadMat.metalness = isRain ? 0.25 : 0.08;
      S.baseRoadNormalScale = 0.07;
    }
    S.baseRoadRoughness = S.roadMat.roughness;
    S.baseRoadMetalness = S.roadMat.metalness;
    S.lastRainAmt = isRain ? 0.85 : 0;
    S.roadMat.needsUpdate = true;
    S.ruralEdgeAtlas=key==='saltrange'&&layout==='authentic';
    S.ruralEdgeRoute=null;S.ruralEdgeBase=null;
    S.rumbleMat.map = makeRumbleTexture(p.rumbleA || '#f0e6ce', p.rumbleB || '#b82a30',S.ruralEdgeAtlas);
    installRumbleEdge(S.rumbleMat,S.ruralEdgeAtlas);
    S.rumbleMat.needsUpdate = true;
    S.rainLines.visible = isRain;
    if (S.rainFarLines) S.rainFarLines.visible = isRain;

    // Configure city biome colors for berm soil, grass tufts, dust motes, fireflies, mist & grates
    const biome = CITY_BIOME[stage.city] || CITY_BIOME[stage.biome] || CITY_BIOME.Lahore;
    S.activeBiome = biome;
    if (S.bermMat) {
      if (S.bermMat.map && S.bermMat.map._nfsOwned) S.bermMat.map.dispose();
      const grit = window.Districts?.surfaceMap?.(key,'gravel')?.clone();
      if (grit) {
        grit.repeat.set(.5,2.13);
        grit._nfsOwned=true;
      }
      S.bermMat.color.set(grit ? (isRain ? 0xabaeb1 : 0xd9c6b4) : 0xffffff);
      S.bermMat.map = grit || makeBermTexture(biome.berm);
      S.bermMat.needsUpdate = true;
    }
    if (S.dustPoints && S.dustPoints.material) {
      S.dustPoints.material.color.setHex(biome.dustCol);
    }
    if (S.grateMesh) S.grateMesh.visible = !!biome.grates;
    for (const sp of S.splashPool) if (sp.mesh) sp.mesh.visible = false;
    for (const mp of S.mistPool) if (mp.mesh) mp.mesh.visible = false;
    for (const lh of S.lampHaloPool) if (lh) lh.visible = false;

    const mod = (window.NFSTracks && stage && stage.id && window.NFSTracks[stage.id]) || null;
    S.stageMod = mod;
    S.stageObj = stage;
    S.lastTrackN = 0;

    // Cache stage day-to-night cycle colors (zero per-frame Color allocs)
    const dn = (mod && mod.dayNight) || {};
    S.dayNightCfg = {
      startPhase: ({ karachi: .72, lahore: .68 })[stage.id] ?? dn.startPhase ?? .15,
      endPhase: typeof dn.endPhase === 'number' ? dn.endPhase : 0.92,
      baseSunInt: isRain ? 1.05 : 1.72,
      baseHemiInt: isRain ? 0.50 : 0.52
    };
    if (S.todColors) {
      S.todColors.bgDay.set((p.sky && p.sky[0]) || '#0b1330');
      S.todColors.bgNight.set((dn.skyNight && dn.skyNight[0]) || '#060916');
      S.todColors.skyNight.set((dn.skyNight && dn.skyNight[1]) || '#243054');
      S.todColors.skyDay.set(p.sky[0]);
      S.todColors.skyDusk.set(p.sky[1]);
      S.todColors.fogDusk.set(p.sky[2]);
      S.todColors.fogDay.set(fogCol);
      S.todColors.fogNight.set(dn.fogNight || '#0d1224');
      S.todColors.sunDay.set(dn.sunColor || p.sun || '#ffe0ad');
      S.todColors.sunDusk.set(dn.duskColor || '#ff7b3b');
      S.todColors.sunNight.set(dn.nightColor || '#5874b0');
    }
    S.lastNightFac = -1;
    const z0 = mod && mod.zones && mod.zones[0];
    S.currentZone = z0 ? (window.GTGeoSignage?.zone(stage,0,1,z0)||{ id: z0.id, name: z0.name, subtitle: z0.subtitle || '', accent: z0.accent || '' }) : null;

    buildSkyline(stage);
    if (S.gantryGroup) { S.scene.remove(S.gantryGroup); disposeObj(S.gantryGroup); }
    S.gantryGroup = optimizeProp(makeGantryMesh(stage, mod));
    S.scene.add(S.gantryGroup);

    clearStageMaps();
    if (mod && typeof mod.buildLandmark === 'function' && Array.isArray(mod.landmarkPlacements)) {
      const THREE = window.THREE;
      // These landmarks are kilometres (or hundreds of metres) from
      // the mapped circuit; leave their arcade placements intact but do not
      // pretend they are roadside on the real layout. Geographic models
      // will use their actual coordinates in a future landmark pass.
      const distant={karachi:['teentalwar','frere','mazar'],islamabad:['faisal'],
        lahore:['minar','badshahi'],peshawar:['babkhyber'],quetta:['hanna','bolancrags','fort'],murree:['ridge']};
      for (const lp of mod.landmarkPlacements) {
        if(stage.layout==='authentic'&&(stage.region||distant[stage.id]?.includes(lp.id)))continue;
        try {
          const obj = mod.buildLandmark(THREE, lp.id, { THREE, seed: Math.round((lp.frac || 0) * 1000), placement: lp, stage });
          if (!obj) continue;
          const side = (lp.side === 'left' || lp.side === -1) ? -1 : 1;
          let offsetX;
          if (typeof lp.offsetX === 'number') offsetX = lp.offsetX;
          else if (typeof lp.lateralOffset === 'number') offsetX = side * Math.abs(lp.lateralOffset);
          else if (typeof lp.lateral === 'number') offsetX = side * Math.abs(lp.lateral);
          else if (typeof lp.offset === 'number') offsetX = side * Math.abs(lp.offset);
          else offsetX = side * 28;
          const scale = typeof lp.scale === 'number' ? lp.scale : 1;
          if (scale !== 1) obj.scale.set(scale, scale, scale);
          optimizeProp(obj);
          const _lmBox = new THREE.Box3().setFromObject(obj);
          const _lmSph = new THREE.Sphere();
          _lmBox.getBoundingSphere(_lmSph);
          const lmRadius = Math.max(12, (_lmSph.radius || 24) * 1.15);
          obj.visible = false;
          obj.userData.landmarkId = lp.id;
          S.scene.add(obj);
          S.landmarkPool.push({
            id: lp.id,
            frac: lp.frac || 0,
            side,
            offsetX,
            plannedOffsetX: offsetX,
            offsetY: typeof lp.offsetY === 'number' ? lp.offsetY : 0,
            yawOffset: typeof lp.yawOffset === 'number' ? lp.yawOffset : 0,
            radius: lmRadius,
            obj
          });
        } catch (err) {
          console.warn('[NFSThreeRace] buildLandmark failed:', lp.id, err);
        }
      }
    }

  }

  // Narrow road users need silhouettes matching their actual overtaking gaps.
  // Bake rigid coloured parts into a single draw per body, wheel or moving leg.
  function buildLocalTraffic(t) {
    const bike=t.kind==='motorbike', cart=t.kind==='cart';
    if(!bike && !cart) {
      const mini=t.kind==='minibus';
      const mesh=window.NFSCarModels.buildTrafficBox(t.color,mini?'bus':t.kind||'van',false);
      if(mini) {
        mesh.scale.set(.79,.76,.73);
        mesh.userData.wheelR=.365;
      }
      if(t.kind==='rickshaw') mesh.userData.wheelR=.22;
      return mesh;
    }
    const T=window.THREE, group=new T.Group();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.11});
    const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,10,7);
    const cylinder=new T.CylinderGeometry(1,1,1,8);
    const part=new T.Object3D(), tint=new T.Color(), v=new T.Vector3(), norm=new T.Matrix3();
    const up=new T.Vector3(0,1,0), dir=new T.Vector3();
    const points=[], normals=[], colours=[];
    const dark=0x221f25, steel=0xb7bfbd, skin=0xaa6d49, cream=0xe0d8c2;
    const paint=t.color||0xb83822, timber=0x784328;
    function add(geo,col,x,y,z,w,h,d) {
      part.position.set(x,y,z); part.scale.set(w,h,d); part.updateMatrix();
      norm.getNormalMatrix(part.matrix); tint.set(col);
      const {position,normal}=geo.attributes;
      for(const i of geo.index.array) {
        v.fromBufferAttribute(position,i).applyMatrix4(part.matrix);
        points.push(v.x,v.y,v.z);
        v.fromBufferAttribute(normal,i).applyNormalMatrix(norm);
        normals.push(v.x,v.y,v.z);
        colours.push(tint.r,tint.g,tint.b);
      }
      part.quaternion.identity();
    }
    function finish() {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
      points.length=normals.length=colours.length=0;
      const mesh=new T.Mesh(geo,material);
      mesh.receiveShadow=true; group.add(mesh);
      return mesh;
    }
    const box=(...args)=>add(cube,...args);
    const oval=(...args)=>add(sphere,...args);
    const rod=(col,r,x,y,z,a,b,c)=>{
      dir.set(a-x,b-y,c-z);
      const len=dir.length();
      part.quaternion.setFromUnitVectors(up,dir.normalize());
      add(cylinder,col,(x+a)/2,(y+b)/2,(z+c)/2,r,len,r);
    };
    const tyreR=bike ? .305:.39, tyre=new T.TorusGeometry(tyreR-.053,.053,7,20);
    const wheels=[], legs=[];
    for(const side of [-1,1]) {
      part.rotation.y=Math.PI*.5;
      add(tyre,dark,0,0,0,1,1,1);
      rod(steel,.069,-.085,0,0,.085,0,0);
      for(let j=0;j<7;j++) {
        const a=Math.PI*j/7, y=(tyreR-.05)*Math.cos(a), z=(tyreR-.05)*Math.sin(a);
        rod(cart?timber:steel,cart ? .019:.008,0,-y,-z,0,y,z);
      }
      const wheel=finish();
      wheel.position.set(cart?side*.678:0,tyreR,cart?-.75:side*.628);
      wheels.push(wheel);
    }
    if(bike) {
      oval(paint,0,.704,.18,.158,.14,.311);
      box(dark,0,.717,-.32,.288,.112,.62);
      box(0x3d414b,0,.484,.08,.282,.256,.358);
      for(let j=0;j<5;j++) box(steel,0,.414+j*.038,.092,.292,.017,.36);
      rod(steel,.052,.186,.334,-.87,.186,.254,.105);
      box(0xf21b0d,0,.64,-.70,.19,.085,.065);
      box(cream,0,.531,-.684,.19,.108,.02);
      oval(0xffe7ab,0,.9,.609,.1,.09,.054);
      rod(steel,.024,-.328,.974,.425,.328,.974,.425);
      for(const s of [-1,1]) {
        rod(steel,.027,s*.085,.304,.628,s*.085,.963,.408);
        rod(dark,.028,s*.092,.304,-.628,s*.092,.34,.234);
        rod(steel,.024,s*.099,.304,-.628,s*.132,.66,-.453);
        oval(0xe58c24,s*.144,.61,-.664,.035,.036,.033);
        rod(steel,.01,s*.243,.978,.41,s*.31,1.15,.453);
        oval(dark,s*.31,1.15,.453,.056,.033,.012);
      }
    } else {
      box(timber,0,.49,-.84,1.25,.14,1.97);
      for(let j=0;j<3;j++) {
        box(paint,0,.63+j*.12,-1.804,1.26,.104,.061);
        for(const s of [-1,1]) box(paint,s*.61,.63+j*.12,-.84,.06,.104,1.93);
      }
      for(let i=-1;i<=1;i++) {
        box(0x38665a,.49*i,.73,-1.85,.059,.48,.045);
        box(0xe4b969,.49*i,.84,-1.875,.072,.077,.018);
        for(let j=0;j<2;j++) oval(j===1?cream:0x999d78,.351*i,.843+j*.15,-1.11,.244,.22,.549);
      }
      const hide=0x887365, shade=0x6a584e;
      oval(hide,0,.831,1.14,.243,.302,.604);
      oval(hide,0,.855,.79,.252,.295,.28);
      oval(shade,0,.852,1.54,.22,.28,.23);
      oval(0xa29180,0,.690,1.16,.208,.17,.46);
      rod(shade,.043,0,.963,.55,0,.60,.37);
      oval(shade,0,.56,.37,.048,.104,.065);
      rod(hide,.155,0,.878,1.483,0,1.324,1.685);
      oval(hide,0,1.318,1.799,.14,.154,.232);
      oval(0xc1ac93,0,1.203,1.993,.104,.096,.142);
      for(const s of [-1,1]) {
        rod(timber,.031,s*.346,.47,-.256,s*.282,.804,1.344);
        rod(dark,.023,s*.255,.805,1.32,s*.153,1.083,1.24);
        rod(dark,.008,s*.18,1.136,.421,s*.12,1.289,1.899);
        oval(dark,s*.113,1.351,1.874,.026,.027,.025);
        oval(hide,s*.076,1.507,1.679,.044,.158,.043);
      }
      box(timber,0,.645,-.198,.71,.212,.38);
      finish();
      for(const s of [-1,1]) {
        for(const front of [-1,1]) {
          // Separate upper and lower leg pieces permit knee flex and hoof lift.
          oval(hide,0,-.10,0,.095,.19,.091);
          rod(hide,.058,0,-.06,0,0,-.37,0);
          oval(shade,0,-.365,0,.055,.055,.055);
          const upper=finish();
          rod(hide,.038,0,0,0,0,-.355,0);
          oval(dark,0,-.36,.017,.055,.042,.071);
          const lower=finish();
          const x=s*.16,z=1.114+front*.366;
          upper.position.set(x,.715,z);lower.position.set(x,.345,z);
          const phase=(front===1?(s===-1?0:.5):(s===-1?.25:.75));
          legs.push({upper,lower,x,z,front,phase});
        }
      }
    }
    // Seated rider and driver with bent forearms, boots and headgear.
    const shirt=bike?0x48586a:cream, trousers=bike?0x273346:0xd3c7ac;
    const seat=bike?-.18:-.225;
    oval(shirt,0,1.048,seat+.052,.221,.342,.165);
    rod(skin,.069,0,1.299,seat+.098,0,1.401,seat+.098);
    oval(skin,0,1.459,seat+.098,.114,.141,.122);
    oval(bike?dark:0xd8c4a2,0,1.506,seat+.072,.144,.137,.153);
    if(bike) oval(0x39455b,0,1.458,seat+.189,.135,.071,.056);
    for(const s of [-1,1]) {
      rod(trousers,.097,s*.139,.779,seat,s*.194,.619,.175);
      rod(trousers,.073,s*.194,.619,.175,s*.209,.329,.028);
      oval(dark,s*.209,.309,.082,.073,.059,.129);
      rod(shirt,.074,s*.186,1.243,seat+.084,s*.261,1.017,.105);
      rod(shirt,.057,s*.261,1.017,.105,s*.242,.972,.397);
      oval(skin,s*.242,.972,.425,.058,.061,.063);
    }
    finish();
    group.userData={wheels,legs,wheelR:tyreR};
    for(const g of [cube,sphere,cylinder,tyre]) g.dispose();
    return group;
  }

  function sampleTrackPath(track, baseIdx, basePct) {
    if (track.route) return window.GTRouteGeometry.sample(track.route, baseIdx, basePct, BUF, LOOK_BEHIND);
    const N = track.N;
    const { xs, ys, zs, yaws, pitches, fwdX, fwdY, fwdZ } = BUF;
    const seg0 = track.segments[baseIdx];
    const seg1 = track.segments[(baseIdx + 1) % N];
    const baseY = seg0.y * (1 - basePct) + seg1.y * basePct;
    const elevation = ['murree','quetta','islamabad'].includes(S.stageObj.id) ? .055 : .027;
    const K_X = 0.048;
    const K_DX = 0.28;

    // Continuous piecewise-constant curvature integration from player's exact position s0 = baseIdx + basePct
    // where x(s0) = 0, dx(s0) = 0, y(s0) = 0, z(s0) = 0.
    let x = 0;
    let dx = 0;
    for (let n = 0; n < LOOK_AHEAD; n++) {
      const idx = (baseIdx + n) % N;
      const nextIdx = (baseIdx + n + 1) % N;
      const c = track.segments[idx].curve;
      const h = n === 0 ? (1 - basePct) : 1;
      x += K_X * (dx * h + 0.5 * K_DX * c * h * h);
      dx += K_DX * c * h;
      fwdX[n + 1] = -x;
      fwdY[n + 1] = (track.segments[nextIdx].y - baseY) * elevation;
      fwdZ[n + 1] = (n + 1 - basePct) * ROAD_SEG_LEN;
    }

    // Point k = 0 sits at segment baseIdx (h = -basePct behind s0).
    let bx = 0;
    let bdx = 0;
    {
      const c0 = seg0.curve;
      const h = -basePct;
      bx += K_X * (bdx * h + 0.5 * K_DX * c0 * h * h);
      bdx += K_DX * c0 * h;
    }
    fwdX[0] = -bx;
    fwdY[0] = (seg0.y - baseY) * elevation;
    fwdZ[0] = -basePct * ROAD_SEG_LEN;

    let minY = 0;
    for (let i = LOOK_BEHIND; i <= TOTAL_SEGS; i++) {
      const k = i - LOOK_BEHIND;
      xs[i] = fwdX[k];
      ys[i] = fwdY[k];
      zs[i] = fwdZ[k];
      if (ys[i] < minY) minY = ys[i];
    }

    // True backward integration along the actual preceding track segments.
    let rx = bx;
    let rdx = bdx;
    for (let k = -1; k >= -LOOK_BEHIND; k--) {
      const idx = ((baseIdx + k) % N + N) % N;
      const c = track.segments[idx].curve;
      const h = -1;
      rx += K_X * (rdx * h + 0.5 * K_DX * c * h * h);
      rdx += K_DX * c * h;
      const i = k + LOOK_BEHIND;
      xs[i] = -rx;
      ys[i] = (track.segments[idx].y - baseY) * elevation;
      zs[i] = (k - basePct) * ROAD_SEG_LEN;
      if (ys[i] < minY) minY = ys[i];
    }

    for (let i = 0; i <= TOTAL_SEGS; i++) {
      const a = Math.max(0, i - 1), b = Math.min(TOTAL_SEGS, i + 1);
      const dz = Math.max(0.001, zs[b] - zs[a]);
      yaws[i] = Math.atan2(xs[b] - xs[a], dz);
      pitches[i] = -Math.atan2(ys[b] - ys[a], dz);
    }
    return minY;
  }

  function updateRibbons(baseIdx,track) {
    const { xs, ys, zs } = BUF;
    const rPos = S.roadGeo.attributes.position.array;
    const rNorm = S.roadGeo.attributes.normal.array;
    const rUv = S.roadGeo.attributes.uv.array;
    const lPos = S.leftRumbleGeo.attributes.position.array;
    const rMPos = S.rightRumbleGeo.attributes.position.array;
    const lUv = S.leftRumbleGeo.attributes.uv.array;
    const rMUv = S.rightRumbleGeo.attributes.uv.array;
    const rumbleW = 0.38;
    const bermW = 2.25;
    const lbPos = S.leftBermGeo ? S.leftBermGeo.attributes.position.array : null;
    const rbPos = S.rightBermGeo ? S.rightBermGeo.attributes.position.array : null;
    const lbUv = S.leftBermGeo ? S.leftBermGeo.attributes.uv.array : null;
    const rbUv = S.rightBermGeo ? S.rightBermGeo.attributes.uv.array : null;
    const route=track?.route, real=route?.layout==='authentic';
    const land=real?window.GTTerrain?.surface(S.scene,route):null;
    // The station mask changes only when crossing a segment, not each frame.
    // The same surveyed predicate supplies the adjacent district curb color.
    if(S.ruralEdgeAtlas&&(S.ruralEdgeRoute!==route||S.ruralEdgeBase!==baseIdx)){
      const a=S.leftRumbleGeo.attributes.gtEdgeStyle,b=S.rightRumbleGeo.attributes.gtEdgeStyle;
      for(let i=0;i<=TOTAL_SEGS;i++){
        const rural=window.Districts?.ruralRoadEdge(S.stageKey,route,baseIdx+i-LOOK_BEHIND)?1:0;
        a.array[i*2]=a.array[i*2+1]=b.array[i*2]=b.array[i*2+1]=rural;
      }
      a.needsUpdate=b.needsUpdate=true;S.ruralEdgeRoute=route;S.ruralEdgeBase=baseIdx;
    }
    const strips = lbPos && rbPos ? [rPos,lPos,rMPos,lbPos,rbPos] : [rPos,lPos,rMPos];

    for (let i = 0; i <= TOTAL_SEGS; i++) {
      const cx = xs[i], cy = ys[i], cz = zs[i];
      // Lock texture V coordinate to integer world segment index matching this vertex's position
      const worldSeg = baseIdx + (i - LOOK_BEHIND);
      const v = worldSeg * 0.125;
      rPos[i * 6 + 0] = cx - ROAD_HALF_W; rPos[i * 6 + 1] = cy; rPos[i * 6 + 2] = cz;
      rPos[i * 6 + 3] = cx + ROAD_HALF_W; rPos[i * 6 + 4] = cy; rPos[i * 6 + 5] = cz;
      rUv[i * 4 + 0] = 0; rUv[i * 4 + 1] = v;
      rUv[i * 4 + 2] = 1; rUv[i * 4 + 3] = v;

      const sin = Math.sin(BUF.yaws[i]), cos = Math.cos(BUF.yaws[i]);
      const ny = Math.cos(BUF.pitches[i]), nz = Math.sin(BUF.pitches[i]);
      for (let j=i*6; j<=i*6+3; j+=3) {
        rNorm[j]=sin*nz; rNorm[j+1]=ny; rNorm[j+2]=cos*nz;
      }

      lPos[i * 6 + 0] = cx - ROAD_HALF_W - rumbleW; lPos[i * 6 + 1] = cy + 0.028; lPos[i * 6 + 2] = cz;
      lPos[i * 6 + 3] = cx - ROAD_HALF_W;           lPos[i * 6 + 4] = cy + 0.028; lPos[i * 6 + 5] = cz;
      rMPos[i * 6 + 0] = cx + ROAD_HALF_W;           rMPos[i * 6 + 1] = cy + 0.028; rMPos[i * 6 + 2] = cz;
      rMPos[i * 6 + 3] = cx + ROAD_HALF_W + rumbleW; rMPos[i * 6 + 4] = cy + 0.028; rMPos[i * 6 + 5] = cz;

      lUv[i * 4 + 0] = 0; lUv[i * 4 + 1] = worldSeg * 0.35;
      lUv[i * 4 + 2] = 1; lUv[i * 4 + 3] = worldSeg * 0.35;
      rMUv[i * 4 + 0] = 0; rMUv[i * 4 + 1] = worldSeg * 0.35;
      rMUv[i * 4 + 2] = 1; rMUv[i * 4 + 3] = worldSeg * 0.35;

      // Grounded shoulder berm apron sloping gently from curb down into terrain
      if (lbPos && rbPos) {
        const innerX = ROAD_HALF_W + rumbleW;
        const outerX = innerX + bermW;
        let leftY=-.14,rightY=-.14;
        if(real){
          const j=((baseIdx+i-LOOK_BEHIND)%route.N+route.N)%route.N, a=route.heading[j];
          const c=Math.cos(a),s=Math.sin(a);
          const apron=off=>{
            const h=land?.(-route.east[j]+c*off,route.north[j]+s*off)?.y;
            return Math.max(-12,Math.min(-.14,Number.isFinite(h)?h-route.elevation[j]-.12:-2.6));
          };
          leftY=apron(-outerX);rightY=apron(outerX);
        }
        lbPos[i * 6 + 0] = cx - outerX; lbPos[i * 6 + 1] = cy + leftY;  lbPos[i * 6 + 2] = cz;
        lbPos[i * 6 + 3] = cx - innerX; lbPos[i * 6 + 4] = cy + 0.015; lbPos[i * 6 + 5] = cz;
        rbPos[i * 6 + 0] = cx + innerX; rbPos[i * 6 + 1] = cy + 0.015; rbPos[i * 6 + 2] = cz;
        rbPos[i * 6 + 3] = cx + outerX; rbPos[i * 6 + 4] = cy + rightY;  rbPos[i * 6 + 5] = cz;
        lbUv[i * 4 + 0] = 1; lbUv[i * 4 + 1] = worldSeg * 0.25;
        lbUv[i * 4 + 2] = 0; lbUv[i * 4 + 3] = worldSeg * 0.25;
        rbUv[i * 4 + 0] = 0; rbUv[i * 4 + 1] = worldSeg * 0.25;
        rbUv[i * 4 + 2] = 1; rbUv[i * 4 + 3] = worldSeg * 0.25;
      }
      // Cross-sections must remain perpendicular through bends and reversals.
      for (const strip of strips) {
        for (let j=i*6; j<=i*6+3; j+=3) {
          const lateral=strip[j]-cx;
          strip[j]=cx+cos*lateral;
          strip[j+2]=cz-sin*lateral;
        }
      }
    }
    window.GTRoadMarkings?.update(window.THREE,S.scene,track,rPos,baseIdx,LOOK_BEHIND);
    S.roadGeo.attributes.position.needsUpdate = true;
    S.roadGeo.attributes.normal.needsUpdate = true;
    S.roadGeo.attributes.uv.needsUpdate = true;
    S.leftRumbleGeo.attributes.position.needsUpdate = true;
    S.leftRumbleGeo.attributes.uv.needsUpdate = true;
    S.rightRumbleGeo.attributes.position.needsUpdate = true;
    S.rightRumbleGeo.attributes.uv.needsUpdate = true;
    if (lbPos && rbPos) {
      S.leftBermGeo.attributes.position.needsUpdate = true;
      S.leftBermGeo.attributes.uv.needsUpdate = true;
      S.rightBermGeo.attributes.position.needsUpdate = true;
      S.rightBermGeo.attributes.uv.needsUpdate = true;
    }
  }

  // Honour either the game accessibility toggle or the OS preference.
  const motionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduceRaceMotion=()=>!!window.NFSPlatform?.reducedMotion||!!motionPreference?.matches;

  function renderOverlay(race, camMode, now, W, H) {
    const ctx = S.overlayCtx;
    if (!ctx) return;
    const p = race.player, stage = race.stage;
    const topSpd = Math.max(95, (p.eff || p.car || {}).topSpeed || 180);
    const spdFrac = (p.speed || 0) / topSpd;
    const reduced = reduceRaceMotion();
    const fx=S.actionFx||{};
    const hasSpeedFx = !reduced && (fx.boost>.12 || fx.flow>.45 || fx.zone>.08);
    const hasDraft = !reduced && (p.draftCharge || 0) > 0.12 && !p.nitroActive && (fx.impact||0)<.15 && (fx.brake||0)<.3;
    const hasSparks = race.sparks && race.sparks.length > 0;
    const hasPips = S.rivalPips && S.rivalPips.length > 0;
    const hasCritDmg = (p.damage || 0) >= 3.6 && (p.wreckTimer || 0) <= 0;
    const hasRainGlass = camMode === 'hood' && (S.lastRainAmt > 0.08 || (stage && stage.weather === 'rain'));
    const hasSunFlare = !!(S.sunScreen && S.sunScreen.alpha > 0.02);
    const hasActionFx=!reduced && (fx.impact>.06 || fx.flow>.35 || fx.slip>.25 || fx.zone>.08);
    const hasFx = hasActionFx || hasSpeedFx || hasDraft || hasSparks || hasPips || hasCritDmg || hasRainGlass || hasSunFlare;

    if (S.lastCamMode === 'hood' && camMode !== 'hood') {
      if (typeof ctx.reset === 'function') ctx.reset();
      else { const cw = S.overlayCanvas.width; S.overlayCanvas.width = cw; }
    }
    S.lastCamMode = camMode;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);

    if (!hasFx) {
      if (S.overlayCanvas) S.overlayCanvas.style.display = 'none';
      return;
    }
    if (S.overlayCanvas) S.overlayCanvas.style.display = 'block';

    if (camMode === 'hood') {
      // The 3D car/interior now supplies the bonnet and dashboard. Rain remains an eye-level effect.
      const raining = stage.weather === 'rain' || S.lastRainAmt > 0.2;
      const wipeCycle = raining ? (S.cabinWipe||0) : 0;
      if (raining) {
        // Noticeable diagonal windshield raindrop streaks + clinging beads + wiper-swept trail
        const rainStrength = Math.max(stage.weather === 'rain' ? 0.85 : 0.4, S.lastRainAmt);
        const dropCount = PERF.tier === 'low' ? 28 : PERF.tier === 'med' ? 52 : 76;
        const speedMul = 0.45 + spdFrac * 1.25;
        ctx.save();
        // Faint translucent wet-glass sheen along outer top corners
        const wg = ctx.createRadialGradient(W * 0.5, H * 0.86, H * 0.22, W * 0.5, H * 0.52, Math.max(W, H) * 0.72);
        wg.addColorStop(0, 'rgba(180,215,245,0)');
        wg.addColorStop(1, `rgba(145,188,225,${(0.11 * rainStrength).toFixed(3)})`);
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, W, H);
        // Diagonal streaks sweeping outward/downward across the windshield
        for (let i = 0; i < dropCount; i++) {
          const sx0 = seeded01(i, 101);
          const sy0 = (seeded01(i, 107) + (now * 0.00028 * (0.65 + (i % 5) * 0.16) * speedMul)) % 1;
          const dx = sx0 * W;
          const dy = sy0 * H * 0.88;
          // Softly clear drops inside the swept lower-center wiper zone
          const wx = (dx - W * 0.5) / (W * 0.40);
          const wy = (dy - H * 0.90) / (H * 0.48);
          const distW = Math.hypot(wx, wy);
          const sweptFade = distW < 0.90 && dy > H * 0.40 ? 0.24 + wipeCycle * 0.30 : 1.0;
          const len = (20 + (i % 5) * 9) * (0.65 + spdFrac * 0.85);
          const slant = -10 + (sx0 - 0.5) * 28 * (0.5 + spdFrac * 0.7);
          ctx.globalAlpha = rainStrength * (0.34 + (i % 3) * 0.14) * sweptFade;
          ctx.strokeStyle = 'rgba(220,242,255,0.92)';
          ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dx, dy);
          ctx.lineTo(dx + slant, dy + len);
          ctx.stroke();
          // Crisp gleaming water droplet head
          ctx.fillStyle = 'rgba(242,252,255,0.88)';
          ctx.beginPath();
          ctx.arc(dx + slant, dy + len, i % 4 === 0 ? 2.6 : 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        // Clinging windshield beads along upper glass & side edges
        const beadCount = PERF.tier === 'low' ? 10 : 18;
        for (let i = 0; i < beadCount; i++) {
          const edge = i % 2 === 0 ? seeded01(i, 211) * 0.22 : 1 - seeded01(i, 223) * 0.22;
          const bx = edge * W;
          const by = (seeded01(i, 227) * 0.72 + ((now * 0.00004) % 0.18)) * H;
          const r = 2.0 + (i % 3) * 1.4;
          ctx.globalAlpha = rainStrength * 0.46;
          ctx.fillStyle = 'rgba(215,240,255,0.65)';
          ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.32, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      // Physical windshield wiper blades and original model pillars render
      // in the 3D scene. No screen-fixed fake blades or cabin frame.
    }

    // Subtle golden sun flare / glow halo + 2 soft lens ghosts (skips behind hills, fades at dusk/night)
    if (hasSunFlare) {
      const sf = S.sunScreen;
      const sa = sf.alpha;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const rMain = Math.min(W, H) * 0.28;
      const sg = ctx.createRadialGradient(sf.x, sf.y, 2, sf.x, sf.y, rMain);
      sg.addColorStop(0.0, `rgba(255,244,210,${(0.36 * sa).toFixed(3)})`);
      sg.addColorStop(0.28, `rgba(255,198,118,${(0.18 * sa).toFixed(3)})`);
      sg.addColorStop(0.65, `rgba(255,148,72,${(0.06 * sa).toFixed(3)})`);
      sg.addColorStop(1.0, 'rgba(255,120,40,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sf.x, sf.y, rMain, 0, Math.PI * 2); ctx.fill();
      // Subtle horizontal anamorphic streak
      const ag = ctx.createLinearGradient(sf.x - rMain * 1.15, sf.y, sf.x + rMain * 1.15, sf.y);
      ag.addColorStop(0.0, 'rgba(255,220,160,0)');
      ag.addColorStop(0.5, `rgba(255,232,184,${(0.14 * sa).toFixed(3)})`);
      ag.addColorStop(1.0, 'rgba(255,220,160,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(sf.x - rMain * 1.15, sf.y - 3, rMain * 2.3, 6);
      // 2 delicate axis lens ghosts toward screen center
      const cx = W * 0.5, cy = H * 0.5;
      const vx = cx - sf.x, vy = cy - sf.y;
      for (const [t, rad, col] of [[0.55, 16, 'rgba(255,212,148,'], [1.18, 28, 'rgba(180,224,255,']]) {
        const gx = sf.x + vx * t, gy = sf.y + vy * t;
        const gg = ctx.createRadialGradient(gx, gy, 1, gx, gy, rad);
        gg.addColorStop(0, col + (0.12 * sa).toFixed(3) + ')');
        gg.addColorStop(1, col + '0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(gx, gy, rad, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    if(hasSpeedFx){
      // In-the-zone peripheral wind cues, not lines through the central road
      // or car. Low-tier fallback is just a few Canvas2D strokes, no RT/pass.
      const low=PERF.tier==='low',cockpit=camMode==='hood';
      const amount=Math.min(1,Math.max(0,(fx.flow||0)*.48+(fx.zone||0)*.70+(fx.boost||0)*.38-.16))
        *(1-.8*Math.max(fx.brake||0,fx.impact||0));
      if(amount>.015){
        ctx.save();
        ctx.strokeStyle='rgba(204,231,247,1)';
        const count=low?8:12;
        for(let i=0;i<count;i++){
          const sign=i%2===0?-1:1, phase=(now*.0026+i*.371)%1;
          const side=.34+phase*.18, x=W*(.5+sign*side);
          const y=H*(.24+((i*.381966)%1)*(cockpit?.48:.52));
          const stretch=Math.min(W*.14,20+amount*W*.048)*(1+phase*.45);
          ctx.globalAlpha=amount*(low?.18:.10)*(1-phase*.78);
          ctx.lineWidth=.9+amount*.65;
          ctx.beginPath();ctx.moveTo(x,y);
          ctx.lineTo(x+sign*stretch,y+(y-H*.55)*.16);ctx.stroke();
        }
        ctx.restore();
      }
    }
    if(hasActionFx){
      // One edge envelope: warm contact transient, cool flow/drift. No flash
      // over the centre or extra camera shake when these overlap.
      const impact=fx.impact||0;
      const flow=((fx.flow||0)*.047+(fx.zone||0)*.075+(fx.slip||0)*.019)*(1-.7*Math.max(fx.brake||0,impact));
      const edge=Math.min(.15,Math.max(impact*.13,flow));
      const vg=ctx.createLinearGradient(0,0,W,0), color=impact>.12?'255,156,100':'143,182,212';
      vg.addColorStop(0,`rgba(${color},${edge})`);vg.addColorStop(.22,`rgba(${color},0)`);
      vg.addColorStop(.78,`rgba(${color},0)`);vg.addColorStop(1,`rgba(${color},${edge})`);
      ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
    }
    // Slipstream drafting wind ribbons converging toward car nose
    if (hasDraft) {
      const da = Math.min(1, p.draftCharge / 0.8)*.72;
      ctx.save();
      ctx.strokeStyle = `rgba(110,232,255,${0.28 + da * 0.42})`;
      ctx.lineWidth = 1.6 + da * 1.4;
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const ph = ((now * 0.0045 + i * 0.31) % 1);
        const y0 = H * (0.48 + ph * 0.28);
        const x0 = W * 0.5 + side * (W * 0.02 + ph * W * 0.09);
        ctx.globalAlpha = (1 - ph) * (0.35 + da * 0.45);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + side * 18, y0 + 28); ctx.stroke();
      }
      ctx.restore();
    }
    // Critical damage pulsing red edge vignette (4+/5 hits)
    if (hasCritDmg) {
      const pulse = reduced ? .12 : 0.135 + Math.sin(now * 0.004) * 0.035;
      const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.28, W * 0.5, H * 0.5, Math.max(W, H) * 0.68);
      vg.addColorStop(0, 'rgba(255,30,45,0)');
      vg.addColorStop(1, `rgba(255,30,45,${pulse.toFixed(3)})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    // Small, unboxed text above nearby cars. Never shift tags up across
    // scenery or stack them in the driver's sightline; simply skip overlaps.
    if (hasPips) {
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 2.4;
      const placed = [], seat = camMode === 'hood', compact = W < 700;
      const nameFont = '600 ' + (seat || compact ? 10 : 11) + 'px "Segoe UI",system-ui,sans-serif';
      const modelFont = '600 9px "Segoe UI",system-ui,sans-serif';
      const limit = seat || compact ? 1 : 2;
      for (const pip of S.rivalPips) {
        if (placed.length >= limit) break;
        const first = (pip.name || '').trim().split(/\s+/)[0].slice(0,14);
        const txt = pip.ghost ? 'GHOST' : `#${pip.pos} ${first}`;
        const model = pip.ghost ? '' : pip.model;
        ctx.font = nameFont;
        const nw = ctx.measureText(txt).width;
        ctx.font = modelFont;
        const mw = ctx.measureText(model).width;
        const tw = Math.max(nw, mw) + 5;
        const th = model ? 22 : 12;
        const px = pip.x, py = pip.y - th / 2 - 3;
        if (px - tw/2 < 8 || px + tw/2 > W - 8 || py - th/2 < 56 || py + th/2 > H - 40) continue;
        if (placed.some(q => Math.abs(q.x-px) < (q.w+tw)/2+6 && Math.abs(q.y-py)<(q.h+th)/2+5)) continue;
        placed.push({x:px,y:py,w:tw,h:th});
        ctx.globalAlpha = pip.alpha;
        ctx.strokeStyle = 'rgba(8,13,20,.9)';
        ctx.font = nameFont;
        ctx.fillStyle = pip.ghost ? '#a9edf4' : '#f5eee0';
        const ny = py - (model ? 5 : 0);
        ctx.strokeText(txt,px,ny); ctx.fillText(txt,px,ny);
        if (model) {
          ctx.font = modelFont; ctx.fillStyle = '#e8c68e';
          ctx.strokeText(model,px,py+6); ctx.fillText(model,px,py+6);
        }
      }
      ctx.restore();
    }
    if (race.sparks && race.sparks.length) {
      ctx.save();
      for (const sp of race.sparks) {
        ctx.globalAlpha = Math.max(0, Math.min(1, sp.life));
        ctx.strokeStyle = sp.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x - sp.vx * 0.032, sp.y - sp.vy * 0.032); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // One depth silhouette per distant racer. The detailed GLBs still draw in
  // the main pass, while bolts, interiors and wheel spokes no longer submit
  // hundreds of separate shadow draws. Keep full shadows on nearby High cars.
  const shadowParts = new WeakMap();
  function updateFieldShadows(race) {
    const T=window.THREE;
    if(!S.fieldShadow) {
      const profile=[[-.49,.13],[-.49,.47],[-.30,.57],[-.16,.92],
        [.10,.92],[.28,.56],[.49,.45],[.49,.13]];
      const coords=[],indices=[];
      for(const side of [-1,1]) for(const [z,y] of profile)
        coords.push(side*(y>.8?.37:.46),y,z);
      const n=profile.length;
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        indices.push(i,j,i+n,i+n,j,j+n);
        if(i>0 && i<n-1)indices.push(0,i+1,i,n,n+i,n+i+1);
      }
      const hull=new T.BufferGeometry();
      hull.setAttribute('position',new T.Float32BufferAttribute(coords,3));
      hull.setIndex(indices);
      const mat=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide});
      const batch=S.fieldShadow=new T.InstancedMesh(hull,mat,16);
      batch.name='Grid shadow silhouettes';
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.frustumCulled=false;
      batch.castShadow=true;
      batch.userData.transform=new T.Object3D();
      S.scene.add(batch);
    }
    const batch=S.fieldShadow, t=batch.userData.transform;
    batch.count=0;
    for(let i=0;i<race.rivals.length;i++) {
      const r=race.rivals[i], car=S.rivalPool[i]?.mesh;
      if(!car?.visible || r.ghost)continue;
      const dist=car.position.length();
      const detailed=PERF.tier==='high' && dist<12;
      let parts=shadowParts.get(car);
      if(!parts) {
        parts=[];
        car.traverse(m=>{if(m.isMesh && m.castShadow) parts.push(m);});
        shadowParts.set(car,parts);
      }
      if(parts.length && parts[0].castShadow!==detailed)
        for(const part of parts)part.castShadow=detailed;
      if(detailed || dist>48 || PERF.tier==='low' || batch.count>=16)continue;
      const [len,width,height]=r.car.dims || [4,1.68,1.43];
      t.position.copy(car.position);
      t.quaternion.copy(car.quaternion);
      t.scale.set(width,height,len);
      t.updateMatrix();
      batch.setMatrixAt(batch.count++,t.matrix);
    }
    batch.visible=batch.count>0;
    if(batch.visible)batch.instanceMatrix.needsUpdate=true;
  }

  function installDippedBeam(material) {
    material.onBeforeCompile=shader=>{
      shader.uniforms.gtLamp=S.beamParams;
      shader.vertexShader='varying vec2 gtLampPosition;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n gtLampPosition=position.xz;');
      shader.fragmentShader='varying vec2 gtLampPosition; uniform vec4 gtLamp;\n'+
        shader.fragmentShader.replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          // The road is in vehicle-relative metres. Positive X is the left
          // verge. Give that shoulder more throw than the oncoming side.
          vec2 vLamp=gtLampPosition-vec2(gtLamp.x,0.);
          vec2 dirLamp=vec2(gtLamp.y,sqrt(max(0.,1.-gtLamp.y*gtLamp.y)));
          float dLamp=dot(vLamp,dirLamp)-gtLamp.z;
          if(gtLamp.w>0.001 && dLamp>0. && dLamp<74.) {
            float crossLamp=dot(vLamp,vec2(dirLamp.y,-dirLamp.x));
            float shoulderLamp=smoothstep(-2.,4.,crossLamp);
            float spanLamp=0.64+0.176*dLamp;
            vec2 offsetLamp=(vec2(crossLamp)-vec2(.62+.052*dLamp,-.62-.022*dLamp))/spanLamp;
            vec2 coreLamp=exp2(-1.8*offsetLamp*offsetLamp);
            float vergeLamp=crossLamp/(1.24+.41*dLamp);
            float poolLamp=.61*(coreLamp.x+coreLamp.y)+.24*exp2(-2.3*vergeLamp*vergeLamp);
            float throwLamp=1.-smoothstep(24.+9.*shoulderLamp,53.+21.*shoulderLamp,dLamp);
            float coneLamp=smoothstep(.04,2.6,dLamp)*throwLamp*poolLamp;
            reflectedLight.directDiffuse+=vec3(1.,.835,.58)*diffuseColor.rgb*(coneLamp*gtLamp.w);
          }
        `);
    };
    material.customProgramCacheKey=()=> 'gt-dipped-lamps-1';
  }

  function installRumbleEdge(material,active) {
    installDippedBeam(material);
    if(!active)return;
    const lamp=material.onBeforeCompile;
    material.onBeforeCompile=shader=>{
      lamp(shader);
      shader.vertexShader='attribute float gtEdgeStyle; varying float gtEdgeArt;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n gtEdgeArt=gtEdgeStyle;');
      // Keep local ribbon UVs and the engine's native map/color-space logic.
      // Select atlas half per fragment; unlike linearly crossing atlas space,
      // this cannot stretch the two unrelated texture tiles through a seam.
      const chunk=window.THREE.ShaderChunk.map_fragment;
      const uv=chunk.includes('vMapUv')?'vMapUv':'vUv';
      const coord='vec2((1.5+125.0*clamp('+uv+'.x,0.,1.)+128.0*step(.5,gtEdgeArt))/256.0,'+uv+'.y)';
      shader.fragmentShader='varying float gtEdgeArt;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',chunk.replace('texture2D( map, '+uv+' )','texture2D( map, '+coord+' )'));
    };
    material.customProgramCacheKey=()=> 'gt-dipped-lamps-rural-edge-1';
  }

  function updateHeadlamps(p,lamps,x,grade) {
    const light=S.beamLight;
    const power=p.wreckTimer>0 ? 0 : lamps*lamps;
    const nose=(p.car.dims?.[0]||4.2)*.5;
    const angle=-(p.bodyYaw||0)*.45;
    const h=.62+Math.max(0,(p.car.dims?.[2]||1.4)-1.4)*.35;
    S.beamParams.value.set(x,Math.sin(angle),nose,power*3.5);
    // The high-tier lamp adds spill on traffic and roadside objects. Keep
    // its shader slot stable even at noon.
    light.visible=PERF.tier==='high';
    light.intensity=power*220;
    light.position.set(x+Math.sin(angle)*nose,h-nose*Math.tan(grade),nose+.14);
    light.target.position.set(x+Math.sin(angle)*27,-Math.tan(grade)*27+.18,27);
  }

  // Combine action responses without adding independent shakes/blur passes.
  // High speed gives flow; braking, wheel slip, potholes and impacts take
  // priority. The road centre and HUD remain stable.
  function actionFeedback(race,dt,top,reduced){
    const p=race.player;
    if(!S.actionFx||S.actionFx.owner!==p)S.actionFx={owner:p,flow:0,zone:0,brake:0,slip:0,boost:0,impact:0,rough:0};
    const f=S.actionFx, cl=v=>Math.max(0,Math.min(1,v));
    const active=!reduced&&!race.cameraShot&&!race.loading&&!race.attract&&race.state==='racing'&&race.countdown<=0;
    const spd=p.wreckTimer>0?0:cl((p.speed-42)/Math.max(65,top*.64)), impact=cl((race.shake||0)*1.18);
    const braking=p.braking?cl(p.speed/95):0;
    const sliding=cl((Math.abs(p.drift||0)-.15)*1.7+(p.skid||0)*.20);
    const boost=p.nitroActive?1:p.driftBoostTimer>0?.56:p.slingshotTimer>0?.56:0;
    const rough=Math.max(p.offroad?cl(p.speed/115)*.44:0,cl((p.potholeBounce||0)/6)*.8);
    const target={impact,rough,brake:braking*(1-impact),slip:sliding*(1-impact)*(.55+.45*spd),boost:boost*(1-impact)*(1-braking),flow:spd*(1-impact*.8)*(1-braking*.66)*(1-sliding*.38)};
    for(const key of Object.keys(target)){
      const v=active?target[key]:0;
      f[key]=reduced||race.cameraShot?0:f[key]+(v-f[key])*(1-Math.exp(-dt*(v>f[key]?key==='impact'?32:10:key==='impact'?15:5.5)));
    }
    f.zone=window.NFSThreePostFX?.advanceZone?.(f.zone,dt,{
      active,reduced,speed:p.wreckTimer>0?0:p.speed,topSpeed:top,
      action:{brake:braking,impact,slip:sliding}
    })||0;
    return f;
  }

  // Keep the chase rig in the road's moving frame. Bend preview is the slope
  // of two chords rather than a world-space heading (no jump across north).
  function updateCamera(race, mode, dt, now, pct, x, grade, top, reduced) {
    const p=race.player, camera=S.camera;
    const hood=mode==='hood', close=mode==='close';
    const length=p.car.dims?.[0] || 4.1, height=p.car.dims?.[2] || 1.45;
    const speed=Math.min(1.15, (p.speed || 0) / (.5*top+92));
    const extra=Math.max(0, height-1.43);
    const narrow=Math.max(0, 1-Math.min(1,camera.aspect));
    const reset=!S.rig || S.rig.owner!==p || S.rig.mode!==mode;
    if(reset) S.rig={owner:p,mode,x,pan:0,pitch:-grade,roll:0,surge:0,boost:0};
    const rig=S.rig, fx=actionFeedback(race,dt,top,reduced), k=1-Math.exp(-dt*8), slow=1-Math.exp(-dt*4.8);
    const boosted=p.nitroActive ? 1 : p.driftBoostTimer>0 ? .65 : p.slingshotTimer>0 ? .46 : 0;
    rig.boost+=((reduced?0:boosted)-rig.boost)*(1-Math.exp(-dt*(boosted?9:4)));
    // The camera lags longitudinal body load. A brake application closes
    // the chase gap and pitches a hood-mounted camera toward the road.
    const plunge = Math.min(.04,Math.max(-.04,p.squat || 0));
    rig.surge+=(plunge-rig.surge)*k;

    // Foreshorten the preview on switchbacks where the far chord folds back.
    const {xs,ys,zs}=BUF;
    const near=LOOK_BEHIND+5, far=LOOK_BEHIND+10+speed*4;
    const at=(a,u)=>{const j=Math.floor(u+pct); return a[j]+(a[j+1]-a[j])*(u+pct-j);};
    const zn=Math.max(6,at(zs,near)), zf=Math.max(10,at(zs,far));
    const bend=.64*at(xs,near)/zn+.36*at(xs,far)/zf;
    const slip=(p.wreckTimer>0 ? 0 : p.bodyYaw||0);
    const limit=(hood? .29:close? .20:.24)*(1-narrow*.55);
    const pan=Math.max(-limit,Math.min(limit,bend*(reduced? .39:.67)-slip*(hood? .12:.08)));
    const pitch=.67*at(ys,near)/zn+.33*at(ys,far)/zf;
    rig.pan+=(pan-rig.pan)*(reset?1:k);
    rig.pitch+=(pitch-rig.pitch)*(reset?1:k);
    rig.roll+=((reduced?0:-(p.lean||0)*(hood?.37:.14) - rig.pan*.025)-rig.roll)*k;
    rig.x+=(x-rig.x)*(1-Math.exp(-dt*(reduced?18:10)));

    const wreck=p.wreckTimer>0 && !reduced ? Math.min(1,Math.max(0,(1.6-p.wreckTimer)*2.5))*2.1 : 0;
    const travel=reduced?0:Math.min(speed,1);
    const pull=rig.boost*.5+rig.surge*(reduced?0:10);
    const gap=(close?4.48:6.95)+(length-4.1)*.55+extra*.88+narrow*2.2;
    const back=hood ? -.88 : gap+pull+wreck+travel*.44;
    const elevation=hood ? 1.22+extra*.38 : (close?1.87:2.78)+extra*.89+wreck*.24-travel*.18;
    const shake=dt>0 && !reduced ? Math.min(.092,fx.impact*.09+fx.rough*.024) : 0;
    const sx=Math.cos(now*.035)*shake*(.78-.30*fx.rough), sy=Math.sin(now*.051)*shake*(.66+.28*fx.rough);
    if(hood&&!race.cameraShot&&S.playerGroup&&window.GTDriverCockpit){
      const seat=window.GTDriverCockpit.cameraEye(S.playerGroup),eye=seat.eye,forward=seat.forward;
      // Camera rides the measured seat with body suspension; a steady gaze
      // anticipates bends rather than following every body roll/spin.
      const focus=26,nod=reduced?0:plunge*.55-fx.brake*.005;
      camera.position.copy(eye);camera.position.x+=sx*.19;camera.position.y+=sy*.18;
      const glance=window.GTDriverCockpit.advanceLook?.(race,dt)||0;
      const bearing=Math.atan2(forward.x,forward.z)+Math.max(-.13,Math.min(.13,rig.pan*.48))-glance;
      camera.lookAt(eye.x+Math.sin(bearing)*focus,eye.y+(rig.pitch*.72+forward.y*.28+nod-(seat.gaze??.124))*focus,eye.z+Math.cos(bearing)*focus);
      camera.rotateZ(rig.roll*.38);
      const vfov=Math.max(63,Math.min(85,2*Math.atan(Math.tan(102*Math.PI/360)/Math.max(.42,camera.aspect))*180/Math.PI));
      const target=Math.min(85,vfov+travel*3+rig.boost*1.8+fx.flow*.6);
      const next=reset?target:camera.fov+(target-camera.fov)*slow;
      if(camera.near!==.028||Math.abs(next-camera.fov)>.012){camera.near=.028;camera.fov=next;camera.updateProjectionMatrix();}
      return;
    }
    window.GTDriverCockpit?.leaveLook?.();
    if(camera.near!==.2){camera.near=.2;camera.updateProjectionMatrix();}
    const viewX=hood ? x : rig.x - rig.pan*back*.68;
    const rebound=reduced?0:plunge-rig.surge;
    const cy=elevation+back*Math.tan(grade)+sy+(p.bounce||0)*(hood? .015:.005)
      + (hood && !reduced ? plunge*1.2 : -rebound*1.6);
    // Keep camera inside the kerb when drifting around the outside of a bend.
    const kerb=at(xs,LOOK_BEHIND-back/ROAD_SEG_LEN);
    const cx=Math.max(kerb-7.6,Math.min(kerb+7.6,viewX))+sx;
    const focus=hood?26:close?16:20;
    const eye=hood ? .74 : (close? .62:.88)+extra*.4;
    camera.position.set(cx,cy,-back);
    const nod=reduced?0:(hood?plunge*.94:rebound*.26)-fx.brake*.008;
    camera.lookAt((hood?x:rig.x)+rig.pan*focus,eye+focus*(rig.pitch+nod),focus);
    camera.rotateZ(rig.roll);

    const target=(hood?69:close?59:57)+travel*(hood?8:7)+rig.boost*3.2+fx.flow*1.3-fx.brake*1.4+narrow*6;
    const next=reset?target:camera.fov+(target-camera.fov)*slow;
    if(Math.abs(next-camera.fov)>.012) {
      camera.fov=next;
      camera.updateProjectionMatrix();
    }
  }

  // Alpha atlas for the existing skid batch. Left half is a soft rounded
  // chassis footprint, right half is the tighter tyre contact. Trails sample
  // the fully opaque centre of the chassis tile.
  function contactMap(T) {
    const pixels=new Uint8Array(128*64*4).fill(255);
    for(let y=0;y<64;y++) for(let x=0;x<128;x++) {
      const u=((x%64)-31.5)/31, v=(y-31.5)/31;
      const r=x<64 ? Math.pow(u**6+v**6,1/6) : Math.sqrt(u*u+v*v);
      const t=Math.max(0,Math.min(1,(r-(x<64?.35:.16))/(x<64?.65:.84)));
      pixels[4*(y*128+x)+3]=Math.round(255*(1-t*t*(3-2*t)));
    }
    const tex=new T.DataTexture(pixels,128,64);
    tex.magFilter=tex.minFilter=T.LinearFilter;
    tex._nfsOwned=true;
    tex.needsUpdate=true;
    return tex;
  }

  // Project onto the road grade independently of body pitch, lean and
  // steering. This also follows spins and camera changes during replay.
  function contactPatches(batch,car,roadIndex,low) {
    if(!car?.visible || batch.count+5>batch.pos.count/4) return;
    const data=car.userData, origin=car.position, yaw=car.rotation.y;
    const distance=origin.distanceTo(S.camera.position);
    if(distance>=95) return;
    const i=Math.floor(roadIndex);
    const roadYaw=BUF.yaws[i]+(BUF.yaws[i+1]-BUF.yaws[i])*(roadIndex-i);
    const s=Math.sin(roadYaw), c=Math.cos(roadYaw);
    const opacity=Math.min(1,(95-distance)/28);
    const uv=batch.mesh.geometry.attributes.uv;
    function patch(x,z,w,d,angle,alpha,tile) {
      const a=Math.cos(angle), b=Math.sin(angle), start=batch.count++*4;
      for(let k=0;k<4;k++) {
        const u=k&1,v=k>>1;
        const dx=x+a*(u-.5)*w+b*(v-.5)*d, dz=z-b*(u-.5)*w+a*(v-.5)*d;
        const f=Math.max(0,Math.min(TOTAL_SEGS-.001,roadIndex+(s*dx+c*dz)/ROAD_SEG_LEN));
        const j=f|0, y=BUF.ys[j]+(BUF.ys[j+1]-BUF.ys[j])*(f-j);
        batch.pos.setXYZ(start+k,origin.x+dx,y+.018,origin.z+dz);
        batch.colour.setXYZW(start+k,0,0,0,alpha*opacity);
        uv.setXY(start+k,(tile+u)*.5,v);
      }
    }
    patch(0,0,data.width*1.76,data.len*1.32,yaw,.70,0);
    const near=Math.min(1,((low?22:40)-distance)/8);
    if(near<=0 || !data.wheels) return;
    const a=Math.cos(yaw), b=Math.sin(yaw);
    for(const wheel of data.wheels) {
      const p=wheel.userData.contact || wheel.position;
      const r=wheel.userData.radius || data.wheelR || .32;
      patch(a*p.x+b*p.z,a*p.z-b*p.x,r*2.20,r*3.18,yaw+wheel.rotation.y,.91*near,1);
    }
  }

  // Sample the rear axle in road coordinates so wakes stay at the shedding
  // point through turns, height changes, camera changes and the lap seam.
  // Smoke and spray share one transparent draw, tyre tracks use one more.
  function createTyreEffects(T) {
    function batch(name, count, map) {
      const geo=new T.BufferGeometry(), index=[];
      for(let j=0;j<count*4;j+=4) index.push(j,j+1,j+2,j+2,j+1,j+3);
      geo.setIndex(index);
      const pos=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
      const colour=new T.BufferAttribute(new Float32Array(count*16),4).setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position',pos);
      geo.setAttribute('color',colour);
      if(map) {
        const uv=new Float32Array(count*8);
        for(let i=0;i<count;i++) uv.set([0,0,1,0,0,1,1,1],i*8);
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      const material=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,
        depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
      const mesh=new T.Mesh(geo,material);
      mesh.name=name;
      mesh.frustumCulled=false;
      S.scene.add(mesh);
      return {mesh,pos,colour,count:0};
    }
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');
    for(let n=0;n<78;n++) {
      const a=n*2.4, r=seeded01(n,1)*44;
      const x=64+Math.cos(a)*r, y=64+Math.sin(a)*r;
      const grad=ctx.createRadialGradient(x,y,0,x,y,Math.min(63-r,10+seeded01(n,9)*30));
      grad.addColorStop(0,'rgba(255,255,255,.43)');
      grad.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=grad; ctx.fillRect(0,0,128,128);
    }
    const map=new T.CanvasTexture(canvas);
    map._nfsOwned=true;
    const wakes=batch('Wheel spray',272,map), marks=batch('Skid trails',128+16*5,contactMap(T));
    marks.mesh.geometry.attributes.uv.setUsage(T.DynamicDrawUsage);
    wakes.mesh.renderOrder=3;
    marks.mesh.renderOrder=1;
    return {wakes,marks,next:0,tick:0,links:new WeakMap(),pool:Array.from({length:256},()=>({life:0}))};
  }

  function updateTyreEffects(race,dt,segLen,pct,rain,braking,reduced) {
    const p=race.player, fx=S.tyreFX || (S.tyreFX=createTyreEffects(window.THREE));
    if(fx.owner!==p) {
      fx.owner=p; fx.tick=0;
      fx.links=new WeakMap();
      for(const particle of fx.pool) particle.life=0;
    }
    const {wakes,marks,pool,links}=fx;
    wakes.count=marks.count=0;
    const dampness=Math.min(1,Math.max(0,(rain-.08)*1.3));
    const low=PERF.tier==='low', period=low ? .068 : .034;
    const night=S.todState.nightFactor || 0;
    const interval=dt>0 && (fx.tick+=dt)>=period;
    if(interval) fx.tick%=period;
    const behind=LOOK_BEHIND+pct;
    const cos=Math.cos(S.rig.pan), sin=Math.sin(S.rig.pan);
    const wrap=race.track.length;
    // Store z in the game's longitudinal unit until projection.
    function emit(v,isPlayer) {
      if(v.finished||v.eliminated||v.ghost||v.respawnGhost>0) return;
      const speed=Math.max(0,v.speed||0);
      const lock=isPlayer?braking:v.braking;
      const skid=Math.min(1,Math.max(v.skid||0, Math.abs(v.drift||0)*.82,lock && speed>75 ? .27 : 0));
      const splash=Math.min(1,Math.max(0,(speed-12)/72))*(v.water ?? dampness);
      const dust=v.offroad && speed>25;
      const spin=v.wreckTimer>0;
      const smoke=spin || (isPlayer && v.damage>=3);
      if((speed<12||Math.max(skid,splash)<.04) && !dust && !smoke) {
        links.delete(v); return;
      }
      const separation=((v.z-p.z+wrap*1.5)%wrap-wrap*.5)/segLen;
      if(separation< -3 || separation>32) { links.delete(v); return; }
      const width=(v.car?.dims?.[1]||1.68)*.405, len=(v.car?.dims?.[0]||4.1)*.32;
      const angle=-(v.bodyYaw||0)*(isPlayer ? .45:.35);
      const cx=-v.x*ROAD_HALF_W*.9;
      const strength=Math.min(1,Math.max(skid,splash,dust ? .72:0));
      const previous=links.get(v);
      const stamp=skid>.14 && !dust && speed>16 && !spin;
      if(!stamp) links.delete(v);
      for(let j=0;j<(smoke?3:2);j++) {
        const engine=j===2, side=engine?0:j?1:-1;
        if(!engine && speed<12) continue;
        const offset=engine?len:-len;
        const n=fx.next++, particle=pool[n%pool.length];
        particle.x=cx+Math.sin(angle)*offset+side*width*Math.cos(angle);
        particle.z=v.z+(Math.cos(angle)*offset-side*width*Math.sin(angle))*segLen/ROAD_SEG_LEN;
        particle.life=1;
        particle.ttl=engine ? .93:splash>.05 ? .66:.58;
        particle.wind=side*(.52+seeded01(n,42)*1.34)+(seeded01(n,31)-.5)*1.26;
        particle.lift=(engine?2.5:splash>.05 ? .63:1.14)*(.62+seeded01(n,3)*.8);
        particle.base=engine ? .68:.11;
        particle.size=.26+seeded01(n,4)*.24;
        particle.r=engine ? .19:dust ? .54:.69;
        particle.g=engine ? .19:dust ? .34:.75;
        particle.b=engine ? .20:dust ? .18:.83;
        particle.opacity=(engine ? .3:strength*(splash>.06 ? .41:.47))*(low?1.3:1)*(reduced ? .55:1);
        particle.trail=null;
        if(stamp && !engine) {
          particle.trail=previous?.[j] || null;
          particle.dark=skid*(.62-.44*dampness);
          if(!j) links.set(v,[particle]);
          else links.get(v).push(particle);
        }
      }
    }
    if(interval) {
      emit(p,true);
      if(!low) for(const v of race.rivals) emit(v,false);
    }
    const {xs,ys,zs,yaws}=BUF;
    for(const a of pool) {
      if(a.life<=0) continue;
      a.life-=dt/a.ttl;
      const d=((a.z-p.z+wrap*1.5)%wrap-wrap*.5)/segLen;
      const f=behind+d;
      if(a.life<=0||f<0 || f>=TOTAL_SEGS) { a.life=0; continue; }
      const i=f|0,t=f-i;
      const angle=yaws[i]+(yaws[i+1]-yaws[i])*t;
      const c=Math.cos(angle),s=Math.sin(angle);
      a.px=xs[i]+(xs[i+1]-xs[i])*t+c*a.x;
      a.py=ys[i]+(ys[i+1]-ys[i])*t;
      a.pz=zs[i]+(zs[i+1]-zs[i])*t-s*a.x;
      const age=1-a.life, radius=a.size+age*1.36;
      const x=a.px+c*age*a.wind, y=a.py+a.base+age*a.lift, z=a.pz-s*age*a.wind;
      const delta=z-S.camera.position.z;
      if(delta<.55) continue;
      const j=wakes.count++*4;
      const l=.92-.58*night, alpha=a.opacity*a.life*a.life*Math.min(1,(delta-.55)*.48);
      for(let h=0;h<4;h++) {
        const u=(h&1)?radius:-radius;
        wakes.pos.setXYZ(j+h,x+u*cos,y+(h>=2 ? .8:-.6)*radius,z-u*sin);
        wakes.colour.setXYZW(j+h,a.r*l,a.g*l,a.b*l,alpha);
      }
    }
    for(const a of pool) {
      const b=a.trail;
      if(a.life<=0 || !b || b.life<=0 || marks.count>=128) continue;
      const dx=a.px-b.px, dz=a.pz-b.pz, len=Math.hypot(dx,dz);
      if(len<.025 || len>6.5) continue;
      const j=marks.count++*4;
      for(let h=0;h<4;h++) {
        const point=h>=2?a:b, side=(h&1) ? .112:-.112;
        marks.pos.setXYZ(j+h,point.px+dz*side/len,point.py+.016,point.pz-dx*side/len);
        marks.colour.setXYZW(j+h,.015,.013,.012,a.dark*Math.min(1,point.life*3));
        marks.mesh.geometry.attributes.uv.setXY(j+h,.25,.5);
      }
    }
    // A short jet along the exhaust axis, depth tested against the bumper.
    // Reuse the warmed spray atlas instead of rasterizing a new canvas
    // gradient on the first high-rpm shift. Radiance feeds the HDR pass.
    const data=S.playerGroup.userData;
    const outlets=data.exhaustOutlets || (data.exhaustLocal?[data.exhaustLocal]:[]);
    if (p.backfire>0 && outlets.length && S.playerGroup.visible) {
      const chassis=data.sprungBody || S.playerGroup;
      const energy=Math.min(1,p.backfire/.16);
      const pulse=.85+.15*Math.sin(race.time*117);
      // Each real opening gets its own jet. 256 wake particles + up to 16
      // exhaust quads share the existing batch, including the E46 quad pipes.
      for(const outlet of outlets) for(let n=0;n<4 && wakes.count<wakes.pos.count/4;n++) {
        const t=n/3, reach=.009+t*pulse*(.08+.34*energy);
        const tip=S.tmpVec.set(outlet[0],outlet[1]+.02*reach,outlet[2]-reach);
        chassis.localToWorld(tip);
        const radius=outlet[3]||.035;
        const size=(radius*.95+.018*energy)*(1+.35*t), j=wakes.count++*4;
        for(let k=0;k<4;k++) {
          const x=(k&1?size:-size);
          wakes.pos.setXYZ(j+k,tip.x+x*cos,tip.y+(k>=2?size:-size),tip.z-x*sin);
          wakes.colour.setXYZW(j+k,n===0?.65:4.2-2*t,n===0?1.55:1.45-t,n===0?3.8:.23-.2*t,energy*(1-.55*t));
        }
      }
    }
    contactPatches(marks,S.playerGroup,behind,low);
    for(let i=0;i<race.rivals.length;i++) {
      const r=race.rivals[i];
      if(r.ghost || r.eliminated || r.finished) continue;
      const d=((r.z-p.z+wrap*1.5)%wrap-wrap*.5)/segLen;
      if(d>=-LOOK_BEHIND && d<=42) contactPatches(marks,S.rivalPool[i].mesh,behind+d,low);
    }
    if(marks.count) marks.mesh.geometry.attributes.uv.needsUpdate=true;
    for(const group of [wakes,marks]) {
      group.mesh.visible=group.count>0;
      if(!group.count) continue;
      group.mesh.geometry.setDrawRange(0,group.count*6);
      group.pos.needsUpdate=group.colour.needsUpdate=true;
    }
  }

  // One analytic luminaire per car. Lit panels use the nearest working
  // fixture, without adding a point-light loop to every pixel of the city.
  // The view-to-body transform keeps rain and heater lines attached to the
  // glass as the chassis rolls and the replay camera moves around it.
  function mountFinish(car) {
    const T=window.THREE;
    if (!car.userData.isExternalGLB || PERF.tier==='low') return;
    const u=car.userData.finish={
      gtFixture:{value:new T.Vector4()}, gtLight:{value:new T.Vector4()},
      gtBody:{value:new T.Matrix4()}
    };
    const seen=new Set();
    function coat(m) {
      const tag=m?.userData?.gtFinish;
      if (!tag || seen.has(m) || !m.isMeshStandardMaterial) return;
      // The Cultus body and its glazing share a single masked material.
      // Retain that specific cabin mask and leave unknown custom shaders alone.
      const cabin=m.customProgramCacheKey()==='cultus-cabin';
      const previous=m.onBeforeCompile;
      if (!cabin && previous!==T.Material.prototype.onBeforeCompile) return;
      seen.add(m);
      const pane=tag==='glass';
      const matte=m.userData.gtPaintFinish==='matte',satin=m.userData.gtPaintFinish==='satin';
      m.customProgramCacheKey=()=>'gt-finish-2-'+tag+(cabin?'-cabin':'')+(matte?'-matte':satin?'-satin':'');
      m.onBeforeCompile=(shader,renderer)=>{
        if(cabin)previous.call(m,shader,renderer);
        const token=shader.fragmentShader.includes('#include <opaque_fragment>')?
          '#include <opaque_fragment>':'#include <output_fragment>';
        if (!shader.fragmentShader.includes(token))return;
        Object.assign(shader.uniforms,u);
        shader.fragmentShader='uniform vec4 gtFixture,gtLight; uniform mat4 gtBody;\n'+
          shader.fragmentShader.replace(token,`
          ${cabin?'vec3 gtCabinBase=outgoingLight;':''}
          vec3 shellP=(gtBody*vec4(-vViewPosition,1.)).xyz;
          vec3 shellV=normalize(vViewPosition);
          vec3 fixtureL=gtFixture.xyz+vViewPosition;
          float lampD2=max(dot(fixtureL,fixtureL),.1);
          fixtureL*=inversesqrt(lampD2);
          float lobe=clamp(dot(normal,normalize(shellV+fixtureL)),0.,1.);
          float nDotL=max(dot(normal,fixtureL),0.);
          float rim=1.-max(0.,dot(normal,shellV));
          // Glancing clearcoat and glass reflect the live sky/ground
          // boundary. Diffuse/matte finishes keep a broad muted shoulder.
          vec3 gtRay=reflect(-shellV,normal)*mat3(viewMatrix);
          float gtEdge=1.-smoothstep(.005,.19,abs(gtRay.y-.075));
          #if NUM_DIR_LIGHTS > 0
            vec3 gtKey=directionalLights[0].color;
            float gtFacing=max(dot(normal,directionalLights[0].direction),0.);
            float gtFresnel=.034+.72*pow(clamp(rim,0.,1.),4.);
            outgoingLight+=gtKey*vec3(.58,.74,.95)*gtEdge*gtFresnel*(.3+.7*gtFacing)*${pane?'.81':matte?'.045':satin?'.16':'.43'};
          #endif
          vec3 pool=gtLight.rgb*(gtFixture.w*61./(lampD2+12.));
          outgoingLight+=pool*nDotL*(diffuseColor.rgb*.89+(.27+rim*.5)*pow(lobe,24.)*${matte?'0.10':satin?'0.38':'1.'}+2.7*pow(lobe,175.)*${matte?'0.0':satin?'0.18':'1.'});
          ${pane?`
          // Backlight heating grid. Filter the spacing in screen space to
          // avoid shimmer when a rival recedes below a few pixels in height.
          float coil=shellP.y*23.;
          float span=max(fwidth(coil),.002);
          float lines=1.-smoothstep(.012,.012+span*.55,abs(fract(coil)-.5));
          float grid=lines*(1.-smoothstep(.48,1.,span))*smoothstep(.52,.85,-shellP.z);
          outgoingLight=mix(outgoingLight,vec3(.105,.052,.023),.19*grid);
          float sky=smoothstep(-.03,.62,gtRay.y);
          outgoingLight+=vec3(.038,.063,.093)*sky*(.35+rim*1.6);
          if(gtLight.w>.03) {
            vec2 paneUV=vec2(shellP.x+shellP.z,shellP.y)*vec2(38.,30.);
            vec2 cell=floor(paneUV);
            vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
            h+=dot(h,h.yzx+33.33);
            vec2 offset=fract((h.xx+h.yz)*h.zy);
            vec2 dr=fract(paneUV)-.5-(offset-.5)*.67;
            float radius=length(dr);
            float bead=(1.-smoothstep(.03,.065+.135*offset.x,radius))*(1.-smoothstep(.3,1.1,fwidth(paneUV.y)));
            outgoingLight+=gtLight.w*bead*(vec3(.12,.16,.19)+pool*.78)*smoothstep(-.06,.10,dr.y);
          }`:`
          // Dried road film along the sill, washed down by rain.
          float grit=(1.-smoothstep(.08,.46,shellP.y))*(1.-gtLight.w*.74);
          float arch=smoothstep(.58,1.25,abs(shellP.z));
          float fleck=sin(shellP.z*21.+shellP.y*37.)*sin(shellP.z*8.-shellP.x*14.);
          grit*=.83+.28*arch+.14*fleck;
          outgoingLight=mix(outgoingLight,vec3(.066,.054,.044)+outgoingLight*.48,grit*.37);
          `}
          ${cabin?'outgoingLight=mix(outgoingLight,gtCabinBase,smoothstep(-.004,.004,glass));':''}
          ${token}`);
      };
    }
    car.traverse(o=>{if(o.isMesh) Array.isArray(o.material)?o.material.forEach(coat):coat(o.material);});
  }

  function lightFinish(car,wet,night,cool) {
    const u=car?.userData.finish;
    if(!u || !car.visible)return;
    const body=car.userData.sprungBody||car;
    body.updateWorldMatrix(true,false);
    u.gtBody.value.copy(body.matrixWorld).invert().multiply(S.camera.matrixWorld);
    const lamp=u.gtFixture.value;
    lamp.set(0,0,0,0);
    u.gtLight.value.set(cool?.46:1,cool?.72:.51,cool?1:.18,wet);
    const brightness=Math.min(1,night*1.7+wet*.42);
    if (brightness<.04) return;
    let best=14*14;
    for (const m of S.visibleLamps) {
      if(!m.visible)continue;
      const x=m.position.x+1.15*Math.cos(m.rotation.y);
      const z=m.position.z-1.15*Math.sin(m.rotation.y);
      const d2=(car.position.x-x)**2+(car.position.z-z)**2;
      if (d2>=best) continue;
      best=d2;
      lamp.set(x,m.position.y+5.85,z,1).applyMatrix4(S.camera.matrixWorldInverse);
      lamp.w=brightness*Math.min(1,(196-d2)/122);
    }
  }

  // The GLB normalizer provides an independent axle frame shared by four
  // wheel pivots. Keep this frame road-aligned and rotate the sprung shell
  // around a point near the axle centres. All translations are in metres.
  function mountSuspension(root) {
    const data=root.userData;
    if (!data.isExternalGLB || data.wheels?.length!==4) return;
    const axle=data.wheels[0].parent;
    if (!axle || axle===root || !data.wheels.every(w=>w.parent===axle)) return;
    const body=new window.THREE.Group();
    body.name='Sprung body';
    root.attach(axle);
    // The GLB's axle frame may have a centering correction. The hub offsets
    // are rigid in that frame, so convert to car-local coordinates only once.
    for(const wheel of data.wheels) wheel.userData.contact=wheel.position.clone().applyMatrix4(axle.matrix);
    for (const part of root.children.slice()) {
      if (part!==axle && !data.headCones?.includes(part) && part.geometry?.type!=='PlaneGeometry') body.add(part);
    }
    root.add(body);
    data.sprungBody=body;
  }

  function wheelRate(wheel,v){
    const a=v.axles;
    const side=(wheel.userData.contact||wheel.position).x<0?1:0;
    return a?.tyres?.[(wheel.userData.front?0:2)+side]?.rate ??
      (wheel.userData.front?a?.frontRate:a?.rearRate) ?? 1;
  }
  function poseSuspension(root, v, grade) {
    const body=root.userData.sprungBody;
    const pitch=-(v.squat||0)*1.4, roll=-(v.lean||0)*.52;
    const lift=(v.bounce||0)*.015;
    if (!body) {
      root.rotation.x=grade+pitch;
      root.rotation.z=roll;
      root.position.y+=lift;
      return;
    }
    root.rotation.x=grade;
    root.rotation.z=0;
    const h=root.userData.wheelR || .32;
    body.rotation.set(pitch,0,roll,'XYZ');
    body.position.set(h*Math.sin(roll),lift+h*(1-Math.cos(pitch)*Math.cos(roll)),-h*Math.sin(pitch)*Math.cos(roll));
  }

  // Draw into a small scissored portion of the back buffer before the
  // main pass replaces it. Copy directly to the mirror without readPixels.
  function drawMirror(race,now,grade,warming){
    if(race.cameraShot || window.NFS_GAME?.save.settings.mirror===false)return;
    const out=document.getElementById('rearView');
    if(!out || out.dataset.fallback)return;
    const r=S.renderer, T=window.THREE, low=PERF.tier==='low';
    const interval=low?125:S.isMob?90:60;
    if(!warming && now>=S.lastMirror && now-S.lastMirror<interval)return;
    S.lastMirror=now;
    const cam=S.mirrorCam||(S.mirrorCam=new T.PerspectiveCamera(25,420/88,.18,64));
    const car=S.playerGroup, visible=car.visible;
    const w=Math.min(r.domElement.width,low?210:S.isMob?315:420);
    const h=Math.min(r.domElement.height,Math.round(w*88/420));
    const scale=r.getPixelRatio(), y=r.domElement.height-h;
    if(!w||!h)return;
    const background=S.scene.background;
    const shadow=r.shadowMap.autoUpdate;
    const prev=r.getViewport(S.mirrorViewport||=new T.Vector4());
    const clip=r.getScissor(S.mirrorClip||=new T.Vector4());
    const test=r.getScissorTest(),fog=S.scene.fog, density=fog?.density;
    const x=car.position.x,z=car.position.z,eye=car.position.y+Math.max(1.06,(car.userData.driver?.fit?.roof||1.48)-.10);
    cam.position.set(x,eye,z);
    cam.lookAt(x+Math.sin(car.rotation.y)*-5,eye-5*Math.tan(grade)-.42,z-5);
    try {
      car.visible=false;
      r.shadowMap.autoUpdate=false;
      if(fog?.isFogExp2){fog.density=Math.max(density,.032);S.scene.background=fog.color;}
      r.setViewport(0,0,w/scale,h/scale);
      r.setScissor(0,0,w/scale,h/scale);
      r.setScissorTest(true);
      r.render(S.scene,cam);
      const c=out.getContext('2d');
      c.save();
      c.setTransform(-1,0,0,1,out.width,0);
      c.drawImage(r.domElement,0,y,w,h,0,0,out.width,out.height);
      c.restore();
      window.GTDriverCockpit?.refreshMirror?.(car);
    } catch(e) {
      out.dataset.fallback='1';
      console.warn('Rear camera unavailable',e);
    } finally {
      r.setScissorTest(test);
      r.setScissor(clip);
      r.setViewport(prev);
      r.shadowMap.autoUpdate=shadow;
      if(fog?.isFogExp2)fog.density=density;
      S.scene.background=background;
      car.visible=visible;
    }
  }

  function render(race, camMode, braking, now, segLen, dt, paused, warmField = false) {
    if (!race || !ensureInit()) return false;
    const warming = warmField && race.loading;
    if (document.hidden) { PERF.lastT = 0; return true; } // pause rendering while tab hidden
    if (race.attract && S.attractMode) {
      if(PERF.tier!=='med')applyTier('med');
      PERF.lastT=0;
    } else if (window.NFSPlatform && typeof window.NFSPlatform.get === 'function') {
      const q = window.NFSPlatform.get('quality');
      PERF.manualHigh = q === 'high';
      if (q === 'low' || q === 'med' || q === 'high') {
        if (PERF.tier !== q) applyTier(q);
        PERF.resScale = 1;
        PERF.nextTier = null;
        PERF.manual = true;
      } else {
        if (PERF.manual) {
          applyTier(PERF.autoTier);
          PERF.lastT = PERF.fti = PERF.ftn = PERF.floorStrikes = 0;
          PERF.manual = false;
        }
        perfFrame(performance.now());
      }
    } else {
      perfFrame(performance.now());
    }
    if (race.loading || race.cameraShot) PERF.lastT=0;
    const stepDt = paused ? 0 : Math.min(0.05, Math.max(0.001, dt || 0.016));
    const track = race.track, p = race.player;
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const dpr = effectiveDpr(w, h);
    if (w !== S.lastW || h !== S.lastH || dpr !== S.lastDpr) {
      S.lastW = w; S.lastH = h; S.lastDpr = dpr;
      S.renderer.setPixelRatio(dpr);
      S.renderer.setSize(w, h, false);
      S.camera.aspect = w / h;
      S.camera.updateProjectionMatrix();
      S.overlayCanvas.width = w; S.overlayCanvas.height = h;
      S.overlayCtx._cssW = w; S.overlayCtx._cssH = h;
      if (S.postFx && PERF.tier !== 'low') S.postFx.resize(w, h, dpr);
    }

    applyStage(race.stage);

    const pVer = (window.NFSCarModels && window.NFSCarModels.getModelVersion) ? window.NFSCarModels.getModelVersion(p.car.id) : 0;
    const l=p.livery||{};
    const pKey = p.car.id + '|' + (p.color || '') + '|v' + pVer+'|'+(window.NFSCarModels.appearanceKey?.(l)||[l.bodyFinish,l.rimColor,l.rimFinish].join('/'));
    if (pKey !== S.playerKey) {
      if (S.playerGroup) { window.GTDriverCockpit?.setActive(S.playerGroup,false);S.scene.remove(S.playerGroup); disposeObj(S.playerGroup); }
      S.playerGroup = window.NFSCarModels.buildCar(p.car, p.color, { detail: 'race', isPlayer: true, projectedContact: true, livery:p.livery,driver:true });
      mountSuspension(S.playerGroup);
      mountFinish(S.playerGroup);
      window.GTDrivers?.install(S.playerGroup,p.car,p.driverProfile,p.livery,false);
      S.playerGroup.rotation.order = 'YXZ';
      S.playerGroup.traverse((o) => {
        if (o.isMesh && !o.isSkinnedMesh && !o.material?.transparent) o.castShadow = o.receiveShadow = true;
      });
      S.scene.add(S.playerGroup);
      S.playerKey = pKey;
    }

    const baseIdx = ((Math.floor(p.z / segLen) % track.N) + track.N) % track.N;
    const basePct = (((p.z % segLen) + segLen) % segLen) / segLen;
    // Continuous unwrapped distance so road/rumble/ground UVs never snap across the Start/Finish lap seam
    if (S.lastPz === null) {
      S.lastPz = p.z;
      S.totalZ = p.z;
    } else {
      let dpz = p.z - S.lastPz;
      if (dpz < -track.length * 0.5) dpz += track.length;
      else if (dpz > track.length * 0.5) dpz -= track.length;
      S.totalZ += dpz;
      S.lastPz = p.z;
    }
    const contBaseIdx = Math.round(S.totalZ / segLen - basePct);
    const minY = sampleTrackPath(track, baseIdx, basePct);
    updateRibbons(contBaseIdx,track);
    window.GTRuts?.update(window.THREE,S.roadMat,race,contBaseIdx,baseIdx);

    // Keep ground plane strictly beneath the lowest visible downhill segment & scroll texture locked to road!
    S.groundMesh.visible = track.route?.layout!=='authentic';
    S.groundMesh.position.y = Math.min(-0.6, minY - 0.5);
    if (S.groundMesh.material.map) {
      S.groundMesh.material.map.offset.y = -((S.totalZ / segLen) * ROAD_SEG_LEN / 18.75) % 1;
    }

    const targetPx = -p.x * ROAD_HALF_W * 0.90;
    const pWreckSpin = (p.wreckTimer || 0) > 0 ? (1.6 - p.wreckTimer) * 7.5 : 0;
    S.playerGroup.position.set(targetPx, 0, 0);
    S.playerGroup.rotation.y = -(p.bodyYaw || 0) * 0.45 + pWreckSpin;
    const grade = BUF.pitches[LOOK_BEHIND] * (1-basePct) + BUF.pitches[LOOK_BEHIND+1] * basePct;
    poseSuspension(S.playerGroup,p,grade);
    const seatView=camMode==='hood'&&!race.cameraShot;
    window.GTDriverCockpit?.setActive(S.playerGroup,seatView,p);
    window.GTDrivers?.update(S.playerGroup.userData.driver,p,stepDt,race.time,PERF.tier);
    const bm = S.playerGroup.userData.brakeMats;
    if (bm) for (const lens of bm) lens.emissiveIntensity = braking ? 3.4 : 0.48;
    const pBlink = (p.respawnGhost || 0) > 0 && Math.floor(race.time * 12) % 2 === 0;
    if(seatView)window.GTDriverCockpit?.updateGauges(S.playerGroup,p,race.time);
    S.playerGroup.visible = seatView || !pBlink;

    // Spin wheels proportionally to speed * dt!
    const wr = S.playerGroup.userData.wheelR || 0.33;
    const roll = ((p.speed || 0) / 3.6) * stepDt / Math.max(0.15, wr);
    if (S.playerGroup.userData.wheels) {
      for (const wg of S.playerGroup.userData.wheels) {
        wg.rotation.x += roll * wheelRate(wg,p);
        if (wg.userData.front) wg.rotation.y = -(p.steer || 0) * .34/(1+Math.pow(Math.max(0,p.speed/3.6)/12,1.28));
      }
    }

    const reduced = reduceRaceMotion();
    const pTopSpd = Math.max(95, (p.eff || p.car || {}).topSpeed || 180);
    updateCamera(race, camMode, stepDt, now, basePct, targetPx, grade, pTopSpd, reduced);
    if (race.cameraShot) {
      const shot=race.cameraShot;
      // In portrait the horizontal field narrows enough to clip even a
      // hatchback. Move the rig out, preserving the chosen focal length.
      const fit=1+Math.max(0,.78-S.camera.aspect)*.92;
      const reach=shot.radius*fit;
      const back=reach*Math.cos(shot.yaw);
      const cx=targetPx+Math.sin(shot.yaw)*reach;
      S.camera.position.set(Math.max(-7.3,Math.min(7.3,cx)),shot.lift+back*Math.tan(grade),-back);
      const pan=shot.attract?1.3:0;
      S.camera.lookAt(targetPx+Math.cos(shot.yaw)*pan,(p.car.dims?.[2]||1.4)*.53,-Math.sin(shot.yaw)*pan);
      S.camera.fov=shot.fov+Math.max(0,1-S.camera.aspect)*26;
      S.camera.updateProjectionMatrix();
    }
    S.camera.updateMatrixWorld();
    S.projScreenMat.multiplyMatrices(S.camera.projectionMatrix,S.camera.matrixWorldInverse);
    S.frustum.setFromProjectionMatrix(S.projScreenMat);

    // Anchor the skyline to geographic north even across lap boundaries.
    if (track.route) {
      S.skyYaw = track.route.heading[baseIdx] + basePct * track.route.turn[baseIdx];
    } else if (!paused) {
      const curCurve = track.segments[baseIdx].curve || 0;
      S.skyYaw = (S.skyYaw + curCurve * 0.075 * ((p.speed || 0) / 100) * stepDt) % (Math.PI * 2);
    }
    S.skyMesh.rotation.y = S.skyYaw + Math.PI;
    if (S.cityRing) {
      const ring=S.cityRing, route=track.route;
      ring.rotation.y=S.skyYaw;
      if (route) {
        const next=(baseIdx+1)%route.N;
        const e=route.east[baseIdx]*(1-basePct)+route.east[next]*basePct;
        const n=route.north[baseIdx]*(1-basePct)+route.north[next]*basePct;
        const c=Math.cos(S.skyYaw),s=Math.sin(S.skyYaw);
        ring.position.set(c*e-s*n,BUF.ys[LOOK_BEHIND]-route.elevation[baseIdx],-s*e-c*n);
        // Project the frustum once into map space and submit only the visible
        // silhouettes. The material is fully transparent beyond 890 m.
        ring.updateMatrix();
        const {bounds,bases,coastFade,matrices,colors,local,clip}=ring.userData.source;
        local.setFromProjectionMatrix(clip.multiplyMatrices(S.projScreenMat,ring.matrix));
        // Open-water sectors have no supporting land mesh across the seaward
        // side. Fade low-lying, distant silhouettes instead of deleting
        // mapped building footprints or hiding elevated hills.
        const frac=baseIdx/route.N,zone=getZoneForFrac(S.stageMod,frac);
        const wetZone=zone && ['clifton','dodarya','hanna-lake'].includes(zone.id);
        const openWater=wetZone?Math.min(1,(zone.endFrac-frac)*110):0;
        let count=0;
        for(let j=0;j<bounds.length;j++){
          const b=bounds[j];
          if(!local.intersectsSphere(b) || local.planes[5].distanceToPoint(b.center)>890+b.radius)continue;
          let fade=1;
          if(openWater>0 && bases[j]<route.elevation[baseIdx]+4){
            const x=c*(b.center.x+e)+s*(b.center.z-n);
            const z=-s*(b.center.x+e)+c*(b.center.z-n);
            const t=Math.max(0,Math.min(1,(x-108)/105));
            if(z>0)fade=1-openWater*t*t*(3-2*t);
          }
          if(fade<=.015)continue;
          coastFade.array[count]=fade;
          for(let t=0;t<16;t++)ring.instanceMatrix.array[count*16+t]=matrices[j*16+t];
          for(let t=0;t<3;t++)ring.instanceColor.array[count*3+t]=colors[j*3+t];
          count++;
        }
        ring.visible=!!count;
        ring.count=count;
        if(count){
          ring.instanceMatrix.needsUpdate=true;
          ring.instanceColor.needsUpdate=true;
          coastFade.needsUpdate=true;
        }
      }
    }

    const { xs, ys, zs, yaws, pitches } = BUF;
    function place(obj, i, offset, height=0, t=0) {
      const a = yaws[i] + (yaws[i+1]-yaws[i]) * t;
      obj.position.set(xs[i]+(xs[i+1]-xs[i])*t + Math.cos(a)*offset,
        ys[i]+(ys[i+1]-ys[i])*t + height,
        zs[i]+(zs[i+1]-zs[i])*t - Math.sin(a)*offset);
    }
    function space(ws, offset, radius) {
      const seg = track.segments[ws];
      return !seg.junctionGap && (offset>0 ? seg.clearanceLeft : seg.clearanceRight) >= Math.abs(offset)+radius;
    }
    window.GTIntersections?.update(S.scene, track, BUF, LOOK_BEHIND, baseIdx);
    const relDist = (zA, zB) => {
      let d = zA - zB;
      if (d > track.length / 2) d -= track.length;
      if (d < -track.length / 2) d += track.length;
      return d;
    };

    const project = (z, lateral) => {
      const f = LOOK_BEHIND + relDist(z, p.z) / segLen + basePct;
      if (f < 0 || f >= TOTAL_SEGS) return null;
      const i = Math.floor(f), t = f - i;
      const at = a => a[i] + (a[i+1] - a[i]) * t;
      const yaw = at(yaws), off = -lateral * ROAD_HALF_W;
      if (Math.abs(lateral)>1.1 && !space((baseIdx+i-LOOK_BEHIND+track.N)%track.N,off,.35)) return null;
      return { x: at(xs)+Math.cos(yaw)*off, y: at(ys)+0.14, z: at(zs)-Math.sin(yaw)*off, yaw, pitch: at(BUF.pitches) };
    };
    const lots=window.Districts?.update(window.THREE, S.scene, race, BUF, LOOK_BEHIND, baseIdx, PERF.tier, S.todState.nightFactor, project, S.smashedSet, warming?null:S.frustum, S.camera.position);
    // The same lots and junction openings that frame the route also break up
    // its early sound reflections. Screen right is negative scene X.
    if(lots && (S.lastAcousticSegment!==baseIdx || !race.acousticWalls)){
      S.lastAcousticSegment=baseIdx;
      let left=0,right=0;
      const shore=track.route?.layout!=='authentic' && ['clifton','dodarya','hanna-lake'].includes(S.currentZone?.id);
      for(let j=-12;j<=12;j+=6){
        const n=(Math.round(baseIdx/6)*6+j+track.N)%track.N;
        const seg=track.segments[n];
        for(let k=0;k<2;k++){
          if(seg.junctionGap & (k?1:2)) continue;
          const site=lots.sites[2*n+k];
          const wall=lots.open[2*n+k] ? .04 : /fern|garden|orchard|scrub/.test(site) ? .19 : .88;
          if(k)left+=wall;else right+=wall;
        }
      }
      race.acousticWalls=[shore ? .06:left*.2,right*.2];
    }
    window.GTRaceMarkers?.update(window.THREE, S.scene, race, BUF, baseIdx, LOOK_BEHIND);
    // Pedestrian spacing, walking speed and reaction distances are in scene metres.
    const metres = ROAD_SEG_LEN / segLen;
    if (warming) window.NFSPeopleModels?.warm?.(S.scene);
    window.StreetLife?.update(window.THREE, S.scene, {
      seed:race.seed, stage:race.stage, track: {length: track.length * metres, lots},
      player: {x:p.x*.9, z:p.z*metres, speed:p.speed}, rivals:race.rivals, metres, tier:PERF.tier
    }, now, (z,x)=>{
      const q=project(z/metres,x);
      if (!q) return null;
      // Keep close actors for shadows. Outside that zone skip off-camera
      // rig poses and instance writes, allowing room for carts and awnings.
      S.tmpSphere.center.set(q.x,q.y+1.6,q.z);
      S.tmpSphere.radius=6;
      return S.tmpSphere.center.lengthSq()<32*32 || S.frustum.intersectsSphere(S.tmpSphere) ? q : null;
    });

    // Start/finish gantry
    if (S.gantryGroup) {
      const gSeg = relDist(0, p.z) / segLen;
      const gBuf = LOOK_BEHIND + gSeg + basePct;
      if (gSeg > -0.7 && gBuf >= 1 && gBuf <= TOTAL_SEGS - 1) {
        const pi = Math.max(0, Math.min(TOTAL_SEGS - 1, Math.floor(gBuf)));
        const pf = gBuf - pi;
        S.gantryGroup.visible = true;
        S.gantryGroup.position.set(
          xs[pi] + (xs[pi + 1] - xs[pi]) * pf,
          ys[pi] + (ys[pi + 1] - ys[pi]) * pf,
          zs[pi] + (zs[pi + 1] - zs[pi]) * pf
        );
        S.gantryGroup.rotation.order='YXZ';
        S.gantryGroup.rotation.y = yaws[pi] + (yaws[pi + 1] - yaws[pi]) * pf;
        S.gantryGroup.rotation.x = pitches[pi] + (pitches[pi+1]-pitches[pi])*pf;
      } else {
        S.gantryGroup.visible = false;
      }
    }

    // Streetlamps, zone-aware roadside props & landmarks aligned to road curve yaw!
    if (S.stageMod) {
      if (S.lastTrackN && S.lastTrackN !== track.N) clearStageMaps(true);
      if (S.trimBucket !== (baseIdx >> 4)) {
        trimScenery(baseIdx, track.N);
        S.trimBucket = baseIdx >> 4;
      }
      // Hot-swap newly loaded Blender 4.5.10 LTS hero landmarks, buildings & lamps once per stage load
      if (S.envReady && window.NFSEnvModels && window.NFSEnvModels.getVersion) {
        const curEnvVer = window.NFSEnvModels.getVersion(S.stageKey);
        if (curEnvVer > 0 && curEnvVer !== S.envModelVer) {
          S.envModelVer = curEnvVer;
          for (const lm of S.landmarkPool) {
            if (lm.obj && lm.obj.userData && lm.obj.userData._nfsEnvGLB) continue;
            const glbLm = window.NFSEnvModels.getLandmark(S.stageKey, lm.id);
            if (!glbLm) continue;
            if (lm.obj) { S.scene.remove(lm.obj); disposeObj(lm.obj); }
            glbLm.visible = false;
            glbLm.userData.landmarkId = lm.id;
            glbLm.userData._nfsEnvGLB = true;
            // Register emissive windows/lanterns for day-to-night cycle glow
            glbLm.traverse(ch => {
              if (ch.isMesh && ch.userData && ch.userData.nightEmissive && ch.material) {
                const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
                for (const m of mats) if (m && m.emissiveIntensity !== undefined) S.nightEmissiveMats.add(m);
              }
            });
            S.scene.add(glbLm);
            lm.obj = glbLm; lm.roadSafe=undefined; lm.offsetX=lm.plannedOffsetX;
          }
          clearStageMaps(true);
          S.lastNightFac = -1;
        }
      }
      S.lastTrackN = track.N;

      const curZ = getZoneForFrac(S.stageMod, baseIdx / Math.max(1, track.N));
      if (curZ) {
        S.currentZone = window.GTGeoSignage?.zone(race.stage,baseIdx,track.N,curZ)||{ id: curZ.id, name: curZ.name, subtitle: curZ.subtitle || '', accent: curZ.accent || '' };
      }

      const LAMP_STEP = 14;
      const PROP_STEP = PERF.propStep || 6;
      const THREE = window.THREE;

      for (const obj of S.visibleLamps) obj.visible = false;
      S.visibleLamps.length = 0;
      for (const obj of S.visibleProps) obj.visible = false;
      S.visibleProps.length = 0;

      const aheadLim = warming ? LOOK_AHEAD - 1 : Math.min(LOOK_AHEAD, PERF.tier==='low' ? 64 : PERF.tier==='med' ? 89 : 115);
      const behindStart = window.NFS_GAME?.save.settings.mirror===false ? -4 : -LOOK_BEHIND;
      for (let k = behindStart; k <= aheadLim; k++) {
        const ws = ((baseIdx + k) % track.N + track.N) % track.N;
        const pi = k + LOOK_BEHIND;

        if (track.segments[ws].junctionGap) continue;
        // The generous radius covers both sidewalks, tall lights and overhead
        // signs. Keep the contact zone and nearby shadow casters on tight turns.
        if(!warming && k>22) {
          S.tmpSphere.center.set(xs[pi],ys[pi]+7,zs[pi]);
          S.tmpSphere.radius=33;
          if(!S.frustum.intersectsSphere(S.tmpSphere)) continue;
        }
        if (ws !== 0 && ws % LAMP_STEP === 0 && !(PERF.lampSkip && ((ws / LAMP_STEP) | 0) % 2 === 1) && typeof S.stageMod.buildLamp === 'function') {
          let le = S.wsLampMap.get(ws);
          if (!le) {
            const z = getZoneForFrac(S.stageMod, ws / Math.max(1, track.N));
            const side = ((ws / LAMP_STEP) | 0) % 2 === 0 ? -1 : 1;
            let obj = null;
            try {
              if (window.NFSEnvModels && window.NFSEnvModels.getLamp && S.stageKey === 'karachi') {
                obj = window.NFSEnvModels.getLamp(S.stageKey);
              }
              if (!obj) {
                obj = S.stageMod.buildLamp(THREE, z && z.lampStyle, { THREE, seed: ws, zone: z, side, stage: S.stageObj });
              }
            } catch (err) {
              console.warn('[NFSThreeRace] buildLamp failed:', err);
            }
            if (obj) {
              obj.userData.assignedWs = ws;
              obj.userData.side = side;
              // Tag bright lamp bulbs so day-to-night cycle brightens them at dusk/night
              obj.traverse(ch => {
                if (ch.isMesh && ch.material && !Array.isArray(ch.material)) {
                  if (ch.material.isMeshBasicMaterial || (ch.material.emissive && ch.material.emissive.getHex() > 0)) {
                    ch.userData.nightEmissive = true;
                  }
                }
              });
              optimizeProp(obj);
              obj.visible = false;
              S.scene.add(obj);
              le = { obj, side };
              S.wsLampMap.set(ws, le);
            }
          }
          if (le && le.obj) {
            if (S.smashedSet.has('LAMP_' + ws)) {
              le.obj.visible = false;
            } else {
              le.obj.visible = true;
              le.obj.userData._smashKey = 'LAMP_' + ws;
              le.obj.userData.kind = 'lamp';
              const lampOff=le.side * (ROAD_HALF_W + 1.4),lampYaw=le.side<0?0:Math.PI;
              if(le.roadSafe===undefined)le.roadSafe=routeClearance(track.route,ws,le.obj,lampOff,lampYaw,0,false,ROAD_HALF_W+.25);
              if(!le.roadSafe)le.obj.visible=false;
              else {
              place(le.obj, pi, lampOff, 0, 0);
              le.obj.rotation.y = yaws[pi] + (le.side < 0 ? 0 : Math.PI);
              S.visibleLamps.push(le.obj);
              }
            }
          }
        }

        if (ws % PROP_STEP === 0 && typeof S.stageMod.buildProp === 'function') {
          let pe = S.wsPropMap.get(ws);
          if (!pe) {
            const z = getZoneForFrac(S.stageMod, ws / Math.max(1, track.N));
            const leftKind = pickZonePropKind(z, 'left', ws);
            const pickRight = pickZonePropKind(z, 'right', ws);
            const rightKind = track.route?.layout!=='authentic' && ['clifton','dodarya','hanna-lake'].includes(z?.id) && /beachhut|building|hotel|house|dhaba|shop|wall|compound|parked|billboard/i.test(pickRight)
              ? (ws % 4 ? 'gazebo' : 'tree') : pickRight;
            const leftSpan = isSpanningProp(leftKind);
            const rightSpan = isSpanningProp(rightKind);
            const slot = (kind, side) => {
              if (!kind || retiredBuilding.test(kind)) return null;
              // The Arcade Hunza River Shelf starts water at the outer edge
              // of its 12m dry verge. Optional ground slots for rocks,
              // barriers and trees otherwise place unsupported objects in
              // shallow water. District bank guardrails/chevrons stay intact.
              if(side===1&&S.stageObj.id==='hunza'&&track.route?.layout!=='authentic'&&z?.id==='hanna-lake'&&/^(rock|barrier|tree)$/i.test(kind))return null;
              // Giant decorative cliff meshes predate the real DEM. Their
              // separated dodecahedron/rock cap can float above a road cut.
              if(track.route?.layout==='authentic'&&/cliffoutcrop/i.test(kind))return null;
              // The district batch owns this plot. Keep overhead banners and
              // wires, but never drop another ground prop through a kiosk.
              if (lots?.sites[ws*2+(side>0?1:0)] && !/bunting|overheadbanner|wire/i.test(kind)) return null;
              const obj = buildModProp(S.stageMod, kind, roadsideSeed(ws,side) >>> 16, z, side, S.stageObj, ws, track.N, track.route);
              optimizeProp(obj);
              obj.userData.assignedWs = ws;
              obj.userData.side = side;
              obj.visible = false;
              S.scene.add(obj);
              return obj;
            };
            const leftObj = slot(leftKind,-1);
            const rightObj = leftSpan ? null : slot(rightKind,1);
            const lk = String(leftKind).toLowerCase(), rk = String(rightKind).toLowerCase();
            const shopFacing = S.stageObj.id==='quetta' ? Math.PI / 2 : -Math.PI / 2;
            const front=/dhaba|cottage|mudcompound/;
            const lYaw = leftSpan ? 0 : (front.test(lk) ? shopFacing : 0);
            const rYaw = rightSpan ? 0 : (front.test(rk) ? -shopFacing : 0);
            const rawLOff = leftSpan ? 0 : -propOffsetForKind(leftKind, ws);
            const rawROff = rightSpan ? 0 : propOffsetForKind(rightKind, ws + 3);
            pe = {
              left: leftObj,
              leftKind,
              leftSpan,
              leftOff: !leftObj || leftSpan ? 0 : ensureRoadClearance(leftObj, -1, rawLOff, lYaw, lk.includes('lamp')),
              leftYaw: lYaw,
              right: rightObj,
              rightKind,
              rightSpan,
              rightOff: !rightObj ? 0 : (rightSpan ? 0 : ensureRoadClearance(rightObj, 1, rawROff, rYaw, rk.includes('lamp'))),
              rightYaw: rYaw
            };
            // Move conflicting roadside objects outward where the complete
            // plot is safe; do not leave collision-sized objects in a lane.
            for(const key of ['left','right'])if(pe[key]&&!pe[key+'Span']){
              const side=key==='left'?-1:1,full=/cliff|rock/i.test(pe[key+'Kind']);
              let safe=false;
              for(const shift of [0,4,8,16,24]){
                const off=pe[key+'Off']+side*shift;
                if(space(ws,off,3)&&routeClearance(track.route,ws,pe[key],off,pe[key+'Yaw'],0,full)){
                  pe[key+'Off']=off;safe=true;break;
                }
              }
              if(!safe){pe[key].visible=false; S.scene.remove(pe[key]); disposeObj(pe[key]); pe[key]=null;}
            }
            S.wsPropMap.set(ws, pe);
          }
          if (pe.left && space(ws, pe.leftOff, 3)) {
            if (S.smashedSet.has('PL_' + ws)) {
              pe.left.visible = false;
            } else {
              pe.left.visible = true;
              pe.left.userData._smashKey = 'PL_' + ws;
              place(pe.left, pi, pe.leftOff, 0, 0);
              pe.left.rotation.y = yaws[pi] + pe.leftYaw;
              S.visibleProps.push(pe.left);
            }
          }
          if (pe.right && space(ws, pe.rightOff, 3)) {
            if (S.smashedSet.has('PR_' + ws)) {
              pe.right.visible = false;
            } else {
              pe.right.visible = true;
              pe.right.userData._smashKey = 'PR_' + ws;
              place(pe.right, pi, pe.rightOff, 0, 0);
              pe.right.rotation.y = yaws[pi] + pe.rightYaw;
              S.visibleProps.push(pe.right);
            }
          }
        }

      }

      window.Districts?.groundProps?.(S.scene, S.visibleProps, race, BUF, LOOK_BEHIND, baseIdx);
      // ---- Destructible roadside props & streetlamps (launch flying + debris burst!) ----
      const BREAKABLE_RE = /sign|barrier|billboard|stall|cart|rack|foliage|lamp|flag|beacon|clutter|kerb|dhaba|busstop|utilitypole|parked/i;
      const smashDt = Math.min(0.05, Math.max(0.008, (now - (S.lastSmashNow || now)) * 0.001));
      S.lastSmashNow = now;
      S.smashCd = Math.max(0, (S.smashCd || 0) - smashDt);

      const ensureDebris = () => {
        if (S.debrisPool.length || !window.THREE) return;
        const THREE = window.THREE;
        S.debrisGeo = new THREE.BoxGeometry(0.28, 0.22, 0.34);
        const palette = [0xd99b4a, 0x3b4858, 0xe8e0cf, 0x3b6e3c, 0xc84b36, 0xffc857];
        for (let i = 0; i < 48; i++) {
          const mat = new THREE.MeshLambertMaterial({ color: palette[i % palette.length] });
          const mesh = new THREE.Mesh(S.debrisGeo, mat);
          mesh.visible = false;
          S.scene.add(mesh);
          S.debrisPool.push({ mesh, active: false, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, age: 0 });
        }
      };

      const spawnDebrisBurst = (x, y, z, carSpd, sideSign) => {
        ensureDebris();
        let spawned = 0;
        for (let i = 0; i < S.debrisPool.length && spawned < 8; i++) {
          const d = S.debrisPool[i];
          if (d.active) continue;
          d.active = true;
          d.age = 0;
          d.mesh.visible = true;
          d.mesh.position.set(x + (Math.random() - 0.5) * 0.8, y + 0.7 + Math.random() * 1.1, z + (Math.random() - 0.5) * 0.6);
          const sp = Math.max(12, carSpd * 0.22);
          d.vx = sideSign * (2.5 + Math.random() * 6.5) + (Math.random() - 0.5) * 5.0;
          d.vy = 5.5 + Math.random() * 7.5;
          d.vz = sp * (0.45 + Math.random() * 0.65);
          d.rx = (Math.random() - 0.5) * 14;
          d.ry = (Math.random() - 0.5) * 14;
          spawned++;
        }
      };

      const testSmashList = list => {
        if (!S.playerGroup || !race.player || (race.player.speed || 0) < 16) return;
        const px = S.playerGroup.position.x;
        const pz = S.playerGroup.position.z;
        const spd = race.player.speed || 0;
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          if (!o || !o.visible) continue;
          const sk = o.userData && o.userData._smashKey;
          const kd = String((o.userData && o.userData.kind) || '');
          if (!sk || S.smashedSet.has(sk) || !BREAKABLE_RE.test(kd)) continue;
          const dz = Math.abs(o.position.z - pz);
          const dx = Math.abs(o.position.x - px);
          if (dz < 3.4 && dx < 2.35) {
            S.smashedSet.add(sk);
            o.visible = false;
            const sideSign = o.position.x >= px ? 1 : -1;
            const fly = o.clone(true);
            fly.visible = true;
            fly.position.copy(o.position);
            fly.rotation.copy(o.rotation);
            S.scene.add(fly);
            S.flyingProps.push({
              obj: fly,
              vx: sideSign * (4.0 + Math.random() * 5.5),
              vy: 6.5 + Math.min(7.5, spd * 0.045),
              vz: Math.max(10, spd * 0.28),
              rx: (Math.random() - 0.5) * 9.0,
              ry: (Math.random() - 0.5) * 8.0,
              rz: -sideSign * (4.0 + Math.random() * 5.0),
              age: 0,
              maxAge: 1.55
            });
            spawnDebrisBurst(o.position.x, o.position.y, o.position.z, spd, sideSign);
            // Arcade impact juice: light speed nibble, camera thump, sound, bonus cash!
            race.player.speed = Math.max(12, spd * 0.965);
            race.shake = Math.max(race.shake || 0, 0.28);
            race.cashEarned = (race.cashEarned || 0) + 150;
            if (race.player) race.player.stylePoints = (race.player.stylePoints || 0) + 15;
            try { if (window.NFSAudio && window.NFSAudio.crash && S.smashCd <= 0) { window.NFSAudio.crash(0.28); S.smashCd = 0.14; } } catch (_) {}
          }
        }
      };
      if(!paused) {
        testSmashList(S.visibleProps);
        testSmashList(S.visibleLamps);
      }

      // Step flying props under gravity
      for (let i = S.flyingProps.length - 1; i >= 0; i--) {
        const fp = S.flyingProps[i];
        fp.age += smashDt;
        if (fp.age >= fp.maxAge) {
          if (fp.obj) { S.scene.remove(fp.obj); }
          S.flyingProps.splice(i, 1);
          continue;
        }
        fp.vy -= 22.0 * smashDt;
        fp.obj.position.x += fp.vx * smashDt;
        fp.obj.position.y += fp.vy * smashDt;
        fp.obj.position.z += fp.vz * smashDt;
        fp.obj.rotation.x += fp.rx * smashDt;
        fp.obj.rotation.y += fp.ry * smashDt;
        fp.obj.rotation.z += fp.rz * smashDt;
      }

      // Step debris shards under gravity
      for (let i = 0; i < S.debrisPool.length; i++) {
        const d = S.debrisPool[i];
        if (!d.active) continue;
        d.age += smashDt;
        if (d.age >= 0.95 || d.mesh.position.y < -0.5) {
          d.active = false;
          d.mesh.visible = false;
          continue;
        }
        d.vy -= 24.0 * smashDt;
        d.mesh.position.x += d.vx * smashDt;
        d.mesh.position.y += d.vy * smashDt;
        d.mesh.position.z += d.vz * smashDt;
        d.mesh.rotation.x += d.rx * smashDt;
        d.mesh.rotation.y += d.ry * smashDt;
      }



      // Stably anchored hero landmarks from mod.landmarkPlacements
      for (const lm of S.landmarkPool) {
        const lmWs = Math.round(lm.frac * track.N) % track.N;
        const lmSeg = relDist(lmWs * segLen, p.z) / segLen;
        const lmBuf = LOOK_BEHIND + lmSeg + basePct;
        if(lm.roadSafe===undefined){
          const off=ensureRoadClearance(lm.obj,lm.side,lm.offsetX,lm.yawOffset,false);
          lm.roadSafe=false;
          for(const shift of [0,5,10,20,35,55,80]){
            const candidate=off+lm.side*shift;
            if(space(lmWs,candidate,14)&&routeClearance(track.route,lmWs,lm.obj,candidate,lm.yawOffset,lm.offsetY,true)){
              lm.offsetX=candidate;lm.roadSafe=true;break;
            }
          }
        }
        // visibility cull: skip behind camera and beyond tier draw distance (frustum culling handles the rest)
        if (lm.roadSafe!==false && space(lmWs, lm.offsetX, 14) && lmBuf >= LOOK_BEHIND - 6 && lmBuf <= LOOK_BEHIND + Math.max(60, LOOK_AHEAD * PERF.ahead) + 20 && lmBuf <= TOTAL_SEGS - 1) {
          const pi = Math.max(0, Math.min(TOTAL_SEGS - 1, Math.floor(lmBuf)));
          const pf = lmBuf - pi;
          lm.obj.visible = true;
          place(lm.obj, pi, lm.offsetX, lm.offsetY, pf);
          lm.obj.rotation.y = yaws[pi] + (yaws[pi + 1] - yaws[pi]) * pf + lm.yawOffset;
        } else {
          lm.obj.visible = false;
        }
      }
    }

    // Rivals with smooth yaw, lean, braking lights, wreck spin & floating name pips
    S.rivalPips = [];
    const aliveList = race.rivals.filter(rv => !rv.ghost && !rv.eliminated).concat([p]);
    aliveList.sort((a, b) => (b.lap * track.length + b.z) - (a.lap * track.length + a.z));
    while (S.rivalPool.length < race.rivals.length) {
      const m = new window.THREE.Group();
      S.scene.add(m); S.rivalPool.push({ mesh: m, key: '' });
    }
    for (let i = 0; i < S.rivalPool.length; i++) {
      const entry = S.rivalPool[i];
      const r = race.rivals[i];
      if (!r || r.finished || r.eliminated) { entry.mesh.visible = false; continue; }
      const rVer = (window.NFSCarModels && window.NFSCarModels.getModelVersion) ? window.NFSCarModels.getModelVersion(r.car.id) : 0;
      const rKey = r.car.id + '|' + (r.color || '') + (r.ghost ? '|G' : '') + '|v' + rVer + '|' + JSON.stringify([r.livery,r.driverProfile]);
      if (entry.key !== rKey) {
        S.scene.remove(entry.mesh); disposeObj(entry.mesh);
        entry.mesh = window.NFSCarModels.buildCar(r.car, r.color, { detail: 'race', projectedContact: true,driver:!r.ghost,livery:r.livery });
        if (r.ghost) {
          entry.mesh.traverse(ch => {
            if (!ch.isMesh || !ch.material) return;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            const cloned = mats.map(m => {
              const cm = m.clone(); delete cm.userData._nfsShared;
              cm.transparent = true; cm.opacity = 0.45; cm.depthWrite = false;
              return cm;
            });
            ch.material = Array.isArray(ch.material) ? cloned : cloned[0];
          });
        }
        if(!r.ghost) entry.mesh.traverse(ch=>{
          if(ch.isMesh && !ch.material?.transparent) ch.receiveShadow=true;
        });
        mountSuspension(entry.mesh);
        if(!r.ghost){mountFinish(entry.mesh);window.GTDrivers?.install(entry.mesh,r.car,r.driverProfile||window.GTDrivers.npc(r.name||i),r.livery,true);}
        S.scene.add(entry.mesh); entry.key = rKey;
      }
      const dSeg = relDist(r.z, p.z) / segLen;
      const fBuf = LOOK_BEHIND + dSeg + basePct;
      if (fBuf < 1 || fBuf > TOTAL_SEGS - 1) { entry.mesh.visible = false; continue; }
      const pi = Math.max(0, Math.min(TOTAL_SEGS - 1, Math.floor(fBuf)));
      const pf = fBuf - pi;
      const rBlink = (r.respawnGhost || 0) > 0 && Math.floor(race.time * 12) % 2 === 0;
      entry.mesh.visible = !rBlink;
      place(entry.mesh, pi, -r.x * ROAD_HALF_W * .90, 0, pf);
      entry.mesh.rotation.order = 'YXZ';
      const rWreckSpin = (r.wreckTimer || 0) > 0 ? (1.5 - r.wreckTimer) * 7.8 : 0;
      entry.mesh.rotation.y = yaws[pi] + (yaws[pi + 1] - yaws[pi]) * pf - (r.bodyYaw || 0) * 0.35 + rWreckSpin;
      poseSuspension(entry.mesh,r,pitches[pi] + (pitches[pi + 1] - pitches[pi])*pf);
      if(!r.ghost && r.livery)window.NFSCarModels.updateAppearance?.(entry.mesh,race.time,S.todState?.nightFactor||0,reduced||paused);
      const driver=entry.mesh.userData.driver;
      if(driver){
        const metres=Math.abs(dSeg*ROAD_SEG_LEN);
        driver.group.visible=metres<(PERF.tier==='high'?34:PERF.tier==='med'?22:12);
        if(driver.group.visible)window.GTDrivers.update(driver,r,stepDt,race.time,PERF.tier);
      }
      const rbm = entry.mesh.userData.brakeMats;
      if (rbm) for (const lens of rbm) lens.emissiveIntensity = r.braking ? 3.2 : 0.42;
      if (entry.mesh.userData.wheels) {
        for (const wg of entry.mesh.userData.wheels) {
          wg.rotation.x += ((r.speed || 0) / 3.6) * stepDt / (entry.mesh.userData.wheelR || .33) *
            wheelRate(wg,r);
          if (wg.userData.front) wg.rotation.y = Number.isFinite(r.steer)?-Math.max(-1.25,Math.min(1.25,r.steer))*.34/(1+Math.pow(Math.max(0,r.speed/3.6)/12,1.28)):-Math.max(-.65,Math.min(.65,r.bodyYaw||0))*.5;
        }
      }
      // Show tags only at useful following distances. In-seat visibility
      // takes precedence over distant identities (still on results/standings).
      const tagDistance = dSeg * ROAD_SEG_LEN;
      const tagNear = camMode === 'hood' ? 9 : 5;
      const tagFar = camMode === 'hood' ? 29 : 39;
      if (!race.cameraShot && race.state === 'racing' && race.time > 1.2 &&
          entry.mesh.visible && !r.eliminated && tagDistance > tagNear && tagDistance < tagFar) {
        const edgeFade = Math.min(1, (tagDistance-tagNear)/3, (tagFar-tagDistance)/10);
        S.rivalPips.push({
          worldX: entry.mesh.position.x,
          worldY: entry.mesh.position.y + (r.car.dims?.[2] || 1.45) + .12,
          worldZ: entry.mesh.position.z,
          name: (r.name || '').slice(0,20),
          model: window.NFSModelCode?.(r.car) || '',
          pos: aliveList.indexOf(r) + 1,
          ghost: !!r.ghost,
          distance: tagDistance,
          alpha: edgeFade * (camMode === 'hood' ? .72 : .85)
        });
      }
    }

    updateFieldShadows(race);

    // During the hidden draw submit one representative of each traffic
    // type. This covers bikes and carts that enter from outside the frustum.
    const warmKinds = warming ? new Set() : null;
    // Traffic keyed stably by carLike.id (ZERO mid-race mesh rebuild thrashing!)
    for (let i = 0; i < track.traffic.length; i++) {
      const t = track.traffic[i];
      const id = (t.carLike && t.carLike.id) || ('t-' + i);
      const dSeg = relDist(t.z, p.z) / segLen;
      const fBuf = LOOK_BEHIND + dSeg + basePct;
      const inRange = fBuf >= 1 && fBuf <= TOTAL_SEGS - 1;
      let mesh = S.trafficMap.get(id);
      const sample = warming && !warmKinds.has(t.kind);
      if (sample) warmKinds.add(t.kind);
      if (!inRange && !sample) { if (mesh) mesh.visible = false; continue; }
      if (!mesh) {
        mesh = buildLocalTraffic(t);
        S.scene.add(mesh); S.trafficMap.set(id, mesh);
      }
      if (!inRange) {
        mesh.position.set(0,0,12);
        mesh.visible=true;
        continue;
      }
      const pi = Math.max(0, Math.min(TOTAL_SEGS - 1, Math.floor(fBuf)));
      const pf = fBuf - pi;
      mesh.visible = true;
      place(mesh, pi, -t.x * ROAD_HALF_W * .90, 0, pf);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = yaws[pi] + (yaws[pi + 1] - yaws[pi]) * pf;
      mesh.rotation.x = pitches[pi] + (pitches[pi + 1] - pitches[pi]) * pf;
      const data=mesh.userData;
      const travel=(t.speed || 0)*stepDt/3.6;
      if(data.wheels) for(const wheel of data.wheels) wheel.rotation.x+=travel/(data.wheelR || .32);
      if(data.legs?.length) {
        // Distance-driven four-beat gait; stance and lifted swing phases.
        data.stride=((data.stride||0)+travel/.98)%1;
        for(const leg of data.legs){
          const f=(data.stride+leg.phase)%1, stance=.60;
          const t=f<stance?f/stance:(f-stance)/(1-stance);
          const step=f<stance?.28-.56*t:-.28+.56*t;
          const lift=f<stance?0:Math.sin(Math.PI*t)*.105;
          const down=.715-.055-lift, A=.37,B=.36;
          const distance=Math.min(A+B-.001,Math.hypot(down,step));
          const angle=Math.atan2(step,down),bend=leg.front===1?-1:1;
          const upper=angle+bend*Math.acos(Math.max(-1,Math.min(1,(A*A+distance*distance-B*B)/(2*A*distance))));
          const kneeY=.715-A*Math.cos(upper),kneeZ=leg.z+A*Math.sin(upper);
          const lower=Math.atan2(leg.z+step-kneeZ,kneeY-(.055+lift));
          leg.upper.rotation.x=-upper;
          leg.lower.position.set(leg.x,kneeY,kneeZ);leg.lower.rotation.x=-lower;
        }
      }
      if(t.kind==='motorbike') {
        const turn=track.segments[(baseIdx+pi-LOOK_BEHIND+track.N)%track.N].curve;
        mesh.rotation.z=Math.max(-.31,Math.min(.31,turn*.063));
      }
      if(data.brakeMats) for(const m of data.brakeMats) m.emissiveIntensity=t.braking ? 2.5 : .46;
    }

    // Shared route-attached hazards. Build only the six per circuit; along
    // bends, project every patch strip onto the actual road grade.
    const context=race.track.context||[];
    if(S.contextOwner!==context){
      for(const e of S.contextPool){S.scene.remove(e.obj);disposeObj(e.obj);}
      S.contextPool=[];S.contextOwner=context;
    }
    for(let i=0;i<context.length;i++){
      const h=context[i];let e=S.contextPool[i];
      if(!e){e=buildContextHazard(h);e.obj.visible=false;S.contextPool[i]=e;S.scene.add(e.obj);}
      const f=LOOK_BEHIND+relDist(h.z,p.z)/segLen+basePct, half=h.halfLen/segLen;
      if(f-half<1||f+half>=TOTAL_SEGS-1){e.obj.visible=false;continue;}
      e.obj.visible=true;
      if(h.hard){const j=Math.floor(f),t=f-j;place(e.obj,j,-h.x*ROAD_HALF_W,.07,t);e.obj.rotation.order='YXZ';e.obj.rotation.y=yaws[j]+(yaws[j+1]-yaws[j])*t;e.obj.rotation.x=pitches[j]+(pitches[j+1]-pitches[j])*t;}
      else{
        const a=e.obj.geometry.attributes.position;
        for(let k=0;k<=e.sections;k++){
          const u=f-half+2*half*k/e.sections,j=Math.floor(u),t=u-j;
          const lerp=arr=>arr[j]+(arr[j+1]-arr[j])*t, yaw=lerp(yaws);
          for(let side=0;side<2;side++){
            const off=(-h.x+(side?1:-1)*h.r)*ROAD_HALF_W;
            a.setXYZ(k*2+side,lerp(xs)+Math.cos(yaw)*off,lerp(ys)+.066,lerp(zs)-Math.sin(yaw)*off);
          }
        }
        a.needsUpdate=true;
      }
    }
    for(let i=context.length;i<S.contextPool.length;i++)S.contextPool[i].obj.visible=false;

    // Landslide hazards (pooled shared rock geometry/material, zero per-frame allocations)
    const hazards = race.hazards;
    const hLen = hazards ? hazards.length : 0;
    while (S.hazardPool.length < hLen) {
      const hm = new window.THREE.Mesh(S.hazardGeo, S.hazardMat);
      hm.visible = false;
      S.scene.add(hm);
      S.hazardPool.push(hm);
    }
    for (let i = 0; i < S.hazardPool.length; i++) {
      const hm = S.hazardPool[i];
      if (i >= hLen) { hm.visible = false; continue; }
      const hz = hazards[i];
      const dSeg = relDist(hz.z, p.z) / segLen;
      const fBuf = LOOK_BEHIND + dSeg + basePct;
      if (fBuf < 1 || fBuf > TOTAL_SEGS - 1) { hm.visible = false; continue; }
      const pi = Math.max(0, Math.min(TOTAL_SEGS - 1, Math.floor(fBuf)));
      const pf = fBuf - pi;
      // Hazard radius is in lane units, not metres; match its visible footprint to collision.
      const rad = (hz.r || .22)*ROAD_HALF_W;
      hm.visible = true;
      hm.scale.set(rad, rad * .55, rad*.84);
      place(hm, pi, -hz.x * ROAD_HALF_W, rad*.34, pf);
      hm.rotation.set((i * 1.7) % 3, (i * 2.3) % 6, 0);
    }

    // 3D Road Potholes (pooled crater + crumbled rim decals on road surface, zero per-frame allocs)
    const potholes = race.potholes;
    const phLen = potholes ? potholes.length : 0;
    while (S.potholePool.length < phLen) {
      const grp = new window.THREE.Group();
      const core = new window.THREE.Mesh(S.potholeGeo, S.potholeDryMat);
      const rim = new window.THREE.Mesh(S.potholeRimGeo, S.potholeRimMat);
      rim.position.y = -0.004;
      grp.add(rim); grp.add(core);
      grp.visible = false;
      S.scene.add(grp);
      S.potholePool.push({ group: grp, core, rim });
    }
    for (let i = 0; i < S.potholePool.length; i++) {
      const pe = S.potholePool[i];
      if (i >= phLen) { pe.group.visible = false; continue; }
      const ph = potholes[i];
      const dSeg = relDist(ph.z, p.z) / segLen;
      const fBuf = LOOK_BEHIND + dSeg + basePct;
      if (fBuf < 1 || fBuf > TOTAL_SEGS - 1) { pe.group.visible = false; continue; }
      const pi = Math.max(0, Math.min(TOTAL_SEGS - 1, Math.floor(fBuf)));
      const pf = fBuf - pi;
      const rad = Math.min(1.18, (ph.r || .85) * .85);
      pe.core.material = ph.muddy ? S.potholeMudMat : S.potholeDryMat;
      pe.group.visible = true;
      pe.group.scale.set(rad * 1.12, 1, rad * 0.82);
      place(pe.group, pi, -ph.x * ROAD_HALF_W, .075, pf);
      pe.core.renderOrder = 2;
      pe.rim.renderOrder = 1;
      pe.rim.position.y = -0.008;
      pe.group.rotation.order = 'YXZ';
      pe.group.rotation.y = yaws[pi] + (yaws[pi + 1] - yaws[pi]) * pf;
      pe.group.rotation.x = pitches[pi] + (pitches[pi + 1] - pitches[pi]) * pf;
    }

    // World-anchored outside-corner glowing chevron boards (never strobe/jump between segments!)
    if (S.chevronPool && S.chevronPool.length) {
      let cIdx = 0;
      for (let k = 2; k <= Math.min(56, LOOK_AHEAD) && cIdx < S.chevronPool.length; k++) {
        const ws = ((baseIdx + k) % track.N + track.N) % track.N;
        if (ws % 5 !== 0) continue;
        const cv = track.segments[ws].curve || 0;
        // Districts supplies tightly spaced boards on sharper turns.
        if (Math.abs(cv) < .72 || (window.Districts && Math.abs(cv)>1.7)) continue;
        const pi = k + LOOK_BEHIND;
        const outSide = cv > 0 ? 1 : -1;
        if(!space(ws,outSide*(ROAD_HALF_W+1.15),.85)) continue;
        const ch = S.chevronPool[cIdx++];
        ch.visible = true;
        place(ch, pi, outSide * (ROAD_HALF_W + 1.15), 0, 0);
        ch.rotation.y = yaws[pi];
        // Both faces of a textured BoxGeometry point right. A half-turn
        // would show the opposite face and leave the arrow pointing right.
        ch.scale.x = outSide;
      }
      for (; cIdx < S.chevronPool.length; cIdx++) S.chevronPool[cIdx].visible = false;
    }

    // World-anchored 3D grass tufts, curbside drainage grates & slim highway reflector posts
    if (S.tmpObj && S.activeBiome) {
      const dummy = S.tmpObj;
      const biome = S.activeBiome;
      const envAhead = Math.min(PERF.tier === 'low' ? 42 : PERF.tier === 'med' ? 64 : 84, LOOK_AHEAD);
      const envStart = camMode === 'hood' ? 0 : -4;
      const nightTint = S.todState ? S.todState.nightFactor : 0;

      // 1) Instanced grass tufts / coastal dune grass / arid scrub seated OUTSIDE districts.js concrete sidewalk (7.97..12.57m)
      if (S.grassMesh) {
        const cap = S.grassMesh.instanceMatrix.count;
        const tuftStep = PERF.tier === 'low' ? 2 : 1;
        const tuftsPerSide = PERF.tier === 'low' ? 1 : PERF.tier === 'med' ? 2 : 3;
        const cA = S.tmpColor.setHex(biome.grass);
        const cB = S.tmpColor2.setHex(biome.grassAlt);
        let gi = 0;
        const gDark = 1 - nightTint * 0.45;
        for (let k = envStart; k <= envAhead && gi < cap; k += tuftStep) {
          const ws = ((baseIdx + k) % track.N + track.N) % track.N;
          // Clear start/finish gantry pillar bases
          if (ws === 0 || ws === track.N - 1) continue;
          const segZone = S.stageMod ? getZoneForFrac(S.stageMod, ws / Math.max(1, track.N)) : null;
          const zoneId = segZone ? segZone.id : '';
          const isWaterZone = track.route?.layout!=='authentic' && ['clifton','dodarya','hanna-lake'].includes(zoneId);
          const isGreenVerge = (S.stageObj && (S.stageObj.city === 'Murree' || S.stageObj.city === 'Quetta')) ||
            zoneId === 'margalla' || zoneId === 'shakarparian' || zoneId === 'iqbal_park';
          const pi = k + LOOK_BEHIND;
          const baseX = xs[pi], baseY = ys[pi], baseZ = zs[pi];
          if (track.segments[ws].junctionGap) continue;
          const segYaw = yaws[pi];
          for (let side = -1; side <= 1 && gi < cap; side += 2) {
            // Never place grass on the water side (Arabian Sea / Hanna Lake)
            if (isWaterZone && side === 1) continue;
            for (let t = 0; t < tuftsPerSide && gi < cap; t++) {
              const salt = side > 0 ? 19 + t * 7 : 5 + t * 11;
              // Sparser natural outer-verge scrub in paved urban stretches; fuller on green/hill/park berms
              if (seeded01(ws, salt + 3) < (isGreenVerge ? 0.16 : 0.48)) continue;
              const offLat = 12.88 + seeded01(ws, salt + 1) * (isGreenVerge ? 2.85 : 2.10);
              const offZ = (seeded01(ws, salt + 2) - 0.5) * ROAD_SEG_LEN * 0.92;
              // Global road-leg reserve includes the opposite carriageway.
              if(!space(ws,side*offLat,.8))continue;
              const sc = (isGreenVerge ? 0.78 : 0.62) + seeded01(ws, salt + 4) * 0.80;
              const scY = sc * (0.76 + seeded01(ws, salt + 5) * 0.58);
              // Ground strictly onto outer earth slab surface (~y - 0.08m behind 12.57m sidewalk)
              dummy.position.set(baseX + Math.cos(segYaw)*side*offLat + Math.sin(segYaw)*offZ,
                baseY - .085, baseZ - Math.sin(segYaw)*side*offLat + Math.cos(segYaw)*offZ);
              dummy.rotation.set(0, segYaw + seeded01(ws, salt + 6) * Math.PI * 2, (seeded01(ws, salt + 7) - 0.5) * 0.12);
              dummy.scale.set(sc, scY, sc);
              dummy.updateMatrix();
              S.grassMesh.setMatrixAt(gi, dummy.matrix);
              const mixT = seeded01(ws, salt + 8);
              const br = (0.85 + seeded01(ws, salt + 9) * 0.28) * gDark;
              cA.setRGB(
                (cA.r + (cB.r - cA.r) * mixT) * br,
                (cA.g + (cB.g - cA.g) * mixT) * br,
                (cA.b + (cB.b - cA.b) * mixT) * br
              );
              S.grassMesh.setColorAt(gi, cA);
              cA.setHex(biome.grass);
              gi++;
            }
          }
        }
        S.grassMesh.count = gi;
        S.grassMesh.instanceMatrix.needsUpdate = true;
        if (S.grassMesh.instanceColor) S.grassMesh.instanceColor.needsUpdate = true;
      }

      // 2) Curbside iron drainage grates flush in the gutter line (urban cities)
      if (S.grateMesh && biome.grates) {
        const cap = S.grateMesh.instanceMatrix.count;
        let ri = 0;
        for (let k = envStart; k <= Math.min(58, envAhead) && ri < cap; k++) {
          const ws = ((baseIdx + k) % track.N + track.N) % track.N;
          if (ws === 0 || ws % 18 !== 9) continue;
          const pi = k + LOOK_BEHIND;
          for (let side = -1; side <= 1 && ri < cap; side += 2) {
            place(dummy, pi, side * (ROAD_HALF_W - .42), .024, 0);
            dummy.rotation.set(pitches[pi], yaws[pi], 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            S.grateMesh.setMatrixAt(ri++, dummy.matrix);
          }
        }
        S.grateMesh.count = ri;
        S.grateMesh.instanceMatrix.needsUpdate = true;
      }

      // 3) Slim highway reflector delineator posts along outer berm (skipping gantry & lamp posts)
      if (S.delinPostMesh && S.delinCapMesh) {
        const cap = S.delinPostMesh.instanceMatrix.count;
        let di = 0;
        for (let k = envStart; k <= envAhead && di < cap; k++) {
          const ws = ((baseIdx + k) % track.N + track.N) % track.N;
          if (track.segments[ws].junctionGap || ws === 0 || ws % 7 !== 3 || ws % 14 === 0) continue;
          const pi = k + LOOK_BEHIND;
          for (let side = -1; side <= 1 && di < cap; side += 2) {
            if(!space(ws,side*(ROAD_HALF_W+1.05),.35))continue;
            place(dummy, pi, side * (ROAD_HALF_W + 1.05), .4);
            dummy.rotation.set(0, yaws[pi], 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            S.delinPostMesh.setMatrixAt(di, dummy.matrix);
            dummy.position.y += .28;
            dummy.updateMatrix();
            S.delinCapMesh.setMatrixAt(di, dummy.matrix);
            di++;
          }
        }
        S.delinPostMesh.count = di;
        S.delinCapMesh.count = di;
        S.delinPostMesh.instanceMatrix.needsUpdate = true;
        S.delinCapMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Lap-driven Day-to-Night Cycle (smooth sunset -> starlit night + sun/moon arc + emissive glow)
    if (S.todColors && S.dayNightCfg) {
      const trackLen = track.length || (track.N * segLen) || 1;
      const rawLapProg = ((p.lap || 0) + (p.z || 0) / trackLen) / Math.max(1, race.laps || 1);
      const clampedProg = Math.max(0, Math.min(1, rawLapProg));
      const dn = S.dayNightCfg;
      const phase=window.GTBenchmark?.phaseOverride?.(race.stage.id) ?? Math.max(0,Math.min(1,dn.startPhase+(dn.endPhase-dn.startPhase)*clampedProg));
      const sstep = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
      const duskFac = sstep(0.30, 0.58, phase) * (1 - sstep(0.66, 0.90, phase));
      const nightFac = sstep(0.54, 0.88, phase);
      const label = phase < 0.28 ? 'MORNING' : phase < 0.48 ? 'GOLDEN' : phase < 0.64 ? 'SUNSET' : phase < 0.80 ? 'DUSK' : 'NIGHT';
      S.todState.progress = Math.round(phase * 1000) / 1000;
      S.todState.nightFactor = Math.round(nightFac * 1000) / 1000;
      S.todState.label = label;

      const tc = S.todColors;
      // Sky shader uniforms (Rayleigh/Mie dome) or fallback cylinder tint
      const altitude = track.route?.elevation[baseIdx] || 0;
      const geo = window.GTGeospatial?.sample(S.scene, track.stage.region||track.stage.id, phase, S.skyYaw, altitude);
      const sunAngle = Math.min(Math.PI,phase/.74*Math.PI);
      const bearing = S.skyYaw - (track.route?.heading[0] || 0);
      const morningX = -Math.cos(sunAngle)*180;
      const sunX = geo ? 450*geo.local.x : Math.cos(bearing)*morningX + Math.sin(bearing)*410;
      const sunY = geo ? 450*geo.local.y : Math.sin(sunAngle)*185-24;
      const sunZ = geo ? 450*geo.local.z : Math.cos(bearing)*410 - Math.sin(bearing)*morningX;
      S.sun.position.set(sunX*.117,Math.max(2.2, sunY*.117),sunZ*.117);
      S.solarX=sunX; S.solarY=sunY; S.solarZ=sunZ;
      const isAtmo = !!(S.skyMesh.userData && S.skyMesh.userData.isAtmosphericSky && S.skyMesh.material.uniforms);
      if (isAtmo) {
        const u = S.skyMesh.material.uniforms;
        u.uSunDir.value.set(sunX, sunY, sunZ).normalize();
        u.uSkyTop.value.copy(tc.skyDay).lerp(tc.skyNight, nightFac);
        u.uSkyMid.value.copy(tc.skyDusk).lerp(tc.skyNight, nightFac);
        tc.tmp1.copy(tc.fogDay).lerp(tc.fogDusk, duskFac * 0.85).lerp(tc.fogNight, nightFac);
        u.uSkyHor.value.copy(tc.tmp1);
        tc.tmp1.copy(tc.sunDay).lerp(tc.sunDusk, duskFac).lerp(tc.sunNight, nightFac);
        u.uSunColor.value.copy(tc.tmp1);
        if (geo && geo.strength>.01) u.uSunColor.value.lerp(geo.light,.56);
        u.uNight.value = nightFac;
        u.uTime.value = (now || 0) * 0.001;
      } else {
        tc.tmp1.copy(tc.skyDay).lerp(tc.skyDusk, duskFac).lerp(tc.skyNight, nightFac);
        S.skyMesh.material.color.copy(tc.tmp1);
      }
      tc.tmp1.copy(tc.bgDay).lerp(tc.bgDusk, duskFac * 0.7).lerp(tc.bgNight, nightFac);
      S.scene.background.copy(tc.tmp1);
      if (S.scene.fog) {
        tc.tmp1.copy(tc.fogDay).lerp(tc.fogDusk, duskFac * 0.75).lerp(tc.fogNight, nightFac);
        S.scene.fog.color.copy(tc.tmp1);
      }
      // Sun & Hemisphere light color/intensity
      tc.tmp1.copy(tc.sunDay).lerp(tc.sunDusk, duskFac).lerp(tc.sunNight, nightFac);
      S.sun.color.copy(tc.tmp1);
      S.sun.intensity = dn.baseSunInt * (1 - nightFac * 0.64);
      tc.tmp1.copy(tc.hemiDay).lerp(tc.hemiNight, nightFac);
      S.hemi.color.copy(tc.tmp1);
      S.hemi.intensity = dn.baseHemiInt * (1 - nightFac * 0.46);
      if (geo) {
        // r187 uses radiometric lighting. The probe supplies diffuse daylight,
        // with a small ground bounce and city fill retained at night.
        const wetSky = Math.min(1,Math.max(0,race.fx.rain||0));
        const lightLevel = Math.min(1,geo.strength/1.65);
        geo.probe.intensity = (.92 + wetSky*.70) * (1 - nightFac*.38);
        S.scene.environmentRotation.y=S.skyYaw;
        S.scene.environmentIntensity=1.08-nightFac*.34;
        S.sun.color.lerp(geo.light, .90 * Math.min(1,lightLevel*3));
        S.sun.intensity = (.70 + lightLevel*4.65) * (1-.68*wetSky);
        S.hemi.intensity = (.70 + .83*wetSky + .38*(1-lightLevel)) * (1-.21*nightFac);
        // On a clear day the HDR/light probe already provides sky fill.
        // Reduce duplicate hemisphere fill modestly, not exposure or range.
        // Keep wet/night visibility and dynamic moving-car shadows unchanged.
        const dryDay = lightLevel*(1-wetSky)*(1-nightFac);
        S.hemi.intensity *= 1-.24*dryDay;
        const groundBounce=({karachi:0x6b6859,lahore:0x78664f,islamabad:0x57644d,peshawar:0x766250,quetta:0x8b7253,murree:0x53604e})[race.stage.id]||0x666b62;
        tc.tmp2.setHex(0x223240);
        S.hemi.groundColor.copy(tc.tmp2).lerp(tc.tmp1.setHex(groundBounce),.36*(1-nightFac)*(1-.42*wetSky));
      } else {
        const wetSky = Math.min(1, Math.max(0, race.fx?.rain || 0));
        if (wetSky > 0.15) {
          const rK = Math.min(1, (wetSky - 0.15) / 0.75);
          S.sun.intensity *= 1 - 0.18 * rK;
          S.hemi.intensity *= 1 + 0.12 * rK;
        }
      }
      const rainForTerrain = (race.fx && typeof race.fx.rain === 'number') ? race.fx.rain : (race.stage && race.stage.weather === 'rain' ? 0.85 : 0);
      window.GTTerrain?.update(S.scene,track,BUF,baseIdx,LOOK_BEHIND,PERF.tier,nightFac,rainForTerrain);
      window.GTCityBlocks?.update(S.scene, track, BUF, baseIdx, LOOK_BEHIND, PERF.tier==='low');
      // Ground slight night darkening
      const gBright = 1 - nightFac * 0.55;
      const groundCal=window.GTBenchmark?.active(race.stage.id,baseIdx)&&['islamabad','murree'].includes(race.stage.id)?.78:1;
      S.groundMesh.material.color.setRGB(gBright*groundCal, gBright*groundCal, (gBright+nightFac*.08)*groundCal);

      // Sun/Moon arc & Starfield (hidden when GLSL atmospheric dome renders them seamlessly)
      if (S.sunOrb) {
        S.sunOrb.visible = !isAtmo && sunY > -22;
        S.sunOrb.position.set(sunX, sunY, sunZ);
        S.sunOrb.material.color.copy(S.sun.color);
        if (S.sunHalo) {
          S.sunHalo.material.opacity = isAtmo ? 0 : Math.max(0, (0.55 + duskFac * 0.45) * (1 - nightFac));
          S.sunHalo.lookAt(S.camera.position);
        }
      }
      if (S.moonOrb) {
        S.moonOrb.visible = !isAtmo && nightFac > 0.12;
        S.moonOrb.position.set(115 - nightFac * 55 + Math.sin(S.skyYaw) * 50, -18 + nightFac * 170, 410);
      }
      if (S.starPoints) {
        S.starPoints.visible = !isAtmo && nightFac > 0.15;
        S.starPoints.material.opacity = Math.max(0, (nightFac - 0.15) * 1.05);
        S.starPoints.rotation.y = S.skyYaw;
      }

      // Brighten nightEmissive windows/neons/lamps & headlight glow when nightFactor shifts
      if (Math.abs(nightFac - S.lastNightFac) > 0.006) {
        S.lastNightFac = nightFac;
        const emInt = 0.22 + nightFac * 2.15;
        for (const mat of S.nightEmissiveMats) {
          if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = emInt;
        }
        if (S.potholeRimMat) S.potholeRimMat.emissiveIntensity = 0.25 + nightFac * 0.42;
      }
      const lamps=Math.min(1,Math.max(nightFac, (race.fx?.rain||0)*.72));
      const hm=S.playerGroup?.userData.headMats;
      if(hm) for(const lens of hm) if(lens?.emissiveIntensity!==undefined) lens.emissiveIntensity=.6+lamps*2.4;
      const cones=S.playerGroup?.userData.headCones;
      if(cones) for(const cone of cones) {
        cone.visible=lamps>.14 && camMode!=='hood';
        if(cone.material) cone.material.opacity=lamps*.10;
      }
      updateHeadlamps(p,lamps,targetPx,grade);
    }

    // Dynamic weather/FX modulation from race.fx ({fog, dust, rain, gust})
    const fx = race.fx;
    const isStageRain = !!(race.stage && race.stage.weather === 'rain');
    const rainAmt = (fx && typeof fx.rain === 'number') ? fx.rain : (isStageRain ? 0.85 : 0);
    S.lastRainAmt = rainAmt;
    const coolLights=race.stage.id==='murree'||race.stage.id==='islamabad';
    lightFinish(S.playerGroup,rainAmt,S.todState.nightFactor,coolLights);
    for(const entry of S.rivalPool)lightFinish(entry.mesh,rainAmt,S.todState.nightFactor,coolLights);
    if (S.skyMesh && S.skyMesh.userData && S.skyMesh.userData.isAtmosphericSky && S.skyMesh.material && S.skyMesh.material.uniforms && S.skyMesh.material.uniforms.uRain) {
      S.skyMesh.material.uniforms.uRain.value = rainAmt;
    }
    if (fx && S.scene.fog) {
      const hazeBoost = Math.max(fx.fog || 0, (fx.dust || 0) * 0.85);
      if (S.scene.fog.isFogExp2) {
        S.scene.fog.density = S.baseFogDensity * (1 + hazeBoost * 1.6);
      } else if (S.scene.fog.isFog) {
        S.scene.fog.far = Math.max(65, S.baseFogFar / (1 + hazeBoost * 1.4));
      }
    }
    const rainOn = rainAmt > 0.05 || isStageRain;
    S.rainLines.visible = rainOn;
    if (S.rainFarLines) S.rainFarLines.visible = rainOn;

    // Bimodal wet-road response: keep damp tarmac matte & textured while
    // road-film.js drops standing puddles to mirror-smooth roughness.
    if (S.roadMat) {
      const wet = Math.max(0, Math.min(1, (rainAmt - 0.15) / 0.70));
      S.roadMat.roughness = S.baseRoadRoughness + (0.66 - S.baseRoadRoughness) * wet;
      S.roadMat.metalness = S.baseRoadMetalness * (1 - wet);
      if (S.roadMat.normalMap && S.roadMat.normalScale) {
        S.roadMat.normalScale.setScalar(S.baseRoadNormalScale * (1 - wet * 0.22));
      }
    }

    const gustX = fx && typeof fx.gust === 'number' ? fx.gust * 16 : (isStageRain ? -2.2 : 0);
    if (rainOn) {
      const velocity = Math.max(0,p.speed||0)/3.6;
      const wind = Math.max(-8,Math.min(8,gustX));
      advanceRain(S.rainLines,paused?0:stepDt,wind,velocity,rainAmt,S.camera.position);
      advanceRain(S.rainFarLines,paused?0:stepDt,wind,velocity,rainAmt,S.camera.position);
      S.rainLines.position.x=targetPx;
      S.rainFarLines.position.x=targetPx*.6;
    }

    // Wet-road puddle splash rings ahead of the car during rain
    if (S.splashPool && S.splashPool.length) {
      const showSplash = rainAmt > 0.20 || isStageRain;
      const rushM = ((p.speed || 0) / 3.6) * (paused ? 0 : stepDt);
      for (let i = 0; i < S.splashPool.length; i++) {
        const sp = S.splashPool[i];
        if (!showSplash) { sp.mesh.visible = false; continue; }
        if (!paused) {
          sp.life += sp.speed * stepDt;
          sp.dist -= rushM;
          if (sp.life >= 1 || sp.dist < 1.2) {
            sp.life = sp.life >= 1 ? sp.life - 1 : 0;
            sp.dist = 14 + Math.random() * 34;
            sp.lat = (Math.random() - 0.5) * 1.72;
            sp.rad = 0.45 + Math.random() * 0.65;
          }
        }
        const fBuf = LOOK_BEHIND + basePct + sp.dist / ROAD_SEG_LEN;
        if (fBuf < 1 || fBuf >= TOTAL_SEGS - 1) { sp.mesh.visible = false; continue; }
        const pi = Math.floor(fBuf), pf = fBuf - pi;
        const sc = sp.rad * (0.28 + sp.life * 1.45);
        sp.mesh.visible = true;
        place(sp.mesh, pi, sp.lat * ROAD_HALF_W * .90, .048, pf);
        sp.mesh.rotation.order='YXZ';
        sp.mesh.rotation.y=yaws[pi]+(yaws[pi+1]-yaws[pi])*pf;
        sp.mesh.rotation.x=pitches[pi]+(pitches[pi+1]-pitches[pi])*pf;
        sp.mesh.scale.set(sc, 1, sc);
        sp.mesh.material.opacity = (1 - sp.life) * Math.min(0.68, rainAmt * 0.72);
      }
    }

    // Floating golden dust motes (Peshawar, Quetta, Karachi sunset / dynamic fx.dust)
    if (S.dustPoints && S.activeBiome) {
      const dustLvl = Math.max(fx && fx.dust ? fx.dust : 0, (S.activeBiome.dust ? (1 - (S.todState.nightFactor || 0)) * 0.75 : 0));
      const coastal=(race.stage.region||race.stage.id)==='karachi';
      const arid=(race.stage.region||race.stage.id)==='quetta'||race.stage.id==='peshawar';
      S.dustPoints.visible = (coastal || arid || dustLvl > 0.10) && !rainOn;
      if (S.dustPoints.visible) {
        const motes=S.dustPoints.material;
        motes.opacity=coastal?.22:Math.max(arid?.24:0,Math.min(.5,dustLvl*.48));
        motes.color.setHex(coastal?0xb7dded:S.activeBiome.dustCol);
        motes.size=coastal?.105:arid?.18:.14;
        const da = S.dustPoints.geometry.attributes.position.array;
        const ds = S.dustSeeds;
        const tSec = (now || 0) * 0.001;
        for (let i = 0; i < da.length; i += 3) {
          da[i] = ds[i] + Math.sin(tSec * 0.55 + i) * 2.2;
          da[i + 1] = ds[i + 1] + Math.cos(tSec * 0.38 + i * 0.7) * 0.9;
          if(coastal){
            da[i]=Math.abs(ds[i])*.50+6+Math.sin(tSec*1.5+i)*1.8;
            da[i+1]=.4+ds[i+1]*.23+Math.sin(tSec*2+i)*.38;
          }else if(arid){
            da[i]+=gustX*.17+Math.sin(i+tSec*.87)*2;
            da[i+1]=.16+Math.abs(da[i+1])*.32;
          }
          da[i + 2] = ((ds[i + 2] - ((S.totalZ * 0.55) % 68)) + 68) % 68 + 2;
        }
        S.dustPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Twinkling twilight fireflies along lush verdant shoulders (Murree, Islamabad, Lahore)
    if (S.fireflyPoints && S.activeBiome) {
      const nf = S.todState ? S.todState.nightFactor : 0;
      const showFf = S.activeBiome.fireflies && nf > 0.24 && !rainOn;
      S.fireflyPoints.visible = showFf;
      if (showFf) {
        const tSec = (now || 0) * 0.001;
        S.fireflyPoints.material.opacity = Math.min(0.75, (nf - 0.24) * 1.1) * (0.72 + Math.sin(tSec * 2.6) * 0.28);
        const fa = S.fireflyPoints.geometry.attributes.position.array;
        const fs = S.fireflySeeds;
        for (let i = 0; i < fa.length; i += 3) {
          fa[i] = fs[i] + Math.sin(tSec * 1.1 + i) * 1.4;
          fa[i + 1] = fs[i + 1] + Math.sin(tSec * 1.8 + i * 1.3) * 0.55;
          fa[i + 2] = ((fs[i + 2] - ((S.totalZ * 0.65) % 58)) + 58) % 58 + 3;
        }
        S.fireflyPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Drifting translucent valley mist wisps (Murree valleys & dense fog)
    if (S.mistPool && S.mistPool.length && S.activeBiome) {
      const mistLvl = Math.max(S.activeBiome.mist ? 0.68 : 0, fx && fx.fog ? fx.fog : 0, isStageRain ? 0.35 : 0);
      if (mistLvl <= 0.12) {
        for (let i = 0; i < S.mistPool.length; i++) S.mistPool[i].mesh.visible = false;
      } else {
        const tSec = (now || 0) * 0.001;
        S.mistMat.opacity = Math.min(0.28, mistLvl * 0.26);
        if (S.scene.fog && S.scene.fog.color) S.mistMat.color.copy(S.scene.fog.color).lerp(S.todColors.hemiDay, 0.35);
        for (let i = 0; i < S.mistPool.length; i++) {
          const mp = S.mistPool[i];
          const zRel = ((mp.baseZ - ((S.totalZ * 0.42) % 124)) + 124) % 124 + 12;
          const fBuf = LOOK_BEHIND + zRel / ROAD_SEG_LEN;
          if (fBuf < 2 || fBuf >= TOTAL_SEGS - 1) { mp.mesh.visible = false; continue; }
          const pi = Math.floor(fBuf), pf = fBuf - pi;
          mp.mesh.visible = true;
          place(mp.mesh, pi, mp.side * (mp.offX + Math.sin(tSec * .22 + mp.phase) * 3.5), mp.offY + Math.cos(tSec * .18 + mp.phase) * .7, pf);
          mp.mesh.lookAt(S.camera.position);
        }
      }
    }

    if(race.cameraShot) {
      for(const wheel of S.playerGroup.userData.wheels || []) wheel.rotation.x=p.z*ROAD_SEG_LEN/segLen/wr;
      S.rivalPool.forEach((entry,i)=>{
        const v=race.rivals[i];
        if(v)for(const wheel of entry.mesh.userData.wheels || [])
          wheel.rotation.x=v.z*ROAD_SEG_LEN/segLen/(entry.mesh.userData.wheelR||.33);
      });
    }
    window.NFSCarModels.updateAppearance?.(S.playerGroup,race.time,S.todState?.nightFactor||0,reduced||paused);
    updateTyreEffects(race, stepDt, segLen, basePct, rainAmt, braking, reduced);

    if (S.landmarkPool.length) {
      for (let i = 0; i < S.landmarkPool.length; i++) {
        const lm = S.landmarkPool[i];
        if (!lm.obj.visible) continue;
        S.tmpSphere.center.copy(lm.obj.position);
        S.tmpSphere.radius = lm.radius || 28;
        if (!S.frustum.intersectsSphere(S.tmpSphere)) lm.obj.visible = false;
      }
    }

    // Project floating rival pips onto 2D screen space
    if (S.rivalPips && S.rivalPips.length) {
      const projected = [];
      for (const pip of S.rivalPips) {
        S.tmpVec.set(pip.worldX, pip.worldY, pip.worldZ).project(S.camera);
        if (S.tmpVec.z < -1 || S.tmpVec.z > 1) continue;
        const sx2 = (S.tmpVec.x * 0.5 + 0.5) * w, sy2 = (-S.tmpVec.y * 0.5 + 0.5) * h;
        if (pip.alpha > .12 && sx2 >= 24 && sx2 <= w - 24 && sy2 >= 52 && sy2 <= h - 40) {
          projected.push({ x: sx2, y: sy2, name: pip.name, model: pip.model, pos: pip.pos, ghost: pip.ghost, alpha: pip.alpha, distance: pip.distance });
        }
      }
      // Prioritize the nearest competitors instead of stacking names over the next bend.
      S.rivalPips = projected.sort((a,b)=>a.distance-b.distance);
    }

    // Subtle warm additive glow halos around closest visible streetlamps at dusk/night
    if (S.lampHaloPool && S.lampHaloPool.length) {
      const nf = S.todState ? S.todState.nightFactor : 0;
      if (nf <= 0.14) {
        for (let i = 0; i < S.lampHaloPool.length; i++) S.lampHaloPool[i].visible = false;
      } else {
        S.lampHaloMat.opacity = Math.min(0.54, (nf - 0.14) * 0.68);
        const lampSrc = S.visibleLamps;
        let hi = 0;
        for (let i = 0; i < lampSrc.length && hi < S.lampHaloPool.length; i++) {
          const lm = lampSrc[i];
          if (!lm || !lm.visible || lm.position.z < -2 || lm.position.z > 125) continue;
          // Follow exact rotated lamp arm offset (+1.15m local X) so halos lock onto luminaires on curves!
          const ry = lm.rotation.y || 0;
          const halo = S.lampHaloPool[hi++];
          halo.visible = true;
          halo.position.set(
            lm.position.x + Math.cos(ry) * 1.15,
            lm.position.y + 5.85,
            lm.position.z - Math.sin(ry) * 1.15
          );
          halo.lookAt(S.camera.position);
        }
        for (; hi < S.lampHaloPool.length; hi++) S.lampHaloPool[hi].visible = false;
      }
    }

    // Project golden sun flare screen coordinates (fades at dusk/night & skips behind hills!)
    S.sunScreen = null;
    if (S.dayNightCfg && !isStageRain) {
      const nf = S.todState ? S.todState.nightFactor : 0;
      // Flare, cloud lighting and shadows share one local solar direction.
      const sunX=S.solarX, sunY=S.solarY, sunZ=S.solarZ;
      if (sunZ > 0 && sunY > 4 && nf < 0.72) {
        S.tmpVec.set(sunX, sunY, sunZ).project(S.camera);
        if (S.tmpVec.z > -1 && S.tmpVec.z < 1) {
          const fx2 = (S.tmpVec.x * 0.5 + 0.5) * w;
          const fy2 = (-S.tmpVec.y * 0.5 + 0.5) * h;
          if (fx2 >= -80 && fx2 <= w + 80 && fy2 >= -60 && fy2 <= h * 0.75) {
            // Check highest hill crest elevation angle along the visible road ahead
            const sunElev = sunY / Math.max(1, Math.hypot(sunX, sunZ));
            let blocked = false;
            const camY = S.camera.position.y;
            for (let k = LOOK_BEHIND + 4; k <= TOTAL_SEGS; k += 4) {
              const dz = Math.max(1, zs[k] - S.camera.position.z);
              if ((ys[k] + 2.2 - camY) / dz > sunElev) { blocked = true; break; }
            }
            if (!blocked) {
              const rainFade = Math.max(0, 1 - rainAmt * 1.4);
              const edgeFade = Math.max(0, Math.min(1, 1 - Math.abs(S.tmpVec.x) * 0.55));
              const duskWarm = Math.max(0, 1 - nf * 1.45);
              S.sunScreen = { x: fx2, y: fy2, alpha: duskWarm * rainFade * edgeFade * (sunY < 28 ? sunY / 28 : 1) };
            }
          }
        }
      }
    }

    S.canvas.style.display = 'block';
    S.cabinWipe=window.GTDriverCockpit?.updateWipers?.(S.playerGroup,race,rainAmt,stepDt)||0;
    window.GTDriverCockpit?.updateMirror?.(S.playerGroup,S.camera,window.NFS_GAME?.save.settings.mirror!==false&&!race.cameraShot,document.getElementById('rearView'));
    if(!warming)drawMirror(race,now,grade,false);
    S.renderer.info.reset();
    S.sun.shadow.radius=2.1+rainAmt*3.6+S.todState.nightFactor;
    window.GTLighting?.update(window.THREE,S.renderer,S.scene,S.camera,race.stage,PERF.tier,stepDt,S.roadMat,S.groundMesh.material,S.todState.nightFactor);
    // Adjacent cars can start just outside a portrait camera. Submit their
    // buffers and materials behind the loader before the field pulls away.
    const uncull = warming ? [] : null;
    if (warming) {
      // Reuse the real batches so the linked shaders remain resident. The
      // remaining loader frames restore ordinary visibility before reveal.
      S.chevronPool[0].visible = true;
      for (const fx of [S.tyreFX.wakes, S.tyreFX.marks]) {
        fx.mesh.geometry.setDrawRange(0,6);
        fx.mesh.visible=true;
      }
      const submit = root => root.traverseVisible(part => {
        if (part.isMesh && part.frustumCulled) {
          uncull.push(part);
          part.frustumCulled = false;
        }
      });
      // The mirror renders to the tone-mapped default framebuffer, while
      // the main view uses a linear render target. Each needs its own linked
      // shader variant. Warm both with the complete visible starting field.
      submit(S.scene);
    }
    try {
      if(warming){
        drawMirror(race,now,grade,true);
        S.renderer.info.reset();
      }
      if (S.postFx) {
        S.postFx.render(S.renderer, S.scene, S.camera, {
          speed: p.speed || 0,
          wet: rainAmt,
          solar:S.sun, haze: Math.max(race.fx.fog||0,race.fx.dust||0,rainAmt*.6),
          topSpeed: pTopSpd,
          nitro: !!(p.nitroOn || p.nitroActive),
          reduced,
          cockpit: seatView,
          mobile: S.isMob,
          cinematic: !!(race.cameraShot||race.loading||race.attract||warming||race.state!=='racing'||race.countdown>0),
          action: S.actionFx,
          nightFactor: S.todState ? S.todState.nightFactor : 0,
          tier: PERF.tier
        });
      } else {
        S.renderer.render(S.scene, S.camera);
      }
    } finally {
      if (uncull) for (const part of uncull) part.frustumCulled = true;
    }
    if (race.cameraShot) S.overlayCanvas.style.display='none';
    else renderOverlay(race, camMode, paused ? 0 : now, w, h);
    return true;
  }

  // Attract uses the same renderer as the race, not another WebGL context.
  function prepareAttract(stage,host) {
    if(!host||S.attractMode||!isSupported())return false;
    if((PERF.detected?PERF.autoTier:detectTier())==='low')return false;
    if(!ensureInit())return false;
    S.attractMode=true;
    S.attractSetup={tier:PERF.tier,scale:PERF.resScale,css:S.canvas.style.cssText};
    applyTier('med');PERF.resScale=1;
    host.appendChild(S.canvas);
    S.canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;z-index:0;';
    S.lastDpr=0;
    return Promise.resolve(prepare(stage));
  }
  function endAttract() {
    if(!S.attractMode)return;
    const old=S.attractSetup;S.attractMode=false;S.attractSetup=null;
    hide();
    if(S.canvas){document.body.insertBefore(S.canvas,document.getElementById('app')||null);S.canvas.style.cssText=old?.css||'position:fixed;inset:0;width:100vw;height:100vh;display:none;pointer-events:none;z-index:6;';S.canvas.style.display='none';}
    if(old){applyTier(old.tier);PERF.resScale=old.scale;}
    S.rig=null;S.lastDpr=0;S.stageKey='';S.playerKey='';PERF.lastT=0;
  }
  function hide() {
    window.GTDriverCockpit?.leaveLook?.();
    if(S.playerGroup)window.GTDriverCockpit?.setActive?.(S.playerGroup,false);
    if (S.canvas) S.canvas.style.display = 'none';
    if (S.overlayCanvas) S.overlayCanvas.style.display = 'none';
  }

  function getCurrentZone() {
    return S.currentZone ? Object.assign({}, S.currentZone) : null;
  }

  function getPerf() {
    const inf = S.renderer && S.renderer.info ? S.renderer.info.render : null;
    return {
      fps: Math.round(PERF.fps * 10) / 10,
      tier: PERF.tier,
      dpr: S.renderer ? S.renderer.getPixelRatio() : effectiveDpr(),
      drawCalls: inf ? inf.calls : 0,
      triangles: inf ? inf.triangles : 0
    };
  }

  function getTimeOfDay() {
    return Object.assign({}, S.todState);
  }

  function syncGroundSurface(stage) {
    if (!S.groundMesh || !stage) return;
    const key = stage.id || 'default';
    if (S.stageKey !== key) return;
    const cover = window.Districts?.surfaceMap?.(key, 'cover');
    if (cover && !S.groundMesh.material.map?._gtCover) {
      const c = cover.clone();
      c.repeat.set(96, 96);
      c._gtCover = true;
      if (S.groundMesh.material.map && !S.groundMesh.material.map._nfsShared) S.groundMesh.material.map.dispose();
      S.groundMesh.material.map = c;
      S.groundMesh.material.needsUpdate = true;
    }
    if (S.bermMat && !S.bermMat.map?._gtGrit) {
      const grit = window.Districts?.surfaceMap?.(key, 'gravel');
      if (grit) {
        if (S.bermMat.map && S.bermMat.map._nfsOwned) S.bermMat.map.dispose();
        const g = grit.clone();
        g.repeat.set(.5, 2.13);
        g._nfsOwned = true;
        g._gtGrit = true;
        S.bermMat.color.set(stage.weather === 'rain' ? 0xabaeb1 : 0xd9c6b4);
        S.bermMat.map = g;
        S.bermMat.needsUpdate = true;
      }
    }
  }
  function endShot() {
    S.rig=null;
    PERF.lastT=0;
  }
  window.NFSThreeRace = { endShot, isSupported, prepare, prepareAttract, endAttract, waitForGrid, syncGroundSurface, render, hide, resetDestructibles, getCurrentZone, getPerf, getTimeOfDay, supportsHazards: true, supportsPotholes: true, getError: () => _lastError };
})();
