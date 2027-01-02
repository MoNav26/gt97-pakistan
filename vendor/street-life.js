/* Grand Trunk '97 — instanced Pakistani street life (pedestrians, vendors,
 * dhaba chai clusters, parked motorbikes/bicycles, rain umbrellas, pigeon flocks).
 *
 * Units are metres. `project(z, x)` owns road projection; `x` is normalised
 * (±1 is the 7.6 m asphalt edge). In the corridor cross-section:
 *   0.00–7.60 m  asphalt driving lanes
 *   7.60–8.26 m  rumble strip & drainage curb
 *   8.73–9.35 m  trees, planters, chevrons, signposts (owned by districts.js)
 *   9.80–11.55 m clear sidewalk walking lane & outer verge (x ≈ ±1.29 .. ±1.52)
 *   11.80 m      promenade / rural guardrail (when present)
 * All people, carts, dhabas, bikes and birds stay strictly inside x = ±1.29..±1.52.
 */
(function (root) {
  'use strict';

  const ROAD_HALF_M = 7.6;
  const PEOPLE_CAP = 104;
  const CART_CAP = 20;
  const DHABA_CAP = 14;
  const BIKE_CAP = 18;
  const BIRD_CAP = 42;
  const OFFSCREEN_Y = -9999;
  const TWO_PI = Math.PI * 2;
  const HALF_PI = Math.PI * 0.5;

  // Muted, realistic South Asian fabric palettes (no neon blocks).
  const KAMEEZ = [
    '#e4dccb', '#d2c5ae', '#c8bba4', '#b8ab96', '#697c6b', '#4d6558',
    '#3e5a5c', '#43556d', '#5d6b7c', '#6e4c56', '#7a5248', '#8e6245',
    '#a37f4c', '#988b76', '#5a5652', '#7d7f82', '#645266', '#4a5a4d'
  ];
  const SHALWAR = ['#e8e1d3', '#d7cdbb', '#c4bba9', '#a9a295', '#7f7d76', '#57585b', '#4b5058'];
  const VEST = ['#3a3c3e', '#4b4539', '#38463e', '#3b4252', '#5b3c3c', '#5e4b3a', '#6d6250'];
  const DUPATTA = [
    '#9d5558', '#8b4d63', '#b07b49', '#6e8468', '#526f78', '#b8967c',
    '#7c6378', '#a3644c', '#d0c2ab', '#5d725b', '#8d7a56', '#697288'
  ];
  const SKIN = ['#6d422d', '#7d4d34', '#8e5a3e', '#9e6748', '#af7654', '#bd8562', '#c99471'];
  const HAIR = ['#1d1917', '#26201c', '#2f2722', '#3a3029', '#4a413a'];
  const CAP_COL = ['#e8e0cf', '#564c40', '#3d3935', '#7a654a', '#5a6157', '#6c4d42'];
  const AWNING = ['#8f4134', '#b08338', '#336252', '#3e5e78', '#7d4354', '#c9b897', '#5a6152'];
  const UMBRELLA = ['#2d3c4d', '#5c2d31', '#2c483d', '#494745', '#6e5838', '#424d5c', '#5e3d4c'];
  const BIKE_COL = ['#222528', '#7e2a26', '#263a52', '#595f66', '#2e4a3d', '#3e2d2c'];
  const SHOE_COL = ['#2b231d', '#3a2d24', '#222225', '#4c3828'];
  const FRUIT_COLORS = {
    fruit: ['#a93d32', '#cf842b', '#6d8a3f', '#c9aa38'],
    chai: ['#9b8e7a', '#b56e32', '#c9c2b6', '#6d5442'],
    tea: ['#9b8e7a', '#b56e32', '#c9c2b6', '#6d5442'],
    sugarcane: ['#6d8242', '#7e934a', '#9ea66e', '#c6ba8c'],
    snacks: ['#b87e3a', '#9f6132', '#c79f4e', '#8b5336'],
    kulfi: ['#d8cfb8', '#c6b08c', '#8ea18a', '#b8946e'],
    books: ['#5e4538', '#425668', '#7d4a44', '#6b6f58'],
    spices: ['#b87a24', '#993e2b', '#6c7a36', '#c69936'],
    corn: ['#c9a642', '#7c8644', '#a8843a', '#b8a97c']
  };
  const BIRD_PALETTE = {
    pigeon: ['#6d727c', '#7c8089', '#5a5f69', '#8a8681'],
    crow: ['#25272b', '#2e3036', '#33343a']
  };

  // Safe sidewalk corridor in normalised road units (|x| * 7.6 m):
  //   walkers:  9.88 – 11.10 m   (|x| = 1.30 – 1.46)
  //   verge:   10.87 – 11.40 m   (|x| = 1.43 – 1.50) for carts/dhabas/bikes
  //   clamp:    9.73 – 11.55 m   (|x| = 1.28 – 1.52)
  const WALK_MIN = 1.30, WALK_MAX = 1.45;
  const VERGE_MIN = 1.43, VERGE_MAX = 1.49;
  const CLAMP_MIN = 1.28, CLAMP_MAX = 1.52;

  const CITY = {
    karachi: {
      people: 21, vendors: 72, dhabas: 92, bikes: 74, flocks: 88,
      groups: 0.44, umbrellas: 0.05, shawl: 0.30, vest: 0.16, pakol: 0.04, turban: 0.08,
      bird: 'pigeon', carts: ['fruit', 'chai', 'sugarcane', 'snacks']
    },
    lahore: {
      people: 23, vendors: 74, dhabas: 80, bikes: 68, flocks: 78,
      groups: 0.48, umbrellas: 0.06, shawl: 0.34, vest: 0.24, pakol: 0.05, turban: 0.14,
      bird: 'pigeon', carts: ['chai', 'kulfi', 'fruit', 'snacks']
    },
    islamabad: {
      people: 42, vendors: 148, dhabas: 185, bikes: 130, flocks: 96,
      groups: 0.24, umbrellas: 0.06, shawl: 0.26, vest: 0.28, pakol: 0.06, turban: 0.04,
      bird: 'pigeon', carts: ['chai', 'fruit', 'books']
    },
    peshawar: {
      people: 22, vendors: 68, dhabas: 76, bikes: 84, flocks: 86,
      groups: 0.50, umbrellas: 0.03, shawl: 0.56, vest: 0.42, pakol: 0.34, turban: 0.28,
      bird: 'pigeon', carts: ['chai', 'fruit', 'spices', 'snacks']
    },
    quetta: {
      people: 48, vendors: 132, dhabas: 120, bikes: 124, flocks: 108,
      groups: 0.28, umbrellas: 0.02, shawl: 0.62, vest: 0.40, pakol: 0.26, turban: 0.26,
      bird: 'crow', carts: ['tea', 'fruit', 'spices']
    },
    murree: {
      people: 30, vendors: 104, dhabas: 108, bikes: 155, flocks: 112,
      groups: 0.38, umbrellas: 0.78, shawl: 0.66, vest: 0.46, pakol: 0.28, turban: 0.06,
      bird: 'crow', carts: ['chai', 'corn', 'snacks']
    },
    default: {
      people: 30, vendors: 96, dhabas: 110, bikes: 96, flocks: 92,
      groups: 0.36, umbrellas: 0.06, shawl: 0.38, vest: 0.28, pakol: 0.12, turban: 0.12,
      bird: 'pigeon', carts: ['chai', 'fruit', 'snacks']
    }
  };

  let S = null;

  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    let n = seed >>> 0;
    return () => {
      n += 0x6D2B79F5;
      let t = n;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function wrap(n, length) { return ((n % length) + length) % length; }
  function relative(a, b, length) {
    let d = a - b;
    if (d > length * 0.5) d -= length;
    if (d < -length * 0.5) d += length;
    return d;
  }
  function pick(r, arr) { return arr[(r() * arr.length) | 0]; }

  function instanced(THREE, geo, mat, cap) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    return m;
  }
  function lambert(THREE, opts) {
    return new THREE.MeshLambertMaterial(Object.assign({ color: 0xffffff, fog: true }, opts || {}));
  }

  function create(THREE, scene) {
    const group = new THREE.Group();
    group.name = 'NFS Street Life (instanced)';
    scene.add(group);

    const clothMat = lambert(THREE);
    const skinMat = lambert(THREE);
    const canopyMat = lambert(THREE, { transparent: true, opacity: 0.95, side: THREE.DoubleSide });
    const poleMat = lambert(THREE, { color: 0x3b3532 });
    const woodMat = lambert(THREE, { color: 0x6e4a30 });
    const woodDarkMat = lambert(THREE, { color: 0x4b3322 });
    const rubberMat = lambert(THREE, { color: 0x222326 });
    const metalMat = lambert(THREE, { color: 0x8f9499 });
    const ropeMat = lambert(THREE, { color: 0xc2ab82 });
    const shoeMat = lambert(THREE);
    const birdMat = lambert(THREE);

    // One soft receiver per actor, including the near skinned rigs. Draw
    // on the projected sidewalk plane so feet and carts stay grounded on
    // low quality and beyond the directional shadow camera.
    const contactMat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`varying vec2 disc;
        void main(){
          disc=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 disc;
        void main(){
          float edge=1.-smoothstep(.02,1.,dot(disc,disc));
          gl_FragColor=vec4(.024,.017,.012,.44*edge*edge);
        }`
    });
    const M = {
      contact:instanced(THREE,new THREE.PlaneGeometry().rotateX(-Math.PI/2),contactMat,PEOPLE_CAP+CART_CAP+DHABA_CAP+BIKE_CAP),
      // --- Articulated human silhouette (local +Z fwd, +Y up, feet at y=0) ---
      // Kurta/kameez lower flare + upper chest/waistcoat give a real tapered torso.
      tunic: instanced(THREE, new THREE.CylinderGeometry(0.155, 0.205, 1, 10), clothMat, PEOPLE_CAP),
      chest: instanced(THREE, new THREE.CylinderGeometry(0.18, 0.157, 1, 10), clothMat, PEOPLE_CAP),
      shawl: instanced(THREE, new THREE.BoxGeometry(0.39, 0.055, 0.29), clothMat, PEOPLE_CAP),
      neck: instanced(THREE, new THREE.CylinderGeometry(0.058, 0.068, 1, 6), skinMat, PEOPLE_CAP),
      head: instanced(THREE, new THREE.SphereGeometry(0.118, 10, 8), skinMat, PEOPLE_CAP),
      hair: instanced(THREE, new THREE.SphereGeometry(0.122, 8, 5, 0, TWO_PI, 0, Math.PI * 0.56), clothMat, PEOPLE_CAP),
      headwear: instanced(THREE, new THREE.CylinderGeometry(0.112, 0.124, 0.095, 8), clothMat, PEOPLE_CAP),
      leg: instanced(THREE, new THREE.CylinderGeometry(0.090, 0.048, 1, 8), clothMat, PEOPLE_CAP * 2),
      foot: instanced(THREE, new THREE.BoxGeometry(0.105, 0.062, 0.235), shoeMat, PEOPLE_CAP * 2),
      arm: instanced(THREE, new THREE.CylinderGeometry(0.052, 0.042, 1, 6), clothMat, PEOPLE_CAP * 2),
      // Rain / shade umbrella (open domed canopy + angled shaft into hand)
      umbrella: instanced(THREE, new THREE.SphereGeometry(0.54, 10, 4, 0, TWO_PI, 0, Math.PI * 0.44), canopyMat, PEOPLE_CAP),
      umbrellaPole: instanced(THREE, new THREE.CylinderGeometry(0.011, 0.011, 1, 5), poleMat, PEOPLE_CAP),

      // --- Wooden pushcart / thela (1.56 m long along Z, 0.80 m wide along X) ---
      cartBase: instanced(THREE, new THREE.BoxGeometry(0.76, 0.44, 1.48), woodMat, CART_CAP),
      cartTop: instanced(THREE, new THREE.BoxGeometry(0.84, 0.09, 1.58), clothMat, CART_CAP),
      cartWheel: instanced(THREE, new THREE.CylinderGeometry(0.24, 0.24, 0.075, 10), rubberMat, CART_CAP * 4),
      cartCrate: instanced(THREE, new THREE.BoxGeometry(0.56, 0.20, 0.36), clothMat, CART_CAP * 3),
      cartPole: instanced(THREE, new THREE.CylinderGeometry(0.025, 0.028, 1, 5), woodDarkMat, CART_CAP * 2),
      cartCanopy: instanced(THREE, new THREE.ConeGeometry(0.76, 0.28, 4).rotateY(Math.PI * 0.25), canopyMat, CART_CAP),

      // --- Roadside dhaba cluster (charpoy or tea table + stools + kettle) ---
      dhabaTop: instanced(THREE, new THREE.BoxGeometry(0.88, 0.07, 1.76), ropeMat, DHABA_CAP),
      dhabaLeg: instanced(THREE, new THREE.CylinderGeometry(0.036, 0.032, 1, 5), woodDarkMat, DHABA_CAP * 4),
      dhabaStool: instanced(THREE, new THREE.CylinderGeometry(0.17, 0.19, 0.36, 7), clothMat, DHABA_CAP * 2),
      dhabaKettle: instanced(THREE, new THREE.CylinderGeometry(0.07, 0.095, 0.18, 7), metalMat, DHABA_CAP),
      seatedShin: instanced(THREE, new THREE.CylinderGeometry(0.068, 0.052, 1, 6), clothMat, DHABA_CAP * 4),

      // --- Parked motorbikes / bicycles along outer verge ---
      bikeWheel: instanced(THREE, new THREE.TorusGeometry(0.26, 0.048, 5, 10), rubberMat, BIKE_CAP * 2),
      bikeBody: instanced(THREE, new THREE.BoxGeometry(0.24, 0.30, 0.96), clothMat, BIKE_CAP),
      bikeSeat: instanced(THREE, new THREE.BoxGeometry(0.22, 0.11, 0.62), rubberMat, BIKE_CAP),
      bikeBar: instanced(THREE, new THREE.CylinderGeometry(0.02, 0.02, 0.62, 5), metalMat, BIKE_CAP),
      bikeFork: instanced(THREE, new THREE.CylinderGeometry(0.022, 0.02, 0.68, 5), metalMat, BIKE_CAP),

      // --- Scattering city pigeons / crows ---
      birdBody: instanced(THREE, new THREE.SphereGeometry(0.085, 8, 6), birdMat, BIRD_CAP),
      birdHead: instanced(THREE, new THREE.SphereGeometry(0.048, 7, 5), birdMat, BIRD_CAP),
      birdTail: instanced(THREE, new THREE.SphereGeometry(0.085, 6, 5), birdMat, BIRD_CAP),
      birdWing: instanced(THREE, new THREE.SphereGeometry(0.11, 8, 5), birdMat, BIRD_CAP * 2)
    };

    const keys = Object.keys(M);
    for (let i = 0; i < keys.length; i++) group.add(M[keys[i]]);

    return {
      THREE, scene, group, M, keys, contacts:0,
      people: [], carts: [], dhabas: [], bikes: [], birds: [],
      stage: '', length: 0, rainy: false, visible: [],
      matrix: new THREE.Matrix4(),
      position: new THREE.Vector3(),
      scale: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      euler: new THREE.Euler(0, 0, 0, 'YXZ'),
      tmpVec: new THREE.Vector3(),
      color: new THREE.Color()
    };
  }

  function pose(s, m, i, x, y, z, yaw, sx, sy, sz, pitch, roll) {
    s.position.set(x, y, z);
    s.scale.set(sx, sy, sz);
    s.euler.set(pitch || 0, yaw || 0, roll || 0, 'YXZ');
    s.quat.setFromEuler(s.euler);
    s.matrix.compose(s.position, s.quat, s.scale);
    m.setMatrixAt(i, s.matrix);
  }

  // Place a limb whose pivot sits at (jx, jy, jz) and midpoint is local (lx, ly, lz).
  function posePivot(s, m, i, jx, jy, jz, lx, ly, lz, yaw, sx, sy, sz, pitch, roll) {
    s.euler.set(pitch || 0, yaw || 0, roll || 0, 'YXZ');
    s.quat.setFromEuler(s.euler);
    s.tmpVec.set(lx, ly, lz).applyQuaternion(s.quat);
    s.position.set(jx + s.tmpVec.x, jy + s.tmpVec.y, jz + s.tmpVec.z);
    s.scale.set(sx, sy, sz);
    s.matrix.compose(s.position, s.quat, s.scale);
    m.setMatrixAt(i, s.matrix);
  }

  function contact(s,p,w,d){
    if(p.z>50||s.contacts>=s.M.contact.instanceMatrix.count)return;
    pose(s,s.M.contact,s.contacts++,p.x,p.y+.016,p.z,p.yaw||0,w,1,d,p.pitch||0);
  }
  function colour(s, m, i, value) {
    s.color.set(value);
    m.setColorAt(i, s.color);
  }

  function setCounts(s, ps, cs, ds, bs, brs, shs, umbrellas=0) {
    const M = s.M;
    M.contact.count = s.contacts;
    M.tunic.count = M.chest.count = M.shawl.count = M.neck.count = ps;
    M.head.count = M.hair.count = M.headwear.count = ps;
    M.umbrella.count = M.umbrellaPole.count = umbrellas;
    M.leg.count = M.foot.count = M.arm.count = ps * 2;

    M.cartBase.count = M.cartTop.count = M.cartCanopy.count = cs;
    M.cartWheel.count = cs * 4;
    M.cartCrate.count = cs * 3;
    M.cartPole.count = cs * 2;

    M.dhabaTop.count = M.dhabaKettle.count = ds;
    M.dhabaLeg.count = ds * 4;
    M.dhabaStool.count = ds * 2;
    M.seatedShin.count = shs || 0;

    M.bikeBody.count = M.bikeSeat.count = M.bikeBar.count = M.bikeFork.count = bs;
    M.bikeWheel.count = bs * 2;

    M.birdBody.count = M.birdHead.count = M.birdTail.count = brs;
    M.birdWing.count = brs * 2;
  }

  function commit(s) {
    const keys = s.keys, M = s.M;
    for (let i = 0; i < keys.length; i++) {
      const m = M[keys[i]];
      if (m.count > 0) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
  }

  function hide(s, m, i) {
    pose(s, m, i, 0, OFFSCREEN_Y, 0, 0, 0.0001, 0.0001, 0.0001, 0, 0);
  }

  function makePerson(r, z, side, xAbs, role, profile, rainy, seated, facing) {
    const isChild = role === 'child';
    const isVendor = role === 'vendor';
    const female = !isVendor && !seated && role !== 'waiter' && r() < (isChild ? 0.42 : 0.30);
    // Realistic human height in metres: adult men ~1.73m, women ~1.62m, children ~1.16m.
    const height = isChild
      ? 1.04 + r() * 0.28
      : female
        ? 1.56 + r() * 0.13
        : 1.66 + r() * 0.14;
    const hatRoll = r();
    let hat = 'none';
    if (!female) {
      if (isVendor && hatRoll < 0.55) hat = r() < profile.pakol ? 'pakol' : (r() < profile.turban ? 'turban' : 'topi');
      else if (hatRoll < profile.pakol) hat = 'pakol';
      else if (hatRoll < profile.pakol + profile.turban) hat = 'turban';
      else if (hatRoll < profile.pakol + profile.turban + 0.18) hat = 'topi';
    }
    const umbrellaChance = (isVendor || seated || isChild) ? 0
      : (rainy ? Math.max(0.76, profile.umbrellas) : profile.umbrellas);
    const hasShawl = female || (!isChild && r() < profile.shawl);
    const hasVest = !female && !isChild && !hasShawl && r() < profile.vest;

    return {
      z, side, x: side * xAbs, role, seated: !!seated, female,
      height, widthScale: isChild ? 0.88 : (female ? 0.90 : 0.98 + r() * 0.12),
      kameez: pick(r, KAMEEZ),
      shalwar: pick(r, SHALWAR),
      chestCol: hasVest ? pick(r, VEST) : null,
      shawl: hasShawl ? pick(r, female ? DUPATTA : KAMEEZ) : null,
      skin: pick(r, SKIN),
      hair: pick(r, HAIR),
      shoe: pick(r, SHOE_COL),
      hat,
      hatCol: hat === 'topi' ? (r() < 0.68 ? '#ece5d6' : pick(r, CAP_COL)) : pick(r, CAP_COL),
      umbrella: r() < umbrellaChance,
      umbrellaCol: pick(r, UMBRELLA),
      phase: r() * TWO_PI,
      walkPhase: r() * TWO_PI,
      rate: seated ? 0.9 + r() * 0.35 : (1.35 + r() * 0.45),
      stroll: (isVendor || seated || role === 'chat') ? 0 : (4.5 + r() * 9.5),
      walkSpeed: (isVendor || seated || role === 'chat') ? 0 : (isChild ? 0.95 + r() * 0.25 : (female ? 1.15 + r() * 0.25 : 1.25 + r() * 0.38)),
      travel: (isVendor || seated || role === 'chat') ? 0 : (r() * 2 - 1) * 3.0,
      walkDir: facing !== undefined ? facing : (r() < 0.5 ? 1 : -1),
      curSpeed: 0,
      pauseT: 0,
      moving: (isVendor || seated || role === 'chat') ? 0 : 1,
      facing: facing !== undefined ? facing : (r() < 0.5 ? 1 : -1),
      yawOff: ((facing !== undefined ? facing : (r() < 0.5 ? 1 : -1)) < 0 ? Math.PI : 0),
      react: 0,
      sipOffset: r() * TWO_PI
    };
  }

  function isSlotFree(occupied, z, side, halfLen, length) {
    for (let i = 0; i < occupied.length; i++) {
      const o = occupied[i];
      if (o.side !== side) continue;
      if (Math.abs(relative(z, o.z, length)) < o.halfLen + halfLen) return false;
    }
    return true;
  }

  function layout(s, race) {
    const stage = race.stage || {};
    const id = String(stage.id || 'default').toLowerCase();
    const profile = CITY[id] || CITY.default;
    const length = Math.max(400, Number(race.track && race.track.length) || Number(race.track && race.track.N) * 2.4 || 2400);
    const rainy = String(stage.weather || '').toLowerCase() === 'rain' || id === 'murree';
    const r = rng(hash(id + '|' + Math.round(length) + '|street-life-v2') ^ race.seed);

    const people = [], carts = [], dhabas = [], bikes = [], birds = [];
    const occupied = [];

    // 1. Vendor pushcarts along the outer sidewalk verge + vendor + browsing customers.
    const cartCount = clamp(Math.round(length / profile.vendors), 6, 48);
    for (let i = 0; i < cartCount; i++) {
      const z = wrap((i + 0.25 + r() * 0.5) * length / cartCount, length);
      const side = r() < 0.5 ? -1 : 1;
      if (!isSlotFree(occupied, z, side, 2.3, length)) continue;
      occupied.push({ z, side, halfLen: 2.3 });
      const kind = pick(r, profile.carts);
      const xAbs = VERGE_MIN + r() * (VERGE_MAX - VERGE_MIN);
      carts.push({
        z, x: side * xAbs, side, kind,
        canopy: r() < 0.88,
        canopyCol: pick(r, AWNING),
        topCol: kind === 'fruit' ? '#4f6d47' : ((kind === 'chai' || kind === 'tea') ? '#9a683a' : pick(r, AWNING)),
        crateCols: [pick(r, FRUIT_COLORS[kind] || FRUIT_COLORS.fruit), pick(r, FRUIT_COLORS[kind] || FRUIT_COLORS.fruit), pick(r, FRUIT_COLORS.fruit)],
        phase: r() * TWO_PI
      });
      // Vendor stands cleanly beside the pushcart (not intersecting its box).
      people.push(makePerson(r, wrap(z + (r() < 0.5 ? -1.18 : 1.18), length), side, xAbs - 0.02, 'vendor', profile, rainy, false, r() < 0.5 ? 1 : -1));
      const customers = r() < profile.groups ? 1 + ((r() * 2) | 0) : (r() < 0.45 ? 1 : 0);
      for (let c = 0; c < customers; c++) {
        const cz = wrap(z + (c === 0 ? 1.55 : -1.55) + (r() - 0.5) * 0.6, length);
        people.push(makePerson(r, cz, side, WALK_MIN + r() * 0.08, (c === 1 && r() < 0.35) ? 'child' : 'chat', profile, rainy, false, c === 0 ? -1 : 1));
      }
    }

    // 2. Chai dhaba clusters (charpoy or tea table + stools + seated chai drinkers).
    const dhabaCount = clamp(Math.round(length / profile.dhabas), 4, 34);
    for (let i = 0; i < dhabaCount; i++) {
      const z = wrap((i + 0.15 + r() * 0.7) * length / dhabaCount, length);
      const side = r() < 0.5 ? -1 : 1;
      if (!isSlotFree(occupied, z, side, 2.2, length)) continue;
      occupied.push({ z, side, halfLen: 2.2 });
      const xAbs = VERGE_MIN + 0.01 + r() * (VERGE_MAX - VERGE_MIN - 0.01);
      const isCharpoy = id !== 'islamabad' && r() < 0.62;
      dhabas.push({
        z, x: side * xAbs, side, isCharpoy,
        stoolCol: pick(r, ['#6f4b32', '#3f5650', '#7e483c', '#585c62', '#8e6d40'])
      });
      // 1 or 2 seated chai drinkers facing each other along the charpoy/table.
      people.push(makePerson(r, wrap(z - 0.46, length), side, xAbs, 'chai', profile, rainy, true, 1));
      if (r() < 0.72) {
        people.push(makePerson(r, wrap(z + 0.46, length), side, xAbs, 'chai', profile, rainy, true, -1));
      }
    }

    // 3. Parked motorbikes & bicycles tucked neatly onto the outer sidewalk verge.
    const bikeCount = clamp(Math.round(length / profile.bikes), 5, 42);
    for (let i = 0; i < bikeCount; i++) {
      const z = wrap((i + 0.1 + r() * 0.8) * length / bikeCount, length);
      const side = r() < 0.5 ? -1 : 1;
      if (!isSlotFree(occupied, z, side, 1.4, length)) continue;
      occupied.push({ z, side, halfLen: 1.4 });
      const isCycle = r() < 0.30;
      bikes.push({
        z, x: side * (VERGE_MAX - 0.02), side, isCycle,
        color: isCycle ? pick(r, ['#2f3840', '#485947', '#6c3832', '#3d4c5c']) : pick(r, BIKE_COL),
        angle: (r() - 0.5) * 0.18 + (r() < 0.5 ? 0 : Math.PI)
      });
    }

    // 4. Strolling pedestrians and small sidewalk conversation groups.
    const walkerCount = clamp(Math.round(length / profile.people), 64, 340);
    for (let i = 0; i < walkerCount; i++) {
      const z = wrap((i + r()) * length / walkerCount, length);
      const side = r() < 0.5 ? -1 : 1;
      const grouped = r() < profile.groups * 0.55;
      const wx = WALK_MIN + r() * (WALK_MAX - WALK_MIN);
      people.push(makePerson(r, z, side, wx, grouped ? 'chat' : 'walker', profile, rainy, false));
      if (grouped) {
        const extra = r() < 0.34 ? 2 : 1;
        for (let g = 0; g < extra; g++) {
          const gz = wrap(z + (g === 0 ? 0.95 : -0.95) + (r() - 0.5) * 0.45, length);
          const gx = clamp(wx + (r() - 0.5) * 0.06, WALK_MIN, WALK_MAX);
          people.push(makePerson(r, gz, side, gx, (g === 1 && r() < 0.25) ? 'child' : 'chat', profile, rainy, false, g === 0 ? -1 : 1));
        }
      }
    }

    // 5. Small flocks of pigeons / crows perched on the sidewalk that scatter as the car approaches.
    const birdPalette = BIRD_PALETTE[profile.bird] || BIRD_PALETTE.pigeon;
    const flockCount = clamp(Math.round(length / profile.flocks), 5, 36);
    for (let i = 0; i < flockCount; i++) {
      const z = wrap((i + 0.15 + r() * 0.7) * length / flockCount, length);
      const side = r() < 0.5 ? -1 : 1;
      const baseX = WALK_MIN + 0.01 + r() * 0.09;
      const flockSize = 4 + ((r() * 4) | 0);
      for (let b = 0; b < flockSize; b++) {
        birds.push({
          homeZ: wrap(z + (r() - 0.5) * 3.4, length),
          homeX: side * clamp(baseX + (r() - 0.5) * 0.08, CLAMP_MIN + 0.02, WALK_MAX),
          side,
          color: pick(r, birdPalette),
          phase: r() * TWO_PI,
          flapRate: 11.5 + r() * 3.5,
          scatterOut: 0.16 + r() * 0.42,
          scatterFwd: (r() < 0.65 ? 1 : -1) * (2.5 + r() * 6.5),
          climbH: 3.6 + r() * 4.8,
          flight: 0,
          scared: false
        });
      }
    }

    // Stage the existing walkers at counters and benches, without raising
    // the rig budget. Keep pushcarts, bicycles and existing groups clear.
    const lots=race.track.lots;
    if(lots) {
      const available=people.filter(e=>e.role==='walker');
      // Both lists follow the route. Sample across each to keep walkers and
      // customers spread around the entire lap, including the final sector.
      const stops=lots.stops.filter(({n,side})=>
        isSlotFree(occupied,n*length/lots.N,-side,2.8,length));
      const count=Math.min(stops.length,Math.floor(available.length*.32));
      for(let i=0;i<count;i++) {
        const stop=stops[Math.floor((i+.5)*stops.length/count)];
        const z=stop.n*length/lots.N, side=-stop.side;
        const person=available[Math.floor((i+.5)*available.length/count)];
        person.x=side*1.505;
        person.side=side;
        person.z=z;
        person.facing=side;
        person.yawOff=-side*Math.PI*.5;
        person.counter=true;
        person.travel=person.curSpeed=person.walkSpeed=person.moving=0;
      }
    }
    for (let i=0;i<people.length;i++) {
      const e=people[i];
      e.seed=i*31+Math.round(e.z*3+e.phase*17);
      e.stride=e.height*(.70+.045*Math.sin(e.phase));
      e.yawOff=e.counter ? -e.side*HALF_PI : (e.moving?e.walkDir:e.facing)<0 ? Math.PI : 0;
      e.glance=0;
    }
    s.hornAge=2;
    s.seed=race.seed;
    s.lots=lots;
    s.people = people;
    s.carts = carts;
    s.dhabas = dhabas;
    s.bikes = bikes;
    s.birds = birds;
    s.stage = id;
    s.length = length;
    s.rainy = rainy;
  }

  // A horn is a world event even when sound output is muted. Preserve its
  // origin so actors passed after the blast do not react to a moving source.
  function horn() {
    if (!S || !S.stage || S.hornAge<.56) return;
    S.hornZ=S.playerZ;
    S.hornAge=0;
  }

  function raiseUmbrella(s,e,yaw,hx,hy,hz) {
    const slot=s.umbrellas++, M=s.M;
    const len=e.height*.52;
    const pitch=-.29+.04*Math.sin(e.walkPhase);
    const roll=-.16;
    posePivot(s,M.umbrellaPole,slot,hx,hy,hz,0,len*.46,0,yaw,1,len,1,pitch,roll);
    s.tmpVec.set(0,len*.96-.30,0).applyQuaternion(s.quat);
    pose(s,M.umbrella,slot,hx+s.tmpVec.x,hy+s.tmpVec.y,hz+s.tmpVec.z,yaw,.99,.57,.99,pitch,roll);
    colour(s,M.umbrella,slot,e.umbrellaCol);
  }

  function drawPerson(s, e, slot, race, now, dt, project, allowReal, seed) {
    const M = s.M;
    const player = race.player || {};
    const sec = now * 0.001;
    const h = e.height;
    const ws = e.widthScale;
    const cycle = sec * e.rate + e.phase; // idle breathing & head scan phase

    // Speed-locked locomotion: real ground displacement drives gait phase directly
    // so feet never slide on the sidewalk and legs slow down naturally when turning.
    const strideLen = e.stride;
    let walkAmp = 0;
    if (e.moving && e.walkSpeed > 0) {
      if (e.pauseT > 0) {
        e.pauseT = Math.max(0, e.pauseT - dt);
        e.curSpeed += (0 - e.curSpeed) * clamp(dt * 7.5, 0.05, 0.45);
        if (e.pauseT === 0) e.walkDir = -e.walkDir;
      } else {
        const rem = e.stroll - e.travel * e.walkDir;
        if (rem <= 0.15) {
          e.pauseT = 0.45 + ((e.phase * 1.37) % 0.85);
        }
        // Smooth ease-in/out over final 1.4m before turning around
        const ease = clamp(rem / 1.4, 0.18, 1);
        const targetV = e.pauseT > 0 ? 0 : e.walkDir * e.walkSpeed * ease * (1-.64*e.react);
        e.curSpeed += (targetV - e.curSpeed) * clamp(dt * 5.2, 0.04, 0.35);
      }
      e.travel = clamp(e.travel + e.curSpeed * dt, -e.stroll, e.stroll);
      const absSpd = Math.abs(e.curSpeed);
      walkAmp = clamp(absSpd / Math.max(.6,e.walkSpeed),0,1);
      if (absSpd>.02) {
        e.walkPhase = (e.walkPhase+dt*TWO_PI*absSpd/(strideLen*Math.max(.35,walkAmp)))%TWO_PI;
      }
    } else {
      e.curSpeed = 0;
      walkAmp = 0;
    }

    const z = wrap(e.z + (e.travel || 0), s.length);

    // The first glance precedes a shorter step and a small shift toward
    // the building. Distances are measured from each oncoming car.
    const close = relative(z,player.z,s.length);
    let alert=0;
    if (close<115) {
      const lateral=Math.abs(e.x-player.x)*ROAD_HALF_M;
      if (player.speed>36 && close>-7 && lateral<14) {
        alert=clamp(1-Math.max(0,close-8)/(player.speed*.24),0,1)*clamp((15-lateral)*.13,0,1);
      }
      if (race.rivals && race.metres) for (const r of race.rivals) {
        if (r.finished || r.eliminated || r.ghost || r.speed<43) continue;
        const dz=relative(z,r.z*race.metres,s.length);
        if (dz< -5 || dz>r.speed*.27) continue;
        const dx=Math.abs(e.x-r.x*.9)*ROAD_HALF_M;
        alert=Math.max(alert,clamp((14-dx)*.11,0,.8)*clamp(1-Math.max(0,dz-7)/(r.speed*.23),0,1));
      }
    }
    if (s.hornAge<1.2) {
      const dz=Math.abs(relative(z,s.hornZ,s.length));
      const delay=.10+e.phase*.035+dz/340;
      if (dz<46 && s.hornAge>delay && s.hornAge<delay+.75) alert=Math.max(alert,1-dz/76);
    }
    const direction=e.side*((e.moving?e.walkDir:e.facing)<0?-1:1);
    e.glance += (direction*alert-e.glance)*(1-Math.exp(-dt*(alert?11:2.8)));
    e.react += (alert-e.react)*(1-Math.exp(-dt*(alert?5.1:1.9)));

    const swayLat = walkAmp > 0.02 ? Math.sin(e.walkPhase * 0.5) * 0.008 * walkAmp : 0;
    const targetX = e.side * clamp(Math.abs(e.x) + (e.moving ? e.react * 0.043 : 0) + swayLat, CLAMP_MIN, CLAMP_MAX);
    const p = project(z, targetX);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return false;

    const baseYaw = Number(p.yaw) || 0;
    const dir = e.moving ? e.walkDir : e.facing;
    const targetYawOff = e.counter ? -e.side*Math.PI*.5 : dir < 0 ? Math.PI : 0;
    if (e.yawOff === undefined) e.yawOff = targetYawOff;
    let dYaw = targetYawOff - e.yawOff;
    while (dYaw > Math.PI) dYaw -= TWO_PI;
    while (dYaw < -Math.PI) dYaw += TWO_PI;
    e.yawOff += dYaw * clamp(dt * 5.5, 0.04, 0.32);
    const yaw = baseYaw + e.yawOff + Math.sin(e.walkPhase)*.032*walkAmp + e.glance*(e.seated ? .06 : .19);
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    const rightX = cosY, rightZ = -sinY;

    contact(s,p,.83,1.02+.23*walkAmp);
    const ground = p.y;
    const gaitPhase = e.walkPhase;
    const stride = Math.sin(gaitPhase) * walkAmp;
    // Inverted-pendulum human walk bob: highest at passing (cos=±1), lowest at split (sin=±1)
    const bob = walkAmp > 0.02
      ? Math.abs(Math.cos(gaitPhase)) * 0.024 * h * walkAmp
      : Math.sin(sec * 1.4 + e.phase) * 0.004;
    const lean = e.react * 0.08 + walkAmp * 0.035;

    // Hybrid near anatomical/skinned crowd and legacy Pakistani rigs.
    // The nearest budget is capped by quality; everyone else remains instanced.
    let usedReal = false;
    if (allowReal && !e.seated && window.NFSPeopleModels && window.NFSPeopleModels.place) {
      const cityId = String((race && race.stage && race.stage.id) || '').toLowerCase();
      usedReal = window.NFSPeopleModels.place(e, p.x, p.y, p.z, yaw, gaitPhase, walkAmp, cycle, seed, cityId);
    }
    if (usedReal) {
      // Compact the distant instances separately. Rigged actors require
      // no fallback meshes, even on wet streets with umbrellas.
      if (e.umbrella && e.grip) raiseUmbrella(s,e,yaw,e.grip.x,e.grip.y,e.grip.z);
      return 2;
    }

    let hipY, thighLen, shinLen;
    if (e.seated) {
      hipY = ground + 0.44;
      thighLen = h * 0.24;
      shinLen = Math.max(0.28, hipY - ground - 0.04);
    } else {
      const legLen = h * 0.46;
      hipY = ground + legLen + bob;
      thighLen = legLen;
      shinLen = 0;
    }

    const tunicH = h * 0.32;
    const chestH = h * 0.21;
    const tunicY = hipY + tunicH * 0.34;
    const shoulderY = hipY + h * 0.38;
    const chestY = shoulderY - chestH * 0.46;
    const neckY = shoulderY + h * 0.03;
    const headY = neckY + h * 0.075;

    // 1. Legs & feet grounded cleanly at p.y
    const hipOff = h * 0.068 * ws;
    for (let j = 0; j < 2; j++) {
      const lr = j === 0 ? -1 : 1;
      const hx = p.x + rightX * lr * hipOff;
      const hz = p.z + rightZ * lr * hipOff;
      const li = slot * 2 + j;
      if (e.seated) {
        // Seated thigh angled forward on charpoy/stool + shin dropping vertically to planted foot.
        posePivot(s, M.leg, li, hx, hipY - 0.02, hz, 0, thighLen * 0.5, 0, yaw, ws * 0.92, thighLen, ws * 0.95, HALF_PI * 0.94, 0);
        const fx = hx + sinY * thighLen * 0.93;
        const fz = hz + cosY * thighLen * 0.93;
        if (s.shinSlot < DHABA_CAP * 4) {
          pose(s, M.seatedShin, s.shinSlot, fx, ground + shinLen * 0.5 + 0.02, fz, yaw, ws * 0.92, shinLen, ws * 0.92, 0.04, 0);
          colour(s, M.seatedShin, s.shinSlot, e.shalwar);
          s.shinSlot++;
        }
        pose(s, M.foot, li, fx, ground + 0.031, fz, yaw, ws * 0.95, 1, ws * 0.96, 0, 0);
      } else {
        const legSwing = lr * stride * 0.44;
        // Negative pitch swings downward leg tip forward (+Z).
        posePivot(s, M.leg, li, hx, hipY, hz, 0, -thighLen * 0.5, 0, yaw, ws * 0.96, thighLen, ws * 0.98, -legSwing, 0);
        // Compute ankle X/Z and keep shoe grounded smoothly at ground + 0.031.
        const ankleFwd = Math.sin(legSwing) * thighLen;
        const lift = Math.max(0, Math.sin(lr * gaitPhase + 0.35) * 0.045 * h * walkAmp);
        const fx = hx + sinY * ankleFwd;
        const fz = hz + cosY * ankleFwd;
        pose(s, M.foot, li, fx, ground + 0.031 + lift, fz, yaw, ws * 0.92, 1, ws * 0.95, -legSwing * 0.25, 0);
      }
      colour(s, M.leg, li, e.shalwar);
      colour(s, M.foot, li, e.shoe);
    }

    // 2. Kameez skirt/tunic, chest/waistcoat, optional shawl/dupatta
    const tunicSX = ws * h * 0.62;
    const tunicSZ = ws * h * 0.44;
    pose(s, M.tunic, slot, p.x, tunicY, p.z, yaw, tunicSX, tunicH, tunicSZ, lean, 0);
    colour(s, M.tunic, slot, e.kameez);

    pose(s, M.chest, slot, p.x, chestY, p.z, yaw, ws * h * 0.64, chestH, ws * h * 0.43, lean, 0);
    colour(s, M.chest, slot, e.chestCol || e.kameez);

    if (e.shawl) {
      pose(s, M.shawl, slot, p.x, shoulderY - 0.015, p.z, yaw, ws * h * 0.62, 1.0, ws * h * 0.56, lean, e.female ? 0.08 : -0.05);
      colour(s, M.shawl, slot, e.shawl);
    } else {
      hide(s, M.shawl, slot);
    }

    // 3. Neck, ovoid head, natural hair dome & local headwear
    pose(s, M.neck, slot, p.x, neckY, p.z, yaw, h * 0.55, h * 0.065, h * 0.55, lean * 0.6, 0);
    colour(s, M.neck, slot, e.skin);

    const headYaw = yaw + e.glance*.65 + Math.sin(sec*.7+e.phase)*.12*(1-walkAmp);
    pose(s, M.head, slot, p.x, headY, p.z, headYaw, h * 0.45, h * 0.56, h * 0.48, lean * 0.4, 0);
    colour(s, M.head, slot, e.skin);

    pose(s, M.hair, slot, p.x, headY + h * 0.008, p.z, headYaw, h * 0.47, h * 0.57, h * 0.50, -0.14, 0);
    colour(s, M.hair, slot, e.hair);

    if (e.hat === 'turban') {
      pose(s, M.headwear, slot, p.x, headY + h * 0.062, p.z, headYaw, h * 0.80, h * 0.90, h * 0.82, -0.06, 0);
      colour(s, M.headwear, slot, e.hatCol);
    } else if (e.hat === 'pakol') {
      pose(s, M.headwear, slot, p.x, headY + h * 0.056, p.z, headYaw, h * 0.70, h * 0.56, h * 0.70, -0.10, 0.06);
      colour(s, M.headwear, slot, e.hatCol);
    } else if (e.hat === 'topi') {
      pose(s, M.headwear, slot, p.x, headY + h * 0.052, p.z, headYaw, h * 0.56, h * 0.52, h * 0.56, -0.08, 0);
      colour(s, M.headwear, slot, e.hatCol);
    } else {
      hide(s, M.headwear, slot);
    }

    // 4. Arms swinging from shoulder pivots (+ raised right arm if holding umbrella or sipping chai)
    const armLen = h * 0.34;
    const shOff = ws * h * 0.145;
    let uHandX = 0, uHandY = 0, uHandZ = 0;
    for (let j = 0; j < 2; j++) {
      const lr = j === 0 ? -1 : 1;
      const sx = p.x + rightX * lr * shOff;
      const sz = p.z + rightZ * lr * shOff;
      const ai = slot * 2 + j;
      let armPitch, armRoll = lr * 0.08;
      if (e.umbrella && lr === 1) {
        armPitch = -1.18;
        armRoll = -0.18;
      } else if (e.seated && lr === 1) {
        const sip = Math.max(0, Math.sin(sec * 0.9 + e.sipOffset));
        armPitch = -0.95 - sip * 0.45;
      } else if (e.seated) {
        armPitch = -0.78;
      } else {
        armPitch = lr * stride * 0.48 + e.react * e.side * lr * 0.12;
      }
      posePivot(s, M.arm, ai, sx, shoulderY - 0.015, sz, 0, -armLen * 0.48, 0, yaw, ws * 0.95, armLen, ws * 0.95, armPitch, armRoll);
      colour(s, M.arm, ai, e.kameez);
      if (e.umbrella && lr === 1) {
        s.tmpVec.set(0, -armLen * 0.92, 0).applyQuaternion(s.quat);
        uHandX = sx + s.tmpVec.x;
        uHandY = shoulderY - 0.015 + s.tmpVec.y;
        uHandZ = sz + s.tmpVec.z;
      }
    }

    if (e.umbrella) raiseUmbrella(s,e,yaw,uHandX,uHandY,uHandZ);
    return true;
  }

  function drawCart(s, c, slot, now, project) {
    const M = s.M;
    const p = project(c.z, c.x);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return false;

    contact(s,p,1.65,2.65);
    const yaw = Number(p.yaw) || 0;
    const x = p.x, y = p.y, z = p.z;
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    const rightX = cosY, rightZ = -sinY;

    // Chassis + countertop parallel to curb (1.56m long along road, 0.80m wide).
    pose(s, M.cartBase, slot, x, y + 0.50, z, yaw, 1, 1, 1, 0, 0);
    pose(s, M.cartTop, slot, x, y + 0.76, z, yaw, 1, 1, 1, 0, 0);
    colour(s, M.cartTop, slot, c.topCol);

    // Four wheels grounded cleanly at y + 0.24 (radius = 0.24).
    const wOffX = 0.41, wOffZ = 0.48;
    for (let wi = 0; wi < 4; wi++) {
      const sx = wi < 2 ? -1 : 1;
      const sz = wi % 2 === 0 ? -1 : 1;
      const wx = x + rightX * sx * wOffX + sinY * sz * wOffZ;
      const wz = z + rightZ * sx * wOffX + cosY * sz * wOffZ;
      pose(s, M.cartWheel, slot * 4 + wi, wx, y + 0.24, wz, yaw, 1, 1, 1, 0, HALF_PI);
    }

    // Three colourful produce/chai/spice crates resting on the deck.
    for (let ci = 0; ci < 3; ci++) {
      const czOff = (ci - 1) * 0.44;
      const cx = x + sinY * czOff;
      const cz = z + cosY * czOff;
      const ch = ci === 1 ? 1.15 : 0.92;
      pose(s, M.cartCrate, slot * 3 + ci, cx, y + 0.80 + 0.10 * ch, cz, yaw, 1, ch, 1, 0, 0);
      colour(s, M.cartCrate, slot * 3 + ci, c.crateCols[ci]);
    }

    // Corner support posts & gently fluttering canopy.
    if (c.canopy) {
      for (let pi = 0; pi < 2; pi++) {
        const pzOff = (pi === 0 ? -0.62 : 0.62);
        pose(s, M.cartPole, slot * 2 + pi, x + sinY * pzOff, y + 1.48, z + cosY * pzOff, yaw, 1, 1.44, 1, 0, 0);
      }
      const sway = Math.sin(now * 0.0016 + c.phase) * 0.03;
      pose(s, M.cartCanopy, slot, x, y + 2.28, z, yaw, 1.08, 1.0, 1.78, sway * 0.35, sway);
      colour(s, M.cartCanopy, slot, c.canopyCol);
    } else {
      hide(s, M.cartPole, slot * 2);
      hide(s, M.cartPole, slot * 2 + 1);
      hide(s, M.cartCanopy, slot);
    }
    return true;
  }

  function drawDhaba(s, d, slot, project) {
    const M = s.M;
    const p = project(d.z, d.x);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return false;
    contact(s,p,1.9,2.7);
    const yaw = Number(p.yaw) || 0;
    const x = p.x, y = p.y, z = p.z;
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    const rightX = cosY, rightZ = -sinY;

    const topY = d.isCharpoy ? 0.42 : 0.56;
    const topSZ = d.isCharpoy ? 1.0 : 0.56;
    const topSX = d.isCharpoy ? 1.0 : 0.86;
    pose(s, M.dhabaTop, slot, x, y + topY, z, yaw, topSX, 1, topSZ, 0, 0);

    const lx = 0.36 * topSX, lz = 0.72 * topSZ;
    for (let li = 0; li < 4; li++) {
      const sx = li < 2 ? -1 : 1;
      const sz = li % 2 === 0 ? -1 : 1;
      pose(s, M.dhabaLeg, slot * 4 + li, x + rightX * sx * lx + sinY * sz * lz, y + topY * 0.5, z + rightZ * sx * lx + cosY * sz * lz, yaw, 1, topY, 1, 0, 0);
    }

    // Two low stools neatly flanking the table/charpoy.
    for (let si = 0; si < 2; si++) {
      const szOff = si === 0 ? -0.46 : 0.46;
      if (d.isCharpoy) {
        hide(s, M.dhabaStool, slot * 2 + si);
      } else {
        pose(s, M.dhabaStool, slot * 2 + si, x + sinY * szOff, y + 0.18, z + cosY * szOff, yaw, 1, 1, 1, 0, 0);
        colour(s, M.dhabaStool, slot * 2 + si, d.stoolCol);
      }
    }

    // Brass/steel chai kettle resting neatly on top.
    pose(s, M.dhabaKettle, slot, x + rightX * 0.14, y + topY + 0.12, z + rightZ * 0.14, yaw, 1, 1, 1, 0, 0);
    return true;
  }

  function drawBike(s, b, slot, project) {
    const M = s.M;
    const p = project(b.z, b.x);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return false;

    contact(s,p,0.87,2.23);
    const yaw = (Number(p.yaw) || 0) + b.angle;
    const x = p.x, y = p.y, z = p.z;
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    const lean = b.side * 0.09;
    const wheelR = b.isCycle ? 0.30 : 0.27;
    const wScale = b.isCycle ? 1.0 : 0.94;
    const thick = b.isCycle ? 0.45 : 1.0;

    // Front & rear tires grounded cleanly at y + wheelR.
    const wb = b.isCycle ? 0.52 : 0.58;
    for (let wi = 0; wi < 2; wi++) {
      const sz = wi === 0 ? -wb : wb;
      pose(s, M.bikeWheel, slot * 2 + wi, x + sinY * sz, y + wheelR, z + cosY * sz, yaw + HALF_PI, wScale, wScale, thick, 0, lean);
    }

    // Frame / fuel tank + dark seat + front fork + handlebar.
    const bodyY = y + wheelR + (b.isCycle ? 0.26 : 0.24);
    pose(s, M.bikeBody, slot, x, bodyY, z, yaw, b.isCycle ? 0.38 : 1.0, b.isCycle ? 0.55 : 1.0, b.isCycle ? 0.92 : 1.0, 0, lean);
    colour(s, M.bikeBody, slot, b.color);

    pose(s, M.bikeSeat, slot, x - sinY * 0.14, bodyY + (b.isCycle ? 0.22 : 0.18), z - cosY * 0.14, yaw, b.isCycle ? 0.65 : 1.0, b.isCycle ? 0.65 : 1.0, b.isCycle ? 0.45 : 1.0, 0, lean);
    pose(s, M.bikeFork, slot, x + sinY * 0.46, y + wheelR + 0.28, z + cosY * 0.46, yaw, 1, 1, 1, -0.34, lean);
    pose(s, M.bikeBar, slot, x + sinY * 0.36, y + wheelR + 0.60, z + cosY * 0.36, yaw, 1, 1, 1, 0, HALF_PI + lean);
    return true;
  }

  function drawBird(s, b, slot, race, now, dt, project) {
    const M = s.M;
    const player = race.player || {};
    const sec = now * 0.001;
    const speed = Number(player.speed) || 0;
    const relZ = relative(b.homeZ, Number(player.z) || 0, s.length);
    const close = Math.abs(relZ);
    const lateral = Math.abs((b.homeX - (Number(player.x) || 0)) * ROAD_HALF_M);

    // Trigger flock takeoff when player car approaches at speed.
    const fromHorn=s.hornAge<1 && s.hornAge>.12+b.phase*.043 &&
      Math.abs(relative(b.homeZ,s.hornZ,s.length))<41;
    if (fromHorn || (speed > 26 && relZ > -8 && close < 28 && lateral < 13)) {
      b.scared = true;
    } else if (close > 62) {
      b.scared = false;
    }

    const target = b.scared ? 1 : 0;
    const rate = b.scared ? 0.85 : 0.35;
    b.flight += (target - b.flight) * clamp(dt * (b.scared ? 2.4 : 0.9), 0.015, rate * 0.16);
    if (!b.scared && b.flight < 0.02) b.flight = 0;

    const f = b.flight;
    const hop = f < 0.04 ? Math.max(0, Math.sin(sec * 3.8 + b.phase)) * 0.035 : 0;
    const driftZ = f * b.scatterFwd + (f < 0.04 ? Math.sin(sec * 0.6 + b.phase) * 0.35 : 0);
    const driftX = f * b.scatterOut;
    const curZ = wrap(b.homeZ + driftZ, s.length);
    const curX = clamp(Math.abs(b.homeX) + (f < 0.04 ? 0 : driftX), CLAMP_MIN, f < 0.04 ? WALK_MAX : 2.35) * b.side;
    const p = project(curZ, curX);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return false;

    const y = p.y + 0.095 + hop + f * f * b.climbH + Math.sin(sec * 5.2 + b.phase) * 0.14 * f;
    const yaw = (Number(p.yaw) || 0) + (f > 0.05 ? b.side * 0.65 + (b.scatterFwd < 0 ? Math.PI : 0) : b.phase);
    const pitch = f > 0.05 ? -0.22 * (1 - f * 0.5) : (Math.sin(sec * 6.0 + b.phase) * 0.18);
    const flap = f > 0.03 ? Math.sin(sec * b.flapRate + b.phase) * 0.92 : -0.18;

    pose(s, M.birdBody, slot, p.x, y, p.z, yaw, 0.85, 0.78, 1.38, pitch, 0);
    colour(s, M.birdBody, slot, b.color);
    posePivot(s,M.birdHead,slot,p.x,y,p.z,0,.042,.093,yaw,1,1,1,pitch,0);
    colour(s,M.birdHead,slot,b.color);
    posePivot(s,M.birdTail,slot,p.x,y,p.z,0,-.012,-.108,yaw,.56,.13,1.12,pitch,0);
    colour(s,M.birdTail,slot,b.color);

    for (let wi = 0; wi < 2; wi++) {
      const lr = wi === 0 ? -1 : 1;
      posePivot(s, M.birdWing, slot * 2 + wi, p.x, y + 0.02, p.z, lr * 0.13, 0, 0, yaw, 1.15, .10, .56, pitch, lr * flap);
      colour(s, M.birdWing, slot * 2 + wi, b.color);
    }
    return true;
  }

  function update(THREE, scene, race, now, project) {
    if (!THREE || !scene || !race || typeof project !== 'function') return null;
    if (!S || S.THREE !== THREE || S.scene !== scene) {
      if (S && S.group.parent) S.group.parent.remove(S.group);
      S = create(THREE, scene);
      setCounts(S, 0, 0, 0, 0, 0, 0);
      S.lastNow = now || 0;
    }

    const dt = clamp(((now || 0) - (S.lastNow || now || 0)) * 0.001, 0.008, 0.05);
    S.lastNow = now || 0;

    const stage = String((race.stage && race.stage.id) || 'default').toLowerCase();
    const length = Math.max(400, Number(race.track && race.track.length) || Number(race.track && race.track.N) * 2.4 || 2400);
    if (S.seed !== race.seed || S.stage !== stage || S.lots!==race.track.lots || Math.abs(S.length - length) > 1) layout(S, race);

    const playerZ = Number(race.player && race.player.z) || 0;
    let ps = 0, drawn = 0, cs = 0, ds = 0, bs = 0, brs = 0;
    S.playerZ=playerZ;
    S.hornAge=(S.hornAge??2)+dt;
    S.contacts=0;
    S.umbrellas=0;
    S.shinSlot = 0;

    if (window.NFSPeopleModels && window.NFSPeopleModels.beginFrame) {
      window.NFSPeopleModels.beginFrame(scene,race.tier);
    }

    // Sort nearest-first, so the quality-tier anatomical budget belongs to
    // the closest sidewalk walkers. Far people keep inexpensive instances.
    const visPeople=S.visible;
    visPeople.length=0;
    for (const e of S.people) {
      const d=relative(e.z+(e.travel||0),playerZ,length);
      if (d< -32 || d>238) continue;
      e.d=d;
      visPeople.push(e);
    }
    visPeople.sort((a,b)=>Math.abs(a.d)-Math.abs(b.d));
    const far=race.tier==='low'?24:race.tier==='med'?46:67;
    for (let i=0;i<visPeople.length && drawn<PEOPLE_CAP;i++) {
      const e=visPeople[i];
      const allowReal=!e.seated && e.d>=-9 && e.d<=far;
      const result=drawPerson(S,e,ps,race,now,dt,project,allowReal,e.seed);
      if (result) drawn++;
      if (result===true) ps++;
    }
    if (window.NFSPeopleModels && window.NFSPeopleModels.endFrame) {
      window.NFSPeopleModels.endFrame();
    }
    for (let i = 0; i < S.carts.length && cs < CART_CAP; i++) {
      const c = S.carts[i], d = relative(c.z, playerZ, length);
      if (d >= -54 && d <= 290 && drawCart(S, c, cs, now, project)) cs++;
    }
    for (let i = 0; i < S.dhabas.length && ds < DHABA_CAP; i++) {
      const db = S.dhabas[i], d = relative(db.z, playerZ, length);
      if (d >= -52 && d <= 280 && drawDhaba(S, db, ds, project)) ds++;
    }
    for (let i = 0; i < S.bikes.length && bs < BIKE_CAP; i++) {
      const bk = S.bikes[i], d = relative(bk.z, playerZ, length);
      if (d >= -48 && d <= 265 && drawBike(S, bk, bs, project)) bs++;
    }
    for (let i = 0; i < S.birds.length && brs < BIRD_CAP; i++) {
      const br = S.birds[i], d = relative(br.homeZ, playerZ, length);
      if (d >= -36 && d <= 210 && drawBird(S, br, brs, race, now, dt, project)) brs++;
    }

    setCounts(S, ps, cs, ds, bs, brs, S.shinSlot,S.umbrellas);
    commit(S);
    return { people: drawn, carts: cs, dhabas: ds, bikes: bs, birds: brs, group: S.group };
  }

  function reset() {
    if (!S) return;
    S.contacts=0;
    S.stage = '';
    S.hornAge=2;
    S.people.length = S.carts.length = S.dhabas.length = S.bikes.length = S.birds.length = 0;
    setCounts(S, 0, 0, 0, 0, 0, 0);
    commit(S);
  }

  function dispose() {
    if (window.NFSPeopleModels && window.NFSPeopleModels.dispose) {
      window.NFSPeopleModels.dispose();
    }
    if (!S) return;
    if (S.group.parent) S.group.parent.remove(S.group);
    const disposedGeo = new Set(), disposedMat = new Set();
    S.group.traverse(o => {
      if (o.geometry && !disposedGeo.has(o.geometry)) { disposedGeo.add(o.geometry); o.geometry.dispose(); }
      if (o.material && !disposedMat.has(o.material)) { disposedMat.add(o.material); o.material.dispose(); }
    });
    S = null;
  }

  root.StreetLife = { update, reset, dispose, horn };
})(typeof window !== 'undefined' ? window : globalThis);
