/* ============================================================================
 * Grand Trunk '97 — vendor/env-models.js
 * Lazy per-city Blender 4.5.10 LTS landmark, streetlamp & foliage GLB loader.
 * Zero per-frame allocations; caches shared geometries & materials cleanly;
 * falls back gracefully to procedural Three.js models if a GLB isn't loaded yet.
 * ============================================================================ */
(function () {
  'use strict';

  const BASE = './assets/models/env/';
  const CACHE = new Map();       // key -> THREE.Group (centered, grounded at y=0)
  const LOADING = new Map();     // key -> Promise
  const STAGE_VERSION = new Map(); // stageId -> int (incremented when a GLB resolves)

  const STAGE_FILES = {
    karachi: [
      ['karachi_teen_talwar', 'karachi_teen_talwar.glb'],
      ['karachi_lamp', 'karachi_lamp.glb'],
      ['tree_palm', 'tree_palm.glb'],
      ['bush_cluster', 'bush_cluster.glb']
    ],
    lahore: [
      ['lahore_minar', 'lahore_minar.glb'],
      ['lahore_badshahi', 'lahore_badshahi.glb'],
      ['tree_neem', 'tree_neem.glb'],
      ['bush_cluster', 'bush_cluster.glb']
    ],
    islamabad: [
      ['islamabad_faisal', 'islamabad_faisal.glb'],
      ['tree_neem', 'tree_neem.glb'],
      ['tree_pine', 'tree_pine.glb'],
      ['bush_cluster', 'bush_cluster.glb']
    ],
    peshawar: [
      ['peshawar_bab_khyber', 'peshawar_bab_khyber.glb'],
      ['tree_olive', 'tree_olive.glb'],
      ['bush_cluster', 'bush_cluster.glb']
    ],
    quetta: [
      ['quetta_fort', 'quetta_fort.glb'],
      ['tree_olive', 'tree_olive.glb'],
      ['bush_cluster', 'bush_cluster.glb']
    ],
    murree: [
      ['murree_gpo', 'murree_gpo.glb'],
      ['tree_pine', 'tree_pine.glb'],
      ['bush_cluster', 'bush_cluster.glb']
    ]
  };

  // Share foliage files only. City-specific monuments stay in their home circuits.
  for(const [id,source] of Object.entries({gwadar:'karachi',saltrange:'quetta',swat:'murree',hunza:'quetta'}))
    STAGE_FILES[id]=STAGE_FILES[source].filter(([key])=>/^(tree_|bush_)/.test(key));

  // New palette requests only its source silhouette families; assets already
  // exist and are licensed. A city never inherits another city's landmarks.
  const formAsset={palm:'tree_palm',conifer:'tree_pine',chir:'tree_pine',juniper:'tree_olive',thorn:'tree_olive',orchard:'tree_olive',column:'tree_neem',broad:'tree_neem'};
  for(const [id,profile] of Object.entries(window.GTRegionalTrees?.city||{})){
    const keys=new Set([...profile.street,...profile.wild].map(k=>formAsset[window.GTRegionalTrees.forms[k].form]));
    // Zone override palettes in Hunza and Swat use the same set of families.
    for(const key of keys)if(!STAGE_FILES[id].some(row=>row[0]===key))STAGE_FILES[id].push([key,key+'.glb']);
  }
  const treeKind=/^(?:tree|palm(?:cluster)?|neem|jacaranda|cypress|acacia|orchardtree|pine(?:cluster)?|tallcedar|foliagecluster|cedar|banyan|pipal|gulmohar)$/i;
  // Landmark ID -> { key, scale }
  const LANDMARK_MAP = {
    karachi:   { teentalwar: { key: 'karachi_teen_talwar', scale: 1.05 } },
    lahore:    { minar: { key: 'lahore_minar', scale: 1.15 }, badshahi: { key: 'lahore_badshahi', scale: 1.25 } },
    islamabad: { faisal: { key: 'islamabad_faisal', scale: 1.22 } },
    peshawar:  { babkhyber: { key: 'peshawar_bab_khyber', scale: 1.15 } },
    quetta:    { fort: { key: 'quetta_fort', scale: 1.15 } },
    murree:    { murree: { key: 'murree_gpo', scale: 1.25 } }
  };

  // Shared organic alpha-cutout foliage replacements (replaces primitive Cone/Icosahedron blobs)
  const FOLIAGE_MAP = {
    palm:           { key: 'tree_palm',     scale: 1.05, cluster: false },
    palmcluster:    { key: 'tree_palm',     scale: 1.00, cluster: true },
    neem:           { key: 'tree_neem',     scale: 1.08, cluster: false },
    jacaranda:      { key: 'tree_neem',     scale: 1.02, cluster: false },
    cypress:        { key: 'tree_neem',     scale: 0.96, cluster: false },
    acacia:         { key: 'tree_olive',    scale: 1.06, cluster: false },
    orchardtree:    { key: 'tree_olive',    scale: 1.12, cluster: false },
    pine:           { key: 'tree_pine',     scale: 1.05, cluster: false },
    tallcedar:      { key: 'tree_pine',     scale: 1.28, cluster: false },
    pinecluster:    { key: 'tree_pine',     scale: 1.02, cluster: true },
    foliagecluster: { key: 'bush_cluster',  scale: 1.18, cluster: true }
  };

  function getLoader() {
    if (!window.THREE || !window.THREE.GLTFLoader) return null;
    if (!window._nfsEnvGltfLoader) window._nfsEnvGltfLoader = new window.THREE.GLTFLoader();
    return window._nfsEnvGltfLoader;
  }

  // Per-model scale overrides (empty while using cohesive city-built Blender GLBs only)
  const BUILDING_SCALES = {};

  // Shared 256px seamless neutral detail textures (zero extra downloads) to unify
  // flat Blender hero buildings with textured Gaon Banao SketchUp buildings.
  let _detailTexCache = null;
  function getDetailTex(THREE, kind) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!_detailTexCache) _detailTexCache = {};
    if (_detailTexCache[kind]) return _detailTexCache[kind];
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#efefef';
    c.fillRect(0, 0, 256, 256);
    if (kind === 'brick') {
      // Fine realistic masonry courses (32 rows × 16 cols per tile)
      for (let row = 0; row < 32; row++) {
        const y = row * 8;
        c.fillStyle = 'rgba(130,122,116,0.20)';
        c.fillRect(0, y, 256, 1);
        const off = (row % 2) * 8;
        for (let col = -1; col < 17; col++) {
          const v = 220 + (((row * 31 + col * 17) & 15) * 2);
          c.fillStyle = `rgb(${v},${v - 4},${v - 6})`;
          c.fillRect(col * 16 + off + 1, y + 1, 14, 6);
        }
      }
    } else if (kind === 'adobe') {
      for (let i = 0; i < 650; i++) {
        const x = (i * 73) % 256, y = (i * 137) % 256;
        c.fillStyle = (i % 2) ? 'rgba(165,148,125,0.16)' : 'rgba(255,248,236,0.16)';
        c.fillRect(x, y, 4 + (i % 5), 2 + (i % 3));
      }
    } else if (kind === 'concrete') {
      for (let y = 0; y < 256; y += 32) {
        c.fillStyle = 'rgba(120,125,132,0.14)';
        c.fillRect(0, y, 256, 2);
      }
      for (let i = 0; i < 520; i++) {
        const x = (i * 97) % 256, y = (i * 53) % 256;
        c.fillStyle = (i % 2) ? 'rgba(110,115,120,0.10)' : 'rgba(255,255,255,0.10)';
        c.fillRect(x, y, 3, 3);
      }
    } else {
      // plaster / stucco
      for (let i = 0; i < 480; i++) {
        const x = (i * 89) % 256, y = (i * 67) % 256;
        c.fillStyle = (i % 2) ? 'rgba(155,148,140,0.10)' : 'rgba(255,252,246,0.12)';
        c.fillRect(x, y, 5 + (i % 4), 4);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.RepeatWrapping !== undefined) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(kind === 'brick' ? 5 : 4, kind === 'brick' ? 5 : 4);
    }
    tex.anisotropy = 4;
    tex.userData = { _nfsShared: true };
    _detailTexCache[kind] = tex;
    return tex;
  }

  function pickDetailKind(key) {
    if (/lahore_mall_brick|lahore_badshahi/.test(key)) return 'brick';
    if (/quetta_|peshawar_/.test(key)) return 'adobe';
    if (/islamabad_blue_area|karachi_clifton_apt/.test(key)) return 'concrete';
    return 'plaster';
  }

  // Keep the model's own painted leaves and UVs. Fill the hollow centre of
  // the crown by turning a smaller second whorl between the outer branches.
  // One shared indexed mesh per species, built once when its GLB is decoded.
  function crown(T, key, mesh) {
    const src=mesh.geometry, {position,uv}=src.attributes;
    if (!position || !uv || !src.index) return;
    const pine=key==='tree_pine', palm=key==='tree_palm';
    // The GLB stores the root at V=1. The shared corridor frond atlas
    // runs from U=0 to U=1, across the leaf at V=.5.
    const blades=palm && window.Districts?.palmBladeMap?.(T);
    if(blades) {
      mesh.material.map=blades;
      mesh.material.color.setHex(0x788b59);
      mesh.material.emissive.setRGB(.003,.006,.002);
      mesh.material.alphaTest=.35;
      mesh.material.alphaToCoverage=+T.REVISION>=187;
    }
    const p=[],tex=[],col=[],faces=[];
    // The palm's growing point is at the top of its leaning trunk.
    const px=palm?.64:0, pz=palm?-.12:0;
    for(let layer=0;layer<(pine?2:palm?2:1);layer++) {
      const offset=p.length/3, angle=layer*(pine?2.136:1.58);
      const c=Math.cos(angle), s=Math.sin(angle);
      const r=layer===0?1:layer===1?.81:.61;
      for(let i=0;i<position.count;i++) {
        const dx=position.getX(i)-px, dz=position.getZ(i)-pz;
        const y=position.getY(i), tip=1-uv.getY(i);
        const rise=layer===0 ? 0 : palm ? 1.95*tip :
          layer===1 ? .27+tip*.55 : .42+tip*1.02;
        p.push(px+r*(dx*c-dz*s),y+rise,pz+r*(dx*s+dz*c));
        if(blades)tex.push(tip,uv.getX(i));
        else tex.push(uv.getX(i),uv.getY(i));
        // Sunward tips catch yellow-green light. Deep branch crotches stay cool.
        const exposure=.62+tip*.28+.10*Math.min(1,y/10);
        const light=exposure*(layer===0?1:palm?1.11:.84);
        col.push(light*(.95+.13*tip),light,light*(1.04-.12*tip));
      }
      for(let i=0;i<src.index.count;i++) faces.push(offset+src.index.getX(i));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    geo.userData._nfsShared=true;
    mesh.geometry=geo;
    mesh.material.vertexColors=true;
    // The prop merger handles UVs and normals only.
    mesh.userData.keepSeparate=true;
    mesh.castShadow=true;
  }

  function normalizeScene(rawScene, key) {
    const THREE = window.THREE;
    const isFoliage = key.startsWith('tree_') || key === 'bush_cluster';
    const isLamp = key.includes('lamp');
    const isBuilding = !isFoliage && !isLamp;
    const wrap = new THREE.Group();
    const scArr = BUILDING_SCALES[key];
    if (scArr) rawScene.scale.set(scArr[0], scArr[1], scArr[2]);
    wrap.add(rawScene);
    wrap.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rawScene);
    const center = new THREE.Vector3();
    box.getCenter(center);
    rawScene.position.set(-center.x, -box.min.y, -center.z);
    const detailTex = isBuilding ? getDetailTex(THREE, pickDetailKind(key)) : null;
    // Mark all geometries/materials shared so cloning & eviction never dispose shared GPU buffers
    wrap.traverse(ch => {
      if (!ch.isMesh) return;
      ch.receiveShadow = true;
      ch.castShadow = false;
      if (ch.geometry) {
        if (!ch.geometry.userData) ch.geometry.userData = {};
        ch.geometry.userData._nfsShared = true;
      }
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const m of mats) {
        if (!m) continue;
        if (!m.userData) m.userData = {};
        m.userData._nfsShared = true;
        if (isFoliage && m.isMeshStandardMaterial) {
          m.metalness=0;
          m.roughness=.96;
          m.envMapIntensity=.12;
          if(m.emissive)m.emissive.multiplyScalar(.35);
          if(m.color){
            const y=.2126*m.color.r+.7152*m.color.g+.0722*m.color.b;
            m.color.setRGB(.90*m.color.r+.10*y,.90*m.color.g+.10*y,.90*m.color.b+.10*y);
          }
        }
        // Alpha-cutout foliage cards need DoubleSide + crisp MASK alphaTest in Three.js r149
        if (m.alphaTest > 0 || isFoliage && m.map && /frond|foliage|bough/i.test(m.name || '')) {
          m.alphaTest = isFoliage ? .31 : .42;
          if(isFoliage) m.alphaToCoverage=+THREE.REVISION>=187;
          m.transparent = false;
          m.depthWrite = true;
          m.side = THREE.DoubleSide;
          if(isFoliage && m.isMeshStandardMaterial) {
            if(key.startsWith('tree_') && ch.material===m) crown(THREE,key,ch);
            window.GTLighting?.foliage(m);
          }
        }
        // Unified PBR material coherence across Blender hero & Gaon Banao SketchUp buildings
        if (isBuilding && m.isMeshStandardMaterial) {
          const mn = String(m.name || '').toLowerCase();
          const isGlass = /glass|win|mirror|glaze/.test(mn) || (m.transparent && m.opacity < 0.85);
          if (isGlass) {
            m.roughness = 0.24;
            m.metalness = 0.35;
          } else {
            m.roughness = Math.max(0.78, Math.min(0.90, m.roughness != null ? m.roughness : 0.84));
            m.metalness = Math.min(0.06, m.metalness != null ? m.metalness : 0.04);
            if (!m.map && detailTex && ch.geometry && ch.geometry.attributes && ch.geometry.attributes.uv) {
              m.map = detailTex;
              m.needsUpdate = true;
            }
          }
        }
        if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.18) {
          ch.userData.nightEmissive = true;
          if (m.emissiveIntensity !== undefined) m.userData._baseEmit = m.emissiveIntensity;
        }
      }
    });
    wrap.userData._nfsEnvKey = key;
    return wrap;
  }

  function preload(stageId) {
    const sid = String(stageId || '').toLowerCase();
    const list = STAGE_FILES[sid];
    const loader = getLoader();
    if (!list || !loader) return Promise.resolve(0);
    const jobs = list.map(([key, file]) => {
      if (CACHE.has(key)) return Promise.resolve();
      if (LOADING.has(key)) return LOADING.get(key);
      const p = new Promise(resolve => {
        loader.load(
          BASE + file + (key.startsWith('tree_') || key==='bush_cluster' ? '?v=82.2' : '?v=44'),
          gltf => {
            try {
              const norm = normalizeScene(gltf.scene, key);
              CACHE.set(key, norm);
              STAGE_VERSION.set(sid, (STAGE_VERSION.get(sid) || 0) + 1);
            } catch (e) {
              console.warn('[NFSEnvModels] normalize failed:', key, e);
            }
            LOADING.delete(key);
            resolve();
          },
          undefined,
          err => {
            console.warn('[NFSEnvModels] failed to load:', file, err);
            LOADING.delete(key);
            resolve();
          }
        );
      });
      LOADING.set(key, p);
      return p;
    });
    return Promise.all(jobs);
  }

  function cloneKey(key) {
    const src = CACHE.get(key);
    if (!src) return null;
    const c = src.clone(true);
    c.userData._nfsEnvKey = key;
    c.userData._nfsEnvGLB = true;
    return c;
  }

  function getVersion(stageId) {
    return STAGE_VERSION.get(String(stageId || '').toLowerCase()) || 0;
  }

  function getLandmark(stageId, landmarkId) {
    const sid = String(stageId || '').toLowerCase();
    const lid = String(landmarkId || '').toLowerCase();
    const entry = LANDMARK_MAP[sid] && LANDMARK_MAP[sid][lid];
    if (!entry) return null;
    const obj = cloneKey(entry.key);
    if (!obj) return null;
    obj.scale.setScalar(entry.scale || 1.0);
    return obj;
  }

  // Original bounded compact Karakoram shrubs and cultivated crowns. Use
  // the existing procedural bark/leaf resources rather than the old flat
  // olive/pistachio umbrella (a poor match for tamarisk and dry juniper).
  // A longer trunk and forked stems connect the foliage above the orchard.
  const hunzaLeafMats=new Map();
  function hunzaProp(T,profile,seed){
    const form=profile.key==='juniper'?'pine':'neem';
    const obj=window.NFSThreeShaders?.makeFoliageTree?.(T,form,seed);
    if(!obj)return null;
    const root=obj.children[0];
    if(!root?.isMesh)return null;
    const dry=profile.key==='tamarisk'||profile.key==='juniper';
    if(form==='neem'){
      // Keep each existing alpha-cutout card in the connected crown. The
      // root extends into the centre rather than ending below the foliage.
      root.scale.y*=dry?1.18:1.34;root.position.y=root.scale.y*.5;
      const tips=obj.children.slice(1);
      for(const card of tips){
        card.position.x*=.42;card.position.z*=.42;card.scale.x*=dry?.69:.83;card.scale.y*=dry?.76:.89;
        card.position.y=Math.max(root.scale.y*.76,card.position.y*(dry?.87:.97));
      }
      for(let i=0;i<2;i++){
        const angle=seed+i*2.4,end=new T.Vector3(Math.cos(angle)*(dry?.67:.87),root.scale.y*.91,Math.sin(angle)*(dry?.67:.87));
        const start=new T.Vector3(dry?Math.cos(angle)*.09:0,dry?.14:root.scale.y*.43,dry?Math.sin(angle)*.09:0);
        const dir=end.clone().sub(start),branch=root.clone();
        branch.position.copy(start).addScaledVector(dir,.5);branch.scale.set(dry?.48:.36,dir.length(),dry?.48:.36);
        branch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());obj.add(branch);
      }
    }
    let material;
    for(const card of obj.children){
      if(!card.material?.alphaTest)continue;
      material=hunzaLeafMats.get(profile.key);
      if(!material){material=card.material.clone();material.color.multiply(new T.Color(profile.tint));material.userData._nfsShared=true;window.GTLighting?.foliage(material);hunzaLeafMats.set(profile.key,material);}
      card.material=material;
    }
    const j=.91+(seed%17)*.012;
    obj.scale.set(profile.width*j*(dry?.84:1),profile.height*j*(form==='pine'?.81:1),profile.width*j*(dry?.84:1));
    obj.rotation.y=(seed%360)*Math.PI/180;
    obj.userData.regionalSpecies=profile.key;obj.userData._isFoliageGLB=true;obj.userData._nfsEnvGLB=true;
    return obj;
  }

  function getProp(stageId, kind, seed, zone, rural=false) {
    const sid = String(stageId || '').toLowerCase();
    const k = String(kind || '').toLowerCase();
    const s = Math.abs(seed | 0);
    // 1. Check real textured alpha-cutout foliage GLBs first!
    const archetype=treeKind.test(k)&&window.GTRegionalTrees?.choose(sid,zone?.id||zone,s,rural,k);
    if(sid==='hunza'&&archetype&&archetype.key!=='poplar')return hunzaProp(window.THREE,archetype,s);
    const fEntry = archetype?{key:formAsset[archetype.form],scale:1,cluster:/cluster/.test(k)}:FOLIAGE_MAP[k];
    if (fEntry) {
      const primary = cloneKey(fEntry.key);
      if (!primary) return null;
      const jitter = 0.88 + ((s * 37) % 100) * 0.0036; // 0.88..1.24 natural variation
      const yaw = ((s * 73) % 360) * (Math.PI / 180);
      const inner = primary.children[0] || primary;
      inner.rotation.y = yaw;
      if (!fEntry.cluster) {
        const base=fEntry.scale*jitter;
        // Stable per-tree aspect ratios, not just resized identical crowns.
        const width=.88+((s*19)%101)*.0022, depth=.90+((s*31)%97)*.0021;
        primary.scale.set(base*width*(archetype?.width||1),base*(.91+((s*11)%89)*.0025)*(archetype?.height||1),base*depth*(archetype?.width||1));
        if(archetype)primary.userData.regionalSpecies=archetype.key;
        primary.userData._isFoliageGLB = true;
        return primary;
      }
      const grp = new window.THREE.Group();
      primary.scale.set(fEntry.scale*jitter*(archetype?.width||1),fEntry.scale*jitter*(archetype?.height||1),fEntry.scale*jitter*(archetype?.width||1));
      grp.add(primary);
      const second = cloneKey(fEntry.key);
      if (second) {
        const i2 = second.children[0] || second;
        i2.rotation.y = yaw + 2.15;
        second.position.set(1.65 * (s % 2 ? 1 : -1), 0, -1.85);
        second.scale.copy(primary.scale).multiplyScalar(.78);
        grp.add(second);
      }
      grp.userData._nfsEnvGLB = true;
      grp.userData._isFoliageGLB = true; if(archetype)grp.userData.regionalSpecies=archetype.key;
      return grp;
    }
    return null;
  }

  function getLamp(stageId) {
    if (String(stageId || '').toLowerCase() === 'karachi') {
      return cloneKey('karachi_lamp');
    }
    return null;
  }

  function listLoaded() {
    return Array.from(CACHE.keys());
  }

  function hasFoliage(stageId) {
    const sid = String(stageId || '').toLowerCase();
    const list = STAGE_FILES[sid];
    if (!list) return false;
    return list.some(([key]) => (key.startsWith('tree_') || key === 'bush_cluster') && CACHE.has(key));
  }

  window.NFSEnvModels = {
    preload,
    getVersion,
    getLandmark,
    getProp,
    getLamp,
    listLoaded,
    hasFoliage,
    STAGE_FILES
  };
})();
