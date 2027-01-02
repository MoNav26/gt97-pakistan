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

  // Pure visual response. Neither style/tier nor the "zone" envelope changes
  // engine power, steering, grip, AI, scores, or any other race state.
  const clamp01 = x => Math.max(0, Math.min(1, Number(x) || 0));
  function smooth(a,b,x) {
    const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);
  }
  function advanceZone(previous,dt,opts={}) {
    if (!opts.active || opts.reduced || opts.cinematic) return 0;
    const speed=Math.max(0,Number(opts.speed)||0);
    const top=Math.max(95,Number(opts.topSpeed)||180);
    const fx=opts.action||{};
    // Enter progressively after sustained fast, composed driving. Break the
    // effect promptly under braking/impact/sliding; never penalise the player.
    const target=smooth(.57,.91,speed/top)*smooth(62,145,speed)
      *(1-.84*clamp01(fx.brake))*(1-.94*clamp01(fx.impact))*(1-.72*clamp01(fx.slip));
    const old=clamp01(previous),step=Math.max(0,Math.min(.05,Number(dt)||0));
    return old+(target-old)*(1-Math.exp(-step*(target>old?1.9:6.5)));
  }
  function motionProfile(opts={}) {
    if(opts.reduced||opts.cinematic||opts.tier==='low')return 0;
    const speed=Math.max(0,Number(opts.speed)||0), top=Math.max(95,Number(opts.topSpeed)||180);
    const fx=opts.action||{};
    const relative=smooth(.32,.94,speed/top), absolute=smooth(55,188,speed);
    const brake=clamp01(fx.brake),impact=clamp01(fx.impact),slip=clamp01(fx.slip);
    const amount=(.24*relative+.37*absolute+.28*clamp01(fx.flow)+.22*clamp01(fx.boost)+.32*clamp01(fx.zone))
      *smooth(35,68,speed)*(1-.74*Math.max(brake,impact))*(1-.30*slip);
    // The close cabin still needs clear instruments and windscreen edges;
    // moderate/mobile tiers keep a conservative footprint.
    const quality=opts.tier==='med'?.78:1;
    const mobile=opts.mobile?.82:1;
    return Math.min(1.16,Math.max(0,amount))*quality*mobile*(opts.cockpit?.65:1);
  }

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
        tSunDepth:{value:null},
        uShadowFromView:{value:new THREE.Matrix4()},
        uSunView:{value:new THREE.Vector3()},
        uBeam:{value:new THREE.Color()},
        uMist:{value:0},
        uClip: { value: new THREE.Vector2(.2,1000) },
        uLens: { value: new THREE.Vector2() },
        uWet: { value: 0 },
        uQuality: { value: 0 },
        tScene: { value: null },
        tBloom: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uBloomStrength: { value: 0.44 },
        uMotionBlur: { value: 0.0 },
        uCockpit: { value: 0.0 },
        uVanishingPoint: { value: new THREE.Vector2(.5,.55) },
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
        'uniform highp sampler2DShadow tSunDepth;',
        'uniform mat4 uShadowFromView;',
        'uniform vec3 uSunView,uBeam;',
        'uniform float uMist;',
        'uniform vec2 uClip, uLens;',
        'uniform float uWet, uQuality;',
        '#endif',
        'uniform vec2 uTexel;',
        'uniform float uBloomStrength;',
        'uniform float uMotionBlur;',
        'uniform float uCockpit;',
        'uniform vec2 uVanishingPoint;',
        'uniform float uChroma;',
        'uniform float uNight;',
        '#ifdef GT_DEPTH',
        'float viewDistance(vec2 uv) {',
        '  float depth=textureLod(tDepth,uv,0.).r;',
        '  return uClip.x*uClip.y / (uClip.y - depth*(uClip.y-uClip.x));',
        '}',
        'vec3 viewPoint(vec2 uv) {return vec3((uv*2.-1.)*uLens,-1.)*viewDistance(uv);}',
        // Integrate in-scattered sunlight to the first opaque surface. The PCF
        // depth comparison casts moving foliage and building shadows into haze.
        'vec3 airLight(vec3 p){',
        '  if(uMist<=.0) return vec3(0.);',
        '  float d=min(length(p),38.);',
        '  vec3 ray=normalize(p);',
        '  float phase=.18+1.3*pow(max(dot(ray,uSunView),0.),4.);',
        '  vec3 stepLight=mat3(uShadowFromView)*ray*(d/9.);',
        '  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));',
        '  vec3 pos=uShadowFromView[3].xyz+jitter*stepLight;',
        '  float sum=0.;',
        '  for(int i=0;i<9;i++){',
        '    float border=max(abs(pos.x-.5),abs(pos.y-.5));',
        '    sum+=textureLod(tSunDepth,pos,0.)*(1.-smoothstep(.39,.5,border));',
        '    pos+=stepLight;',
        '  }',
        '  return uBeam*(sum/9.)*phase*(1.-exp(-d*uMist));',
        '}',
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
        // Only trace glossy reflections on nearby upward-facing puddle basins.
        '  float film=1.-textureLod(tScene,vUv,0.).a;',
        '  if(uWet>.06 && film>.14 && p.y<-.45 && norm.y>.77 && p.z>-62.) {',
        '    vec3 ray=reflect(normalize(p),norm);',
        '    float previous=-1., prevT=.05;',
        '    for(int i=0;i<14;i++){',
        '      float t=.14+mix(.245,.155,uQuality)*float((i+1)*(i+1));',
        '      vec3 probe=p+norm*.07+t*ray;',
        '      if(probe.z>-.2) break;',
        '      vec2 uv=.5-.5*probe.xy/(probe.z*uLens);',
        '      if(any(greaterThan(abs(uv-.5),vec2(.497)))) break;',
        '      float diff=-probe.z-viewDistance(uv);',
        '      if(previous<0. && diff>0.){',
        '        float lo=prevT, hi=t;',
        '        for(int j=0;j<4;j++){',
        '          float mid=.5*(lo+hi);',
        '          vec3 point=p+norm*.07+mid*ray;',
        '          vec2 q=.5-.5*point.xy/(point.z*uLens);',
        '          if(-point.z>viewDistance(q)){hi=mid;uv=q;} else lo=mid;',
        '        }',
        '        if(-(p.z+norm.z*.07+hi*ray.z)-viewDistance(uv)>.28+.040*t)break;',
        '        float edge=1.-smoothstep(.38,.5,max(abs(uv.x-.5),abs(uv.y-.5)));',
        '        vec2 offset=uTexel*vec2(1.2,3.)*(1.+t*.075)*(1.45-film);',
        '        vec3 reflection=(textureLod(tScene,uv,0.).rgb*2.+textureLod(tScene,uv+offset,0.).rgb+textureLod(tScene,uv-offset,0.).rgb)*.25;',
        '        float fresnel=mix(.60,1.,pow(1.-max(dot(-normalize(p),norm),0.),3.));',
        '        rgb=mix(rgb,reflection,min(.68,film*.82)*fresnel*edge*(1.-smoothstep(26.,62.,-p.z)));',
        '        break;',
        '      }',
        '      previous=diff; prevT=t;',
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
        // The road edge moves faster on screen than the skyline. Keep the
        // player's car and braking markers in the centre of the image sharp.
        '  vec2 radial = vUv - uVanishingPoint;',
        // The middle 38% of the frame keeps the road and player sharp.
        // In a cabin, protect nearby geometry and the lower dashboard/upper
        // mirror band even on WebGL1 (without the depth texture).
        '  float peripheral = smoothstep(.19,.46,abs(center.x));',
        '  float cabinMask=smoothstep(.25,.44,abs(center.x))*smoothstep(.18,.38,vUv.y)*(1.-smoothstep(.84,.98,vUv.y));',
        '  peripheral *= mix(1.,cabinMask,uCockpit);',
        '#ifdef GT_DEPTH',
        '  float roadDistance=viewDistance(vUv);',
        '  peripheral *= .28+.72*(1.-smoothstep(12.,78.,roadDistance));',
        '  peripheral *= mix(1.,smoothstep(2.7,7.5,roadDistance),uCockpit);',
        '#endif',
        '  vec2 dir = radial * peripheral;',
        '',
        // Preserve the exact FXAA result in the protected centre. Same three
        // extra taps only on the active roadside periphery; no extra pass.
        '  vec3 col=sampleFXAA(tScene,vUv,uTexel);',
        '  if (uMotionBlur > .002 && peripheral > .025) {',
        '    vec2 stepV=dir*uMotionBlur*.041;',
        '    vec3 trail=texture2D(tScene,clamp(vUv-stepV*.38,uTexel*.5,1.-uTexel*.5)).rgb*.35;',
        '    trail+=texture2D(tScene,clamp(vUv-stepV*.86,uTexel*.5,1.-uTexel*.5)).rgb*.37;',
        '    trail+=texture2D(tScene,clamp(vUv-stepV*1.48,uTexel*.5,1.-uTexel*.5)).rgb*.28;',
        '    col=mix(col,trail,min(.78,uMotionBlur*.73)*smoothstep(.025,.88,peripheral));',
        '  }',
        '',
        '  if (uChroma > 0.0005 && peripheral > .025) {',
        '    vec2 ca = dir * uChroma * 0.008;',
        '    float caMix=.72*smoothstep(.025,.88,peripheral);',
        '    col.r = mix(col.r, texture2D(tScene, vUv + ca).r, caMix);',
        '    col.b = mix(col.b, texture2D(tScene, vUv - ca).b, caMix);',
        '  }',
        '',
        '#ifdef GT_DEPTH',
        '  col=shadeContacts(col)+airLight(viewPoint(vUv));',
        '#endif',
        '  vec3 bloom = texture2D(tBloom, vUv).rgb;',
        '  col += bloom * uBloomStrength;',
        '',
        '  // Filmic ACES calibrated for sRGB output + cool-twilight shadow / warm-sodium highlight split tone',
        '  col = acesApprox(col * mix(0.74, 0.64, uNight));',
        '  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));',
        '  col = mix(col, col * vec3(0.88, 0.94, 1.12), (1.0 - smoothstep(0.04, 0.38, luma)) * (0.18 + uNight * 0.56));',
        '  col = mix(col, col * vec3(1.08, 1.00, 0.90), smoothstep(0.50, 0.96, luma) * (0.22 + uNight * 0.36));',
        '  col = mix(vec3(luma), col, mix(.96, 1.04, uNight));',
        '',
        '  // Clean cinematic edge vignette',
        '  float vig = 1.0-smoothstep(0.32,1.02,dist*1.12);',
        '  col *= mix(0.82, 1.0, vig);',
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
        compMat.uniforms.tScene.value = sceneRT.texture;
        if (depthEffects) {
          compMat.uniforms.tDepth.value=sceneRT.depthTexture;
          compMat.uniforms.uLens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
          compMat.uniforms.uClip.value.set(camera.near,camera.far);
          compMat.uniforms.uWet.value=Math.min(1,opts.wet || 0);
          compMat.uniforms.uQuality.value=opts.tier==='high' ? 1 : .45;
          const sun=opts.solar, shadow=sun?.shadow, u=compMat.uniforms;
          u.uMist.value=0;
          u.tSunDepth.value=shadow?.map?.depthTexture || null;
          if (opts.tier==='high' && shadow?.map?.depthTexture?.compareFunction!=null) {
            u.uShadowFromView.value.multiplyMatrices(shadow.matrix,camera.matrixWorld);
            u.uSunView.value.copy(sun.position).sub(sun.target.position).transformDirection(camera.matrixWorldInverse);
            u.uBeam.value.copy(sun.color).multiplyScalar(Math.min(1.25,sun.intensity*.36)*(1-night*.92));
            u.uMist.value=.0025+.010*Math.min(1,opts.haze||0);
          }
        }
        compMat.uniforms.tBloom.value = bloomRT1.texture;
        compMat.uniforms.uTexel.value.set(1.0 / Math.max(2, w), 1.0 / Math.max(2, h));
        compMat.uniforms.uBloomStrength.value = (isHDR ? 0.34 : 0.38) + night * 0.36 + (opts.reduced ? 0 : (opts.action?.boost||0)*.10);
        // Project the road tangent to a vanishing point in screen space.
        const view=camera.matrixWorldInverse.elements;
        const lens=camera.projectionMatrix.elements;
        const vz=Math.max(.5,-view[10]);
        compMat.uniforms.uVanishingPoint.value.set(
          Math.max(.33,Math.min(.67,.5+.5*view[8]*lens[0]/vz)),
          Math.max(.42,Math.min(.69,.5+.5*view[9]*lens[5]/vz)));
        const fx=opts.action || {};
        compMat.uniforms.uCockpit.value=opts.cockpit?1:0;
        compMat.uniforms.uMotionBlur.value=motionProfile(opts);
        compMat.uniforms.uChroma.value = opts.reduced||opts.cinematic ? 0 : Math.min(.15,(fx.boost||0)*.14+(fx.impact||0)*.045);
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

  window.NFSThreePostFX = { create, advanceZone, motionProfile };
})();
