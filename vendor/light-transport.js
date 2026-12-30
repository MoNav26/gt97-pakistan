// Race lighting shared by the water, foliage, atmosphere and vehicle paint.
(() => {
  'use strict';
  const states=new WeakMap();
  const day='kloofendal_48d_partly_cloudy_puresky', clear='kloofendal_43d_clear_puresky', evening='evening_road_01_puresky';
  function loadSky(T,scene,stage,sky) {
    if (!T.HDRLoader || !sky.material.uniforms?.uPanorama) return;
    dispose(scene);
    const name=stage.id==='quetta'?clear:['karachi','lahore','peshawar'].includes(stage.id)?evening:day;
    const skyU=sky.material.uniforms;
    skyU.uPanorama.value=null;
    skyU.uSkyWeight.value=0;
    const state={skyU,angle:0,fade:0,name,source:null};
    states.set(scene,state);
    return new Promise(resolve=>new T.HDRLoader().load('./assets/skies/'+name+'_1k.hdr',tex=>{
      if (states.get(scene)!==state) { tex.dispose(); resolve(); return; }
      // Limit the photographed solar disc. The separate solar light supplies
      // direct energy and shadows at the current position on the race clock.
      const pixels=tex.image.data;
      const ceiling=T.DataUtils.toHalfFloat(4.5);
      for(let i=0;i<pixels.length;i+=4) {
        for(let c=0;c<3;c++) if(pixels[i+c]>ceiling) pixels[i+c]=ceiling;
      }
      tex.mapping=T.EquirectangularReflectionMapping;
      tex.wrapS=T.RepeatWrapping;
      tex.name=name;
      tex.needsUpdate=true;
      state.source=tex;
      state.angle=((name===clear ? .5996:name===day ? .5947:.607421875)-.5)*Math.PI*2;
      state.skyU.uPanorama.value=tex;
      scene.environment=tex;
      resolve();
    },undefined,()=>resolve())); // Procedural sky remains available offline.
  }
  function dispose(scene) {
    const s=states.get(scene);
    if(!s) return;
    states.delete(scene);
    if (s.source && scene.environment===s.source) scene.environment=null;
    scene.environmentRotation?.set(0,0,0);
    scene.environmentIntensity=1;
    s.source?.dispose();
    s.target?.dispose();
    s.skyU.uPanorama.value=null;
    s.skyU.uSkyWeight.value=0;
    if(s.water) {
      s.water.material.uniforms.uReflection.value=null;
      s.water.material.uniforms.uMirrorStrength.value=0;
    }
  }
  function update(T,renderer,scene,camera,stage,tier,dt) {
    const s=states.get(scene);
    if (!s) return;
    const u=s.skyU;
    if(s.source) {
      const sun=u.uSunDir.value, night=u.uNight.value;
      s.fade=Math.min(1,s.fade+dt*1.8);
      const yaw=s.angle-Math.atan2(sun.z,sun.x);
      u.uSkyWeight.value=s.fade*(1-night*.68)*.77;
      u.uPanoramaYaw.value=yaw;
      u.uPhotoGain.value=s.name===evening ? .48:1;
      scene.environmentRotation.y=yaw;
      scene.environmentIntensity=(s.name===evening ? .47:.72)*(1-night*.76);
    }
    const sea=stage.id==='karachi';
    if (!sea && stage.id!=='quetta') return;
    const m=s.water ||= scene.getObjectByName(sea?'District / sea':'District / lake');
    if(!m) return;
    const uniforms=m.material.uniforms;
    uniforms.uMirrorStrength.value=0;
    if (tier!=='high' || !m.count || s.failed) return;
    if (!s.target) {
      s.target=new T.WebGLRenderTarget(512,288,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
      s.camera=new T.PerspectiveCamera();
      s.view=new T.Vector3();s.plane=new T.Plane();s.clip=new T.Vector4();s.q=new T.Vector4();
      s.normal=new T.Vector3(0,1,0);
      s.transform=new T.Matrix4();
    }
    // The shoreline mesh follows the grade in strips. Anchor the reflection to
    // the closest strip and fade when the only visible water is far away.
    let nearest=Infinity,y=0;
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,s.transform);
      const e=s.transform.elements;
      const d=e[12]**2+e[14]**2;
      if(d<nearest){nearest=d;y=e[13];}
    }
    if(nearest>155*155||camera.position.y<y+.12) return;
    const mirror=s.camera;
    camera.updateMatrixWorld();
    mirror.copy(camera,false);
    mirror.position.y=2*y-camera.position.y;
    camera.getWorldDirection(s.view).reflect(s.normal);
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(s.normal).negate();
    mirror.lookAt(s.view.add(mirror.position));
    mirror.updateMatrixWorld();
    // Oblique near plane rejects geometry below the surface.
    const plane=s.plane.set(s.normal,-y).applyMatrix4(mirror.matrixWorldInverse);
    const a=s.clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const e=mirror.projectionMatrix.elements;
    const q=s.q.set((Math.sign(a.x)+e[8])/e[0],(Math.sign(a.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    if(Math.abs(a.dot(q))<.001) return;
    a.multiplyScalar(2/a.dot(q));
    e[2]=a.x; e[6]=a.y; e[10]=a.z+1-.002; e[14]=a.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    uniforms.uMirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const prev=renderer.getRenderTarget(), visible=m.visible, auto=renderer.shadowMap.autoUpdate;
    try {
      m.visible=false;
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(s.target);
      renderer.clear();
      renderer.render(scene,mirror);
      uniforms.uReflection.value=s.target.texture;
      uniforms.uMirrorStrength.value=.72*Math.min(1,(155-Math.sqrt(nearest))/52);
    } catch(error) {
      s.failed=true;
      console.warn('Water reflection unavailable',error);
    } finally {
      m.visible=visible;
      renderer.shadowMap.autoUpdate=auto;
      renderer.setRenderTarget(prev);
    }
  }

  // Thin-leaf subsurface approximation. Forward scatter peaks when a light
  // shines through a blade towards the camera. Veins absorb more than tips.
  function foliage(mat) {
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', leaf+'\n#include <opaque_fragment>')
        .replace('#include <output_fragment>',leaf+'\n#include <output_fragment>');
    };
    mat.customProgramCacheKey=()=> 'gt-leaves-2';
    return mat;
  }
  const leaf=`
    #if NUM_DIR_LIGHTS > 0
      vec3 L=directionalLights[0].direction;
      float transmitted=pow(max(0.,dot(normalize(vViewPosition),-L)),3.);
      float thin=clamp(dot(diffuseColor.rgb,vec3(.2,1.55,.2)),.06,.45);
      float grazing=1.-abs(dot(normal,L))*.68;
      outgoingLight+=directionalLights[0].color*diffuseColor.rgb*vec3(.91,1.,.70)*thin*grazing*(.035+.46*transmitted);
      float leafLuma=dot(outgoingLight,vec3(.2126,.7152,.0722));
      outgoingLight=mix(outgoingLight,vec3(leafLuma),.10);
    #endif`;
  window.GTLighting={update,loadSky,dispose,foliage};
})();
