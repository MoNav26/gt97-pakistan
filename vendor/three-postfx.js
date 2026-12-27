/* ============================================================================
 * NFS II — PAKISTAN : vendor/three-postfx.js
 * WebGL post-processing with a WebGL 2 depth pass and WebGL 1 colour fallback.
 *   Pass 1: Render scene into sceneRT
 *   Pass 2: Bright-pass extract + separable H/V 9-tap Gaussian bloom
 *   Pass 3: Composite with HDR bloom, speed-scaled radial motion blur,
 *           subtle nitro chromatic aberration, filmic tone-map & vignette.
 * Auto-bypasses cleanly to renderer.render() on low tier or WebGL failures.
 * ============================================================================ */
(function () {
  'use strict';

  function create(renderer) {
    const THREE = window.THREE;
    if (!renderer || !THREE || !THREE.WebGLRenderTarget || !THREE.ShaderMaterial) {
      return {
        resize: function () {},
        render: function (r, scene, camera) { r.render(scene, camera); },
        dispose: function () {}
      };
    }

    const depthEffects = !!(window.GTGeospatial && renderer.capabilities.isWebGL2);
    let ok = true;
    let sceneRT = null;
    let bloomRT1 = null;
    let bloomRT2 = null;
    let w = 0, h = 0;

    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    const vtx = [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = vec4(position.xy, 0.0, 1.0);',
      '}'
    ].join('\n');

    const brightMat = new THREE.ShaderMaterial({
      uniforms: {
        tInput: { value: null },
        uThreshold: { value: 0.78 }
      },
      vertexShader: vtx,
      fragmentShader: [
        'precision mediump float;',
        'varying vec2 vUv;',
        'uniform sampler2D tInput;',
        'uniform float uThreshold;',
        'void main() {',
        '  vec3 c = texture2D(tInput, vUv).rgb;',
        '  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));',
        '  float knee = smoothstep(uThreshold, uThreshold + 0.25, luma);',
        '  gl_FragColor = vec4(c * knee, 1.0);',
        '}'
      ].join('\n'),
      depthTest: false,
      depthWrite: false
    });

    const blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tInput: { value: null },
        uDir: { value: new THREE.Vector2(1 / 256, 0) }
      },
      vertexShader: vtx,
      fragmentShader: [
        'precision mediump float;',
        'varying vec2 vUv;',
        'uniform sampler2D tInput;',
        'uniform vec2 uDir;',
        'void main() {',
        '  vec3 sum = texture2D(tInput, vUv).rgb * 0.227027;',
        '  sum += texture2D(tInput, vUv + uDir * 1.3846).rgb * 0.316216;',
        '  sum += texture2D(tInput, vUv - uDir * 1.3846).rgb * 0.316216;',
        '  sum += texture2D(tInput, vUv + uDir * 3.2308).rgb * 0.070270;',
        '  sum += texture2D(tInput, vUv - uDir * 3.2308).rgb * 0.070270;',
        '  gl_FragColor = vec4(sum, 1.0);',
        '}'
      ].join('\n'),
      depthTest: false,
      depthWrite: false
    });

    const compMat = new THREE.ShaderMaterial({
      defines: depthEffects ? { GT_DEPTH: 1 } : {},
      uniforms: {
        tDepth: { value: null },
        uClip: { value: new THREE.Vector2(.2,1000) },
        uLens: { value: new THREE.Vector2() },
        uWet: { value: 0 },
        uQuality: { value: 0 },
        tScene: { value: null },
        tBloom: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uBloomStrength: { value: 0.44 },
        uMotionBlur: { value: 0.0 },
        uChroma: { value: 0.0 },
        uNight: { value: 0.0 }
      },
      vertexShader: vtx,
      fragmentShader: [
        '#ifdef GL_FRAGMENT_PRECISION_HIGH',
        'precision highp float;',
        '#else',
        'precision mediump float;',
        '#endif',
        'varying vec2 vUv;',
        'uniform sampler2D tScene;',
        'uniform sampler2D tBloom;',
        '#ifdef GT_DEPTH',
        'uniform sampler2D tDepth;',
        'uniform vec2 uClip, uLens;',
        'uniform float uWet, uQuality;',
        '#endif',
        'uniform vec2 uTexel;',
        'uniform float uBloomStrength;',
        'uniform float uMotionBlur;',
        'uniform float uChroma;',
        'uniform float uNight;',
        '#ifdef GT_DEPTH',
        'float viewDistance(vec2 uv) {',
        '  float depth=texture2D(tDepth,uv).r;',
        '  return uClip.x*uClip.y / (uClip.y - depth*(uClip.y-uClip.x));',
        '}',
        'vec3 viewPoint(vec2 uv) {return vec3((uv*2.-1.)*uLens,-1.)*viewDistance(uv);}',
        // Use the smaller slope on each side so foreground edges do not
        // borrow the normal of a different surface behind them.
        'vec3 localNormal(vec3 p) {',
        '  vec3 E=viewPoint(vUv+vec2(uTexel.x,0.))-p, W=p-viewPoint(vUv-vec2(uTexel.x,0.));',
        '  vec3 N=viewPoint(vUv+vec2(0.,uTexel.y))-p, S=p-viewPoint(vUv-vec2(0.,uTexel.y));',
        '  return normalize(cross(abs(E.z)<abs(W.z)?E:W,abs(N.z)<abs(S.z)?N:S));',
        '}',
        'vec3 shadeContacts(vec3 rgb) {',
        '  vec3 p=viewPoint(vUv);',
        '  if(p.z < -105. || p.z>-.5) return rgb;',
        '  vec3 norm=localNormal(p);',
        '  float radius=clamp(-p.z*.075,.42,1.45);',
        '  vec2 spread=min(vec2(.052),radius/(-2.*p.z*uLens));',
        '  vec2 v=vec2(.7071,.7071); float ao=0.;',
        '  for(int i=0;i<10;i++){',
        '    vec3 dir=viewPoint(vUv+v*spread*(float(i)+1.)*.10)-p;',
        '    float len=max(.001,length(dir));',
        '    ao+=max(0.,(dot(norm,dir)-.016)/len-.08)*(1.-smoothstep(.32*radius,1.35*radius,len));',
        '    v=mat2(-.7374,.6755,-.6755,-.7374)*v;',
        '  }',
        '  rgb*=1.-min(.44,.19*ao)*(1.-smoothstep(42.,105.,-p.z));',
        // Only trace glossy reflections on nearby upward-facing, wet ground.
        '  if(uWet>.08 && uQuality>.5 && p.y<-.8 && norm.y>.90 && p.z>-40.) {',
        '    vec3 ray=reflect(normalize(p),norm);',
        '    float previous=-1.;',
        '    for(int i=0;i<14;i++){',
        '      float t=.17+.155*float((i+1)*(i+1));',
        '      vec3 probe=p+norm*.07+t*ray;',
        '      if(probe.z>-.2) break;',
        '      vec2 uv=.5-.5*probe.xy/(probe.z*uLens);',
        '      if(any(greaterThan(abs(uv-.5),vec2(.497)))) break;',
        '      float diff=-probe.z-viewDistance(uv);',
        '      if(previous<0. && diff>0. && diff<.45+.19*t){',
        '        float edge=1.-smoothstep(.38,.5,max(abs(uv.x-.5),abs(uv.y-.5)));',
        '        vec2 offset=uTexel*vec2(1.,2.)*(1.+t*.12);',
        '        vec3 reflection=(texture2D(tScene,uv).rgb*2.+texture2D(tScene,uv+offset).rgb+texture2D(tScene,uv-offset).rgb)*.25;',
        '        rgb=mix(rgb,reflection,uWet*edge*.31*(1.-smoothstep(16.,38.,-p.z)));',
        '        break;',
        '      }',
        '      previous=diff;',
        '    }',
        '  }',
        '  return rgb;',
        '}',
        '#endif',
        'float lumaOf(vec3 c) { return dot(sqrt(clamp(c, 0.0, 1.0)), vec3(0.299, 0.587, 0.114)); }',
        '// Lightweight single-pass FXAA to remove shimmering jaggies on poles/curbs/windows',
        'vec3 sampleFXAA(sampler2D tex, vec2 uv, vec2 px) {',
        '  vec3 rgbM  = texture2D(tex, uv).rgb;',
        '  vec3 rgbNW = texture2D(tex, uv + vec2(-1.0, -1.0) * px).rgb;',
        '  vec3 rgbNE = texture2D(tex, uv + vec2( 1.0, -1.0) * px).rgb;',
        '  vec3 rgbSW = texture2D(tex, uv + vec2(-1.0,  1.0) * px).rgb;',
        '  vec3 rgbSE = texture2D(tex, uv + vec2( 1.0,  1.0) * px).rgb;',
        '  float lM  = lumaOf(rgbM);',
        '  float lNW = lumaOf(rgbNW); float lNE = lumaOf(rgbNE);',
        '  float lSW = lumaOf(rgbSW); float lSE = lumaOf(rgbSE);',
        '  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));',
        '  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));',
        '  if ((lMax - lMin) < max(0.04, lMax * 0.11)) return rgbM;',
        '  vec2 dir;',
        '  dir.x = -((lNW + lNE) - (lSW + lSE));',
        '  dir.y =  ((lNW + lSW) - (lNE + lSE));',
        '  float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);',
        '  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);',
        '  dir = clamp(dir * rcpDirMin, vec2(-6.0), vec2(6.0)) * px;',
        '  vec3 rgbA = 0.5 * (texture2D(tex, uv + dir * (1.0/3.0 - 0.5)).rgb + texture2D(tex, uv + dir * (2.0/3.0 - 0.5)).rgb);',
        '  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tex, uv + dir * -0.5).rgb + texture2D(tex, uv + dir * 0.5).rgb);',
        '  float lB = lumaOf(rgbB);',
        '  return (lB < lMin || lB > lMax) ? rgbA : rgbB;',
        '}',
        'vec3 acesApprox(vec3 x) {',
        '  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);',
        '}',
        'void main() {',
        '  vec2 center = vUv - 0.5;',
        '  float dist = length(center);',
        '  vec2 dir = center * (dist + 0.001);',
        '',
        '  vec3 col;',
        '  if (uMotionBlur > 0.002) {',
        '    vec2 stepV = dir * uMotionBlur * 0.028;',
        '    col = sampleFXAA(tScene, vUv, uTexel) * 0.42;',
        '    col += texture2D(tScene, vUv - stepV * 0.5).rgb * 0.24;',
        '    col += texture2D(tScene, vUv - stepV * 1.0).rgb * 0.19;',
        '    col += texture2D(tScene, vUv - stepV * 1.6).rgb * 0.15;',
        '  } else {',
        '    col = sampleFXAA(tScene, vUv, uTexel);',
        '  }',
        '',
        '  if (uChroma > 0.0005) {',
        '    vec2 ca = dir * uChroma * 0.008;',
        '    col.r = mix(col.r, texture2D(tScene, vUv + ca).r, 0.72);',
        '    col.b = mix(col.b, texture2D(tScene, vUv - ca).b, 0.72);',
        '  }',
        '',
        '#ifdef GT_DEPTH',
        '  col=shadeContacts(col);',
        '#endif',
        '  vec3 bloom = texture2D(tBloom, vUv).rgb;',
        '  col += bloom * uBloomStrength;',
        '',
        '  // Filmic ACES calibrated for sRGB output + cool-twilight shadow / warm-sodium highlight split tone',
        '  col = acesApprox(col * mix(0.67, 0.51, uNight));',
        '  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));',
        '  col = mix(col, col * vec3(0.88, 0.94, 1.12), (1.0 - smoothstep(0.04, 0.38, luma)) * (0.18 + uNight * 0.56));',
        '  col = mix(col, col * vec3(1.08, 1.00, 0.90), smoothstep(0.50, 0.96, luma) * (0.22 + uNight * 0.36));',
        '  col = mix(vec3(luma), col, mix(1.015, 1.09, uNight));',
        '',
        '  // Clean cinematic edge vignette',
        '  float vig = 1.0-smoothstep(0.32,1.02,dist*1.12);',
        '  col *= mix(0.68, 1.0, vig);',
        '  // Encode linear HDR/ACES output to sRGB (Three.js skips outputEncoding on custom ShaderMaterials)',
        '  col = mix(col * 12.92, 1.055 * pow(max(col, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), col));',
        '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
        '}'
      ].join('\n'),
      depthTest: false,
      depthWrite: false
    });

    const quadScene = new THREE.Scene();
    const quadMesh = new THREE.Mesh(quadGeo, compMat);
    quadScene.add(quadMesh);

    // Prefer HalfFloatType HDR render targets ONLY when GPU supports rendering to float/half-float buffers
    let rtType = THREE.UnsignedByteType;
    let rtChecked = false;
    try {
      const caps = renderer.capabilities;
      const ext = renderer.extensions;
      const canRenderHalf = caps && caps.isWebGL2
        ? !!(ext && (ext.get('EXT_color_buffer_float') || ext.get('EXT_color_buffer_half_float')))
        : !!(ext && ext.get('OES_texture_half_float') && ext.get('OES_texture_half_float_linear') && ext.get('EXT_color_buffer_half_float'));
      if (THREE.HalfFloatType && canRenderHalf) rtType = THREE.HalfFloatType;
    } catch (_) { rtType = THREE.UnsignedByteType; }
    function allocRT(width, height) {
      return new THREE.WebGLRenderTarget(width, height, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: rtType
      });
    }
    function verifyHalfFloatFBO(rt) {
      if (rtChecked || rtType !== THREE.HalfFloatType) return true;
      rtChecked = true;
      try {
        const gl = renderer.getContext();
        const prev = renderer.getRenderTarget();
        renderer.setRenderTarget(rt);
        const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        renderer.setRenderTarget(prev);
        if (status !== gl.FRAMEBUFFER_COMPLETE) {
          rtType = THREE.UnsignedByteType;
          return false;
        }
        return true;
      } catch (_) {
        rtType = THREE.UnsignedByteType;
        return false;
      }
    }

    function disposeRTs() {
      if (sceneRT) { sceneRT.dispose(); sceneRT = null; }
      if (bloomRT1) { bloomRT1.dispose(); bloomRT1 = null; }
      if (bloomRT2) { bloomRT2.dispose(); bloomRT2 = null; }
    }

    function resize(width, height, dpr) {
      if (!ok) return;
      const rw = Math.max(2, Math.floor(width * (dpr || 1)));
      const rh = Math.max(2, Math.floor(height * (dpr || 1)));
      if (rw === w && rh === h && sceneRT) return;
      w = rw; h = rh;
      try {
        disposeRTs();
        sceneRT = allocRT(w, h);
        if (!verifyHalfFloatFBO(sceneRT)) {
          disposeRTs();
          sceneRT = allocRT(w, h);
        }
        if (depthEffects) sceneRT.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
        const bw = Math.max(2, Math.floor(w * 0.25));
        const bh = Math.max(2, Math.floor(h * 0.25));
        bloomRT1 = allocRT(bw, bh);
        bloomRT2 = allocRT(bw, bh);
      } catch (e) {
        ok = false;
        disposeRTs();
      }
    }

    function render(r, scene, camera, opts) {
      opts = opts || {};
      if (opts.tier === 'low') {
        if (sceneRT) disposeRTs();
        r.render(scene, camera);
        return;
      }
      if (!ok || !sceneRT || !bloomRT1 || !bloomRT2) {
        r.render(scene, camera);
        return;
      }
      try {
        const speed = Number(opts.speed) || 0;
        const nitro = !!opts.nitro;
        const night = Math.max(0, Math.min(1, Number(opts.nightFactor) || 0));
        const isHDR = rtType === THREE.HalfFloatType;

        // Pass 1: main scene -> sceneRT
        r.setRenderTarget(sceneRT);
        r.clear();
        r.render(scene, camera);

        // Pass 2a: bright extract -> bloomRT1 (higher threshold in HDR so sky/stucco don't bloom!)
        brightMat.uniforms.tInput.value = sceneRT.texture;
        brightMat.uniforms.uThreshold.value = isHDR ? (0.90 - night * 0.20) : (0.76 - night * 0.20);
        quadMesh.material = brightMat;
        r.setRenderTarget(bloomRT1);
        r.clear();
        r.render(quadScene, quadCamera);

        // Pass 2b: separable horizontal blur -> bloomRT2
        blurMat.uniforms.tInput.value = bloomRT1.texture;
        blurMat.uniforms.uDir.value.set(1.0 / bloomRT1.width, 0.0);
        quadMesh.material = blurMat;
        r.setRenderTarget(bloomRT2);
        r.clear();
        r.render(quadScene, quadCamera);

        // Pass 2c: separable vertical blur -> bloomRT1
        blurMat.uniforms.tInput.value = bloomRT2.texture;
        blurMat.uniforms.uDir.value.set(0.0, 1.0 / bloomRT1.height);
        quadMesh.material = blurMat;
        r.setRenderTarget(bloomRT1);
        r.clear();
        r.render(quadScene, quadCamera);

        // Pass 3: composite -> screen (speed effects scaled to car's own top speed!)
        const topSpd = Math.max(95, Number(opts.topSpeed) || 180);
        const spdFrac = speed / topSpd;
        compMat.uniforms.tScene.value = sceneRT.texture;
        if (depthEffects) {
          compMat.uniforms.tDepth.value=sceneRT.depthTexture;
          compMat.uniforms.uLens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
          compMat.uniforms.uClip.value.set(camera.near,camera.far);
          compMat.uniforms.uWet.value=Math.min(1,opts.wet || 0);
          compMat.uniforms.uQuality.value=opts.tier==='high' ? 1 : 0;
        }
        compMat.uniforms.tBloom.value = bloomRT1.texture;
        compMat.uniforms.uTexel.value.set(1.0 / Math.max(2, w), 1.0 / Math.max(2, h));
        compMat.uniforms.uBloomStrength.value = (isHDR ? 0.34 : 0.38) + night * 0.36 + (nitro ? 0.22 : 0.0);
        const blurAmt = Math.max(0, Math.min(1, (spdFrac - 0.66) / 0.42)) + (nitro ? 0.36 : 0.0);
        compMat.uniforms.uMotionBlur.value = Math.min(1.0, blurAmt);
        compMat.uniforms.uChroma.value = nitro ? 0.78 : Math.max(0, (spdFrac - 0.88) / 0.30) * 0.32;
        compMat.uniforms.uNight.value = night;
        quadMesh.material = compMat;
        r.setRenderTarget(null);
        r.render(quadScene, quadCamera);
      } catch (e) {
        ok = false;
        r.setRenderTarget(null);
        r.render(scene, camera);
      }
    }

    function dispose() {
      disposeRTs();
      quadGeo.dispose();
      brightMat.dispose();
      blurMat.dispose();
      compMat.dispose();
    }

    return { resize, render, dispose };
  }

  window.NFSThreePostFX = { create };
})();
