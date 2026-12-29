/* ============================================================================
 * Grand Trunk '97 — vendor/people-models.js
 * Hybrid real 3D character crowd loader & bone animator:
 *  - 2 real Pakistani traditional Shalwar Kameez GLBs (CC BY 4.0, @ALVIDGD):
 *      pk_man.glb    (off-white shalwar kameez, 3.5k tris, 224 KB)
 *      pk_baloch.glb (cream shalwar kameez + turban + shawl, 4.2k tris, 481 KB)
 *  - 5 rigged CC0 Quaternius humans (re-tinted to authentic South Asian skin &
 *    muted Pakistani clothing palettes, driven with smooth walk/arm bone cycles):
 *      q_man_casual, q_man_casual2, q_man_worker, q_woman_casual, q_woman_formal
 * Capped at 16 pooled real actors nearest the camera for silky 60 fps.
 * ============================================================================ */
(function () {
  'use strict';

  const BASE = './assets/models/people/';
  const MAX_ACTORS = 16;

  const DEFS = [
    { key: 'pk_man',         file: 'pk_man.glb',         kind: 'rigged', role: 'man',    height: 1.73, tint: false, weight: 3, armDrop: 0 },
    { key: 'pk_baloch',      file: 'pk_baloch.glb',      kind: 'rigged', role: 'man',    height: 1.76, tint: false, weight: 3, armDrop: 0 },
    { key: 'q_man_casual',   file: 'q_man_casual.glb',   kind: 'rigged', role: 'man',    height: 1.73, tint: true,  weight: 2, armDrop: 1.22 },
    { key: 'q_man_casual2',  file: 'q_man_casual2.glb',  kind: 'rigged', role: 'man',    height: 1.71, tint: true,  weight: 2, armDrop: 1.22 },
    { key: 'q_man_worker',   file: 'q_man_worker.glb',   kind: 'rigged', role: 'worker', height: 1.74, tint: true,  weight: 1, armDrop: 1.22 },
    { key: 'q_woman_casual', file: 'q_woman_casual.glb', kind: 'rigged', role: 'woman',  height: 1.63, tint: true,  weight: 2, armDrop: 1.22 },
    { key: 'q_woman_formal', file: 'q_woman_formal.glb', kind: 'rigged', role: 'woman',  height: 1.64, tint: true,  weight: 2, armDrop: 1.22 }
  ];

  const SKIN_HEXES = [0xc99672, 0xb8825d, 0xa36e4c, 0xd4a682, 0x8f5d3e];
  const OUTFIT_HEXES = [0xe8e0cf, 0xd3c4a8, 0x4b5c49, 0x3b4d63, 0x6e3230, 0x7a593f, 0x4f4e4a, 0x8f7e5e, 0x2f5a57];

  const TEMPLATES = new Map(); // key -> { def, scene }
  let loading;
  let readyCount = 0;

  // Pool of live scene actors: array of { key, group, bones, def, active, usedFrame }
  const POOL = [];
  let frameTag = 0;
  let parentScene = null;
  let poolGroup = null;

  function cloneSkinned(source) {
    const sourceLookup = new Map();
    const cloneLookup = new Map();
    const clone = source.clone();

    function parallelTraverse(a, b, cb) {
      cb(a, b);
      for (let i = 0; i < a.children.length; i++) {
        if (b.children[i]) parallelTraverse(a.children[i], b.children[i], cb);
      }
    }
    parallelTraverse(source, clone, (srcNode, clnNode) => {
      sourceLookup.set(clnNode, srcNode);
      cloneLookup.set(srcNode, clnNode);
    });
    // Multiple material groups on one rig share the same pose texture.
    const rigs = new Map();
    clone.traverse(node => {
      if (!node.isSkinnedMesh) return;
      const srcMesh = sourceLookup.get(node);
      if (!srcMesh || !srcMesh.skeleton) return;
      let rig = rigs.get(srcMesh.skeleton);
      if (!rig) {
        rig = srcMesh.skeleton.clone();
        rig.bones = srcMesh.skeleton.bones.map(b => cloneLookup.get(b) || b);
        rigs.set(srcMesh.skeleton, rig);
      }
      node.bind(rig, srcMesh.bindMatrix);
    });
    return clone;
  }

  function normalizeModel(raw, def) {
    const THREE = window.THREE;
    const wrap = new THREE.Group();
    wrap.add(raw);
    wrap.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(raw);
    const sz = new THREE.Vector3();
    const ct = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ct);
    const h = Math.max(0.05, sz.y);
    const sc = def.height / h;
    raw.scale.multiplyScalar(sc);
    wrap.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(raw);
    const c2 = new THREE.Vector3();
    b2.getCenter(c2);
    raw.position.x -= c2.x;
    raw.position.z -= c2.z;
    raw.position.y -= b2.min.y;
    wrap.traverse(ch => {
      if (!ch.isMesh) return;
      ch.castShadow = false;
      ch.receiveShadow = true;
      ch.frustumCulled = false; // animated skinned bounds can drift from bind box
    });
    return wrap;
  }

  function tintActor(group, def, seed) {
    const clonedMats = [];
    if (!def.tint) return clonedMats;
    const skin = SKIN_HEXES[Math.abs(seed * 3) % SKIN_HEXES.length];
    const clothA = OUTFIT_HEXES[Math.abs(seed * 7 + 1) % OUTFIT_HEXES.length];
    const clothB = OUTFIT_HEXES[Math.abs(seed * 5 + 3) % OUTFIT_HEXES.length];
    const matMap = new Map();
    group.traverse(ch => {
      if (!ch.isMesh || !ch.material) return;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      const next = mats.map(m => {
        if (!m || !m.color || !m.clone) return m;
        const mn = String(m.name || '').toLowerCase();
        if (matMap.has(m)) return matMap.get(m);
        const c = m.clone();
        if (mn.includes('skin')) c.color.setHex(skin);
        else if (/eye|eyebrow|hair|black|grey|brown/.test(mn)) { /* keep natural */ }
        else if (/purple|limegreen|red|red_dark|worker_yellow|white|lightbrown|gold/.test(mn)) {
          c.color.setHex(/white|lightbrown/.test(mn) ? clothB : clothA);
        }
        matMap.set(m, c);
        clonedMats.push(c);
        return c;
      });
      ch.material = Array.isArray(ch.material) ? next : next[0];
    });
    return clonedMats;
  }

  function disposeActor(actor) {
    if (!actor) return;
    if (actor.person) actor.person.actor=null;
    if (actor.group && actor.group.parent) actor.group.parent.remove(actor.group);
    // Cloned skinned actors own bone textures, geometry and source materials
    // remain shared by templates and must outlive a pool replacement.
    actor.group?.traverse(node=>{ if(node.isSkinnedMesh) node.skeleton?.dispose?.(); });
    if (actor.clonedMats) {
      for (const m of actor.clonedMats) {
        try { if (m && m.dispose) m.dispose(); } catch (_) {}
      }
      actor.clonedMats.length = 0;
    }
  }

  function findBones(group) {
    const THREE = window.THREE;
    const bones = {};
    group.updateMatrixWorld(true);
    group.traverse(n => {
      if (!n.name) return;
      // Three.js GLTFLoader runs PropertyBinding.sanitizeNodeName(), stripping dots
      // so "UpperArm.L" becomes "UpperArmL" (match both forms to be safe).
      const nm = n.name.replace(/\./g, '');
      if (nm === 'UpperLegL') bones.legL = n;
      else if (nm === 'UpperLegR') bones.legR = n;
      else if (nm === 'LowerLegL') bones.shinL = n;
      else if (nm === 'LowerLegR') bones.shinR = n;
      else if (nm === 'UpperArmL') bones.armL = n;
      else if (nm === 'UpperArmR') bones.armR = n;
      else if (nm === 'LowerArmL') bones.foreL = n;
      else if (nm === 'LowerArmR') bones.foreR = n;
      else if (nm === 'FootL') bones.footL = n;
      else if (nm === 'FootR') bones.footR = n;
      else if (nm === 'HandR') bones.handR = n;
      else if (nm === 'Torso') bones.torso = n;
      else if (nm === 'Head') bones.head = n;
    });
    for (const k in bones) {
      const b = bones[k];
      b.userData._restQuat = b.quaternion.clone();
      const pw = new THREE.Quaternion();
      if (b.parent) b.parent.getWorldQuaternion(pw);
      b.userData._parentWorldRest = pw;
      b.userData._parentWorldRestInv = pw.clone().invert();
    }
    // Rest angles differ across the short and tall rigs. Measure once on
    // the unposed skeleton and solve subsequent footfalls in character space.
    const joint = bone => bone.getWorldPosition(new THREE.Vector3());
    const leg = (hip,knee,ankle) => {
      if (!hip || !knee || !ankle) return null;
      const a=joint(hip), b=joint(knee), c=joint(ankle);
      const up=Math.atan2(b.z-a.z,a.y-b.y);
      return {hip,knee,ankle,up,bend:up-Math.atan2(c.z-b.z,b.y-c.y),
        thigh:Math.hypot(b.z-a.z,a.y-b.y),calf:Math.hypot(c.z-b.z,b.y-c.y),
        height:a.y-c.y,offset:c.z-a.z};
    };
    bones.left=leg(bones.legL,bones.shinL,bones.footL);
    bones.right=leg(bones.legR,bones.shinR,bones.footR);
    if (bones.foreR && !bones.handR) {
      const elbow=joint(bones.foreR);
      bones.grip=bones.foreR.worldToLocal(elbow.clone().sub(joint(bones.armR)).multiplyScalar(.95).add(elbow));
    }
    return bones;
  }

  // Reusable scratch math objects (zero GC per frame)
  let _AX = null, _AY = null, _AZ = null, _Q1 = null, _Q2 = null, _Q3 = null;
  function applyCharRot(bone, rx, ry, rz) {
    if (!bone || !bone.userData._restQuat) return;
    const THREE = window.THREE;
    if (!_AX) {
      _AX = new THREE.Vector3(1, 0, 0);
      _AY = new THREE.Vector3(0, 1, 0);
      _AZ = new THREE.Vector3(0, 0, 1);
      _Q1 = new THREE.Quaternion();
      _Q2 = new THREE.Quaternion();
      _Q3 = new THREE.Quaternion();
    }
    // Compose character-space delta quaternion: Z FIRST (drop T-pose arms to sides),
    // THEN X (swing limb forward/back), THEN Y (twist/turn).
    _Q1.set(0, 0, 0, 1);
    if (rz) { _Q2.setFromAxisAngle(_AZ, rz); _Q1.premultiply(_Q2); }
    if (rx) { _Q2.setFromAxisAngle(_AX, rx); _Q1.premultiply(_Q2); }
    if (ry) { _Q2.setFromAxisAngle(_AY, ry); _Q1.premultiply(_Q2); }
    // Convert char-space delta into parent-local delta: inv(pw) * Q1 * pw * localRest
    _Q3.copy(bone.userData._parentWorldRestInv).multiply(_Q1).multiply(bone.userData._parentWorldRest).multiply(bone.userData._restQuat);
    bone.quaternion.copy(_Q3);
  }

  // The stance foot moves backward at pavement speed. The opposite foot
  // lifts through a Hermite return with equal velocity at toe-off and strike.
  function poseLeg(leg, phase, stride, sink, amp) {
    if (!leg) return;
    let offset=.25-phase, lift=0, toe=0;
    if (phase>.5) {
      const t=2*phase-1, arch=Math.sin(Math.PI*t);
      offset=-.25+t*(t*(3-2*t)-.5);
      lift=arch*leg.height*.112*amp;
      toe=arch*(.42-.64*t)*amp;
    }
    const dz=leg.offset+stride*offset;
    const dy=leg.height-sink-lift;
    const {thigh,calf}=leg;
    const cos=(dy*dy+dz*dz-thigh*thigh-calf*calf)/(2*thigh*calf);
    const flex=Math.acos(Math.max(-1,Math.min(1,cos)));
    const a=leg.up-Math.atan2(dz,dy)-Math.atan2(calf*Math.sin(flex),thigh+calf*Math.cos(flex));
    const k=flex-leg.bend;
    applyCharRot(leg.hip,a,0,0);
    applyCharRot(leg.knee,k,0,0);
    applyCharRot(leg.ankle,toe-a-k,0,0);
  }

  function ensureLoading() {
    if (loading || !window.THREE?.GLTFLoader) return loading;
    const loader = new window.THREE.GLTFLoader();
    loading = Promise.all(DEFS.map(async def => {
      try {
        const gltf = await loader.loadAsync(BASE + def.file + '?v=29');
        TEMPLATES.set(def.key, { def, scene: normalizeModel(gltf.scene, def) });
        readyCount++;
      } catch (err) {
        console.warn('[NFSPeopleModels] failed:', def.file, err);
      }
    }));
    return loading;
  }

  function ensurePool(scene) {
    if (!scene || !window.THREE) return null;
    if (parentScene !== scene) {
      if (poolGroup && poolGroup.parent) poolGroup.parent.remove(poolGroup);
      poolGroup = new window.THREE.Group();
      poolGroup.name = 'RealPeoplePool';
      scene.add(poolGroup);
      parentScene = scene;
      for (const actor of POOL) disposeActor(actor);
      POOL.length = 0;
    }
    return poolGroup;
  }

  function pickDef(person, seed, cityId) {
    if (!readyCount) return null;
    const wantWoman = !!person.female;
    const candidates = [];
    for (const def of DEFS) {
      if (!TEMPLATES.has(def.key)) continue;
      if (wantWoman && def.role !== 'woman') continue;
      if (!wantWoman && def.role === 'woman') continue;
      let w = def.weight;
      // Favor authentic Baloch turban model in Quetta & Peshawar, Pakistani shalwar kameez everywhere!
      if (def.key === 'pk_baloch' && (cityId === 'quetta' || cityId === 'peshawar')) w += 4;
      if (def.key === 'pk_man') w += (cityId === 'murree' || cityId === 'lahore' ? 4 : 2);
      for (let i = 0; i < w; i++) candidates.push(def);
    }
    if (!candidates.length) {
      for (const def of DEFS) if (TEMPLATES.has(def.key)) candidates.push(def);
    }
    return candidates[Math.abs(seed) % candidates.length] || null;
  }

  function createActor(def, seed) {
    const tpl=TEMPLATES.get(def.key);
    if (!tpl || POOL.length>=MAX_ACTORS) return null;
    const group=def.kind==='rigged' ? cloneSkinned(tpl.scene) : tpl.scene.clone(true);
    const clonedMats=tintActor(group,def,seed);
    const bones=def.kind==='rigged' ? findBones(group) : null;
    const actor={key:def.key,group,bones,def,clonedMats,usedFrame:-1};
    poolGroup.add(group);
    POOL.push(actor);
    return actor;
  }

  // One real hidden draw uploads every skeleton. Replacing a pooled actor
  // on the road used to allocate up to ten bone textures in a single frame.
  let warming=false;
  function warm(scene) {
    if (!ensurePool(scene) || !readyCount) return;
    const slots=[0,1,2,3,4,5,6,0,1,0,5,6,2,3,0,1];
    for (const i of slots) {
      if (POOL.length>=MAX_ACTORS) break;
      createActor(DEFS[i], 97+POOL.length*31);
    }
    warming=true;
  }

  function acquireActor(def, seed) {
    let substitute=null;
    for (const a of POOL) {
      if (a.usedFrame===frameTag) continue;
      if (a.key===def.key) { a.usedFrame=frameTag; return a; }
      if (!substitute && (a.def.role==='woman')===(def.role==='woman')) substitute=a;
    }
    // Preserve the character's role. StreetLife draws the instanced walker
    // when all compatible rigs are occupied.
    const actor=createActor(def,seed) || substitute;
    if (actor) actor.usedFrame=frameTag;
    return actor;
  }

  function beginFrame(scene) {
    ensureLoading();
    ensurePool(scene);
    frameTag++;
  }

  function place(person, x, y, z, yaw, gaitPhase, walkAmp, idlePhase, seed, cityId) {
    if (!poolGroup || !readyCount || person.seated) return false;
    // Keep the same outfit across depth sorting and avoid rebuilding the
    // weighted model list every frame. Released actor references expire on recycle.
    if (!person.model || person.modelCount!==readyCount) {
      person.model = pickDef(person, seed, cityId);
      person.modelCount = readyCount;
    }
    let def=person.model;
    if (!def) return false;
    const previous=person.actor;
    const actor=previous?.key===def.key && previous.group.parent===poolGroup && previous.usedFrame!==frameTag
      ? previous : acquireActor(def,seed);
    if (!actor) return false;
    def=person.model=actor.def;
    if (previous && previous!==actor) previous.person=null;
    if (actor.person && actor.person!==person) actor.person.actor=null;
    person.actor=actor; actor.person=person; actor.usedFrame=frameTag;
    const g = actor.group;
    g.visible = true;
    const amp = Math.max(0, Math.min(1, Number(walkAmp) || 0));
    const phase=(gaitPhase/(2*Math.PI)+.75)%1;
    const s=Math.cos(phase*2*Math.PI)*amp;
    const c=Math.sin(phase*2*Math.PI)*amp;
    const breath=Math.sin(idlePhase*.97)*.025*(1-amp*.6);
    const hs=Math.max(.66,Math.min(1.12,(person.height||def.height)/def.height));
    const stride=(person.stride || .74*(person.height || def.height))*amp/hs;
    const b=actor.bones;
    const support=phase<.5 ? b.left : b.right;
    const footOffset=(.25-(phase%.5))*stride + (support?.offset||0);
    const height=support?.height || .76;
    const sink=amp ? Math.max(0,height-Math.sqrt(Math.max(.04,height*height-footOffset*footOffset)))+.005*amp : 0;
    const shift=.026*c+.011*Math.sin(idlePhase*.83)*(1-amp);
    g.position.set(x+Math.cos(yaw)*shift,y-sink*hs,z-Math.sin(yaw)*shift);
    g.rotation.set(0,yaw,0);
    g.scale.setScalar(hs);
    if (b) {
      const drop = def.armDrop || 0;
      const notice=person.react||0, glance=person.glance||0;
      const chat=person.role==='chat'||person.role==='vendor';
      const gesture=chat ? Math.max(0,Math.sin(idlePhase*.85+person.phase))**3*(1-notice) : 0;
      if (amp>.001) {
        poseLeg(b.left,phase,stride,sink,amp);
        poseLeg(b.right,(phase+.5)%1,stride,sink,amp);
        actor.striding=true;
      } else if (actor.striding) {
        for (const leg of [b.left,b.right]) {
          if (!leg) continue;
          for (const joint of [leg.hip,leg.knee,leg.ankle]) joint.quaternion.copy(joint.userData._restQuat);
        }
        actor.striding=false;
      }

      // Left arm (+X): drop from T-pose (-drop around Z) + natural contralateral swing
      applyCharRot(b.armL, s*.32+breath-.28*gesture-.12*notice, 0, -drop+.11*notice);
      applyCharRot(b.foreL,-.13-Math.max(0,-s)*.32-.93*gesture-.45*notice,0,0);

      // Right arm (-X): drop from T-pose (+drop around Z), or raise cleanly forward to hold umbrella
      if (person.umbrella) {
        applyCharRot(b.armR, -.39, 0, drop*.95);
        applyCharRot(b.foreR, -1.47, 0, 0);
      } else {
        applyCharRot(b.armR, -s * 0.34 - breath, 0, drop);
        if (b.foreR) applyCharRot(b.foreR, -0.08 * (1 - amp) - (0.14 + Math.max(0, s) * 0.28) * amp, 0, 0);
      }

      // Subtle forward lean + counter-twist scaled by walk speed; gentle head scan when idle
      applyCharRot(b.torso,.038*amp+breath*.28-.047*notice,s*.085+glance*.25,-.024*c);
      applyCharRot(b.head,.064*gesture-.027*notice,glance*.61-s*.055+
        Math.sin(idlePhase*.45)*.14*(1-amp*.8)*(1-notice),.018*c);
      if (person.umbrella && b.foreR) {
        const grip=person.grip || (person.grip=new THREE.Vector3());
        if (b.handR) b.handR.getWorldPosition(grip);
        else b.foreR.localToWorld(grip.copy(b.grip));
      }
    }
    return true;
  }

  function endFrame() {
    for (const a of POOL) {
      if (a.usedFrame !== frameTag) {
        a.group.visible=warming;
        if (warming) a.group.position.set(0,-30,0);
      }
    }
    warming=false;
  }

  function dispose() {
    for (let i = 0; i < POOL.length; i++) disposeActor(POOL[i]);
    if (poolGroup && poolGroup.parent) poolGroup.parent.remove(poolGroup);
    poolGroup = null;
    parentScene = null;
    POOL.length = 0;
  }

  window.NFSPeopleModels = {
    preload: ensureLoading,
    warm,
    beginFrame,
    place,
    endFrame,
    dispose,
    readyCount: () => readyCount,
    totalModels: DEFS.length
  };
})();
