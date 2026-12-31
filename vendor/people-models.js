/* ============================================================================
 * Grand Trunk '97 — vendor/people-models.js
 * Hybrid pooled pedestrian rigs. The nearest 7/4/2 (high/medium/low)
 * use a single purpose-built skinned, traditionally clothed body and the
 * shared CC0 MakeHuman face layer; clothing folds and separated fingers
 * are geometry, not texture cutouts. Existing Pakistani GLBs (CC BY 4.0,
 * @ALVIDGD) and the cheap instanced far crowd remain as fallbacks.
 * ============================================================================ */
(function () {
  'use strict';

  const BASE = './assets/models/people/';
  const MAX_ACTORS = 8; // legacy Pakistani GLBs; close skinned anatomical pool has its own small budget

  const DEFS = [
    { key: 'pk_man',         file: 'pk_man.glb',         kind: 'rigged', role: 'man',    height: 1.73, tint: false, weight: 3, armDrop: 0 },
    { key: 'pk_baloch',      file: 'pk_baloch.glb',      kind: 'rigged', role: 'man',    height: 1.76, tint: false, weight: 3, armDrop: 0 },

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

  // Near characters: a single light skinned mesh for draped local clothing,
  // hands and shoes. Meter-scale joints remain compatible with the existing
  // ground-speed-locked two-bone walk. Real anatomy is separately shared.
  const CLOSE_POOL=[];
  let closeBudget=6, closeUsed=0, anatomyLoaded=false, closeTier="high";
  const CLOSE_MATS=new Map();
  let contactMesh=null,contactGeo=null,contactMat=null,contactDummy=null,contactCount=0;
  function addContactPool(parent){if(typeof document==='undefined'||!document.createElement)return;const T=window.THREE;if(!contactGeo){contactGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,1,32,32,30);g.addColorStop(0,'rgba(18,15,12,.55)');g.addColorStop(.38,'rgba(18,15,12,.31)');g.addColorStop(1,'rgba(18,15,12,0)');x.fillStyle=g;x.fillRect(0,0,64,64);contactMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false});contactDummy=new T.Object3D();}contactMesh=new T.InstancedMesh(contactGeo,contactMat,9);contactMesh.name='Pedestrian contact shadows';contactMesh.count=0;contactMesh.frustumCulled=false;contactMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(contactMesh);}
  function contact(x,y,z,yaw,scale){if(!contactMesh||contactCount>=9)return;contactDummy.position.set(x,y+.018,z);contactDummy.rotation.set(0,yaw,0);contactDummy.scale.set(.68*scale,1,.82*scale);contactDummy.updateMatrix();contactMesh.setMatrixAt(contactCount++,contactDummy.matrix);}
  const REGION=['kameez','shalwar','shoe','skin','shawl','vest','trim','hat'];
  function streetProfile(person,seed){
    const q=Math.abs(seed|0), variance=n=>35+(q*n%31);
    return {body:person.female?'feminine':'masculine',skin:person.skin||'#a97656',hair:person.hair||'#25201d',eyes:['#392a20','#493322','#342820'][q%3],shirt:person.kameez||'#b7ac96',pants:person.shalwar||'#c6bdaa',shoes:person.shoe||'#38322a',height:50,faceWidth:variance(7),jaw:variance(13),nose:variance(17),brow:variance(3),hairStyle:q%3===0?'short':'natural',headwear:'none',facialHair:person.female||person.role==='child'?'none':q%4===0?'moustache':q%4===1?'stubble':'none',eyewear:'none'};
  }
  function closeStyle(p){return `${p.female?'f':'m'}:${p.female?'dupatta':p.hat||'none'}:${p.shawl?'shawl':p.chestCol?'vest':'plain'}`;}
  function closeBody(person,seed){
    const T=window.THREE, profile=streetProfile(person,seed), female=!!person.female;
    const group=new T.Group();group.name='GT97 anatomical pedestrian';
    const bones=[],bi={};
    const bone=(name,parent,x,y,z)=>{let b=new T.Bone();b.name=name;b.position.set(x,y,z);if(parent)parent.add(b);bi[name]=bones.length;bones.push(b);return b;};
    // Rest human proportions: hip 0.87, shoulder 1.40, neck 1.46, head 1.72m.
    const hips=bone('Hips',null,0,.87,0),torso=bone('Torso',hips,0,0,0),head=bone('Head',torso,0,.59,0);
    const shoulder=female?.156:.171,hip=female?.102:.099;
    for(const [name,sign] of [['L',1],['R',-1]]){
      const thigh=bone('UpperLeg'+name,hips,sign*hip,0,0),shin=bone('LowerLeg'+name,thigh,0,-.395,0),foot=bone('Foot'+name,shin,0,-.398,0);
      const upper=bone('UpperArm'+name,torso,sign*shoulder,.50,0),lower=bone('LowerArm'+name,upper,sign*.012,-.274,0),hand=bone('Hand'+name,lower,sign*.005,-.245,0);
    }
    const skin=profile.skin,verts=[],indices=[],joints=[],weights=[],regions=[],shades=[],uvs=[];
    const idx=name=>bi[name]??bi.Torso;
    function vertex(x,y,z,r,shade,b1,b2,w=1,clothLegs=null){const i=verts.length/3;verts.push(x,y,z);if(clothLegs){joints.push(idx('Hips'),idx('UpperLegL'),idx('UpperLegR'),0);weights.push(1-clothLegs[0],clothLegs[0]*clothLegs[1],clothLegs[0]*(1-clothLegs[1]),0);}else{joints.push(idx(b1),idx(b2||b1),0,0);weights.push(w,1-w,0,0);}regions.push(REGION.indexOf(r));shades.push(shade);return i;}
    // Elliptical rings, subtly folded like fabric, taper smoothly at wrist,
    // ankle, hem and shoulder. Optional arc leaves an open face or scarf edge.
    function tube(rings,region,n=16,fold=.035,arc0=0,arc1=Math.PI*2){
      const full=Math.abs(arc1-arc0-Math.PI*2)<.0001,cols=full?n:n+1,start=verts.length/3;
      for(let k=0;k<rings.length;k++){
        const [y,cx,cz,rx,rz,b1,b2,w=1]=rings[k];
        for(let i=0;i<cols;i++){
          const a=arc0+(arc1-arc0)*i/n, fl=1+fold*(.65*Math.sin(a*5+k*.76)+.35*Math.sin(a*9-k*.58));
          const sh=1+fold*1.8*Math.sin(a*5+k*.76)+.014*Math.cos(a*3+k*.7);
          const skirt=region==='kameez'&&b1==='Hips'&&y<.87?[Math.min(.98,(.87-y)/.25),Math.max(0,Math.min(1,.5+Math.cos(a)*1.12))]:null;
          vertex(cx+Math.cos(a)*rx*fl,y,cz+Math.sin(a)*rz*fl,region,sh,b1,b2,w,skirt);uvs.push(i/n,y*2.1);
        }
      }
      const ascending=rings[rings.length-1][0]>=rings[0][0];
      for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
        const a=start+k*cols+i,b=start+k*cols+(full?(i+1)%cols:i+1),c=a+cols,d=b+cols;
        if(ascending)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
      }
    }
    const ell=(cx,cy,cz,rx,ry,rz,region,b,n=10,m=7)=>{
      const rings=[];for(let k=0;k<=m;k++){const a=-Math.PI/2+Math.PI*k/m, r=Math.max(.003,Math.cos(a));rings.push([cy+Math.sin(a)*ry,cx,cz,rx*r,rz*r,b]);}tube(rings,region,n,0);
    };
    const hipW=female?.177:.168,waist=female?.144:.157,chest=female?.170:.179;
    // Long kameez / kurta, knee-length for women, calf-free for walking men.
    // The front/back hems breathe and drape around loose shalwar instead of
    // the previous rigid cones and floating blocky chest.
    const hem=female?.47:.59;
    tube([[hem,0,.005,hipW+.067,.211,'Hips'],[hem+.10,0,.004,hipW+.060,.195,'Hips'],[.78,0,.002,hipW+.043,.151,'Hips','Torso',.8],[.90,0,0,hipW+.026,.132,'Hips','Torso',.4],[1.04,0,0,waist,.096,'Torso'],[1.19,0,.003,chest,.109,'Torso'],[1.32,0,.003,chest+.012,.112,'Torso'],[1.40,0,0,shoulder,.085,'Torso'],[1.455,0,0,.066,.063,'Torso'],[1.462,0,0,.059,.055,'Torso']], 'kameez',20,.045);
    // Collar and placket stitches, subtle darker edging; all part of same draw.
    tube([[1.448,0,0,.068,.065,'Torso'],[1.473,0,0,.065,.062,'Torso']], 'trim',14,.012);
    for(let k=0;k<4;k++)ell(0,1.39-k*.055,.095+k*.004,.009,.009,.009,'trim','Torso',6,4);
    if(person.chestCol&&!female){
      tube([[.91,0,0,hipW+.046,.153,'Torso'],[1.06,0,0,waist+.023,.123,'Torso'],[1.20,0,0,chest+.016,.125,'Torso'],[1.32,0,0,chest+.018,.123,'Torso'],[1.405,0,0,shoulder-.012,.099,'Torso'],[1.435,0,0,.073,.068,'Torso']], 'vest',18,.025);
      for(let k=0;k<4;k++)ell(0,1.34-k*.088,.129,.008,.008,.008,'trim','Torso',7,4);
    }
    // Shalwar: wide fabric at the upper thigh, softly creased calf and gathered cuff.
    for(const [name,s] of [['L',1],['R',-1]]){
      const x=s*hip,L='UpperLeg'+name,K='LowerLeg'+name,F='Foot'+name,A='UpperArm'+name,E='LowerArm'+name,H='Hand'+name;
      tube([[.09,x,0,.044,.049,K],[.12,x,0,.057,.064,K],[.22,x,0,.068,.076,K],[.36,x,0,.078,.083,K],[.45,x,0,.083,.087,K,L,.8],[.50,x,0,.087,.092,L,K,.65],[.63,x,0,.085,.085,L],[.80,x,0,.080,.079,L],[.88,x,0,.074,.075,L]], 'shalwar',14,.09);
      tube([[.082,x,0,.045,.050,K],[.105,x,0,.045,.049,K]],'trim',12,.02);
      // Rounded toes with broader sole, then uppers taper at ankle. The
      // stance-foot solver keeps these in contact with pavement.
      tube([[.008,x,.052,.060,.143,F],[.027,x,.052,.060,.143,F],[.044,x,.053,.056,.131,F],[.072,x,.025,.052,.095,F],[.093,x,-.014,.044,.055,F],[.097,x,-.014,.012,.015,F]],'shoe',14,.015);
      const sx=s*shoulder;
      tube([[.847,sx+s*.017,0,.037,.039,E],[.875,sx+s*.017,0,.043,.042,E],[.98,sx+s*.013,0,.047,.047,E],[1.063,sx+s*.012,0,.052,.052,E,A,.78],[1.12,sx+s*.007,0,.056,.056,A,E,.75],[1.25,sx,0,.058,.060,A],[1.35,sx,0,.061,.062,A],[1.395,sx-s*.003,0,.058,.058,A],[1.428,sx-s*.025,0,.033,.040,A],[1.44,sx-s*.030,0,.003,.003,A]],'kameez',14,.055);
      tube([[.844,sx+s*.017,0,.039,.040,E],[.867,sx+s*.017,0,.040,.041,E]],'trim',12,.018);
      // Modeled palm and separated, tapered fingers (not skin-colored mittens).
      const hx=sx+s*.017;
      ell(hx,.811,.004,.039,.048,.023,'skin',H,12,8);
      for(let f=0;f<4;f++){
        const dx=(f-1.5)*.015, len=[.046,.058,.053,.042][f];
        ell(hx+dx,.775-len*.36,.007,.009,len*.63,.010,'skin',H,7,6);
      }
      tube([[.773,hx-s*.047,.011,.009,.012,H],[.801,hx-s*.038,.010,.013,.015,H],[.825,hx-s*.026,.006,.013,.016,H]],'skin',9,0);
    }
    // Neck and head placeholders are completely clothed; actual visible head
    // comes from GTAnatomy when loaded. Only a small collar opening exposes skin.
    tube([[1.45,0,0,.055,.051,'Head'],[1.50,0,-.008,.056,.052,'Head']], 'skin',12,0);
    // Dupatta hood with a real open face, back drape and folds across shoulders.
    // The lower scarf panels are torso-skinned; the hood moves with the head.
    if(female){
      tube([[1.46,0,-.005,.108,.104,'Head'],[1.52,0,-.004,.103,.110,'Head'],[1.60,0,-.003,.104,.114,'Head'],[1.68,0,-.002,.090,.098,'Head'],[1.725,0,0,.047,.052,'Head'],[1.737,0,0,.003,.003,'Head']], 'shawl',18,.045,2.45,6.98);
      tube([[1.10,0,.015,.185,.122,'Torso'],[1.24,0,.010,.203,.121,'Torso'],[1.38,0,0,.207,.099,'Torso'],[1.46,0,0,.104,.094,'Torso']], 'shawl',16,.075,2.72,6.85);
      // narrow descending scarf ends on the front, leaving the face unobstructed.
      tube([[.91,-.12,.105,.036,.023,'Torso'],[1.13,-.105,.121,.045,.022,'Torso'],[1.30,-.128,.104,.050,.027,'Torso'],[1.42,-.124,.046,.044,.030,'Torso']], 'shawl',10,.08);
      tube([[1.03,.119,.105,.036,.024,'Torso'],[1.20,.114,.119,.042,.022,'Torso'],[1.34,.130,.083,.042,.026,'Torso'],[1.42,.124,.043,.044,.028,'Torso']], 'shawl',10,.07);
    }else if(person.shawl){
      tube([[.93,-.14,.09,.055,.027,'Torso'],[1.10,-.13,.09,.066,.037,'Torso'],[1.28,-.13,.045,.091,.065,'Torso'],[1.405,-.12,0,.110,.083,'Torso'],[1.46,-.10,0,.065,.062,'Torso']], 'shawl',12,.07);
      tube([[1.20,0,-.011,.184,.125,'Torso'],[1.36,0,-.018,.199,.095,'Torso'],[1.43,0,0,.082,.067,'Torso']], 'shawl',16,.07,2.7,6.65);
    }
    // Pakol/white topi or locally wrapped turban, with visible textile rim.
    if(!female&&person.hat&&person.hat!=='none'){
      if(person.hat==='pakol'){
        tube([[1.655,0,-.005,.091,.103,'Head'],[1.673,0,-.004,.112,.121,'Head'],[1.698,0,-.004,.112,.120,'Head'],[1.720,0,-.006,.091,.102,'Head'],[1.728,0,-.006,.035,.041,'Head']], 'hat',18,.027);
      }else if(person.hat==='turban'){
        tube([[1.642,0,-.008,.087,.098,'Head'],[1.66,0,-.007,.111,.116,'Head'],[1.695,0,-.008,.112,.118,'Head'],[1.73,0,-.008,.099,.104,'Head'],[1.756,0,-.008,.065,.071,'Head'],[1.767,0,-.008,.006,.006,'Head']], 'hat',20,.07);
        tube([[1.671,0,-.008,.111,.117,'Head'],[1.68,0,-.008,.116,.121,'Head'],[1.691,0,-.008,.111,.117,'Head']], 'trim',18,.04);
      }else{
        tube([[1.659,0,-.002,.088,.099,'Head'],[1.67,0,-.002,.091,.101,'Head'],[1.719,0,-.002,.088,.096,'Head'],[1.733,0,-.002,.052,.058,'Head'],[1.735,0,-.002,.005,.005,'Head']], 'hat',16,.028);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(verts.length),3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const matKey=closeTier==='high'?'woven':'basic';let mat=CLOSE_MATS.get(matKey);if(!mat){mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:0,side:T.DoubleSide});if(matKey==='woven'&&window.GTAnatomy?.getDetail){mat.bumpMap=window.GTAnatomy.getDetail('fabric');mat.bumpScale=.0013;}CLOSE_MATS.set(matKey,mat);}
    const mesh=new T.SkinnedMesh(geo,mat);mesh.name='skinned local kameez, shalwar, hands';mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=false;group.add(mesh);mesh.add(hips);group.updateMatrixWorld(true);mesh.bind(new T.Skeleton(bones));
    const headBox=new T.Box3(new T.Vector3(-.083,1.465,-.091),new T.Vector3(.083,1.719,.101));
    const fallback=[];const fs=new T.MeshStandardMaterial({color:skin,roughness:.75});const fh=new T.MeshStandardMaterial({color:profile.hair,roughness:.88});const fe=new T.MeshStandardMaterial({color:0x3c281e,roughness:.55});
    function face(g,m,x,y,z,sx,sy,sz){let o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);head.add(o);fallback.push(o);return o;}
    const sg=new T.SphereGeometry(1,12,9);
    face(sg,fs,0,.125,0,.078,.118,.079);face(sg,fs,-.077,.128,-.003,.016,.034,.021);face(sg,fs,.077,.128,-.003,.016,.034,.021);
    face(sg,fs,0,.12,.076,.022,.035,.026);face(sg,fe,-.026,.147,.072,.011,.008,.008);face(sg,fe,.026,.147,.072,.011,.008,.008);
    face(new T.SphereGeometry(1,12,7,0,Math.PI*2,0,Math.PI*.59),fh,0,.135,-.009,.081,.116,.081);
    const headAnchor=new T.Object3D();headAnchor.name='anatomy center';headAnchor.position.y=.12;head.add(headAnchor);
    const actor={key:'close',style:closeStyle(person),group,mesh,geo,mat,regions,shades,profile,headParts:fallback,headBox,actual:1.72,bones:findBones(group),sharedBones:{Head:head},def:{key:'close',height:1.72,armDrop:-.072,role:female?'woman':'man'},usedFrame:-1,person:null};
    recolourClose(actor,person);
    if(anatomyLoaded&&window.GTAnatomy?.attachHead){try{actor.anatomy=window.GTAnatomy.attachHead({group,bones:{Head:headAnchor},profile,headParts:fallback,headBox,actual:1.72},{low:true,scale:.95});if(actor.anatomy){for(const o of fallback)o.visible=false;if(!female&&person.hat&&person.hat!=='none'&&actor.anatomy.children[1])actor.anatomy.children[1].visible=false;}}catch(err){console.warn('Pedestrian anatomy fallback',err);}}
    return actor;
  }
  function recolourClose(a,p){
    const T=window.THREE,base=p.kameez||'#b8ad98',sw=p.shawl||'#9b7467',trim=new T.Color(base).multiplyScalar(.78);
    const palette=[base,p.shalwar||'#c6bdaa',p.shoe||'#33302b',a.profile.skin,sw,p.chestCol||'#4c524c',trim,p.hatCol||'#e7ddca'].map(x=>new T.Color(x));
    const c=a.geo.attributes.color;
    for(let i=0;i<c.count;i++){const col=palette[Math.max(0,a.regions[i])],k=a.shades[i];c.setXYZ(i,col.r*k,col.g*k,col.b*k);}c.needsUpdate=true;
  }
  function destroyClose(a){
    if(a.person)a.person.actor=null;if(a.group.parent)a.group.parent.remove(a.group);
    a.mesh.skeleton?.dispose();a.geo.dispose();
    const g=new Set(),m=new Set();for(const o of a.headParts){if(o.geometry&&!g.has(o.geometry)){g.add(o.geometry);o.geometry.dispose();}if(o.material&&!m.has(o.material)){m.add(o.material);o.material.dispose();}}
    if(a.anatomy){a.anatomy.traverse(o=>{if(o.geometry&&!o.geometry._nfsShared&&!o.geometry.userData?._nfsShared&&!g.has(o.geometry)){g.add(o.geometry);o.geometry.dispose();}if(o.material&&!m.has(o.material)){m.add(o.material);o.material.dispose();}});}
  }
  function acquireClose(p,seed){
    if(closeUsed>=closeBudget||p.seated||window.GTAnatomy?.preload&&!anatomyLoaded)return null;
    let a=p.actor?.key==='close'&&p.actor.group.parent===poolGroup&&p.actor.usedFrame!==frameTag?p.actor:null;
    const style=closeStyle(p),role=p.female?'woman':'man';
    if(!a)a=CLOSE_POOL.find(x=>x.usedFrame!==frameTag&&x.style===style);
    if(!a&&CLOSE_POOL.length<9){a=closeBody(p,seed);poolGroup.add(a.group);CLOSE_POOL.push(a);}
    if(!a)a=CLOSE_POOL.find(x=>x.usedFrame!==frameTag&&x.def.role===role);
    if(!a)return null;
    closeUsed++;a.usedFrame=frameTag;
    if(a.person!==p)recolourClose(a,p);
    return a;
  }

  function ensureLoading() {
    if (loading || !window.THREE?.GLTFLoader) return loading;
    const loader = new window.THREE.GLTFLoader();
    const anatomy=window.GTAnatomy?.preload?.().then(()=>{anatomyLoaded=true;}).catch(()=>{});
    loading = Promise.all([anatomy,...DEFS.map(async def => {
      try {
        const gltf = await loader.loadAsync(BASE + def.file + '?v=29');
        TEMPLATES.set(def.key, { def, scene: normalizeModel(gltf.scene, def) });
        readyCount++;
      } catch (err) {
        console.warn('[NFSPeopleModels] failed:', def.file, err);
      }
    })]);
    return loading;
  }

  function ensurePool(scene) {
    if (!scene || !window.THREE) return null;
    if (parentScene !== scene) {
      if (poolGroup && poolGroup.parent) poolGroup.parent.remove(poolGroup);
      poolGroup = new window.THREE.Group();
      poolGroup.name = 'RealPeoplePool';
      scene.add(poolGroup);addContactPool(poolGroup);
      parentScene = scene;
      for (const actor of POOL) disposeActor(actor);
      POOL.length = 0;
      for(const actor of CLOSE_POOL)destroyClose(actor);CLOSE_POOL.length=0;
    }
    return poolGroup;
  }

  function pickDef(person, seed, cityId) {
    if (!readyCount||person.female||person.role==='child'||Math.abs(seed)%5<2) return null;
    const candidates = [];
    for (const def of DEFS) {
      if (!TEMPLATES.has(def.key)) continue;

      let w = def.weight;
      // Favor authentic Baloch turban model in Quetta, Pakistani shalwar kameez everywhere!
      if(def.key==='pk_baloch'){
        w=cityId==='quetta'?9:cityId==='karachi'?2:1;
      }else if(def.key==='pk_man')w+=cityId==='murree'||cityId==='peshawar'?8:5;
      else if(cityId==='quetta'||cityId==='peshawar'||cityId==='murree')w=Math.max(1,w-1);
      for (let i = 0; i < w; i++) candidates.push(def);
    }
    return candidates.length?candidates[Math.abs(seed)%candidates.length]:null;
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
    const slots=[0,1,0,0];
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

  function beginFrame(scene,tier) {
    ensureLoading();
    ensurePool(scene);
    frameTag++;closeUsed=0;contactCount=0;closeTier=tier||'high';closeBudget=tier==='low'?2:tier==='med'?4:7;
  }

  function place(person, x, y, z, yaw, gaitPhase, walkAmp, idlePhase, seed, cityId) {
    if (!poolGroup || person.seated) return false;
    const previous=person.actor;
    let actor=acquireClose(person,seed),def;
    if(!actor){
      if(!readyCount)return false;
      if(person.modelCount!==readyCount){person.model=pickDef(person,seed,cityId);person.modelCount=readyCount;}
      def=person.model;if(!def)return false;
      actor=previous?.key===def.key && previous.group.parent===poolGroup && previous.usedFrame!==frameTag?previous:acquireActor(def,seed);
      if(!actor)return false;
      def=person.model=actor.def;
    }else def=actor.def;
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
    if(actor.key==='close')contact(x,y,z,yaw,hs);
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
    for(const a of CLOSE_POOL){if(a.usedFrame!==frameTag)a.group.visible=false;}
    if(contactMesh){contactMesh.count=contactCount;contactMesh.instanceMatrix.needsUpdate=true;}
    warming=false;
  }

  function dispose() {
    for (let i = 0; i < POOL.length; i++) disposeActor(POOL[i]);
    for(const actor of CLOSE_POOL)destroyClose(actor);CLOSE_POOL.length=0;
    if (poolGroup && poolGroup.parent) poolGroup.parent.remove(poolGroup);
    poolGroup = null;contactMesh=null;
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
    totalModels: DEFS.length,
    crowdStats:()=>({near:CLOSE_POOL.filter(x=>x.group.visible).length,nearTotal:CLOSE_POOL.length,anatomical:CLOSE_POOL.filter(x=>x.group.visible&&x.anatomy).length,nearTriangles:CLOSE_POOL.filter(x=>x.group.visible).reduce((n,x)=>{x.group.traverse(o=>{if(o.isMesh&&o.visible)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});return n;},0),legacy:POOL.filter(x=>x.group.visible).length})
  };
})();
