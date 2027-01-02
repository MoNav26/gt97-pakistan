// Water displaced by passing tyres returns slowly to a rut. The physics field
// covers a lap; the GPU sees just the 256 rows around the camera.
(function(root) {
  'use strict';
  const W=128, H=256, states=new WeakMap(), materials=new WeakMap();
  const clamp=x=>Math.min(1,Math.max(0,x));
  function field(race) {
    let f=states.get(race);
    if (!f) {
      const n=race.track.N;
      // Store recovery deadlines instead of decaying a million cells per tick.
      const until=new Float32Array(W*n), pool=new Uint8Array(W*n);
      for(let y=0;y<n;y++) {
        const camber=Math.sin(y*.079)+.56*Math.sin(y*.257);
        for(let x=0;x<W;x++) {
          const dx=(x+.5)/W-.5;
          const basin=Math.sin(y*.46+dx*17)+Math.sin(y*.146-dx*38)+.47*Math.cos(dx*94+y*.64);
          pool[y*W+x]=255*clamp(.095+dx*dx*1.9+.31*dx*camber+.31*basin);
        }
      }
      states.set(race,f={n,until,pool,prev:new WeakMap()});
    }
    return f;
  }
  function step(race,segLen) {
    const rain=clamp(race.fx.rain||0);
    if (rain<.025 && !states.has(race)) return;
    const f=field(race), now=race.time;
    function axle(v,write) {
      if(v.ghost||v.finished||v.eliminated||v.respawnGhost>0) return;
      const y=(Math.floor(v.z/segLen)%f.n+f.n)%f.n;
      const x=(.5-v.x*.45)*W, width=(v.car?.dims?.[1]||1.68)*.405*W/15.2;
      if(!write){
        const a=y*W+Math.max(0,Math.min(W-1,Math.floor(x-width)));
        const b=y*W+Math.max(0,Math.min(W-1,Math.floor(x+width)));
        const swept=.5*(clamp((f.until[a]-now)/14)+clamp((f.until[b]-now)/14));
        const standing=(f.pool[a]+f.pool[b])/510;
        v.water=clamp(rain*(.74+.69*standing)*(1-.83*swept));
        // Maximum wet-line advantage is bounded even after a full field passes.
        v.filmGrip=1+rain*(.135*swept-.082*standing)*clamp(v.speed/65);
        return;
      }
      let prev=f.prev.get(v);
      if(!prev){prev={x,y};f.prev.set(v,prev);}
      const d=(y-prev.y+f.n)%f.n;
      if (v.speed>9 && rain>.02 && d<=6 && Math.abs(x-prev.x)<25) {
        for(let i=0;i<=d;i++) {
          const row=(y-i-1+f.n)%f.n*W, mid=x+(prev.x-x)*i/Math.max(1,d);
          for(let s=-1;s<=1;s+=2){
            const centre=mid+width*s;
            for(let j=Math.max(0,Math.floor(centre)-2);j<Math.min(W,centre+2);j++){
              const k=row+j, weight=clamp(1.8-Math.abs(j+.5-centre));
              const tail=Math.max(0,f.until[k]-now);
              const displaced=weight*(6+6*clamp(v.speed/110))*(1-.25*f.pool[k]/255);
              f.until[k]=now+Math.max(tail,displaced);
            }
          }
        }
      }
      prev.x=x;prev.y=y;
    }
    // Everyone samples before anyone deposits. Skip remote interpolation and
    // traffic boxes as sources of competitive grip changes in network play.
    for(const write of [false,true]){
      if(write && race.mode==='multiplayer') break;
      axle(race.player,write);
      for(const v of race.rivals) axle(v,write);
      if(write)for(const v of race.track.traffic) axle(v,true);
    }
  }
  function attach(T,mat){
    if(materials.has(mat))return;
    const data=new Uint8Array(W*H*4);
    const tex=new T.DataTexture(data,W,H,T.RGBAFormat);
    tex.magFilter=tex.minFilter=T.LinearFilter;
    tex.needsUpdate=true;
    const uniforms={gtFilm:{value:tex},gtFirst:{value:0},gtRain:{value:0},gtPhotoReady:{value:0},gtRealAsphalt:{value:mat.map}};
    const state={uniforms,data,tex,last:-1};
    materials.set(mat,state);
    const baseShader=mat.onBeforeCompile;
    const baseNorm=(T.ShaderChunk?.normal_fragment_begin||'').includes('nonPerturbedNormal')
      ?'nonPerturbedNormal':'geometryNormal';
    mat.onBeforeCompile=shader=>{
      baseShader.call(mat,shader);
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='varying vec2 gtRoad;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n gtRoad=uv;');
      shader.fragmentShader='varying vec2 gtRoad; uniform sampler2D gtFilm,gtRealAsphalt; uniform float gtFirst,gtRain,gtPhotoReady;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',film)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n#ifdef USE_NORMALMAP\n if(gtPuddle>0.01) normal=normalize(mix(normal,${baseNorm},gtPuddle*0.88));\n#endif`)
        // The opaque scene target's spare alpha is a per-pixel water mask.
        .replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=1.-.88*gtWater;');
    };
    mat.customProgramCacheKey=()=> 'gt-road-film-3';
    mat.needsUpdate=true;
  }
  const film=`
    #include <roughnessmap_fragment>
    vec2 roadM=gtRoad*vec2(15.2,19.2);
    float edge=abs(gtRoad.x-.5)*2.;
    // Meter-scaled photogrammetry detail, preserving all course/paint markings.
    // Two differently oriented octaves break up tiled bitumen seams.
    if(gtPhotoReady>.5){
      vec3 real=mix(texture2D(gtRealAsphalt,roadM/3.).rgb,
        texture2D(gtRealAsphalt,mat2(.71,.71,-.71,.71)*roadM/7.7+.48).rgb,.38);
      float paint=smoothstep(.18,.42,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
      vec3 exposed=diffuseColor.rgb*clamp(real/vec3(.105,.103,.092),.32,2.45);
      diffuseColor.rgb=mix(exposed,diffuseColor.rgb,paint*.89);
    }
    float shoulder=smoothstep(.78,1.,edge);
    float repairs=sin(roadM.y*.43+roadM.x*.71)*sin(roadM.y*.14-roadM.x*1.53);
    float aggregate=texture2D(map,gtRoad*vec2(4.15,3.76)+.17).g;
    float grit=clamp((aggregate-.055)*4.,-.18,.19);
    diffuseColor.rgb*=1.+grit*mix(.62,.19,gtPhotoReady)+repairs*mix(.125,.075,gtPhotoReady);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.69,.60),shoulder*.75);
    float gtWater=0.;
    float gtPuddle=0.;
    if(gtRain>.01){
      vec2 sampleUV=vec2(gtRoad.x,(gtRoad.y*8.-gtFirst)/256.);
      vec2 film=texture2D(gtFilm,sampleUV).rg;
      float rut=film.r;
      float ripple=grit*.75+repairs*.12;
      float basin=sin(roadM.y*.13+roadM.x*.31)*.20+cos(roadM.y*.29-roadM.x*.47)*.13;
      float damp=clamp(gtRain*(1.-.52*rut),0.,1.);
      float puddle=smoothstep(.34,.78,film.g+ripple+basin)*smoothstep(.08,.42,gtRain)*(1.-.92*rut);
      gtPuddle=puddle;
      gtWater=clamp(puddle*.92+damp*.06,0.,1.);
      float dampRough=mix(max(.62,roughnessFactor),.58,damp);
      roughnessFactor=mix(dampRough,.078,puddle);
      diffuseColor.rgb*=1.-damp*.32-puddle*.18+rut*.14;
    }
  `;
  function update(T,mat,race,continuous,base){
    attach(T,mat);
    const s=materials.get(mat), rain=clamp(race.fx.rain||0);
    s.uniforms.gtRain.value=rain;
    const photo=root.GTPhotoMaterials?.get()?.asphalt;
    s.uniforms.gtPhotoReady.value=photo && +T.REVISION>=187 ? 1:0;
    s.uniforms.gtRealAsphalt.value=photo||mat.map;
    if (rain<.01 || (s.owner===race.player && race.time-s.last<.068 && Math.abs(continuous-s.anchor)<7))return;
    s.owner=race.player;s.anchor=continuous;s.last=race.time;
    const f=field(race.replaySource || race), start=base-34;
    s.uniforms.gtFirst.value=continuous-34;
    for(let y=0;y<H;y++){
      const src=((start+y)%f.n+f.n)%f.n*W;
      for(let x=0,j=y*W*4;x<W;x++,j+=4){
        s.data[j]=255*clamp((f.until[src+x]-(race.replaySource || race).time)/14);
        s.data[j+1]=f.pool[src+x];
      }
    }
    s.tex.needsUpdate=true;
  }
  function dispose(mat){materials.get(mat)?.tex.dispose();materials.delete(mat);}
  root.GTRuts={step,update,dispose};
})(typeof window==='undefined'?globalThis:window);
