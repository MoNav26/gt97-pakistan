/* ============================================================================
 * NFS II — PAKISTAN : vendor/three-shaders.js
 * Custom GLSL atmospheric sky dome shader, animated water shader,
 * Procedural PBR road/terrain/facade generators, and alpha-cutout
 * layered foliage trees (Three.js UMD 0.149.0, zero external deps).
 * All procedural CanvasTextures are marked `_nfsOwned = true` for disposal.
 * Shared cached geometries/materials set both `._nfsShared` and
 * `.userData._nfsShared` so recycle/dispose pools never free live caches.
 * ============================================================================ */
(function () {
  'use strict';

  const FOLIAGE_TEX_CACHE = new Map();
  const FOLIAGE_MAT_CACHE = new Map();
  const FACADE_CACHE = new Map();
  const TERRAIN_CACHE = new Map();
  const SHARED_GEO = new Map();

  function markOwned(tex) {
    if (tex) tex._nfsOwned = true;
    return tex;
  }

  function markShared(obj) {
    if (!obj) return obj;
    obj._nfsShared = true;
    if (obj.userData && typeof obj.userData === 'object') {
      obj.userData._nfsShared = true;
    } else {
      obj.userData = { _nfsShared: true };
    }
    return obj;
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'nfs');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function makeRng(seed) {
    let s = (seed >>> 0) || 19950814;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function wrapCoord(v, size) {
    const r = v % size;
    return r < 0 ? r + size : r;
  }

  // Draw helper that stamps wrapped copies across tile borders for seamless maps
  function drawWrapped(size, x, y, pad, fn) {
    for (let oy = -1; oy <= 1; oy++) {
      const py = y + oy * size;
      if (py + pad < 0 || py - pad > size) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const px = x + ox * size;
        if (px + pad < 0 || px - pad > size) continue;
        fn(px, py);
      }
    }
  }

  function configureRepeatTexture(THREE, tex, isSRGB, anisotropy) {
    if (isSRGB) {
      if ('colorSpace' in tex) tex.colorSpace=THREE.SRGBColorSpace;
      else tex.encoding = THREE.sRGBEncoding;
    }
    if (THREE.RepeatWrapping !== undefined) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    if (anisotropy) tex.anisotropy = anisotropy;
    return tex;
  }

  // Tileable 2D value noise for seamless height & albedo buffers (fast power-of-2 grid)
  function makePeriodicNoise(seed, gridSize, rows = gridSize) {
    const rng = makeRng(seed);
    let n = 1;
    while (n < (gridSize | 0)) n <<= 1;
    const mask = n - 1;
    let m = 1;
    while (m < (rows | 0)) m <<= 1;
    const grid = new Float32Array(n * m);
    for (let i = 0; i < grid.length; i++) grid[i] = rng();
    return function (u, v) {
      const x = u * n;
      const y = v * m;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      let fx = x - xi;
      let fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const x0 = xi & mask;
      const y0 = (yi & (m - 1)) * n;
      const x1 = (xi + 1) & mask;
      const y1 = ((yi + 1) & (m - 1)) * n;
      const a = grid[y0 + x0];
      const b = grid[y0 + x1];
      const c = grid[y1 + x0];
      const d = grid[y1 + x1];
      const top = a + (b - a) * fx;
      const bot = c + (d - c) * fx;
      return top + (bot - top) * fy;
    };
  }

  // Fast Sobel normal map generator from a grayscale height buffer (w*h Float32Array 0..1)
  function heightToNormalTexture(THREE, height, w, h, strength) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const s = strength || 2.2;
    for (let y = 0; y < h; y++) {
      const ym = (y === 0 ? h - 1 : y - 1) * w;
      const yc = y * w;
      const yp = (y === h - 1 ? 0 : y + 1) * w;
      for (let x = 0; x < w; x++) {
        const xm = x === 0 ? w - 1 : x - 1;
        const xp = x === w - 1 ? 0 : x + 1;
        const tl = height[ym + xm], tc = height[ym + x], tr = height[ym + xp];
        const ml = height[yc + xm],                      mr = height[yc + xp];
        const bl = height[yp + xm], bc = height[yp + x], br = height[yp + xp];
        const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
        const nx = -dx * s;
        // Canvas rows increase downward. CanvasTexture flips Y on upload,
        // so the derivative along texture V has the opposite sign.
        const ny = dy * s;
        const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + 1.0);
        const i = (yc + x) * 4;
        data[i + 0] = Math.round((nx * inv * 0.5 + 0.5) * 255);
        data[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
        data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(cv)), false, 2);
  }

  /* --------------------------------------------------------------------------
   * 1. Physically-inspired Rayleigh/Mie Atmospheric Sky Dome (GLSL)
   *    - Crisp Rayleigh gradient + dual-lobe Mie sun corona & limb-darkened disc
   *    - Multi-layer drifting clouds: high wispy cirrus + volumetric-feeling
   *      cumulus / dark monsoon storm clouds driven by uCloudDensity / uRain
   *    - Twilight stars, faint Milky Way band & soft moon halo at night
   * -------------------------------------------------------------------------- */
  // Bake four scales once. The fragment shader can sample light attenuation
  // at several depths without evaluating dozens of noise octaves per pixel.
  function makeCloudField(THREE) {
    const size = 512;
    const data = new Uint8Array(size * size * 4);
    const base = makePeriodicNoise(971, 8);
    const billow = makePeriodicNoise(611, 16);
    const erosion = makePeriodicNoise(293, 32);
    const fine = makePeriodicNoise(953, 64);
    const grain = makePeriodicNoise(743, 128);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4, u = x / size, v = y / size;
        const b = billow(u, v), c = erosion(u, v), d = fine(u, v), e = grain(u, v);
        data[i] = 255 * (0.43 * base(u, v) + 0.27 * b + 0.16 * c + 0.09 * d + 0.05 * e);
        data[i + 1] = 255 * (0.55 * c + 0.30 * d + 0.15 * e);
        data[i + 2] = 255 * (0.76 * b + 0.24 * e);
        data[i + 3] = 255;
      }
    }
    const tex = configureRepeatTexture(THREE, markOwned(new THREE.DataTexture(data, size, size)), false);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function makeAtmosphericSkyMesh(THREE) {
    const geo = new THREE.SphereGeometry(560, 48, 28);
    const uniforms = {
      uCloudField: { value: makeCloudField(THREE) },
      uSunDir: { value: new THREE.Vector3(0.32, 0.24, 0.91).normalize() },
      uSkyTop: { value: new THREE.Color('#131b3d') },
      uSkyMid: { value: new THREE.Color('#7b3f6e') },
      uSkyHor: { value: new THREE.Color('#f2a65a') },
      uSunColor: { value: new THREE.Color('#ffd27a') },
      uNight: { value: 0.0 },
      uTime: { value: 0.0 },
      uCloudDensity: { value: 0.42 },
      uPanorama:{value:null},uPanoramaYaw:{value:0},uSkyWeight:{value:0},uPhotoGain:{value:1},
      // Optional weather override (-1 = auto-derive monsoon intensity from uCloudDensity)
      uRain: { value: -1.0 }
    };

    const vertexShader = `
      varying vec3 vWorldDir;
      varying vec3 vDomeDir;
      varying vec2 vLightXZ;
      uniform vec3 uSunDir;
      void main() {
        // The dome rotates with bends. The race flare projects a world-space
        // position, so only the cloud field and stars use dome coordinates.
        vDomeDir = normalize(position);
        vWorldDir = mat3(modelMatrix) * vDomeDir;
        vLightXZ = (uSunDir * mat3(modelMatrix)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      varying vec3 vWorldDir;
      varying vec3 vDomeDir;
      varying vec2 vLightXZ;
      uniform sampler2D uCloudField;
      uniform sampler2D uPanorama;
      uniform float uPanoramaYaw, uSkyWeight, uPhotoGain;
      uniform vec3 uSunDir;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyHor;
      uniform vec3 uSunColor;
      uniform float uNight;
      uniform float uTime;
      uniform float uCloudDensity;
      uniform float uRain;

      float hash21(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1137));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 localDir = normalize(vDomeDir);
        float h = max(d.y, 0.0);
        vec3 sun = normalize(uSunDir);
        float rain = uRain >= 0.0 ? clamp(uRain, 0.0, 1.0) : smoothstep(0.64, 0.86, uCloudDensity);
        float clearAir = 1.0 - rain;
        float day = 1.0 - uNight;
        float daylight = day * smoothstep(-0.085, 0.095, sun.y);
        float twilight = 1.0 - smoothstep(0.01, 0.29, sun.y);
        float facing = clamp(dot(d, sun), 0.0, 1.0);
        float horizon = exp(-h * mix(9.0, 5.4, rain));

        // A long optical path toward the horizon scatters warm light through
        // the haze. The zenith retains a cool cast even at golden hour.
        vec3 zenith = mix(uSkyTop, vec3(0.055, 0.225, 0.47), 0.44 * clearAir * day);
        vec3 middle = mix(uSkyMid, vec3(0.205, 0.418, 0.67), 0.50 * clearAir * daylight);
        vec3 sky = mix(middle, zenith, smoothstep(0.09, 0.66, h));
        sky *= 1.0 - 0.65 * uNight;
        vec3 storm = vec3(0.19, 0.24, 0.30) * (1.0 - h * 0.63) * mix(0.21, 1.0, day);
        sky = mix(sky, storm, rain * 0.78);
        vec3 haze = mix(uSkyHor, uSunColor, 0.32 * daylight * facing * facing * clearAir);
        sky = mix(sky, haze, horizon);
        sky += uSunColor * (0.22 + 0.42 * twilight) * exp(-9.0 * abs(h - 0.09))
          * pow(facing, 5.0) * daylight * clearAir;

        // Angular distances retain precision on mediump devices near the disc.
        float sd = length(d - sun);
        float visibility = daylight * clearAir * clearAir;
        float aureole = 0.85 / (1.0 + 470.0 * sd * sd) + 0.19 * pow(facing, 11.0);
        sky += uSunColor * aureole * visibility;
        float disc = 1.0 - smoothstep(0.013, 0.017, sd);
        sky += mix(vec3(3.6, 3.4, 3.0), uSunColor * 2.6, twilight) * disc * visibility;
        vec3 moon = normalize(vec3(-sun.x * 0.74, 0.31 - sun.y * 0.46, sun.z));
        float md = length(d - moon);
        float moonGlow = 1.0 / (1.0 + 185.0 * md * md);
        float maria = texture2D(uCloudField, (d.xy - moon.xy) * 4.2).g;
        float moonDisc = (1.0 - smoothstep(0.015, 0.019, md)) * (0.84 + maria * 0.50);
        sky += vec3(0.74, 0.86, 1.0) * uNight * clearAir * (moonDisc + moonGlow * 0.18);

        float starVis = smoothstep(0.09, 0.41, h) * smoothstep(0.54, 0.95, uNight) * clearAir;
        if (starVis > 0.001) {
          vec2 grid = localDir.xz / (0.56 + h) * 123.0;
          vec2 cell = floor(grid);
          float seed = hash21(cell);
          vec2 off = vec2(hash21(cell + 7.7), hash21(cell - 3.1)) - 0.5;
          float dist = length(fract(grid) - 0.5 - off * 0.5);
          float core = 1.0 - smoothstep(0.035, 0.23, dist);
          float flicker = 0.84 + 0.16 * sin(uTime * 1.8 + seed * 30.0);
          sky += vec3(0.78, 0.89, 1.0) * core * starVis * flicker * smoothstep(0.97, 1.0, seed);
          float band = exp(-abs(localDir.y * 0.9 - localDir.x * 0.48 + 0.12) * 6.5);
          sky += vec3(0.012, 0.018, 0.031) * band * starVis;
        }

        // Two cloud decks with different wind and apparent parallax. Curving
        // the projection near the horizon avoids a dense band of tiny clouds.
        vec2 plane = localDir.xz / sqrt(h * h + 0.037);
        vec2 wind = vec2(0.0028, -0.00115) * uTime;
        vec2 highUv = plane * vec2(0.071, 0.215) + wind;
        vec3 high = texture2D(uCloudField, highUv).rgb;
        float veil = smoothstep(0.51, 0.78, high.r + (high.g - 0.5) * 0.26);
        vec3 veilTint = mix(vec3(0.085, 0.10, 0.15), mix(vec3(0.98), uSunColor, 0.56), day);
        sky = mix(sky, veilTint, veil * smoothstep(0.04, 0.23, h) * clearAir * 0.31);

        vec2 uv = plane * 0.158 + wind * (1.6 + 2.3 * rain);
        vec2 warp = texture2D(uCloudField, uv * 0.61 - wind * 0.4).gb - 0.5;
        uv += warp * 0.035;
        vec3 field = texture2D(uCloudField, uv).rgb;
        float fineCloud=texture2D(uCloudField,uv*2.3+wind*.72).g;
        float shape = field.r + (field.g - 0.5) * 0.24 + (fineCloud-.5)*.105 + (high.b - 0.5) * 0.06;
        float threshold = mix(0.605 - 0.24 * uCloudDensity, 0.29, rain);
        float thickness = max(shape - threshold, 0.0);
        float density = 1.0 - exp(-thickness * mix(18.2, 12.0, rain));
        // Sample toward the light twice to find shadowed pockets, bright
        // crowns and a backlit rim along the thinner edge of each cloud.
        float nearLight = texture2D(uCloudField, uv + vLightXZ * 0.011).r;
        float farLight = texture2D(uCloudField, uv + vLightXZ * 0.036).r;
        float occlusion = max(nearLight - threshold, 0.0) * 6.3
                        + max(farLight - threshold, 0.0) * 3.4;
        float light = clamp(exp(-occlusion) + (field.r - nearLight) * 1.9, 0.0, 1.0);
        float rim = (1.0 - density) * pow(facing, 8.0) * visibility;
        vec3 lit = mix(vec3(1.04, 1.02, 1.0), uSunColor, 0.32 + twilight * 0.56);
        vec3 base = mix(middle * 0.60, vec3(0.22, 0.24, 0.30), 0.55);
        vec3 clouds = mix(base, lit, 0.12 + 0.88 * light) + uSunColor * rim * 1.45;
        clouds = mix(clouds, mix(vec3(0.083, 0.104, 0.145), vec3(0.54, 0.60, 0.68), light), rain);
        vec3 nightClouds = mix(vec3(0.016, 0.023, 0.046), vec3(0.115, 0.15, 0.23), light);
        nightClouds += vec3(0.20, 0.24, 0.35) * moonGlow * (1.0 - density);
        clouds = mix(clouds, nightClouds, uNight);
        sky = mix(sky, clouds, density * smoothstep(0.022, 0.175, h));
        if (uSkyWeight>0.0 && h>0.0) {
          float lng=(atan(d.z,d.x)+uPanoramaYaw)*.159154943+.5;
          vec3 radiance=texture2D(uPanorama,vec2(lng,.5+.318309886*asin(min(1.,h)))).rgb*uPhotoGain;
          float luminance=dot(radiance,vec3(.2126,.7152,.0722));
          vec3 overcast=vec3(.66,.76,.86)*min(.88,.13+.8*luminance);
          radiance=mix(radiance,overcast,rain*.85);
          radiance*=mix(vec3(1.),vec3(.15,.17,.25),uNight);
          radiance+=uSunColor*disc*visibility*2.;
          sky=mix(sky,radiance,.84*uSkyWeight*smoothstep(.002,.125,h));
        }
        sky = mix(haze * 0.46, sky, smoothstep(-0.24, 0.0, d.y));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <${THREE.ShaderChunk.colorspace_fragment ? "colorspace_fragment" : "encodings_fragment"}>
      }
    `;

    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    });

    mat.addEventListener('dispose', () => uniforms.uCloudField.value.dispose());
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'nfsAtmosphericSky';
    mesh.frustumCulled = false;
    // Let opaque geometry reject hidden sky samples before the transparent pass.
    mesh.renderOrder = 1000;
    mesh.userData.isAtmosphericSky = true;
    return mesh;
  }

  /* --------------------------------------------------------------------------
   * 2. Animated GLSL Water Shader Material (Arabian Sea / Canal / Hanna Lake)
   *    Works on both PlaneGeometry (rotated -PI/2 X) and Box/Cylinder top caps.
   * -------------------------------------------------------------------------- */
  const WATER_PRESETS = {
    sea: {
      shallow: '#225368',
      deep: '#0f283d',
      foam: '#e9e3d8',
      sky: '#54738f',
      hor: '#d8a67c',
      waveScale: 1.0,
      waveSpeed: 1.05,
      waveHeight: 0.14,
      foamStrength: 0.62,
      opacity: 0.94
    },
    canal: {
      shallow: '#3d6346',
      deep: '#183123',
      foam: '#d9dfd0',
      sky: '#6b94ad',
      hor: '#d7c8ab',
      waveScale: 1.45,
      waveSpeed: 0.75,
      waveHeight: 0.045,
      foamStrength: 0.34,
      opacity: 0.95
    },
    lake: {
      shallow: '#2699a0',
      deep: '#0b4a5e',
      foam: '#e8f5f4',
      sky: '#5a9bc8',
      hor: '#dfcfb4',
      waveScale: 1.2,
      waveSpeed: 0.65,
      waveHeight: 0.06,
      foamStrength: 0.42,
      opacity: 0.93
    }
  };

  function updateWaterMaterial(mat, time, envState) {
    if (!mat || !mat.uniforms) return mat;
    const u = mat.uniforms;
    if (typeof time === 'number' && u.uTime) {
      u.uTime.value = time;
    }
    if (!envState) return mat;
    if (typeof envState.time === 'number' && u.uTime) u.uTime.value = envState.time;
    if (typeof envState.night === 'number' && u.uNight) u.uNight.value = clamp01(envState.night);
    if (envState.sunDir && u.uSunDir) {
      u.uSunDir.value.copy(envState.sunDir).normalize();
    }
    if (envState.sunColor && u.uSunColor) u.uSunColor.value.set(envState.sunColor);
    if (envState.skyColor && u.uSkyColor) u.uSkyColor.value.set(envState.skyColor);
    if (envState.horizonColor && u.uHorColor) u.uHorColor.value.set(envState.horizonColor);
    if (envState.fogColor && u.uFogColor) u.uFogColor.value.set(envState.fogColor);
    if (typeof envState.fogDensity === 'number' && u.uFogDensity) u.uFogDensity.value = envState.fogDensity;
    return mat;
  }

  function createWaterMaterial(THREE, opts) {
    const o = opts || {};
    const presetName = (o.preset && WATER_PRESETS[o.preset]) ? o.preset : 'sea';
    const base = WATER_PRESETS[presetName];
    const opacity = typeof o.opacity === 'number' ? o.opacity : base.opacity;

    const sunDir = o.sunDir
      ? new THREE.Vector3(o.sunDir.x, o.sunDir.y, o.sunDir.z).normalize()
      : new THREE.Vector3(0.32, 0.28, 0.90).normalize();

    const uniforms = {
      uTime: { value: 0.0 },
      uShallowColor: { value: new THREE.Color(o.color || base.shallow) },
      uDeepColor: { value: new THREE.Color(o.deepColor || base.deep) },
      uFoamColor: { value: new THREE.Color(o.foamColor || base.foam) },
      uSkyColor: { value: new THREE.Color(o.skyColor || base.sky) },
      uHorColor: { value: new THREE.Color(o.horizonColor || base.hor) },
      uSunColor: { value: new THREE.Color(o.sunColor || '#ffd994') },
      uSunDir: { value: sunDir },
      uNight: { value: typeof o.night === 'number' ? o.night : 0.0 },
      uWaveBasis: { value: new THREE.Vector4(1,0,0,0) },
      uReflection:{value:null},uMirrorVP:{value:new THREE.Matrix4()},uMirrorStrength:{value:0},
      uWaveScale: { value: typeof o.waveScale === 'number' ? o.waveScale : base.waveScale },
      uWaveSpeed: { value: typeof o.waveSpeed === 'number' ? o.waveSpeed : base.waveSpeed },
      uWaveHeight: { value: typeof o.waveHeight === 'number' ? o.waveHeight : base.waveHeight },
      uFoamStrength: { value: typeof o.foamStrength === 'number' ? o.foamStrength : base.foamStrength },
      uEdgeFoam: { value: typeof o.edgeFoam === 'number' ? o.edgeFoam : 0.35 },
      uOpacity: { value: opacity },
      uFogColor: { value: new THREE.Color(o.fogColor || base.hor) },
      uFogDensity: { value: typeof o.fogDensity === 'number' ? o.fogDensity : 0.0022 }
    };

    const vertexShader = [
      'uniform float uTime;',
      'uniform float uWaveScale;',
      'uniform float uWaveSpeed;',
      'uniform float uWaveHeight;',
      'varying vec3 vWorldPos;',
      'varying vec3 vWorldNorm;',
      'varying vec2 vUv;',
      'varying float vWaveCrest;',
      '',
      'void main() {',
      '  vUv = uv;',
      '  mat4 world = modelMatrix;',
      '  #ifdef USE_INSTANCING',
      '    world *= instanceMatrix;',
      '  #endif',
      '  vec4 wp = world * vec4(position, 1.0);',
      '  mat3 m3 = mat3(world[0].xyz, world[1].xyz, world[2].xyz);',
      '  vec3 wn = normalize(m3 * normal);',
      '  float t = mod(uTime, 1200.0) * uWaveSpeed;',
      '  float sc = uWaveScale;',
      '  // Displace only upward-facing surfaces so Box/Cylinder side walls stay grounded',
      '  float topMask = smoothstep(0.45, 0.85, abs(wn.y));',
      '  float w1 = sin(wp.x * 0.22 * sc + wp.z * 0.14 * sc + t * 1.45);',
      '  float w2 = sin(wp.x * -0.17 * sc + wp.z * 0.29 * sc - t * 1.12);',
      '  float w3 = sin(wp.x * 0.43 * sc + wp.z * -0.31 * sc + t * 2.05);',
      '  float disp = (w1 * 0.50 + w2 * 0.32 + w3 * 0.18) * uWaveHeight * topMask;',
      '  wp.y += disp;',
      '  vWaveCrest = clamp((w1 * 0.5 + w2 * 0.3 + w3 * 0.2) * 0.5 + 0.5, 0.0, 1.0);',
      '  vWorldPos = wp.xyz;',
      '  vWorldNorm = wn;',
      '  gl_Position = projectionMatrix * viewMatrix * wp;',
      '}'
    ].join('\n');

    const fragmentShader = [
      '#ifdef GL_FRAGMENT_PRECISION_HIGH',
      'precision highp float;',
      '#else',
      'precision mediump float;',
      '#endif',
      'uniform float uTime;',
      'uniform vec3 uShallowColor;',
      'uniform vec3 uDeepColor;',
      'uniform vec3 uFoamColor;',
      'uniform vec3 uSkyColor;',
      'uniform vec3 uHorColor;',
      'uniform vec3 uSunColor;',
      'uniform vec3 uSunDir;',
      'uniform float uNight;',
      'uniform float uWaveScale;',
      'uniform float uWaveSpeed;',
      'uniform float uFoamStrength;',
      'uniform vec4 uWaveBasis;',
      'uniform sampler2D uReflection;',
      'uniform mat4 uMirrorVP;',
      'uniform float uMirrorStrength;',
      'uniform float uEdgeFoam;',
      'uniform float uOpacity;',
      'uniform vec3 uFogColor;',
      'uniform float uFogDensity;',
      'varying vec3 vWorldPos;',
      'varying vec3 vWorldNorm;',
      'varying vec2 vUv;',
      'varying float vWaveCrest;',
      '',
      'float hash21(vec2 p) {',
      '  p = fract(p * vec2(127.1, 311.7));',
      '  p += dot(p, p + 34.23);',
      '  return fract(p.x * p.y);',
      '}',
      'float vnoise(vec2 p) {',
      '  vec2 i = floor(p);',
      '  vec2 f = fract(p);',
      '  f = f * f * (3.0 - 2.0 * f);',
      '  return mix(',
      '    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),',
      '    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),',
      '    f.y',
      '  );',
      '}',
      '',
      'float sFbm(vec2 p) {',
      '  float t = 0.0, a = 0.5;',
      '  mat2 R = mat2(0.8, -0.6, 0.6, 0.8);',
      '  for (int i = 0; i < 4; i++) {',
      '    t += a * vnoise(p);',
      '    p = R * p * 2.03 + vec2(17.1, 9.7);',
      '    a *= 0.5;',
      '  }',
      '  return t;',
      '}',
      '/* Ported from Privateer v145: 6-wavelet anisotropic ripple slope + drifting FBM */',
      'vec2 sRipple(vec2 p, float t) {',
      '  vec2 g = vec2(0.0);',
      '  float k0 = 0.21, k1 = 0.29, k2 = 0.37, k3 = 0.47, k4 = 0.61, k5 = 0.83;',
      '  g += vec2( 0.94,  0.34) * cos(dot(vec2( 0.94,  0.34), p) * k0 + t * 0.76) * 0.90;',
      '  g += vec2(-0.41,  0.91) * cos(dot(vec2(-0.41,  0.91), p) * k1 + t * 0.84 + 1.7) * 0.66;',
      '  g += vec2( 0.63, -0.78) * cos(dot(vec2( 0.63, -0.78), p) * k2 + t * 0.92 + 3.4) * 0.53;',
      '  g += vec2(-0.87, -0.49) * cos(dot(vec2(-0.87, -0.49), p) * k3 + t * 1.02 + 5.1) * 0.44;',
      '  g += vec2( 0.17,  0.99) * cos(dot(vec2( 0.17,  0.99), p) * k4 + t * 1.16 + 6.8) * 0.37;',
      '  g += vec2( 0.99, -0.12) * cos(dot(vec2( 0.99, -0.12), p) * k5 + t * 1.38 + 8.5) * 0.32;',
      '  float e = 0.9;',
      '  vec2 q = p * 0.14 + vec2(t * 0.08, -t * 0.055);',
      '  float n0 = sFbm(q);',
      '  g += vec2(sFbm(q + vec2(e * 0.14, 0.0)) - n0, sFbm(q + vec2(0.0, e * 0.14)) - n0) / e * 6.5;',
      '  return g;',
      '}',
      '',
      'void main() {',
      '  float t = mod(uTime, 1200.0) * uWaveSpeed;',
      '  mat2 turn=mat2(uWaveBasis.x,uWaveBasis.y,-uWaveBasis.y,uWaveBasis.x);',
      '  vec2 p = (turn * vWorldPos.xz + uWaveBasis.zw) * uWaveScale;',
      '',
      '  // Privateer-style 6-wavelet + FBM normal slopes (faded gently far out)',
      '  float dist = length(cameraPosition - vWorldPos);',
      '  float fade = 1.0 - smoothstep(85.0, 260.0, dist);',
      '  vec2 rg = sRipple(p, t) * (0.048 * (0.35 + 0.65 * fade));',
      '  // Short crosswind ripples break up specular reflections near the shore.',
      '  vec2 wind = vec2(dot(p,vec2(1.8,6.2)), dot(p,vec2(-3.4,8.1)));',
      '  vec2 chop = sin(wind + t*vec2(2.14,-2.75) + rg.yx*4.0);',
      '  rg += vec2(chop.x-chop.y, chop.x+chop.y)*.019*fade;',
      '  rg=rg*turn;',
      '  vec3 N = normalize(vec3(-rg.x, 1.0, -rg.y));',
      '  vec3 V = normalize(cameraPosition - vWorldPos);',
      '  float ndotv = clamp(dot(N, V), 0.0, 1.0);',
      '',
      '  // Broad warped FBM color variation so open sea is NEVER a single flat tone',
      '  vec2 wp = p * 0.032;',
      '  vec2 warp = vec2(sFbm(wp + t * 0.015), sFbm(wp + vec2(5.2, 1.3) - t * 0.012));',
      '  float big = sFbm(p * 0.055 + warp * 1.9);',
      '  float mid = sFbm(p * 0.18 + warp * 1.1 + t * 0.03);',
      '  float shoreMask = 1.0 - smoothstep(0.02, 0.30, vUv.x);',
      '  vec3 waterBody = mix(uDeepColor, uShallowColor, clamp(shoreMask * 0.72 + (big - 0.35) * 0.55, 0.0, 1.0));',
      '  waterBody *= (0.78 + 0.42 * big) * (0.92 + 0.16 * mid);',
      '',
      '  // Schlick Fresnel sky reflection (calibrated like Privateer physical sheen)',
      '  float fresnel = 0.04 + 0.96 * pow(max(1.0 - ndotv, 0.0001), 4.0);',
      '  vec3 R = reflect(-V, N);',
      '  float reflH = clamp(R.y, 0.0, 1.0);',
      '  vec3 skyDayRefl = mix(uHorColor, uSkyColor, pow(max(reflH, 0.0001), 0.55));',
      '  vec3 skyNightRefl = mix(vec3(0.08, 0.12, 0.20), vec3(0.03, 0.05, 0.11), reflH);',
      '  vec3 skyRefl = mix(skyDayRefl, skyNightRefl, uNight * 0.86);',
      '  if (uMirrorStrength>.001) {',
      '    vec4 clip=uMirrorVP*vec4(vWorldPos,1.);',
      '    vec2 uv=.5+.5*clip.xy/max(.001,clip.w)+rg*.19;',
      '    float edge=1.-smoothstep(.4,.495,max(abs(uv.x-.5),abs(uv.y-.5)));',
      '    skyRefl=mix(skyRefl,texture2D(uReflection,uv).rgb,edge*uMirrorStrength);',
      '  }',
      '  vec3 col = mix(mix(waterBody, waterBody * 0.28, uNight * 0.80), skyRefl, clamp(fresnel * 0.72, 0.08, 0.78));',
      '',
      '  // Dual-lobe sun specular sparkle (+ subtle cool moon glitter at night)',
      '  vec3 sunD = normalize(uSunDir);',
      '  vec3 H = normalize(sunD + V);',
      '  float specBroad = pow(max(dot(N, H), 0.0001), 42.0) * 0.38;',
      '  float specSharp = pow(max(dot(N, H), 0.0001), 220.0) * 1.25;',
      '  float sunVis = smoothstep(-0.08, 0.16, sunD.y) * (1.0 - uNight * 0.86);',
      '  col += uSunColor * (specBroad + specSharp) * sunVis;',
      '',
      '  vec3 moonD = normalize(vec3(-sunD.x * 0.78, max(0.22, -sunD.y * 0.65 + 0.36), sunD.z));',
      '  vec3 Hm = normalize(moonD + V);',
      '  float mSpec = (pow(max(dot(N, Hm), 0.0001), 58.0) * 0.22 + pow(max(dot(N, Hm), 0.0001), 200.0) * 0.68) * uNight;',
      '  col += vec3(0.76, 0.86, 1.0) * mSpec;',
      '',
      '  // Break up the advancing wave front and leave lace at the strand line.',
      '  float band = smoothstep(0.0, 0.06, vUv.x) * (1.0 - smoothstep(0.14, 0.30, vUv.x));',
      '  float rip = 0.5 + 0.5 * sin(vUv.x * 46.0 + t * 1.45 + vnoise(p * 0.28) * 4.8);',
      '  float lace = vnoise(p*2.8+vec2(t*.25,mid*3.));',
      '  float wash = 1.-smoothstep(.008,.035+.025*mid,vUv.x);',
      '  float surf=(band*smoothstep(.48,.99,rip)*smoothstep(.18,.75,lace)+wash*(.35+lace*.56))*uEdgeFoam*uFoamStrength;',
      '  col+=waterBody*shoreMask*pow(max(0.,1.-abs(chop.x+chop.y)),5.)*.23*fade*(1.-uNight);',
      '  float crestN = vnoise(p * 1.2 + vec2(-t * 0.25, t * 0.18));',
      '  float cap = smoothstep(0.68, 0.94, vWaveCrest * 0.62 + crestN * 0.52) * uFoamStrength * 0.32 * (1.0 - shoreMask * 0.6);',
      '  float foam = clamp(max(surf * 0.82, cap), 0.0, 0.88);',
      '  vec3 foamLit = mix(uFoamColor, uFoamColor * 0.32, uNight * 0.82);',
      '  col = mix(col, foamLit, foam);',
      '',
      '  // Gentle exponential distance fog blend so water merges cleanly into horizon haze',
      '  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);',
      '  vec3 fogCol = mix(uFogColor, vec3(0.05, 0.07, 0.13), uNight * 0.85);',
      '  col = mix(col, fogCol, clamp(fogF, 0.0, 0.92));',
      '',
      '  gl_FragColor = vec4(col, uOpacity);',
      '  #include <tonemapping_fragment>',
      THREE.ShaderChunk.colorspace_fragment ? '  #include <colorspace_fragment>' : '  #include <encodings_fragment>',
      '}'
    ].join('\n');

    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: opacity < 0.995,
      depthWrite: opacity >= 0.92,
      side: o.side !== undefined ? o.side : THREE.DoubleSide
    });
    mat.userData.isAnimatedWater = true;
    mat.userData.preset = presetName;
    mat.userData.update = function (time, envState) {
      return updateWaterMaterial(mat, time, envState);
    };
    return mat;
  }

  /* --------------------------------------------------------------------------
   * 3. Road surface. The race mesh supplies one UV repeat per eight segments.
   *    Use a long strip, keeping the same texel density and dash cadence on
   *    smaller devices. Bake all three maps from the same surface samples.
   * -------------------------------------------------------------------------- */
  function makeRoadPBR(THREE, stage) {
    const rain = stage && stage.weather === 'rain';
    const dust = stage && stage.weather === 'dust';
    const city = (stage && stage.city) || '';
    const worn = city === 'Peshawar' || city === 'Quetta';
    const seed = hashSeed('road|' + ((stage && stage.id) || 'def'));
    const rng = makeRng(seed);
    const lowMemory = typeof navigator !== 'undefined' &&
      (navigator.deviceMemory <= 4 || /Android|iPhone|iPad/i.test(navigator.userAgent));
    const tiles = lowMemory ? 2 : 4;
    const W = 512, H = W * tiles;
    const base = makePeriodicNoise(seed + 11, 8, 8 * tiles);
    const gravel = makePeriodicNoise(seed + 29, 128, 128 * tiles);
    const wear = makePeriodicNoise(seed + 39, 32, 16 * tiles);
    const runoff = makePeriodicNoise(seed + 51, 16, 8 * tiles);
    const height = new Float32Array(W * H);
    const repair = new Uint8Array(W * H);

    // Patched utility trenches, worn joints and thin branching bitumen seals.
    // Marking the same texels in all channels keeps highlights on the seams.
    for (let i = 0; i < (worn ? tiles + 1 : city === 'Islamabad' ? 1 : tiles - 1); i++) {
      const x0 = 26 + Math.floor(rng() * 370), y0 = Math.floor(rng() * H);
      const w = 36 + Math.floor(rng() * 66), h = 38 + Math.floor(rng() * 115);
      for (let dy = 0; dy <= h; dy++) {
        const row = ((y0 + dy) % H) * W + x0;
        const shift = Math.round(Math.sin(dy * 0.19) + rng() * 0.8);
        for (let dx = 0; dx <= w; dx++) {
          const seam = !dx || !dy || dx === w || dy === h;
          repair[row + dx + shift] = seam ? 210 : 65;
        }
      }
    }
    function seal(x, y, angle, length, branch) {
      let heading = angle;
      for (let i = 0; i < length; i++) {
        if (i % 5 === 0) heading = heading * 0.6 + angle * 0.4 + (rng() - 0.5) * 1.4;
        x += Math.cos(heading);
        y += Math.sin(heading);
        if (x < 4 || x > W - 4) break;
        repair[wrapCoord(Math.floor(y), H) * W + Math.floor(x)] = 100 + rng() * 145;
        if (branch && i === (length >> 1)) seal(x, y, heading + 1.1, length >> 2, false);
      }
    }
    for (let i = 0; i < tiles * (worn ? 5 : 2); i++) {
      seal(rng() * W, rng() * H, rng() * Math.PI * 2, Math.floor(42 + rng() * 128), true);
    }

    const aCv = document.createElement('canvas'), rCv = document.createElement('canvas');
    aCv.width = rCv.width = W;
    aCv.height = rCv.height = H;
    const ac = aCv.getContext('2d'), rc = rCv.getContext('2d');
    const albedo = ac.createImageData(W, H), rough = rc.createImageData(W, H);
    const a = albedo.data, r = rough.data;
    const roadTone = rain ? 57 : dust ? 91 : city === 'Islamabad' ? 73 : 79;
    for (let y = 0; y < H; y++) {
      const v = y / H;
      const phase = y % 256;
      const drift = (base(0.5, v) - 0.5) * 12;
      for (let x = 0; x < W; x++) {
        const i = y * W + x, j = i * 4;
        const u = x / W;
        const coarse = base(u, v) - 0.5;
        const chip = gravel(u, v) - 0.5;
        const stain = wear(u, v) - 0.5;
        const grain = rng() - 0.5;
        const tar = repair[i] / 255;
        const edgeDist = Math.min(x, W - 1 - x);
        const shoulder = clamp01(1 - edgeDist / 46 + stain * 0.52 + chip * 0.21);
        // Lateral wander, feathered edges and intermittent polishing under wheels.
        const lane = Math.abs((x + drift + W / 3) % (W / 3) - W / 6);
        const rut = clamp01(1 - Math.abs(lane - 26) / 22);
        const polish = rut * rut * (0.62 + stain * 0.62 + coarse * 0.38);
        const water = runoff(u, v) + stain * 0.22 + chip * 0.085 + shoulder * 0.13;
        const pool = clamp01((water - 0.69) * 5.2);
        const wetness = pool * (rain ? 1 : 0.1);
        const stone = chip * 18 + grain * 27 + (grain > 0.46 ? 11 : 0);
        let tone = roadTone + coarse * 13 + stain * 9 + stone * (1 - wetness * 0.78)
          - polish * 9 - tar * 34 - wetness * 17 + shoulder * (dust ? 34 : rain ? -9 : 14);
        let glossLoss = (rain ? 164 : 210) + grain * 24 + chip * 24 + coarse * 14
          - polish * 30 - tar * 52 - pool * (rain ? 104 : 12);
        let relief = 0.5 + (grain * 0.24 + chip * 0.14 + stain * 0.1) *
          (1 - polish * 0.31) * (1 - wetness * 0.94) - tar * 0.18;

        // 15 cm thermoplastic with chipped edges and glass-bead road studs.
        const divider = Math.min(Math.abs(x - 170.5), Math.abs(x - 340.5));
        const lineDist = Math.abs(edgeDist - 14);
        const solid = lineDist < 3.5;
        const dash = divider < 3.5 && phase >= 72 && phase < 162;
        let red = tone + (dust ? 9 : -1) + shoulder * 5;
        let green = tone;
        let blue = tone + (dust ? -11 : rain ? 4 : 1) - shoulder * 6;
        if (solid || dash) {
          const width = solid ? 3.4 - lineDist : 3.05 - divider;
          const paint = clamp01(width + grain * 0.66) *
            clamp01((worn ? 0.66 : 0.81) + stain * 0.31 + grain * 0.29 + chip * 0.32 - tar * 0.55);
          red += (224 - red) * paint;
          green += ((solid ? 210 : 221) - green) * paint;
          blue += ((solid ? 164 : 211) - blue) * paint;
          relief += paint * 0.09;
          glossLoss -= paint * 35;
        } else if (divider < 2 && phase >= 208 && phase < 212) {
          const reflector = phase === 211 && divider < 1;
          red = reflector ? 250 : 76;
          green = reflector ? 215 : 73;
          blue = reflector ? 139 : 68;
          relief += 0.19;
          glossLoss = reflector ? 65 : 140;
        }
        height[i] = relief;
        a[j] = red; a[j + 1] = green; a[j + 2] = blue; a[j + 3] = 255;
        r[j] = r[j + 1] = r[j + 2] = glossLoss;
        r[j + 3] = 255;
      }
    }
    ac.putImageData(albedo, 0, 0);
    rc.putImageData(rough, 0, 0);
    const map = configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(aCv)), true, lowMemory ? 4 : 8);
    const roughnessMap = configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(rCv)), false, 4);
    const normalMap = heightToNormalTexture(THREE, height, W, H, rain ? 1.45 : 1.9);
    for (const texture of [map, roughnessMap, normalMap]) texture.repeat.y = 1 / tiles;
    return { map, normalMap, roughnessMap };
  }

  /* --------------------------------------------------------------------------
   * 4. 512px Procedural Terrain PBR Maps (grass, drygrass, sand, soil, rock,
   *    moss, concrete) — cached per kind, returns { map, normalMap, roughnessMap }
   * -------------------------------------------------------------------------- */
  function makeTerrainPBR(THREE, kind, opts) {
    const key = String(kind || 'grass').toLowerCase() + ((opts && opts.seed) ? ('|' + opts.seed) : '');
    if (TERRAIN_CACHE.has(key)) return TERRAIN_CACHE.get(key);

    const k = String(kind || 'grass').toLowerCase();
    const W = 512, H = 512;
    const seed = hashSeed('terrain|' + key);
    const rng = makeRng(seed);
    const nLow = makePeriodicNoise(seed + 7, 8);
    const nMid = makePeriodicNoise(seed + 19, 16);
    const nFine = makePeriodicNoise(seed + 41, 32);
    const height = new Float32Array(W * H);

    const aCv = document.createElement('canvas');
    aCv.width = W; aCv.height = H;
    const ac = aCv.getContext('2d');

    const rCv = document.createElement('canvas');
    rCv.width = W; rCv.height = H;
    const rc = rCv.getContext('2d');
    let normalStrength = 2.4;

    if (k === 'grass' || k === 'drygrass') {
      const dry = k === 'drygrass';
      ac.fillStyle = dry ? '#7d7545' : '#355c2b';
      ac.fillRect(0, 0, W, H);
      rc.fillStyle = dry ? '#dcdcdc' : '#c6c6c6';
      rc.fillRect(0, 0, W, H);

      // Broad turf moisture/sunlight mottling
      for (let i = 0; i < 42; i++) {
        const mx = rng() * W, my = rng() * H, mr = 32 + rng() * 68;
        const bright = rng() > 0.45;
        drawWrapped(W, mx, my, mr, (px, py) => {
          const mg = ac.createRadialGradient(px, py, 4, px, py, mr);
          if (dry) {
            mg.addColorStop(0, bright ? 'rgba(176,158,92,0.22)' : 'rgba(66,62,36,0.20)');
          } else {
            mg.addColorStop(0, bright ? 'rgba(84,136,52,0.24)' : 'rgba(20,44,18,0.22)');
          }
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ac.fillStyle = mg;
          ac.beginPath(); ac.arc(px, py, mr, 0, Math.PI * 2); ac.fill();
        });
      }

      // Height base
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          height[y * W + x] = 0.35 + nLow(u, v) * 0.16 + nMid(u, v) * 0.18 + (rng() - 0.5) * 0.12;
        }
      }

      // Thousands of layered grass blades with root-to-tip tonal variation
      const bladePalette = dry
        ? ['#6e6838', '#8a7c45', '#a39256', '#b8a566', '#5e5832', '#95874c']
        : ['#264b1f', '#316027', '#3f7631', '#4d8a39', '#5a9642', '#2c5321', '#788444'];
      ac.lineCap = 'round';
      for (let i = 0; i < 6500; i++) {
        const bx = rng() * W, by = rng() * H;
        const len = 5 + rng() * 9;
        const ang = -Math.PI * 0.5 + (rng() - 0.5) * 0.95;
        const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
        ac.strokeStyle = bladePalette[i % bladePalette.length];
        ac.lineWidth = 1.0 + rng() * 1.1;
        drawWrapped(W, bx, by, len + 2, (px, py) => {
          ac.beginPath();
          ac.moveTo(px, py);
          ac.lineTo(px + dx, py + dy);
          ac.stroke();
        });
        // Blade ridge in height map
        const tx = wrapCoord(Math.round(bx + dx * 0.6), W);
        const ty = wrapCoord(Math.round(by + dy * 0.6), H);
        height[ty * W + tx] = Math.min(1, height[ty * W + tx] + 0.28);
      }

      // Fine dew/thatch roughness breakup
      for (let i = 0; i < 1600; i++) {
        const v = dry ? 196 + Math.floor(rng() * 44) : 148 + Math.floor(rng() * 68);
        rc.fillStyle = `rgb(${v},${v},${v})`;
        rc.fillRect(rng() * W, rng() * H, 4, 4);
      }
      normalStrength = 2.6;
    } else if (k === 'sand') {
      const aImg = ac.createImageData(W, H);
      const rImg = rc.createImageData(W, H);
      const ad = aImg.data, rd = rImg.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const warp = (nLow(u, v) - 0.5) * 0.14;
          const ripple = Math.sin((v * 14.0 + warp * 5.0) * Math.PI * 2) * 0.5 + 0.5;
          const micro = nFine(u, v);
          const grit = (rng() - 0.5) * 0.12;
          const hVal = clamp01(0.28 + ripple * 0.42 + micro * 0.22 + grit);
          height[y * W + x] = hVal;

          const i = (y * W + x) * 4;
          const shade = 0.84 + ripple * 0.16 + (micro - 0.5) * 0.10 + grit * 0.35;
          ad[i + 0] = Math.min(255, Math.max(0, Math.round(212 * shade)));
          ad[i + 1] = Math.min(255, Math.max(0, Math.round(182 * shade)));
          ad[i + 2] = Math.min(255, Math.max(0, Math.round(134 * shade)));
          ad[i + 3] = 255;

          // Occasional quartz glint speck with noticeably lower roughness
          const glint = rng() > 0.992 ? -105 : 0;
          const rv = Math.min(255, Math.max(85, Math.round(214 - ripple * 16 + grit * 45 + glint)));
          rd[i + 0] = rd[i + 1] = rd[i + 2] = rv;
          rd[i + 3] = 255;
        }
      }
      ac.putImageData(aImg, 0, 0);
      rc.putImageData(rImg, 0, 0);
      normalStrength = 2.4;
    } else if (k === 'rock') {
      const aImg = ac.createImageData(W, H);
      const rImg = rc.createImageData(W, H);
      const ad = aImg.data, rd = rImg.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          // Tilted geological bedding strata bands + fracture noise
          const warp = (nLow(u, v) - 0.5) * 0.18 + (nMid(u, v) - 0.5) * 0.06;
          const TWO_PI = 6.283185307179586;
          const sCoord = (v * 6.0 + u + warp) % 6.0;
          const sAng = (sCoord < 0 ? sCoord + 6.0 : sCoord) * TWO_PI;
          const sSin = Math.sin(sAng);
          const band = sSin * 0.5 + 0.5;
          const fineBand = Math.sin(sAng * 5.0) * 0.5 + 0.5;
          const frac = nFine(u, v);
          const ledge = sSin < 0 ? -sSin : sSin;
          const crack = ledge < 0.09 ? (ledge / 0.09) : 1.0;
          const grit = (rng() - 0.5) * 0.08;
          const hVal = clamp01((0.35 + band * 0.34 + fineBand * 0.12 + frac * 0.16) * (0.45 + 0.55 * crack) + grit);
          height[y * W + x] = hVal;

          // Blend terracotta sandstone, dusty ochre, and slate-grey mineral bands
          const rBase = 128 + band * 48 - (1 - fineBand) * 16;
          const gBase = 102 + band * 34 - (1 - fineBand) * 14;
          const bBase = 84 + band * 22 + (fineBand > 0.7 ? 10 : -8);
          const mult = (0.72 + crack * 0.28) * (0.90 + frac * 0.20 + grit * 0.4);
          const i = (y * W + x) * 4;
          ad[i + 0] = Math.min(255, Math.max(0, Math.round(rBase * mult)));
          ad[i + 1] = Math.min(255, Math.max(0, Math.round(gBase * mult)));
          ad[i + 2] = Math.min(255, Math.max(0, Math.round(bBase * mult)));
          ad[i + 3] = 255;

          const rv = Math.min(255, Math.max(120, Math.round(212 - band * 26 + (1 - crack) * 28)));
          rd[i + 0] = rd[i + 1] = rd[i + 2] = rv;
          rd[i + 3] = 255;
        }
      }
      ac.putImageData(aImg, 0, 0);
      rc.putImageData(rImg, 0, 0);
      normalStrength = 3.8;
    } else if (k === 'soil') {
      const aImg = ac.createImageData(W, H);
      const rImg = rc.createImageData(W, H);
      const ad = aImg.data, rd = rImg.data;
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const lo = nLow(u, v), mi = nMid(u, v), fi = nFine(u, v);
          const grit = (rng() - 0.5) * 0.14;
          height[y * W + x] = clamp01(0.25 + lo * 0.26 + mi * 0.28 + fi * 0.18 + grit);
          const shade = 0.72 + lo * 0.26 + (mi - 0.5) * 0.18 + grit * 0.25;
          const i = (y * W + x) * 4;
          ad[i + 0] = Math.min(255, Math.max(0, Math.round(126 * shade)));
          ad[i + 1] = Math.min(255, Math.max(0, Math.round(92 * shade)));
          ad[i + 2] = Math.min(255, Math.max(0, Math.round(62 * shade)));
          ad[i + 3] = 255;
          const rv = Math.min(255, Math.max(130, Math.round(224 - (1 - lo) * 44)));
          rd[i + 0] = rd[i + 1] = rd[i + 2] = rv;
          rd[i + 3] = 255;
        }
      }
      ac.putImageData(aImg, 0, 0);
      rc.putImageData(rImg, 0, 0);
      // Small scattered pebbles
      for (let i = 0; i < 240; i++) {
        const px = rng() * W, py = rng() * H, pr = 1.5 + rng() * 3.8;
        const c = 110 + Math.floor(rng() * 68);
        ac.fillStyle = `rgb(${c},${c - 10},${c - 22})`;
        drawWrapped(W, px, py, pr + 1, (dx, dy) => {
          ac.beginPath(); ac.arc(dx, dy, pr, 0, Math.PI * 2); ac.fill();
        });
        height[wrapCoord(Math.round(py), H) * W + wrapCoord(Math.round(px), W)] = 0.92;
      }
      normalStrength = 3.0;
    } else if (k === 'moss') {
      ac.fillStyle = '#254229';
      ac.fillRect(0, 0, W, H);
      rc.fillStyle = '#9e9e9e';
      rc.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          height[y * W + x] = clamp01(0.32 + nLow(u, v) * 0.30 + nMid(u, v) * 0.24 + (rng() - 0.5) * 0.14);
        }
      }
      // Damp moss cushions
      for (let i = 0; i < 120; i++) {
        const mx = rng() * W, my = rng() * H, mr = 14 + rng() * 38;
        const tone = rng();
        drawWrapped(W, mx, my, mr, (px, py) => {
          const mg = ac.createRadialGradient(px, py, 2, px, py, mr);
          mg.addColorStop(0, tone > 0.5 ? 'rgba(66,112,56,0.44)' : 'rgba(28,54,32,0.42)');
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ac.fillStyle = mg;
          ac.beginPath(); ac.arc(px, py, mr, 0, Math.PI * 2); ac.fill();
        });
      }
      // Fallen brown pine needles
      for (let i = 0; i < 950; i++) {
        const nx = rng() * W, ny = rng() * H;
        const ang = rng() * Math.PI * 2, len = 6 + rng() * 8;
        ac.strokeStyle = i % 2 === 0 ? 'rgba(92,66,40,0.68)' : 'rgba(68,48,28,0.64)';
        ac.lineWidth = 1.2;
        ac.beginPath();
        ac.moveTo(nx, ny);
        ac.lineTo(nx + Math.cos(ang) * len, ny + Math.sin(ang) * len);
        ac.stroke();
      }
      for (let i = 0; i < 1400; i++) {
        const v = 108 + Math.floor(rng() * 88);
        rc.fillStyle = `rgb(${v},${v},${v})`;
        rc.fillRect(rng() * W, rng() * H, 4, 4);
      }
      normalStrength = 2.8;
    } else {
      // 'concrete': brushed promenade / sidewalk slab with joints & weathering
      ac.fillStyle = '#aba69c';
      ac.fillRect(0, 0, W, H);
      rc.fillStyle = '#c8c8c8';
      rc.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          const joint = (x % 128 < 3 || y % 128 < 3);
          const brush = (nMid(u * 2, v * 0.5) - 0.5) * 0.14;
          height[y * W + x] = joint ? 0.12 : clamp01(0.68 + brush + (rng() - 0.5) * 0.16);
        }
      }
      for (let i = 0; i < 6000; i++) {
        const lum = rng();
        ac.fillStyle = lum > 0.5 ? 'rgba(255,252,246,0.08)' : 'rgba(40,38,34,0.09)';
        ac.fillRect(rng() * W, rng() * H, 2.5, 2.5);
      }
      // Slab joints & corner damp grime
      ac.strokeStyle = 'rgba(46,44,40,0.52)';
      ac.lineWidth = 3;
      for (let j = 0; j < W; j += 128) {
        ac.beginPath(); ac.moveTo(j, 0); ac.lineTo(j, H); ac.stroke();
        ac.beginPath(); ac.moveTo(0, j); ac.lineTo(W, j); ac.stroke();
      }
      for (let i = 0; i < 18; i++) {
        const mx = rng() * W, my = rng() * H, mr = 24 + rng() * 52;
        drawWrapped(W, mx, my, mr, (px, py) => {
          const mg = ac.createRadialGradient(px, py, 2, px, py, mr);
          mg.addColorStop(0, 'rgba(54,50,44,0.14)');
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ac.fillStyle = mg;
          ac.beginPath(); ac.arc(px, py, mr, 0, Math.PI * 2); ac.fill();
        });
      }
      normalStrength = 2.6;
    }

    const map = configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(aCv)), true, 4);
    const roughnessMap = configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(rCv)), false, 2);
    const normalMap = heightToNormalTexture(THREE, height, W, H, normalStrength);
    const out = { map, normalMap, roughnessMap };
    TERRAIN_CACHE.set(key, out);
    return out;
  }

  /* --------------------------------------------------------------------------
   * 5. Alpha-Cutout Foliage Textures & Layered Leaf-Card Trees
   * -------------------------------------------------------------------------- */
  function makeFoliageTextures(THREE) {
    if (FOLIAGE_TEX_CACHE.size > 0) {
      return {
        palmFrond: FOLIAGE_TEX_CACHE.get('palmFrond'),
        pineBranch: FOLIAGE_TEX_CACHE.get('pineBranch'),
        broadLeaf: FOLIAGE_TEX_CACHE.get('broadLeaf')
      };
    }

    const makeTex = (drawFn) => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);
      drawFn(ctx);
      const t = markOwned(new THREE.CanvasTexture(cv));
      if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    else t.encoding = THREE.sRGBEncoding;
      return t;
    };

    const palmFrond = makeTex((c) => {
      // Curved central rib with sunlit highlight
      c.strokeStyle = '#3c5a20';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(128, 250);
      c.quadraticCurveTo(128, 120, 128, 14);
      c.stroke();
      c.strokeStyle = '#5c7c32';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(127, 248);
      c.quadraticCurveTo(127, 120, 127, 16);
      c.stroke();
      // Feather leaflets with tonal depth & tip highlights
      for (let i = 0; i < 22; i++) {
        const t = i / 21;
        const y = 236 - t * 214;
        const len = Math.sin(t * Math.PI * 0.92 + 0.14) * 110;
        for (const s of [-1, 1]) {
          const lg = c.createLinearGradient(128, y, 128 + s * len, y + 18);
          lg.addColorStop(0, i % 2 === 0 ? '#27521d' : '#336624');
          lg.addColorStop(0.7, i % 2 === 0 ? '#3a742b' : '#4a8834');
          lg.addColorStop(1, '#5d933a');
          c.fillStyle = lg;
          c.beginPath();
          c.moveTo(128, y);
          c.quadraticCurveTo(128 + s * len * 0.55, y - 10, 128 + s * len, y + 19);
          c.quadraticCurveTo(128 + s * len * 0.52, y + 4, 128, y + 6);
          c.closePath();
          c.fill();
        }
      }
    });

    const pineBranch = makeTex((c) => {
      const rng = makeRng(7711);
      // Central woody stem
      c.strokeStyle = '#3c2b1e';
      c.lineWidth = 6;
      c.beginPath(); c.moveTo(128, 236); c.lineTo(128, 34); c.stroke();
      for (let i = 0; i < 7; i++) {
        const cy = 216 - i * 28;
        const span = 114 - i * 13;
        c.fillStyle = i % 2 === 0 ? '#153421' : '#1d442c';
        c.beginPath();
        c.moveTo(128, cy - 30);
        c.lineTo(128 + span, cy + 20);
        c.lineTo(128, cy + 6);
        c.lineTo(128 - span, cy + 20);
        c.closePath();
        c.fill();
        // Pine needle tufts catching sky light
        c.lineWidth = 2.6;
        for (let n = 0; n < 22; n++) {
          const sx = 128 + (rng() * 2 - 1) * span * 0.92;
          const sy = cy - 6 + rng() * 24;
          c.strokeStyle = n % 3 === 0 ? '#3b7248' : '#2a5a38';
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + (rng() - 0.5) * 18, sy + 12 + rng() * 10);
          c.stroke();
        }
      }
    });

    const broadLeaf = makeTex((c) => {
      const rng = makeRng(4499);
      // Subtle radiating inner twig structure
      c.strokeStyle = '#3b2c1f';
      c.lineWidth = 3.5;
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2 + 0.3;
        c.beginPath();
        c.moveTo(128, 128);
        c.lineTo(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62);
        c.stroke();
      }
      const greens = ['#1c4420', '#255628', '#316a32', '#3f7c38', '#4d8e40', '#234c24'];
      for (let i = 0; i < 48; i++) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * 82;
        const lx = 128 + Math.cos(a) * r;
        const ly = 128 + Math.sin(a) * r;
        const rad = 18 + rng() * 24;
        c.fillStyle = greens[i % greens.length];
        c.beginPath();
        c.ellipse(lx, ly, rad, rad * 0.62, a, 0, Math.PI * 2);
        c.fill();
        if (i % 3 === 0) {
          c.strokeStyle = 'rgba(130,180,98,0.28)';
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(lx - Math.cos(a) * rad * 0.7, ly - Math.sin(a) * rad * 0.7);
          c.lineTo(lx + Math.cos(a) * rad * 0.7, ly + Math.sin(a) * rad * 0.7);
          c.stroke();
        }
      }
    });

    FOLIAGE_TEX_CACHE.set('palmFrond', palmFrond);
    FOLIAGE_TEX_CACHE.set('pineBranch', pineBranch);
    FOLIAGE_TEX_CACHE.set('broadLeaf', broadLeaf);
    return { palmFrond, pineBranch, broadLeaf };
  }

  function getCachedGeo(key, factory) {
    let g = SHARED_GEO.get(key);
    if (!g) {
      g = markShared(factory());
      SHARED_GEO.set(key, g);
    }
    return g;
  }

  function getCachedMat(key, factory) {
    let m = FOLIAGE_MAT_CACHE.get(key);
    if (!m) {
      m = markShared(factory());
      FOLIAGE_MAT_CACHE.set(key, m);
    }
    return m;
  }

  function makeFoliageTree(THREE, kind, seed) {
    const texs = makeFoliageTextures(THREE);
    const rng = makeRng((seed | 0) + hashSeed(kind || 'neem'));
    const g = new THREE.Group();
    const isPalm = kind === 'palm';
    const trunkMat = getCachedMat(isPalm ? 'palmTrunkMat' : 'woodTrunkMat', () =>
      new THREE.MeshLambertMaterial({ color: isPalm ? 0x5c4632 : 0x3a2a1e })
    );

    if (isPalm) {
      const h = 6.6 + rng() * 2.4;
      const trunk = new THREE.Mesh(
        getCachedGeo('palmTrunk', () => new THREE.CylinderGeometry(0.14, 0.28, 1, 7)),
        trunkMat
      );
      trunk.scale.set(1, h, 1);
      trunk.position.y = h * 0.5;
      trunk.rotation.z = (rng() - 0.5) * 0.14;
      trunk.castShadow = true;
      g.add(trunk);

      const frondMat = getCachedMat('palmFrondMat', () => new THREE.MeshLambertMaterial({
        map: texs.palmFrond,
        alphaTest: 0.40,
        side: THREE.DoubleSide
      }));
      const frondGeo = getCachedGeo('palmFrondCard', () => {
        const pg = new THREE.PlaneGeometry(2.1, 3.6);
        pg.translate(0, 1.8, 0);
        return pg;
      });
      for (let i = 0; i < 8; i++) {
        const card = new THREE.Mesh(frondGeo, frondMat);
        card.position.set(0, h - 0.15, 0);
        card.rotation.y = (i / 8) * Math.PI * 2 + rng() * 0.2;
        card.rotation.x = 1.05 + (i % 2) * 0.32;
        g.add(card);
      }
    } else if (kind === 'pine') {
      const h = 6.0 + rng() * 2.5;
      const trunk = new THREE.Mesh(
        getCachedGeo('pineTrunk', () => new THREE.CylinderGeometry(0.16, 0.28, 1, 7)),
        trunkMat
      );
      trunk.scale.set(1, h * 0.55, 1);
      trunk.position.y = h * 0.275;
      trunk.castShadow = true;
      g.add(trunk);

      const branchMat = getCachedMat('pineBranchMat', () => new THREE.MeshLambertMaterial({
        map: texs.pineBranch,
        alphaTest: 0.42,
        side: THREE.DoubleSide
      }));
      const cardGeo = getCachedGeo('pineCard', () => new THREE.PlaneGeometry(4.6, 5.8));
      for (let i = 0; i < 3; i++) {
        const card = new THREE.Mesh(cardGeo, branchMat);
        card.position.y = h * 0.56;
        card.rotation.y = (i / 3) * Math.PI;
        card.castShadow = true;
        g.add(card);
      }
    } else {
      // Broadleaf neem / banyan
      const h = 5.4 + rng() * 1.8;
      const trunk = new THREE.Mesh(
        getCachedGeo('neemTrunk', () => new THREE.CylinderGeometry(0.20, 0.34, 1, 7)),
        trunkMat
      );
      trunk.scale.set(1, h * 0.52, 1);
      trunk.position.y = h * 0.26;
      trunk.castShadow = true;
      g.add(trunk);

      const leafMat = getCachedMat('broadLeafMat', () => new THREE.MeshLambertMaterial({
        map: texs.broadLeaf,
        alphaTest: 0.42,
        side: THREE.DoubleSide
      }));
      const leafGeo = getCachedGeo('leafCard', () => new THREE.PlaneGeometry(4.2, 4.2));
      for (let i = 0; i < 4; i++) {
        const card = new THREE.Mesh(leafGeo, leafMat);
        card.position.set((rng() - 0.5) * 0.8, h * 0.68 + (rng() - 0.5) * 0.8, (rng() - 0.5) * 0.8);
        card.rotation.set((rng() - 0.5) * 0.5, (i / 4) * Math.PI, (rng() - 0.5) * 0.25);
        card.castShadow = true;
        g.add(card);
      }
    }
    g.userData.kind = kind || 'neem';
    return g;
  }

  /* --------------------------------------------------------------------------
   * 6. 512px Procedural Building Facade PBR Maps (Albedo + Normal + Roughness)
   *    Styles: 'brick', 'sandstone', 'glass', 'plaster', 'tile', 'timber', 'stone'
   * -------------------------------------------------------------------------- */
  function makeFacadePBR(THREE, style) {
    const key = style || 'plaster';
    if (FACADE_CACHE.has(key)) return FACADE_CACHE.get(key);
    const W = 512, H = 512;
    const seed = hashSeed('facade|' + key);
    const rng = makeRng(seed);
    const nMid = makePeriodicNoise(seed + 13, 16);
    const height = new Float32Array(W * H);

    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');

    const rCv = document.createElement('canvas');
    rCv.width = W; rCv.height = H;
    const rc = rCv.getContext('2d');
    let normalStrength = 2.4;

    if (key === 'brick') {
      // Fine sandy recessed mortar base with realistic small brick courses (64 rows × 33 cols)
      c.fillStyle = '#9a8a76';
      c.fillRect(0, 0, W, H);
      rc.fillStyle = '#dcdcdc';
      rc.fillRect(0, 0, W, H);
      for (let row = 0; row < 64; row++) {
        const y = row * 8;
        const off = (row % 2) * 8;
        for (let col = -1; col < 33; col++) {
          const x = col * 16 + off;
          const v = 0.80 + rng() * 0.34;
          const clinker = rng() > 0.91 ? 0.74 : 1.0;
          const rr = Math.round(142 * v * clinker);
          const gg = Math.round(62 * v * clinker);
          const bb = Math.round(46 * v * clinker);
          c.fillStyle = `rgb(${rr},${gg},${bb})`;
          c.fillRect(x + 1, y + 1, 14, 6);
          const rv = 178 + Math.floor(rng() * 44);
          rc.fillStyle = `rgb(${rv},${rv},${rv})`;
          rc.fillRect(x + 1, y + 1, 14, 6);
        }
      }
      // Subtle vertical weathering/damp streaks
      for (let i = 0; i < 16; i++) {
        const sx = rng() * W, sw = 10 + rng() * 24;
        const sg = c.createLinearGradient(sx, 0, sx, H);
        sg.addColorStop(0, 'rgba(30,22,18,0.16)');
        sg.addColorStop(0.5, 'rgba(30,22,18,0.04)');
        sg.addColorStop(1, 'rgba(220,210,190,0.08)');
        c.fillStyle = sg;
        c.fillRect(sx, 0, sw, H);
      }
      for (let y = 0; y < H; y++) {
        const rowOff = ((y >> 4) % 2) * 16;
        for (let x = 0; x < W; x++) {
          const mortar = (y % 16 <= 1) || (((x + rowOff) % 32) <= 1);
          height[y * W + x] = mortar ? 0.16 : 0.74 + (rng() - 0.5) * 0.16;
        }
      }
      normalStrength = 3.0;
    } else if (key === 'sandstone') {
      c.fillStyle = '#a0845c';
      c.fillRect(0, 0, W, H);
      rc.fillStyle = '#d4d4d4';
      rc.fillRect(0, 0, W, H);
      for (let row = 0; row < 16; row++) {
        const y = row * 32;
        const off = (row % 2) * 32;
        for (let col = -1; col < 9; col++) {
          const x = col * 64 + off;
          const v = 0.86 + rng() * 0.22;
          c.fillStyle = `rgb(${Math.round(202 * v)},${Math.round(166 * v)},${Math.round(118 * v)})`;
          c.fillRect(x + 1, y + 1, 62, 30);
          // Subtle sedimentary bedding streak inside block
          c.fillStyle = rng() > 0.5 ? 'rgba(130,96,60,0.14)' : 'rgba(255,238,204,0.10)';
          c.fillRect(x + 1, y + 8 + Math.floor(rng() * 14), 62, 3);
          const rv = 172 + Math.floor(rng() * 38);
          rc.fillStyle = `rgb(${rv},${rv},${rv})`;
          rc.fillRect(x + 1, y + 1, 62, 30);
        }
      }
      for (let y = 0; y < H; y++) {
        const rowOff = ((y >> 5) % 2) * 32;
        for (let x = 0; x < W; x++) {
          const joint = (y % 32 < 2) || (((x + rowOff) % 64) < 2);
          height[y * W + x] = joint ? 0.22 : 0.72 + (nMid(x / W, y / H) - 0.5) * 0.14 + (rng() - 0.5) * 0.08;
        }
      }
      normalStrength = 2.6;
    } else if (key === 'glass') {
      c.fillStyle = '#1d2e3d';
      c.fillRect(0, 0, W, H);
      // Aluminum mullions = rougher matte than glossy glass panes
      rc.fillStyle = '#8c8c8c';
      rc.fillRect(0, 0, W, H);
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const x = col * 64 + 4, y = row * 64 + 4;
          const isLit = rng() > 0.78;
          const g = c.createLinearGradient(x, y, x, y + 56);
          if (isLit) {
            g.addColorStop(0, '#628aa8');
            g.addColorStop(0.55, '#867856');
            g.addColorStop(1, '#32424d');
          } else {
            g.addColorStop(0, rng() > 0.35 ? '#527da0' : '#355876');
            g.addColorStop(0.5, '#2b4963');
            g.addColorStop(1, '#162433');
          }
          c.fillStyle = g;
          c.fillRect(x, y, 56, 56);
          // Subtle diagonal sky specular reflection band
          c.fillStyle = 'rgba(220,238,255,0.08)';
          c.fillRect(x, y + 6, 56, 8);
          // Spandrel crossbar
          c.fillStyle = 'rgba(18,28,38,0.45)';
          c.fillRect(x, y + 40, 56, 16);
          rc.fillStyle = '#1a1a1a';
          rc.fillRect(x, y, 56, 56);
        }
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const mullion = (x % 64 < 4 || y % 64 < 4 || y % 64 > 59 || x % 64 > 59);
          height[y * W + x] = mullion ? 0.94 : 0.28;
        }
      }
      normalStrength = 2.8;
    } else if (key === 'tile') {
      // Glazed Multan/Sindhi terracotta-cobalt geometric tile facade
      c.fillStyle = '#d4cab8';
      c.fillRect(0, 0, W, H);
      rc.fillStyle = '#4c4c4c';
      rc.fillRect(0, 0, W, H);
      const S = 64;
      for (let row = 0; row < H / S; row++) {
        for (let col = 0; col < W / S; col++) {
          const x = col * S, y = row * S;
          c.fillStyle = (row + col) % 2 === 0 ? '#1b4d78' : '#256e78';
          c.fillRect(x + 2, y + 2, S - 4, S - 4);
          // Cream inner diamond motif
          c.fillStyle = '#e2d7be';
          c.beginPath();
          c.moveTo(x + S * 0.5, y + 10);
          c.lineTo(x + S - 10, y + S * 0.5);
          c.lineTo(x + S * 0.5, y + S - 10);
          c.lineTo(x + 10, y + S * 0.5);
          c.closePath();
          c.fill();
          c.fillStyle = '#c45b33';
          c.beginPath();
          c.arc(x + S * 0.5, y + S * 0.5, 9, 0, Math.PI * 2);
          c.fill();
        }
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const grout = (x % S < 3 || y % S < 3);
          height[y * W + x] = grout ? 0.18 : 0.78 + (rng() - 0.5) * 0.04;
        }
      }
      rc.fillStyle = '#dcdcdc';
      for (let g = 0; g < W; g += S) {
        rc.fillRect(g, 0, 3, H);
        rc.fillRect(0, g, W, 3);
      }
      normalStrength = 2.6;
    } else if (key === 'timber') {
      // Weathered walnut/deodar horizontal timber planks for jharokas & hill cottages
      c.fillStyle = '#5a3d28';
      c.fillRect(0, 0, W, H);
      rc.fillStyle = '#c4c4c4';
      rc.fillRect(0, 0, W, H);
      for (let row = 0; row < 16; row++) {
        const y = row * 32;
        const v = 0.80 + rng() * 0.34;
        c.fillStyle = `rgb(${Math.round(98 * v)},${Math.round(64 * v)},${Math.round(40 * v)})`;
        c.fillRect(0, y + 1, W, 30);
        // Longitudinal wood grain streaks
        for (let g = 0; g < 14; g++) {
          const gy = y + 2 + rng() * 26;
          c.strokeStyle = g % 2 === 0 ? 'rgba(34,20,10,0.28)' : 'rgba(170,126,84,0.14)';
          c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy + (rng() - 0.5) * 2); c.stroke();
        }
        const rv = 166 + Math.floor(rng() * 52);
        rc.fillStyle = `rgb(${rv},${rv},${rv})`;
        rc.fillRect(0, y + 1, W, 30);
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const seam = (y % 32 < 2);
          const grain = Math.sin(y * 0.65 + nMid(x / W, y / H) * 4.5) * 0.08;
          height[y * W + x] = seam ? 0.14 : clamp01(0.68 + grain + (rng() - 0.5) * 0.08);
        }
      }
      normalStrength = 2.6;
    } else if (key === 'stone') {
      // Dressed ashlar masonry blocks for historic forts & hillside retaining walls
      c.fillStyle = '#706a62';
      c.fillRect(0, 0, W, H);
      rc.fillStyle = '#d8d8d8';
      rc.fillRect(0, 0, W, H);
      for (let row = 0; row < 12; row++) {
        const y = Math.round(row * (H / 12));
        const rh = Math.round(H / 12);
        const off = (row % 2) * 42;
        for (let col = -1; col < 8; col++) {
          const x = col * 84 + off;
          const v = 0.78 + rng() * 0.34;
          c.fillStyle = `rgb(${Math.round(134 * v)},${Math.round(126 * v)},${Math.round(114 * v)})`;
          c.fillRect(x + 2, y + 2, 80, rh - 4);
        }
      }
      for (let i = 0; i < 4200; i++) {
        c.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(24,22,20,0.12)';
        c.fillRect(rng() * W, rng() * H, 3, 3);
      }
      for (let y = 0; y < H; y++) {
        const rh = H / 12;
        const row = Math.floor(y / rh);
        const off = (row % 2) * 42;
        for (let x = 0; x < W; x++) {
          const seam = ((y % Math.round(rh)) < 3) || (((x + off) % 84) < 3);
          height[y * W + x] = seam ? 0.16 : clamp01(0.72 + (nMid(x / W, y / H) - 0.5) * 0.24 + (rng() - 0.5) * 0.10);
        }
      }
      normalStrength = 3.2;
    } else {
      // 'plaster': weathered lime-stucco with trowel texture & subtle damp staining
      c.fillStyle = '#cfc2ab';
      c.fillRect(0, 0, W, H);
      rc.fillStyle = '#dcdcdc';
      rc.fillRect(0, 0, W, H);
      for (let i = 0; i < 36; i++) {
        const mx = rng() * W, my = rng() * H, mr = 28 + rng() * 64;
        const light = rng() > 0.5;
        drawWrapped(W, mx, my, mr, (px, py) => {
          const mg = c.createRadialGradient(px, py, 4, px, py, mr);
          mg.addColorStop(0, light ? 'rgba(255,250,238,0.14)' : 'rgba(84,68,52,0.14)');
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = mg;
          c.beginPath(); c.arc(px, py, mr, 0, Math.PI * 2); c.fill();
        });
      }
      for (let i = 0; i < 4800; i++) {
        const lum = rng();
        c.fillStyle = lum > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(60,48,36,0.09)';
        c.fillRect(rng() * W, rng() * H, 4, 4);
      }
      // Subtle hairline stucco cracks
      c.strokeStyle = 'rgba(72,60,48,0.28)';
      c.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        let cx = rng() * W, cy = rng() * H;
        c.beginPath(); c.moveTo(cx, cy);
        for (let s = 0; s < 9; s++) {
          cx += (rng() - 0.5) * 24;
          cy += rng() * 22;
          c.lineTo(cx, cy);
        }
        c.stroke();
      }
      for (let y = 0; y < H; y++) {
        const v = y / H;
        for (let x = 0; x < W; x++) {
          const u = x / W;
          height[y * W + x] = clamp01(0.5 + (nMid(u, v) - 0.5) * 0.24 + (rng() - 0.5) * 0.18);
        }
      }
      normalStrength = 2.2;
    }

    const map = configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(cv)), true, 4);
    const roughnessMap = configureRepeatTexture(THREE, markOwned(new THREE.CanvasTexture(rCv)), false, 2);
    const normalMap = heightToNormalTexture(THREE, height, W, H, normalStrength);
    const out = { map, normalMap, roughnessMap };
    FACADE_CACHE.set(key, out);
    return out;
  }

  window.NFSThreeShaders = {
    makeAtmosphericSkyMesh,
    createWaterMaterial,
    updateWaterMaterial,
    makeRoadPBR,
    makeTerrainPBR,
    makeFoliageTextures,
    makeFoliageTree,
    makeFacadePBR
  };
})();
