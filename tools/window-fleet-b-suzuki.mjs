// Window fleet B: same original SF-series body, true apertures and single glass skin. Run with local vetted node_modules.
// Loft the skin, glass, lens covers and trim from the same outlines. Each finish
// becomes one mesh except for rotating parts, shared by all four corners.
import { T,sides,mix,material,add,box,line,patch,flush,combineFinish,saveCar } from './car-geometry.mjs';
const {sin,cos,PI,sqrt,abs,max,min}=Math;
const paint=material('SF_Paint',0x6082a2,.43,.22);
const trim=material('Trim',0x25272a,.075,.46), seam=material('Seal',0x080a0d,.09,.42);
const satin=material('Pillar',0x15181d,.22,.23), silver=material('Polished',0xd1d6dc,.83,.19);
const glass=material('Window_Glass',0x132030,.19,.14);
const lens=material('Headlights',0x434b58,.61,.18), red=material('BrakeLights',0x75030b,.28,.2);
const white=material('Reverse',0xd2d6d5,.42,.24), amber=material('Signal',0xba420b,.28,.23);
const frontPlate=material('Plate_Front',0xf6f4ea),backPlate=material('Plate_Rear',0xf6f4ea);
const tire=material('Tire',0x1c1e20,.01,.83),machined=material('Alloy',0xbfc5c9,.67,.25);
const steel=material('Rotor',0x51565c,.48,.44);
const rimMetal=material('WheelFinish',0xffffff,.76,.215);
const blackwork=material('Blackwork',0xffffff,.15,.39);
const brightwork=material('Brightwork',0xffffff,.68,.23);
const sq=x=>x*x;
const trace=(mat,n,fn,r)=>line(mat,Array.from({length:n+1},(_,i)=>fn(i/n)),r);

function buildWheels(scene,hatch,axles) {
  // Rolled sidewalls, stepped rim lips, vented road wheels, lug nuts and hubs.
  function lathe(mat,profile,segments=48) {
    add(mat,new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),segments).rotateZ(-PI/2));
  }
  function disc(mat,x,r,d,y=0,z=0,n=36) {
    add(mat,new T.CylinderGeometry(r,r,d,n).rotateZ(-PI/2).translate(x,y,z));
  }
  const rim=hatch ? .191 : .178;
  lathe(tire,[[-.077,rim],[-.088,.212],[-.091,.238],[-.086,.26],[-.073,.276],
    [-.064,.281],[-.039,.282],[-.037,.278],[-.034,.278],[-.032,.282],
    [.032,.282],[.034,.278],[.037,.278],[.039,.282],[.064,.281],[.073,.276],
    [.086,.26],[.091,.238],[.09,.221],[.088,.218],[.09,.214],[.079,rim]]);
  lathe(silver,[[-.078,rim],[.078,rim],[.086,rim-.003],[.088,rim-.01],[.08,rim-.016],[.055,rim-.018]]);
  disc(seam,-.018,rim-.006,.109);
  disc(steel,.041,.123,.007);
  disc(satin,.047,.078,.005);
  const count=hatch ? 6 : 10;
  for(let i=0;i<count;i++) {
    const a=2*PI*i/count;
    const center=.5*(rim+.029);
    // Convex, tapered spokes, with a darker inset on the saloon.
    patch(machined,6,6,(u,v)=>{
      const r=mix(.044,rim-.011,v);
      const edge=(u-.5)*(hatch ? .061-.023*v : .035+.019*v);
      const x=.077+.012*sin(PI*v)-.018*(2*u-1)**6-.007*v;
      return [x,r*cos(a)-edge*sin(a),r*sin(a)+edge*cos(a)];
    });
    box(steel,[.058,center*cos(a),center*sin(a)],[.025,rim-.057,.034],0,a);
    if(!hatch)box(silver,[.088,center*cos(a),center*sin(a)],[.004,.073,.011],0,a);
  }
  disc(machined,.064,.066,.035);
  disc(silver,.082,.034,.008);
  disc(satin,.087,.024,.005);
  for (const s of sides)box(silver,[.091,s*.007,0],[.002,.005,.023],0,.42);
  for(let i=0;i<4;i++)disc(satin,.084,.0095,.01,.05*cos(i*PI/2),.05*sin(i*PI/2),8);
  combineFinish(rimMetal,[silver,machined,steel,seam,satin]);
  const source=new T.Group();
  flush(source);
  for(const s of sides) for(const z of axles) {
    const wheel=source.clone();
    wheel.position.set(s*.698,.282,z);
    if(s<0)wheel.rotation.y=PI;
    scene.add(wheel);
  }
}

// Pressed metal lettering on the boot. A minimal set of straight engraved strokes.
const letters={A:'06002026|0323',G:'200006262313',I:'1016',K:'0006|0320|0326',
  L:'000626',M:'0600132026',R:'0600202303|0326',S:'200003232606',T:'0020|1016',U:'00062620',
  W:'0006132620',Z:'00200626',F:'200006|0323'};
function badge(label,x,y,z) {
  const step=.005;
  for(const letter of label) {
    for(const path of letters[letter].split('|')) {
      for(let j=2;j+1<path.length;j+=2) {
        const p=k=>[x-step*Number(path[k]),y-step*Number(path[k+1]),z];
        const a=p(j-2),b=p(j);
        box(silver,[(a[0]+b[0])/2,(a[1]+b[1])/2,z],
          [Math.hypot(a[0]-b[0],a[1]-b[1])+.003,.004,.004],0,0,0,Math.atan2(b[1]-a[1],b[0]-a[0]));
      }
    }
    x-=.019;
  }
}

async function build(hatch) {
  const scene=new T.Scene(), half=hatch ? 1.875 : 2.045;
  const axles=hatch ? [-1.212,1.053] : [-1.145,1.22];
  const front=half-.23,rear=-half+.201;
  const bumper=hatch ? paint : trim;
  const base=hatch ? .151 : .18;
  // The shorter hatch nose has the same lamp height as the saloon.
  const belt=z=>.855-.041*z-.026*sq(z)-(hatch ? .102:.048)*sq(max(0,z-.8));
  const width=z=>.757-.048*(max(0,z/front,-z/rear))**10;
  const sideX=(z,v)=>width(z)+.029*sin(PI*v)-.015*(1-v)**5-.03*v**9;
  const wall=(z,y)=>sideX(z,(y-base)/(belt(z)-base));
  const topX=z=>width(z)-.03;
  const deckTop=(dir,x)=>dir*(half-(dir>0 ? .107 : .092)-.03*x*x-(dir>0 ? .093 : .079)*x**8);
  const ends=(dir,t)=>dir>0 ? front-.72-.708*t-.105*t**5 :
    hatch ? rear+.02+.391*t+.077*t**5 : rear+.596+.621*t+.086*t**4;
  const crown=(t,z)=>mix(belt(z),(hatch?1.302:1.333)-.055*sq(z+.49),t);
  const cabWidth=(z,t)=>mix(topX(z),.58,t)+.036*sin(PI*t)-.014*t**9;
  function shield(dir,t,f) {
    const z=ends(dir,t),arc=1-f*f;
    return [cabWidth(z,t)*f,crown(t,z)+(.019+.011*t)*arc,z+dir*(.067+.058*sin(PI*t))*arc];
  }
  const aRing=.318;
  const stations=[rear];
  for(const w of axles) {
    const last=stations.at(-1);
    for(let j=1;j<9;j++)stations.push(mix(last,w-aRing,j/9));
    for(let j=0;j<=24;j++)stations.push(w-aRing*cos(PI*j/24));
  }
  const last=stations.at(-1);
  for(let j=1;j<=9;j++)stations.push(mix(last,front,j/9));
  for(const s of sides) {
    patch(paint,stations.length-1,18,(u,v)=>{
      const z=stations[Math.round(u*(stations.length-1))];
      const d=min(...axles.map(w=>abs(z-w)));
      const beyond=z<axles[0]-aRing-.0001 || z>axles[1]+aRing+.0001;
      const edge=beyond ? (z>0 ? .477:.494) : base;
      const y=mix(d<=aRing+.0001 ? .282+sqrt(max(0,aRing*aRing-d*d)) : edge,belt(z),v);
      return [s*wall(z,y),y,z];
    });
    for (const w of axles) {
      // Return the lip into the wheel well. The inner lining follows the tyre.
      patch(seam,28,1,(u,v)=>[s*mix(.39,.752,v),.28+.321*sin(PI*u),w+.321*cos(PI*u)]);
      patch(paint,32,6,(u,v)=>{
        const r=.319+v*.053,z=w+r*cos(PI*u),y=.282+r*sin(PI*u);
        return [s*(wall(z,y)+.016*sin(PI*sqrt(v))+.007-.007*v),y,z];
      });
      for(const sign of sides){
        if(sign*w>0)continue;
        const z=w+sign*.327;
        box(paint,[s*(width(z)-.014),.242,z],[.048,.134,.039],.016);
      }
    }
    const midpoint=(axles[0]+axles[1])/2;
    box(paint,[s*.751,base+.048,midpoint],[.078,.104,axles[1]-axles[0]-.642],.031);
    box(seam,[s*.742,base-.002,midpoint],[.069,.021,axles[1]-axles[0]-.656],.009);
    // A single long aperture on the hatch and two doors on the saloon.
    const pillar=hatch ? -.452 : -.129;
    const doors=hatch ? [[.712,.682],[pillar,pillar-.048]] :
      [[.876,.831],[pillar,pillar-.024],[-1.114,-.778]];
    for (const [upper,lower] of doors) {
      trace(seam,10,t=>{
        const z=mix(upper,lower,1-Math.exp(-9*max(0,t-.237)));
        const y=mix(belt(z),base+.093,t);
        return [s*(wall(z,y)+.002),y,z];
      },.0033);
    }
    const doorHandles=hatch ? [-.309] : [.012,-.946];
    for(const z of doorHandles) {
      const y=belt(z)-.114,x=wall(z,y);
      box(seam,[s*(x+.003),y,z],[.021,.049,.145],.01);
      box(hatch?paint:trim,[s*(x+.015),y+.007,z],[.018,.032,.136],.009);
      box(silver,[s*(x+.025),y+.011,z],[.005,.004,.104]);
    }
    trace(hatch ? paint : trim,10,t=>{
      const z=mix(axles[0]+.28,axles[1]-.28,t),y=.48-.03*z;
      return [s*wall(z,y),y,z];
    },hatch ? .014 : .021);
    const signalZ=axles[1]-.273;
    box(amber,[s*wall(signalZ,.629),.629,signalZ],[.022,.032,.065],.01);
    // Real apertures. Painted shell and rubber surround are ring strips, not
    // opaque sheets stacked behind the transparent pane. Same original outline.
    const panes=hatch ?
      [[t=>ends(-1,t)+.101,t=>pillar-.044+.009*t],[t=>pillar+.042+.009*t,t=>ends(1,t)-.068]] :
      [[t=>ends(-1,t)+.119,t=>pillar-.043-.039*t],[t=>pillar+.039-.039*t,t=>ends(1,t)-.069]];
    const limits=(lo,hi,t,inner)=> {
      const v=Math.max(0,Math.min(1,(t-(inner?.038:.011))/((inner?.936:.963)-(inner?.038:.011))));
      const r=(inner?.014:0)+.029*(1-v)**9+.056*v**7;
      return [lo(t)+r,hi(t)-r];
    };
    const sideBand=(mat,a,b,lo,hi,off=0,m=20,n=20)=>patch(mat,m,n,(u,v)=>{
      if(s>0)u=1-u;
      const t=mix(a,b,v),z=mix(lo(t),hi(t),u);
      return [s*(cabWidth(z,t)+off),crown(t,z),z];
    });
    sideBand(paint,0,.011,t=>ends(-1,t),t=>ends(1,t),0,28,2);
    sideBand(paint,.963,1,t=>ends(-1,t),t=>ends(1,t),0,28,3);
    let prior=t=>ends(-1,t);
    for(const [lo,hi] of panes){
      const outerL=t=>limits(lo,hi,t,false)[0],outerR=t=>limits(lo,hi,t,false)[1];
      const innerL=t=>limits(lo,hi,t,true)[0],innerR=t=>limits(lo,hi,t,true)[1];
      sideBand(paint,.011,.963,prior,outerL,0,5,20);
      sideBand(seam,.011,.038,outerL,outerR,.002,20,3);
      sideBand(seam,.936,.963,outerL,outerR,.002,20,3);
      sideBand(seam,.038,.936,outerL,innerL,.002,3,24);
      sideBand(seam,.038,.936,innerR,outerR,.002,3,24);
      sideBand(glass,.038,.936,innerL,innerR,.003,24,24);
      prior=outerR;
    }
    sideBand(paint,.011,.963,prior,t=>ends(1,t),0,5,20);
    patch(satin,2,10,(u,t)=>{
      const z=pillar+(u-.5)*.118+(hatch ? .009:-.039)*t;
      return [s*(cabWidth(z,t)+.006),crown(t,z),z];
    });
    if (!hatch) {
      trace(trim,9,t=>{
        const z=-.942+.41*t;
        return [s*(cabWidth(z,t)+.012),crown(t,z),z];
      },.012);
    }
    trace(seam,12,u=>{
      const z=mix(ends(-1,0)+.085,ends(1,0)-.035,u);
      return [s*(topX(z)+.003),belt(z)+.008,z];
    },.009);
    for (const t of [.95,.987])trace(trim,10,u=>{
      const z=mix(ends(-1,t),ends(1,t),u);
      return [s*(cabWidth(z,t)+.002),crown(t,z),z];
    },.004);
    if(!hatch)trace(silver,12,u=>{
      const z=mix(ends(-1,0)+.17,ends(1,0)-.059,u);
      return [s*(topX(z)+.009),belt(z)+.005,z];
    },.003);
    const mirror=ends(1,0)-.145;
    box(satin,[s*.713,.87,mirror],[.154,.061,.125],.024);
    box(hatch?paint:trim,[s*.809,.908,mirror],[.192,.121,.126],.05,0,-s*.26);
    box(silver,[s*.818,.906,mirror-.061],[.154,.084,.012],.005,0,-s*.26);
    // Bucket seats with separate head restraints visible through the glazing.
    for(const z of [pillar-.046,pillar-.694]){
      box(trim,[s*.323,.838,z],[.481,.462,.116],.051,-.21);
      box(trim,[s*.323,1.106,z-.056],[.258,.157,.117],.051);
    }
  }
  box(seam,[0,.254,-.02],[1.214,.161,half*2-.526],.05);
  box(trim,[0,.737,ends(1,0)-.218],[1.268,.092,.404],.042);
  patch(paint,22,19,(u,v)=>{
    const f=u*2-1,z=mix(shield(-1,1,f)[2],shield(1,1,f)[2],v);
    return [.566*f,crown(1,z)+(.03+.018*sin(PI*v))*(1-f*f),z];
  });
  for(const dir of sides) {
    const span=(t,inner)=>{const v=Math.max(0,Math.min(1,(t-(inner?.063:.019))/((inner?.932:.968)-(inner?.063:.019))));return (inner?.951:.97)-.074*v**9-.036*(1-v)**9;};
    const screenBand=(mat,a,b,lo,hi,off=0,m=24,n=24)=>patch(mat,m,n,(u,v)=>{
      if(dir<0)u=1-u;
      const t=mix(a,b,v),f=mix(lo(t),hi(t),u),[x,y,z]=shield(dir,t,f);
      return [x,y+off,z+dir*off];
    });
    const ol=t=>-span(t,false),or=t=>span(t,false),il=t=>-span(t,true),ir=t=>span(t,true);
    screenBand(paint,0,.019,()=>-1,()=>1,0,28,2);
    screenBand(paint,.968,1,()=>-1,()=>1,0,28,2);
    screenBand(paint,.019,.968,()=>-1,ol,0,4,24);
    screenBand(paint,.019,.968,or,()=>1,0,4,24);
    screenBand(trim,.019,.063,ol,or,.003,24,3);
    screenBand(trim,.932,.968,ol,or,.003,24,3);
    screenBand(trim,.063,.932,ol,il,.003,4,24);
    screenBand(trim,.063,.932,ir,or,.003,4,24);
    screenBand(glass,.063,.932,il,ir,.004,28,24);
    // Bonnet or boot flows from the lower edge of its windscreen to the nose/tail.
    const face=dir>0?front:rear;
    const roll=(f,v)=>dir>0 ? .056*(1-f*f)*v**5 : .012*(1-f*f)*v**6;
    patch(paint,28,14,(u,v)=>{
      const f=2*u-1,z=mix(ends(dir,0),face,v);
      const arc=1-f*f;
      return [topX(z)*f,belt(z)+.019*arc+.012*sin(PI*v)*arc-roll(f,v),
        mix(shield(dir,0,f)[2],deckTop(dir,f),v)];
    });
    for(const s of sides)trace(trim,10,v=>{
      const f=s*(dir>0 ? .847:.923),z=mix(ends(dir,0),face,v);
      const arc=1-f*f;
      return [topX(z)*f,belt(z)+.019*arc+.012*sin(PI*v)*arc-roll(f,v)+.002,
        mix(shield(dir,0,f)[2],deckTop(dir,f),v)];
    },.003);
    const stop=dir>0 ? .478 : .495;
    // Close the flat shelf above the bumper all the way to the painted apron.
    patch(bumper,30,1,(u,t)=>{
      const f=u*2-1;
      return [mix(wall(face,stop),.729,t)*f,stop,
        mix(deckTop(dir,f),dir*(half-.042*f*f-.136*f**8-.038),t)];
    });
    patch(paint,30,8,(u,v)=>{
      const f=2*u-1,y=mix(stop,belt(face),v);
      return [f*wall(face,y),y+.019*v*(1-f*f)-roll(f,1)*v,deckTop(dir,f)];
    });
    // Continuous curved bumper extrusion, including the return to each arch.
    const levels=[[base,.046,.035],[base+.014,.032,.018],[base+.035,.029,.012],
      [base+.061,.035,.018],[.29,.022,.009],[.357,.014,.003],[.384,.008,0],
      [.413,.002,0],[.454,0,.005],[stop-.012,.013,.02],[stop,.038,.026]];
    const edge=axles[dir>0?1:0]+dir*.317;
    const corner=f=>half-.042*f*f-.136*f**8;
    patch(bumper,40,levels.length-1,(u,v)=>{
      const f=2*u-1,[y,inset,shrink]=levels[Math.round(v*(levels.length-1))];
      return [f*(.755-shrink),y,dir*(corner(f)-inset)];
    });
    for (const s of sides) {
      // Continue the bumper seam into the arch instead of letting the side
      // panels and fascia intersect at the rear quarters.
      trace(seam,8,u=>[s*mix(.731,wall(edge,stop)+.009,u),stop,
        mix(dir*(corner(1)-.036),edge,u)],.005);
      patch(bumper,8,levels.length-1,(u,v)=>{
        const [y,inset,shrink]=levels[Math.round(v*(levels.length-1))];
        const rounded=1-(1-u)**3;
        return [s*mix(.755-shrink,wall(edge,y)+.011,rounded),y,mix(dir*(corner(1)-inset),edge,u)];
      });
    }
    trace(seam,26,u=>{
      const f=u*2-1;
      return [f*.732,stop-.001,dir*(corner(f)-.036)];
    },.006);
    const y=dir===1 ? .365:.362;
    if (dir===1 || hatch) {
      box(trim,[0,y,dir*(half-.014)],[.427,.134,.021],.009);
      box(dir===1?frontPlate:backPlate,[0,y,dir*(half+.002)],[.394,.112,.009]);
    }
  }
  for(const s of sides)trace(trim,6,t=>{
    const [x,y,z]=shield(1,.071+.031*t,s*(.07+.771*t));
    return [x,y+.013,z+.018];
  },.008);
  for(let j=0;j<7;j++) trace(trim,8,u=>{
    const [x,y,z]=shield(-1,.181+.094*j,(u-.5)*1.754);
    return [x,y+.011,z-.011];
  },.0015);
  makeLamps(half,hatch);
  if(hatch){
    const z=ends(-1,1);
    box(paint,[0,1.286,z-.059],[1.173,.047,.209],.023,.055);
    trace(trim,10,t=>{
      const [x,y,d]=shield(-1,.089+.135*t,-.26+.83*t);
      return [x,y+.018,d-.024];
    },.009);
  }
  for(const y of [.206,.386]) trace(hatch ? paint : satin,24,u=>{
    const f=u*2-1;
    return [.713*f,y,-half+.04*f*f+.121*f**8+(y<.3 ? .034:.009)];
  },y<.3 ? .011:.006);
  for(const [mat,r,z] of [[silver,.039,-half+.084],[seam,.032,-half+.002]]){
    add(mat,new T.CylinderGeometry(r,r,mat===silver ? .164:.004,20)
      .rotateX(PI/2).translate(.427,.14,z));
  }
  combineFinish(blackwork,[seam,satin,trim]);
  combineFinish(brightwork,[silver,steel]);
  flush(scene);
  buildWheels(scene,hatch,axles);
  await saveCar(scene,hatch?'swift':'margalla',{compress:true});
}


function makeLamps(half,hatch) {
  const curve=(x,front=true)=>half-(front ? .103:.09)-.028*(x/.71)**2-.084*(x/.71)**8;
  // Fluted halogens follow the crease at the outer edges of the bonnet.
  const frontLamp=(s,u,v,d=0)=>{
    const edge=abs(v*2-1)**6;
    const x=mix(.313+.039*v**3+.014*edge,.755-.061*v**3-.021*edge,u);
    return [s*x,.493+.004*u+(.102+.035*u)*v,curve(x)+.018+d+.009*sin(v*PI)];
  };
  for(const s of sides) {
    patch(seam,18,8,(u,v)=>frontLamp(s,u*1.032-.014,v*1.084-.04,-.004));
    patch(lens,16,8,(u,v)=>frontLamp(s,.776*u,v));
    // Faceted reflectors under the lens ribs.
    for(const mid of [.213,.563]) {
      patch(silver,20,5,(u,v)=>frontLamp(s,mid+.147*cos(2*PI*u)*max(.01,v),
        .49+.345*sin(2*PI*u)*max(.01,v),.003+.009*(1-v*v)));
    }
    patch(white,7,8,(u,v)=>frontLamp(s,.783+.217*u,v));
    for(let i=1;i<21;i++)trace(steel,4,v=>frontLamp(s,i/21,v*.89+.055,.004),.0012);
    trace(trim,6,v=>frontLamp(s,.779,v,.004),.004);
    const x=hatch ? .565:.592;
    const z=half-.054;
    box(seam,[s*x,.394,z],[.205,.074,.068],.026,0,s*.256);
    box(amber,[s*x,.394,z+.008],[.174,.053,.073],.023,0,s*.256);
    if(hatch){
      box(trim,[s*.533,.241,half-.073],[.225,.109,.068],.026,0,s*.17);
      box(lens,[s*.526,.246,half-.043],[.163,.072,.034],.016,0,s*.17);
    }
  }
  box(seam,[0,.542,half-.102],[.646,.099,.023],.011);
  for(let i=-15;i<=15;i++){
    for(const s of sides)box(trim,[i*.019,.545,half-.089],[.003,.092,.003],0,0,0,s*.55);
  }
  box(seam,[0,.249,half-.034],[hatch ? .801:1.082,.118,.026],.013);
  for(const y of [.222,.256,.284])box(trim,[0,y,half-.02],[hatch ? .748:.925,.009,.007]);
  if(!hatch)box(trim,[0,.301,half-.015],[.947,.029,.015],.006);
  const yTop=hatch ? .696:.739;
  const lamp=(s,u,v,d=0)=>{
    const x=mix((hatch ? .349:.491)+.054*v,.786-.025*v,u);
    return [s*x,mix(.509,yTop,v)-.014*u**4,-curve(x,false)-.022-d-.012*sin(PI*v)];
  };
  for(const s of sides){
    patch(seam,14,10,(u,v)=>lamp(s,u*1.034-.02,v*1.066-.035,-.004));
    patch(red,14,10,(u,v)=>lamp(s,u,v));
    patch(amber,14,4,(u,v)=>lamp(s,u,(hatch ? .68:.076)+v*.27,.004));
    for(let i=1;i<8;i++)trace(trim,8,u=>lamp(s,u,i/8,.006),.0013);
    trace(silver,8,u=>lamp(s,u,.905,.004),.0015);
    if(hatch)patch(white,5,4,(u,v)=>lamp(s,u*.257,.111+v*.337,.006));
    else for(let i=0;i<3;i++)box(steel,[s*.388,.55+.018*i,-half+.067],[.167,.009,.007]);
  }
  patch(satin,22,7,(u,v)=>{
    const f=2*u-1,x=f*((hatch ? .349:.491)+.054*v);
    return [x,mix(.505,yTop,v),-curve(x,false)-.016];
  });
  if(!hatch) {
    box(seam,[0,.616,-half+.069],[.478,.193,.031],.014);
    // The saloon carries its plate in the boot recess instead of the bumper.
    box(backPlate,[0,.619,-half+.049],[.371,.134,.012]);
  }
  const badgeY=hatch ? .763:.788;
  badge(hatch?'SWIFT':'MARGALLA',-.307,badgeY,-half+.072);
  badge('SUZUKI',.449,badgeY,-half+.068);
  for(const s of sides){
    box(silver,[0,badgeY-.011+s*.013,-half+.065],[.048,.009,.007],0,0,0,-.44);
  }
  box(silver,[0,badgeY-.011,-half+.065],[.044,.009,.007],0,0,0,.49);
}
await build(true);
await build(false);
