/* Shared photographic materials, from CC0 source maps. */
(() => {
  'use strict';
  let job=null, maps=null;
  const assets={
    asphalt:'asphalt_02_diff_1k.jpg',normal:'asphalt_02_nor_gl_512.jpg',
    rough:'asphalt_02_rough_512.jpg',leaf:'broadleaf_photo_atlas.png',
    bark:'broadleaf_bark.jpg',plaster:'concrete_wall_004_tint_512.jpg'
  };
  function load(T=window.THREE) {
    if(job)return job;
    if(!T?.TextureLoader)return Promise.resolve(null);
    const loader=new T.TextureLoader(), ready={};
    job=Promise.all(Object.entries(assets).map(async ([key,file])=>{
      try {
        const t=await loader.loadAsync('./assets/surfaces/'+file);
        t.wrapS=t.wrapT=T.RepeatWrapping;
        t.anisotropy=4;
        if(['asphalt','leaf','bark','plaster'].includes(key)){
          if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;
          else t.encoding=T.sRGBEncoding;
        }
        t._nfsShared=true;
        ready[key]=t;
      }catch(e){console.warn('Photo material unavailable:',file);}
    })).then(()=>maps=ready);
    return job;
  }
  // Stage-owned clones keep the road material lifecycle independent.
  function roadMaps(){
    if(!maps?.normal||!maps?.rough)return null;
    const normal=maps.normal.clone(),rough=maps.rough.clone();
    for(const t of [normal,rough]) {
      t.repeat.set(15.2/3,19.2/3);
      t.needsUpdate=true;
    }
    return {normal,rough};
  }
  window.GTPhotoMaterials={load,get:()=>maps,roadMaps};
})();
