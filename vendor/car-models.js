/* ============================================================================
 * NFS II — PAKISTAN : vendor/car-models.js
 * Shared high-detail sculpted 3D car builder (Three.js UMD 0.149.0).
 * Used by BOTH the Garage 3D Showroom (detail: 'high') and the 3D WebGL
 * Race Renderer (detail: 'race') so cars look cohesive and detailed everywhere.
 * ============================================================================ */
(function () {
  'use strict';

  const PLATE_CACHE = new Map();
  const PLATE_MAT_CACHE = new Map();
  const GEO_CACHE = new Map();
  let SHARED_MATS = null;
  let SOFT_SHADOW_TEX = null;
  let FLAKE_TEX = null;
  let TRUCK_ART_TEX = null;
  let TRUCK_ART_MAT = null;

  function markOwned(tex) {
    if (tex) tex._nfsOwned = true;
    return tex;
  }

  function markShared(obj) {
    if (obj) {
      obj._nfsShared = true;
      if (!obj.userData) obj.userData = {};
      obj.userData._nfsShared = true;
    }
    return obj;
  }

  function getUnitBox() {
    let g = GEO_CACHE.get('unitBox');
    if (!g) {
      g = markShared(new window.THREE.BoxGeometry(1, 1, 1));
      GEO_CACHE.set('unitBox', g);
    }
    return g;
  }

  function getUnitPlane() {
    let g = GEO_CACHE.get('unitPlane');
    if (!g) {
      g = markShared(new window.THREE.PlaneGeometry(1, 1));
      GEO_CACHE.set('unitPlane', g);
    }
    return g;
  }

  function getCylGeo(rTop, rBot, h, seg) {
    const key = 'cyl|' + rTop.toFixed(3) + '|' + rBot.toFixed(3) + '|' + h.toFixed(3) + '|' + seg;
    let g = GEO_CACHE.get(key);
    if (!g) {
      g = markShared(new window.THREE.CylinderGeometry(rTop, rBot, h, seg));
      GEO_CACHE.set(key, g);
    }
    return g;
  }

  function getTorusGeo(r, tube, rs, ts, arc) {
    const a = arc == null ? Math.PI * 2 : arc;
    const key = 'tor|' + r.toFixed(3) + '|' + tube.toFixed(3) + '|' + rs + '|' + ts + '|' + a.toFixed(3);
    let g = GEO_CACHE.get(key);
    if (!g) {
      g = markShared(new window.THREE.TorusGeometry(r, tube, rs, ts, a));
      GEO_CACHE.set(key, g);
    }
    return g;
  }

  function getSoftShadowTexture() {
    if (SOFT_SHADOW_TEX) return SOFT_SHADOW_TEX;
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(128, 128, 18, 128, 128, 122);
    g.addColorStop(0, 'rgba(2,4,9,0.95)');
    g.addColorStop(0.36, 'rgba(2,4,9,0.78)');
    g.addColorStop(0.68, 'rgba(3,5,11,0.34)');
    g.addColorStop(1, 'rgba(3,5,11,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    SOFT_SHADOW_TEX = markOwned(new window.THREE.CanvasTexture(cv));
    return SOFT_SHADOW_TEX;
  }

  function getFlakeTexture() {
    if (FLAKE_TEX) return FLAKE_TEX;
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 256, 256);
    // Dense multi-scale metallic mica flake pattern for crisp showroom clearcoat sparkle
    let seed = 19950814;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 4200; i++) {
      const x = Math.floor(rnd() * 256);
      const y = Math.floor(rnd() * 256);
      const v = Math.floor(84 + rnd() * 155);
      const sz = rnd() > 0.85 ? 2 : 1;
      c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      c.fillRect(x, y, sz, sz);
    }
    const tex = markOwned(new window.THREE.CanvasTexture(cv));
    if (window.THREE.RepeatWrapping !== undefined) {
      tex.wrapS = window.THREE.RepeatWrapping;
      tex.wrapT = window.THREE.RepeatWrapping;
    }
    if (tex.repeat && tex.repeat.set) tex.repeat.set(6, 6);
    FLAKE_TEX = tex;
    return FLAKE_TEX;
  }

  function getTruckArtTexture() {
    if (TRUCK_ART_TEX) return TRUCK_ART_TEX;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const c = cv.getContext('2d');
    // Rich hand-painted crimson lacquer base with multi-border gold/emerald/turquoise framing
    const bg = c.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#8d1c28'); bg.addColorStop(0.5, '#6d131d'); bg.addColorStop(1, '#4d0c14');
    c.fillStyle = bg; c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#f8cb4b'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 246);
    c.strokeStyle = '#189664'; c.lineWidth = 4; c.strokeRect(14, 14, 484, 228);
    c.strokeStyle = '#2da8d8'; c.lineWidth = 2; c.strokeRect(20, 20, 472, 216);
    // Emerald top header band with crisp Urdu-styled flourish & text
    c.fillStyle = '#0f6a46'; c.fillRect(22, 22, 468, 42);
    c.strokeStyle = '#f8d264'; c.lineWidth = 2; c.strokeRect(24, 24, 464, 38);
    c.fillStyle = '#fff2be'; c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('✦  PAKISTAN  ·  MASHALLAH  ✦', 256, 44);
    // Six ornate multi-ring floral & peacock medallions
    const cols = ['#1c9b64', '#f06828', '#f8d44e', '#df3868', '#2c88cc', '#f49024'];
    for (let i = 0; i < 6; i++) {
      const rx = 62 + i * 77, ry = 132;
      c.fillStyle = '#132030';
      c.beginPath(); c.arc(rx, ry, 34, 0, Math.PI * 2); c.fill();
      // Scalloped petals
      c.fillStyle = cols[i % cols.length];
      for (let p = 0; p < 12; p++) {
        const pa = (p / 12) * Math.PI * 2;
        c.beginPath(); c.arc(rx + Math.cos(pa) * 24, ry + Math.sin(pa) * 24, 8, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#f8d44e';
      c.beginPath(); c.arc(rx, ry, 20, 0, Math.PI * 2); c.fill();
      c.fillStyle = cols[(i + 3) % cols.length];
      c.beginPath(); c.arc(rx, ry, 12, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff6cc';
      c.beginPath(); c.arc(rx, ry, 5, 0, Math.PI * 2); c.fill();
    }
    // Lower royal-blue geometric diamond & gold triangle trim band
    c.fillStyle = '#103452'; c.fillRect(22, 190, 468, 42);
    for (let i = 0; i < 19; i++) {
      const dx = 34 + i * 24;
      c.fillStyle = i % 2 === 0 ? '#f8cb4b' : '#f05a2c';
      c.beginPath();
      c.moveTo(dx, 196); c.lineTo(dx + 10, 211); c.lineTo(dx, 226); c.lineTo(dx - 10, 211);
      c.closePath(); c.fill();
      c.fillStyle = '#189664';
      c.beginPath(); c.arc(dx, 211, 3, 0, Math.PI * 2); c.fill();
    }
    TRUCK_ART_TEX = markOwned(new window.THREE.CanvasTexture(cv));
    if ('colorSpace' in TRUCK_ART_TEX) TRUCK_ART_TEX.colorSpace = window.THREE.SRGBColorSpace;
    else TRUCK_ART_TEX.encoding = window.THREE.sRGBEncoding;
    return TRUCK_ART_TEX;
  }

  function getBeamRibbonMat() {
    if (SHARED_MATS && SHARED_MATS._beamRibbon) return SHARED_MATS._beamRibbon;
    const THREE = window.THREE;
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const c = cv.getContext('2d');
    const gY = c.createLinearGradient(0, 128, 0, 0);
    gY.addColorStop(0.0, 'rgba(255,244,218,0.55)');
    gY.addColorStop(0.28, 'rgba(255,232,188,0.22)');
    gY.addColorStop(0.72, 'rgba(255,222,168,0.05)');
    gY.addColorStop(1.0, 'rgba(255,220,160,0.0)');
    c.fillStyle = gY;
    c.fillRect(0, 0, 64, 128);
    // Soft horizontal Gaussian vignette so edges never read as sharp cone borders
    c.globalCompositeOperation = 'destination-in';
    const gX = c.createLinearGradient(0, 0, 64, 0);
    gX.addColorStop(0.0, 'rgba(255,255,255,0)');
    gX.addColorStop(0.32, 'rgba(255,255,255,0.75)');
    gX.addColorStop(0.5, 'rgba(255,255,255,1)');
    gX.addColorStop(0.68, 'rgba(255,255,255,0.75)');
    gX.addColorStop(1.0, 'rgba(255,255,255,0)');
    c.fillStyle = gX;
    c.fillRect(0, 0, 64, 128);
    const tex = markOwned(new THREE.CanvasTexture(cv));
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    if (SHARED_MATS) SHARED_MATS._beamRibbon = mat;
    return mat;
  }

  function addSoftHeadBeams(parent, halfSpanX, heightY, frontZ, len) {
    const THREE = window.THREE;
    if (THREE.AdditiveBlending === undefined) return [];
    const baseMat = getBeamRibbonMat();
    if (!baseMat) return [];
    const mat = baseMat.clone();
    const geo = new THREE.PlaneGeometry(1.65, len);
    geo.rotateX(-Math.PI / 2 + 0.045);
    const out = [];
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(sx * halfSpanX, Math.max(0.34, heightY * 0.62), frontZ + len * 0.48);
      m.rotation.y = sx * 0.03;
      m.visible = false;
      parent.add(m);
      out.push(m);
    }
    return out;
  }

  function makePlateTexture(text, bg) {
    const key = (text || 'PAK-97') + '|' + (bg || '#ece7d6');
    if (PLATE_CACHE.has(key)) return PLATE_CACHE.get(key);
    const cv = document.createElement('canvas');
    cv.width = 320; cv.height = 112;
    const c = cv.getContext('2d');
    const txt = text || 'PAK-97';
    const isSindh = txt.startsWith('KHI');
    const isIct = txt.startsWith('ICT');
    const pg = c.createLinearGradient(0, 0, 0, 112);
    const base = bg || (isSindh ? '#f4e08a' : '#f4f0e4');
    pg.addColorStop(0, base); pg.addColorStop(1, isSindh ? '#dec668' : '#dcd6c4');
    c.fillStyle = pg; c.fillRect(0, 0, 320, 112);
    // Embossed double rim border
    c.strokeStyle = '#12151a'; c.lineWidth = 8; c.strokeRect(4, 4, 312, 104);
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2; c.strokeRect(10, 10, 300, 92);
    // Authentic regional badge stripe (ICT blue, Punjab/Sindh/KP/Balochistan emerald green)
    c.fillStyle = isIct ? '#164c90' : '#0b6b3e';
    c.fillRect(10, 10, 42, 92);
    c.fillStyle = '#f8f5ec';
    c.beginPath(); c.arc(31, 56, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = isIct ? '#164c90' : '#0b6b3e';
    c.beginPath(); c.arc(34, 53, 10, 0, Math.PI * 2); c.fill();
    // Corner mounting bolts
    c.fillStyle = '#5a6270';
    for (const [bx, by] of [[66, 20], [298, 20], [66, 92], [298, 92]]) {
      c.beginPath(); c.arc(bx, by, 4, 0, Math.PI * 2); c.fill();
    }
    // Embossed registration lettering with subtle highlight/shadow
    c.font = txt==='GT97' ? '900 77px Arial' : 'bold 56px "Arial Narrow", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText(txt, 185, 58);
    c.fillStyle = '#13171d'; c.fillText(txt, 184, 56);
    const tex = markOwned(new window.THREE.CanvasTexture(cv));
    if ('colorSpace' in tex) tex.colorSpace = window.THREE.SRGBColorSpace;
    else tex.encoding = window.THREE.sRGBEncoding;
    tex.anisotropy = 4;
    PLATE_CACHE.set(key, tex);
    return tex;
  }

  function getPlateMaterial(text, bg) {
    const key = (text || 'PAK-97') + '|' + (bg || '');
    if (PLATE_MAT_CACHE.has(key)) return PLATE_MAT_CACHE.get(key);
    const mat = markShared(new window.THREE.MeshBasicMaterial({ map: makePlateTexture(text, bg) }));
    PLATE_MAT_CACHE.set(key, mat);
    return mat;
  }

  function makePlateText() { return 'GT97'; }

  // Surveyed in the normalized car frame. Front then rear: centre height,
  // width, height and lateral offset in cm, signed outer face depth in mm.
  // Swift, Margalla, Alto and the Khyber rear already have dedicated plates.
  const mounts={
    merc70:[[34,55,13,0,2238],[66,55,13,0,-2264]],
    w123:[[56,53,13,0,2366],[71,53,13,0,-2334]],
    fx:[[42,53,13,0,1651],[42,53,13,0,-1562]],
    khyber:[[31,39,13,0,1838]],
    starlet:[[34,40,13,0,1840],[60,40,13,0,-1756]],
    sunny:[[48,55,13,0,2199],[72,47,13,0,-2062]],
    hilux:[[59,47,13,0,2385],[61,46,13,0,-2193]],
    audi100:[[49,50,13,0,2401],[79,53,13,0,-2301]],
    pajero:[[68,46,13,0,1981],[92,33,16,44,-1625]],
    mehran:[[49,39,13,0,1654],[47,43,13,0,-1656]],
    bolan:[[46,44,13,0,1531],[46,44,13,0,-1601]],
    corolla:[[45,45,13,0,2184],[51,44,13,0,-2190]],
    civic95:[[49,42,13,0,2201],[55,42,13,0,-2206]],
    civic96:[[44,48,13,0,2229],[82,48,13,0,-2120]],
    baleno99:[[46,41,13,0,2115],[75,36,16,0,-1983]],
    cuore2000:[[46,40,13,0,1703],[58,39,13,0,-1679]],
    santro2000:[[49,40,13,0,1782],[49,40,13,0,-1776]],
    cultus2000:[[38,45,13,0,1830],[67,55,16,0,-1768]],
    civic01:[[40,54,13,0,2228],[79,40,13,0,-2128]],
    accord03:[[47,54,13,0,2336],[86,55,13,0,-2259]],
    corolla02:[[42,38,17,0,2265],[82,42,13,0,-2187]],
  };
  function fitPlates(root,id){
    if(!mounts[id] || typeof document==='undefined')return;
    const T=window.THREE,key='GT97-'+id;
    let geo=GEO_CACHE.get(key);
    if(!geo){
      const positions=[],uv=[],indices=[];
      for(const [y,w,h,x,z] of mounts[id]){
        const side=Math.sign(z),i=positions.length/3;
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          positions.push((x+side*(u-.5)*w)/100,(y+(v-.5)*h)/100,z/1000);
          uv.push(u,v);
        }
        indices.push(i,i+1,i+2,i,i+2,i+3);
        // Recess the rim into curved bumpers. Sample the black border
        // on its sides rather than wrapping the registration around them.
        for(let k=0;k<4;k++){
          const j=positions.length/3;
          for(const v of [i+k,i+(k+1)%4]){
            const [px,py,pz]=positions.slice(3*v,3*v+3);
            positions.push(px,py,pz,px,py,pz-side*.036);
            uv.push(.006,.5,.006,.5);
          }
          indices.push(j,j+1,j+2,j+2,j+1,j+3);
        }
      }
      geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);
      GEO_CACHE.set(key,markShared(geo));
    }
    const plates=new T.Mesh(geo,getPlateMaterial(makePlateText()));
    plates.name='GT97';
    root.add(plates);
  }

  function getSharedMats() {
    if (SHARED_MATS) return SHARED_MATS;
    const THREE = window.THREE;
    SHARED_MATS = {
      glass: markShared(THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({ color: 0x0a1929, metalness: 0.86, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.03, transparent: true, opacity: 0.74, side: THREE.DoubleSide, envMapIntensity: 1.4 })
        : new THREE.MeshStandardMaterial({ color: 0x0a1929, metalness: 0.92, roughness: 0.05, transparent: true, opacity: 0.76, side: THREE.DoubleSide })),
      glassDark: markShared(new THREE.MeshStandardMaterial({ color: 0x06111c, metalness: 0.90, roughness: 0.06, transparent: true, opacity: 0.86, side: THREE.DoubleSide })),
      trim: markShared(new THREE.MeshStandardMaterial({ color: 0x161920, metalness: 0.18, roughness: 0.72 })),
      trimGloss: markShared(new THREE.MeshStandardMaterial({ color: 0x101318, metalness: 0.45, roughness: 0.30 })),
      seam: markShared(new THREE.MeshBasicMaterial({ color: 0x090b10 })),
      chrome: markShared(new THREE.MeshStandardMaterial({ color: 0xe6ecf4, metalness: 0.96, roughness: 0.10 })),
      mirrorGlass: markShared(new THREE.MeshStandardMaterial({ color: 0xc2d4e8, metalness: 0.98, roughness: 0.04 })),
      rubber: markShared(new THREE.MeshStandardMaterial({ color: 0x121418, metalness: 0.04, roughness: 0.92 })),
      rubberDark: markShared(new THREE.MeshStandardMaterial({ color: 0x080a0d, metalness: 0.03, roughness: 0.96 })),
      rimAlloy: markShared(new THREE.MeshStandardMaterial({ color: 0xd4dce6, metalness: 0.90, roughness: 0.18 })),
      rimSteel: markShared(new THREE.MeshStandardMaterial({ color: 0x8d97a3, metalness: 0.76, roughness: 0.34 })),
      rimGold: markShared(new THREE.MeshStandardMaterial({ color: 0xcfb468, metalness: 0.86, roughness: 0.24 })),
      disc: markShared(new THREE.MeshStandardMaterial({ color: 0x7e8692, metalness: 0.86, roughness: 0.30 })),
      caliper: markShared(new THREE.MeshStandardMaterial({ color: 0xb82424, metalness: 0.45, roughness: 0.38 })),
      reverse: markShared(new THREE.MeshStandardMaterial({ color: 0xf4f6fa, emissive: 0xdde6f2, emissiveIntensity: 0.22, roughness: 0.16 })),
      badgeRed: markShared(new THREE.MeshStandardMaterial({ color: 0xd02028, metalness: 0.5, roughness: 0.25 })),
      well: markShared(new THREE.MeshBasicMaterial({ color: 0x050608 })),
      shadow: markShared(new THREE.MeshBasicMaterial({ map: getSoftShadowTexture(), transparent: true, opacity: 0.84, depthWrite: false }))
    };
    return SHARED_MATS;
  }

  function addBox(parent, w, h, d, x, y, z, mat, cast) {
    const m = new window.THREE.Mesh(getUnitBox(), mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    if (cast) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m);
    return m;
  }

  function addWheel(parent, x, y, z, wr, tireW, wheelStyle, mats, high) {
    const THREE = window.THREE;
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const sideSign = x < 0 ? -1 : 1;

    // 1. Main cylindrical rubber tread
    const tireSeg = high ? 28 : 14;
    const tire = new THREE.Mesh(getCylGeo(wr, wr, tireW, tireSeg), mats.rubber);
    tire.rotation.z = Math.PI / 2;
    if (high) tire.castShadow = true;
    wg.add(tire);

    // 2. Sculpted outer sidewall shoulder.  A light version stays on race
    // wheels too, so the cars keep a convincing tyre/rim separation in chase
    // view instead of reading as four black cylinders.
    const shoulder = new THREE.Mesh(getTorusGeo(wr * 0.78, wr * (high ? 0.145 : 0.105), high ? 8 : 6, high ? 24 : 14), mats.rubberDark);
    shoulder.rotation.y = Math.PI / 2;
    shoulder.position.x = sideSign * (tireW * 0.42);
    wg.add(shoulder);
    if (high) {
      const innerShoulder = new THREE.Mesh(getTorusGeo(wr * 0.90, wr * 0.035, 7, 24), mats.rubber);
      innerShoulder.rotation.y = Math.PI / 2;
      innerShoulder.position.x = sideSign * (tireW * 0.49);
      wg.add(innerShoulder);
      // Fine raised tread ribs on showroom tyres; these are omitted in races
      // where they would be sub-pixel detail.
      for (const a of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        const rib = addBox(wg, tireW * 1.02, wr * 0.035, wr * 0.13, 0, Math.cos(a) * wr * 0.89, Math.sin(a) * wr * 0.89, mats.rubberDark);
        rib.rotation.x = -a;
      }
    }

    // 3. Rim outer lip & recessed dark inner barrel
    const rimR = wr * (wheelStyle === 'steel' ? 0.56 : 0.65);
    const innerBarrel = new THREE.Mesh(getCylGeo(rimR * 0.90, rimR * 0.90, tireW * 0.96, high ? 20 : 12), mats.rubberDark);
    innerBarrel.rotation.z = Math.PI / 2;
    wg.add(innerBarrel);

    const lip = new THREE.Mesh(getTorusGeo(rimR * 0.96, wr * 0.055, high ? 8 : 6, high ? 24 : 12), mats.rim);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = sideSign * (tireW * 0.49);
    wg.add(lip);

    // 4. Brake rotor disc + caliper visible behind spokes in high detail
    if (high && wheelStyle !== 'steel' && wheelStyle !== 'aero') {
      const disc = new THREE.Mesh(getCylGeo(rimR * 0.72, rimR * 0.72, 0.024, 18), mats.disc);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = sideSign * (tireW * 0.32);
      wg.add(disc);
      addBox(wg, 0.04, rimR * 0.34, rimR * 0.22, sideSign * (tireW * 0.34), rimR * 0.36, rimR * 0.22, mats.caliper);
    }

    // 5. Wheel face per style
    if (wheelStyle === 'steel' || wheelStyle === 'aero') {
      const cap = new THREE.Mesh(getCylGeo(rimR * 0.88, rimR * 0.84, 0.032, high ? 18 : 12), mats.rim);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = sideSign * (tireW * 0.48);
      wg.add(cap);
      if (high) {
        const holes = wheelStyle === 'aero' ? 8 : 6;
        for (let i = 0; i < holes; i++) {
          const a = (i / holes) * Math.PI * 2;
          const hole = addBox(wg, 0.025, wr * 0.075, wr * 0.095, sideSign * (tireW * 0.50), Math.cos(a) * rimR * 0.58, Math.sin(a) * rimR * 0.58, mats.trim);
          hole.rotation.x = a;
        }
      }
    } else if (wheelStyle === 'mesh' || wheelStyle === 'rally') {
      const spokes = high ? (wheelStyle === 'mesh' ? 8 : 6) : 5;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const sp = addBox(wg, 0.032, rimR * 1.72, wr * 0.078, sideSign * (tireW * 0.47), 0, 0, mats.rim);
        sp.rotation.x = a;
      }
    } else {
      const spokes = wheelStyle === 'chrome' ? 6 : 5;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const sp = addBox(wg, 0.036, rimR * 0.90, wr * 0.11, sideSign * (tireW * 0.47), Math.cos(a) * rimR * 0.45, Math.sin(a) * rimR * 0.45, mats.rim);
        sp.rotation.x = a;
      }
    }

    // Center hub cap
    const hub = new THREE.Mesh(getCylGeo(wr * 0.17, wr * 0.19, 0.046, 12), wheelStyle === 'chrome' ? mats.body : mats.chrome);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * (tireW * 0.49);
    wg.add(hub);
    if (high && wheelStyle !== 'steel') {
      // Five exposed lug nuts and a valve stem make alloy/rally wheels read
      // like machined parts under the showroom lighting.
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        const lug = new THREE.Mesh(getCylGeo(wr * 0.035, wr * 0.035, 0.022, 8), mats.chrome);
        lug.rotation.z = Math.PI / 2;
        lug.position.set(sideSign * (tireW * 0.515), Math.cos(a) * rimR * 0.30, Math.sin(a) * rimR * 0.30);
        wg.add(lug);
      }
      const valve = addBox(wg, 0.024, 0.050, 0.012, sideSign * (tireW * 0.52), rimR * 0.58, 0, mats.trim);
      valve.rotation.x = 0.20;
    }

    parent.add(wg);
    return wg;
  }

  function makeExtrudedSideShape(pts, width, bevel, mat, high) {
    const THREE = window.THREE;
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();
    const depth = Math.max(0.1, width - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0.002,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: high ? 3 : 1
    });
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    if (high) { mesh.castShadow = true; mesh.receiveShadow = true; }
    return mesh;
  }

  /*
   * A small, reusable surface pass layered over the chassis recipes below.
   * It matters more than another primitive body shell: the eye reads panel
   * breaks, reflected glass, sill lines and grille depth before it reads the
   * silhouette.  Keep the race version restrained (the grid may contain eight
   * cars), while the showroom version gets the full hand-built treatment.
   */
  function addSurfaceDetailPass(parent, spec) {
    const {
      id, L, W, H, cabW, beltY, clearance, bF, bR, rF, rR,
      noseY, high, isVan, isBig, isPickup, isSport, isMerc,
      accentTrimMat, mats
    } = spec;
    const cabinLen = Math.max(0.28, rF - rR);
    const cabinMid = (rF + rR) * 0.5;
    const cabH = Math.max(0.20, H - beltY);
    const sideX = cabW * 0.5 + 0.010;

    // A separate roof skin gives boxy classics a crisp roof plane and sports
    // saloons a clean painted highlight instead of one undifferentiated mesh.
    addBox(parent, cabW * 0.82, 0.018, cabinLen * 0.70, 0, H + 0.008, cabinMid, mats.body);
    if (high && !isVan && !isPickup) {
      // A restrained smoked sunroof panel; keeping it inset avoids turning a
      // whole painted roof into a black slab on family cars.
      addBox(parent, cabW * 0.44, 0.010, cabinLen * 0.36, 0, H + 0.018, cabinMid - cabinLen * 0.04, mats.trimGloss);
    }

    for (const sx of [-1, 1]) {
      // Window reflections are deliberately thin: they make every side window
      // read as individual glazing at race distance without hiding the cabin.
      const frontWin = Math.max(0.16, (bF - (bF + bR) * 0.5) * 0.70);
      const rearWin = Math.max(0.14, ((bF + bR) * 0.5 - bR) * 0.70);
      const frontZ = (bF + (bF + bR) * 0.5) * 0.5;
      const rearZ = (bR + (bF + bR) * 0.5) * 0.5;
      addBox(parent, 0.014, cabH * 0.17, frontWin, sx * sideX, beltY + cabH * 0.57, frontZ, mats.mirrorGlass);
      if (!isPickup) addBox(parent, 0.014, cabH * 0.14, rearWin, sx * sideX, beltY + cabH * 0.50, rearZ, mats.glass);

      // Long, low body crease and a lower door relief give the broad sedan
      // flanks their 1990s sheet-metal character.
      addBox(parent, 0.012, 0.013, L * 0.62, sx * (W * 0.5 + 0.006), beltY - 0.115, -L * 0.02, mats.seam);
      addBox(parent, 0.012, 0.018, L * 0.49, sx * (W * 0.5 + 0.008), clearance + (beltY - clearance) * 0.30, -L * 0.02, accentTrimMat);
      if (high) {
        // Keyhole/lock bead and a tiny side repeater: modest details with a
        // disproportionate payoff when the garage camera gets close.
        const lock = new window.THREE.Mesh(getCylGeo(0.012, 0.012, 0.012, 8), mats.chrome);
        lock.rotation.z = Math.PI / 2;
        lock.position.set(sx * (W * 0.5 + 0.011), beltY - 0.10, bF - 0.22);
        parent.add(lock);
        addBox(parent, 0.016, 0.030, 0.052, sx * (W * 0.5 + 0.012), beltY - 0.02, bF + 0.055, mats.amber);
      }
    }

    // Recessed grille slats, not a flat black sticker.  They are shared by
    // every recipe while the model-specific lamps/badges remain below.
    const grilleY = clearance + (noseY - clearance) * 0.57;
    const grilleZ = L * 0.5 + 0.050;
    const slats = high ? 5 : 3;
    for (let i = 0; i < slats; i++) {
      const t = slats === 1 ? 0.5 : i / (slats - 1);
      addBox(parent, W * (isBig ? 0.43 : 0.34), 0.011, 0.022, 0, grilleY - 0.055 + t * 0.11, grilleZ, mats.trimGloss);
    }
    if (isSport && high) {
      // Shallow bonnet vents differentiate the tuned Hondas/Lancer/E30 from
      // everyday saloons without changing collision geometry.
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const vent = addBox(parent, 0.010, 0.008, L * 0.085, sx * W * (0.17 + i * 0.045), noseY + 0.016, L * 0.28, mats.trim);
          vent.rotation.x = -0.10;
        }
      }
    }
    if (isVan || isBig || isPickup) {
      // Practical cars receive a real-looking sill/step rather than a floating
      // body: it is especially visible on the Bolan, Pajero and Hilux.
      for (const sx of [-1, 1]) addBox(parent, 0.10, 0.026, L * 0.42, sx * (W * 0.5 + 0.030), clearance + 0.045, -L * 0.02, mats.trim);
    }
  }

  // Model-specific visual & silhouette recipes for all 21 Pakistani classics
  // Global chassis equivalents:
  //   fx: Alto SS80 | mehran: Alto CA71/SB308 | khyber: Cultus SA310 | swift: Swift EA/SF413
  //   starlet: EP80 | city95: City SX8 | bolan: Carry ST90
  //   hilux: N80 | margalla: Swift Sedan SF413 | civic95: EG8 | civic96: EK
  //   corolla: AE101 | sunny: Sentra B13 | pajero: L040/V20
  //   merc70: W114 | w123: W123 | audi100: C3
  const MODEL_PROFILES = {
    fx:       { nose: 'fx',      tail: 'hatch',   belt: 0.54,  noseY: 0.455,tailY: 0.55, cabW: 0.85, rF: 0.07, rR: -0.38, bF: 0.24, bR: -0.46, bumpers: 'black',   trim: 'black',  wheels: 'steel',  rearWiper: false },
    mehran:   { nose: 'mehran',  tail: 'hatch',   belt: 0.56,  noseY: 0.495,tailY: 0.565,cabW: 0.86, rF: 0.10, rR: -0.36, bF: 0.26, bR: -0.45, bumpers: 'black',   trim: 'black',  wheels: 'steel',  rearWiper: true  },
    khyber:   { nose: 'khyber',  tail: 'hatch',   belt: 0.55,  noseY: 0.48, tailY: 0.55, cabW: 0.87, rF: 0.12, rR: -0.37, bF: 0.26, bR: -0.46, bumpers: 'black',   trim: 'black',  wheels: 'steel',  spoiler: 'hatchLip', rearWiper: true },
    swift:    { nose: 'swift',   tail: 'hatch',   belt: 0.52,  noseY: 0.43, tailY: 0.545,cabW: 0.84, rF: 0.08, rR: -0.34, bF: 0.30, bR: -0.44, bumpers: 'body',    trim: 'black',  wheels: 'alloy',  spoiler: 'hatchLip', fogLamps: true, rearWiper: true },
    starlet:  { nose: 'starlet', tail: 'hatch',   belt: 0.54,  noseY: 0.455,tailY: 0.555,cabW: 0.85, rF: 0.10, rR: -0.36, bF: 0.27, bR: -0.45, bumpers: 'body',    trim: 'black',  wheels: 'alloy',  spoiler: 'hatchLip', rearWiper: true },
    city95:   { nose: 'city95',  tail: 'sedan',   belt: 0.535, noseY: 0.445,tailY: 0.545,cabW: 0.85, rF: 0.13, rR: -0.20, bF: 0.30, bR: -0.35, bumpers: 'body',    trim: 'black',  wheels: 'alloy' },
    bolan:    { nose: 'bolan',   tail: 'tall',    belt: 0.52,  noseY: 0.48, tailY: 0.54, cabW: 0.96, rF: 0.41, rR: -0.45, bF: 0.48, bR: -0.48, bumpers: 'black',   trim: 'black',  wheels: 'steel',  roofRack: 'basket', slidingTrack: true },
    hilux:    { nose: 'hilux',   tail: 'tall',    belt: 0.56,  noseY: 0.52, tailY: 0.55, cabW: 0.86, rF: 0.14, rR: -0.06, bF: 0.27, bR: -0.09, bumpers: 'chrome',  trim: 'chrome', wheels: 'steel',  rollBar: true, flares: true, mudflaps: true },
    margalla: { nose: 'margalla',tail: 'sedan',   belt: 0.545, noseY: 0.465,tailY: 0.54, cabW: 0.84, rF: 0.13, rR: -0.21, bF: 0.28, bR: -0.34, bumpers: 'body',    trim: 'black',  wheels: 'alloy' },
    civic95:  { nose: 'civic95', tail: 'civic95', belt: 0.505, noseY: 0.415,tailY: 0.53, cabW: 0.83, rF: 0.10, rR: -0.22, bF: 0.31, bR: -0.36, bumpers: 'body',    trim: 'black',  wheels: 'alloy',  dualExhaust: true, fogLamps: true },
    civic96:  { nose: 'civic96', tail: 'civic96', belt: 0.525, noseY: 0.44, tailY: 0.54, cabW: 0.84, rF: 0.12, rR: -0.21, bF: 0.29, bR: -0.35, bumpers: 'body',    trim: 'black',  wheels: 'alloy',  spoiler: 'lip', dualExhaust: true, fogLamps: true },
    corolla:  { nose: 'corolla', tail: 'corolla', belt: 0.545, noseY: 0.46, tailY: 0.54, cabW: 0.84, rF: 0.14, rR: -0.21, bF: 0.29, bR: -0.35, bumpers: 'body',    trim: 'chrome', wheels: 'alloy' },
    sunny:    { nose: 'sunny',   tail: 'sedan',   belt: 0.545, noseY: 0.465,tailY: 0.54, cabW: 0.84, rF: 0.14, rR: -0.20, bF: 0.28, bR: -0.34, bumpers: 'body',    trim: 'chrome', wheels: 'alloy' },
    pajero:   { nose: 'pajero',  tail: 'tall',    belt: 0.55,  noseY: 0.53, tailY: 0.56, cabW: 0.90, rF: 0.13, rR: -0.44, bF: 0.25, bR: -0.47, bumpers: 'chrome',  trim: 'chrome', wheels: 'alloy',  roofRack: 'rails', bullBar: true, spareTire: true, flares: true, runningBoards: true, mudflaps: true, rearWiper: true },
    merc70:   { nose: 'merc70',  tail: 'merc',    belt: 0.55,  noseY: 0.54, tailY: 0.535,cabW: 0.81, rF: 0.11, rR: -0.20, bF: 0.25, bR: -0.32, bumpers: 'chrome',  trim: 'chrome', wheels: 'chrome' },
    w123:     { nose: 'w123',    tail: 'merc',    belt: 0.55,  noseY: 0.52, tailY: 0.54, cabW: 0.84, rF: 0.13, rR: -0.20, bF: 0.27, bR: -0.33, bumpers: 'chrome',  trim: 'chrome', wheels: 'chrome' },
    audi100:  { nose: 'audi100', tail: 'audi100', belt: 0.525, noseY: 0.435,tailY: 0.545,cabW: 0.85, rF: 0.13, rR: -0.24, bF: 0.32, bR: -0.39, bumpers: 'body',    trim: 'chrome', wheels: 'aero',   dualExhaust: true }
  };

  // A hand-painted mountain road on the tailgate and a five-panel floral
  // frieze along the bed. Each face has its own UVs so the dedication runs
  // left to right from behind the truck, and never wraps onto the roof.
  function paintTruckPanels(T) {
    const cv=document.createElement('canvas');
    cv.width=cv.height=512;
    const c=cv.getContext('2d');
    const gold='#ffd570', ivory='#fff4d7', blue='#004477', teal='#007468', red='#b92235';
    const rect=(color,...p)=>{ c.fillStyle=color; c.fillRect(...p); };
    const oval=(color,x,y,w,h,a=0)=>{
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,a,0,Math.PI*2); c.fill();
    };
    const poly=(color,...p)=>{
      c.fillStyle=color; c.beginPath(); c.moveTo(p[0],p[1]);
      for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
      c.closePath(); c.fill();
    };
    function rose(x,y,r) {
      for(let k=0;k<10;k++) {
        const a=k*Math.PI/5, dx=Math.cos(a)*r,dy=Math.sin(a)*r;
        oval(ivory,x+.62*dx,y+.62*dy,r*.41,r*.21,a);
        oval('#e6294b',x+.55*dx,y+.55*dy,r*.39,r*.15,a);
      }
      oval('#8c152e',x,y,r*.45,r*.45);
      oval(gold,x,y,r*.32,r*.32);
      oval('#341935',x,y,r*.15,r*.15);
    }
    function trim(y) {
      rect(blue,0,y-14,512,28);
      for(let x=0;x<=512;x+=32) {
        poly(gold,x-16,y,x,y-13,x+16,y,x,y+13);
        poly(red,x-11,y,x,y-10,x+11,y,x,y+10);
        oval(ivory,x,y,4,4);
        oval('#30b298',x+16,y-9,4,4);
        oval('#30b298',x+16,y+9,4,4);
      }
    }
    rect(red,0,0,512,512);
    rect(gold,10,9,492,246);
    rect(teal,14,13,484,238);
    rect('#073738',54,16,404,40);
    c.font='bold 23px Georgia, serif'; c.textAlign='center'; c.textBaseline='middle';
    c.fillStyle=ivory; c.fillText('PAKISTAN  ·  MASHALLAH',256,37,387);
    for(const x of [34,478]) for(let y=32;y<248;y+=41) rose(x,y,18);
    // Snowcaps and a sunlit river framed by the foothills.
    rect(gold,54,56,404,192);
    const sky=c.createLinearGradient(0,58,0,222);
    sky.addColorStop(0,'#0369b5'); sky.addColorStop(.4,'#83e3f8');
    sky.addColorStop(.6,'#ffe7a2'); sky.addColorStop(1,'#168682');
    c.save(); c.beginPath(); c.rect(59,61,394,182); c.clip();
    rect(sky,59,61,394,182);
    oval('#ffb045',290,116,32,32); oval(ivory,290,116,24,24);
    for(const [x,y,h] of [[111,101,71],[211,79,92],[363,94,74],[158,115,54]]) {
      poly('#4167a3',x-h,y+h,x,y,x+h,y+h);
      poly('#b6e3e9',x-h,y+h,x,y,x-h*.24,y+h*.56);
      poly(ivory,x-h*.49,y+h*.49,x,y,x+h*.46,y+h*.46,x+h*.21,y+h*.32,x+h*.27,y+h*.5,x,y+h*.22,x-h*.18,y+h*.39,x-h*.18,y+h*.28);
    }
    poly('#126675',59,126,205,163,348,153,453,126,453,178,59,182);
    rect('#149aae',59,174,394,69);
    for(let i=0;i<18;i++) rect(i%2?ivory:gold,273+Math.sin(i*4)*32,175+3.8*i,22+i,1.9);
    for(const flip of [false,true]) {
      c.save();
      if(flip) {c.translate(512,0);c.scale(-1,1);}
      poly('#0e844d',59,151,226,181,149,196,251,243,59,243);
      poly('#a4c739',59,184,149,196,251,243,224,243,126,202);
      for(let i=0;i<5;i++) {
        const x=85+i*25, y=207-i*5,h=flip?81-11*i:62-8*i;
        rect('#3a2024',x-2,y-h,4,h);
        for(let j=0;j<4;j++) poly(j%2?'#004738':'#083a30',x,y-h+j*h*.17,x-h*.21,y-h*.62+j*h*.17,x+h*.21,y-h*.62+j*h*.17);
      }
      rose(81,221,19);
      c.restore();
    }
    c.restore();
    trim(282);
    for(let i=0;i<5;i++) {
      const x=(i+.5)*102.4;
      rect(gold,x-49,322,98,172);
      rect(i%2?teal:blue,x-45,327,90,164);
      poly(red,x-40,479,x-40,368,x,333,x+40,368,x+40,479);
      oval('#082847',x,397,39,47);
      rose(x,397,34);
      for(const side of [-1,1]) {
        oval(gold,x+side*18,457,21,9,-side*.65);
        oval('#189758',x+side*18,457,18,6,-side*.65);
      }
      poly(gold,x-9,467,x,454,x+9,467,x,480);
    }
    trim(498);
    // Chips cluster on board joints and fasteners. Keep generation independent
    // of the race seed and use the same atlas for the whole field.
    for(let i=0;i<1100;i++) {
      const x=(i*197.12)%512, y=(i*i*3.617)%512;
      rect(i%3?'#43251947':'#ffe9ba61',x,y,1+i%4,.85);
    }
    for(const y of [8,55,249,307,324,481]) {
      rect('#341b27a6',0,y,512,3);
      rect('#fff5be91',0,y+3,512,1.5);
      for(let x=13;x<512;x+=26) {
        oval('#2d2433',x,y+1,3,3); oval(ivory,x-.7,y,1.8,1.8);
      }
    }
    const map=markShared(new T.CanvasTexture(cv));
    if('colorSpace' in map) map.colorSpace=T.SRGBColorSpace;
    else map.encoding=T.sRGBEncoding;
    map.anisotropy=4;
    return new T.MeshStandardMaterial({map,roughness:.58,metalness:.06});
  }

  // Paint, pressed trim and hardware are rigid. Bake the rack once, then
  // clone only its scene nodes. Lights and rolling wheels remain independent.
  let bedfordRack;
  function truckRack(T) {
    if(bedfordRack) return bedfordRack.clone();
    const rack=bedfordRack=new T.Group();
    rack.name='Bedford / painted cargo bed';
    const material=(color,metalness=.16,roughness=.54)=>new T.MeshStandardMaterial({color,metalness,roughness});
    const brass=material(0xe3ab4a,.49), steel=material(0xabb7af,.67,.34);
    const wood=material(0x882733), enamel=material(0x077266), iron=material(0x372e2f,.42);
    const paint=paintTruckPanels(T);
    const slab=(mat,w,h,d,x,y,z)=>addBox(rack,w,h,d,x,y,z,mat);
    function panel(x,y,z,yaw,width,height,top,bottom) {
      const g=new T.PlaneGeometry(width,height), uv=g.attributes.uv;
      for(let i=0;i<4;i++) uv.setY(i,1-(uv.getY(i)?top:bottom)/512);
      const mesh=new T.Mesh(g,paint);
      mesh.rotation.y=yaw; mesh.position.set(x,y,z);
      rack.add(mesh);
    }
    // Vertical staves sit proud of the panels. Sills clear the tyre tops.
    slab(wood,2.38,2.10,4.20,0,2.07,-1.18);
    slab(iron,1.67,.39,4.21,0,.805,-1.18);
    panel(0,2.235,-3.287,Math.PI,2.36,1.53,0,313);
    for(const y of [1.032,1.447,3.043]) {
      slab(enamel,2.5,.102,4.29,0,y,-1.18);
      slab(brass,2.516,.033,4.306,0,y+.026,-1.18);
    }
    for(const side of [-1,1]) {
      panel(side*1.196,2.24,-1.18,side*Math.PI/2,4.20,1.54,320,512);
      for(let i=0;i<=5;i++) {
        const z=-3.28+i*.84;
        slab(iron,.086,2.01,.089,side*1.228,2.035,z);
        slab(steel,.092,1.98,.065,side*1.238,2.035,z);
        slab(enamel,.032,1.39,.038,side*1.275,2.23,z);
        for(const y of [1.57,2.88]) slab(brass,.021,.078,.078,side*1.292,y,z).rotation.x=Math.PI/4;
        if(i<5) {
          slab(brass,.07,.161,.31,side*1.21,1.24,z+.42);
          slab(iron,.084,.086,.215,side*1.22,1.24,z+.42);
        }
      }
      const x=side*1.17;
      slab(steel,.053,1.97,.061,x,2.046,-3.328);
      for(const y of [1.645,2.545]) {
        slab(iron,.18,.184,.054,x,y,-3.367);
        slab(brass,.13,.11,.042,x,y,-3.408);
        slab(steel,.067,.254,.042,x,y-.045,-3.44);
      }
      // Soot-dark tail lamp housings, steel hinge barrels and bumper ends.
      slab(iron,.55,.285,.11,side*.863,1.237,-3.323);
      slab(steel,.47,.206,.028,side*.863,1.237,-3.388);
      slab(steel,.33,.076,.103,side*.435,1.444,-3.34);
      slab(iron,.101,.21,.06,side*.435,1.386,-3.41);
      slab(brass,.066,.11,.036,side*.435,1.39,-3.454);
      slab(brass,.18,.119,.065,side*1.094,.597,-3.445);
      // Mount the flaps and mirrors to the frame. A strapped fuel tank
      // and two scuffed steps sit in the gap between the axles.
      slab(iron,.378,.48,.058,side*1.026,.751,-2.395);
      slab(steel,.389,.044,.068,side*1.026,.535,-2.395);
      slab(iron,.23,.032,.032,side*1.15,1.77,1.584);
      slab(steel,.043,.044,.184,side*1.138,1.474,1.138);
      slab(iron,.35,.437,1.37,side*.998,.735,-.241);
      for(const z of [-.68,.19]) slab(steel,.36,.45,.069,side*.998,.735,z);
      for(const y of [.441,.634]) slab(steel,.302,.034,.619,side*1.084,y,.951);
    }
    // Scalloped chain fringe with reflector tabs and a stepped cab crown.
    for(let i=-9;i<=9;i++) {
      const h=.144+.11*Math.abs(Math.cos(i*.54));
      slab(steel,.022,h,.027,i*.119,.49-h/2,-3.35);
      slab(i%2?brass:enamel,.064,.064,.032,i*.119,.49-h,-3.35).rotation.z=Math.PI/4;
    }
    slab(wood,2.35,.68,.61,0,2.695,1.25);
    for(let i=-5;i<=5;i++) {
      const h=.485-.014*i*i;
      slab(enamel,.196,h,.578,i*.21,3.025+h/2,1.25);
      slab(brass,.206,.049,.602,i*.21,3.03+h,1.25);
      slab(steel,.09,.09,.04,i*.21,3.036+h*.49,1.56).rotation.z=Math.PI/4;
    }
    panel(0,2.715,1.568,0,2.21,.565,320,512);
    for(let i=0;i<5;i++) slab(steel,1.43,.031,.055,0,.874+i*.083,3.412);
    batchRaceCar(rack,[]);
    for(const child of rack.children) {
      child.receiveShadow=true;
      markShared(child.geometry);
      markShared(child.material);
    }
    return rack.clone();
  }

  function buildTrafficBox(colorHex, kind, high) {
    const THREE = window.THREE;
    const shMats = getSharedMats();
    const g = new THREE.Group();
    const isBus = kind === 'bus';
    const coachBenchmark=isBus&&!!window.GTBenchmark?.rollout;
    const isTruck = kind === 'truck';
    const isRick = kind === 'rickshaw';
    const W = isBus ? 2.55 : isTruck ? 2.48 : isRick ? 1.28 : 1.72;
    const L = isBus ? 7.8 : isTruck ? 6.6 : isRick ? 2.55 : 4.05;
    const H = isBus ? 3.05 : isTruck ? 3.2 : isRick ? 1.72 : 1.82;

    if (!isBus && !isTruck && !isRick) {
      return buildCar({ id: 'bolan', body: 'van', dims: [3.4, 1.48, 1.82], year: 1994 }, colorHex, { detail: 'race' });
    }

    const col = new THREE.Color(colorHex || (isBus ? '#c94038' : isTruck ? '#7f242c' : '#1d7d4f'));
    if (!THREE.ColorManagement?.enabled && col.convertSRGBToLinear) col.convertSRGBToLinear();
    const accCol = new THREE.Color(isTruck ? '#e6b53c' : isRick ? '#f2c842' : '#f0e7cf');
    if (!THREE.ColorManagement?.enabled && accCol.convertSRGBToLinear) accCol.convertSRGBToLinear();

    const mats = {
      body: new THREE.MeshStandardMaterial({ color: col, metalness: isRick ? 0.18 : isBus ? .19 : 0.36, roughness: isRick ? 0.48 : isBus ? .52 : 0.34 }),
      accent: new THREE.MeshStandardMaterial({ color: accCol, metalness: 0.2, roughness: 0.42 }),
      glass: isBus ? new THREE.MeshStandardMaterial({color:0x20343d,metalness:.28,roughness:.22,envMapIntensity:1.15}) : shMats.glassDark,
      trim: shMats.trim,
      rubber: shMats.rubber,
      rubberDark: shMats.rubberDark,
      rim: shMats.rimSteel,
      chrome: shMats.chrome,
      disc: shMats.disc,
      caliper: shMats.caliper,
      head: new THREE.MeshStandardMaterial({ color: 0xfff4d4, emissive: 0xffe2a0, emissiveIntensity: 0.85, roughness: 0.15 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffa62e, emissive: 0xff8210, emissiveIntensity: 0.5, roughness: 0.22 }),
      brake: new THREE.MeshStandardMaterial({ color: 0xc92222, emissive: 0xff2820, emissiveIntensity: 0.72, roughness: 0.2 }),
      plate: getPlateMaterial('GT97')
    };

    // Soft radial-gradient contact shadow
    const sh = new THREE.Mesh(getUnitPlane(), shMats.shadow);
    sh.scale.set(W * 1.48, L * 1.24, 1);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; g.add(sh);

    const wheels = [];
    let wr = 0.48;
    if (isBus && !TRUCK_ART_MAT) {
      TRUCK_ART_MAT = markShared(new THREE.MeshStandardMaterial({ map: getTruckArtTexture(), roughness: 0.48, metalness: 0.12 }));
    }

    if (isBus) {
      if(coachBenchmark){
        // A period short-wheelbase coach: shaped wheel arches and stepped
        // roofline, rather than a rectangular block enclosing its tyres.
        const contour=[[-L/2,.43]];
        for(const axle of [-L*.28,L*.30]){
          for(let j=0;j<=12;j++){
            const a=Math.PI-j*Math.PI/12;
            contour.push([axle+.57*Math.cos(a),.43+.60*Math.sin(a)]);
          }
        }
        contour.push([L/2,.43],[L/2,2.47],[L/2-.13,2.78],[L/2-.34,H],[-L/2+.28,H],[-L/2+.10,2.84],[-L/2,2.60]);
        const paint=mats.body.clone();paint.vertexColors=true;paint.roughness=.51;
        const shell=makeExtrudedSideShape(contour,W,.052,paint,true);
        const pos=shell.geometry.attributes.position,colors=new Float32Array(pos.count*3);
        for(let i=0;i<pos.count;i++){
          const y=pos.getY(i),z=pos.getZ(i),mud=.26*Math.max(0,1-y/1.03),
            patina=.028*Math.sin(z*4.2+y*1.2)+.025*Math.cos(z*9.1);
          colors.set([1-mud+patina,1-mud*.92+patina,1-mud*.69+patina],i*3);
        }
        shell.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
        g.add(shell);
        const gasket=mats.trim, chrome=mats.chrome;
        // Individually framed side glazing with recessed dark rubbers and
        // a slim sliding-window divider; retain the body collision envelope.
        for(const side of [-1,1]){
          const x=side*(W/2+.004);
          for(let i=0;i<6;i++){
            const z=-L*.405+i*L*.155;
            addBox(g,.036,.87,L*.139,x,2.04,z,gasket);
            addBox(g,.025,.76,L*.126,x+side*.023,2.045,z,mats.glass);
            addBox(g,.021,.73,.026,x+side*.04,2.04,z+L*.015,chrome);
            addBox(g,.026,.036,L*.128,x+side*.038,1.68,z,chrome);
          }
          // Body join, access panels and rubber side skirt at chassis.
          addBox(g,.032,.067,L*.86,x,1.52,0,mats.trim);
          addBox(g,.035,.055,L*.89,x,.51,0,mats.trim);
          for(const z of [-L*.12,L*.105]) {
            addBox(g,.019,.51,L*.16,x+side*.014,.92,z,mats.body);
            addBox(g,.024,.046,L*.10,x+side*.032,1.15,z,mats.trim);
          }
          addBox(g,.045,.21,.022,x+side*.024,1.35,L*.28,chrome);
        }
      }else{
        g.add(makeExtrudedSideShape([[-L / 2, 0.42], [L / 2, 0.42], [L / 2, 2.74], [L / 2 - 0.18, H], [-L / 2 + 0.1, H], [-L / 2, 2.74]], W, 0.06, mats.body, high));
        // Window band + cream/gold livery stripe + window pillar dividers
        addBox(g, W + 0.035, .96, L*.92, 0, 2.015, 0, mats.trim);
        addBox(g, W + 0.052, .82, L*.90, 0, 2.02, 0, mats.glass);
      }
      addBox(g, W + 0.06, 0.16, L * 0.98, 0, 1.46, 0, mats.accent);
      addBox(g, W + 0.055, 0.06, L * 0.98, 0, 0.92, 0, mats.accent);
      for (let i = -2; !coachBenchmark && i <= 2; i++) {
        addBox(g, W + 0.06, 0.92, 0.075, 0, 2.02, i * (L * 0.17), mats.trim);
      }
      // The body bevel projects 51 mm beyond the end of the profile.
      // Float the trim outside it so tail lamps and plates stay visible.
      const rear=-L/2-.075;
      addBox(g,2.23,1.03,.046,0,2.02,rear,mats.trim);
      addBox(g,2.13,.94,.045,0,2.02,rear-.016,mats.glass);
      addBox(g,.048,.94,.046,0,2.02,rear-.026,mats.rim);
      addBox(g,W*.95,.12,.045,0,1.445,rear,mats.accent);
      addBox(g,1.25,.57,.047,0,1.095,rear,TRUCK_ART_MAT);
      addBox(g,1.44,.058,.05,0,2.625,rear,mats.chrome);
      for (const sx of [-1,1]) {
        addBox(g,.46,.44,.05,sx*.921,1.04,rear,mats.trim);
        addBox(g,.36,.105,.05,sx*.921,1.164,rear-.038,mats.amber);
        addBox(g,.13,.087,.05,sx*.99,2.72,rear,mats.brake);
        addBox(g,.43,.27,.046,sx*1.075,.30,-L*.36,mats.rubberDark);
      }
      // Front destination board & windshield
      addBox(g, W * 0.88, 0.94, 0.06, 0, 2.02, L / 2 + 0.03, mats.glass);
      addBox(g, W * 0.62, 0.22, 0.07, 0, 2.66, L / 2 + 0.02, mats.trim);
      // Roof luggage rack + rails
      addBox(g, W * 0.84, 0.14, L * 0.56, 0, H + 0.08, -L * 0.08, mats.trim);
      addBox(g, W * 0.72, 0.22, L * 0.26, 0, H + 0.22, -L * 0.12, mats.accent);
      // Side mirrors + front/rear lamps + roof markers
      for (const sx of [-1, 1]) {
        addBox(g, 0.12, 0.30, 0.10, sx * (W / 2 + 0.16), 2.05, L / 2 - 0.12, mats.trim);
        addBox(g, 0.36, 0.20, 0.06, sx * .921, .985, rear-.038, mats.brake);
        addBox(g, 0.36, 0.20, 0.06, sx * W * 0.35, 0.95, L / 2 + 0.03, mats.head);
        addBox(g, 0.14, 0.12, 0.06, sx * W * 0.42, H - 0.12, L / 2 + 0.02, mats.amber);
      }
      addBox(g, 0.58, 0.18, 0.04, 0, 0.72, rear-.038, mats.plate);
      addBox(g, 0.58, 0.18, 0.04, 0, 0.72, L / 2 + 0.05, mats.plate);
      // Illuminated amber destination header + side clearance markers + rear exhaust
      addBox(g, W * 0.54, 0.12, 0.04, 0, 2.66, L / 2 + 0.055, mats.amber);
      for (const sx of [-1, 1]) {
        for (const mz of [-L * 0.34, 0, L * 0.34]) {
          addBox(g, 0.05, 0.09, 0.14, sx * (W / 2 + 0.03), 1.48, mz, mats.amber);
        }
      }
      const busExh = new THREE.Mesh(getCylGeo(0.055, 0.055, 0.32, 10), mats.chrome);
      busExh.rotation.x = Math.PI / 2;
      busExh.position.set(W * 0.34, 0.42, -L / 2 - 0.12);
      g.add(busExh);
      addBox(g, W * 1.02, 0.24, 0.18, 0, 0.52, -L / 2 - 0.04, mats.trim);
      addBox(g, W * 1.02, 0.24, 0.18, 0, 0.52, L / 2 + 0.04, mats.trim);
      for (const sx of [-1, 1]) {
        wheels.push(addWheel(g, sx * (W / 2 - 0.16), 0.48, L * 0.30, 0.48, 0.28, 'steel', mats, false));
        wheels.push(addWheel(g, sx * (W / 2 - 0.16), 0.48, -L * 0.28, 0.48, 0.32, 'steel', mats, false));
      }
    } else if (isTruck) {
      g.add(makeExtrudedSideShape([[.75,.46],[3.3,.46],[3.3,1.48],[2.31,1.62],[1.584,2.28],[.8,2.32]], W*.88,.06,mats.body,high));
      addBox(g,1.92,.87,.058,0,1.946,2.047,mats.glass).rotation.x=-.832;
      addBox(g,2.26,.54,.66,0,1.88,1.27,mats.glass);
      addBox(g,1.51,.504,.08,0,1.05,3.359,mats.trim);
      addBox(g,2.46,.17,.194,0,.59,-3.34,mats.trim);
      addBox(g,2.44,.22,.20,0,.56,3.34,mats.chrome);
      addBox(g,.568,.198,.056,0,1.235,-3.329,mats.plate);
      addBox(g,.568,.178,.051,0,.56,3.451,mats.plate);
      for(const side of [-1,1]) {
        addBox(g,.265,.15,.048,side*.783,1.237,-3.411,mats.brake);
        addBox(g,.136,.15,.048,side*1.007,1.237,-3.411,mats.amber);
        addBox(g,.105,.072,.062,side*1.089,3.042,-3.361,mats.brake);
        addBox(g,.116,.086,.059,side*1.054,3.06,1.583,mats.amber);
        for(const [r,z,mat] of [[.179,3.366,mats.chrome],[.132,3.404,mats.head]]) {
          const lamp=new THREE.Mesh(getCylGeo(r,r,.074,14),mat);
          lamp.rotation.x=Math.PI/2; lamp.position.set(side*.928,1.027,z); g.add(lamp);
        }
        addBox(g,.104,.28,.08,side*1.231,1.86,1.584,mats.trim);
        addBox(g,.38,.363,.047,side*1.026,.353,-2.395,mats.rubberDark);
        wheels.push(addWheel(g,side*1.08,.48,1.914,.48,.28,'steel',mats,false));
        wheels.push(addWheel(g,side*1.08,.48,-1.716,.48,.34,'steel',mats,false));
      }
      batchRaceCar(g,wheels);
      g.add(truckRack(THREE));
    } else {
      // Classic green-and-yellow Pakistani 3-wheeler auto-rickshaw!
      wr = 0.22;
      g.add(makeExtrudedSideShape([[-L / 2, 0.25], [L * 0.34, 0.25], [L * 0.49, 0.58], [L * 0.28, 1.06], [-L * 0.44, 1.06], [-L / 2, 0.72]], W, 0.04, mats.body, high));
      // Yellow canopy roof + chrome front guard
      addBox(g, W * 0.94, 0.64, L * 0.68, 0, 1.38, -0.18, mats.accent);
      addBox(g, W * 0.86, 0.36, 0.06, 0, 1.36, -0.18 - L * 0.35, mats.glass);
      addBox(g, W * 0.86, 0.44, 0.06, 0, 1.32, -0.18 + L * 0.35, mats.glass);
      addBox(g, W * 0.76, 0.06, 0.06, 0, 0.44, L / 2 + 0.04, mats.chrome);
      // Bright canopy trim stripe, front amber turn-signal pods, handlebar mirrors & rear mudflaps
      addBox(g, W * 0.96, 0.06, L * 0.69, 0, 1.09, -0.18, mats.chrome);
      for (const sx of [-1, 1]) {
        addBox(g, 0.18, 0.12, 0.05, sx * W * 0.34, 0.66, -L / 2 - 0.02, mats.brake);
        addBox(g, 0.09, 0.08, 0.06, sx * W * 0.32, 0.68, L / 2 + 0.02, mats.amber);
        addBox(g, 0.08, 0.10, 0.04, sx * W * 0.44, 1.12, L * 0.24, mats.chrome);
        addBox(g, 0.18, 0.14, 0.03, sx * W * 0.44, 0.18, -L * 0.42, mats.rubberDark);
      }
      const rHead = new THREE.Mesh(getCylGeo(0.11, 0.11, 0.08, 12), mats.head);
      rHead.rotation.x = Math.PI / 2; rHead.position.set(0, 0.66, L / 2 + 0.02); g.add(rHead);
      addBox(g, 0.32, 0.12, 0.04, 0, 0.42, -L / 2 - 0.02, mats.plate);
      wheels.push(addWheel(g, 0, 0.22, L * 0.35, 0.22, 0.16, 'steel', mats, false));
      wheels.push(addWheel(g, -W * 0.45, 0.22, -L * 0.32, 0.22, 0.16, 'steel', mats, false));
      wheels.push(addWheel(g, W * 0.45, 0.22, -L * 0.32, 0.22, 0.16, 'steel', mats, false));
    }
    if(coachBenchmark)batchRaceCar(g,wheels);
    g.userData = { brakeMats: [mats.brake], headMats: [mats.head], wheels, wheelR: wr, width: W, len: L, hgt: H };
    return g;
  }

  // Coating values apply only to verified paint and rim surfaces.
  const BODY_FINISHES={
    gloss:[.18,.22,.94,.10],matte:[.08,.82,0,.65],satin:[.16,.46,.32,.38],
    metallic:[.60,.24,.76,.14],pearl:[.30,.22,.90,.12]
  };
  const RIM_FINISHES={gloss:[.30,.24],matte:[.12,.74],satin:[.42,.43],metallic:[.72,.27],polished:[.91,.12]};
  function applyBodyFinish(mat,finish){
    const values=BODY_FINISHES[finish];
    mat.transparent=false;mat.opacity=1;mat.depthWrite=true;
    if(mat.transmission!==undefined){mat.transmission=0;mat.thickness=0;}
    mat.userData=mat.userData||{};
    delete mat.userData._nfsShared;mat._nfsShared=false;
    mat.userData.gtBodyPaint=true;
    if(!values)return mat;
    [mat.metalness,mat.roughness]=values;
    if(mat.clearcoat!==undefined){mat.clearcoat=values[2];mat.clearcoatRoughness=values[3];}
    if(mat.iridescence!==undefined){mat.iridescence=finish==='pearl'?.18:0;mat.iridescenceIOR=1.33;}
    if(finish==='matte' && mat.bumpMap)mat.bumpScale=.001;
    mat.userData.gtPaintFinish=finish;
    return mat;
  }
  function applyRimFinish(material,livery){
    if(!livery || (!livery.rimColor && (!livery.rimFinish || livery.rimFinish==='factory')))return material;
    const m=material.clone();
    m.userData=Object.assign({},m.userData);delete m.userData._nfsShared;m._nfsShared=false;
    if(/^#[0-9a-f]{6}$/i.test(livery.rimColor||''))m.color.set(livery.rimColor);
    const finish=RIM_FINISHES[livery.rimFinish];
    if(finish){m.metalness=finish[0];m.roughness=finish[1];}
    m.opacity=1;m.transparent=false;m.depthWrite=true;delete m.userData.gtBodyPaint;delete m.userData.gtFinish;delete m.userData.gtPaintFinish;m.userData.gtRimPaint=true;
    return m;
  }
  // Exact inspected wheel material identities; processed only inside the
  // independently extracted wheel pivots. Preserve rubber, brakes and badges.
  const RIM_MATS={
    w123:['material'],sunny:['material'],corolla:['GLASS'],pajero:['Material.011','Material.002'],
    merc70:['material'],fx:['material_19'],
    khyber:['t5rrims1','t5rspoke1'],swift:['WheelFinish'],starlet:['Material.006'],
    margalla:['WheelFinish'],
    audi100:['rim.062'],mehran:['Color_M02_1'],
    bolan:['Rims','Rims_Gray'],civic95:['Metal'],civic96:['Silver_MAT'],
    baleno99:['disc'],alto2000:['Silver'],cuore2000:['material','rim_second'],
    santro2000:['material'],civic01:['material'],
    accord03:['material'],corolla02:['chrome_2','rims2']};
  const REPAIRED_RIMS=new Set(['mehran','santro2000','hilux','audi100','bolan']);
  // These scans have no separate hubcap material. Sample the unmodified
  // atlas in linear space, restricting the finish to light, outward-facing
  // wheel centres. The Accord also has burgundy panels in that same atlas.
  const atlasWheels={cultus2000:'tripo_mat_889a1a38'};
  function finishAtlas(inner,wheels,id,paintHex,livery){
    const THREE=window.THREE;
    const rims=livery?.rimColor || RIM_FINISHES[livery?.rimFinish];
    const wheelParts=new Set();
    inner.updateMatrixWorld(true);
    for(const wheel of wheels)wheel.traverse(o=>{
      wheelParts.add(o);
      if(!rims || !o.isMesh || o.material?.name!==atlasWheels[id] || !o.material.map)return;
      const local=wheel.matrixWorld.clone().invert().multiply(o.matrixWorld);
      const m=applyRimFinish(o.material,livery);
      maskFinish(m,o.material,local,wheel.position.x>0?1:-1);
      o.material=m;
    });

  }

  // Install after rigid batching so the transform matches the final vertices.
  // Keep factory normal and metal/roughness maps outside the painted region.
  function maskFinish(m,source,space,side){
    m.customProgramCacheKey=()=>side?'atlas-wheel':'atlas-body';
    m.onBeforeCompile=shader=>{
      shader.uniforms.finishSpace={value:space};
      shader.uniforms.finishSide={value:side};
      shader.uniforms.stockMR={value:[source.metalness,source.roughness]};
      shader.vertexShader='uniform mat4 finishSpace; varying vec3 finishPos;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nfinishPos=(finishSpace*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 finishPos; uniform float finishSide; uniform vec2 stockMR;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',`
          diffuseColor.rgb=vec3(1.);
          #include <map_fragment>
          vec3 base=diffuseColor.rgb;
          ${side?`
            float rad=length(finishPos.yz);
            float coverage=smoothstep(.06,.30,min(base.r,min(base.g,base.b)))
              *smoothstep(.015,.045,finishPos.x*finishSide)*(1.-smoothstep(.19,.205,rad));
            vec3 coat=diffuse*base;
          `:`
            float red=base.r-max(base.b,base.g);
            float coverage=smoothstep(.003,.025,red)*smoothstep(.02,.16,red/max(.001,base.r));
            // Rear combination lights and amber indicators.
            if(finishPos.z < -1.91 && abs(finishPos.x)>.31 && finishPos.y>.59 && finishPos.y<.821)coverage=0.;
            if(base.g>base.b*1.35)coverage=0.;
            vec3 coat=diffuse*min(1.25,base.r*2.4)+vec3(base.g*.45);
          `}
          diffuseColor.rgb=mix(base,coat,coverage);
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(stockMR.y*roughnessFactor/max(.001,roughness),roughness,coverage);
        `).replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          metalnessFactor=mix(stockMR.x*metalnessFactor/max(.001,metalness),metalness,coverage);
        `).replace('#include <normal_fragment_maps>',side?'#include <normal_fragment_maps>':`
          vec3 panelNormal=normal;
          #include <normal_fragment_maps>
          normal=normalize(mix(normal,panelNormal,.76*coverage));
        `).replace('#include <lights_physical_fragment>',`
          #include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
            material.clearcoat*=coverage;
          #endif
          #ifdef USE_IRIDESCENCE
            material.iridescence*=coverage;
          #endif
        `);
    };
  }

  function paintRimWheels(wheels,id,livery){
    if(!livery || (!livery.rimColor && (!livery.rimFinish || livery.rimFinish==='factory')))return;
    const names=RIM_MATS[id]||[];
    for(const wheel of wheels){
      wheel.traverse(o=>{
        if(!o.isMesh || !o.material)return;
        const materials=Array.isArray(o.material)?o.material:[o.material];
        const changed=materials.map(m=>{
          if(!m?.color || m.userData?.gtRimPaint)return m;
          if(!names.includes(m.name))return m;
          // Keep the centre emblem, brake discs and chrome hardware stock.
          if(id==='w123' && !/^Object_3[34]$/.test(o.name))return m;
          if(id==='sunny' && o.name!=='Object_78')return m;
          if(id==='baleno99' && !/^wheel_(air|disc|cap)/i.test(o.name))return m;
          if(id==='santro2000' && /^Logo_Rim/i.test(o.name))return m;
          return applyRimFinish(m,livery);
        });
        o.material=Array.isArray(o.material)?changed:changed[0];
      });
    }
  }

  // Lathe around the wheel's real local X spin axis. The profile is a
  // closed cross-section; tread grooves are recessed rubber, never holes.
  function wheelLathe(profile,segments,mirror=false) {
    const T=window.THREE;
    const g=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),segments);
    g.rotateZ(-Math.PI/2);
    if(mirror)g.rotateY(Math.PI);
    return g;
  }
  function repairVintageWheels(wheels,id,opts){
    const T=window.THREE,seg=36;
    const mats=(typeof document!=='undefined'?getSharedMats():{rubber:new T.MeshStandardMaterial({color:0x121418,metalness:.04,roughness:.92}),chrome:new T.MeshStandardMaterial({color:0xe6ecf4,metalness:.96,roughness:.10})});
    const rimBase=new T.MeshStandardMaterial({name:'GT vintage wheel dish',color:0x9ba1a5,metalness:.70,roughness:.34});
    const rim=applyRimFinish(rimBase,opts.livery);
    for(const w of wheels){
      const sign=Math.sign(w.position.x), x=.111, r=w.position.y, rr=.216, side=sign<0;
      // Keep the real W123 centre emblem (not the jagged surrounding face).
      const cap=id==='w123'?w.children.find(o=>o.name==='Object_35'):null;
      let capMatrix=null;
      if(cap){
        const inv=w.matrixWorld.clone().invert();
        capMatrix=inv.multiply(cap.matrixWorld);
        const cb=new T.Box3().setFromObject(cap,true), c=cb.getCenter(new T.Vector3()).applyMatrix4(w.matrixWorld.clone().invert());
        capMatrix.premultiply(new T.Matrix4().makeTranslation(0,-c.y,-c.z));
      }
      for(const child of [...w.children])w.remove(child);
      const profile=[[rr,-x*.89],[r*.79,-x*.99],[r*.92,-x],[r*.989,-x*.76],[r,-x*.60],
        [r,-x*.34],[r*.986,-x*.30],[r*.986,-x*.24],[r,-x*.20],
        [r,-x*.05],[r*.986,-x*.025],[r*.986,x*.025],[r,x*.05],
        [r,x*.20],[r*.986,x*.24],[r*.986,x*.30],[r,x*.34],
        [r,x*.60],[r*.989,x*.76],[r*.92,x],[r*.79,x*.99],[rr,x*.89],[rr,-x*.89]];
      const tyre=new T.Mesh(wheelLathe(profile,seg),mats.rubber);
      tyre.name='Vintage_Tyre';tyre.castShadow=tyre.receiveShadow=true;w.add(tyre);
      // Stepped stamped steel rim with modestly convex centre hub, and
      // rolled lip/conical dish. Original OEM dimensions, no decorative gaps.
      const dish=[[0,x*.68],[rr*.24,x*.68],[rr*.33,x*.74],[rr*.43,x*.72],
        [rr*.62,x*.54],[rr*.72,x*.50],[rr*.84,x*.69],[rr*.91,x*.90],
        [rr*.98,x*.93],[rr,x*.87],[rr*.99,-x*.87],[rr*.90,-x*.87],[rr*.86,0],[0,0],[0,x*.68]];
      const face=new T.Mesh(wheelLathe(dish,seg,side),rim);
      face.name='Vintage_StockRim';w.add(face);
      const lip=new T.Mesh(getTorusGeo(rr*.94,.006,7,seg),mats.chrome);
      lip.rotation.y=Math.PI/2;lip.position.x=sign*x*.90;w.add(lip);
      if(cap){
        cap.matrixAutoUpdate=false;cap.matrix.copy(capMatrix);
        // Centre chrome cap is retained with its original emblem, but
        // soften harsh imported highlights on the tiny stamping.
        if(cap.material?.color){cap.material=cap.material.clone();cap.material.roughness=.33;cap.material.metalness=.72;cap.material.transparent=false;cap.material.opacity=1;cap.material.depthWrite=true;}
        w.add(cap);
      }else{
        const hub=new T.Mesh(getCylGeo(rr*.35,rr*.35,.025,seg),mats.chrome);
        hub.rotation.z=Math.PI/2;hub.position.x=sign*x*.77;w.add(hub);
      }
      w.userData.radius=r;
    }
  }

  // A second set of imported tyres has visible torn tread/white sidewall
  // artifacts or pronounced faceting. Rebuild only the tyre, not the OEM
  // rim, brake, steering pivot or fender.
  const STOCK_TYRE_REPAIRS=Object.freeze({fx:'tire',bolan:'Tires',corolla:'DARK_GREY',sunny:'tire',civic01:'tire',santro2000:'Rubber'});
  function repairStockTyres(wheels,id){
    const materialName=STOCK_TYRE_REPAIRS[id];if(!materialName)return;
    const T=window.THREE,rubber=new T.MeshStandardMaterial({name:'GT restored tyre rubber',color:0x121418,metalness:.04,roughness:.91});
    for(const wheel of wheels){
      const r=wheel.userData.radius||wheel.position.y;
      wheel.updateWorldMatrix(true,true);
      const inv=wheel.matrixWorld.clone().invert(),v=new T.Vector3(),parts=[];
      let mn=Infinity,mx=-Infinity,bead=Infinity;
      wheel.traverse(o=>{if(!o.isMesh||o.material?.name!==materialName)return;parts.push(o);const mat=inv.clone().multiply(o.matrixWorld),pos=o.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mat);mn=Math.min(mn,v.x);mx=Math.max(mx,v.x);bead=Math.min(bead,Math.hypot(v.y,v.z));}
      });
      if(!parts.length||!Number.isFinite(mn)||mx-mn<.045||!(r>.15&&r<.65))continue;
      const w=(mx-mn)*.5,offset=(mn+mx)*.5,rr=Math.max(r*.48,Math.min(r*.82,bead*.98));
      const profile=[[rr,-w*.95],[r*.80,-w],[r*.92,-w],[r*.99,-w*.76],[r,-w*.53],[r,-w*.22],
        [r*.986,-w*.16],[r*.986,-w*.09],[r,-w*.05],[r,w*.05],[r*.986,w*.09],[r*.986,w*.16],
        [r,w*.22],[r,w*.53],[r*.99,w*.76],[r*.92,w],[r*.80,w],[rr,w*.95],[rr,-w*.95]];
      for(const part of parts)part.removeFromParent();
      const tyre=new T.Mesh(wheelLathe(profile,36),rubber);tyre.name='GT_RestoredStockTyre';tyre.position.x=offset;tyre.castShadow=tyre.receiveShadow=true;wheel.add(tyre);
    }
  }

  // Ten original, period-appropriate aftermarket wheel faces. Factory
  // remains the imported/restored OEM wheel and opts into none of these.
  const CUSTOM_RIM_STYLES=Object.freeze({
    'steel-slot':'Steel Slot','deep-dish':'Deep Dish','five-spoke':'Five Spoke',
    'six-spoke':'Six Spoke','eight-spoke':'Eight Spoke','mesh':'Cross Mesh',
    'basketweave':'Basketweave','turbine':'Turbine','split-five':'Split Five','rally-disc':'Rally Disc'
  });
  // Real taper/sweep in the plane of the wheel. Extrude the face so
  // the openings have visible depth and reveal the brake rotor.
  function customSpoke(r1,r2,a,b,w1,w2,depth,offset){
    const T=window.THREE;
    const point=(r,t,w)=>[r*Math.cos(t)-w*Math.sin(t),r*Math.sin(t)+w*Math.cos(t)];
    const corners=[point(r1,a,-w1),point(r2,b,-w2),point(r2,b,w2),point(r1,a,w1)];
    const shape=new T.Shape();shape.moveTo(...corners[0]);for(const p of corners.slice(1))shape.lineTo(...p);shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1,steps:1});
    g.rotateY(Math.PI/2);g.translate(offset-depth/2,0,0);
    return g;
  }
  function mergeRimParts(parts){
    const T=window.THREE;
    const pos=[],norm=[],uv=[];
    for(const entry of parts){
      const g=entry.index?entry.toNonIndexed():entry;
      pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array);
      if(g.attributes.uv)uv.push(...g.attributes.uv.array);
      else for(let i=0;i<g.attributes.position.count;i++)uv.push(0,0);
      if(g!==entry)g.dispose();entry.dispose();
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return g;
  }
  function customRimFace(style,rr,out){
    const T=window.THREE, seg=36, d=Math.min(.020,out*.18);
    const face=(style==='deep-dish'?.43:style==='steel-slot'?.78:.73)*out;
    const parts=[];
    // Rolled outer bead seat + barrel with a genuine open centre.
    parts.push(wheelLathe([[rr*.86,face-d],[rr*.91,out*.80],[rr*.98,out*.93],[rr,out*.82],[rr*.99,-out*.72],[rr*.91,-out*.72],[rr*.86,face-d]],seg));
    // Add a small centre boss for the hub, no fake painted wheel disc.
    parts.push(wheelLathe([[0,face+d],[rr*.19,face+d],[rr*.26,face],[rr*.25,face-d],[0,face-d],[0,face+d]],seg));
    const spoke=(a,b,w1,w2,r1=.23,r2=.91,x=face)=>parts.push(customSpoke(rr*r1,rr*r2,a,b,rr*w1,rr*w2,d,x));
    if(style==='rally-disc'){
      // A solid reinforced disc with six bored vents, not flat dots.
      const shape=new T.Shape();shape.absarc(0,0,rr*.87,0,Math.PI*2,false);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3, p=new T.Path();
        p.absarc(Math.cos(a)*rr*.61,Math.sin(a)*rr*.61,rr*.115,0,Math.PI*2,true);shape.holes.push(p);
      }
      const disc=new T.ExtrudeGeometry(shape,{depth:d,curveSegments:12,bevelEnabled:false});
      disc.rotateY(Math.PI/2);disc.translate(face-d/2,0,0);parts.push(disc);
    }else if(style==='mesh'||style==='basketweave'){
      const n=style==='mesh'?10:12;
      // Alternating crossed pairs make a visible woven opening instead of
      // repeated straight radial spokes. Basketweave uses a finer outer band.
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n;
        spoke(a-.085,a+.18,.028,.035,.22,.89,face-d*.15);
        spoke(a+.085,a-.18,.028,.035,.22,.89,face+d*.15);
      }
      if(style==='basketweave')parts.push(wheelLathe([[rr*.67,face-d],[rr*.70,face-d],[rr*.70,face+d],[rr*.67,face+d],[rr*.67,face-d]],seg));
    }else if(style==='split-five'){
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;spoke(a-.026,a-.125,.040,.035);spoke(a+.026,a+.125,.040,.035);}
    }else{
      const config={
        'steel-slot':[8,.085,.14,0],'deep-dish':[5,.085,.07,0],
        'five-spoke':[5,.080,.095,0],'six-spoke':[6,.065,.055,.055],
        'eight-spoke':[8,.043,.060,0],'turbine':[12,.036,.070,.34]
      }[style];
      const [count,w1,w2,sweep]=config;
      for(let i=0;i<count;i++){const a=i*2*Math.PI/count;spoke(a,a+sweep,w1,w2);}
      if(style==='steel-slot'){
        // Stamped circular reinforcement ring near the wheel nut bosses.
        parts.push(wheelLathe([[rr*.34,face],[rr*.38,face],[rr*.38,face+d],[rr*.34,face+d],[rr*.34,face]],seg));
      }
    }
    return mergeRimParts(parts);
  }
  function installCustomRims(wheels,livery){
    const style=livery?.rimStyle;
    if(!Object.prototype.hasOwnProperty.call(CUSTOM_RIM_STYLES,style))return;
    const T=window.THREE,seg=36;
    const rubber=new T.MeshStandardMaterial({name:'GT custom tyre rubber',color:0x121418,metalness:.04,roughness:.91});
    const discMat=new T.MeshStandardMaterial({name:'GT brake rotor',color:0x616972,metalness:.64,roughness:.48});
    const rimBase=new T.MeshStandardMaterial({name:'GT '+style+' rim',color:style==='steel-slot'?0x8d97a3:0xbcc6cf,metalness:.77,roughness:.28});
    const rim=applyRimFinish(rimBase,livery);
    const nut=new T.MeshStandardMaterial({name:'GT wheel nuts',color:0x8e959b,metalness:.8,roughness:.25});
    for(const wheel of wheels){
      // Exact axle pivot remains live. Measure the existing tyre section on
      // the local spin frame (not a rotated world AABB) including sidewalls
      // and allow independent inboard/outboard offsets on asymmetric exports.
      wheel.updateWorldMatrix(true,true);
      const worldInv=wheel.matrixWorld.clone().invert(),v=new T.Vector3();
      const r=wheel.userData.radius||wheel.position.y;
      if(!(r>.15&&r<.65))continue;
      let mn=Infinity,mx=-Infinity;
      wheel.traverse(o=>{if(!o.isMesh)return;const mat=worldInv.clone().multiply(o.matrixWorld),pos=o.geometry?.attributes.position;if(!pos)return;
        for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mat);if(Math.hypot(v.y,v.z)>r*.72){mn=Math.min(mn,v.x);mx=Math.max(mx,v.x);}}
      });
      if(!Number.isFinite(mn)||!Number.isFinite(mx)||mx-mn<.06)continue;
      const sign=Math.sign(wheel.position.x),mirrored=sign<0;
      const w=(mx-mn)*.5,offset=(mn+mx)*.5,rr=r*(style==='steel-slot'?.60:.68);
      const tyreProfile=[[rr,-w*.91],[r*.80,-w],[r*.92,-w],[r*.99,-w*.76],[r,-w*.55],[r,-w*.20],
        [r*.988,-w*.10],[r*.988,w*.10],[r,w*.20],[r,w*.55],[r*.99,w*.76],[r*.92,w],[r*.80,w],[rr,w*.91],[rr,-w*.91]];
      // Leave mechanical state and overall section/radius unchanged; only
      // the visual wheel assembly changes. Removed imported parts stay in
      // cached source GLB, never mutated.
      for(const child of [...wheel.children])wheel.remove(child);
      const tyre=new T.Mesh(wheelLathe(tyreProfile,seg),rubber);tyre.castShadow=tyre.receiveShadow=true;tyre.name='GT_CustomTyre';tyre.position.x=offset;wheel.add(tyre);
      const faceGeo=customRimFace(style,rr,w);
      if(mirrored)faceGeo.rotateY(Math.PI);
      const face=new T.Mesh(faceGeo,rim);face.name='GT_CustomRim_'+style;face.userData.rimStyle=style;face.castShadow=face.receiveShadow=true;face.position.x=offset;wheel.add(face);
      const rotor=new T.Mesh(getCylGeo(rr*.77,rr*.77,Math.min(.026,w*.27),24),discMat);
      rotor.rotation.z=Math.PI/2;rotor.position.x=offset+sign*w*.19;rotor.name='GT_CustomBrakeRotor';wheel.add(rotor);
      // Lug nuts mounted to the raised centre boss. Keep hardware separate
      // from the selected rim finish/color.
      const hubX=w*(style==='deep-dish'?.43:style==='steel-slot'?.78:.73);
      const lugParts=[];
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;
        const g=new T.CylinderGeometry(rr*.046,rr*.046,.012,6);g.rotateZ(Math.PI/2);g.translate(sign*(hubX+.012),Math.cos(a)*rr*.145,Math.sin(a)*rr*.145);lugParts.push(g);}
      const lugs=new T.Mesh(mergeRimParts(lugParts),nut);lugs.name='GT_CustomLugs';lugs.position.x=offset;wheel.add(lugs);
      wheel.userData.rimStyle=style;
    }
  }

  function buildCar(car, colorHex, opts) {
    car = car || {};
    opts = opts || {};
    const high = opts.detail !== 'race';
    const THREE = window.THREE;
    const shMats = getSharedMats();
    const cfg = (window.NFSCar2D && window.NFSCar2D.cfg) ? window.NFSCar2D.cfg(car) : {};
    const id = car.id || 'sedan';
    const bodyType = car.body || 'sedan';
    const dims = car.dims || [4.15, 1.68, 1.38];
    const L = Math.max(2.6, Number(dims[0]) || 4.15);
    const W = Math.max(1.2, Number(dims[1]) || 1.68);
    const H = Math.max(1.1, Number(dims[2]) || 1.38);

    const prof = MODEL_PROFILES[id] || {};
    const isBig = bodyType === 'suv' || bodyType === 'jeep';
    const isVan = bodyType === 'van';
    const isPickup = bodyType === 'pickup';
    const isHatch = bodyType === 'hatch';
    const isSport = !!(prof.dualExhaust || id === 'civic95' || id === 'civic96' || id === 'audi100');
    const isMerc = id === 'merc70' || id === 'w123';

    const paintHex = colorHex || (car.colors && car.colors[0]) || '#d8d4c8';
    const paintCol = new THREE.Color(paintHex);
    if (paintCol.convertSRGBToLinear) paintCol.convertSRGBToLinear();

    const paintMat = high && THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({
          color: paintCol,
          metalness: 0.46,
          roughness: 0.20,
          clearcoat: 0.94,
          clearcoatRoughness: 0.08,
          bumpMap: getFlakeTexture(),
          bumpScale: 0.0022
        })
      : new THREE.MeshStandardMaterial({ color: paintCol, metalness: 0.48, roughness: 0.25 });

    applyBodyFinish(paintMat,opts.livery?.bodyFinish);
    const wStyle = prof.wheels || cfg.wheels || (isMerc ? 'chrome' : (id === 'fx' || id === 'mehran' || id === 'bolan') ? 'steel' : 'alloy');

    const mats = {
      body: paintMat,
      bodyDark: new THREE.MeshStandardMaterial({ color: paintCol.clone().multiplyScalar(0.55), metalness: 0.40, roughness: 0.36 }),
      glass: shMats.glass,
      trim: shMats.trim,
      trimGloss: shMats.trimGloss,
      seam: shMats.seam,
      chrome: shMats.chrome,
      mirrorGlass: shMats.mirrorGlass,
      rubber: shMats.rubber,
      rubberDark: shMats.rubberDark,
      rim: applyRimFinish(wStyle === 'steel' ? shMats.rimSteel : wStyle === 'rally' ? shMats.rimGold : shMats.rimAlloy,opts.livery),
      disc: shMats.disc,
      caliper: shMats.caliper,
      reverse: shMats.reverse,
      badgeRed: shMats.badgeRed,
      lamp: new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe4b0, emissiveIntensity: 0.96, roughness: 0.10 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffa62e, emissive: 0xff8210, emissiveIntensity: 0.55, roughness: 0.20 }),
      brake: new THREE.MeshStandardMaterial({ color: 0x91060a, emissive: 0xff0402, emissiveIntensity: opts.isPlayer ? 0.48 : 0.52, roughness: 0.36, envMapIntensity: 0.12 }),
      plate: getPlateMaterial(makePlateText(car)),
      well: shMats.well
    };

    const bumpKind = prof.bumpers || cfg.bumpers || (isMerc ? 'chrome' : (isHatch && id !== 'swift' && id !== 'starlet') || isVan ? 'black' : 'body');
    const bumperMat = bumpKind === 'chrome' ? mats.chrome : bumpKind === 'black' ? mats.trim : mats.bodyDark;
    const accentTrimMat = (prof.trim === 'chrome' || isMerc) ? mats.chrome : mats.trim;

    const g = new THREE.Group();
    const wr = Math.min(isBig ? 0.39 : 0.33, Math.max(0.24, H * (cfg.wr || 0.20)));
    const clearance = isBig ? wr * 0.62 : isVan ? wr * 0.50 : isPickup ? wr * 0.58 : wr * 0.43;
    const beltY = H * (prof.belt || (isBig ? 0.58 : isVan ? 0.58 : isPickup ? 0.57 : isSport ? 0.525 : 0.55));
    const noseY = H * (prof.noseY || (isVan ? 0.52 : isBig ? 0.55 : isMerc ? 0.53 : isSport ? 0.44 : 0.47));
    const tailY = H * (prof.tailY || (isVan ? 0.58 : isBig ? 0.58 : isHatch ? 0.55 : 0.54));
    const cabW = W * (prof.cabW || (isVan ? 0.93 : isBig ? 0.90 : 0.84));

    // Standalone previews have no shared road contact pass.
    if (!high && !opts.projectedContact) {
      const sh = new THREE.Mesh(getUnitPlane(), shMats.shadow);
      sh.scale.set(W * 1.54, L * 1.28, 1);
      sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; g.add(sh);
    }

    // 1. SCULPTED LOWER BODY (multi-point extruded side profile with rounded bevels)
    const bevel = high ? 0.052 : 0.032;
    const noseExt = bevel * 0.85;
    const lowerPts = isVan ? [
      [-L / 2, clearance + 0.02], [L / 2, clearance + 0.02],
      [L / 2, noseY], [L * 0.44, beltY], [-L * 0.48, beltY], [-L / 2, tailY]
    ] : isBig ? [
      [-L / 2, clearance + 0.04], [L / 2, clearance + 0.04],
      [L / 2, noseY - 0.03], [L * 0.46, noseY + 0.025], [L * 0.27, beltY],
      [-L * 0.47, beltY], [-L / 2, tailY - 0.02]
    ] : isPickup ? [
      [-L / 2, clearance + 0.04], [L / 2, clearance + 0.04],
      [L / 2, noseY - 0.04], [L * 0.44, noseY], [L * 0.26, beltY],
      [-L / 2 + 0.06, beltY - 0.01], [-L / 2, beltY - 0.03]
    ] : [
      [-L / 2, clearance + 0.02], [L / 2 - 0.04, clearance + 0.02],
      [L / 2, clearance + 0.14], [L / 2, noseY - 0.025],
      [L * 0.44, noseY + 0.028], [L * 0.27, beltY],
      [-L * 0.34, beltY], [-L * 0.48, tailY], [-L / 2, tailY - 0.045]
    ];
    // Iconic BMW E30 forward-slanting shark nose
    if (prof.sharkNose) {
      lowerPts[2] = [L / 2 + 0.035, noseY - 0.02];
      lowerPts[1] = [L / 2 - 0.08, clearance + 0.02];
    }
    const lowerMesh = makeExtrudedSideShape(lowerPts, W, bevel, mats.body, high);
    g.add(lowerMesh);

    // Dark underbody floor pan & rocker skirts (prevents any light leak under chassis)
    addBox(g, W * 0.94, 0.06, L * 0.86, 0, clearance + 0.025, 0, mats.well);
    addBox(g, W * 0.995, 0.085, L * 0.68, 0, clearance + 0.038, 0, mats.trim);
    // Sculpted side rub strip molding
    for (const sx of [-1, 1]) {
      addBox(g, 0.022, isMerc ? 0.038 : 0.028, L * 0.78, sx * (W / 2 + 0.003), clearance + (beltY - clearance) * 0.42, 0, accentTrimMat);
    }

    // 2. SCULPTED GREENHOUSE / CABIN (extruded per-model pillar rake!)
    const rF = L * (prof.rF != null ? prof.rF : (isVan ? 0.38 : isPickup ? 0.14 : isHatch ? 0.10 : isSport ? 0.12 : 0.14));
    const rR = L * (prof.rR != null ? prof.rR : (isVan ? -0.44 : isHatch ? -0.36 : isBig ? -0.43 : isPickup ? -0.05 : -0.21));
    const bF = L * (prof.bF != null ? prof.bF : (isVan ? 0.46 : isPickup ? 0.27 : 0.285));
    const bR = L * (prof.bR != null ? prof.bR : (isVan ? -0.47 : isHatch ? -0.45 : isBig ? -0.46 : isPickup ? -0.07 : -0.35));
    const cabPts = [
      [bR, beltY - 0.03], [rR, H - 0.022], [(rR + rF) / 2, H], [rF, H - 0.022], [bF, beltY - 0.03]
    ];
    g.add(makeExtrudedSideShape(cabPts, cabW, high ? 0.042 : 0.025, mats.body, high));

    // Side glasshouse wrapped cleanly inside the pillars
    const glassPts = [
      [bR + 0.06, beltY + 0.025], [rR + 0.05, H - 0.065], [rF - 0.05, H - 0.065], [bF - 0.07, beltY + 0.025]
    ];
    g.add(makeExtrudedSideShape(glassPts, cabW + 0.028, 0.008, mats.glass, false));

    // Crisp B-pillar (and C/D-pillar dividers for vans/SUVs).  These must
    // live at the *outer* window edges: a single box across the full cabin
    // reads as a floating grey bulkhead through the glass in the showroom.
    const cabH = Math.max(0.25, H - beltY);
    if (!isPickup) {
      const bz = (bR + bF) * 0.50;
      for (const sx of [-1, 1]) {
        addBox(g, 0.026, cabH * 0.86, 0.06, sx * (cabW * 0.5 + 0.012), beltY + cabH * 0.43, bz, mats.trim);
      }
    }
    if (isVan || isBig) {
      for (const sx of [-1, 1]) {
        addBox(g, 0.024, cabH * 0.86, 0.055, sx * (cabW * 0.5 + 0.012), beltY + cabH * 0.43, bR + (bF - bR) * 0.24, mats.trim);
      }
    }
    // Chrome/dark window sill belt trim in high detail
    if (high) {
      const sillLen = Math.max(0.4, (bF - bR) * 0.86);
      const sillZ = (bF + bR) * 0.5;
      addBox(g, cabW + 0.046, 0.02, sillLen, 0, beltY + 0.015, sillZ, accentTrimMat);
    }

    // Flush-fitted front windshield & rear glass (exact vector slope)
    const addSlopedGlass = (zTop, zBot, yTop, yBot, wScale, zOffset) => {
      const dz = zBot - zTop, dy = yTop - yBot;
      const len = Math.max(0.15, Math.hypot(dz, dy) * 0.82);
      const midZ = (zTop + zBot) / 2 + zOffset;
      const midY = (yTop + yBot) / 2;
      const m = addBox(g, cabW * wScale, len, 0.024, 0, midY, midZ, mats.glass);
      m.rotation.x = Math.atan2(-dz, dy);
    };
    addSlopedGlass(rF, bF, H - 0.045, beltY + 0.05, 0.86, 0.032);
    addSlopedGlass(rR, bR, H - 0.045, beltY + 0.05, 0.84, -0.032);

    // Windshield wipers & panel seam lines in high detail mode
    if (high) {
      for (const ox of [-0.20, 0.18]) {
        const wp = addBox(g, W * 0.24, 0.016, 0.024, ox * W, beltY + 0.048, bF + 0.032, mats.trim);
        wp.rotation.z = 0.09;
      }
      if (prof.rearWiper) {
        const rwp = addBox(g, W * 0.22, 0.016, 0.024, 0.04, beltY + 0.055, bR - 0.034, mats.trim);
        rwp.rotation.z = -0.10;
      }
      // Subtle vertical door shut-lines & hood/trunk creases
      const doorH = Math.max(0.20, beltY - clearance - 0.12);
      const doorY = clearance + 0.08 + doorH * 0.5;
      for (const sx of [-1, 1]) {
        const sxPos = sx * (W / 2 + 0.004);
        addBox(g, 0.008, doorH, 0.012, sxPos, doorY, bF - 0.04, mats.seam);
        if (!isPickup) addBox(g, 0.008, doorH, 0.012, sxPos, doorY, (bF + bR) * 0.50, mats.seam);
        addBox(g, 0.008, doorH * 0.72, 0.012, sxPos, doorY + doorH * 0.12, bR + 0.05, mats.seam);
      }
      // Hood power dome / seam lines on non-vans
      if (!isVan) {
        const hoodLen = Math.max(0.3, L * 0.44 - bF);
        const hoodZ = (L * 0.44 + bF) * 0.5;
        const hoodY = (noseY + beltY) * 0.5 + 0.015;
        for (const sx of [-1, 1]) {
          addBox(g, 0.01, 0.008, hoodLen, sx * cabW * 0.44, hoodY, hoodZ, mats.seam);
        }
      }
    }

    // Layer a readable exterior surface treatment over every chassis.  This
    // pass is intentionally shared by player and rivals, so traffic around
    // the player no longer looks like a fleet of unbroken low-poly shells.
    addSurfaceDetailPass(g, {
      id, L, W, H, cabW, beltY, clearance, bF, bR, rF, rR, noseY, high,
      isVan, isBig, isPickup, isSport, isMerc, accentTrimMat, mats
    });

    // Pickup open bed + chrome roll bar (Hilux)
    if (isPickup) {
      const bedLen = L * 0.42;
      const bedZ = -L / 2 + bedLen / 2;
      addBox(g, W * 0.86, 0.04, bedLen - 0.06, 0, beltY + 0.015, bedZ, mats.trim);
      for (const sx of [-1, 1]) {
        addBox(g, 0.075, 0.15, bedLen, sx * (W / 2 - 0.04), beltY + 0.065, bedZ, mats.body, high);
        addBox(g, 0.085, 0.025, bedLen, sx * (W / 2 - 0.04), beltY + 0.142, bedZ, mats.trim);
      }
      addBox(g, W, 0.15, 0.075, 0, beltY + 0.065, -L / 2 + 0.04, mats.body, high);
      addBox(g, 0.18, 0.04, 0.03, 0, beltY + 0.05, -L / 2 - 0.005, mats.chrome);
      if (prof.rollBar) {
        const rbZ = bR - 0.14;
        addBox(g, cabW * 0.88, 0.05, 0.05, 0, H - 0.04, rbZ, mats.chrome, high);
        for (const sx of [-1, 1]) {
          addBox(g, 0.05, H - beltY, 0.05, sx * cabW * 0.42, (H + beltY) * 0.5 - 0.02, rbZ, mats.chrome, high);
          const strut = addBox(g, 0.045, 0.045, bedLen * 0.45, sx * cabW * 0.42, beltY + (H - beltY) * 0.42, rbZ - bedLen * 0.2, mats.chrome);
          strut.rotation.x = 0.48;
        }
      }
    }

    // 3. BODY-SPECIFIC EXTERIOR TRIM (mirrors, handles, sliding rail, spoilers, roof racks, bull bars)
    for (const sx of [-1, 1]) {
      // Sculpted wing mirror on stalk + reflective glass face in high detail
      addBox(g, 0.06, 0.03, 0.04, sx * (W / 2 + 0.02), beltY + 0.06, bF - 0.12, mats.trim);
      const mir = addBox(g, 0.125, 0.082, 0.09, sx * (W / 2 + 0.078), beltY + 0.075, bF - 0.13, bumpKind === 'black' ? mats.trim : mats.body, high);
      mir.rotation.y = sx * -0.15;
      if (high) {
        addBox(g, 0.10, 0.062, 0.01, sx * (W / 2 + 0.078), beltY + 0.075, bF - 0.176, mats.mirrorGlass);
        // Door handles
        const hz = beltY - 0.105;
        const hMat = accentTrimMat === mats.chrome ? mats.chrome : mats.trim;
        addBox(g, 0.024, 0.028, 0.12, sx * (W / 2 + 0.006), hz, isPickup ? 0.12 : 0.05, hMat);
        if (!isPickup && !isBig) addBox(g, 0.024, 0.028, 0.12, sx * (W / 2 + 0.006), hz, -0.82, hMat);
      }
      // Bolan sliding-door track rail
      if (prof.slidingTrack) {
        addBox(g, 0.024, 0.032, L * 0.42, sx * (W / 2 + 0.006), beltY - 0.16, -L * 0.16, mats.trim);
      }
      // Pajero side running boards
      if (prof.runningBoards) {
        addBox(g, 0.14, 0.04, L * 0.48, sx * (W / 2 + 0.06), clearance + 0.03, 0.02, mats.trim, high);
      }
    }

    // Spoilers
    if (prof.spoiler === 'lip') {
      addBox(g, W * 0.88, 0.05, 0.14, 0, tailY + 0.048, -L / 2 + 0.14, mats.body, high);
    } else if (prof.spoiler === 'wing') {
      addBox(g, W * 0.90, 0.045, 0.16, 0, tailY + 0.12, -L / 2 + 0.14, mats.body, high);
      for (const sx of [-1, 1]) addBox(g, 0.05, 0.11, 0.12, sx * W * 0.34, tailY + 0.06, -L / 2 + 0.14, mats.body, high);
    } else if (prof.spoiler === 'hatchLip') {
      addBox(g, cabW * 0.92, 0.045, 0.12, 0, H - 0.01, rR - 0.04, mats.trim);
    }

    // Authentic roof racks & rails (Pajero, Potohar, Bolan)
    if (prof.roofRack === 'rails') {
      for (const sx of [-1, 1]) addBox(g, 0.048, 0.058, L * 0.46, sx * cabW * 0.38, H + 0.03, -0.28, mats.trim);
      addBox(g, cabW * 0.78, 0.03, 0.045, 0, H + 0.055, -0.05, mats.trim);
      addBox(g, cabW * 0.78, 0.03, 0.045, 0, H + 0.055, -0.65, mats.trim);
    } else if (prof.roofRack === 'basket') {
      // Classic Bolan Pakistani chrome/black roof luggage basket
      const rkL = L * 0.56, rkW = cabW * 0.82;
      for (const sx of [-1, 1]) addBox(g, 0.035, 0.08, rkL, sx * rkW * 0.5, H + 0.06, -0.10, mats.chrome);
      for (const sz of [-0.5, 0, 0.5]) addBox(g, rkW, 0.035, 0.035, 0, H + 0.045, -0.10 + sz * rkL, mats.chrome);
    } else if (prof.roofRack === 'bars') {
      for (const sz of [-0.35, 0.10]) addBox(g, cabW * 0.84, 0.035, 0.045, 0, H + 0.035, sz * L, mats.trim);
    }

    // Bull bar + auxiliary fog lamps (Pajero)
    if (prof.bullBar) {
      addBox(g, W * 0.90, 0.065, 0.07, 0, clearance + 0.38, L / 2 + 0.13, mats.chrome, high);
      addBox(g, W * 0.78, 0.045, 0.06, 0, clearance + 0.18, L / 2 + 0.13, mats.chrome, high);
      for (const sx of [-1, 1]) {
        addBox(g, 0.05, 0.36, 0.07, sx * W * 0.28, clearance + 0.24, L / 2 + 0.13, mats.chrome, high);
        const aux = new THREE.Mesh(getCylGeo(0.065, 0.065, 0.04, 14), mats.lamp);
        aux.rotation.x = Math.PI / 2; aux.position.set(sx * W * 0.14, clearance + 0.28, L / 2 + 0.15); g.add(aux);
      }
    }

    // 4. WRAPAROUND BUMPERS, AIR DAM & FOG LAMPS
    const bumpY = clearance + 0.10;
    addBox(g, W * 1.03, 0.15, 0.18, 0, bumpY, L / 2 + 0.03, bumperMat, high);
    addBox(g, W * 1.03, 0.15, 0.18, 0, bumpY, -L / 2 - 0.03, bumperMat, high);
    if (bumpKind === 'chrome') {
      // Rubber bumper overrider strip on chrome classics
      addBox(g, W * 1.04, 0.045, 0.19, 0, bumpY, L / 2 + 0.035, mats.trim);
      addBox(g, W * 1.04, 0.045, 0.19, 0, bumpY, -L / 2 - 0.035, mats.trim);
    }
    // Lower front grille intake
    addBox(g, W * 0.56, 0.075, 0.04, 0, bumpY - 0.04, L / 2 + 0.118, mats.trim);
    if (prof.fogLamps) {
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.11, 0.052, 0.035, sx * W * 0.36, bumpY - 0.025, L / 2 + 0.122, mats.amber);
      }
    }

    // 5. FRONT FACE IDENTITY (100% symmetric, pushed cleanly past bevel expansion!)
    const fz = L / 2 + noseExt + (prof.sharkNose ? 0.036 : 0.008);
    const hy = clearance + (noseY - clearance) * 0.64;
    const nose = prof.nose || id;

    if (nose === 'merc70' || nose === 'w123') {
      // Mercedes W114 (vertical stacked headlamps!) vs W123 (wide horizontal housings)
      const grW = nose === 'merc70' ? W * 0.26 : W * 0.32;
      const grH = nose === 'merc70' ? 0.30 : 0.26;
      addBox(g, grW, grH, 0.036, 0, hy + 0.03, fz + 0.008, mats.chrome);
      addBox(g, grW * 0.84, grH * 0.82, 0.040, 0, hy + 0.03, fz + 0.012, mats.trim);
      for (let i = -2; i <= 2; i++) addBox(g, 0.012, grH * 0.82, 0.044, i * grW * 0.15, hy + 0.03, fz + 0.014, mats.chrome);
      // Standing 3-pointed Mercedes hood star
      addBox(g, 0.012, 0.055, 0.012, 0, hy + grH * 0.5 + 0.05, fz - 0.01, mats.chrome);
      const star = new THREE.Mesh(getTorusGeo(0.038, 0.006, 8, 18), mats.chrome);
      star.position.set(0, hy + grH * 0.5 + 0.095, fz - 0.01); g.add(star);
      if (high) {
        for (let i = 0; i < 3; i++) {
          const a = Math.PI / 2 + i * (Math.PI * 2 / 3);
          const ray = addBox(g, 0.007, 0.036, 0.007, Math.cos(a) * 0.016, hy + grH * 0.5 + 0.095 + Math.sin(a) * 0.016, fz - 0.01, mats.chrome);
          ray.rotation.z = a - Math.PI / 2;
        }
      }
      for (const sx of [-1, 1]) {
        if (nose === 'merc70') {
          // Iconic W114 vertical stacked glass headlamps
          addBox(g, W * 0.13, 0.25, 0.032, sx * W * 0.37, hy + 0.02, fz + 0.005, mats.chrome);
          addBox(g, W * 0.105, 0.15, 0.038, sx * W * 0.37, hy + 0.055, fz + 0.009, mats.lamp);
          addBox(g, W * 0.105, 0.065, 0.038, sx * W * 0.37, hy - 0.06, fz + 0.009, mats.amber);
        } else {
          // W123 wide horizontal housing with twin round reflector feel + wraparound amber
          addBox(g, W * 0.22, 0.145, 0.032, sx * W * 0.33, hy + 0.01, fz + 0.004, mats.chrome);
          addBox(g, W * 0.19, 0.12, 0.036, sx * W * 0.33, hy + 0.01, fz + 0.008, mats.lamp);
          addBox(g, W * 0.068, 0.12, 0.036, sx * W * 0.45, hy + 0.01, fz + 0.008, mats.amber);
        }
      }
    } else if (nose === 'audi100') {
      // Audi 100 C3: wide slatted black grille + 4 interlocking chrome rings + flush aero lamps
      addBox(g, W * 0.42, 0.12, 0.03, 0, hy - 0.005, fz + 0.005, mats.trim);
      for (let r = -1.5; r <= 1.5; r += 1) {
        const ring = new THREE.Mesh(getTorusGeo(0.028, 0.006, 6, 14), mats.chrome);
        ring.position.set(r * 0.042, hy - 0.005, fz + 0.022);
        g.add(ring);
      }
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.21, 0.11, 0.034, sx * W * 0.33, hy, fz + 0.008, mats.lamp);
        addBox(g, W * 0.065, 0.105, 0.034, sx * W * 0.455, hy, fz + 0.008, mats.amber);
      }
    } else if (nose === 'bolan') {
      // Iconic round headlamps in wide black bezel grille (Potohar jeep & Bolan microvan)
      addBox(g, W * 0.88, 0.18, 0.03, 0, hy, fz + 0.004, mats.trim);
      for (let s = -2; s <= 2; s++) {
        addBox(g, W * 0.34, 0.016, 0.036, 0, hy + s * 0.028, fz + 0.008, mats.trimGloss);
      }
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(getCylGeo(0.072, 0.072, 0.038, high ? 16 : 10), mats.lamp);
        hl.rotation.x = Math.PI / 2; hl.position.set(sx * W * 0.33, hy, fz + 0.010); g.add(hl);
        addBox(g, W * 0.065, 0.055, 0.034, sx * W * 0.43, hy - 0.05, fz + 0.008, mats.amber);
      }
    } else if (nose === 'civic95' || nose === 'civic96') {
      // Sleek Honda face: minimal slot (EG/Accord) or trapezoidal honeycomb grille (EK) + wide crystal lamps
      const grW = nose === 'civic96' ? W * 0.30 : W * 0.34;
      const grH = nose === 'civic96' ? 0.11 : 0.075;
      addBox(g, grW, grH, 0.03, 0, hy - 0.01, fz + 0.005, mats.trim);
      addBox(g, grW + 0.02, 0.02, 0.034, 0, hy + grH * 0.42, fz + 0.008, mats.chrome);
      if(!ORIGINAL_CAR_ASSETS[id])addBox(g, 0.055, 0.048, 0.038, 0, hy - 0.01, fz + 0.011, mats.chrome); // Honda H emblem
      for (const sx of [-1, 1]) {
        const lw = nose === 'civic96' ? W * 0.24 : W * 0.22;
        const lh = nose === 'civic96' ? 0.11 : 0.088;
        addBox(g, lw + 0.02, lh + 0.02, 0.03, sx * W * 0.32, hy, fz + 0.004, mats.trim);
        addBox(g, lw, lh, 0.036, sx * W * 0.32, hy, fz + 0.009, mats.lamp);
        addBox(g, W * 0.062, lh, 0.036, sx * W * 0.455, hy, fz + 0.009, mats.amber);
      }
    } else {
      // Corolla, Sunny, Lancer, City, Hilux, Pajero, Suzuki hatches/Margalla
      addBox(g, W * 0.40, 0.13, 0.03, 0, hy - 0.008, fz + 0.005, mats.trim);
      addBox(g, W * 0.38, 0.024, 0.036, 0, hy + 0.006, fz + 0.008, accentTrimMat);

      if (nose === 'corolla' || nose === 'hilux') addBox(g, 0.09, 0.045, 0.04, 0, hy, fz + 0.011, mats.chrome);
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.23, 0.125, 0.03, sx * W * 0.32, hy, fz + 0.004, mats.trim);
        addBox(g, W * 0.195, 0.096, 0.036, sx * W * 0.32, hy, fz + 0.009, mats.lamp);
        addBox(g, W * 0.062, 0.092, 0.036, sx * W * 0.45, hy, fz + 0.009, mats.amber);
      }
    }
    addBox(g, W * 0.28, 0.095, 0.024, 0, bumpY + 0.01, L / 2 + 0.128, mats.plate);

    // 6. REAR FACE IDENTITY (distinct tail clusters with brake, amber & white reverse lenses!)
    const rz = -L / 2 - noseExt - 0.008;
    const ry = clearance + (tailY - clearance) * 0.66;
    const tail = prof.tail || (isBig || isVan || isPickup ? 'tall' : 'sedan');

    if (tail === 'audi100') {
      // Full-width Audi 100 C3 red rear light bar + subtle reverse centers
      addBox(g, W * 0.92, 0.135, 0.03, 0, ry, rz, mats.trim);
      addBox(g, W * 0.88, 0.10, 0.036, 0, ry, rz - 0.006, mats.brake);
      for (const sx of [-1, 1]) addBox(g, W * 0.08, 0.05, 0.04, sx * W * 0.20, ry - 0.015, rz - 0.008, mats.reverse);
    } else if (tail === 'corolla') {
      // Corolla AE101 / Accord: full-width rear garnish bar connecting wide tail clusters
      addBox(g, W * 0.90, 0.125, 0.028, 0, ry, rz, mats.trim);
      addBox(g, W * 0.86, 0.068, 0.034, 0, ry + 0.016, rz - 0.006, mats.brake);
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.18, 0.038, 0.036, sx * W * 0.34, ry - 0.036, rz - 0.007, mats.amber);
        addBox(g, W * 0.09, 0.038, 0.036, sx * W * 0.16, ry - 0.036, rz - 0.007, mats.reverse);
      }
    } else if (tail === 'civic96' || tail === 'civic95') {
      // Iconic Honda Civic EK/EG red-and-clear two-tone horizontal clusters
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.28, 0.135, 0.03, sx * W * 0.33, ry, rz, mats.trim);
        addBox(g, W * 0.25, 0.072, 0.036, sx * W * 0.33, ry + 0.025, rz - 0.006, mats.brake);
        addBox(g, W * 0.13, 0.044, 0.036, sx * W * 0.27, ry - 0.035, rz - 0.006, mats.reverse);
        addBox(g, W * 0.11, 0.044, 0.036, sx * W * 0.40, ry - 0.035, rz - 0.006, mats.amber);
      }
    }  else if (tail === 'merc') {
      // W114/W123 long, horizontal ribbed lenses and a broad chrome trunk bar.
      addBox(g, W * 0.88, 0.032, 0.040, 0, ry + 0.09, rz - 0.008, mats.chrome);
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.28, 0.145, 0.032, sx * W * 0.33, ry, rz, mats.trim);
        addBox(g, W * 0.24, 0.052, 0.039, sx * W * 0.33, ry + 0.038, rz - 0.007, mats.brake);
        addBox(g, W * 0.24, 0.034, 0.039, sx * W * 0.33, ry - 0.008, rz - 0.007, mats.amber);
        addBox(g, W * 0.086, 0.030, 0.040, sx * W * 0.21, ry - 0.045, rz - 0.008, mats.reverse);
      }
    } else if (tail === 'hatch') {
      // Tall corner lamps make every hatchback silhouette recognisable from
      // chase view, rather than reusing a generic sedan tail.
      const lampH = Math.max(0.18, H * 0.18);
      for (const sx of [-1, 1]) {
        addBox(g, W * 0.15, lampH + 0.025, 0.032, sx * W * 0.405, ry + lampH * 0.05, rz, mats.trim);
        addBox(g, W * 0.12, lampH * 0.48, 0.040, sx * W * 0.405, ry + lampH * 0.16, rz - 0.007, mats.brake);
        addBox(g, W * 0.12, lampH * 0.20, 0.040, sx * W * 0.405, ry - lampH * 0.17, rz - 0.007, mats.amber);
        addBox(g, W * 0.060, lampH * 0.18, 0.040, sx * W * 0.345, ry - lampH * 0.17, rz - 0.008, mats.reverse);
      }
    } else {
      const lw = tail === 'tall' ? W * 0.15 : W * 0.24;
      const lh = tail === 'tall' ? 0.23 : 0.12;
      for (const sx of [-1, 1]) {
        addBox(g, lw + 0.028, lh + 0.024, 0.03, sx * W * 0.35, ry, rz, mats.trim);
        addBox(g, lw, lh * 0.62, 0.036, sx * W * 0.35, ry + lh * 0.16, rz - 0.006, mats.brake);
        addBox(g, lw * 0.56, lh * 0.28, 0.036, sx * (W * 0.35 + lw * 0.22), ry - lh * 0.32, rz - 0.006, mats.amber);
        addBox(g, lw * 0.40, lh * 0.28, 0.036, sx * (W * 0.35 - lw * 0.28), ry - lh * 0.32, rz - 0.006, mats.reverse);
      }
    }

    // Rear closure seam, centre badge, bumper reflectors and high-mounted
    // stop lamp: details that remain visible in the normal chase camera.
    const trunkY = tail === 'hatch' || tail === 'tall' ? ry + 0.14 : ry + 0.105;
    addBox(g, W * 0.70, 0.010, 0.018, 0, trunkY, rz - 0.004, mats.seam);
    const badge = new THREE.Mesh(getCylGeo(Math.max(0.022, W * 0.026), Math.max(0.022, W * 0.026), 0.018, high ? 14 : 10), accentTrimMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, ry + 0.018, rz - 0.018);
    if(!ORIGINAL_CAR_ASSETS[id])g.add(badge);
    for (const sx of [-1, 1]) {
      addBox(g, W * 0.075, 0.032, 0.026, sx * W * 0.40, bumpY + 0.010, rz - 0.075, mats.brake);
    }
    if (!isVan && !isPickup && !prof.spareTire) {
      addBox(g, W * 0.18, 0.026, 0.028, 0, Math.max(ry + 0.18, H - 0.055), rz - 0.010, mats.brake);
    }
    if (isSport) {
      addBox(g, W * 0.54, 0.045, 0.12, 0, bumpY - 0.070, rz - 0.045, mats.trim);
      for (const sx of [-1, 1]) addBox(g, W * 0.09, 0.018, 0.035, sx * W * 0.18, bumpY - 0.070, rz - 0.110, mats.trimGloss);
    }

    if (prof.spareTire) {
      const spTire = new THREE.Mesh(getCylGeo(wr * 0.92, wr * 0.92, 0.22, high ? 24 : 14), mats.rubber);
      spTire.rotation.x = Math.PI / 2; spTire.position.set(0, ry + 0.05, rz - 0.12); if (high) spTire.castShadow = true; g.add(spTire);
      const spRim = new THREE.Mesh(getCylGeo(wr * 0.56, wr * 0.56, 0.24, high ? 16 : 10), mats.rim);
      spRim.rotation.x = Math.PI / 2; spRim.position.set(0, ry + 0.05, rz - 0.125); g.add(spRim);
    } else {
      addBox(g, W * 0.30, 0.10, 0.022, 0, ry - 0.13, rz - 0.006, mats.plate);
    }

    // Chrome exhaust tip(s)
    const exhCount = isSport ? 2 : 1, exhaustOutlets=[];
    for (let e = 0; e < exhCount; e++) {
      const x=W * 0.30 + e * 0.095, y=bumpY - 0.085, z=-L / 2 - 0.165;
      const exh = new THREE.Mesh(getCylGeo(0.038, 0.038, 0.16, 10), mats.chrome);
      exh.rotation.x = Math.PI / 2;
      exh.position.set(x,y,z+.08);
      g.add(exh);
      exhaustOutlets.push([x,y,z,.038]);
    }

    // Classic 90s whip radio antenna, fender side repeaters, fuel flap & rear CHMSL stop bar
    const ant = new THREE.Mesh(getCylGeo(0.006, 0.010, 0.56, 6), mats.chrome);
    ant.rotation.x = -0.28;
    ant.position.set(W * 0.38, beltY + 0.24, bF + 0.06);
    g.add(ant);
    for (const sx of [-1, 1]) {
      addBox(g, 0.018, 0.034, 0.068, sx * (W / 2 + 0.008), beltY - 0.14, L * 0.26, mats.amber);
    }
    addBox(g, 0.012, 0.11, 0.14, -(W / 2 + 0.005), beltY - 0.10, -L * 0.32, mats.seam);
    addBox(g, W * 0.22, 0.032, 0.022, 0, Math.min(H - 0.06, beltY + 0.08), bR - 0.036, mats.brake);

    // Showroom interior silhouette: dash cowl and twin front seat headrests; the live cabin mirror is the only center mirror.
    if (high) {
      addBox(g, cabW * 0.78, 0.14, 0.26, 0, beltY + 0.04, bF - 0.18, mats.well);
      for (const sx of [-1, 1]) {
        addBox(g, cabW * 0.18, 0.16, 0.09, sx * cabW * 0.22, beltY + cabH * 0.34, (rF + rR) * 0.5 + 0.05, mats.trim);
      }
    }

    // 7. RECESSED WHEEL ARCHES, MUDFLAPS & DETAILED MULTI-SPOKE WHEELS
    const axF = L * (cfg.axF || 0.31);
    const axR = L * (cfg.axR || -0.31);
    const trackW = W / 2 - 0.075;
    const tireW = isBig ? 0.25 : 0.21;

    const wheels = [];
    for (const sx of [-1, 1]) {
      for (const zz of [axF, axR]) {
        const well = new THREE.Mesh(getCylGeo(wr * 1.15, wr * 1.15, tireW + 0.08, 14), mats.well);
        well.rotation.z = Math.PI / 2;
        well.position.set(sx * (trackW - 0.04), wr * 1.04, zz);
        g.add(well);
        if (prof.flares || isBig || isPickup) {
          const flare = new THREE.Mesh(getTorusGeo(wr * 1.18, 0.055, 8, high ? 18 : 12, Math.PI), mats.trim);
          flare.rotation.y = Math.PI / 2;
          flare.position.set(sx * (W / 2 + 0.01), wr * 1.02, zz);
          g.add(flare);
        }
        if (prof.mudflaps && zz === axR) {
          addBox(g, tireW * 0.92, wr * 0.55, 0.025, sx * trackW, wr * 0.42, zz - wr * 1.05, mats.trim);
        }
        const wheel=addWheel(g, sx * trackW, wr, zz, wr, tireW, wStyle, mats, high);
        wheel.userData.radius=wr;wheel.userData.front=zz===axF;wheel.rotation.order='YXZ';wheels.push(wheel);
      }
    }

    installCustomRims(wheels,opts.livery);

    // Optional forward headlight spotlight + soft feathered gradient beams for player car
    let headCones = [];
    if (opts.isPlayer && !high) {
      const beam = new THREE.SpotLight(0xffe9ba, 0.95, 42, Math.PI / 4.6, 0.85, 1.35);
      beam.position.set(0, hy, L / 2 + 0.12);
      beam.target.position.set(0, 0, L / 2 + 24);
      g.add(beam);
      g.add(beam.target);
      headCones = addSoftHeadBeams(g, W * 0.34, hy, L / 2, 10.5);
    }

    g.userData = {
      brakeMats: [mats.brake],
      headMats: [mats.lamp],
      headCones,
      wheels,
      wheelR: wr,
      exhaustLocal: exhaustOutlets[0].slice(0,3),
      exhaustOutlets,
      width: W,
      len: L,
      hgt: H
    };
    return g;
  }

  // Optional external .glb sculpted car model registry (assets/models/<carId>.glb)
  const GLB_MANIFEST = new Set([ 'civic95', 'civic96', 'corolla', 'hilux',
    'sunny', 'pajero', 'swift', 'w123', 'merc70', 'audi100',
    'fx', 'mehran', 'khyber', 'starlet', 'margalla', 'bolan',
    'alto2000', 'cultus2000', 'cuore2000', 'santro2000',
    'civic01', 'corolla02', 'baleno99',
    'accord03']);
  // Independently generated first-party replacements. Distinct names deliberately never hit the old cached asset URLs.
  const ORIGINAL_CAR_ASSETS={};
  const GLB_YAW_FIX = {};
  const EXTERNAL_MODELS = new Map();
  const MODEL_VERSIONS = new Map();
  const PENDING_LOADS = new Map();
  const TRIED_LOADS = new Set();
  const retryAfter = new Map();
  let SHARED_GLTF_LOADER = null;

  function getModelVersion(carId) {
    return MODEL_VERSIONS.get(String(carId || '')) || 0;
  }

  const MAX_CACHED_CARS = 10;
  const PROTECTED_CACHE_IDS = new Set();
  function disposeModelResources(obj3d) {
    if (!obj3d) return;
    const geos = new Set(), mats = new Set(), texs = new Set();
    obj3d.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (!m) continue;
          mats.add(m);
          for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
            if (m[k]) texs.add(m[k]);
          }
        }
      }
    });
    texs.forEach(t => { try { t.dispose(); } catch (e) {} });
    mats.forEach(m => { try { m.dispose(); } catch (e) {} });
    geos.forEach(g => { try { g.dispose(); } catch (e) {} });
  }
  function touchCacheKey(k) {
    if (!EXTERNAL_MODELS.has(k)) return;
    const v = EXTERNAL_MODELS.get(k);
    EXTERNAL_MODELS.delete(k);
    EXTERNAL_MODELS.set(k, v);
  }
  function evictLRUIfNeeded(keepKey) {
    while (EXTERNAL_MODELS.size > MAX_CACHED_CARS) {
      let victim = null;
      for (const key of EXTERNAL_MODELS.keys()) {
        if (key === keepKey || PROTECTED_CACHE_IDS.has(key)) continue;
        victim = key;
        break;
      }
      if (!victim) break;
      const obj = EXTERNAL_MODELS.get(victim);
      EXTERNAL_MODELS.delete(victim);
      TRIED_LOADS.delete(victim);
      disposeModelResources(obj);
    }
  }
  const CAR_BODY_MATS = {
    pajero:     ['Material'],
    bolan:      ['S_Boya'],
    alto2000:   ['Alto_Paint'],
    swift:      ['SF_Paint'],
    margalla:   ['SF_Paint'],
    starlet:    ['Material.001','Material.016'],
    cultus2000: ['tripo_mat_889a1a38'],
    mehran:     ['0031_PapayaWhip'],
    baleno99:   ['paint_low'],
    civic95:    ['MI_CarPaint_LightBlue_CC_FinalCar_Combined_v4'],
    civic96:    ['Body_MAT'],
    fx:         ['carpaint'],
    hilux:      ['material_2_16'],
    khyber:     ['Body_Rusty'],
    merc70:     ['carpaint'],
    sunny:      ['carpaint'],
    w123:       ['carpaint'],
    corolla:    ['RED_STOP_LIGHT'],
    audi100:    ['carpaint.065'],
    // 1997-2005 expansion (exact verified solid-color paint mats only)
    cuore2000:  ['carpaint'],
    santro2000: ['Carpaint'],
    civic01:    ['carpaint'],
    corolla02:  ['Super_White_II_040', 'Paint1', '0131_Silver2'],
    accord03:   ['carpaint']};

  // Some exporters reused a trim or lens material on separate painted parts.
  // Identify these by *both* object and material before cloning a paint finish.
  function bodyPanel(id,mesh,material) {
    if (!material || !CAR_BODY_MATS[id]?.includes(material.name)) return false;
    if (id==='pajero') return /^Object_(26|28|31|34|37)$/.test(mesh.name);
    if (id==='cultus2000') return mesh.name.startsWith('Body_');
    if (id==='corolla') return /^Object_2[56]$/.test(mesh.name);
    if (id==='hilux') return mesh.name.startsWith('material_8_16');
    return true;
  }

  const repairPaint = new Set(['fx','cuore2000','bolan','starlet','sunny','merc70',
    'w123','khyber','audi100','accord03','civic01','santro2000','hilux','corolla','mehran']);
  const repaired = new WeakSet();
  // Rebuild just the shading normals, once per loaded panel. Connect duplicate
  // positions at UV seams, but retain separate normal fans along sharp folds.
  function panelNormals(g) {
    const THREE = window.THREE;
    const pos = g.attributes.position;
    if (!pos || pos.count<36 || repaired.has(g)) return;
    repaired.add(g);
    if (!g.boundingBox) g.computeBoundingBox();
    const scale = 100000 / Math.max(1e-6,g.boundingBox.getSize(new THREE.Vector3()).length());
    const byPoint = new Map(), fans = [], strongest = [];
    const vec = new THREE.Vector3();
    for(let i=0;i<pos.count;i++) {
      vec.fromBufferAttribute(pos,i).multiplyScalar(scale).round();
      const key = vec.x+','+vec.y+','+vec.z;
      if(!byPoint.has(key)) byPoint.set(key,[]);
      fans.push(byPoint.get(key));
    }
    const index = g.index, count = (index || pos).count;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for(let i=0;i<count;i+=3) {
      const x=index?index.getX(i):i, y=index?index.getX(i+1):i+1, z=index?index.getX(i+2):i+2;
      a.fromBufferAttribute(pos,x);
      b.fromBufferAttribute(pos,y).sub(a);
      const normal = new THREE.Vector3().fromBufferAttribute(pos,z).sub(a);
      normal.crossVectors(b,normal);
      const area = normal.length();
      if(!area) continue;
      normal.divideScalar(area);
      const face={normal,area};
      for(const v of [x,y,z]) {
        fans[v].push(face);
        if(!strongest[v] || area>strongest[v].area) strongest[v]=face;
      }
    }
    const out = new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
    for(let i=0;i<pos.count;i++) {
      vec.set(0,0,0);
      const anchor=strongest[i];
      if(anchor) {
        for(const face of fans[i]) {
          if(face.normal.dot(anchor.normal)>.80) vec.addScaledVector(face.normal, Math.sqrt(face.area));
        }
      } else if(g.attributes.normal) vec.fromBufferAttribute(g.attributes.normal,i);
      vec.normalize();
      out.setXYZ(i,vec.x,vec.y,vec.z);
    }
    g.setAttribute('normal',out);
  }

  // The Cultus has a single white texture over its whole shell, including
  // the windows. Mask the cabin on the actual surface in car coordinates.
  // Keep the original ink lines, badges and trim underneath the finish.
  function finishCultus(mesh,inner,livery) {
    const THREE=window.THREE, box=new THREE.Box3().setFromObject(inner,true);
    const size=box.getSize(new THREE.Vector3());
    const local=new THREE.Matrix4().makeScale(1/size.x,1/size.y,1/size.z)
      .multiply(new THREE.Matrix4().makeTranslation(-box.min.x,-box.min.y,-box.min.z))
      .multiply(mesh.matrixWorld);
    const mat=mesh.material;
    if(mat.normalMap)mat.normalScale.multiplyScalar(.28);
    const tint=new THREE.Color(0x18283e);
    if(livery?.tintColor&&livery.tintStrength>0)tint.lerp(new THREE.Color(livery.tintColor),Math.min(.55,livery.tintStrength*.55));
    tint.multiplyScalar(.22);
    mat.customProgramCacheKey=()=>'cultus-cabin';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.cabinSpace={value:local};
      shader.uniforms.cabinTint={value:tint};
      shader.vertexShader='uniform mat4 cabinSpace; varying vec3 cabinPos;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ncabinPos = (cabinSpace * vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 cabinPos; uniform vec3 cabinTint;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float y=cabinPos.y, z=cabinPos.z, side=abs(cabinPos.x-.5);
          float sidePane = min(z-(.075+.26*(y-.65)), .709-.62*(y-.65)-z);
          sidePane = min(sidePane,min(abs(z-.423)-.016,abs(z-.236+.13*(y-.65))-.015));
          float windscreen = min(.438-.20*(y-.65)-side,max(z-.53,.14-z));
          float glass = min(min(y-.651,.957-y),max(sidePane,windscreen));
          diffuseColor.rgb = mix(diffuseColor.rgb,cabinTint,smoothstep(-.004,.004,glass));
          if (y<.35 && (z<.07 || z>.92)) diffuseColor.rgb *= .18;
        `);
    };
  }

  // Imported double-sided lenses sometimes contain a second copy of
  // the same triangle. Only collapse exact position/UV matches on these
  // known lens meshes. Keep separate interior shells and decal layers.
  function cleanLens(g){
    if(!g.index || g.groups.length)return;
    const {position:p,uv}=g.attributes,keys=[],seen=new Set(),indices=[];
    for(let i=0;i<p.count;i++)keys.push([p.getX(i),p.getY(i),p.getZ(i),uv?.getX(i),uv?.getY(i)].join(','));
    const src=g.index.array;
    for(let i=0;i<src.length;i+=3){
      const a=src[i],b=src[i+1],c=src[i+2];
      const key=[keys[a],keys[b],keys[c]].sort().join('|');
      if(seen.has(key))continue;
      seen.add(key);indices.push(a,b,c);
    }
    if(indices.length<src.length)g.setIndex(indices);
  }

  function registerExternalModel(carId, obj3d) {
    if (!carId || !obj3d) return;
    const k = String(carId);
    // Mark all geometries/materials/textures shared so scene disposal never corrupts cached GLBs
    obj3d.traverse((o) => {
      if (o.geometry) {
        if (o.isMesh && repairPaint.has(k) && bodyPanel(k,o,o.material)) panelNormals(o.geometry);
        if(k==='civic01' && o.name==='Object_2' && o.material?.name==='clearglass'
          && o.material.side===window.THREE.DoubleSide)cleanLens(o.geometry);
        markShared(o.geometry);
      }
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (!m) continue;
          markShared(m);
          for (const tk of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
            if (m[tk]) markShared(m[tk]);
          }
        }
      }
    });
    EXTERNAL_MODELS.set(k, obj3d);
    MODEL_VERSIONS.set(k, (MODEL_VERSIONS.get(k) || 0) + 1);
    evictLRUIfNeeded(k);
  }

  function getGLTFLoader() {
    if (SHARED_GLTF_LOADER) return SHARED_GLTF_LOADER;
    if (!window.THREE || !window.THREE.GLTFLoader) return null;
    const loader = new window.THREE.GLTFLoader();
    if (window.MeshoptDecoder) loader.setMeshoptDecoder(window.MeshoptDecoder);
    if (window.THREE.DRACOLoader && loader.setDRACOLoader) {
      const draco = new window.THREE.DRACOLoader();
      draco.setDecoderPath('./vendor/draco/');
      loader.setDRACOLoader(draco);
    }
    SHARED_GLTF_LOADER = loader;
    return loader;
  }

  function loadExternalModel(carId, url) {
    if (typeof window === 'undefined' || !carId) return Promise.resolve(null);
    const k = String(carId);
    if (!GLB_MANIFEST.has(k)) return Promise.resolve(null);
    if (EXTERNAL_MODELS.has(k)) return Promise.resolve(EXTERNAL_MODELS.get(k));
    if (PENDING_LOADS.has(k)) return PENDING_LOADS.get(k);
    if (window.location && window.location.protocol === 'file:') return Promise.resolve(null);
    if (!url && (retryAfter.get(k) || 0) > Date.now()) return Promise.resolve(null);
    const loader = getGLTFLoader();
    if (!loader) return Promise.resolve(null);
    TRIED_LOADS.add(k);
    const revision = '?v=91.12'; // Fleet glazing changed; avoid reusing stale HTTP/service-worker model bytes.
    const target = url || ('./assets/models/' + encodeURIComponent(ORIGINAL_CAR_ASSETS[k]||k) + '.glb' + revision);
    const p = new Promise((resolve) => {
      try {
        loader.load(target, (gltf) => {
          PENDING_LOADS.delete(k);
          const scene = gltf && gltf.scene ? gltf.scene : null;
          if (scene) {
            scene.traverse((o) => {
              if (o.isMesh) {
                o.castShadow = true;
                o.receiveShadow = true;
              }
            });
            registerExternalModel(k, scene);
          }
          resolve(scene);
        }, undefined, () => {
          PENDING_LOADS.delete(k);
          resolve(null);
        });
      } catch (e) {
        PENDING_LOADS.delete(k);
        resolve(null);
      }
    });
    p.then(scene => {
      PENDING_LOADS.delete(k);
      if (scene) retryAfter.delete(k);
      else {
        TRIED_LOADS.delete(k);
        retryAfter.set(k, Date.now() + 15000);
      }
    });
    PENDING_LOADS.set(k, p);
    return p;
  }

  // Measurements in metres at the roster length. These GLBs batch the
  // wheels by material, sometimes in the same primitive as the wings or sills.
  // Radius and half-width include clearance for the original baked steering.
  const wheelEnvelopes = {
    fx:      {length:3.30, x:.575, y:.247, front:1.083, rear:-1.058, radius:.255, halfWidth:.110},
    mehran:  {length:3.30, x:.625, y:.262, front:1.136, rear:-1.144, radius:.277, halfWidth:.153, yaw:-.262},
    civic95: {length:4.40, x:.709, y:.325, front:1.296, rear:-1.471, radius:.342, halfWidth:.125}};

  // Assign entire connected islands, never cut triangles out of the body.
  // Zero is the body, 1..4 identify the four corners. Work on private arrays
  // so cars built from the same cached GLB keep independent wheel transforms.
  function wheelIslands(mesh, profile, length) {
    const THREE = window.THREE;
    const g=mesh.geometry, pos=g.attributes.position, idx=g.index?.array;
    const parent=new Uint32Array(pos.count);
    const tag=new Uint8Array(pos.count);
    const v=new THREE.Vector3();
    const scale=profile.length/length;
    let hits=0;
    for(let i=0;i<pos.count;i++){
      parent[i]=i;
      v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).multiplyScalar(scale);
      if(Math.abs(Math.abs(v.x)-profile.x)>profile.halfWidth) continue;
      const front=v.z>0;
      const dz=v.z-(front?profile.front:profile.rear);
      const radius=front?profile.radius:(profile.rearRadius||profile.radius);
      if(dz*dz+(v.y-profile.y)**2>radius*radius) continue;
      tag[i]=1+(v.x>0?1:0)+(front?2:0);
      hits++;
    }
    if(!hits) return null;
    function find(i){
      while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
      return i;
    }
    for(let i=0;i<(idx?idx.length:pos.count);i+=3){
      const a=find(idx?idx[i]:i);
      for(let j=1;j<3;j++){
        const b=find(idx?idx[i+j]:i+j);
        if(tag[a]!==tag[b]) tag[a]=0;
        parent[b]=a;
      }
    }
    for(let i=0;i<pos.count;i++) tag[i]=tag[find(i)];
    return tag;
  }

  // Opaque imports can carry a bogus transmission extension (notably the
  // Audi's rubber, chassis, chrome and interior). Never convert those solids
  // into alpha-blended race lenses. Preserve the cloned material's appearance.
  function solidMaterial(m) {
    const c=m.clone();
    c.transparent=false; c.opacity=1; c.depthWrite=true;
    c.alphaTest=0;
    if(c.transmission!==undefined){c.transmission=0;c.thickness=0;}
    c.userData={...c.userData,gtSolidTrim:true};
    delete c.userData._nfsShared;
    return c;
  }

  // Mint a separate race material only when transmission would force a second
  // whole-scene render. Thin indicator and window covers keep their original
  // tint, alpha, maps and normal response. Garage materials remain untouched.
  function raceLenses(body) {
    const swapped = new Map();
    function adapt(m) {
      if(!m || m.userData?.gtBodyPaint || m.userData?.gtRimPaint || !(m.transmission>0)) return m;
      if(!swapped.has(m)) {
        // The alpha-opaque glTF materials are solids, not glazing. The
        // all-24 audit found no genuine transmissive lenses with this flag.
        if (!m.transparent && m.opacity>=.999 && !m.userData?.gtGlass) {
          swapped.set(m,solidMaterial(m));
          return swapped.get(m);
        }
        const thin=m.clone();
        thin.transmission=0;
        thin.thickness=0;
        thin.transparent=true;
        thin.opacity=Math.min(.50,Math.max(.25,m.opacity));
        thin.depthWrite=false;
        thin.forceSinglePass=true;
        delete thin.userData._nfsShared;
        swapped.set(m,thin);
      }
      return swapped.get(m);
    }
    body.traverse(m=>{
      if(!m.isMesh) return;
      m.material=Array.isArray(m.material) ? m.material.map(adapt) : adapt(m.material);
    });
    return swapped;
  }

  // Some imports have hundreds of distinct but identical caliper materials.
  // Compare complete render properties and shared texture identities, keeping
  // any lens and customized shader state isolated.
  function materialKey(m) {
    if(!m.isMeshStandardMaterial || m.onBeforeCompile!==window.THREE.Material.prototype.onBeforeCompile ||
      m.emissive.getHex()!==0) return m.uuid;
    const props={};
    for(const key of Object.keys(m)) {
      if(key==='uuid'||key==='userData'||key==='_listeners'||key==='version')continue;
      const a=m[key];
      if(a==null || typeof a!=='object')props[key]=a;
      else if(a.isTexture)props[key]=a.uuid;
      else if(a.toArray)props[key]=a.toArray();
      else if(key==='defines' || key==='iridescenceThicknessRange')props[key]=a;
      else return m.uuid;
    }
    return JSON.stringify(props);
  }

  // Batch only opaque, rigid pieces sharing the exact same material. Preserve
  // the original indexed topology and leave each steering/spin pivot independent.
  function batchRaceCar(body, wheels) {
    const T=window.THREE;
    body.updateMatrixWorld(true);
    const groups=new Map([body,...wheels].map(node=>[node,new Map()]));
    const keysByMaterial=new Map();
    body.traverseVisible(mesh=>{
      const g=mesh.geometry, m=mesh.material;
      if (!mesh.isMesh || mesh.userData.gtSteeringSource || /^SteeringWheel/i.test(mesh.name) || mesh.children.length || mesh.isSkinnedMesh || mesh.isInstancedMesh ||
          mesh.morphTargetInfluences || !m || Array.isArray(m) || m.transparent || m.transmission ||
          !g?.attributes.normal || g.drawRange.start || g.drawRange.count!==Infinity) return;
      let base=mesh.parent;
      while(base && !groups.has(base)) base=base.parent;
      if (!base) return;
      const keys=Object.keys(g.attributes).sort();
      if (keys.some(k=>!['position','normal','uv','uv1','uv2','color'].includes(k))) return;
      if(!keysByMaterial.has(m))keysByMaterial.set(m,materialKey(m));
      const key=keysByMaterial.get(m)+'|'+keys.map(k=>k+g.attributes[k].itemSize).join(',');
      const buckets=groups.get(base);
      if(!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(mesh);
    });
    const matrix=new T.Matrix4(), normal=new T.Matrix3(), v=new T.Vector3();
    for (const [base,buckets] of groups) {
      const inverse=base.matrixWorld.clone().invert();
      for(const pieces of buckets.values()) {
        if(pieces.length<2) continue;
        const first=pieces[0], geo=new T.BufferGeometry();
        let vertices=0, indices=0;
        for(const {geometry:g} of pieces) {
          vertices+=g.attributes.position.count;
          indices+=(g.index||g.attributes.position).count;
        }
        for(const [key,attr] of Object.entries(first.geometry.attributes)) {
          geo.setAttribute(key,new T.BufferAttribute(new Float32Array(vertices*attr.itemSize),attr.itemSize));
        }
        const index=vertices<65535 ? new Uint16Array(indices) : new Uint32Array(indices);
        let offset=0, cursor=0;
        for(const piece of pieces) {
          const g=piece.geometry;
          matrix.multiplyMatrices(inverse,piece.matrixWorld);
          normal.getNormalMatrix(matrix);
          for(const [key,out] of Object.entries(geo.attributes)) {
            const src=g.attributes[key];
            for(let i=0;i<src.count;i++) {
              const j=i+offset;
              if (key==='position' || key==='normal') {
                v.fromBufferAttribute(src,i);
                if(key==='position') v.applyMatrix4(matrix); else v.applyNormalMatrix(normal);
                out.setXYZ(j,v.x,v.y,v.z);
              } else {
                out.setXY(j,src.getX(i),src.getY(i));
                if(src.itemSize>2) out.setZ(j,src.getZ(i));
                if(src.itemSize>3) out.setW(j,src.getW(i));
              }
            }
          }
          const mirrored=matrix.determinant()<0, count=(g.index||g.attributes.position).count;
          for(let i=0;i<count;i+=3) {
            index[cursor++]=offset+(g.index?g.index.getX(i):i);
            const b=i+(mirrored?2:1), c=i+(mirrored?1:2);
            index[cursor++]=offset+(g.index?g.index.getX(b):b);
            index[cursor++]=offset+(g.index?g.index.getX(c):c);
          }
          offset+=g.attributes.position.count;
        }
        geo.setIndex(new T.BufferAttribute(index,1));
        geo.computeBoundingSphere();
        const combined=new T.Mesh(geo,first.material);
        combined.castShadow=first.castShadow;
        combined.receiveShadow=first.receiveShadow;
        for(const piece of pieces) piece.removeFromParent();
        base.add(combined);
      }
    }
  }

  // Rear aperture centres (x,y,z in car-local metres, radius) measured on
  // the normalized shipped GLBs, before suspension, wheel spin or camera.
  // A fifth flag identifies a shell without an actual rear outlet: add a
  // discreet physical tip at that measured bumper cutout/underside.
  const EXHAUST_APERTURES={
    fx:[[ -.375,.245,-1.610,.030,1]], mehran:[[-.375,.280,-1.563,.025]],
    khyber:[[.425,.245,-1.810,.030,1]], bolan:[[-.350,.355,-1.600,.030,1]],
    starlet:[[.460,.200,-1.855,.035]],
    hilux:[[-.435,.405,-2.390,.035,1]], margalla:[[.425,.140,-2.045,.030]],
    swift:[[.425,.140,-1.869,.030]], civic95:[[-.415,.335,-2.150,.035,1]],
    civic96:[[-.415,.275,-2.170,.040]], corolla:[[.475,.310,-1.954,.035]],
    sunny:[[-.420,.335,-2.130,.035,1]],
    pajero:[[.575,.525,-1.754,.038]], merc70:[[.505,.415,-2.292,.025],[.440,.415,-2.292,.025]],
    w123:[[.450,.370,-2.300,.030,1]], audi100:[[.495,.365,-2.334,.025],[.425,.365,-2.334,.025]],
    alto2000:[[-.330,.175,-1.742,.025]], cultus2000:[[-.350,.150,-1.780,.025,1]],
    cuore2000:[[-.445,.255,-1.660,.028,1]], santro2000:[[-.350,.300,-1.750,.030,1]],
    baleno99:[[-.438,.268,-2.029,.037]],
    corolla02:[[-.537,.276,-2.122,.027]], civic01:[[.305,.260,-2.026,.040]], accord03:[[-.482,.304,-2.223,.035]]};
  let exhaustTipMaterial;
  function fitExhaustTip(root,outlet) {
    // One small shared lathed mesh, with a recessed mouth and rounded lip.
    const T=window.THREE,key='gt-tailpipe-hollow';
    if(!GEO_CACHE.has(key))GEO_CACHE.set(key,markShared(new T.LatheGeometry(
      [[0,.68],[.72,.68],[.72,.06],[.84,0],[1,.06],[1,.94],[.88,1]].map(([x,y])=>new T.Vector2(x,y)),12)));
    if(!exhaustTipMaterial)exhaustTipMaterial=markShared(new T.MeshStandardMaterial({color:0x70777e,metalness:.78,roughness:.35,side:T.DoubleSide}));
    const [x,y,z,r]=outlet,tip=new T.Mesh(GEO_CACHE.get(key),exhaustTipMaterial);
    tip.name='GT97 tailpipe';tip.position.set(x,y,z);tip.scale.set(r,.16,r);tip.rotation.x=Math.PI/2;
    root.add(tip);
  }
  // Surveyed disconnected factory interior mirror housing, lens and mounting
  // components in the normalized source-car frame. Never filter exterior door
  // mirrors or a whole shared material. Models with no center mirror need no cut.
  const CABIN_MIRROR_CUTS={
    merc70:[["Object_27",-0.0201,1.2873,0.4462,-0.0015,1.3031,0.4614],["Object_51",-0.1073,1.267,0.4188,0.0878,1.3181,0.48],["Object_52",-0.105,1.2699,0.4201,0.0868,1.3184,0.4729],["@mirror",-0.1193,1.255,0.4068,0.0998,1.3301,0.492],["@mount",-0.045,1.28,0.38,0.04,1.39,0.52]],
    fx:[["Object_26",-0.0885,1.2,0.1849,0.0904,1.2511,0.2026],["Object_26",-0.0278,1.2232,0.1992,0.0288,1.3051,0.2446],["@mirror",-0.1005,1.188,0.1729,0.1024,1.2631,0.2146]],
    khyber:[["Rear_Mirror_Interior1_0",-0.0864,1.1298,0.0402,0.1039,1.1839,0.1205],["Rear_Mirror_Interior1_0",0.0109,1.1735,0.1497,0.0404,1.1928,0.1815],["Rear_Mirror_Interior1_0",0.0084,1.1554,0.0906,0.0325,1.1906,0.1547],["@mirror",-0.0984,1.1178,0.0282,0.1159,1.1959,0.1325]],
    sunny:[["Object_10",-0.1244,1.1474,0.2197,0.1242,1.2108,0.2482],["Object_10",-0.0114,1.3042,0.1246,0.0133,1.3167,0.1473],["Object_10",-0.1179,1.1479,0.2192,0.1179,1.2104,0.2216],["@mirror",-0.1364,1.1354,0.2077,0.1362,1.2228,0.2602],["Object_10",-0.075,1.145,0.09,0.075,1.327,0.3]],
    audi100:[["Object_6",-0.1416,1.2727,0.2161,0.1343,1.3587,0.3314],["@mirror",-0.1536,1.2607,0.2041,0.1463,1.3707,0.3434]],
    pajero:[["Object_8",-0.1949,1.5895,0.3609,0.0978,1.6788,0.409],["@mirror",-0.2069,1.5775,0.3489,0.1098,1.6908,0.421]],
    mehran:[["Material3004",-0.1182,1.3057,0.1573,0.1222,1.3907,0.2627],["Material3017",-0.1118,1.3101,0.1619,0.1143,1.3632,0.184],["@mirror",-0.1302,1.2937,0.1453,0.1342,1.4027,0.2747]],
    bolan:[["Object_21",0.051,1.6218,0.9249,0.0718,1.6783,0.9481],["Object_21",-0.0292,1.5452,0.8562,0.1619,1.6157,0.991],["Object_22",-0.0199,1.5514,0.8618,0.1558,1.61,0.9818],["@mirror",-0.0412,1.5332,0.8442,0.1739,1.6277,1.003]],
    corolla:[["Object_14",-0.0111,1.251,0.4196,0.0096,1.2776,0.464],["Object_14",-0.1061,1.2267,0.3762,0.1054,1.2807,0.4372],["@mirror",-0.1181,1.2147,0.3642,0.1174,1.2927,0.4492]],
    civic96:[["Honda_Civic_Body_Black_MAT_0",-0.1026,1.2087,0.1415,0.1258,1.2799,0.2427],["Honda_Civic_Body_Black_MAT_0",-0.0145,1.3032,0.1736,0.0254,1.3424,0.2025],["Honda_Civic_Body_Black_MAT_0",-0.014,1.3238,0.075,0.0294,1.3523,0.1299],["@mirror",-0.1146,1.1967,0.1295,0.1378,1.2919,0.2547]],
    baleno99:[["int_mirror_l_interior_low_0",-0.0253,1.2568,0.2531,0.0253,1.3523,0.3632],["int_mirror_l_interior_low_0",-0.1126,1.2083,0.3368,0.1126,1.2672,0.3677],["@mirror",-0.1246,1.1963,0.3248,0.1246,1.2792,0.3797]],
    cuore2000:[["BODY_black_0",-0.1088,1.176,0.4337,0.1145,1.2548,0.4871],["BODY_black_0",-0.0109,1.2207,0.4768,0.0111,1.2554,0.5258],["@mirror",-0.1208,1.164,0.4217,0.1265,1.2668,0.4991]],
    civic01:[["Object_55",-0.1102,1.2255,0.3092,0.1191,1.2885,0.349],["Object_59",-0.1129,1.23,0.3154,0.1142,1.2798,0.3275],["@mirror",-0.1222,1.2135,0.2972,0.1311,1.3005,0.361],["@mount",-0.055,1.25,0.26,0.06,1.35,0.46]],
    accord03:[["Object_47",-0.11,1.2297,0.2936,0.1074,1.3394,0.4374],["@mirror",-0.122,1.2177,0.2816,0.1194,1.3514,0.4494]],
    corolla02:[["Object_742",-0.1359,1.289,0.3447,0.1302,1.3594,0.4118],["Object_742",-0.022,1.3146,0.388,0.018,1.3583,0.4469],["Object_742",-0.0319,1.3352,0.3604,0.0275,1.4262,0.4605],["Object_745",-0.1308,1.2932,0.3511,0.1269,1.355,0.3976],["@mirror",-0.1479,1.277,0.3327,0.1422,1.3714,0.4238]],
  };
  const CABIN_MIRROR_ANCHORS={
 merc70:[-0.01,1.293,0.449,0.195],
 fx:[0.001,1.226,0.194,0.179],
 khyber:[0.009,1.157,0.08,0.19],
 sunny:[-0.0,1.179,0.234,0.249],
 audi100:[-0.004,1.316,0.274,0.276],
 pajero:[-0.049,1.634,0.385,0.293],
 mehran:[0.002,1.348,0.21,0.24],
 bolan:[0.066,1.58,0.924,0.191],
 corolla:[-0.0,1.254,0.407,0.212],
 civic96:[0.012,1.244,0.192,0.228],
 baleno99:[0,1.238,0.352,0.225],
 cuore2000:[0.003,1.215,0.46,0.223],
 civic01:[0.004,1.257,0.329,0.229],
 accord03:[-0.001,1.285,0.365,0.217],
 corolla02:[-0.003,1.324,0.378,0.266]};
  const MIRROR_CUT_CACHE=new Map();
  function removeFactoryCabinMirror(root,id){
    const boxes=CABIN_MIRROR_CUTS[id],T=window.THREE;if(!boxes)return 0;
    root.updateMatrixWorld(true);let removed=0;
    root.traverse(o=>{
      if(!o.isMesh||!o.geometry?.attributes?.position)return;
      const meshName=o.name||'',label=meshName+' '+(o.material?.name||''),list=boxes.filter(b=>b[0]===meshName||b[0]==='@mount'||(b[0]==='@mirror'&&/mirror|miroir|retrovis|spiegel/i.test(label)));
      if(!list.length)return;
      const g=o.geometry,p=g.attributes.position,I=g.index,count=I?I.count:p.count;
      if(!g.boundingBox)g.computeBoundingBox();const bounds=g.boundingBox.clone().applyMatrix4(o.matrixWorld);
      if(!list.some(b=>bounds.max.x>=b[1]-.002&&bounds.min.x<=b[4]+.002&&bounds.max.y>=b[2]-.002&&bounds.min.y<=b[5]+.002&&bounds.max.z>=b[3]-.002&&bounds.min.z<=b[6]+.002))return;
      const key=id+'|'+g.uuid+'|'+meshName+'|'+o.matrixWorld.elements.map(v=>v.toFixed(4)).join(',');
      if(MIRROR_CUT_CACHE.has(key)){const hit=MIRROR_CUT_CACHE.get(key);if(hit){removed+=hit.removed;if(hit.geo)o.geometry=hit.geo;else o.visible=false;}return;}
      const valid=list.map(b=>({min:new T.Vector3(b[1]-.0015,b[2]-.0015,b[3]-.0015),max:new T.Vector3(b[4]+.0015,b[5]+.0015,b[6]+.0015)}));
      const inside=(v,b)=>v.x>=b.min.x&&v.x<=b.max.x&&v.y>=b.min.y&&v.y<=b.max.y&&v.z>=b.min.z&&v.z<=b.max.z;
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),out=[],groups=[];let n=0;
      const index=i=>I?I.getX(i):i;
      const get=(v,i)=>v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      const sourceGroups=g.groups.length?g.groups:[{start:0,count,materialIndex:0}];
      for(const group of sourceGroups){const start=out.length,end=Math.min(count,group.start+group.count);
       for(let i=group.start;i+2<end;i+=3){const ia=index(i),ib=index(i+1),ic=index(i+2);get(a,ia);get(b,ib);get(c,ic);
        if(valid.some(box=>inside(a,box)&&inside(b,box)&&inside(c,box))){n++;continue;}out.push(ia,ib,ic);
       }
       if(out.length>start&&g.groups.length)groups.push({start,count:out.length-start,materialIndex:group.materialIndex});
      }
      if(!n){MIRROR_CUT_CACHE.set(key,null);return;}
      removed+=n;let geo=null;
      if(out.length){geo=g.clone();geo.setIndex(out);geo.clearGroups();for(const group of groups)geo.addGroup(group.start,group.count,group.materialIndex);geo.setDrawRange(0,Infinity);markShared(geo);o.geometry=geo;}else o.visible=false;
      MIRROR_CUT_CACHE.set(key,{geo,removed:n});
    });
    return removed;
  }

  function normalizeExternalCar(rawScene, car, colorHex, opts) {
    const THREE = window.THREE;
    opts = opts || {};
    const dims = (car && car.dims) || [4.2, 1.7, 1.4];
    const targetL = Math.max(2.6, Number(dims[0]) || 4.2);
    const targetW = Math.max(1.2, Number(dims[1]) || 1.7);
    const targetH = Math.max(1.0, Number(dims[2]) || 1.4);

    const root = new THREE.Group();
    const inner = rawScene.clone(true);
    root.add(inner);

    // GLTF cloning shares materials by default. Repaint STRICTLY each car's
    // verified body-paint material (exact material-name whitelist) so bumpers,
    // trim, leather cabins, glass, tyres, chrome, lamps, plates, and full-car
    // photo-atlas textures NEVER get tinted when picking a paint swatch.
    // Clear baked colored albedo map on cars whose body material has a strong
    // non-white base tint (e.g. civic95 light-blue) so Red/Gold/Green stay pure.
    const CLEAR_MAP_ON_PAINT = new Set(['civic95','baleno99']);
    const paintHex = colorHex || (car && car.colors && car.colors[0]);
    const carIdStr = String(car && car.id || '');
    const originalReplacement=!!ORIGINAL_CAR_ASSETS[carIdStr];
    const localSuzuki = carIdStr==='alto2000' || carIdStr==='swift' || carIdStr==='margalla';
    const allowedMats = paintHex ? CAR_BODY_MATS[carIdStr] : null;
    if (paintHex && allowedMats && allowedMats.length) {
      const paint = new THREE.Color(paintHex);
      // Color takes CSS swatches in sRGB and linearizes them in modern Three.
      if (+THREE.REVISION<152 && THREE.ColorManagement?.legacyMode === true) paint.convertSRGBToLinear();
      const restored = repairPaint.has(carIdStr);
      inner.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        let touched = false;
        const painted = mats.map((mat) => {
          if (!mat || !mat.color || !mat.clone) return mat;
          if (!bodyPanel(carIdStr,o,mat)) return mat;
          touched = true;
          let clone = mat.clone();
          if (CLEAR_MAP_ON_PAINT.has(carIdStr) && clone.map) clone.map = null;
          // Upgrade repainted body panels to physical clearcoat so they match showroom glass
          if (THREE.MeshPhysicalMaterial && !clone.isMeshPhysicalMaterial) {
            const pMat = new THREE.MeshPhysicalMaterial({
              name: clone.name,
              color: paint.clone(),
              map: clone.map || null,
              normalMap: clone.normalMap || null,
              normalScale: clone.normalScale?.clone() || new THREE.Vector2(1,1),
              roughnessMap: clone.roughnessMap || null,
              metalness: Math.max(0.32, Math.min(0.68, clone.metalness || 0.35)),
              roughness: Math.min(0.28, Math.max(0.12, clone.roughness || 0.20)),
              side: clone.side,
              clearcoat: restored ? .65 : .90,
              clearcoatRoughness: restored ? .24 : .12,
              envMapIntensity: restored ? 1 : 1.25
            });
            clone = pMat;
          } else {
            clone.color.copy(paint);
            if (clone.metalness !== undefined) clone.metalness = carIdStr === 'corolla02' ? 0.44 : Math.max(0.32, Math.min(0.68, clone.metalness || 0.35));
            if (clone.roughness !== undefined) clone.roughness = carIdStr === 'corolla02' ? 0.20 : Math.min(0.28, Math.max(0.12, clone.roughness || 0.20));
            if (clone.clearcoat !== undefined) { clone.clearcoat = restored ? .65 : .90; clone.clearcoatRoughness = restored ? .24 : .12; }
          }
          applyBodyFinish(clone,opts.livery?.bodyFinish);
          if (opts.detail==='race') clone.userData.gtFinish='paint';
          return clone;
        });
        if (touched) o.material = Array.isArray(o.material) ? painted : painted[0];
      });
    }

    // Detect our bespoke Blender GLBs BEFORE any legacy community-GLB cleanup so
    // clean low-vertex Glass_*, Plate_*, Headlights, and BrakeLights meshes are
    // NEVER stripped by the legacy outlier/junk heuristic (which matches /light/).
    let hasNativePlateF = false, hasNativePlateR = false, hasNativeHead = false, hasNativeBrake = false;
    inner.traverse((o) => {
      if (o.name === 'Plate_Front') hasNativePlateF = true;
      else if (o.name === 'Plate_Rear') hasNativePlateR = true;
      else if (o.name === 'Headlights' || /^Headlights/.test(o.name || '')) hasNativeHead = true;
      else if (o.name === 'BrakeLights' || /^BrakeLights/.test(o.name || '')) hasNativeBrake = true;
    });
    const isBespokeGLB = hasNativePlateF && hasNativePlateR && hasNativeHead && hasNativeBrake;

    // Strip stray low-vertex studio floors, cages, or backdrop planes on legacy
    // third-party GLBs so bounding-box normalization fits the actual vehicle.
    // The Lancer has low-poly bumper, glass and spoiler panels, no studio props.
    if (!isBespokeGLB) {
      inner.updateMatrixWorld(true);
      const meshStats = [];
      const tmpSize = new THREE.Vector3();
      inner.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const verts = o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0;
        const mb = new THREE.Box3().setFromObject(o);
        mb.getSize(tmpSize);
        const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z);
        meshStats.push({ mesh: o, verts, maxDim });
      });
      const dense = meshStats.filter(m => m.verts >= 200).sort((a, b) => b.verts - a.verts);
      const refMaxDim = dense.length ? dense[Math.min(Math.floor(dense.length * 0.25), dense.length - 1)].maxDim : 0;
      const junkNameRE = /^light\d*$|^point|^spot|^sun|studio|backdrop|shadow|floor|ground|plane|camera/i;
      for (const st of meshStats) {
        const isTinyVerts = st.verts <= 64;
        const isOutlier = isTinyVerts && refMaxDim > 0 && st.maxDim > refMaxDim * 2.4;
        const isJunk = isTinyVerts && junkNameRE.test(st.mesh.name || '');
        // Keep low-poly windscreens, side windows and painted panels.
        if (/glass|windscreen/i.test(st.mesh.material?.name) || bodyPanel(carIdStr,st.mesh,st.mesh.material)
            || (carIdStr==='hilux' && st.mesh.material?.name==='material_6_16')) continue;
        if ((isOutlier || isJunk) && st.mesh.parent) {
          st.mesh.visible = false;
          st.mesh.parent.remove(st.mesh);
        }
      }
    }

    // Measure & orient so longest horizontal axis runs along +Z (precise=true avoids inflated rotated wheel AABBs lifting corolla02!)
    let box = new THREE.Box3().setFromObject(inner, true);
    let size = new THREE.Vector3();
    let center = new THREE.Vector3();
    box.getSize(size);
    if (size.x > size.z * 1.15) {
      inner.rotation.y = Math.PI / 2;
      box.setFromObject(inner, true);
      box.getSize(size);
    }
    if (car && GLB_YAW_FIX[car.id]) {
      inner.rotation.y += GLB_YAW_FIX[car.id];
      box.setFromObject(inner, true);
      box.getSize(size);
    }
    const maxLen = Math.max(0.001, size.z);
    const s = targetL / maxLen;
    inner.scale.multiplyScalar(s);
    box.setFromObject(inner, true);
    box.getCenter(center);
    box.getSize(size);
    inner.position.set(-center.x, -box.min.y, -center.z);
    inner.updateMatrixWorld(true);

    // This export has two complete brake calipers at the origin, below the
    // tyres. Seat them inside the rims, fixed to the chassis, then re-ground.


    // Only the right-hand side panes were exported on the Khyber. Reflect
    // their full transforms across the centred car, sharing the glass geometry.
    if (carIdStr==='khyber') {
      const panes=[];
      inner.traverse(o=>{if(o.isMesh && /^Side_Glass/.test(o.name)) panes.push(o);});
      if (panes.length===3) {
        for (const pane of panes) {
          const copy=pane.clone(false);
          copy.name+='_mirrored';
          copy.matrixAutoUpdate=false;
          copy.matrix.copy(inner.matrixWorld).invert()
            .multiply(new THREE.Matrix4().makeScale(-1,1,1)).multiply(pane.matrixWorld);
          inner.add(copy);
        }
        inner.updateMatrixWorld(true);
      }
    }

    // Upgrade ALL existing window/glass meshes across international naming conventions
    // strictly matching MATERIAL NAMES (never mesh names, which corrupted body/cabin/trim!).
    // Also ensure mirrored artist meshes (negative world determinant — e.g. corolla02)
    // render DoubleSide so FrontSide backface culling never hides tires or taillights!
    const glbGlassMat = THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({ color: 0x0b1724, metalness: 0.18, roughness: 0.14, clearcoat: 0.40, clearcoatRoughness: 0.12, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.48 })
      : new THREE.MeshStandardMaterial({ color: 0x0b1724, metalness: 0.22, roughness: 0.18, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
    glbGlassMat.userData.gtGlass=true;
    if (opts.detail==='race') glbGlassMat.userData.gtFinish='glass';
    const glassIncludeRE = /glass|window|windscreen|windshield|glaz|vitre|kaca|vidro|ventana|cabglass/i;
    const glassExcludeRE = /orange|red|clear|amber|tail|head|lamp|lampu|fog|indicator|signal|reverse|brake|emblem|orvm|mirror|rim|wheel|tire|surround|glass_02|lightbucket|lightglass|translucent_glass_gray/i;
    const chromeRE = /chrome|crom|krome/i;
    let upgradedGlassCount = 0;
    inner.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (o.matrixWorld && o.matrixWorld.determinant && o.matrixWorld.determinant() < 0) {
        const nmats = Array.isArray(o.material) ? o.material : [o.material];
        const ds = nmats.map(m => { if (!m || !m.clone) return m; const c = m.clone(); c.side = THREE.DoubleSide; return c; });
        o.material = Array.isArray(o.material) ? ds : ds[0];
      }
      // The Audi C3 asset exports glass transmission=1 on opaque surfaces.
      // Repair the exact wrong material identities in both garage and race
      // before chrome, tyre and other finish passes. Real glass stays intact.
      if(carIdStr==='audi100') {
        const fix = m => m && /^(chrome|mattemetal|rim|tire|mirror|black|interior|carpaint|Material__\d+)\.\d+$/.test(m.name||'') && m.transmission>0
          ? solidMaterial(m) : m;
        o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const matLbl = mats.map(m => m && m.name || '').join(' ');
      if (carIdStr==='cultus2000' && bodyPanel(carIdStr,o,o.material)) {
        finishCultus(o,inner,opts.livery);
        return;
      }
      if ((carIdStr==='hilux' && /^material_9_16/.test(o.name)) ||
          (carIdStr==='starlet' && matLbl==='Material.005')) {
        o.material = new THREE.MeshStandardMaterial({color:0x232529,roughness:.82});
        return;
      }
      // The older Corolla's GLASS was also assigned to non-glass objects:
      // Object_11 = front/rear emblems; Object_13 = window seals, wipers,
      // grille, bumper, rocker/arch liners and underbody. Object_10 contains
      // the actual seven windows and lamp covers; those remain transparent.
      if(carIdStr==='corolla' && matLbl==='GLASS' && /^Object_(11|13)$/.test(o.name)) {
        const trim=solidMaterial(mats[0]);
        trim.color.setHex(o.name==='Object_11'?0x4c5055:0x22252a);
        trim.roughness=o.name==='Object_11'?.38:.83;
        trim.metalness=o.name==='Object_11'?.58:.04;
        o.material=trim;
        return;
      }
      // The Corolla exporter assigned the window material to the alloy
      // faces and barrels as well. Restore only those five source objects.
      if ((carIdStr==='corolla' && matLbl==='GLASS' && /^Object_(3|2[1-4])$/.test(o.name)) ||
          (carIdStr==='santro2000' && /_Rim_/.test(o.name)) ||
          (carIdStr==='mehran' && matLbl==='Color_M02_1') ||
          (carIdStr==='hilux' && matLbl==='material_0_16') ||
          (carIdStr==='audi100' && matLbl==='rim.062') ||
          (carIdStr==='bolan' && /^Rims/.test(matLbl))) {
        const rim=new THREE.MeshStandardMaterial({name:matLbl,color:0x9299a0,metalness:.68,roughness:.31});
        o.material=(carIdStr==='santro2000' && /^Logo_Rim/i.test(o.name))?rim:applyRimFinish(rim,opts.livery);
        return;
      }
      if (localSuzuki && /^Plate_(Front|Rear)$/.test(matLbl) && typeof document!=='undefined') {
        o.material = getPlateMaterial(makePlateText(car));
        return;
      }
      const isCivic01Win = carIdStr === 'civic01' && /^Windows_Material/i.test(o.name || '');
      // Shared lens atlases include the brake/indicator colours. Replacing
      // them with the window tint turns complete lamp assemblies black.
      if (matLbl==='GlassLights' || matLbl==='Light_glass' ||
          (carIdStr==='baleno99' && /light/i.test(o.name))) return;
      const isNamedGlass = isCivic01Win ||
        ((opts.driver||opts.livery?.tintStrength>0||opts.livery?.cabinMode&&opts.livery.cabinMode!=='off') && ((carIdStr==='bolan'&&matLbl==='Material_326'))) ||
        (carIdStr==='starlet' && matLbl==='Material.002') ||
        (carIdStr==='hilux' && matLbl==='material_6_16') || (glassIncludeRE.test(matLbl) && !glassExcludeRE.test(matLbl));
      const isExistingTrans = mats.some(m => m && m.transparent && m.opacity < 0.92) && !glassExcludeRE.test(matLbl);
      if (isNamedGlass && !mats.some(m=>m?.userData?.gtFinish==='paint')) {
        o.material = Array.isArray(o.material) ? mats.map(() => glbGlassMat) : glbGlassMat;
        o.castShadow = false;
        o.receiveShadow = false;
        upgradedGlassCount++;
        return;
      }
      // Polish vintage & modern chrome trim (matched strictly on material name!)
      if (chromeRE.test(matLbl)) {
        const shiny = mats.map((m) => {
          if (!m || !m.clone) return m;
          const c = m.clone();
          if (c.color) c.color.setHex(0xeaf0f6);
          if (c.metalness !== undefined) c.metalness = 0.96;
          if (c.roughness !== undefined) c.roughness = 0.08;
          return c;
        });
        o.material = Array.isArray(o.material) ? shiny : shiny[0];
        return;
      }
      // Keep tire sidewalls matte dark charcoal rubber (convert sRGB hex to linear so accord03/merc70/w123/corolla02 don't wash pale grey!)
      if (/\b(tire|tyre|rubber|neum|pneu|llanta)\b|tire1|tire2|tyre1/i.test(matLbl) && !/rim|alloy|hub|cap|wheel_nut|chrome|disk|disc|brake/i.test(matLbl)) {
        const rub = mats.map((m) => {
          if (!m || !m.clone) return m;
          const c = m.clone();
          if (!c.map && c.color) {
            const luma = c.color.r * 0.299 + c.color.g * 0.587 + c.color.b * 0.114;
            if (luma > 0.04) {
              c.color.setHex(0x0b0c10);
            }
          }
          if (c.metalness !== undefined) c.metalness = 0.03;
          if (c.roughness !== undefined) c.roughness = 0.90;
          return c;
        });
        o.material = Array.isArray(o.material) ? rub : rub[0];
        return;
      }
      // Normalize rough black plastic trim
      if (/plasticroughblack|rough.*plastic|matte.*black/i.test(matLbl)) {
        const pl = mats.map((m) => {
          if (!m || !m.clone) return m;
          const c = m.clone();
          if (c.metalness !== undefined) c.metalness = 0.04;
          if (c.roughness !== undefined) c.roughness = Math.max(0.82, c.roughness || 0.85);
          return c;
        });
        o.material = Array.isArray(o.material) ? pl : pl[0];
      }
    });
    // Glass meshes embedded in the artist GLBs are upgraded above.
    // Do not inject floating box-glass slabs over photo-mapped cars.

    // Locate four tyre-sized circles at road level. Imported cars can have baked
    // transforms, anonymous meshes, or dozens of parts for a single alloy wheel.
    // Some exports pack several disconnected wheels into a single mesh.
    // Separate only parts that never cross the centre planes of the car.
    const splitIds = ['w123','sunny','audi100','pajero','starlet','corolla','civic01'];
    const profile=originalReplacement?null:wheelEnvelopes[carIdStr];
    const packed=new Map();
    if (!originalReplacement && (profile || splitIds.includes(carIdStr))) {
      const joined = [];
      inner.traverse(o => {
        if (!o.isMesh || o.children.length || o.isSkinnedMesh || Array.isArray(o.material)) return;
        const g = o.geometry, pos = g.attributes.position;
        const bounds = new THREE.Box3().setFromObject(o,true);
        if (!profile && (bounds.max.y > 1.04 || bounds.min.y > .32 ||
            !(bounds.min.x < 0 && bounds.max.x > 0 || bounds.min.z < 0 && bounds.max.z > 0))) return;
        const tags=profile && wheelIslands(o,profile,targetL);
        if(profile && !tags) return;
        const groups = new Map(), v = new THREE.Vector3();
        for (let i=0; i<pos.count; i++) {
          v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
          if (!profile && (Math.abs(v.x)<size.x*.19 || Math.abs(v.z)<targetL*.12)) return;
          const quadrant = tags ? tags[i] : (v.x>0?1:0) + (v.z>0?2:0);
          if (!groups.has(quadrant)) groups.set(quadrant,{ids:[],indices:[],box:new THREE.Box3()});
          const part=groups.get(quadrant);
          part.ids.push(i);
          part.box.expandByPoint(v);
        }
        if (groups.size < 2) {
          if(tags && tags[0]) packed.set(o,tags[0]);
          return;
        }
        const owners = [], local = [];
        for (const part of groups.values()) {
          const dim=part.box.getSize(v);
          if (!profile && (dim.x > size.x*.26 || Math.abs(dim.y-dim.z)>.09)) return;
          part.ids.forEach((id,i)=>{owners[id]=part;local[id]=i;});
        }
        const idx=g.index?.array;
        for(let i=0;i<(idx?idx.length:pos.count);i+=3){
          const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
          if(owners[a]!==owners[b] || owners[b]!==owners[c]) return;
          owners[a].indices.push(local[a],local[b],local[c]);
        }
        joined.push({o,groups});
      });
      for(const {o,groups} of joined){
        for(const [key,part] of groups){
          const geo=new THREE.BufferGeometry();
          for(const [key,att] of Object.entries(o.geometry.attributes)){
            const raw=att.array, step=att.itemSize;
            const arr=new raw.constructor(part.ids.length*step);
            const stride=att.isInterleavedBufferAttribute?att.data.stride:step;
            part.ids.forEach((id,i)=>{
              const offset=id*stride+(att.offset||0);
              for(let k=0;k<step;k++)arr[i*step+k]=raw[offset+k];
            });
            geo.setAttribute(key,new THREE.BufferAttribute(arr,step,att.normalized));
          }
          geo.setIndex(part.indices);
          const piece=o.clone(false);
          piece.geometry=geo;
          o.parent.add(piece);
          if(profile && key) packed.set(piece,key);
        }
        o.parent.remove(o);
      }
      if(joined.length) inner.updateMatrixWorld(true);
    }
    const wheels = [], tyres = new Map(), parts = [];
    const assembled = new Map();
    inner.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = !o.material?.transparent;
      if (o.isSkinnedMesh || o.children.length || !o.geometry.attributes.position) return;
      const bounds = new THREE.Box3().setFromObject(o, true);
      const c = bounds.getCenter(new THREE.Vector3());
      const d = bounds.getSize(new THREE.Vector3());
      if(profile){
        const key=packed.get(o);
        if(!key) return;
        if(!assembled.has(key)) assembled.set(key,new THREE.Box3());
        assembled.get(key).union(bounds);
        parts.push({o,key});
        return;
      }
      if (Math.abs(c.x) < size.x*.23 || Math.abs(c.z) < targetL*.16 ||
          c.y > .62 || d.x > size.x*.26 || d.y > 1.12 || d.z > 1.12) return;
      const key = (c.x > 0 ? 'L' : 'R') + (c.z > 0 ? 'F' : 'B');
      const part = {o,c,d,key};
      parts.push(part);
      if (Math.abs(bounds.min.y) > .09 || d.y < .38 || Math.abs(d.y-d.z) > .075 ||
          d.x < .07 || d.x > d.y*.75) return;
      if (!tyres.has(key) || tyres.get(key).d.y < d.y) tyres.set(key,part);
    });
    for(const [key,bounds] of assembled){
      const c=bounds.getCenter(new THREE.Vector3()), d=bounds.getSize(new THREE.Vector3());
      if(d.y>targetL*.10 && Math.abs(bounds.min.y)<.05) tyres.set(key,{key,c,d});
    }
    // Bolan front hubs have a baked steering angle. The outer rim centres
    // are offset along the angled axle, so attach them before squaring it up.
    // Re-parent only complete sets. Leave fused body/wheel meshes intact.
    if (tyres.size === 4) {
      const axles = new THREE.Group();
      axles.matrixAutoUpdate = false;
      axles.matrix.copy(inner.matrixWorld).invert();
      inner.add(axles);
      for (const {key,c,d} of tyres.values()) {
        const pivot = new THREE.Group();
        pivot.position.copy(c);
        pivot.rotation.order = 'YXZ';
        pivot.userData.front = c.z > 0;
        pivot.userData.radius = d.y*.5;
        axles.add(pivot);
        for (const part of parts) {
          if (part.key !== key) continue;
          const bolanRim = carIdStr==='bolan' && c.z>0 && /^Object_(9|12|58|61)$/.test(part.o.name);
          if (!bolanRim && part.c && (Math.abs(part.c.x-c.x) > .24 ||
              Math.hypot(part.c.y-c.y,part.c.z-c.z) > .043 ||
              part.d.y > d.y+.025 || part.d.z > d.z+.025)) continue;
          const node = part.o;
          node.matrixAutoUpdate = false;
          node.matrix.makeTranslation(-c.x,-c.y,-c.z).multiply(node.matrixWorld);
          // Undo the artist's steering pose before applying live spin and yaw.
          const pose = carIdStr==='bolan' ? (c.x>0 ? -.588 : -.636) : profile?.yaw;
          if(pose && c.z>0) node.matrix.premultiply(new THREE.Matrix4().makeRotationY(-pose));
          pivot.add(node);
        }
        wheels.push(pivot);
      }
      inner.updateMatrixWorld(true);
      // Straightening the front tyres changes the widest point of the car.
      if(profile?.yaw || carIdStr==='bolan'){
        box.setFromObject(inner,true);
        inner.position.x-=box.getCenter(center).x;
        box.getSize(size);
        inner.updateMatrixWorld(true);
      }
    }

    // Bind native lamp materials directly for bespoke GLBs AND artist GLBs with
    // named lens materials (e.g. merc70/w123 redglass & clearglass).
    const nativeHeadMats = [];
    const nativeBrakeMats = [];
    // The Civic's two tail clusters share meshes with its side mirrors and
    // indicators. Partition the real triangles by car-local position, keeping
    // glass, brightwork and wheels untouched. No overlaid rectangles.
    if (carIdStr==='civic96') {
      inner.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      inner.traverse(o=>{
        if (!o.isMesh || !/^(Glass_02_MAT|Mirror_MAT)$/.test(o.material?.name)) return;
        const g=o.geometry, pos=g.attributes.position, idx=g.index;
        const luminous=[], other=[];
        for(let i=0;i<(idx||pos).count;i+=3) {
          const a=idx?idx.getX(i):i, b=idx?idx.getX(i+1):i+1, c=idx?idx.getX(i+2):i+2;
          v.set((pos.getX(a)+pos.getX(b)+pos.getX(c))/3,
            (pos.getY(a)+pos.getY(b)+pos.getY(c))/3,
            (pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3).applyMatrix4(o.matrixWorld);
          const rear=v.z < -1.76 && Math.abs(v.x)>.54 && v.y>.64 && v.y<.915;
          (rear?luminous:other).push(a,b,c);
        }
        if(!luminous.length)return;
        const geo=g.clone();
        geo.userData={...geo.userData};
        delete geo.userData._nfsShared;
        geo.clearGroups();
        geo.setIndex(other.concat(luminous));
        if(other.length) geo.addGroup(0,other.length,0);
        geo.addGroup(other.length,luminous.length,1);
        // Project the same molded diffuser onto both halves. A hot central
        // filament, concentric reflector ribs and a darker lower chamber
        // remain visible even when the brake switch is closed.
        const uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
        for(const i of luminous) {
          v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
          uv.setXY(i,(Math.abs(v.x-.01)-.585)/.316,(v.y-.625)/.302);
        }
        geo.setAttribute('uv',uv);
        const pixels=new Uint8Array(96*96*4);
        for(let y=0;y<96;y++)for(let x=0;x<96;x++) {
          const u=(x-45)/40,w=(y-58)/27,d=Math.sqrt(u*u+w*w);
          const lensRib=.75+.19*Math.cos(d*34)+.06*Math.cos(x*1.3);
          const t=.014+.64*lensRib*Math.exp(-d*d*1.68)+
            (y>9 && y<32?.115*(.75+.25*Math.sin(y*1.44)):0);
          const j=(96*y+x)*4;
          pixels[j]=255*t; pixels[j+1]=255*t*t; pixels[j+2]=180*t*t; pixels[j+3]=255;
        }
        const diffuser=new THREE.DataTexture(pixels,96,96);
        diffuser._nfsOwned=true;
        diffuser.magFilter=diffuser.minFilter=THREE.LinearFilter;
        diffuser.needsUpdate=true;
        const lens=new THREE.MeshStandardMaterial({color:0x6e090c,emissive:0xff6734,
          emissiveMap:diffuser,emissiveIntensity:.18,roughness:.24,metalness:.14,side:o.material.side});
        o.material=[o.material,lens];
        o.geometry=geo;
        nativeBrakeMats.push(lens);
      });
    }
    inner.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const lbl = String(o.name || '') + ' ' + mats.map(m => m && m.name || '').join(' ');
      if (/^Headlights|clearglass/i.test(lbl) || mats.some(m => m && /clearglass|headlight/i.test(m.name || ''))) {
        const cloned = mats.map(m => (m && m.clone) ? m.clone() : m);
        cloned.forEach(m => { if (m && m.emissive && !nativeHeadMats.includes(m)) { m.emissive.setHex(0xffe3a8); m.emissiveIntensity = localSuzuki ? .075 : .25; nativeHeadMats.push(m); } });
        o.material = Array.isArray(o.material) ? cloned : cloned[0];
      } else if ((carIdStr==='corolla' && o.name==='Object_20') ||
                 (carIdStr==='hilux' && mats[0]?.name==='material_7_16') ||
                 (carIdStr==='bolan' && mats[0]?.name==='Stop') ||
                 (carIdStr==='starlet' && mats[0]?.name==='Material.017') ||

                 /^BrakeLights|redglass/i.test(lbl) || mats.some(m => m && /redglass|brakelights|taillight/i.test(m.name || ''))) {
        const cloned = mats.map(m => (m && m.clone) ? m.clone() : m);
        cloned.forEach(m => { if (m && m.emissive && !nativeBrakeMats.includes(m)) { m.emissive.setHex(0xff1e18); m.emissiveIntensity = 0.25; nativeBrakeMats.push(m); } });
        o.material = Array.isArray(o.material) ? cloned : cloned[0];
      }
    });

    // The Khyber shell has open lamp recesses at both ends.
    if (carIdStr==='khyber') {
      const kit=new THREE.Group();
      kit.scale.setScalar(targetL/3.67);
      root.add(kit);
      const red = new THREE.MeshStandardMaterial({color:0x9a1016,emissive:0xff1711,emissiveIntensity:.3,roughness:.24});
      const amber = new THREE.MeshStandardMaterial({color:0xe68a14,roughness:.25});
      const glass = new THREE.MeshStandardMaterial({color:0xe0daca,emissive:0xffdfaa,emissiveIntensity:.45,roughness:.18});
      const trim = new THREE.MeshStandardMaterial({color:0x181c20,roughness:.55});
      nativeHeadMats.push(glass);
      nativeBrakeMats.push(red);
      for(const side of [-1,1]) {
        addBox(kit,.286,.19,.13,side*.565,.6,-1.683,trim).rotation.y=side*.13;
        addBox(kit,.264,.11,.022,side*.562,.566,-1.749,red).rotation.y=side*.13;
        addBox(kit,.264,.05,.022,side*.562,.652,-1.749,amber).rotation.y=side*.13;
        addBox(kit,.33,.157,.088,side*.527,.478,1.625,trim).rotation.y=side*.22;
        addBox(kit,.235,.124,.022,side*.483,.48,1.682,glass).rotation.y=side*.22;
        addBox(kit,.062,.124,.022,side*.638,.48,1.648,amber).rotation.y=side*.22;
      }
      addBox(kit,.74,.126,.036,0,.48,1.716,trim);
      if(typeof document!=='undefined') {
        addBox(kit,.39,.119,.014,0,.605,-1.774,getPlateMaterial(makePlateText(car))).rotation.y=Math.PI;
      }
    }

    // Real artist/Sketchfab GLBs already have sculpted lamps, bumpers, and plates —
    // Reserve generic overlays for unknown, bare shells.
    const bakedDetailIDs = new Set([
      'mehran', 'fx', 'khyber', 'starlet', 'margalla', 'bolan',
      'merc70', 'w123', 'civic95', 'civic96', 'corolla', 'pajero', 'hilux', 'swift', 'audi100', 'sunny',
      'alto2000', 'cultus2000', 'cuore2000', 'santro2000',
      'civic01', 'corolla02', 'baleno99',
      'accord03']);
    const skipFakeOverlays = isBespokeGLB || (car && bakedDetailIDs.has(car.id));
    const hasDoc = typeof document !== 'undefined';
    const shMats = hasDoc ? getSharedMats() : null;
    let brakeMats = nativeBrakeMats;
    let headMats = nativeHeadMats;
    const exhaustOutlets=[];
    if(originalReplacement){
      const tips=[];inner.updateMatrixWorld(true);inner.traverse(o=>{if(o.isMesh&&/^ExhaustTip_\d+$/.test(o.name)){const b=new THREE.Box3().setFromObject(o,true),c=b.getCenter(new THREE.Vector3()),d=b.getSize(new THREE.Vector3());tips.push({order:Number(o.name.split('_').pop()),outlet:[c.x,c.y,b.min.z,Math.max(d.x,d.y)*.5]});}});
      tips.sort((a,b)=>a.order-b.order);for(const tip of tips)exhaustOutlets.push(tip.outlet);
    }
    if (!skipFakeOverlays) {
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfff5da, emissive: 0xffe3a8, emissiveIntensity: 0.7, roughness: 0.12 });
      const brakeMat = new THREE.MeshStandardMaterial({ color: 0xc92020, emissive: 0xff2820, emissiveIntensity: 0.55, roughness: 0.18 });
      headMats = [headMat];
      brakeMats = [brakeMat];
      const revMat = shMats ? shMats.reverse : new THREE.MeshStandardMaterial({ color: 0xf4f6fa, emissive: 0xdde6f2, emissiveIntensity: 0.22, roughness: 0.16 });
      const chrMat = shMats ? shMats.chrome : new THREE.MeshStandardMaterial({ color: 0xe6ecf4, metalness: 0.96, roughness: 0.10 });
      const wellMat = shMats ? shMats.well : new THREE.MeshBasicMaterial({ color: 0x050608 });
      const plateMat = hasDoc ? getPlateMaterial(makePlateText(car)) : new THREE.MeshBasicMaterial({ color: 0xf1ede0 });
      const lightY = Math.max(0.32, targetH * 0.40);
      const lightX = targetW * 0.30;
      const lensW = Math.max(0.12, targetW * 0.18);
      const lensH = Math.max(0.055, targetH * 0.065);
      for (const sx of [-1, 1]) {
        addBox(root, lensW, lensH, 0.014, sx * lightX, lightY, targetL / 2 + 0.010, headMat);
        addBox(root, lensW, lensH, 0.014, sx * lightX, lightY, -targetL / 2 - 0.010, brakeMat);
        // Flanking rear amber turn indicators & white reverse strips
        addBox(root, lensW * 0.34, lensH * 0.85, 0.014, sx * (lightX + lensW * 0.62), lightY, -targetL / 2 - 0.011, revMat);
      }
      const amberMat = new THREE.MeshStandardMaterial({ color: 0xffa62e, emissive: 0xff8210, emissiveIntensity: 0.42, roughness: 0.22 });
      for (const sx of [-1, 1]) {
        addBox(root, lensW * 0.36, lensH * 0.75, 0.014, sx * (lightX + lensW * 0.62), lightY + lensH * 0.85, -targetL / 2 - 0.011, amberMat);
      }
      // Front & rear regional Pakistani license plates
      const plateW = Math.min(0.46, targetW * 0.28);
      const plateY = Math.max(0.30, lightY - 0.11);
      addBox(root, plateW, 0.11, 0.016, 0, plateY, targetL / 2 + 0.014, plateMat);
      addBox(root, plateW, 0.11, 0.016, 0, plateY, -targetL / 2 - 0.014, plateMat);
      // Chrome exhaust tip(s) (dual on sport/GT models)
      const glbSport = /^(civic95|civic96|audi100)$/.test(String(car && car.id || ''));
      const exhCount = glbSport ? 2 : 1;
      for (let e = 0; e < exhCount; e++) {
        const x=targetW * .30+e*.09,y=.30,z=-targetL/2-.15;
        const exh = new THREE.Mesh(getCylGeo(0.036, 0.036, 0.16, 10), chrMat);
        exh.rotation.x = Math.PI / 2;
        exh.position.set(x,y,z+.08);
        root.add(exh);
        exhaustOutlets.push([x,y,z,.036]);
      }
      // Recessed matte-black underbody floor pan to prevent light leaks under open-bottom GLBs
      addBox(root, Math.max(0.8, (size.x || targetW) * 0.76), 0.05, targetL * 0.72, 0, 0.24, 0, wellMat);
    }

    // The vintage Mercedes GLBs' tyres have torn tread islands and their
    // hubcaps are faceted/warped. Rebuild those exact wheel envelopes, not
    // the axles/body; conserve axle centres, sidewall section and stock dish.
    if(carIdStr==='w123'||carIdStr==='merc70')repairVintageWheels(wheels,carIdStr,opts);
    else repairStockTyres(wheels,carIdStr);

    paintRimWheels(wheels,carIdStr,opts.livery);
    installCustomRims(wheels,opts.livery);
    const removedFactoryMirrorTriangles=removeFactoryCabinMirror(inner,carIdStr);
    if (opts.detail==='race') {
      const lenses=raceLenses(inner);
      brakeMats=brakeMats.map(m=>lenses.get(m)||m);
      headMats=headMats.map(m=>lenses.get(m)||m);
      // Preserve only surveyed steering source meshes until a driver is
      // actually installed. Batching them with dashboard/trim would lose
      // the exact node name and prevent safe component-only removal.
      if(opts.driver&&window.GTDrivers?.isFactorySteeringCandidate)
        inner.traverse(o=>{if(o.isMesh&&window.GTDrivers.isFactorySteeringCandidate(carIdStr,o.name))o.userData.gtSteeringSource=true;});
      batchRaceCar(inner,wheels);
    }
    if(!originalReplacement)fitPlates(root,carIdStr);
    if(atlasWheels[carIdStr])finishAtlas(inner,wheels,carIdStr,paintHex,opts.livery);

    // The race renderer draws tyre and chassis footprints in the road frame.
    // Parenting a shadow to the sprung chassis makes it lift when braking.
    if (opts.detail === 'race' && shMats && !opts.projectedContact) {
      const sh = new THREE.Mesh(getUnitPlane(), shMats.shadow);
      sh.scale.set(Math.max(targetW, size.x) * 1.45, targetL * 1.24, 1);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.03;
      root.add(sh);
    }

    // Soft feathered twin-beam gradient ribbons in race mode (replaces harsh solid cones)
    const headCones = (opts.isPlayer && opts.detail === 'race')
      ? addSoftHeadBeams(root, targetW * 0.34, Math.max(0.55, size.y * 0.42), targetL / 2, 10.5)
      : [];

    for(const outlet of (originalReplacement?[]:EXHAUST_APERTURES[carIdStr]||[])) {
      exhaustOutlets.push(outlet.slice(0,4));
      if(outlet[4])fitExhaustTip(root,outlet);
    }
    root.userData = {
      brakeMats,
      headMats,
      headCones,
      wheels,
      wheelR: wheels[0]?.userData.radius || Math.max(0.22, targetH * 0.22),
      exhaustLocal: exhaustOutlets[0]?.slice(0,3),
      exhaustOutlets,
      width: size.x || targetW,
      len: targetL,
      hgt: size.y || targetH,
      isExternalGLB: true,
      originalGeometry:originalReplacement,
      factoryMirrorRemoved:removedFactoryMirrorTriangles,
      cabinMirrorAnchor:CABIN_MIRROR_ANCHORS[carIdStr]||null
    };
    return root;
  }


  function preloadCars(ids) {
    if (!Array.isArray(ids)) return Promise.resolve([]);
    const unique = [...new Set(ids.filter(Boolean).map(String))];
    return Promise.all(unique.map(id => loadExternalModel(id)));
  }
  const neonModes=['off','steady','pulse','music'];
  let glowTexture;
  function softNeonMap(T){
    if(glowTexture)return glowTexture;
    const cv=document.createElement('canvas');cv.width=cv.height=128;
    const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(64,64,5,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,.84)');g.addColorStop(.33,'rgba(255,255,255,.7)');g.addColorStop(.68,'rgba(255,255,255,.24)');g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    glowTexture=markShared(new T.CanvasTexture(cv));return glowTexture;
  }
  // Two scanned cars share glazing and other surfaces in a single atlas.
  // Restrict tint to the upper cabin and, on the Accord, the non-paint
  // dark-blue window pixels. The head/tail lenses and painted shells stay intact.
  function atlasTint(root,car,livery,opts){
    if(car.id!=='civic95')return false;
    const T=window.THREE, d=root.userData, dims=car.dims||[4.1,1.7,1.4];
    root.updateMatrixWorld(true);
    const size=new T.Vector3(d.width||dims[1],d.hgt||dims[2],d.len||dims[0]);
    const box=opts?.detail==='race'?new T.Box3(new T.Vector3(-size.x/2,0,-size.z/2),new T.Vector3(size.x/2,size.y,size.z/2)):new T.Box3().setFromObject(root,true);
    box.getSize(size);let count=0;
    const cabin=livery.cabinMode&&livery.cabinMode!=='off', strength=Math.max(0,Math.min(.75,+livery.tintStrength||0));
    const color=new T.Color(strength?livery.tintColor||'#24415b':livery.cabinColor||'#36c7ff');
    const coord=new T.Matrix4().makeScale(1/size.x,1/size.y,1/size.z).multiply(new T.Matrix4().makeTranslation(-box.min.x,-box.min.y,-box.min.z));
    root.traverse(o=>{
      if(!o.isMesh||Array.isArray(o.material)||!o.material)return;
      const original=o.material;
      const oldKey=original.customProgramCacheKey?.();
      if(original.name!=='GlassLights')return;
      const space=coord.clone().multiply(o.matrixWorld),m=original.clone();delete m.userData._nfsShared;
      const compile=original.onBeforeCompile;m.customProgramCacheKey=()=>String(oldKey)+'-cabin-tint-'+car.id;
      m.onBeforeCompile=shader=>{
        compile.call(original,shader);shader.uniforms.gtTintSpace={value:space};shader.uniforms.gtTintColor={value:color};shader.uniforms.gtTintStrength={value:strength|| (cabin?.18:0)};
        shader.vertexShader='uniform mat4 gtTintSpace; varying vec3 gtTintPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngtTintPos=(gtTintSpace*vec4(position,1.)).xyz;');
        shader.fragmentShader='varying vec3 gtTintPos; uniform vec3 gtTintColor; uniform float gtTintStrength;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float y=gtTintPos.y,z=gtTintPos.z;
          float windowMask=smoothstep(.54,.62,y)*(1.-smoothstep(.93,.99,y))*smoothstep(.015,.065,z)*(1.-smoothstep(.91,.985,z));

          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.54+gtTintColor*.10,windowMask*gtTintStrength*.85);`);
      };
      o.material=m;count++;
    });
    return count>0;
  }
  function appearance(root,car,livery,opts){
    if(!root||!livery)return root;
    const T=window.THREE, d=root.userData, under=neonModes.includes(livery.underMode)?livery.underMode:'off', cabin=neonModes.includes(livery.cabinMode)?livery.cabinMode:'off';
    const tint=typeof livery.tintColor==='string'&&/^#[0-9a-f]{6}$/i.test(livery.tintColor)?livery.tintColor:null;
    const amount=Math.max(0,Math.min(.75,+livery.tintStrength||0));
    if(amount||cabin!=='off'){
      const atlas=atlasTint(root,car,livery,opts);
      const materials=new Map(), shared=SHARED_MATS||{};d.neonGlass=[];
      root.traverse(o=>{
        if(!o.isMesh||!o.material)return;
        const mats=Array.isArray(o.material)?o.material:[o.material];
        const next=mats.map(m=>{
          if(!m||!(m.userData?.gtGlass||m===shared.glass||m===shared.glassDark))return m;
          if(materials.has(m))return materials.get(m);
          const a=m.clone();delete a.userData._nfsShared;a.userData.gtGlass=true;
          if(tint&&amount){const t=new T.Color(tint);t.multiplyScalar(.16);a.color.lerp(t,amount*.72);a.opacity=Math.min(.88,a.opacity+amount*.11);}
          if(cabin!=='off'&&a.emissive){a.emissive.set(livery.cabinColor||'#36c7ff');a.emissiveIntensity=.07;d.neonGlass.push(a);}
          materials.set(m,a);return a;
        });
        o.material=Array.isArray(o.material)?next:next[0];
      });
      d.tintable=materials.size>0||car.id==='cultus2000'||atlas;
    }
    if(under!=='off'||cabin!=='off'){
      const dim=car.dims||[4.1,1.7,1.4],width=d.width||dim[1],len=d.len||dim[0],height=d.hgt||dim[2];
      root.updateMatrixWorld(true);d.appearanceBounds=opts?.detail==='race'?new T.Box3(new T.Vector3(-width/2,0,-len/2),new T.Vector3(width/2,height,len/2)):new T.Box3().setFromObject(root,true);
      const center=d.appearanceBounds.getCenter(new T.Vector3());
      if(under!=='off'){
        const mat=new T.MeshBasicMaterial({color:livery.underColor||'#29bfff',map:softNeonMap(T),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.55,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,toneMapped:false});
        const mesh=new T.Mesh(getUnitPlane(),mat);mesh.name='Underbody neon spill';mesh.rotation.x=-Math.PI/2;mesh.position.set(center.x,Math.max(.055,d.appearanceBounds.min.y+.055),center.z);mesh.scale.set(width*1.70,len*1.06,1);mesh.renderOrder=3;mesh.castShadow=mesh.receiveShadow=false;root.add(mesh);d.underGlow=mesh;d.underMode=under;
      }
      if(cabin!=='off'){
        // A small cabin light, not an external headlight. Window emittance
        // stays subtle for scanned models without a full modeled interior.
        const lamp=new T.PointLight(livery.cabinColor||'#36c7ff',.27,1.15,2);
        lamp.position.set(center.x,d.appearanceBounds.min.y+height*.56,center.z+.08);lamp.castShadow=false;root.add(lamp);d.cabinGlow=lamp;d.cabinMode=cabin;
      }
    }
    return root;
  }
  function updateAppearance(root,time,night=0,still=false){
    const d=root?.userData;if(!d?.underGlow&&!d?.cabinGlow)return false;
    const steady=still||window.NFSPlatform?.reducedMotion;
    const beat=(!steady&&(d.underMode==='music'||d.cabinMode==='music'))?window.NFSAudio?.getNeonBeat?.():null;
    const envelope=mode=>steady||mode==='steady'?1:mode==='music'?(Number.isFinite(beat)?.42+.58*beat:.66):.67+.33*Math.sin(time*2.5);
    const lighting=.52+.48*Math.max(0,Math.min(1,night));
    if(d.underGlow)d.underGlow.material.opacity=(.31+.34*lighting)*envelope(d.underMode);
    if(d.cabinGlow){const k=envelope(d.cabinMode);d.cabinGlow.intensity=.36*k*lighting;for(const m of d.neonGlass||[])m.emissiveIntensity=.055*k*lighting;}
    return !steady&&[d.underMode,d.cabinMode].some(m=>m==='pulse'||m==='music');
  }
  function appearanceKey(l){return [l.bodyFinish,l.rimColor,l.rimFinish,l.rimStyle||'factory',l.tintColor,l.tintStrength,l.underColor,l.underMode,l.cabinColor,l.cabinMode].join('/');}
  function buildCarWithExternal(car, colorHex, opts) {
    const id = car && car.id ? String(car.id) : '';
    let result;
    if (id && EXTERNAL_MODELS.has(id)) {
      touchCacheKey(id);
      result=appearance(normalizeExternalCar(EXTERNAL_MODELS.get(id), car, colorHex, opts),car,opts?.livery,opts);
    }else{
      if (id && GLB_MANIFEST.has(id) && !TRIED_LOADS.has(id)) loadExternalModel(id);
      // Keep cars visible and collidable even when the browser cannot read a GLB.
      result=appearance(buildCar(car, colorHex, opts),car,opts?.livery,opts);
    }
    result.userData.carId=id;
    result.userData.driverSide=window.GTDrivers?.driverSide(id)||-1;
    return result;
  }

  window.NFSCarModels = {
    buildCar: buildCarWithExternal,
    appearanceKey, updateAppearance,
    rimStyles:CUSTOM_RIM_STYLES,
    isRimStyleAvailable: id => GLB_MANIFEST.has(id)||typeof id==='string',
    buildTrafficBox,
    registerExternalModel,
    loadExternalModel,
    preloadCars,
    isLoading: id => PENDING_LOADS.has(String(id)),
    getModelVersion,
    hasExternalModel: (id) => EXTERNAL_MODELS.has(String(id || '')),
    isPaintable: (id) => Object.prototype.hasOwnProperty.call(CAR_BODY_MATS,id) || !GLB_MANIFEST.has(id),
    isWheelPaintable: id=>Object.prototype.hasOwnProperty.call(atlasWheels,id)||Object.prototype.hasOwnProperty.call(RIM_MATS,id)||REPAIRED_RIMS.has(id)||!GLB_MANIFEST.has(id),
    setProtectedModels: (ids) => {
      PROTECTED_CACHE_IDS.clear();
      if (Array.isArray(ids)) ids.forEach(x => { if (x) PROTECTED_CACHE_IDS.add(String(x)); });
    }
  };
})();
