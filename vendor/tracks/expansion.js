// Original closed Arcade roads. Coordinates are metres east, north and up,
// relative to the grid. Region selects an art kit, never a surveyed route.
(function(root){
  'use strict';
  const courses=[
    {
      id:'gwadar',city:'Gwadar',name:'Gwadar Coast',region:'karachi',province:'Balochistan',
      timeLabel:'SUNSET',weather:'clear',difficulty:1,phase:[.42,.76],accent:'#ffb858',
      sky:['#438caa','#f29d66','#f7cf99'],haze:'#e4ceb2',traffic:['van','truck','motorbike','bus'],
      blurb:'Build speed beside the Arabian Sea. Brake for the lighthouse bend, climb the headland and slip back through the fishing quarter.',
      hazards:[[.07,'spray'],[.17,'sand'],[.41,'sand'],[.62,'dust'],[.83,'loading']],
      points:[[0,0,0],[0,350,0],[0,680,1],[-90,980,2],[10,1240,3],[310,1290,7],[610,1110,21],[960,1190,36],[1270,1000,44],[1250,690,35],[910,520,15],[870,330,9],[1240,100,5],[1340,-280,4],[1050,-590,3],[550,-600,1],[200,-700,1],[0,-520,0],[0,-250,0]],
      sectors:[
        [0,'clifton','West Bay','Sea wall sprint','coastalWall palm palmCluster flag'],
        [.22,'bluff','Koh-e-Batil','Headland climb','palmCluster coastalWall utilityPole billboard'],
        [.46,'makran','Makran Road','Long salt flats','utilityPole palm dhaba billboard'],
        [.72,'harbour','Fish Harbour','Net sheds & tea stalls','streetCart palm parkedCar dhaba flag'],
        [.92,'dodarya','Marine Drive','Beach approach','palm coastalWall palmCluster']
      ], landmark:['Harbour light',.145,-1]
    },
    {
      id:'saltrange',city:'Salt Range',name:'Salt Range Motorway',region:'quetta',province:'Punjab',
      timeLabel:'AFTERNOON',weather:'clear',difficulty:2,phase:[.21,.51],accent:'#f4cb67',
      sky:['#5390ba','#89bcd4','#f4d6ae'],haze:'#d9c6ad',traffic:['truck','van','bus','truck'],
      blurb:'Carry momentum up the M-2 grade. The cutting hides a tightening right and loaded trucks crawl up the long return ramp.',
      hazards:[[.23,'works'],[.43,'gravel'],[.65,'dust'],[.79,'works']],
      points:[[0,0,0],[0,370,2],[0,740,18],[240,1090,44],[730,1250,71],[900,1590,96],[1220,1680,119],[1520,1380,140],[1590,990,131],[1240,700,105],[720,640,82],[570,385,70],[920,150,48],[1720,-50,13],[1860,-460,-9],[1500,-900,-34],[710,-1050,-30],[110,-840,-14],[0,-610,-6],[0,-300,-2]],
      sectors:[
        [0,'m2','M-2 North','Freight climb','barrier rock tree billboard'],
        [.24,'cut','Salt Cutting','Red sandstone walls','rock wall barrier'],
        [.43,'kallar','Kallar Kahar','Downhill esses','tree barrier rock'],
        [.67,'service','Service Road','Truck stop bypass','dhaba parkedCar wall tree'],
        [.81,'ramp','Lilla Ramp','Full throttle return','rock barrier tree billboard']
      ], landmark:['Salt escarpment',.277,1]
    },
    {
      id:'swat',city:'Swat Valley',name:'Swat Valley Run',region:'murree',province:'Khyber Pakhtunkhwa',
      timeLabel:'RAIN',weather:'rain',difficulty:2,phase:[.12,.42],accent:'#84ddad',
      sky:['#50798b','#93aeb3','#bdd1c7'],haze:'#adc0b8',traffic:['minibus','van','motorbike','bus'],
      blurb:'Leave the timber lodges in light rain. Link the wooded bends above the valley, then ease off over wet leaves on the way back into town.',
      hazards:[[.15,'leaves'],[.29,'rock'],[.46,'leaves'],[.6,'rock'],[.77,'loading'],[.9,'leaves']],
      points:[[0,0,0],[0,280,0],[0,510,8],[-190,755,19],[-110,950,33],[210,905,48],[400,1210,70],[725,1310,98],[860,1140,112],[605,850,89],[670,640,75],[1050,720,54],[1320,560,36],[1100,205,17],[1270,-60,9],[1020,-295,-7],[690,-195,-12],[515,-465,-22],[155,-610,-12],[0,-460,-4],[0,-235,0]],
      sectors:[
        [0,'lodge','Fizagat','Timber lodges','pine cottage wall tallCedar'],
        [.19,'forest','Cedar Ridge','Wet forest esses','pineCluster barrier pine tallCedar'],
        [.39,'high','Malam Road','Wooded descent','viewShelter pine wall tallCedar'],
        [.64,'mall-road','Mingora','Town hairpin','stall chaiCart cottage flag'],
        [.82,'orchard','Valley Floor','Low cloud','pineCluster cottage pine wall']
      ], landmark:['Valley lodge',.063,1]
    },
    {
      id:'hunza',city:'Hunza',name:'Hunza High Pass',region:'quetta',province:'Northern Areas',
      timeLabel:'MORNING',weather:'clear',difficulty:3,phase:[.08,.36],accent:'#a9e3ff',
      sky:['#286896','#7fb2d2','#e4eef0'],haze:'#b7cfe0',traffic:['van','truck','minibus'],
      blurb:'Follow the river shelf before switching back above the orchards. Save your brakes for the steep, exposed descent below the fort.',
      hazards:[[.13,'gravel'],[.28,'rock'],[.44,'gravel'],[.66,'rock'],[.84,'leaves']],
      points:[[0,0,0],[0,300,0],[0,580,12],[-125,870,32],[35,1210,56],[390,1340,85],[760,1150,114],[700,952,131],[300,875,150],[285,710,167],[945,628,196],[1240,870,211],[1480,723,193],[1400,386,155],[970,247,127],[565,340,98],[443,155,79],[890,-35,56],[1280,-230,26],[1160,-570,-4],[785,-670,-25],[445,-470,-27],[140,-650,-19],[0,-480,-7],[0,-225,0]],
      sectors:[
        [0,'hanna-lake','River Shelf','Glacial water','rock barrier tree'],
        [.18,'spur','Karakoram','Stacked switchbacks','rock tree barrier'],
        [.42,'summit','Eagle Ridge','High pass','barrier rock wall'],
        [.59,'jinnah-road','Karimabad','Fort descent','mudCompound orchardTree wall flag'],
        [.78,'urak-valley','Apricot Terraces','Stone orchard walls','orchardTree wall rock tree']
      ], landmark:['Hill fort',.61,-1]
    }
  ];
  // Periodic Catmull-Rom, sampled at about 5 m before the metric route
  // fitter resamples to constant arc length. Never duplicate the endpoint.
  function path(points){
    const data=[], at=i=>points[(i+points.length)%points.length];
    points.forEach((b,i)=>{
      const a=at(i-1),c=at(i+1),d=at(i+2);
      const count=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/5);
      for(let j=0;j<count;j++){
        const t=j/count;
        for(let k=0;k<3;k++){
          const p=b[k],q=c[k],u=(q-a[k])/2,v=(d[k]-p)/2;
          data.push(10*(p+t*(u+t*(3*(q-p)-2*u-v+t*(2*(p-q)+u+v)))));
        }
      }
    });
    return data;
  }
  function landmark(T,id){
    const group=new T.Group(),materials=new Map();
    function piece(x,y,z,w,h,d,color,taper){
      if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.86}));
      const geo=taper?new T.CylinderGeometry(w*taper,w,h,12):new T.BoxGeometry(w,h,d);
      const m=new T.Mesh(geo,materials.get(color));m.position.set(x,y+h/2,z);
      m.castShadow=m.receiveShadow=true;group.add(m);return m;
    }
    if(id==='gwadar'){
      piece(0,-3,0,3,18,0,0xf5ead1,.53);
      piece(0,7,0,2.26,3,0,0xb33323,.91);
      piece(0,15,0,2.35,.55,0,0x403b36,1);
      piece(0,15.55,0,1.45,2.3,0,0xffd389,1).material.emissive.setHex(0xffa82d);
      piece(0,17.85,0,2,1.8,0,0x932618,.07);
    }else if(id==='saltrange'){
      const stone=[0x976046,0xc18a65,0xa05643,0xe0b290];
      for(let i=0;i<4;i++)for(let j=0;j<7-i;j++)
        piece(i*.5,j*3-4,i*7-10,9-j*.47,3.15,0,stone[j%4],.93).rotation.y=i*.2;
    }else{
      const fort=id==='hunza',wall=fort?0xc9ac82:0xe2d0ac;
      piece(0,-4,0,13,5,20,0x837263);
      for(let j=0;j<3;j++){
        const w=12-j*2,d=18-j*3,y=1+j*3.6;
        piece(0,y,0,w,3.6,d,wall);
        piece(0,y+3.3,0,w+1,.35,d+1,0x563e2b);
        for(const sign of [-1,1])for(let k=-1;k<=1;k++){
          piece(k*2.6,y+1.25,sign*d/2,1.3,1.45,.18,0x342f2b);
          piece(sign*w/2,y+1.25,k*3.7,.18,1.45,1.65,0x342f2b);
        }
      }
      if(fort)for(const x of [-4,4])piece(x,9,4,3,5,3,wall);
      else for(const s of [-1,1])piece(2.3*s,12.65,0,5.6,.42,14,0x355344).rotation.z=-s*.44;
    }
    return group;
  }
  root.GTInfill ||= {};
  root.NFSTracks ||= {};
  for(const spec of courses){
    const {id,city,name,region,province,timeLabel,weather,difficulty,traffic,hazards,blurb,phase,accent}=spec;
    const base=root.NFS_STAGES.find(s=>s.id===region),kit=root.NFSTracks[region];
    const zones=spec.sectors.map(([startFrac,key,title,subtitle,kinds],i)=>({
      id:key,name:title,subtitle,startFrac,endFrac:spec.sectors[i+1]?.[0]??1,
      props:kinds.split(' '),accent,lampStyle:kit?.zones[0].lampStyle,
      billboards:[[title.toUpperCase(),city.toUpperCase()],[city.toUpperCase(),subtitle.toUpperCase()]]
    }));
    const [label,frac,side]=spec.landmark;
    root.NFSTracks[id]={id,city,region,weather,atmosphere:timeLabel,zones,
      buildProp:kit?.buildProp,buildLamp:kit?.buildLamp,buildLandmark:landmark,
      landmarkPlacements:[{id,name:label,frac,side,lateralOffset:24}],
      gantryStyle:{...kit?.gantryStyle,subtitle:name.toUpperCase(),textBottom:city.toUpperCase(),accent},
      potholeProfile:{density:id==='saltrange'?.12:.36,size:1,muddy:weather==='rain'},
      dayNight:{...kit?.dayNight,startPhase:phase[0],endPhase:phase[1]}};
    root.GTRoutesData[id]=path(spec.points);
    const r=root.GTRouteGeometry.get({id});
    const span=Math.max(...r.map.flat().map(Math.abs));
    root.GTInfill[id]={N:r.N,start:r.start,buildings:[],skyline:[],period:{omit:[],distant:[],verge:[]}};
    root.NFS_STAGES.push({id,city,name,region,biome:base.city,province,timeLabel,weather,difficulty,traffic,hazards,blurb,
      lengthKm:r.N*r.step/1000,radio:'shuffle',landmark:id,landmarks:[id],
      props:[...new Set(zones.flatMap(z=>z.props))],features:zones.slice(0,3).map(z=>z.name+' · '+z.subtitle),
      palette:{...base.palette,sky:spec.sky,haze:spec.haze,fog:spec.haze,accent},gpsMap:r.map.map(a=>a.map(v=>100*v/span))});
  }
})(window);
