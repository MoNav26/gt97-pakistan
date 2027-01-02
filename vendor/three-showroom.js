/* ============================================================================
 * NFS II — PAKISTAN : vendor/three-showroom.js
 * Three.js WebGL PBR 3D Showroom for the Garage turntable.
 * Works offline on file:// alongside vendor/three.min.js (UMD 0.149.0).
 * Falls back cleanly to Canvas 2D NFSArt.drawPreviewCar if WebGL is unavailable.
 * ============================================================================ */
(function () {
  'use strict';

  const STATE = {
    ok: false,
    canvas: null,
    renderer: null,
    scene: null,
    camera: null,
    carGroup: null,
    turntable: null,
    keyLight: null,
    carKey: '',
    autoYaw: 0,
    lastW: 0,
    lastH: 0,
    envTex: null,
    yaw: null,
    lastNow: 0,
    camDist: 0,
    camY: 0,
    carKeyFit: '',
    contact: null,
    contactTex: null,
    floor: null,
    road: null, roadMode: false, roadTexture: null, keyBase: 1.36, wheelRoll: 0,
    studioMode: 'garage',
    monsoon: null,
    modelMetrics: null,
    extraDispose: []
  };

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }
  function wrapPi(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function makeContactTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    const gr = c.createRadialGradient(128, 128, 14, 128, 128, 124);
    gr.addColorStop(0, 'rgba(0,0,0,0.92)');
    gr.addColorStop(0.42, 'rgba(0,0,0,0.56)');
    gr.addColorStop(0.75, 'rgba(0,0,0,0.18)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
    const t = new window.THREE.CanvasTexture(cv);
    t._nfsOwned = true;
    return t;
  }

  function makeStudioFloorTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(256, 256, 18, 256, 256, 256);
    g.addColorStop(0, '#1e283e');
    g.addColorStop(0.32, '#101728');
    g.addColorStop(0.72, '#080d1a');
    g.addColorStop(1, '#04070e');
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    // Concentric brushed turntable rings
    for (const r of [72, 108, 146, 188, 232]) {
      c.strokeStyle = 'rgba(180,205,245,0.08)';
      c.lineWidth = r === 146 ? 2.5 : 1;
      c.beginPath(); c.arc(256, 256, r, 0, Math.PI * 2); c.stroke();
    }
    // Fine brushed metal grain
    for (let i = 0; i < 1600; i++) {
      const a = (i / 1600) * Math.PI * 2;
      const r = 20 + ((i * 73) % 230);
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.06)';
      c.fillRect(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 2, 2);
    }
    const t = new window.THREE.CanvasTexture(cv);
    if ('colorSpace' in t) t.colorSpace = window.THREE.SRGBColorSpace;
    else t.encoding = window.THREE.sRGBEncoding;
    t._nfsOwned = true;
    return t;
  }

  // Lightweight side-view attract road. One textured surface rendered with
  // the same selected car and contact shadow as the garage, no race engine.
  function createAttractRoad(T) {
    const cv=document.createElement('canvas');cv.width=512;cv.height=256;
    const ctx=cv.getContext('2d');ctx.fillStyle='#42464c';ctx.fillRect(0,0,512,256);
    let seed=197;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<9500;i++){
      const g=36+Math.floor(r()*73);ctx.fillStyle='rgba('+g+','+g+','+g+',.38)';
      ctx.fillRect(r()*512,r()*256,1+r()*2,1+r()*1.5);
    }
    ctx.fillStyle='#88877c';ctx.fillRect(0,0,512,7);ctx.fillRect(0,249,512,7);
    ctx.fillStyle='#e5d191';ctx.fillRect(0,15,512,2);ctx.fillRect(0,239,512,2);
    ctx.fillStyle='#e9e7de';ctx.fillRect(0,87,222,3);ctx.fillRect(0,168,222,3);
    const map=new T.CanvasTexture(cv);
    if('colorSpace' in map)map.colorSpace=T.SRGBColorSpace;else map.encoding=T.sRGBEncoding;
    map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;map.repeat.set(18,1);
    map.anisotropy=4;map._nfsOwned=true;
    const road=new T.Mesh(new T.PlaneGeometry(90,12),new T.MeshStandardMaterial({map,roughness:.95,metalness:0}));
    road.rotation.x=-Math.PI/2;road.position.y=-.07;road.receiveShadow=true;
    STATE.roadTexture=map;STATE.road=road;STATE.scene.add(road);
  }
  function makeMonsoonRoadTextures(T) {
    const W = 512, H = 512;
    const diffCv = document.createElement('canvas'); diffCv.width = W; diffCv.height = H;
    const d = diffCv.getContext('2d');
    const puddleCv = document.createElement('canvas'); puddleCv.width = W; puddleCv.height = H;
    const p = puddleCv.getContext('2d');

    d.fillStyle = '#1b1e23'; d.fillRect(0, 0, W, H);
    p.fillStyle = '#101010'; p.fillRect(0, 0, W, H);

    let seed = 1300;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    // Asphalt aggregate grain + subtle dark wear bands
    for (let i = 0; i < 22000; i++) {
      const g = 18 + Math.floor(rand() * 40);
      d.fillStyle = 'rgba(' + g + ',' + (g + 2) + ',' + (g + 5) + ',0.32)';
      d.fillRect(rand() * W, rand() * H, 1 + rand() * 2, 1 + rand() * 2);
    }
    // Subtle weathered road lane paint near edges
    d.fillStyle = 'rgba(182,178,165,0.42)';
    d.fillRect(28, 0, 5, H); d.fillRect(W - 33, 0, 5, H);
    d.fillStyle = 'rgba(170,162,138,0.28)';
    for (let y = 0; y < H; y += 96) d.fillRect(W / 2 - 2, y, 4, 48);

    // Organic high-contrast puddle basins (bright = mirror water, dark = damp matte bitumen)
    const puddles = [
      [W * 0.50, H * 0.52, 128, 175, 0.96],
      [W * 0.34, H * 0.64, 92, 130, 0.88],
      [W * 0.66, H * 0.44, 108, 145, 0.92],
      [W * 0.48, H * 0.24, 118, 92, 0.80],
      [W * 0.54, H * 0.80, 132, 98, 0.86],
      [W * 0.24, H * 0.30, 74, 112, 0.72],
      [W * 0.77, H * 0.70, 82, 116, 0.78]
    ];
    for (const [cx, cy, rx, ry, alpha] of puddles) {
      p.save(); p.translate(cx, cy); p.scale(1, ry / rx);
      const gr = p.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
      gr.addColorStop(0, 'rgba(255,255,255,' + alpha + ')');
      gr.addColorStop(0.55, 'rgba(235,235,235,' + (alpha * 0.82) + ')');
      gr.addColorStop(0.82, 'rgba(120,120,120,' + (alpha * 0.35) + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      p.fillStyle = gr; p.beginPath(); p.arc(0, 0, rx, 0, Math.PI * 2); p.fill();
      p.restore();
      d.save(); d.translate(cx, cy); d.scale(1, ry / rx);
      const gd = d.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
      gd.addColorStop(0, 'rgba(10,13,18,0.46)');
      gd.addColorStop(0.75, 'rgba(10,13,18,0.22)');
      gd.addColorStop(1, 'rgba(10,13,18,0)');
      d.fillStyle = gd; d.beginPath(); d.arc(0, 0, rx, 0, Math.PI * 2); d.fill();
      d.restore();
    }
    // Fine edge mottling so puddle borders break up organically
    for (let i = 0; i < 90; i++) {
      const x = rand() * W, y = rand() * H, r = 8 + rand() * 26;
      const g = p.createRadialGradient(x, y, 0, x, y, r);
      const dark = rand() > 0.45;
      g.addColorStop(0, dark ? 'rgba(12,12,12,0.55)' : 'rgba(240,240,240,0.42)');
      g.addColorStop(1, dark ? 'rgba(12,12,12,0)' : 'rgba(240,240,240,0)');
      p.fillStyle = g; p.beginPath(); p.arc(x, y, r, 0, Math.PI * 2); p.fill();
    }

    const diff = new T.CanvasTexture(diffCv);
    if ('colorSpace' in diff) diff.colorSpace = T.SRGBColorSpace;
    else diff.encoding = T.sRGBEncoding;
    diff.wrapS = diff.wrapT = T.RepeatWrapping;
    diff.anisotropy = 4; diff._nfsOwned = true;
    const puddle = new T.CanvasTexture(puddleCv);
    puddle.wrapS = puddle.wrapT = T.RepeatWrapping;
    puddle.anisotropy = 4; puddle._nfsOwned = true;
    return { diff, puddle };
  }

  function makeHeadSpillTexture(T) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    for (const bx of [82, 174]) {
      const g = c.createRadialGradient(bx, 224, 6, bx, 108, 138);
      g.addColorStop(0, 'rgba(255,232,175,0.62)');
      g.addColorStop(0.32, 'rgba(255,216,148,0.28)');
      g.addColorStop(0.72, 'rgba(195,205,210,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(bx - 18, 250); c.lineTo(bx - 92, 0); c.lineTo(bx + 92, 0); c.lineTo(bx + 18, 250); c.closePath();
      c.fill();
    }
    const t = new T.CanvasTexture(cv);
    if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace;
    else t.encoding = T.sRGBEncoding;
    t._nfsOwned = true;
    return t;
  }

  function ensureMonsoon(T) {
    if (STATE.monsoon) return STATE.monsoon;
    const group = new T.Group();
    const { diff, puddle } = makeMonsoonRoadTextures(T);
    const refRT = new T.WebGLRenderTarget(512, 256, {
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      format: T.RGBAFormat
    });
    const refCam = new T.PerspectiveCamera(32, 16 / 9, 0.1, 60);
    const refVP = new T.Matrix4();

    const roadMat = new T.ShaderMaterial({
      uniforms: {
        tDiff: { value: diff },
        tPuddle: { value: puddle },
        tReflect: { value: refRT.texture },
        uReflectVP: { value: refVP },
        uCamPos: { value: new T.Vector3() },
        uTime: { value: 0 },
        uWet: { value: 1 },
        uFogColor: { value: new T.Color(0x16202c) },
        uRefValid: { value: 0 }
      },
      vertexShader: [
        'uniform mat4 uReflectVP;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPos;',
        'varying vec4 vRefClip;',
        'void main() {',
        '  vUv = uv;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vRefClip = uReflectVP * wp;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        '#ifdef GL_FRAGMENT_PRECISION_HIGH',
        'precision highp float;',
        '#else',
        'precision mediump float;',
        '#endif',
        'uniform sampler2D tDiff, tPuddle, tReflect;',
        'uniform vec3 uCamPos, uFogColor;',
        'uniform float uTime, uWet, uRefValid;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPos;',
        'varying vec4 vRefClip;',
        'void main() {',
        '  vec2 uv = vWorldPos.xz * 0.11 + vec2(0.5);',
        '  vec3 base = texture2D(tDiff, uv).rgb;',
        '  float pMask = texture2D(tPuddle, vWorldPos.xz * 0.11 + vec2(0.5)).r;',
        '  float puddle = smoothstep(0.26, 0.72, pMask) * uWet;',
        '  float dist = length(vWorldPos.xz - uCamPos.xz);',
        '  vec3 V = normalize(uCamPos - vWorldPos);',
        '  float fresnel = mix(0.24, 0.94, pow(1.0 - max(V.y, 0.0), 3.0));',
        '  vec3 col = base * mix(1.18, 0.46, puddle);',
        '  if (uRefValid > 0.5 && puddle > 0.02) {',
        '    vec2 rUv = (vRefClip.xy / max(0.0001, vRefClip.w)) * 0.5 + 0.5;',
        '    float ripple = sin(vWorldPos.x * 9.0 + uTime * 3.1) * cos(vWorldPos.z * 11.0 - uTime * 2.4) * 0.0022 * uWet;',
        '    rUv = clamp(rUv + vec2(ripple, ripple * 0.6), vec2(0.004), vec2(0.996));',
        '    vec3 refl = texture2D(tReflect, rUv).rgb;',
        '    float rEdge = 1.0 - smoothstep(0.36, 0.50, max(abs(rUv.x - 0.5), abs(rUv.y - 0.5)));',
        '    col = mix(col, refl * 0.96, puddle * fresnel * rEdge * 0.90);',
        '  }',
        '  float dampSheen = pow(max(dot(reflect(-normalize(vec3(0.35, 0.8, 0.45)), vec3(0.0, 1.0, 0.0)), V), 0.0), mix(14.0, 52.0, puddle));',
        '  col += vec3(0.30, 0.38, 0.48) * dampSheen * (0.22 + 0.44 * puddle) * uWet;',
        '  float fog = smoothstep(5.5, 29.0, dist);',
        '  col = mix(col, uFogColor, fog);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    const roadMesh = new T.Mesh(new T.PlaneGeometry(60, 60), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.y = -0.002;
    group.add(roadMesh);

    const spillTex = makeHeadSpillTexture(T);
    const spillMat = new T.MeshBasicMaterial({
      map: spillTex, transparent: true, opacity: 0.72,
      blending: T.AdditiveBlending, depthWrite: false
    });
    const headSpill = new T.Mesh(new T.PlaneGeometry(4.4, 6.2), spillMat);
    headSpill.rotation.x = -Math.PI / 2;
    headSpill.position.y = 0.003;
    group.add(headSpill);

    // Dusk rain dome with moody tree-line horizon silhouette
    const domeMat = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  float h = clamp(vDir.y, -0.15, 1.0);',
        '  vec3 low = vec3(0.085, 0.125, 0.172);',
        '  vec3 mid = vec3(0.062, 0.098, 0.145);',
        '  vec3 top = vec3(0.025, 0.042, 0.072);',
        '  vec3 sky = mix(low, mid, smoothstep(0.0, 0.28, max(0.0, h)));',
        '  sky = mix(sky, top, smoothstep(0.22, 0.85, max(0.0, h)));',
        '  float az = atan(vDir.x, vDir.z);',
        '  float ridge = 0.06 + 0.055 * sin(az * 5.0 + 0.7) + 0.032 * sin(az * 13.0) + 0.02 * cos(az * 27.0);',
        '  float treeline = 1.0 - smoothstep(ridge - 0.015, ridge + 0.03, h);',
        '  sky = mix(sky, vec3(0.022, 0.032, 0.044), treeline * 0.85);',
        '  float mist = exp(-abs(h - 0.02) * 14.0) * 0.22;',
        '  sky += vec3(0.18, 0.25, 0.34) * mist;',
        '  gl_FragColor = vec4(sky, 1.0);',
        '}'
      ].join('\n')
    });
    const dome = new T.Mesh(new T.SphereGeometry(42, 28, 16), domeMat);
    group.add(dome);

    // Subtle slanted dusk rain streaks
    const rainCount = 140;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeed = new Float32Array(rainCount * 4);
    let rs = 9713;
    const rrand = () => ((rs = Math.imul(rs, 1664525) + 1013904223 >>> 0) / 4294967296);
    for (let i = 0; i < rainCount; i++) {
      rainSeed[i * 4] = (rrand() - 0.5) * 16;
      rainSeed[i * 4 + 1] = rrand() * 7.5;
      rainSeed[i * 4 + 2] = (rrand() - 0.5) * 16;
      rainSeed[i * 4 + 3] = 0.7 + rrand() * 0.9;
    }
    const rainGeo = new T.BufferGeometry();
    rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
    const rainMat = new T.LineBasicMaterial({ color: 0xcbe0f8, transparent: true, opacity: 0.38, depthWrite: false });
    const rainLines = new T.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    group.add(rainLines);

    group.visible = false;
    STATE.scene.add(group);
    STATE.monsoon = {
      group, roadMesh, roadMat, diff, puddle, headSpill, spillTex, spillMat,
      dome, domeMat, rainLines, rainGeo, rainMat, rainPos, rainSeed, rainCount,
      refRT, refCam, refVP
    };
    return STATE.monsoon;
  }

  function advanceShowroomRain(m, t, still) {
    if (!m) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    m.rainLines.visible = !still && !reduced;
    if (!m.rainLines.visible) return;
    const pos = m.rainPos, seed = m.rainSeed;
    for (let i = 0; i < m.rainCount; i++) {
      const bx = seed[i * 4], by = seed[i * 4 + 1], bz = seed[i * 4 + 2], sp = seed[i * 4 + 3];
      const y = 7.5 - ((by + t * 9.5 * sp) % 7.5);
      const x = bx - (7.5 - y) * 0.14;
      const o = i * 6;
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = bz;
      pos[o + 3] = x + 0.06; pos[o + 4] = y + 0.48; pos[o + 5] = bz;
    }
    m.rainGeo.attributes.position.needsUpdate = true;
  }

  function renderMonsoonReflection(m, renderer, scene, camera, carGroup, aim, yaw, mm, t, wet) {
    const cam = camera, rCam = m.refCam;
    rCam.fov = cam.fov;
    rCam.aspect = cam.aspect;
    rCam.near = cam.near;
    rCam.far = cam.far;
    rCam.position.set(cam.position.x, -cam.position.y, cam.position.z);
    rCam.up.set(0, 1, 0);
    rCam.lookAt(0, -aim, 0);
    rCam.updateMatrixWorld(true);
    rCam.updateProjectionMatrix();
    m.refVP.multiplyMatrices(rCam.projectionMatrix, rCam.matrixWorldInverse);
    m.roadMat.uniforms.uCamPos.value.copy(cam.position);
    m.roadMat.uniforms.uTime.value = t;
    m.roadMat.uniforms.uWet.value = wet;
    m.roadMat.uniforms.uRefValid.value = 1;

    if (m.headSpill) {
      const halfL = (mm?.length || 4.1) * 0.5;
      const f = halfL + 2.55;
      m.headSpill.position.set(Math.sin(yaw) * f, 0.004, Math.cos(yaw) * f);
      m.headSpill.rotation.z = yaw;
      m.headSpill.visible = wet > 0.25;
    }

    const prevRT = renderer.getRenderTarget();
    const prevAuto = renderer.shadowMap.autoUpdate;
    const prevRoad = m.roadMesh.visible;
    const prevSpill = m.headSpill.visible;
    const prevRain = m.rainLines.visible;
    const prevContact = STATE.contact ? STATE.contact.visible : false;
    try {
      renderer.shadowMap.autoUpdate = false;
      m.roadMesh.visible = false;
      m.headSpill.visible = false;
      m.rainLines.visible = false;
      if (STATE.contact) STATE.contact.visible = false;
      renderer.setRenderTarget(m.refRT);
      renderer.clear();
      renderer.render(scene, rCam);
    } finally {
      m.roadMesh.visible = prevRoad;
      m.headSpill.visible = prevSpill;
      m.rainLines.visible = prevRain;
      if (STATE.contact) STATE.contact.visible = prevContact;
      renderer.shadowMap.autoUpdate = prevAuto;
      renderer.setRenderTarget(prevRT);
    }
  }

  function configureRoad(opts) {
    const mode = opts.studio === 'monsoon' ? 'monsoon' : (opts.studio === 'road' ? 'road' : 'garage');
    const road = mode === 'road';
    const light = road ? Math.max(.12, Math.min(1, opts.daylight ?? 1)) : 1;
    const wetAttract = road && light < 0.72;
    const useMonsoon = mode === 'monsoon' || wetAttract;
    const changing = mode !== STATE.studioMode || (road && useMonsoon !== !!STATE.monsoon?.group?.visible);

    if (road && !useMonsoon && !STATE.road) createAttractRoad(window.THREE);
    if (useMonsoon) ensureMonsoon(window.THREE);
    if (STATE.road) STATE.road.visible = road && !useMonsoon;
    if (STATE.monsoon) STATE.monsoon.group.visible = useMonsoon;
    if (STATE.floor) STATE.floor.visible = mode === 'garage';
    if (STATE.turntable) STATE.turntable.visible = mode === 'garage';

    if (changing) {
      STATE.studioMode = mode;
      STATE.roadMode = road;
      STATE.camDist = 0;
      if (mode !== 'garage') STATE.yaw = null;
      STATE.lastDrawKey = '';
      if (!road) for (const w of STATE.carGroup?.userData?.wheels || []) w.rotation.x = 0;
    }

    if (mode === 'monsoon') {
      STATE.renderer.toneMappingExposure = 0.94;
      STATE.keyLight.intensity = STATE.keyBase * 0.72;
      STATE.keyLight.color.set(0xd2e0f0);
      STATE.scene.background = null;
    } else if (road) {
      STATE.renderer.toneMappingExposure = wetAttract ? 0.62 + light * 0.44 : 0.50 + light * 0.52;
      STATE.keyLight.intensity = STATE.keyBase * (0.25 + 0.75 * light);
      STATE.keyLight.color.set(light < 0.45 ? 0xc4d7ff : light < 0.75 ? 0xffba76 : 0xfff0d8);
      if (STATE.roadTexture) STATE.roadTexture.offset.x = (opts.t || 0) * 2.15;
      if (STATE.road) STATE.road.material.color.setScalar(0.22 + 0.78 * light);
    } else {
      STATE.renderer.toneMappingExposure = 1.02;
      STATE.keyLight.intensity = STATE.keyBase;
      STATE.keyLight.color.set(0xfff0d8);
    }
    STATE.renderer.shadowMap.autoUpdate = !road;
    if (changing) STATE.renderer.shadowMap.needsUpdate = true;
    return { road, mode, useMonsoon, wet: mode === 'monsoon' ? 1.0 : (wetAttract ? Math.max(0.35, 1.0 - light * 0.9) : 0) };
  }

  let _canThree = null;
  function canUseThree() {
    if (!window.THREE) return false;
    if (_canThree !== null) return _canThree;
    try {
      const test = document.createElement('canvas');
      const gl = test.getContext('webgl2', { failIfMajorPerformanceCaveat: false })
              || test.getContext('webgl', { failIfMajorPerformanceCaveat: false })
              || test.getContext('experimental-webgl');
      if (gl) {
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
        _canThree = true;
        return true;
      }
    } catch (e) {}
    _canThree = false;
    return false;
  }

  function makeStudioEnv(renderer) {
    // Procedural studio softbox PMREM environment so metallic paint catches highlights with zero external HDRIs
    const THREE = window.THREE;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b1022);

    const addStrip = (x, y, z, sx, sy, color, rx, ry) => {
      const mat = new THREE.MeshBasicMaterial({ color });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx || 0, ry || 0, 0);
      envScene.add(m);
    };
    // Neutral daylight studio overhead softboxes so paint hues (esp. crimson) stay true, with subtle warm back rim
    addStrip(0, 9.5, 0, 18, 6, 0xe8ecf4, Math.PI / 2, 0);
    addStrip(0, 5.5, 11, 16, 3.0, 0xeff2f7, 0.35, Math.PI);
    addStrip(-11, 3.8, 0, 14, 2.8, 0xb8cce4, 0, Math.PI / 2);
    addStrip(11, 3.8, 0, 14, 2.8, 0xe2e7f0, 0, -Math.PI / 2);
    addStrip(0, 2.0, -11, 14, 2.0, 0xf2d1a0, 0, 0);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  }

  function ensureInit(hostEl) {
    if (STATE.ok && STATE.canvas) {
      if (hostEl && STATE.canvas.parentElement !== hostEl) {
        hostEl.appendChild(STATE.canvas);
        STATE.lastW = 0; STATE.lastH = 0;
        STATE.camDist = 0;
      }
      return true;
    }
    if (!canUseThree() || !hostEl) return false;
    const THREE = window.THREE;

    try {
      const canvas = document.createElement('canvas');
      canvas.id = 'threeShowroomCanvas';
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:2;';
      hostEl.appendChild(canvas);

      const isMob = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMob,
        alpha: true,
        powerPreference: isMob ? 'default' : 'high-performance',
        failIfMajorPerformanceCaveat: false
      });
      const maxW = (window.innerHeight > window.innerWidth) ? 1080 : 1920;
      const maxH = (window.innerHeight > window.innerWidth) ? 1920 : 1080;
      const w0 = Math.max(1, hostEl.clientWidth || 640);
      const h0 = Math.max(1, hostEl.clientHeight || 360);
      const fit1080 = Math.min(maxW / w0, maxH / h0);
      renderer.setPixelRatio(Math.floor(Math.min(window.devicePixelRatio || 1, fit1080, isMob ? 1.5 : 2) * 1000) / 1000);
      if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
      else renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      if (renderer.physicallyCorrectLights !== undefined) renderer.physicallyCorrectLights = false;

      const scene = new THREE.Scene();
      const envTex = makeStudioEnv(renderer);
      scene.environment = envTex;

      // A physical studio floor keeps every model grounded, including the
      // larger 4x4s and vans that otherwise float over the CSS backdrop.
      const floorTex = makeStudioFloorTexture();
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(18, 96),
        new THREE.MeshStandardMaterial({ map: floorTex, color: 0xffffff, metalness: 0.72, roughness: 0.28 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.085;
      floor.receiveShadow = true;
      scene.add(floor);

      const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 60);
      camera.position.set(0, 1.55, 7.2);
      camera.lookAt(0, 0.62, 0);

      // Balanced studio lighting rig with neutral key so crimson stays true red
      scene.add(new THREE.HemisphereLight(0xf2f4f8, 0x242020, 0.82));

      const key = new THREE.DirectionalLight(0xfff0d8, 1.36);
      key.position.set(5.5, 8.5, 6.0);
      key.castShadow = true;
      key.shadow.mapSize.set(isMob ? 1024 : 2048, isMob ? 1024 : 2048);
      if (key.shadow.radius !== undefined) key.shadow.radius = 3;
      key.shadow.normalBias = 0.02;
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 25;
      key.shadow.camera.left = -4.2;
      key.shadow.camera.right = 4.2;
      key.shadow.camera.top = 4.2;
      key.shadow.camera.bottom = -4.2;
      key.shadow.bias = -0.0004;
      scene.add(key);

      const rim = new THREE.DirectionalLight(0xa8c8eb, 0.88);
      rim.position.set(-6.0, 4.2, -5.5);
      scene.add(rim);

      // Low frontal fill so grille/headlamp detail reads in the 3/4 view
      const frontFill = new THREE.DirectionalLight(0xdfe8ff, 0.30);
      frontFill.position.set(-2.5, 1.6, 7.0);
      scene.add(frontFill);

      const warmFill = new THREE.DirectionalLight(0xffd9a8, 0.22);
      warmFill.position.set(4.8, 2.0, -5.0);
      scene.add(warmFill);

      // Side softbox directional fills (replaces dead RectAreaLights without RectAreaLightUniformsLib!)
      const leftSoft = new THREE.DirectionalLight(0xb9d8ff, 0.44);
      leftSoft.position.set(-5.0, 2.8, 2.2);
      scene.add(leftSoft);
      const rightSoft = new THREE.DirectionalLight(0xffd6a6, 0.56);
      rightSoft.position.set(4.6, 2.4, -2.4);
      scene.add(rightSoft);
      if (window.GTGeospatial) {
        for (const light of scene.children) if (light.isLight) light.intensity *= 2.65;
      }

      // Turntable disc with sodium ring (linearized to match sRGBEncoding output)
      const turntable = new THREE.Group();
      const baseCol = new THREE.Color(0x0b1020);
      if (baseCol.convertSRGBToLinear) baseCol.convertSRGBToLinear();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(2.75, 2.9, 0.08, 64),
        new THREE.MeshStandardMaterial({ color: baseCol, metalness: 0.55, roughness: 0.34 })
      );
      base.position.y = -0.04;
      base.receiveShadow = true;
      turntable.add(base);

      const ringCol = new THREE.Color(0xffa43d);
      if (ringCol.convertSRGBToLinear) ringCol.convertSRGBToLinear();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.58, 2.66, 72),
        new THREE.MeshBasicMaterial({ color: ringCol, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.004;
      turntable.add(ring);

      const innerCol = new THREE.Color(0xffc87a);
      if (innerCol.convertSRGBToLinear) innerCol.convertSRGBToLinear();
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 1.78, 72),
        new THREE.MeshBasicMaterial({ color: innerCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.003;
      turntable.add(innerRing);

      // Soft contact shadow blob (follows the car, sized per model)
      const contactTex = makeContactTexture();
      const contact = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.85, depthWrite: false })
      );
      contact.rotation.x = -Math.PI / 2;
      contact.position.y = 0.006;
      scene.add(contact);
      STATE.contact = contact;
      STATE.contactTex = contactTex;
      STATE.floor = floor;

      scene.add(turntable);

      STATE.ok = true;
      STATE.canvas = canvas;
      STATE.renderer = renderer;
      STATE.scene = scene;
      STATE.camera = camera;
      STATE.turntable = turntable;
      STATE.keyLight = key; STATE.keyBase=key.intensity;
      STATE.envTex = envTex;
      return true;
    } catch (err) {
      console.warn('[NFSThreeShowroom] WebGL init failed, falling back to 2D:', err);
      STATE.ok = false;
      return false;
    }
  }

  function disposeGroup(g) {
    if (!g) return;
    g.traverse(obj => {
      const geoShared = obj.geometry && (obj.geometry._nfsShared || (obj.geometry.userData && obj.geometry.userData._nfsShared));
      if (obj.geometry && !geoShared) obj.geometry.dispose();
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) {
          const matShared = m && (m._nfsShared || (m.userData && m.userData._nfsShared));
          if (m && !matShared) m.dispose();
        }
      }
    });
  }

  function addBox(parent, w, h, d, x, y, z, mat, cast) {
    const m = new THREE.Mesh(new window.THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (cast !== false) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m);
    return m;
  }

  function buildCar(car, colorHex) {
    const THREE = window.THREE;
    const cfg = (window.NFSCar2D && window.NFSCar2D.cfg) ? window.NFSCar2D.cfg(car) : {};
    const dims = car.dims || [4.1, 1.66, 1.38];
    const L = dims[0], W = dims[1], H = dims[2];
    const bodyType = car.body || 'sedan';
    const isBig = bodyType === 'suv' || bodyType === 'jeep';
    const isVan = bodyType === 'van';
    const isPickup = bodyType === 'pickup';
    const isHatch = bodyType === 'hatch';

    const paintCol = new THREE.Color(colorHex || (car.colors && car.colors[0]) || '#d8d4c8');
    if (paintCol.convertSRGBToLinear) paintCol.convertSRGBToLinear();
    const paintMat = new THREE.MeshStandardMaterial({ color: paintCol, metalness: 0.46, roughness: 0.24 });
    const paintDarkMat = new THREE.MeshStandardMaterial({ color: paintCol.clone().multiplyScalar(0.55), metalness: 0.4, roughness: 0.36 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1624, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x16181e, metalness: 0.25, roughness: 0.65 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce3ea, metalness: 0.95, roughness: 0.14 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x121316, metalness: 0.05, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: cfg.wheels === 'steel' ? 0x9aa2ab : 0xcad2dc, metalness: 0.88, roughness: 0.22 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe0a8, emissiveIntensity: 0.9, roughness: 0.15 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xffa42e, emissive: 0xff8010, emissiveIntensity: 0.45, roughness: 0.25 });
    const brakeMat = new THREE.MeshStandardMaterial({ color: 0xc92020, emissive: 0xff2620, emissiveIntensity: 0.72, roughness: 0.2 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xebe6d6, roughness: 0.75 });

    const bumpKind = cfg.bumpers || 'body';
    const bumperMat = bumpKind === 'chrome' ? chromeMat : bumpKind === 'black' ? trimMat : paintDarkMat;

    const g = new THREE.Group();
    const wr = Math.min(isBig ? 0.39 : 0.32, Math.max(0.24, H * (cfg.wr || 0.20)));
    const clearance = isBig ? wr * 0.65 : isVan ? wr * 0.55 : wr * 0.48;
    const beltY = isBig ? H * 0.60 : isVan ? H * 0.60 : H * (cfg.belt || 0.55);
    const bodyH = Math.max(0.32, beltY - clearance);
    const bodyCenterY = clearance + bodyH / 2;

    // Main lower chassis
    addBox(g, W, bodyH, L, 0, bodyCenterY, 0, paintMat);
    // Lower dark rocker skirt
    addBox(g, W * 0.985, 0.08, L * 0.86, 0, clearance + 0.02, 0, trimMat);
    // Subtle side crease trim
    for (const sx of [-1, 1]) {
      addBox(g, 0.018, 0.032, L * 0.82, sx * (W / 2 + 0.005), clearance + bodyH * 0.52, 0, cfg.trim === 'chrome' ? chromeMat : trimMat);
    }

    // Greenhouse / cabin profile per body type
    const cabH = Math.max(0.34, H - beltY);
    const cabW = W * (isVan ? 0.93 : isBig ? 0.91 : 0.86);
    const cabZ0 = isVan ? -L * 0.45 : isHatch ? -L * 0.41 : isBig ? -L * 0.44 : isPickup ? -L * 0.06 : -L * 0.30;
    const cabZ1 = isVan ? L * 0.44 : isPickup ? L * 0.22 : L * 0.21;
    const cabLen = cabZ1 - cabZ0;
    const cabCz = (cabZ0 + cabZ1) / 2;

    // Roof + cabin shell using extruded side profile for authentic raked A/C pillars!
    const shape = new THREE.Shape();
    const rF = isVan ? L * 0.38 : isPickup ? L * 0.16 : L * 0.13;
    const rR = isVan ? -L * 0.44 : isHatch ? -L * 0.33 : isBig ? -L * 0.41 : isPickup ? -L * 0.04 : -L * 0.21;
    const bF = isVan ? L * 0.46 : isPickup ? L * 0.29 : L * 0.29;
    const bR = isVan ? -L * 0.47 : isHatch ? -L * 0.44 : isBig ? -L * 0.46 : isPickup ? -L * 0.06 : -L * 0.34;
    shape.moveTo(bR, beltY - 0.02);
    shape.lineTo(rR, H);
    shape.lineTo(rF, H);
    shape.lineTo(bF, beltY - 0.02);
    shape.closePath();

    const cabGeo = new THREE.ExtrudeGeometry(shape, { depth: cabW, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
    cabGeo.translate(0, 0, -cabW / 2);
    cabGeo.rotateY(-Math.PI / 2);
    const cabMesh = new THREE.Mesh(cabGeo, paintMat);
    cabMesh.castShadow = true;
    cabMesh.receiveShadow = true;
    g.add(cabMesh);

    // Side windows (inset flush slightly proud of cabin shell)
    const sideGlass = new THREE.Shape();
    sideGlass.moveTo(bR + 0.05, beltY + 0.03);
    sideGlass.lineTo(rR + 0.04, H - 0.055);
    sideGlass.lineTo(rF - 0.04, H - 0.055);
    sideGlass.lineTo(bF - 0.06, beltY + 0.03);
    sideGlass.closePath();
    const sgGeo = new THREE.ExtrudeGeometry(sideGlass, { depth: cabW + 0.052, bevelEnabled: false });
    sgGeo.translate(0, 0, -(cabW + 0.052) / 2);
    sgGeo.rotateY(-Math.PI / 2);
    g.add(new THREE.Mesh(sgGeo, glassMat));

    // B-pillars + dark window sill trim
    if (!isPickup) {
      const bz = (cabZ0 + cabZ1) / 2;
      addBox(g, cabW + 0.062, cabH * 0.88, 0.055, 0, beltY + cabH * 0.44, bz, trimMat, false);
    }

    // Windscreen & rear glass planes (front slopes back toward roof, rear slopes forward toward roof)
    const winW = cabW * 0.88;
    const fAng = Math.atan2(bF - rF, cabH);
    const fLen = Math.hypot(bF - rF, cabH) * 0.9;
    const fWin = addBox(g, winW, fLen, 0.025, 0, beltY + cabH * 0.49, (bF + rF) / 2 + 0.012, glassMat, false);
    fWin.rotation.x = -fAng;

    const rAng = Math.atan2(rR - bR, cabH);
    const rLen = Math.hypot(rR - bR, cabH) * 0.88;
    const rWin = addBox(g, winW * 0.96, rLen, 0.025, 0, beltY + cabH * 0.49, (bR + rR) / 2 - 0.012, glassMat, false);
    rWin.rotation.x = rAng;

    // Pickup open bed (Hilux)
    if (isPickup) {
      const bedLen = L * 0.44;
      const bedZ = -L / 2 + bedLen / 2;
      addBox(g, W * 0.86, 0.04, bedLen - 0.08, 0, beltY + 0.015, bedZ, trimMat);
      for (const sx of [-1, 1]) {
        addBox(g, 0.08, 0.14, bedLen, sx * (W / 2 - 0.04), beltY + 0.06, bedZ, paintMat);
      }
      addBox(g, W, 0.14, 0.08, 0, beltY + 0.06, -L / 2 + 0.04, paintMat);
    }

    // Roof rails (Pajero)
    if (car.id === 'pajero') {
      for (const sx of [-1, 1]) {
        addBox(g, 0.045, 0.055, cabLen * 0.72, sx * cabW * 0.38, H + 0.03, cabCz, trimMat);
      }
    }

    // Front & rear bumpers
    const bumpY = clearance + 0.09;
    addBox(g, W * 1.02, 0.14, 0.16, 0, bumpY, L / 2 + 0.03, bumperMat);
    addBox(g, W * 1.02, 0.14, 0.16, 0, bumpY, -L / 2 - 0.03, bumperMat);
    if (car.id === 'pajero') {
      // Bull bar
      addBox(g, W * 0.94, 0.07, 0.08, 0, bumpY + 0.16, L / 2 + 0.10, chromeMat);
      for (const sx of [-1, 1]) addBox(g, 0.05, 0.28, 0.08, sx * W * 0.28, bumpY + 0.10, L / 2 + 0.10, chromeMat);
    }

    // Front face identity (symmetric left + right!)
    const fz = L / 2 + 0.008;
    const hy = clearance + bodyH * 0.62;
    if (car.id === 'merc70' || car.id === 'w123') {
      // Tall chrome Mercedes radiator grille + standing emblem + round/rect lamps
      addBox(g, W * 0.30, 0.24, 0.03, 0, hy + 0.03, fz + 0.005, chromeMat, false);
      addBox(g, W * 0.26, 0.20, 0.034, 0, hy + 0.03, fz + 0.008, trimMat, false);
      for (let i = -2; i <= 2; i++) addBox(g, 0.012, 0.20, 0.038, i * W * 0.046, hy + 0.03, fz + 0.01, chromeMat, false);
      const star = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 18), chromeMat);
      star.position.set(0, hy + 0.19, fz - 0.02); g.add(star);
      for (const sx of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.036, 18), lampMat);
        lens.rotation.x = Math.PI / 2; lens.position.set(sx * W * 0.35, hy + 0.01, fz + 0.005); g.add(lens);
        addBox(g, W * 0.06, 0.08, 0.028, sx * W * 0.44, hy, fz + 0.004, amberMat, false);
      }
    } else {
      // Modern rectangular headlamps + grille + amber corners
      addBox(g, W * 0.36, 0.12, 0.026, 0, hy - 0.01, fz + 0.002, trimMat, false);
      addBox(g, W * 0.34, 0.022, 0.032, 0, hy, fz + 0.006, chromeMat, false);

      for (const sx of [-1, 1]) {
        addBox(g, W * 0.22, 0.115, 0.026, sx * W * 0.32, hy, fz, trimMat, false);
        addBox(g, W * 0.19, 0.088, 0.032, sx * W * 0.32, hy, fz + 0.005, lampMat, false);
        addBox(g, W * 0.058, 0.085, 0.032, sx * W * 0.45, hy, fz + 0.005, amberMat, false);
      }
    }
    // Front plate
    addBox(g, W * 0.26, 0.085, 0.025, 0, bumpY + 0.01, L / 2 + 0.11, plateMat, false);

    // Rear face identity (symmetric left + right!)
    const rz = -L / 2 - 0.008;
    const ry = clearance + bodyH * (isBig || isVan ? 0.60 : 0.64);
    if (car.id === 'audi100') {
      // Full-width red rear light bar
      addBox(g, W * 0.90, 0.12, 0.026, 0, ry, rz, trimMat, false);
      addBox(g, W * 0.87, 0.09, 0.032, 0, ry, rz - 0.006, brakeMat, false);
    } else {
      const lw = isBig || isVan || isPickup ? W * 0.14 : W * 0.22;
      const lh = isBig || isVan ? 0.20 : 0.105;
      for (const sx of [-1, 1]) {
        addBox(g, lw + 0.024, lh + 0.022, 0.026, sx * W * 0.35, ry, rz, trimMat, false);
        addBox(g, lw, lh * 0.72, 0.032, sx * W * 0.35, ry + lh * 0.12, rz - 0.006, brakeMat, false);
        addBox(g, lw, lh * 0.24, 0.032, sx * W * 0.35, ry - lh * 0.34, rz - 0.006, amberMat, false);
      }
    }
    // Rear plate & exhaust
    if (car.id === 'pajero') {
      // Spare tire mounted on tailgate
      const spTire = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.92, wr * 0.92, 0.22, 24), rubberMat);
      spTire.rotation.x = Math.PI / 2; spTire.position.set(0, ry + 0.04, rz - 0.11); spTire.castShadow = true; g.add(spTire);
      const spRim = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.56, wr * 0.56, 0.24, 18), rimMat);
      spRim.rotation.x = Math.PI / 2; spRim.position.set(0, ry + 0.04, rz - 0.115); g.add(spRim);
    } else {
      addBox(g, W * 0.28, 0.09, 0.025, 0, ry - 0.12, rz - 0.005, plateMat, false);
    }
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 12), chromeMat);
    exh.rotation.x = Math.PI / 2; exh.position.set(W * 0.30, bumpY - 0.08, -L / 2 - 0.07); g.add(exh);

    // Side mirrors
    for (const sx of [-1, 1]) {
      addBox(g, 0.11, 0.075, 0.08, sx * (W / 2 + 0.06), beltY + 0.09, bF - 0.14, paintMat);
    }

    // 4 wheels seated exactly at y = 0 inside wheel arches
    const axF = L * (cfg.axF || 0.31);
    const axR = L * (cfg.axR || -0.31);
    const trackW = W / 2 - 0.08;
    const tireGeo = new THREE.CylinderGeometry(wr, wr, 0.21, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, 0.225, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(wr * 0.22, wr * 0.22, 0.24, 12);
    hubGeo.rotateZ(Math.PI / 2);

    for (const sx of [-1, 1]) {
      for (const zz of [axF, axR]) {
        const w = new THREE.Mesh(tireGeo, rubberMat);
        w.position.set(sx * trackW, wr, zz); w.castShadow = true; g.add(w);
        const rm = new THREE.Mesh(rimGeo, rimMat);
        rm.position.set(sx * trackW, wr, zz); g.add(rm);
        const hb = new THREE.Mesh(hubGeo, chromeMat);
        hb.position.set(sx * trackW, wr, zz); g.add(hb);
      }
    }

    // Subtle sport lip spoiler on Lancer / Civic 96 / E30
    if (car.id === 'civic96') {
      addBox(g, W * 0.88, 0.045, 0.12, 0, beltY + 0.055, -L / 2 + 0.12, paintMat);
    }

    return g;
  }

  function render(hostEl, car, colorHex, opts) {
    if (!ensureInit(hostEl)) return false;
    opts = opts || {};
    const viewCfg = configureRoad(opts);
    const road = viewCfg.road;
    const useMonsoon = viewCfg.useMonsoon;

    const w = Math.max(1, hostEl.clientWidth || 640);
    const h = Math.max(1, hostEl.clientHeight || 360);
    if (w !== STATE.lastW || h !== STATE.lastH) {
      STATE.lastW = w; STATE.lastH = h;
      const isMobR = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const fit1080R = Math.min((h > w ? 1080 : 1920) / w, (h > w ? 1920 : 1080) / h);
      STATE.renderer.setPixelRatio(Math.floor(Math.min(window.devicePixelRatio || 1, fit1080R, isMobR ? 1.5 : 2) * 1000) / 1000);
      STATE.renderer.setSize(w, h, false);
      STATE.camera.aspect = w / h;
      STATE.camera.updateProjectionMatrix();
    }

    const cm = window.NFSCarModels;
    const hasExt = cm && cm.hasExternalModel && cm.hasExternalModel(car.id);
    if (cm && !hasExt && cm.loadExternalModel && window.location && window.location.protocol !== 'file:') {
      // Trigger async GLB fetch and keep the turntable sleek/empty (no boxy fallback flash!)
      cm.loadExternalModel(car.id);
      if (cm.isLoading(car.id)) {
        if (STATE.carGroup) {
          STATE.scene.remove(STATE.carGroup);
          disposeGroup(STATE.carGroup);
          STATE.carGroup = null;
          STATE.carKey = '';
        }
        if (STATE.contact) STATE.contact.visible = false;
        const tWait = nowMs();
        const dtW = STATE.lastNow ? Math.min(0.1, Math.max(0.001, (tWait - STATE.lastNow) / 1000)) : 0.016;
        STATE.lastNow = tWait;
        if (STATE.turntable) STATE.turntable.rotation.y += dtW * 0.45;
        STATE.canvas.style.display = 'block';
        STATE.renderer.render(STATE.scene, STATE.camera);
        return true;
      }
    }
    if (STATE.contact) STATE.contact.visible = true;

    const mVer = (cm && cm.getModelVersion) ? cm.getModelVersion(car.id) : 0;
    const l=opts.livery||{};
    const key = (car.id || '') + '|' + (colorHex || '') + '|v' + mVer+'|'+(cm?.appearanceKey?.(l)||[l.bodyFinish,l.rimColor,l.rimFinish].join('/'));
    if (key !== STATE.carKey) {
      if (STATE.carGroup) {
        STATE.scene.remove(STATE.carGroup);
        disposeGroup(STATE.carGroup);
      }
      STATE.carGroup = (cm && cm.buildCar)
        ? cm.buildCar(car, colorHex, { detail: 'high', livery: opts.livery })
        : new THREE.Group();
      // Normalize every source model to the same turntable origin using precise
      // vertex bounds so rotated wheels (e.g. Potohar/Corolla SE) never float.
      const bounds = STATE.carGroup.userData.appearanceBounds?.clone()||new THREE.Box3().setFromObject(STATE.carGroup, true);
      const size = new THREE.Vector3(); const center = new THREE.Vector3();
      if (!bounds.isEmpty()) {
        bounds.getSize(size); bounds.getCenter(center);
        STATE.carGroup.position.set(-center.x, -bounds.min.y, -center.z);
        STATE.modelMetrics = {
          width: Math.max(0.8, size.x), length: Math.max(1.1, size.z), height: Math.max(0.65, size.y)
        };
      } else {
        const d = (car && car.dims) || [4.1, 1.66, 1.38];
        STATE.modelMetrics = { width: Math.max(0.8, d[1]), length: Math.max(1.1, d[0]), height: Math.max(0.65, d[2]) };
      }
      STATE.scene.add(STATE.carGroup);
      STATE.carKey = key;
      STATE.camDist = 0; // re-fit camera for the new model
      STATE.renderer.shadowMap.needsUpdate=true;
      const mm = STATE.modelMetrics;
      if (STATE.contact) STATE.contact.scale.set(mm.width * 1.65, mm.length * 1.34, 1);
      if (STATE.turntable) {
        const discScale = Math.max(0.92, Math.min(1.24, Math.max(mm.width, mm.length * 0.70) / 2.9));
        STATE.turntable.scale.setScalar(discScale);
      }
    }

    const tNow = nowMs();
    const dt = STATE.lastNow ? Math.min(0.1, Math.max(0.001, (tNow - STATE.lastNow) / 1000)) : 0.016;
    STATE.lastNow = tNow;
    const yawTarget = opts.yaw != null ? opts.yaw : 0.72 + Math.sin((opts.t || 0) * 0.45) * 0.25;
    // Critically-damped follow: smooth turntable even with jittery frame timing
    if (STATE.yaw == null || !isFinite(STATE.yaw)) STATE.yaw = yawTarget;
    else STATE.yaw += wrapPi(yawTarget - STATE.yaw) * (1 - Math.exp(-dt * 16));
    const yaw = STATE.yaw;
    if (STATE.carGroup) STATE.carGroup.rotation.y = yaw;
    if(road&&STATE.carGroup){
      const radius=STATE.carGroup.userData.wheelR||.32;
      STATE.wheelRoll=(opts.t||0)*7.2/radius;
      for(const wheel of STATE.carGroup.userData.wheels||[])wheel.rotation.x=STATE.wheelRoll%(Math.PI*2);
    }
    if (STATE.turntable) STATE.turntable.rotation.y = yaw; // Locked 1:1 so the car never skates!
    if (STATE.contact) STATE.contact.rotation.z = yaw;

    // Heroic low 3/4 stance, auto-distanced so wide cars never clip in 3-column panels
    const mm = STATE.modelMetrics || { width: (car.dims || [4.1, 1.66, 1.38])[1], length: (car.dims || [4.1, 1.66, 1.38])[0], height: (car.dims || [4.1, 1.66, 1.38])[2] };
    // Auto-fit: bounding radius of the car swept over any yaw, fitted to the tighter of vertical/horizontal FOV
    const aspect = Math.max(0.3, STATE.camera.aspect);
    const vf = STATE.camera.fov * Math.PI / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const rad = Math.max(1.2, Math.hypot(mm.length, mm.width) * 0.5 * 1.04);
    const fitHalf = Math.min(vf, hf) / 2;
    const fitDist = (rad / Math.sin(fitHalf)) * 0.90 + 0.52;
    const targetDist = Math.min(40, fitDist / Math.max(0.72, opts.zoom || 1));
    const targetY = Math.max(0.95, mm.height * 0.92) + (aspect < 1 ? (1 - aspect) * mm.height * 0.9 : 0);
    if (!STATE.camDist) { STATE.camDist = targetDist; STATE.camY = targetY; }
    else {
      const k = 1 - Math.exp(-dt * 6);
      STATE.camDist += (targetDist - STATE.camDist) * k;
      STATE.camY += (targetY - STATE.camY) * k;
    }
    STATE.camera.far = Math.max(60, STATE.camDist * 4);
    const aim = mm.height * .43;
    STATE.tilt = (STATE.tilt || 0) + ((opts.tilt || 0) - (STATE.tilt || 0)) * (1-Math.exp(-dt*12));
    const angle = Math.atan2(STATE.camY - aim, STATE.camDist) + STATE.tilt;
    const reach = Math.hypot(STATE.camDist, STATE.camY - aim);
    STATE.camera.position.set(0, aim + Math.sin(angle)*reach, Math.cos(angle)*reach);
    STATE.camera.lookAt(0, aim, 0);
    STATE.camera.updateProjectionMatrix();

    const neonAnimated=cm?.updateAppearance?.(STATE.carGroup,opts.t||0,road?1-(opts.daylight||0):(useMonsoon?0.88:0.70),!!opts.still);
    const still = STATE.canvas.style.display === 'block' && STATE.lastDrawKey === key &&
      STATE.drawW === w && STATE.drawH === h && Math.abs(STATE.drawYaw-yaw)<.00015 &&
      Math.abs(STATE.drawTilt-STATE.tilt)<.00015 && Math.abs(STATE.drawDistance-STATE.camDist)<.0005 &&
      STATE.drawMode === viewCfg.mode;
    if (still && !neonAnimated && (!road || opts.still) && (!useMonsoon || opts.still)) return true;
    STATE.drawW=w; STATE.drawH=h; STATE.drawYaw=yaw; STATE.drawTilt=STATE.tilt;
    STATE.drawDistance=STATE.camDist; STATE.lastDrawKey=key; STATE.drawMode=viewCfg.mode;
    if (useMonsoon && STATE.monsoon) {
      advanceShowroomRain(STATE.monsoon, opts.t || 0, !!opts.still);
      renderMonsoonReflection(STATE.monsoon, STATE.renderer, STATE.scene, STATE.camera, STATE.carGroup, aim, yaw, mm, opts.t || 0, viewCfg.wet);
    }
    STATE.canvas.style.display = 'block';
    STATE.renderer.render(STATE.scene, STATE.camera);
    return true;
  }

  function hide() {
    if (STATE.canvas) STATE.canvas.style.display = 'none';
  }

  function release() {
    if (STATE.carGroup) { STATE.scene.remove(STATE.carGroup); disposeGroup(STATE.carGroup); STATE.carGroup = null; }
    if (STATE.envTex) { STATE.envTex.dispose(); STATE.envTex = null; }
    if (STATE.contactTex) { STATE.contactTex.dispose(); STATE.contactTex = null; }
    if (STATE.contact) { if (STATE.contact.geometry) STATE.contact.geometry.dispose(); if (STATE.contact.material) STATE.contact.material.dispose(); STATE.contact = null; }
    if (STATE.turntable) { disposeGroup(STATE.turntable); STATE.turntable = null; }
    if (STATE.floor) { if (STATE.floor.geometry) STATE.floor.geometry.dispose(); if (STATE.floor.material) { if (STATE.floor.material.map) STATE.floor.material.map.dispose(); STATE.floor.material.dispose(); } STATE.floor = null; }
    if(STATE.road){STATE.road.geometry.dispose();STATE.road.material.dispose();STATE.roadTexture?.dispose();STATE.road=null;STATE.roadTexture=null;}
    if (STATE.monsoon) {
      const m = STATE.monsoon;
      STATE.scene?.remove(m.group);
      m.roadMesh?.geometry?.dispose(); m.roadMat?.dispose();
      m.diff?.dispose(); m.puddle?.dispose();
      m.headSpill?.geometry?.dispose(); m.spillMat?.dispose(); m.spillTex?.dispose();
      m.dome?.geometry?.dispose(); m.domeMat?.dispose();
      m.rainGeo?.dispose(); m.rainMat?.dispose();
      m.refRT?.dispose();
      STATE.monsoon = null;
    }
    STATE.roadMode=false; STATE.studioMode='garage'; STATE.drawMode='';
    if (STATE.renderer) {
      try { STATE.renderer.forceContextLoss(); } catch (e) {}
      try { STATE.renderer.dispose(); } catch (e) {}
      STATE.renderer = null;
    }
    if (STATE.canvas && STATE.canvas.parentElement) STATE.canvas.parentElement.removeChild(STATE.canvas);
    STATE.canvas = null; STATE.scene = null; STATE.camera = null; STATE.carKey = ''; STATE.ok = false;
    STATE.yaw = null; STATE.camDist = 0; STATE.camY = 0; STATE.modelMetrics = null; STATE.lastNow = 0; STATE.lastW = 0; STATE.lastH = 0;
  }

  window.NFSThreeShowroom = {
    isSupported: canUseThree,
    render,
    hide,
    release
  };
})();
