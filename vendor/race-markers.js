// Single streamed timing gantry. The start/finish gate doubles as sector four.
(() => {
  'use strict';
  const gates = new WeakMap();
  function build(T,scene) {
    const group = new T.Group();
    group.name='Sector timing';
    const metal = new T.MeshStandardMaterial({ color:0x323942, metalness:.45, roughness:.58 });
    const trim = new T.MeshBasicMaterial({color:0x36e3c4});
    const unit = new T.BoxGeometry(1,1,1);
    function beam(x,y,z,w,h,d,material=metal) {
      const m = new T.Mesh(unit,material);
      m.scale.set(w,h,d);
      m.position.set(x,y,z);
      m.castShadow=material===metal;
      group.add(m);
    }
    for (const side of [-1,1]) {
      beam(side*8.42,2.87,0,.32,5.74,.35);
      beam(side*8.42,.54,0,.65,1.08,.76);
      beam(side*8.42,2.96,-.19,.15,3.65,.05,trim);
      beam(side*8.42,5.1,0,.48,.2,.5,trim);
    }
    beam(0,5.78,0,17,.3,.37);
    beam(0,5.47,0,11,1.6,.49);
    beam(0,4.66,0,11,.06,.51,trim);
    beam(0,.026,0,15.25,.022,.34,trim);
    const cv=document.createElement('canvas');
    cv.width=1024;cv.height=144;
    const map=new T.CanvasTexture(cv);
    if ('colorSpace' in map) map.colorSpace=T.SRGBColorSpace;
    else map.encoding=T.sRGBEncoding;
    map.anisotropy=4;
    const face=new T.Mesh(new T.PlaneGeometry(10.92,1.53),new T.MeshBasicMaterial({map}));
    face.position.set(0,5.47,-.251);
    face.rotation.y=Math.PI;
    group.add(face);
    scene.add(group);
    return {group,cv,map,trim};
  }
  function update(T,scene,race,path,base,behind) {
    let gate=gates.get(scene);
    const {N}=race.track;
    const timed=race.mode==='time', blitz=race.mode==='checkpoint';
    const n=Math.round(base*4/N+.20);
    const i=Math.round(n*N/4)-base+behind;
    if ((!timed && !blitz) || n<1 || n>3 || i<1 || i>=path.xs.length-2) {
      if (gate) gate.group.visible=false;
      return;
    }
    if (!gate) { gate=build(T,scene); gates.set(scene,gate); }
    const {group,cv,map,trim}=gate;
    group.visible=true;
    group.position.set(path.xs[i],path.ys[i],path.zs[i]);
    group.rotation.y=path.yaws[i];
    const label=timed ? 'SECTOR  0'+n : 'CHECKPOINT  0'+n;
    if (label!==gate.label) {
      gate.label=label;
      const c=cv.getContext('2d');
      const accent=timed?'#50edcf':'#ffbd43';
      trim.color.set(accent);
      c.fillStyle='#0c1726';c.fillRect(0,0,1024,144);
      c.fillStyle=accent;
      for(const side of [-1,1])for(let k=0;k<3;k++){
        const x=512+side*(358+55*k);
        c.beginPath(); c.moveTo(x,8);c.lineTo(x-side*32,8);
        c.lineTo(x-side*63,72);c.lineTo(x-side*32,136);
        c.lineTo(x,136);c.lineTo(x-side*31,72);c.fill();
      }
      c.fillStyle='#ffffff';c.textAlign='center';c.textBaseline='middle';
      c.font='italic 900 83px Arial, sans-serif';
      c.fillText(label,512,77,546);
      map.needsUpdate=true;
    }
  }
  window.GTRaceMarkers={update};
})();
