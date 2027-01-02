// Road-aligned scenery & realistically scaled Pakistani architecture.
// Instanced meshes and locally baked materials serve the visible corridor.
(() => {
  'use strict';

  const scenes = new WeakMap();

  const profiles = {
    karachi:   ['SEA VIEW',     'CLIFTON',    'SADDAR',      0xd4c2a1, 0x3b6e64, 0xd86b33],
    lahore:    ['MALL ROAD',    'ANARKALI',   'WALLED CITY', 0xa6543c, 0x6f2634, 0xdf9b36],
    islamabad: ['BLUE AREA',    'FAISAL AVE', 'MARGALLA',    0xd6d4ca, 0x2c4b5c, 0x3d998b],
    peshawar:  ['QISSA KHWANI', 'G.T. ROAD',  'KHYBER',      0xc18a58, 0x38281d, 0xbe4a2a],
    quetta:    ['JINNAH ROAD',  'HANNA LAKE', 'BOLAN',       0xb58a62, 0x6a4b38, 0xd5a44e],
    murree:    ['LOWER TOPA',   'MALL ROAD',  'GALIYAT',     0xc4b59e, 0x274f3f, 0x8d3228]
  };

  const SHOPS = [
    ['CHAI KHANA',   'چائے خانہ   •   TEA & PARATHA', '#9a2f26'],
    ['AUTO WORKS',   'TYRES   •   OIL   •   SERVICE', '#1b4772'],
    ['NOOR BAKERY',  'نان   •   FRESH NAAN & RUSK',   '#165c4f'],
    ['SHAHI TIKKA',  'تکہ   •   BBQ & KARAHI',        '#7e2531'],
    ['SADDAR BOOKS', 'BOOKS   •   STATIONERY',        '#2c435a'],
    ['MEDICAL HALL', 'دوا خانہ   •   PHARMACY',       '#1f5b43']
  ];

  // Painted locally in Urdu with an English footline. Keep district signs
  // visually separate from the green road directions and race HUD.
  const STORES = {
    karachi:   [['سمندر','SAMANDAR  •  GRILL','#105f72'],['صدف','SADAF  •  TEXTILES','#7a2934'],['ساحل','SAHIL  •  BEACH CLUB','#226451']],
    lahore:    [['شاہی مٹھائی','SHAHI  •  SWEETS','#8c2e22'],['ریشم','RESHAM  •  SILK','#26443b'],['رنگ محل','RANG MAHAL  •  CRAFTS','#6b283f']],
    islamabad: [['مارگلہ','MARGALLA  •  PLAZA','#254762'],['شاہین','SHAHEEN  •  TRAVEL','#1a5d50'],['وفاق','WIFAQ  •  CENTRE','#303647']],
    peshawar:  [['قہوہ خانہ','QAHWA KHANA','#285747'],['خیبر','KHYBER  •  CARPETS','#822b22'],['چارسدہ','CHARSADDA  •  CLOTH','#20455f']],
    quetta:    [['خشک میوہ','BOLAN  •  DRY FRUIT','#802b20'],['زیارت','ZIARAT  •  APPLES','#274f38'],['بلوچستان','BALOCHISTAN  •  CRAFTS','#684325']],
    murree:    [['کشمیر','KASHMIR  •  LODGE','#793427'],['چنار','CHINAR  •  INN','#254d40'],['بادل','BADAL  •  HOTEL','#234055']],
    gwadar:    [['مکران','MAKRAN  •  GRILL','#105f72'],['گوادر','GWADAR  •  TEXTILES','#7a2934'],['ساحل','SAHIL  •  TEA','#226451']],
    saltrange: [['کالر کہار','KALLAR  •  TEA','#802b20'],['مٹھائی','LOCAL  •  SWEETS','#274f38'],['دستکاری','PUNJAB  •  CRAFTS','#684325']],
    swat:      [['سوات','SWAT  •  LODGE','#793427'],['مینگورہ','MINGORA  •  TEA','#254d40'],['باغ','VALLEY  •  HOTEL','#234055']],
    hunza:     [['ہنزہ','HUNZA  •  DRY FRUIT','#802b20'],['علی آباد','ALIABAD  •  TEA','#274f38'],['دستکاری','LOCAL  •  CRAFTS','#684325']]
  };

  // Shared subtle architectural colour palettes (avoid garish/neon walls)
  const KARACHI_COAST_WALLS  = [0xe2d8c5, 0xc5d4cd, 0xd6b99b, 0xe6dfd0];
  const KARACHI_SADDAR_WALLS = [0xcfb78d, 0xc5a87c, 0xd8c39b, 0xbfa178];
  const LAHORE_BRICK_WALLS   = [0xae583b, 0x93402e, 0xc08359, 0x864134];
  const LAHORE_PLAZA_WALLS   = [0xcbb08e, 0xbda181, 0xd3bc9c, 0xb88664];
  const ISB_MODERN_WALLS     = [0xe0ded5, 0xb8c4c7, 0xe6e4dc, 0xcab99e];
  const PESHAWAR_WALLS       = [0xbf8a5c, 0xa66b49, 0xd4aa7d, 0x98603d];
  const QUETTA_WALLS         = [0xb78e66, 0xa97f57, 0xc49c74, 0x9d7450];
  const MURREE_WALLS         = [0xccc0aa, 0xbdaea0, 0xd6cab6, 0xb3a189];
  const MURREE_ROOFS         = [0x215442, 0x1b4636, 0x8b3228, 0x762921];
  const ANARKALI_AWNINGS     = [0xb0322b, 0xd89328, 0x1f6950, 0x245a6e, 0x8f3348];
  const PESHAWAR_AWNINGS     = [0xa63928, 0x254f5e, 0xc88d2c, 0x3b6347];
  const GLASS_DAY            = [0xb1cad6, 0xe0dbbf, 0x91b8b3, 0xe3ecf4];
  const WINDOW_WARM          = [0xffbc68, 0xffd38e, 0xffad52, 0xcbe4f5];
  const TANK_COLORS          = [0x245c8a, 0x2d343a, 0xd8d3c5, 0x3b6c5a];
  const AC_COLOR             = 0xd6d4ce;
  const TRIM_DARK_WOOD       = 0x4b2f20;
  const TRIM_CEDAR           = 0x3e2d22;
  const STONE_PLINTH_LIGHT   = 0x8f8779;
  const STONE_PLINTH_DARK    = 0x676058;
  const SHUTTER_STEEL        = 0x5c646a;
  const CREAM_TRIM           = 0xebe0c6;

  // Pseudo-random deterministic integer hash in [0, 1008]
  function hashSeed(n, side, salt) {
    // Mix the regular plot spacing so consecutive blocks do not all share a
    // height, colour or roof type (especially when taking seed modulo four).
    let x = Math.imul(n + 49 + side * 31 + salt * 13, 1597334677);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    return ((x ^ (x >>> 16)) >>> 0) % 1009;
  }

  function colorTexture(T, canvas) {
    const texture = new T.CanvasTexture(canvas);
    if ('colorSpace' in texture) texture.colorSpace = T.SRGBColorSpace;
    else texture.encoding = T.sRGBEncoding;
    texture.anisotropy = 4;
    return texture;
  }

  function buildGrainTexture(T) {
    return finish(T, 256, 256, (c, random) => {
      const wash = c.createLinearGradient(0,0,0,256);
      wash.addColorStop(0,'#cecac2');
      wash.addColorStop(.12,'#f1efe9');
      wash.addColorStop(.64,'#f6f4ef');
      wash.addColorStop(1,'#ccc5b9');
      c.fillStyle = wash;
      c.fillRect(0,0,256,256);
      for (let i=0;i<5400;i++) {
        const x=random()*256,y=random()*256;
        c.fillStyle = i%4 ? 'rgba(64,52,43,.06)' : 'rgba(255,254,240,.41)';
        c.fillRect(x,y,.45+2.2*random(),random()*.9+1);
      }
      // Rain leaves narrow streaks on vertical concrete faces below the coping.
      for(let i=0;i<65;i++) {
        c.fillStyle='rgba(70,59,47,.11)';
        c.fillRect(256*random(),0,1+random()*3,random()*random()*140);
        const x=256*random(), r=4+random()*22;
        const stain=c.createRadialGradient(x,252,0,x,252,r);
        stain.addColorStop(0,'rgba(73,67,44,.23)');
        stain.addColorStop(1,'rgba(86,76,50,0)');
        c.fillStyle=stain;c.fillRect(x-r,252-r,r*2,r+4);
      }
    });
  }

  // Stucco: metre-scale aggregate, separate from generic trim and prop grain.
  function plasterTexture(T) {
    const tex=finish(T,512,512,(c,random)=>{
      c.fillStyle='#e9e6df';c.fillRect(0,0,512,512);
      for(let i=0;i<56;i++){
        const x=random()*512,y=random()*512,r=14+random()*92;
        for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
          if(x+dx+r<0||x+dx-r>512||y+dy+r<0||y+dy-r>512)continue;
          const g=c.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);
          g.addColorStop(0,i%3?'rgba(89,75,58,.18)':'rgba(255,253,244,.37)');
          g.addColorStop(1,'rgba(120,112,95,0)');
          c.fillStyle=g;c.fillRect(x+dx-r,y+dy-r,r*2,r*2);
        }
      }
      for(let i=0;i<19000;i++){
        c.fillStyle=i%5?'rgba(56,46,35,.105)':'rgba(255,252,239,.50)';
        c.fillRect(random()*512,random()*512,.45+random()*1.6,.45+random()*1.6);
      }
      for(let i=0;i<55;i++){
        c.fillStyle='rgba(98,84,65,.12)';
        c.fillRect(random()*512,random()*512,.6+random()*1.5,2+random()*17);
      }
    });
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return tex;
  }

  // Reuse one brushed sheet for shop shutters and corrugated tin roofing.
  function foldedMetal(T) {
    return finish(T,256,512,(c,random)=>{
      for(let i=0;i<512;i+=8) {
        c.fillStyle='#c0c1be'; c.fillRect(0,i,256,8);
        c.fillStyle='#f7f6ef'; c.fillRect(0,i+1,256,3);
        c.fillStyle='#79786e'; c.fillRect(0,i+6,256,2);
      }
      c.fillStyle='rgba(88,48,26,.4)';
      for(let j=0;j<920;j++) c.fillRect(256*random(),512*random(),1,1+random()*5);
      for(let i=0;i<8;i++) {
        c.fillStyle='#898983'; c.fillRect(32*i,0,1,512);
        for(let j=0;j<4;j++) {
          c.fillStyle='#353731'; c.fillRect(32*i+2,20+128*j,3,3);
        }
      }
    });
  }

  // Bake joint shadows, aggregate and weathering once, independently of the
  // visible blocks. All instances of a finish share a mipmapped texture.
  function finish(T, width, height, paint) {
    const cv = document.createElement('canvas');
    cv.width = width; cv.height = height;
    const ctx = cv.getContext('2d');
    let seed = 997;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    paint(ctx, random);
    return colorTexture(T, cv);
  }

  function masonry(T, type) {
    const paving = type === 'paving', brick = type === 'brick';
    const height = paving ? 256 : 512;
    return finish(T, 512, height, (c, random) => {
      const bw = paving ? 64 : brick ? 16 : 32;
      const bh = paving ? 32 : brick ? 6 : 14;
      c.fillStyle = paving ? '#847e75' : '#cdcac2';
      c.fillRect(0, 0, 512, height);
      for (let y = 0; y < height; y += bh) {
        for (let x = y % (bh * 2) ? -bw * .5 : 0; x < 512; x += bw) {
          const v = 245 - Math.floor(random() * (paving ? 43 : brick ? 36 : 14));
          c.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 5) + ')';
          c.fillRect(x + .65, y + .65, bw - .65, bh - .65);
          c.fillStyle = 'rgba(255,255,255,.56)';
          c.fillRect(x + 1, y + 1, bw - 2, paving ? 1.6 : .6);
        }
      }
      // Uneven lime wash and damp patches break up repeated block courses.
      for (let i=0;i<82;i++) {
        const x=random()*512,y=random()*height, r=8+random()*68;
        const stain=c.createRadialGradient(x,y,0,x,y,r);
        stain.addColorStop(0, i%4 ? 'rgba(83,72,56,.118)' : 'rgba(254,252,248,.28)');
        stain.addColorStop(1, 'rgba(105,89,66,0)');
        c.fillStyle=stain;
        c.fillRect(x-r,y-r,r*2,r*2);
      }
      c.fillStyle = 'rgba(32,27,19,.09)';
      for (let i = 0; i < 10000; i++) c.fillRect(random()*512, random()*height, 1 + random()*2, random()*3);
      if (!paving) {
        for (let i = 0; i < 140; i++) {
          const x = random()*512, len = random()*random()*200;
          const streak = c.createLinearGradient(0, 0, 0, len + 1);
          streak.addColorStop(0, 'rgba(51,38,26,.19)');
          streak.addColorStop(1, 'rgba(51,38,26,0)');
          c.fillStyle = streak;
          c.fillRect(x, 0, random()*8, len);
        }
      }
      const wash = paving ? c.createLinearGradient(0,0,512,0) : c.createLinearGradient(0,0,0,512);
      wash.addColorStop(0, 'rgba(42,30,20,.38)');
      wash.addColorStop(.09, 'rgba(42,30,20,0)');
      wash.addColorStop(.83, 'rgba(42,30,20,0)');
      wash.addColorStop(1, 'rgba(42,30,20,.4)');
      c.fillStyle = wash;
      c.fillRect(0,0,512,height);
    });
  }

  // Untiled mask for rising damp and deposits below the coping.
  function wallWash(T) {
    return finish(T,512,512,(c,random)=>{
      c.fillStyle='#f7f3ec'; c.fillRect(0,0,512,512);
      // Soft edges to the long damp marks, then thin mineral deposits inside.
      for(let i=0;i<68;i++) {
        const x=random()*512,y=i%3 ? 506:6;
        const w=10+random()*65,h=(i%3?35:70)+random()*98;
        c.save(); c.translate(x,y); c.scale(w,h);
        const spot=c.createRadialGradient(0,0,0,0,0,1);
        spot.addColorStop(0,i%3?'#634f3966':'#513d2e43');
        spot.addColorStop(1,'#71543400');
        c.fillStyle=spot; c.fillRect(-1,-1,2,2);
        c.restore();
      }
      for(let i=0;i<24;i++){
        const x=i<2?12+488*i:random()*512, len=60+random()**2*378;
        const trail=c.createLinearGradient(0,0,0,len);
        trail.addColorStop(0,'#39291c80'); trail.addColorStop(1,'#71634d00');
        c.fillStyle=trail;
        for(let k=0;k<9;k++) c.fillRect(x+random()*14-7,0,.4+random()*3,len*(.25+.75*random()));
      }
    });
  }

  // Measure the box face in metres. A twenty metre apartment should have
  // many more masonry courses than its rooftop service room.
  function wallFinish(T, material, wear, brick) {
    if (+T.REVISION<187) return material;
    const rain={value:0};
    material.userData.rain=rain;
    material.customProgramCacheKey=()=>brick==='plaster'?'gt-lime-plaster':brick?'gt-lime-brick':'gt-lime-stone';
    material.onBeforeCompile=shader=>{
      shader.uniforms.gtWash={value:wear};
      shader.uniforms.gtRain=rain;
      const header='varying vec4 gtWall;\n';
      shader.vertexShader=header+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        float faceWidth=length(mat3(instanceMatrix)*vec3(normal.z,0.,-normal.x));
        float faceHeight=length(instanceMatrix[1].xyz);
        vec2 extent=vec2(faceWidth,faceHeight);
        vec2 course=uv*extent*${brick==='plaster'?'vec2(.39,.39)':brick?'vec2(.131,.165)':'vec2(.193,.205)'};
        float phase=fract(dot(instanceColor,vec3(3.82,4.91,12.7))+faceWidth*.712);
        gtWall=vec4(mix(uv.x,1.-uv.x,step(.5,phase)),uv.y,faceHeight,phase);
        if(abs(normal.y)<.2) {
          vMapUv=course+vec2(phase,.0);
          vBumpMapUv=vMapUv;
        }else gtWall.z=0.;
      `);
      shader.fragmentShader=header+'uniform sampler2D gtWash; uniform float gtRain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 age=texture2D(gtWash,gtWall.xy).rgb;
        float height=gtWall.z*gtWall.y;
        float top=gtWall.z-height;
        float damp=1.-smoothstep(.05,1.38+gtWall.w*.7,height);
        float cornice=1.-smoothstep(.0,.72,top);
        float courseHeight=mod(top,3.2);
        float overhang=(1.-smoothstep(.03,.51,courseHeight))*smoothstep(3.9,5.,gtWall.z);
        vec3 patina=mix(vec3(1.),age,.3+.36*gtWall.w+gtRain*.14);
        patina*=1.-damp*vec3(.39,.37,.33)-cornice*.4-overhang*.3;
        diffuseColor.rgb*=mix(vec3(1.),patina,smoothstep(.35,1.42,gtWall.z));
      `);
    };
    return material;
  }

  // Reflected roof silhouettes and partly drawn curtains for residential
  // glazing. Behind a storefront the same glass reveals stocked shelves.
  function glazing(T, shop, lit) {
    return finish(T, 256, 256, (c, random) => {
      const grad = c.createLinearGradient(0,0,0,256);
      grad.addColorStop(0, lit ? '#ffe9be' : '#3e5766');
      grad.addColorStop(.36, lit ? '#fff8d6' : '#9bbac6');
      grad.addColorStop(1, lit ? '#a9653b' : '#23303a');
      c.fillStyle = grad;
      c.fillRect(0,0,256,256);
      if (shop) {
        c.fillStyle = '#301f14';
        c.fillRect(0,0,256,256);
        const colors = ['#933f2d','#bc9251','#527365','#d5c9b2','#b2562a','#816145'];
        for (let row = 0; row < 5; row++) {
          const y = 67 + row * 39;
          c.fillStyle = '#a48156'; c.fillRect(0,y,256,4);
          for (let x = 0; x < 256; x += 12) {
            if (random() < .12) continue;
            const h = 10 + random()*20;
            c.fillStyle = colors[Math.floor(random()*colors.length)];
            c.fillRect(x,y-h,10,h);
            c.fillStyle = '#dbcca6'; c.fillRect(x,y-h+4,10,3);
          }
        }
        c.fillStyle = '#feeed1'; c.fillRect(42,12,172,5);
        c.fillStyle = '#201f20'; c.fillRect(97,40,62,216);
        c.fillStyle = '#857260'; c.fillRect(99,42,58,4);
        c.fillStyle = '#c8b99d'; c.fillRect(151,125,3,29);
        c.globalAlpha = .31; c.fillStyle = grad; c.fillRect(0,0,256,256);
        c.globalAlpha = 1;
      } else if (lit) {
        for (let i = 0; i < 256; i += 8) {
          if (i >= 48 && i < 184) continue;
          c.fillStyle = 'rgba(83,43,19,.45)'; c.fillRect(i,0,8,256);
          c.fillStyle = 'rgba(241,213,173,.38)'; c.fillRect(i,0,3,256);
        }
        c.fillStyle = '#ffe7b6'; c.fillRect(78,28,74,7);
      } else {
        c.fillStyle = 'rgba(13,25,32,.45)';
        for (let i = 0; i < 256; i += 32) {
          const y = 97 + random()*54;
          c.fillRect(i,y,32,256-y);
          c.fillRect(i+8,y-6,11,6);
        }
      }
      if (!lit && !shop) {
        for(let k=0;k<70;k++){
          c.fillStyle=k%3?'#bcbbb223':'#231e151e';
          c.fillRect(random()*256,12,.5+random()*2,5+random()*75);
        }
        // Interior blinds, reflected cables and deep frame reveal.
        for (let y=16;y<48;y+=6) {
          c.fillStyle='rgba(194,207,203,.28)'; c.fillRect(0,y,256,2);
        }
        c.strokeStyle='rgba(17,22,28,.35)'; c.lineWidth=1.25;
        for (let k=0;k<3;k++) {
          c.beginPath(); c.moveTo(0,98+k*8);
          c.quadraticCurveTo(141,119+k*8,256,87+k*8); c.stroke();
        }
      }
      const reveal=c.createLinearGradient(0,0,0,256);
      reveal.addColorStop(0,'rgba(5,10,17,.75)');
      reveal.addColorStop(.17,'rgba(8,14,23,.03)');
      reveal.addColorStop(.8,'rgba(8,14,23,0)');
      reveal.addColorStop(1,'rgba(4,11,16,.41)');
      c.fillStyle=reveal; c.fillRect(0,0,256,256);
      c.fillStyle = 'rgba(217,236,246,.11)';
      c.beginPath(); c.moveTo(110,0); c.lineTo(180,0); c.lineTo(70,256); c.lineTo(0,256); c.fill();
      c.fillStyle = 'rgba(15,19,21,.78)';
      c.fillRect(0,0,256,11); c.fillRect(0,249,256,7);
      c.fillRect(0,0,7,256); c.fillRect(249,0,7,256);
      c.fillRect(0,57,256,4);
      if (!shop) c.fillRect(126,0,4,256);
    });
  }

  // Four different states of the same windows. Keep the outer frame aligned
  // where the glass meets the reveal. Bake the cloth and blind shadows once.
  function windowAtlas(T, lit) {
    const source=glazing(T,false,lit);
    if(+T.REVISION<187) return source;
    const map=finish(T,512,512,(c,random)=>{
      for(let i=0;i<4;i++) {
        c.save(); c.translate(i%2*256,(i>>1)*256);
        c.drawImage(source.image,0,0);
        if(i===1 || i===3) {
          const drop=i===1?102:204;
          c.fillStyle='rgba(19,30,34,.52)'; c.fillRect(7,10,242,drop+7);
          for(let y=12;y<drop;y+=8) {
            c.fillStyle=lit?'#dbb477bd':'#bfc0b8aa'; c.fillRect(7,y,242,6);
            c.fillStyle='#f6e7ce7e'; c.fillRect(7,y,242,1);
          }
          c.fillStyle='#252520ba'; c.fillRect(8,drop,240,4);
          c.fillRect(25,10,2,drop); c.fillRect(227,10,2,drop);
        } else if(i===2) {
          for(let x=9;x<245;x+=11) {
            if(x>68 && x<141) continue;
            c.fillStyle=lit?'#995933b0':'#b5987d9c'; c.fillRect(x,12,11,234);
            c.fillStyle='#291e1957'; c.fillRect(x,12,4,234);
            c.fillStyle='#f4e5c167'; c.fillRect(x+5,12,3,234);
          }
        }
        c.fillStyle='#171f24e8'; c.fillRect(126,6,5,244); c.fillRect(5,56,246,5);
        c.fillStyle='#ebe4ce69'; c.fillRect(131,6,2,241);
        c.fillStyle='#f8f4de32';
        for(let k=0;k<36;k++) c.fillRect(10+random()*233,13,1,random()*83);
        c.restore();
      }
    });
    source.dispose();
    return map;
  }

  // A shared set of back walls for the shops and flats. The shelves, stairwells
  // and furniture are behind the street-side mullions, at three different depths.
  function roomAtlas(T) {
    return finish(T,512,512,(c,random)=>{
      function panel(col,x,y,w,h) { c.fillStyle=col;c.fillRect(x,y,w,h); }
      for(let row=0;row<2;row++) for(let col=0;col<2;col++) {
        c.save();c.translate(col*256,row*256);
        const wall=c.createLinearGradient(0,0,0,256);
        wall.addColorStop(0,row?'#674a36':'#705a48');
        wall.addColorStop(.27,row?'#c4a57b':'#ecdab5');
        wall.addColorStop(1,'#453124');
        panel(wall,0,0,256,256);
        panel('#443326',0,231,256,25);
        if(row) {
          // One bay carries dry goods, the other has hanging rolls of fabric.
          const stock=['#742c28','#cb8a42','#7d9056','#bea87e','#256463','#c3c4ab','#ad502e'];
          for(let y=55;y<235;y+=col?84:42) {
            for(let x=8;x<245;x+=col?17:12) {
              const tall=col?51+random()*24:12+random()*23;
              panel(stock[Math.floor(random()*stock.length)],x,y+29-tall,col?16:10,tall);
              panel(col?'#eed393':'#e9cf98',x,y+35-tall,col?16:10,col?3:6);
              panel('rgba(0,0,0,.19)',x,y+29-tall,3,tall);
            }
            panel('#37271f',0,y+29,256,9);
            panel('#a08054',0,y+30,256,3);
          }
          panel('#fff5c3',43,18,170,8);
        } else {
          // A door to the landing, a fan light and picture frames.
          const door=col?155:24,table=col?11:125;
          panel('#573d2d',door,60,76,180);
          panel('#312a29',door+5,67,66,169);
          panel(col?'#9f7f60':'#725a47',door+6,67,48,169);
          panel('#bc995f',door+41,147,7,5);
          for(let i=0;i<2;i++) {
            const x=table+10+i*53;
            panel('#64422c',x,78,42,51);
            panel('#e2c39c',x+4,82,34,43);
            panel(i===col?'#473f35':'#7d5148',x+9,89,24,29);
          }
          panel('#60402d',table,180,119,56);
          panel('#80543a',table-3,175,125,7);
          panel('#452d21',table+34,143,6,34);
          panel('#ffe6a2',table+16,140,42,17);
          panel('#34281f',125,0,2,36);
          panel('#fff2ce',91,36,70,9);
        }
        const pool=c.createRadialGradient(128,34,0,128,34,102);
        pool.addColorStop(0,'rgba(255,246,183,.69)');pool.addColorStop(1,'rgba(255,233,185,0)');
        panel(pool,0,0,256,142);
        c.restore();
      }
    });
  }

  // Trace the viewing ray to the back, floor or side of a window-sized room.
  // Derive the tangent frame from the instance so it follows curves, bends,
  // opposite sides of the street and oblique views in the water pass.
  function recess(T, material, atlas, shop, unlit=false) {
    if (+T.REVISION<187) return material;
    const amount={value:1};
    material.userData.depthMix=amount;
    material.customProgramCacheKey=()=>shop?'gt-shop-2':unlit?'gt-day-room':'gt-flat-2';
    material.onBeforeCompile=shader=>{
      shader.uniforms.uRoomAtlas={value:atlas};
      shader.uniforms.uRoomMix=amount;
      const varying='varying vec3 vRoomRay;\nvarying float vRoomType;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        mat3 basis=mat3(modelViewMatrix)*mat3(instanceMatrix);
        vec3 across=basis*vec3(normal.z,0.,-normal.x);
        vec3 up=basis[1];
        vec3 eyeRay=normalize(mvPosition.xyz);
        float wide=max(.01,length(across));
        float tall=max(.01,length(up));
        // Quantise dimensions so tiny floating point changes as the road
        // rotates cannot make the occupants or window coverings switch.
        float style=fract(dot(floor(vec2(wide,tall)*100.+.37),vec2(.0241,.0326))
          +instanceColor.r*6.3+instanceColor.b*7.1);
        vRoomType=step(.5,style);
        ${shop?'':`vMapUv=(uv*.976+.012+vec2(step(.5,fract(style*4.)),step(.5,fract(style*2.))))*.5;`}
        vRoomRay=vec3(dot(eyeRay,across/wide)*clamp(tall/wide,.45,1.6),
          dot(eyeRay,up/tall),-dot(eyeRay,normalize(basis*normal)));
        vRoomRay.z*=1.-abs(normal.y);
      `);
      shader.fragmentShader=varying+'uniform sampler2D uRoomAtlas;\nuniform float uRoomMix;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 pane=${shop?'vMapUv':'fract(vMapUv*2.)'};
        vec2 bounds=abs(step(vec2(0.),vRoomRay.xy)-pane)/max(abs(vRoomRay.xy),vec2(.0001));
        float t=min(min(bounds.x,bounds.y),.73/max(.001,vRoomRay.z));
        vec3 hit=vec3(pane,0.)+t*vRoomRay;
        // Wrap the sides of the room into the outer edges of the furnishing.
        float past=clamp(1.-hit.z/.73,0.,1.);
        vec2 localUV=mix(hit.xy,vec2(.5),past*.19);
        vec2 atlasUV=(clamp(localUV,.015,.985)+vec2(vRoomType,${shop?'0.':'1.'}))*.5;
        vec3 gtRoomLight=texture2D(uRoomAtlas,atlasUV).rgb*mix(1.22,.32,smoothstep(.0,.31,past));
        vec2 margins=min(pane,1.-pane);
        float opening=smoothstep(.026,.067,margins.y)*smoothstep(.02,.07,margins.x);
        float bar=${shop?'abs(margins.x-.37)':'abs(pane.x-.5)'};
        opening*=smoothstep(.007,.018,bar)*smoothstep(.006,.018,abs(pane.y-.77));
        opening*=smoothstep(.05,.47,vRoomRay.z)*uRoomMix;
        ${shop?'':`// A drawn blind blocks interior light and parallax above its rail.
        float coverTop=mix(.21,.61,step(.5,vMapUv.y));
        opening*=1.-step(.5,vMapUv.x)*smoothstep(coverTop-.03,coverTop+.03,pane.y);`}
        // A small share of interior light filters through daylight glazing.
        // Viewed along the façade it gives way to reflected sky.
        vec3 gtInterior=gtRoomLight*diffuseColor.a*${unlit?'vec3(.21,.26,.31)':'vec3(1.)'};
        diffuseColor.rgb=mix(diffuseColor.rgb,gtInterior,${shop?'.77':unlit?'.52':'.69'}*opening);
      `);
    };
    return material;
  }

  // Pierced precast concrete or carved wood panels. The openings expose the
  // glazing behind the screen and admit sunlight through the same pattern.
  function lattice(T) {
    const tex=finish(T,512,256,(c,random)=>{
      c.fillStyle='#e6ded0'; c.fillRect(0,0,512,256);
      for(let y=32;y<256;y+=64) for(let x=32;x<512;x+=64) {
        c.strokeStyle='rgba(75,49,26,.24)'; c.lineWidth=2;c.strokeRect(x-32,y-32,64,64);
        c.beginPath();
        for(let k=0;k<16;k++) {
          const r=k%2 ? 18:28, a=k*Math.PI/8;
          const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;
          k?c.lineTo(u,v):c.moveTo(u,v);
        }
        c.closePath();
        c.strokeStyle='#8e806a'; c.lineWidth=7; c.stroke();
        c.globalCompositeOperation='destination-out';c.fill();
        c.globalCompositeOperation='source-over';
        c.fillStyle='rgba(255,250,236,.5)';c.fillRect(x-29,y-30,59,3);
        c.fillStyle='#e6ded0';
      }
      c.strokeStyle='#fff6e6'; c.lineWidth=18; c.strokeRect(0,0,512,256);
      for(let k=0;k<128;k++){
        c.fillStyle='rgba(115,92,69,.12)';
        c.fillRect(random()*512,0,random()*3,random()*41);
      }
    });
    return new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,alphaTest:.46});
  }

  // Four stepped courses around a window, with a dark return where the
  // frame meets the plaster. Local +Z points out into the street.
  function reveal(T) {
    const v=[],uv=[],colors=[],ix=[];
    const rings=[[.598,.581,0,.36],[.565,.552,.15,.91],[.49,.49,.15,1],[.471,.47,.027,.34]];
    for(let i=0;i<4;i++) {
      const [w,h,z,light]=rings[i];
      for(const [x,y] of [[-w,-h],[w,-h],[w,h],[-w,h]]) {
        v.push(x,y,z);uv.push(x+.6,y+.6);colors.push(light,light,light);
      }
      if(!i) continue;
      for(let j=0;j<4;j++) {
        const a=(i-1)*4+j,b=(i-1)*4+(j+1)%4;
        ix.push(a,b,a+4,a+4,b,b+4);
      }
    }
    const g=surface(T,v,ix,uv);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return g;
  }

  function paintedBoard(T, [urdu, name, ground]) {
    return finish(T,384,512,(c,random)=>{
      const cream='#f7deb0', saffron='#e8aa43';
      c.fillStyle=ground;
      c.fillRect(0,0,384,512);
      c.lineWidth=7; c.strokeStyle=cream; c.strokeRect(10,10,364,492);
      c.lineWidth=2; c.strokeStyle=saffron; c.strokeRect(19,19,346,474);
      // Painted rosette and paired vines, inspired by hand-lettered truck art.
      c.save(); c.translate(192,112);
      for(let i=0;i<12;i++) {
        c.rotate(Math.PI/6);
        c.fillStyle=i%2 ? cream:saffron;
        c.beginPath(); c.moveTo(0,8); c.quadraticCurveTo(-16,32,0,64);
        c.quadraticCurveTo(16,32,0,8); c.fill();
      }
      c.restore();
      for(const dir of [-1,1]) {
        c.strokeStyle=saffron; c.lineWidth=4; c.beginPath();
        c.moveTo(192+dir*60,153);c.bezierCurveTo(192+dir*115,148,192+dir*140,128,192+dir*132,69); c.stroke();
        for(let i=0;i<6;i++) {
          c.fillStyle=i%2 ? '#89bca3':'#5b947c';
          c.beginPath(); c.ellipse(192+dir*(78+i*10),137-i*i*2.6,5,15,-dir*.8,0,Math.PI*2); c.fill();
        }
      }
      c.textAlign='center'; c.font='bold 94px "Noto Nastaliq Urdu","Noto Naskh Arabic",Tahoma,sans-serif';
      c.fillStyle='#241d19'; c.fillText(urdu,195,294,318);
      c.fillStyle='#fff2cd'; c.fillText(urdu,192,288,318);
      c.fillStyle=cream; c.fillRect(19,368,346,76);
      c.font='900 39px Arial'; c.fillStyle=ground; c.fillText(name,192,419,322);
      for(let i=0;i<17;i++) {
        c.fillStyle=i%2 ? cream:saffron;
        c.beginPath(); c.moveTo(32+i*20,456);c.lineTo(39+i*20,468);c.lineTo(32+i*20,480);c.lineTo(25+i*20,468);c.fill();
      }
      for(let i=0;i<3200;i++) {
        c.fillStyle=i%2?'rgba(250,221,184,.20)':'rgba(51,27,16,.22)';
        c.fillRect(random()*384,random()*512,.4+random()*2,1+random()*6);
      }
      const light=c.createLinearGradient(0,0,0,512);
      light.addColorStop(0,'rgba(20,14,12,.39)');
      light.addColorStop(.12,'rgba(255,225,175,.09)');
      light.addColorStop(1,'rgba(0,0,0,.16)');
      c.fillStyle=light; c.fillRect(0,0,384,512);
    });
  }

  // Stitched cotton canopy. Curved ribs gather at the central ridge and
  // continue over the eaves as a scalloped valance, all in one draw call.
  function marketCanopy(T) {
    const points=[],indices=[],uv=[];
    for(let j=0;j<=16;j++) {
      const u=j/16, x=u-.5;
      for(let i=0;i<=6;i++) {
        const v=i/6, z=Math.max(-.5,Math.min(.5,(i-3)*.25));
        const rise=.44-.84*Math.abs(z)-.05*Math.sin(u*3.14);
        points.push(x,rise-((i===0||i===6) ? .19+.045*Math.cos(u*50.26):0),z);
        uv.push(u,v);
        const p=points.length/3-1;
        if(i&&j)indices.push(p-8,p-1,p,p-8,p,p-7);
      }
    }
    const cloth=finish(T,256,128,(c,random)=>{
      for(let x=0;x<256;x+=32){
        c.fillStyle='#fff5e5'; c.fillRect(x,0,32,128);
        c.fillStyle='#9d9586'; c.fillRect(x+17,0,15,128);
        c.fillStyle='#7f715d'; c.fillRect(x,0,1,128);
      }
      c.fillStyle='rgba(54,30,21,.21)';
      for(let i=0;i<2200;i++)c.fillRect(random()*256,random()*128,1,random()*5);
      c.fillStyle='rgba(40,22,17,.38)';c.fillRect(0,19,256,3);c.fillRect(0,105,256,3);
    });
    return [surface(T,points,indices,uv),new T.MeshLambertMaterial({map:cloth,side:T.DoubleSide})];
  }

  function makeGableGeo(T) {
    // Unit triangular prism: X in [-0.5, 0.5] (depth), Y in [0, 1] (height), Z in [-0.5, 0.5] (length)
    const g = new T.BufferGeometry();
    const v = [
      // -X slope
      -0.5, 0,  0.5,   0, 1,  0.5,   0, 1, -0.5,
      -0.5, 0,  0.5,   0, 1, -0.5,  -0.5, 0, -0.5,
      // +X slope
       0,   1,  0.5,  0.5, 0,  0.5,  0.5, 0, -0.5,
       0,   1,  0.5,  0.5, 0, -0.5,   0,  1, -0.5,
      // +Z gable end
      -0.5, 0,  0.5,  0.5, 0,  0.5,   0,  1,  0.5,
      // -Z gable end
       0.5, 0, -0.5, -0.5, 0, -0.5,   0,  1, -0.5,
      // Bottom
      -0.5, 0, -0.5,  0.5, 0, -0.5,  0.5, 0,  0.5,
      -0.5, 0, -0.5,  0.5, 0,  0.5, -0.5, 0,  0.5
    ];
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    const uvs = [];
    for (let i = 0; i < v.length; i += 3) uvs.push(v[i] + 0.5, v[i + 1]);
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  }

  function makeArchGeo(T) {
    // Unit 3D masonry arch spandrel: X in [-0.5, 0.5] (thickness), Y in [-0.5, 0.5], Z in [-0.5, 0.5] (bay span)
    const s = new T.Shape();
    s.moveTo(-0.5, -0.5);
    s.lineTo(-0.5,  0.5);
    s.lineTo( 0.5,  0.5);
    s.lineTo( 0.5, -0.5);
    s.lineTo( 0.45, -0.5);
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = t * Math.PI;
      // Graceful semi-circular / gently pointed Indo-Saracenic arch profile
      const px = Math.cos(a) * 0.45;
      const py = -0.5 + Math.sin(a) * 0.78 + Math.pow(Math.sin(a), 3) * 0.08;
      s.lineTo(px, py);
    }
    s.lineTo(-0.5, -0.5);
    const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -0.5);
    g.rotateY(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }

  function makeDomeGeo(T) {
    // Subtle bulbous Indo-Saracenic cupola / chhatri dome: base Y=0, tip Y=1, max width ~1.0
    const pts = [
      new T.Vector2(0.44, 0.00),
      new T.Vector2(0.50, 0.14),
      new T.Vector2(0.49, 0.30),
      new T.Vector2(0.43, 0.48),
      new T.Vector2(0.32, 0.65),
      new T.Vector2(0.18, 0.80),
      new T.Vector2(0.06, 0.90),
      new T.Vector2(0.03, 0.98),
      new T.Vector2(0.00, 1.00)
    ];
    const g = new T.LatheGeometry(pts, 12);
    g.computeVertexNormals();
    return g;
  }

  function makeDishGeo(T) {
    // Shallow parabolic rooftop satellite dish facing +Y
    const pts = [
      new T.Vector2(0.00, 0.00),
      new T.Vector2(0.16, 0.03),
      new T.Vector2(0.32, 0.10),
      new T.Vector2(0.46, 0.21),
      new T.Vector2(0.50, 0.26)
    ];
    const g = new T.LatheGeometry(pts, 10);
    g.computeVertexNormals();
    return g;
  }

  function surface(T, vertices, indices, uv) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  // Each card bows around a branch, so tree crowns have a rounded silhouette
  // and sunlight falls off gradually around the outer leaves.
  function canopyGeometry(T) {
    const p=[], faces=[], uv=[];
    for(let j=0;j<=3;j++) for(let i=0;i<=4;i++) {
      const u=i*.25, v=j/3;
      p.push(u-.5,v-.5,.136*Math.sin(u*Math.PI)*Math.sin(.24+v*2.22)+v*.125);
      uv.push(u,v);
      const k=j*5+i;
      if (i&&j) faces.push(k-6,k-5,k,k-6,k,k-1);
    }
    return surface(T,p,faces,uv);
  }

  function bark(T) {
    return finish(T,128,512,(c,random)=>{
      c.fillStyle='#d0c5b5'; c.fillRect(0,0,128,512);
      for(let j=0;j<780;j++) {
        const x=128*random(), y=512*random();
        c.strokeStyle=j%4 ? 'rgba(35,28,22,.29)' : 'rgba(247,241,220,.53)';
        c.lineWidth=random()*2+.45;
        c.beginPath(); c.moveTo(x,y);
        c.lineTo(x+random()*5-2.5,y+random()*33);
        c.lineTo(x+random()*7-3.5,y+random()*84); c.stroke();
      }
    });
  }

  // Overlap drooping boughs with young shoots growing towards the light.
  // Dense fans stay readable when their mip levels are just a few pixels tall.
  function conifer(T) {
    const needles=finish(T,512,512,(c,random)=>{
      function line(x,y,dx,dy,col,width) {
        c.strokeStyle=col;c.lineWidth=width;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
      }
      line(256,512,0,-477,'#493923',9);
      // Deliberate openings between sprays survive minification. Keep the
      // strongest twigs opaque so the crown remains legible at a distance.
      for(let k=0;k<19;k++) for(const side of [-1,1]) {
        const t=(k+random()*.94)/19, y=504-t*448;
        const dx=side*(.51+.49*random())*(204-164*t);
        const dy=-Math.min(y*.7,(.32+.55*random())*166);
        line(256,y,dx,dy,'#42553f',5);
        for(let j=0;j<19;j++) {
          const u=j/19, x=256+u*dx, yy=y+u*dy;
          const len=(.24+random()*.76)*(1-t*.5)*63;
          const vx=side*len*(j%2?.84:-.29), vy=-len*(j%2?.23:1);
          const light=(22+u*13+t*11+random()*11)|0;
          const color='hsl('+(99+random()*21)+',19%,'+light+'%)';
          line(x,yy,vx,vy,color,4.9);
          for(let l=0;l<11;l++){
            const f=l/11;
            line(x+vx*f,yy+vy*f,side*(random()*27-10),-3-random()*24,
              l%5===0?'#acb086':color,1.5+random()*1.8);
          }
        }
      }
    });
    const vertices=[],indices=[],uv=[],color=[];
    for(let i=0;i<15;i++) {
      const shoot=i>=9, a=i*2.39996+.08*Math.sin(i*6.7);
      const length=shoot ? .46+.17*Math.cos(i*4.47) : .87+.18*Math.sin(i*4.15+.93);
      const pitch=shoot ? .56+.18*Math.sin(i*5.3) : .22*Math.sin(i*7.9);
      const twist=.78*Math.cos(i*3.75);
      for(let j=0;j<=3;j++) for(let k=-1;k<=1;k++) {
        const t=j/3,r=t*length,w=k*(.2+.21*Math.sin(t*Math.PI)-.062*t)*(shoot ? .69 : 1);
        const y=pitch*t+(shoot ? .065*Math.sin(t*Math.PI) : -.42*t*t+.081*Math.sin(5*t)+.19*t**6);
        vertices.push(Math.cos(a)*r+Math.sin(a)*w,y-Math.abs(w)*.64+twist*w,
          Math.sin(a)*r-Math.cos(a)*w);
        uv.push((k+1)*.5,t);
        const exposure=.38+.63*t+(shoot?.15:0)+.09*Math.sin(i*1.82);
        color.push(exposure,exposure,exposure*(1.08-.12*t));
        const q=vertices.length/3-1;
        if(j&&k>-1) indices.push(q-4,q-1,q,q-4,q,q-3);
      }
    }
    const crown=surface(T,vertices,indices,uv);
    crown.setAttribute('color',new T.Float32BufferAttribute(color,3));
    return [crown,new T.MeshLambertMaterial({
      map:needles,vertexColors:true,alphaTest:.36,side:T.DoubleSide
    })];
  }

  function palmStem(T) {
    // Old leaf scars form a staggered diamond lattice around a date palm.
    const rings=finish(T,256,512,(c,random)=>{
      c.fillStyle='#75644d'; c.fillRect(0,0,256,512);
      for(let j=-1;j<=32;j++)for(let i=-1;i<=6;i++) {
        const x=(i+(j%2)*.5)*256/6+random()*4-2, y=j*16+random()*6-3;
        const wash=c.createLinearGradient(x,y-14,x,y+14);
        wash.addColorStop(0,'#4e392b');
        wash.addColorStop(.63,'hsl(32,26%,'+(39+random()*16)+'%)');
        wash.addColorStop(.85,'#ad916c');
        wash.addColorStop(1,'#624b36');
        c.fillStyle=wash;c.beginPath();
        c.moveTo(x,y-14);c.lineTo(x+21,y);c.lineTo(x,y+14);c.lineTo(x-21,y);
        c.closePath();c.fill();
        for(let t=0;t<13;t++) {
          c.fillStyle=t%3?'#59473450':'#d5bf9275';
          c.fillRect(x+random()*28-14,y-6,.5+random(),3+random()*9);
        }
      }
      // Grey sun-bleached and abraded old bark interrupted by pruning scars.
      for(let j=0;j<460;j++) {
        const x=random()*256,y=190+random()*320;
        c.fillStyle=j%3?'#44372970':'#a898827a';
        c.fillRect(x,y,1+random()*5,2+random()*26);
      }
      const salt=c.createLinearGradient(0,0,0,512);
      salt.addColorStop(0,'#65553c00');salt.addColorStop(.76,'#8c806b7c');
      salt.addColorStop(.96,'#6d6557a6');salt.addColorStop(1,'#1f231fb3');
      c.fillStyle=salt;c.fillRect(0,0,256,512);
    });
    const p=[],uv=[],faces=[];
    for(let i=0;i<=18;i++)for(let k=0;k<=10;k++) {
      const a=k*Math.PI/5,t=i/18;
      const r=.172+.164*Math.exp(-15*t)+.112*t**7+.014*Math.cos(i*2.14);
      p.push(Math.cos(a)*r+.17*Math.sin(t*Math.PI),t,Math.sin(a)*r);
      uv.push(k/10,t);
      const q=p.length/3-1;
      if(i&&k)faces.push(q-12,q-1,q,q-12,q,q-11);
    }
    return [surface(T,p,faces,uv),new T.MeshLambertMaterial({map:rings})];
  }

  const palmMaps=new WeakMap();
  function palmBladeMap(T) {
    if(palmMaps.has(T)) return palmMaps.get(T);
    // Mip-filter the individual blades before they drop below one pixel.
    // This avoids rows of disconnected black dots on the bright horizon.
    const blades=finish(T,512,128,(c,random)=>{
      for(let i=0;i<55;i++)for(const side of [-1,1]) {
        const t=i/55, x=5+t*465+random()*6, dy=side*(41+random()*21);
        const dx=(18+t*13+random()*8), w=4+random()*3;
        const tone=153+Math.floor(random()*90);
        c.fillStyle='rgb('+tone+','+tone+','+Math.floor(tone*.84)+')';
        c.beginPath(); c.moveTo(x-w,64);
        c.quadraticCurveTo(x+dx*.24-w,64+dy*.57,x+dx,64+dy);
        c.quadraticCurveTo(x+dx*.32+w,64+dy*.57,x+w,64);
        c.closePath(); c.fill();
      }
      c.fillStyle='#d7ba7e'; c.beginPath(); c.moveTo(0,58); c.lineTo(512,64);
      c.lineTo(0,70); c.fill();
    });
    blades.anisotropy=2;
    blades.userData._nfsShared=true;
    palmMaps.set(T,blades);
    return blades;
  }

  function palmFrond(T) {
    const p=[], faces=[], uv=[], color=[];
    // Bent, twisted half-blades retain their silhouette when viewed edge-on.
    // 96 triangles per complete frond instead of 234.
    for(let i=0;i<=12;i++) {
      const t=i/12, span=.135+.515*Math.sin(t*Math.PI)**.66;
      for(let j=-2;j<=2;j++) {
        const k=j*.5, z=span*k, curl=.36*k*k+.28*Math.abs(k);
        const v=p.length/3, light=.73+.39*t+.12*k;
        p.push(t*3.95,4.9*t-5.67*t*t-span*curl+z*.24*Math.sin(t*7.5),z);
        uv.push(t,.5+k*.5);
        color.push(light*1.14,light*1.22,light);
        if(i && j>-2)faces.push(v-6,v-1,v,v-6,v,v-5);
      }
    }
    const geometry=surface(T,p,faces,uv);
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
    return [geometry, new T.MeshLambertMaterial({
      map:palmBladeMap(T),vertexColors:true,alphaTest:.35,side:T.DoubleSide
    })];
  }

  // A tuft of different blade lengths catches grazing light at the base
  // of each tree. A single opaque, double-sided mesh avoids alpha overdraw.
  function groundCover(T) {
    const p=[],faces=[],uv=[],colors=[];
    for(let i=0;i<36;i++) {
      const a=i*2.39996,r=.35*Math.sqrt(i/36),w=.018+.015*Math.cos(i*3.4);
      const h=.49+.21*Math.sin(i*4.71+.2),bend=.13+.51*Math.abs(Math.cos(i*3.92));
      const v=p.length/3;
      for(let j=0;j<5;j++) {
        const t=Math.floor(j/2)*.5, b=r+bend*t*t, f=w*(j%2?1:-1)*(1-t);
        p.push(Math.cos(a)*b+Math.sin(a)*f,h*(t*(1.61-bend*t))-.04,Math.sin(a)*b-Math.cos(a)*f);
        uv.push(j%2,t);
        colors.push(.29+1.06*t,.41+.59*t,.24+.38*t);
      }
      faces.push(v,v+1,v+2,v+1,v+3,v+2,v+2,v+3,v+4);
    }
    const geometry=surface(T,p,faces,uv);
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return geometry;
  }

  // Rounded rock ledges overlap along mountain roads. Narrow fissures and
  // gullies run across the height field to prevent a repeated polygon outline.
  function shelf(T) {
    const p=[],uv=[],faces=[];
    for(let j=0;j<=14;j++)for(let i=0;i<=11;i++) {
      const x=i/11*2-1,z=j/14*2-1;
      const r=Math.max(0,(1-x*x)*(1-z*z));
      const crest=.78+.17*Math.sin(5*z+1.7*x)+.09*Math.cos(9*x+6*z);
      const channel=.14*Math.abs(Math.sin(14*z+2*x))+.096*Math.sin(17*x+32*z);
      p.push(x,r**.62*(crest-channel)-.23,z);
      uv.push((x+1)*.5,(z+1)*.5);
      const n=p.length/3-1;
      if(i&&j)faces.push(n-13,n-1,n,n-13,n,n-12);
    }
    return surface(T,p,faces,uv);
  }

  // Decode only the selected city's ground cover. Retain one active pack so a
  // championship doesn't leave a separate set of GPU textures per city.
  const surfaces = {
    sand:'coast_sand_01', gravel:'rocky_terrain_02', slope:'aerial_grass_rock',
    forest:'forest_ground_04', meadow:'leafy_grass', grass:'grass_path_2', rock:'rock_face_03', stone:'sandstone_blocks_05'
  };
  const cover = {karachi:'sand',lahore:'grass',islamabad:'meadow',peshawar:'gravel',quetta:'gravel',murree:'forest'};
  let pack;
  async function loadSurfaces(id) {
    id=window.NFSTracks?.[id]?.region||id;
    if (pack?.id===id) return pack.ready;
    const previous=pack;
    const next={id,maps:{}};
    pack=next;
    const T=window.THREE, loader=new T.TextureLoader();
    const keys=new Set(['stone','gravel',cover[id],['murree','quetta','peshawar'].includes(id)?'rock':'slope']);
    for (const [key,map] of Object.entries(previous?.maps || {})) {
      if (keys.has(key)) next.maps[key]=map;
      else map.dispose();
    }
    next.ready=Promise.all(Array.from(keys,async key=>{
      if (next.maps[key]) return;
      try {
        const tex=await loader.loadAsync('./assets/surfaces/'+surfaces[key]+'_diff_1k.jpg');
        if (pack!==next) {tex.dispose(); return;}
        tex.wrapS=tex.wrapT=T.RepeatWrapping;
        tex.anisotropy=4;
        if ('colorSpace' in tex) tex.colorSpace=T.SRGBColorSpace;
        else tex.encoding=T.sRGBEncoding;
        tex._nfsShared=true;
        next.maps[key]=tex;
      } catch (err) {console.warn('Using fallback terrain for',key,err);}
    }));
    return next.ready;
  }
  function surfaceMap(id,kind) {
    id=window.NFSTracks?.[id]?.region||id;
    if (pack?.id!==id) return null;
    const maps=pack.maps;
    if (kind==='cover') return maps[cover[id]];
    if (kind==='slope') return maps.slope || maps.rock;
    return maps[kind];
  }

  // Project the whole route in metres. Adjacent road strips share coordinates,
  // even through bends, and the second octave breaks up repeated features.
  function naturalMaterial(T,base,basis,scale,datum) {
    const mat=new T.MeshLambertMaterial({map:base});
    mat.customProgramCacheKey=()=> 'survey-ground-'+scale;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.gtBasis={value:basis};
      shader.uniforms.gtDatum=datum;
      shader.vertexShader='uniform vec4 gtBasis; uniform vec2 gtDatum; varying vec2 gtUV;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        vec3 field=(instanceMatrix*vec4(position,1.)).xyz;
        vec2 survey=mat2(gtBasis.x,gtBasis.y,-gtBasis.y,gtBasis.x)*field.xz+gtBasis.zw;
        gtUV=(survey+(field.y+gtDatum.x)*vec2(.31,.56))*${scale.toFixed(4)};`);
      shader.fragmentShader='uniform vec2 gtDatum; varying vec2 gtUV;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',`
        vec3 fine=texture2D(map,gtUV).rgb;
        vec3 broad=texture2D(map,mat2(.26,.18,-.18,.26)*gtUV).rgb;
        // Reuse the existing low-frequency sample for moss, dry straw and
        // runoff patches. The light/dark grain stays fixed when climbing.
        float gtPatch=smoothstep(.016,.19,dot(broad,vec3(.34,.52,.14)));
        vec3 gtAlbedo=mix(fine,broad,.26);
        vec3 gtTint=mix(vec3(.62,.85,.77),vec3(1.17,1.09,.92),gtPatch);
        diffuseColor.rgb*=gtAlbedo*mix(vec3(1.),gtTint,${scale===.22?'gtDatum.y':'.18'});
        `);
    };
    return mat;
  }

  function build(T, scene) {
    const pools = {}, dummy = new T.Object3D(), tint = new T.Color();
    const grainTex = buildGrainTexture(T);
    const wallMat = new T.MeshLambertMaterial({ map: grainTex });
    const trimMat = new T.MeshLambertMaterial();

    function batch(key, geometry, count, material = trimMat) {
      if (key==='pine' || key==='leaf' || key==='spray' || key==='tuft') {
        // Bake shadowed leaf bases and bleached edges into the shared mesh.
        // No new draw or texture. Keep any existing artist colours.
        const pos=geometry.attributes.position;
        geometry.computeBoundingBox();
        const bounds=geometry.boundingBox;
        const tint=geometry.attributes.color || new T.BufferAttribute(new Float32Array(pos.count*3).fill(1),3);
        for(let j=0;j<pos.count;j++){
          const h=(pos.getY(j)-bounds.min.y)/Math.max(.001,bounds.max.y-bounds.min.y);
          const patch=.5+.5*Math.sin(pos.getX(j)*8.7+pos.getZ(j)*12.4+3*h);
          const light=.58+.38*h+.09*patch;
          tint.setXYZ(j,tint.getX(j)*light*(.95+.14*patch),
            tint.getY(j)*light,tint.getZ(j)*light*(1-.16*patch));
        }
        geometry.setAttribute('color',tint);
        material.vertexColors=true;
        window.GTLighting?.foliage(material);
        // Use subpixel sample coverage where MSAA is available.
        if(material.alphaTest && +T.REVISION>=187) material.alphaToCoverage=true;
      }
      const m = new T.InstancedMesh(geometry, material, count);
      m.name='District / ' + key;
      m.frustumCulled = false;
      geometry.computeBoundingSphere();
      // Some foliage and arches start at the ground instead of the origin.
      const bounds=geometry.boundingSphere;
      m.userData.extent=bounds.center.length()+bounds.radius;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Allocate colours before the first frame, even if a night-only batch is empty.
      m.setColorAt(0,tint.set(0xffffff));
      m.instanceColor.setUsage(T.DynamicDrawUsage);
      m.receiveShadow = true;
      // Only silhouette batches enter the shadow pass. Hundreds of individual
      // window frames, signs and pavement blocks don't need depth draws.
      m.castShadow = key === 'stone' || key === 'brick' || key === 'plaster' || key === 'gable' || key === 'canopy' ||
        key === 'shelf' || key === 'leaf' || key === 'pine' || key === 'stem' || key === 'palmStem' || key === 'trunk' || key === 'spray';
      m.count = 0;
      scene.add(m);
      pools[key] = m;
    }

    batch('box',   new T.BoxGeometry(), 8000, wallMat);
    const weather=+T.REVISION>=187 ? wallWash(T) : null;
    const stucco=plasterTexture(T);
    const stuccoMat=new T.MeshStandardMaterial({map:stucco,bumpMap:stucco,bumpScale:.009,
      roughness:.89,metalness:.015});
    batch('plaster',new T.BoxGeometry(),640,wallFinish(T,stuccoMat,weather,'plaster'));
    for (const key of ['paving', 'brick', 'stone']) {
      const map=masonry(T,key);
      map.wrapS=map.wrapT=T.RepeatWrapping;
      const material=new T.MeshStandardMaterial({map,roughness:.89,bumpMap:map,bumpScale:key==='brick'?.032:.014});
      batch(key,new T.BoxGeometry(),key==='paving'?330:120,
        key==='paving'?material:wallFinish(T,material,weather,key==='brick'));
    }
    batch('lattice',new T.PlaneGeometry(),240,lattice(T));
    batch('reveal',reveal(T),700,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    batch('sheet',new T.BoxGeometry(),180,new T.MeshStandardMaterial({
      map:foldedMetal(T), metalness:.3, roughness:.49
    }));
    const atlas=+T.REVISION>=187 ? roomAtlas(T) : null;
    batch('glass', new T.BoxGeometry(), 1660, recess(T,new T.MeshStandardMaterial({
      map: windowAtlas(T,false),roughness:.14,metalness:.24,envMapIntensity:.82
    }),atlas,false,true));
    // Curved end windows use a continuous wrap of glazing. Four mullioned
    // panels meet at each half turn around the bay.
    const curve=glazing(T,false,false);
    curve.wrapS=T.RepeatWrapping;
    curve.repeat.x=8;
    batch('bow',new T.CylinderGeometry(.5,.5,1,24,1,true,Math.PI*.5,Math.PI),
      120,new T.MeshStandardMaterial({map:curve,roughness:.19,metalness:.32}));
    batch('ledge',new T.CylinderGeometry(.5,.5,1,20),440,wallMat);
    pools.ledge.castShadow=true;
    pools.lattice.castShadow=true;
    batch('room', new T.BoxGeometry(), 920, recess(T,new T.MeshBasicMaterial({map: windowAtlas(T,true)}),atlas,false));
    batch('display', new T.BoxGeometry(), 140, recess(T,new T.MeshBasicMaterial({map: glazing(T,true,false)}),atlas,true));
    batch('light', new T.BoxGeometry(), 840,  new T.MeshBasicMaterial());
    batch('gable', makeGableGeo(T), 120, wallMat);
    batch('arch',  makeArchGeo(T),  180, wallMat);
    batch('dome',  makeDomeGeo(T),  120, wallMat);
    batch('cyl',   new T.CylinderGeometry(0.5, 0.5, 1, 10), 440, trimMat);
    batch('dish',  makeDishGeo(T),  72,  new T.MeshLambertMaterial({ side: T.DoubleSide }));
    const basis=new T.Vector4(1,0,0,0), datum={value:new T.Vector2()};
    batch('shelf', shelf(T), 96, naturalMaterial(T,grainTex,basis,.19,datum));
    batch('verge',new T.BoxGeometry(),260,naturalMaterial(T,grainTex,basis,.22,datum));
    batch('earth',new T.BoxGeometry(),260,naturalMaterial(T,grainTex,basis,.27,datum));
    const stone=pools.stone.material.map;
    let applied,appliedPhoto;
    function setSurfaces(id,route,base,c,s,x,z,y) {
      datum.value.set((route?.elevation[base]||0)-y, id==='murree'?1:id==='karachi'?.15:.64);
      if (route) basis.set(c,s,-route.east[base]-c*x+s*z,route.north[base]-s*x-c*z);
      const photo=window.GTPhotoMaterials?.get();
      if(photo && appliedPhoto!==photo){
        appliedPhoto=photo;
        // Primary avenue trees are instanced here, not in the hero GLBs.
        // Reuse their geometry with photographic albedo/alpha and bark.
        if(photo.leaf && pools.spray){
          pools.spray.material.map.dispose();
          pools.spray.material.map=photo.leaf;
          pools.spray.material.alphaTest=.30;
          pools.spray.material.needsUpdate=true;
        }
        if(photo.plaster && pools.plaster){
          const m=pools.plaster.material;
          m.map.dispose();m.map=photo.plaster;m.bumpMap=photo.plaster;
          m.bumpScale=.014;m.needsUpdate=true;
        }
        if(photo.bark && pools.trunk){
          pools.trunk.material.map.dispose();
          pools.trunk.material.map=photo.bark;
          pools.trunk.material.needsUpdate=true;
        }
      }
      if (applied===pack) return;
      applied=pack;
      for(const [key,kind,gain] of [['shelf','rock',1.6],['verge','cover',1.55],['earth','gravel',1.04],['stone','stone',2.65]]) {
        const m=pools[key].material, tex=surfaceMap(id,kind);
        m.map=tex || (key==='stone'?stone:grainTex);
        m.color.setScalar(tex?gain:1);
        if (key==='stone') {
          m.bumpMap=m.map;
          if(tex)tex.repeat.set(3,2);
        }
      }
    }
    if (window.NFSThreeShaders?.createWaterMaterial) {
      for (const preset of ['sea','lake']) {
        const water=window.NFSThreeShaders.createWaterMaterial(T,{preset,opacity:1,waveHeight:0});
        batch(preset,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),145,water);
      }
    }
    batch('flower',new T.IcosahedronGeometry(1), 920, trimMat);
    const pennant=surface(T,[-.5,0,0, .5,0,0, .05,-.42,.16, -.1,-1,.36],
      [0,1,2,0,2,3,2,1,3],[0,1,1,1,.52,.6,.42,0]);
    batch('flag',pennant,128,new T.MeshLambertMaterial({side:T.DoubleSide}));
    const [clothGeo,clothMat]=marketCanopy(T);
    batch('canopy',clothGeo,36,clothMat);
    // Three boards cover a whole city, with a small emissive component
    // under the canopy lights. Repaint the existing maps on stage change.
    let boardCity;
    function localBoards(id) {
      if(id===boardCity)return;
      if(!profiles[id])face('shop-local-books','LOCAL BOOKS','BOOKS   •   STATIONERY','#2c435a');
      for(let i=0;i<3;i++) {
        const name='board'+i, map=paintedBoard(T,STORES[id][i]);
        if(!pools[name]) batch(name,new T.PlaneGeometry(),32,
          new T.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map}));
        else {
          const mat=pools[name].material;
          mat.map.dispose();
          mat.map=mat.emissiveMap=map;
        }
      }
      boardCity=id;
    }

    // Individual twigs and leaf pairs on crossed, alpha-tested branch planes.
    // The tree silhouette and the shadow use the same cutout.
    const canopy=document.createElement('canvas');
    canopy.width=canopy.height=512;
    const twigBrush=canopy.getContext('2d');
    twigBrush.scale(2,2);
    let state=32521;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    function twig(x,y,angle,length,depth) {
      const u=x+Math.sin(angle)*length, v=y-Math.cos(angle)*length;
      twigBrush.strokeStyle='#493827'; twigBrush.lineWidth=.6+depth*.72;
      twigBrush.beginPath(); twigBrush.moveTo(x,y); twigBrush.lineTo(u,v); twigBrush.stroke();
      if (depth>0) {
        for(let b=-1;b<=1;b++) twig(u,v,angle+b*.67+random()*.42-.21,length*(.63+random()*.23),depth-1);
      }
      // Open sprays of paired leaflets with a muted, shaded interior.
      if (depth<2) for (let l=0;l<16;l++) {
        const a=angle+(random()-.5)*3.6, d=5+random()*18;
        const px=u+Math.sin(a)*d, py=v-Math.cos(a)*d;
        if (px<9 || px>247 || py<9 || py>247) continue;
        const light=Math.floor(37+random()*24-py*.073);
        const hue=79+random()*25;
        twigBrush.strokeStyle='#63704c';twigBrush.lineWidth=.57;
        twigBrush.beginPath();twigBrush.moveTo(u,v);twigBrush.lineTo(px,py);twigBrush.stroke();
        for(let j=0;j<3;j++) {
          const t=j===0?1:.66, phi=a+(j===0?0:j===1?.85:-.85);
          const ax=u+t*(px-u)+2.1*Math.sin(phi), ay=v+t*(py-v)-2.1*Math.cos(phi);
          twigBrush.fillStyle='hsl('+hue+',30%,'+(light+(j===0?5:-4))+'%)';
          twigBrush.beginPath();
          twigBrush.ellipse(ax,ay,1.25+random()*1.15,3.4+random()*2.25,phi,0,6.283);
          twigBrush.fill();
        }
      }
    }
    for(const a of [-.62,-.22,.22,.62]) twig(128,243,a,51,4);
    const crownTex=colorTexture(T,canopy);
    batch('spray',canopyGeometry(T),1000,new T.MeshLambertMaterial({
      map:crownTex,alphaTest:.36,side:T.DoubleSide
    }));
    const [pine,needles]=conifer(T);
    batch('pine',pine,560,needles);
    batch('trunk',new T.CylinderGeometry(.64,1,1,9),380,new T.MeshLambertMaterial({map:bark(T)}));
    batch('stem',new T.CylinderGeometry(.105,1,1,9),120,pools.trunk.material);
    const [palm,scars]=palmStem(T);
    batch('palmStem',palm,48,scars);
    const [frond,blades]=palmFrond(T);
    batch('leaf',frond,600,blades);
    batch('tuft',groundCover(T),180,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));

    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const c = cv.getContext('2d'), g = c.createRadialGradient(128, 128, 8, 128, 128, 126);
    g.addColorStop(0, 'rgba(9,7,18,.90)');
    g.addColorStop(0.52, 'rgba(9,7,18,.52)');
    g.addColorStop(1, 'rgba(9,7,18,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    batch('shade', new T.PlaneGeometry().rotateX(-Math.PI / 2), 336, new T.MeshBasicMaterial({
      // Treat the gradient as coverage only. Its purple RGB brightens the
      // asphalt after linear to sRGB conversion at dusk.
      map: new T.CanvasTexture(cv), color: 0x000000, transparent: true, depthWrite: false
    }));

    // Warm pools below working lamps and long rain reflections share one draw call.
    const bloom = document.createElement('canvas');
    bloom.width = bloom.height = 128;
    const brush = bloom.getContext('2d');
    const falloff = brush.createRadialGradient(64,64,0,64,64,64);
    falloff.addColorStop(0,'rgba(255,255,255,.92)');
    falloff.addColorStop(.28,'rgba(255,255,255,.57)');
    falloff.addColorStop(.73,'rgba(255,255,255,.12)');
    falloff.addColorStop(1,'rgba(255,255,255,0)');
    brush.fillStyle = falloff;
    brush.fillRect(0,0,128,128);
    batch('spill',new T.PlaneGeometry().rotateX(-Math.PI/2),144,new T.MeshBasicMaterial({
      map:new T.CanvasTexture(bloom), transparent:true, blending:T.AdditiveBlending,
      depthWrite:false, opacity:.34, toneMapped:false
    }));

    // A prefiltered, broken lobe for grazing reflections on rough, wet asphalt.
    // Reuse one instanced pass for both lenses of the entire field.
    const tail=document.createElement('canvas');
    tail.width=64; tail.height=128;
    const tc=tail.getContext('2d');
    for(let row=0;row<128;row++) {
      const v=(row-63.5)/64, grit=.58+.42*Math.sin(row*2.431)*Math.cos(row*9.147);
      for(let col=0;col<64;col++) {
        const u=(col-31.5+2*Math.sin(row*7.32))/32;
        const fall=Math.max(0,1-u*u-v*v);
        tc.fillStyle='rgba(255,255,255,'+fall*fall*grit*(.77+.23*Math.sin(col*8.1+row*11.2))+')';
        tc.fillRect(col,row,1,1);
      }
    }
    batch('tail',new T.PlaneGeometry().rotateX(-Math.PI/2),32,new T.MeshBasicMaterial({
      map:new T.CanvasTexture(tail),transparent:true,blending:T.AdditiveBlending,
      depthWrite:false,toneMapped:false, fog:false
    }));
    // Place the whole cross-section in its own right/forward frame, including
    // small details like veranda posts that used to drift away on bends.
    let ox = 0, oz = 0, heading = 0, cos = 1, sin = 0;
    function frame(x, z, angle) {
      ox = x; oz = z; heading = angle;
      cos = Math.cos(angle); sin = Math.sin(angle);
    }
    let view=null, shadows=false;
    const sphere=new T.Sphere();
    function setView(frustum,shadowPass) { view=frustum; shadows=shadowPass; }
    function put(key, x, y, z, w, h, d, color, yaw = 0, roll = 0, pitch = 0) {
      if(key==='shop4'&&B.authRegion)key='shop-local-books';
      const m = pools[key];
      if (!m) return;
      const i = m.count;
      if (i >= m.instanceMatrix.count) return;
      dummy.position.set(ox + x * cos + z * sin, y, oz - x * sin + z * cos);
      if(view) {
        sphere.center.copy(dummy.position);
        sphere.radius=m.userData.extent*Math.max(Math.abs(w),Math.abs(h),Math.abs(d))+.45;
        // Preserve silhouettes that can cast into the near-field shadow map.
        if (!(shadows && m.castShadow && dummy.position.lengthSq()<52*52) &&
            !view.intersectsSphere(sphere) &&
            !(dummy.position.z<0 && dummy.position.z>-60 && Math.abs(dummy.position.x)<26)) return;
      }
      dummy.scale.set(w, h, d);
      dummy.rotation.set(pitch, yaw + heading, roll, 'YXZ');
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.set(color));
      m.count++;
    }

    function face(key, title, subtitle, bg) {
      if (pools[key]) return;
      const scv = document.createElement('canvas');
      const small=key==='pco'||key==='papers',mapped=key.startsWith('map|');
      scv.width = small?256:mapped?512:1024;
      scv.height = small?64:mapped?128:256;
      const ctx = scv.getContext('2d');
      if(small)ctx.scale(.25,.25);else if(mapped)ctx.scale(.5,.5);
      const sg = ctx.createLinearGradient(0, 0, 0, 256);
      sg.addColorStop(0, bg);
      sg.addColorStop(1, '#0c1218');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let yy = 0; yy < 256; yy += 8) ctx.fillRect(0, yy, 1024, 2);
      ctx.strokeStyle = '#fff1c8';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 1004, 236);
      ctx.strokeStyle = 'rgba(255,241,200,0.32)';
      ctx.lineWidth = 2;
      ctx.strokeRect(22, 22, 980, 212);
      ctx.fillStyle = '#9aa4b2';
      for (const [rx, ry] of [[34, 34], [990, 34], [34, 222], [990, 222]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      ctx.font = 'bold 112px Arial';
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(title, 516, 138, 940);
      ctx.fillStyle = '#fff9dd';
      ctx.fillText(title, 512, 134, 940);
      ctx.font = 'bold 48px Arial';
      ctx.fillStyle = 'rgba(0,0,0,0.40)';
      ctx.fillText(subtitle, 515, 208, 920);
      ctx.fillStyle = '#f6e6b4';
      ctx.fillText(subtitle, 512, 205, 920);
      const map = colorTexture(T, scv);
      map.anisotropy = 8;
      batch(key, new T.PlaneGeometry(), 24, new T.MeshBasicMaterial({ map }));
    }

    // Pre-build reusable shop sign textures once.
    for (let i = 0; i < SHOPS.length; i++) face('shop' + i, SHOPS[i][0], SHOPS[i][1], SHOPS[i][2]);

    face('pco','P.C.O.','فون   •   LOCAL  /  N.W.D.  /  I.S.D.','#986020');
    face('papers','AKHBAR','اخبارات    •    NEWS  &  DIGESTS','#176458');
    const seenCities = Object.create(null);
    return { pools, put, frame, face, seenCities, localBoards, setView, setSurfaces, installBenchmark:id=>window.GTBenchmark?.install(T,batch,pools,scene,id) };
  }

  // Reusable local-to-world placement state (zero per-frame allocations)
  const B = { y: 0, side: 1, front: 18, night: 0, far: false, low: false, seed: 0 };

  function part(put, key, back, ly, along, wDepth, h, wAlong, col, roll = 0, pitch = 0, extraYaw = 0) {
    put(key, B.side * (B.front + back), B.y + ly, along, wDepth, h, wAlong, col, extraYaw, roll, pitch);
  }

  function bBox(put, back, ly, along, wDepth, h, wAlong, col, roll = 0, pitch = 0) {
    const key=!B.low && h>=2.4 && Math.min(wDepth,wAlong)>=.18 && Math.max(wDepth,wAlong)>=1.6 && !roll && !pitch?'plaster':'box';
    part(put, key, back, ly, along, wDepth, h, wAlong, col, roll, pitch);
  }

  function bLight(put, back, ly, along, wDepth, h, wAlong, col, roll = 0) {
    part(put, 'light', back, ly, along, wDepth, h, wAlong, col, roll);
  }

  function bSign(put, shopIdx, back, ly, along, wAlong, hAlong) {
    const col = B.night > 0.2 ? 0xfff4d6 : 0xffffff;
    part(put, 'shop' + shopIdx, back, ly, along, wAlong, hAlong, 1, col, 0, 0, -B.side * Math.PI / 2);
  }

  // Double-sided projecting shop boards, visible along the street before
  // the player reaches the main fascia. Tie both brackets into the corner.
  function bladeSign(put, index, width, height) {
    if (B.board) return;
    const z = -width*.5 + .64, y = height + 1.24;
    for (const s of [-1,1]) {
      bBox(put, -1.4, y + .41*s, z, 2.84, .068, .1, 0x312d28);
      part(put, 'shop'+index, -1.59, y, z + .096*s, 2.53, .64, 1, 0xfff4d9, 0,0,s < 0 ? Math.PI : 0);
    }
    bBox(put, -1.59, y, z, 2.62, .77, .16, 0x382d24);
  }

  // Window with recessed glazing, warm interior dusk/night glow, sill, lintel & mullions.
  function drawWindow(put, back, cy, along, w, h, frameCol, sillCol, litHash, glassCol) {
    // Front face of the building is at depth zero. Keep panes just outside
    // the opaque shell, with the jambs closer to the street than the glass.
    back = Math.min(-.095,back);
    const thresh = Math.min(7, Math.floor((B.night + .04) * 9));
    const lit = B.night > 0.16 && (litHash % 9) < thresh;
    part(put, lit ? 'room' : 'glass', back + .08, cy, along, .12, h, w,
      lit ? WINDOW_WARM[litHash & 3] : B.night > .35 ? 0x455567 : glassCol);
    if (!B.low) {
      // Top lintel & projecting bottom stone sill
      bBox(put, back - 0.06, cy + h * 0.5 + 0.07, along, 0.20, 0.13, w + 0.22, sillCol);
      bBox(put, back - 0.09, cy - h * 0.5 - 0.06, along, 0.26, 0.11, w + 0.24, sillCol);
      // Outer side jambs + centre cross mullions
      bBox(put, back - 0.01, cy, along - w * 0.5, 0.10, h + 0.04, 0.07, frameCol);
      bBox(put, back - 0.01, cy, along + w * 0.5, 0.10, h + 0.04, 0.07, frameCol);
      bBox(put, back - 0.01, cy, along, 0.09, h, 0.055, frameCol);
      bBox(put, back - 0.01, cy + h * 0.08, along, 0.09, 0.055, w, frameCol);
    }
  }

  // A projecting enamel board on a pair of iron stays. Planes face -Z,
  // towards approaching cars on both sides, with the lettering upright.
  function cornerBoard(put, width, ground, floors) {
    const hill=B.city==='murree', office=B.city==='islamabad';
    const z=-width*.5-.16, w=office ? 2.1:hill ? 1.35:1.68;
    const h=w*4/3, back=office ? -1.7:-1.32;
    const y=floors ? ground+(hill ? .91:1.89) : ground*.74;
    const trim=office ? 0x303b3f:0x4d3626;
    for(const s of [-1,1]) {
      bBox(put,back*.62,y+s*h*.39,z+.18,1.15-back,.078,.15,trim);
      bBox(put,back,y+s*h*.51,z,w+.18,.075,.31,trim);
    }
    bBox(put,back,y,z,w+.085,h+.07,.155,trim);
    part(put,'board'+(B.seed%3),back,y,z-.092,w,h,1,0xffffff,0,0,Math.PI);
    if(!B.far && !B.low) {
      bBox(put,back,y+h*.56,z-.16,w*.95,.09,.46,0x454542);
      if(B.night>.12) bLight(put,back,y+h*.53,z-.34,w*.81,.04,.07,0xffe2a3);
    }
  }

  // Kiosks occupy a 2.6m parcel behind the main pedestrian strip. The
  // counter faces down the road and leaves a gap to the shop doorway.
  function kiosk(put, centre, along, color, fruit, sideWidth=2.6) {
    const half=sideWidth*.5-.19;
    const y=.12; // local base above the plinth
    part(put,'canopy',centre,2.59,along,sideWidth,1.15,3.72,color);
    bBox(put,centre,y-.076,along,sideWidth-.14,.28,3.52,0x877662);
    part(put,'shade',centre,.14,along,sideWidth*1.32,1,4.1,0xffffff);
    for(const s of [-1,1]){
      bBox(put,centre+s*half,2.54,along,.072,.1,3.49,0x674230);
      for(const d of [-1,1]) bBox(put,centre+s*half,1.33,along+1.57*d,.082,2.56,.082,0x4f3929);
      bBox(put,centre,2.53,along+1.58*s,half*2,.08,.08,0x4b3528);
    }
    // Hand cart, goods shelf and a canvas back, all below head height.
    bBox(put,centre,.56,along-1.02,half*1.88,.84,.72,0x553828);
    bBox(put,centre,.97,along-1.02,half*1.98,.12,.86,0xb78955);
    part(put,'sheet',centre,1.24,along+1.54,half*2,2.2,.05,0x8a734f);
    if (B.night>.12 || B.city==='murree') {
      bLight(put,centre,2.44,along-1.51,half*1.55,.055,.07,0xffd593);
      part(put,'spill',centre-.84,.13,along-1.71,3.9,1,4.22,0xef8b38);
    }
    if(B.far || B.low)return;
    for(let i=0;i<3;i++) {
      const x=centre+(i-1)*half*.59;
      bBox(put,x,1.069,along-1.03,half*.55,.12,.68,0x89603e);
      bBox(put,x-.04,.58+i*.55,along+1.22,half*.61,.11,.52,0xb68c5c);
      for(let j=0;j<4;j++) {
        const dx=x+(j-1.5)*.12;
        const tone=[0xb74a31,0xe9b13c,0x81a052,0xb3743d][(i+B.seed)&3];
        if(fruit) {
          part(put,'flower',dx,1.19,along-1.26,.08,.086,.082,tone);
          part(put,'flower',dx,1.24,along-1.02,.11,.13,.115,tone);
        } else {
          bBox(put,x,1.14+j*.092,along-1.06,half*.53,.085,.54,j%2 ? tone:0xdfd5b5);
        }
        bBox(put,dx,.81+i*.55,along+1.22,.11,.35,.26,(i+j)%2 ? tone:0xd6b481);
      }
    }
    if(!fruit) {
      // Woven cloth hanging from the side rail.
      bBox(put,centre+half,1.68,along+.23,.048,1.7,1.62,color);
      for(const d of [-1,1]) bBox(put,centre+half,1.68+d*.7,along+.23,.062,.095,1.62,0xf3ca85);
    }
  }

  // The approaching end wall is often the largest visible face on a bend.
  // Carry the floor levels around the corner, with a shaded service entry
  // below and varied occupancy on each floor, even at the distant LOD.
  // Nearly all early views of a lot are of its end wall. Keep balconies,
  // service entries and the silhouettes of stair headrooms visible there.
  function endElevation(put,depth,width,ground,storey,floors,wall,trim,office) {
    const edge=-width*.5,top=ground+storey*floors;
    const heritage=(B.city==='lahore'&&!office)||B.city==='peshawar';
    const timber=B.city==='murree'||B.city==='peshawar';
    const accent=timber?TRIM_CEDAR:heritage?CREAM_TRIM:trim;
    if(B.city!=='murree' && B.city!=='quetta' && B.seed%7<4) {
      const x=depth*.59,z=edge+2.18;
      part(put,'stone',x,top+1.12,z,2.85,2.36,3.21,wall);
      bBox(put,x,top+2.35,z,3.38,.19,3.72,accent);
      part(put,'sheet',x,top+1.02,z-1.64,1.12,2.01,.1,0x413935);
      if (!B.low && !B.far) {
        for(let i=0;i<3;i++) bBox(put,x-1.46,top+1.27+i*.24,z,.07,.09,1.76,0x48413a);
        if(B.seed%2) {
          part(put,'cyl',x+.7,top+3.91,z,.051,3.1,.051,0x665850);
          for(let k=0;k<4;k++) bBox(put,x+.7,top+4.84+k*.19,z,.04,.033,2.07-k*.37,0x625a53);
        }
      }
    }
    if (B.far) return;
    // Shadowed entry reveal, masonry risers and a narrow canopy on brackets.
    const doorX=depth*.73;
    part(put,'reveal',doorX,1.44,edge-.081,1.56,2.42,1.16,accent,0,0,Math.PI);
    bBox(put,doorX,.14,edge-.33,1.94,.34,.71,0x867762);
    bBox(put,doorX,.016,edge-.79,2.07,.23,.32,0xaa9885);
    bBox(put,doorX,2.21,edge-.094,1.25,.49,.041,0x1c2627);
    if(!B.low) {
      for(const s of [-1,1]) {
        bBox(put,doorX+s*.58,2.45,edge-.31,.073,.079,.61,0x574c39,0,-.71);
        bBox(put,doorX+s*.33,2.21,edge-.131,.05,.51,.05,accent);
      }
      bBox(put,doorX-.42,1.3,edge-.16,.058,.31,.052,0xc5ad7a);
      bBox(put,doorX,.99,edge-.12,1.12,1.15,.047,timber?0x6a4936:0x64594e);
    }
    if (B.rural) {
      // Narrow, fully shaded vents on the hot or exposed end of the house.
      part(put,'lattice',depth*.27,2.18,edge-.155,2.09,.98,1,accent,0,0,Math.PI);
      return;
    }
    if (office) return;
    for(let f=0;f<floors;f++) {
      const y=ground+f*storey;
      if(heritage||timber) {
        const side=B.seed%2 ? .75:.25;
        const x=depth*side;
        // Bay with an overhanging window screen carried by side cheeks.
        bBox(put,x,y+.67,edge-.41,2.53,.21,.94,accent);
        bBox(put,x,y+2.65,edge-.5,2.73,.19,1.16,timber?0x633824:trim);
        part(put,'lattice',x,y+1.24,edge-.85,2.29,.93,1,accent,0,0,Math.PI);
        for(const d of [-1,1]) {
          bBox(put,x+d*1.17,y+1.62,edge-.76,.128,1.93,.14,accent);
          if(!B.low)bBox(put,x+d*.83,y+.42,edge-.36,.145,.15,.95,accent,0,.59);
        }
        if(!B.low) {
          bBox(put,x,y+2.38,edge-.78,2.45,.16,.12,accent);
          bBox(put,x,y+1.7,edge-.87,2.53,.072,.095,accent);
        }
      } else if(B.city==='quetta') {
        part(put,'lattice',depth*.5,y+1.59,edge-.24,2.3,1.7,1,0xcdaf8b,0,0,Math.PI);
      }
    }
  }

  // Painted paired shutters on older houses. Angle each leaf away from
  // the return wall on its own hinge. The folded sheet supplies slats.
  const SHUTTERS=[0x366657,0x5d4334,0x426674,0x98653c];
  function shutters(put,x,y,edge,w,h,seed) {
    const col=SHUTTERS[(B.seed>>2)&3], panel=w*.46;
    for(const s of [-1,1]) {
      const a=.14+((seed+(s+1)*3)%7)*.106;
      const dx=Math.cos(a)*panel*.5, dz=Math.sin(a)*panel*.5;
      const yaw=s*B.side*a;
      const cx=x+s*(w*.59+dx), cz=edge-.23-dz;
      part(put,'sheet',cx,y,cz,panel,h+.13,.087,col,0,0,yaw);
      if(!B.low) {
        part(put,'box',cx,y+h*.39,cz-.02,panel+.05,.083,.122,col,0,0,yaw);
        part(put,'box',cx,y-h*.39,cz-.02,panel+.05,.083,.122,col,0,0,yaw);
      }
    }
  }

  function shell(put, depth, width, ground, storey, floors, wall, trim, finishKey = 'stone', office = false) {
    const height = ground + storey * floors;
    const plasterShare=B.city==='islamabad'||B.city==='quetta'?2:B.city==='karachi'||B.city==='murree'?1:0;
    const surface=!B.low && (B.seed%4<=plasterShare) ? 'plaster' : finishKey;
    part(put, surface, depth * .5, height * .5, 0, depth, height, width, wall);
    const bays = office ? 3 : 2;
    const commercial=!B.rural;
    const older=!office && (B.city==='peshawar'||B.city==='murree'||B.city==='lahore');
    const screened=older && (B.seed>>3)%3!==0;
    const panelWidth=office ? 2.1+(B.seed%4)*.14 : screened ? 1.45 : 1.54+((B.seed>>3)%4)*.16;
    const panelHeight=office ? 2.08+((B.seed>>2)%3)*.09 : 1.53+((B.seed>>1)%4)*.115;
    // Solid stair cores and rounded apartments fully replace one return bay.
    const hiddenBay=B.city==='islamabad' && B.seed%3===1 ? 1 :
      B.city==='karachi' && !office && B.seed%3!==0 && B.canExtend &&
      (B.zone==='clifton'||B.zone==='dodarya'||B.zone==='boatbasin') ? 0 : -1;
    endElevation(put,depth,width,ground,storey,floors,wall,trim,office);
    B.board=commercial && B.seed%5<3 && (floors || B.front<18);
    if (B.board) cornerBoard(put,width,ground,floors);
    if(!B.far && !B.low && commercial && B.seed%5>=3) {
      // Street-facing painted advertisement on a former shutter opening.
      const end=-width*.5;
      bBox(put,depth*.23,1.71,end-.08,1.89,2.46,.15,0x4d372b);
      part(put,'board'+(B.seed%3),depth*.23,1.71,end-.17,1.73,2.3,1,0xf1ddc0,0,0,Math.PI);
    }
    const bazaar=B.city==='peshawar'||B.city==='lahore'||(B.city==='quetta'&&B.front<18)||(B.city==='karachi'&&B.front<17);
    if (bazaar && !B.rural && B.canExtend && (B.seed%7)<4 && Math.abs(B.grade)<.043) {
      const fabric=B.city==='peshawar' ? PESHAWAR_AWNINGS : ANARKALI_AWNINGS;
      kiosk(put,13.95-B.front,-width*.5-1.87,fabric[B.seed%fabric.length],B.seed%3!==1);
    }
    // Contact darkening under the setback and raised entry. Side aprons follow
    // the road grade even though the masonry courses remain level.
    put('shade', B.side*(B.front+.45),B.y-.127,0,depth+3,1,width+3,0xffffff,0,0,B.grade);
    bBox(put,.11,.32,0,.28,.38,width+.18,0x817668);
    if (!B.far) {
      // Rain streaks gather below a projecting coping. Small returns provide
      // a shadow line at the outer corners even in a low-resolution shadow map.
      for (const s of [-1,1]) {
        const along=s*(width*.5-.18);
        bBox(put,-.052,height*.5,along,.19,height,.24,trim);
        bBox(put,-.12,.57,along,.37,.95,.43,0x9a8a73);
        if (!B.low) {
          const drain=along-s*.26;
          part(put,'cyl',-.18,height*.5,drain,.12,height,.12,0x73736c);
          for(let f=0;f<=floors;f++) {
            bBox(put,-.14,.98+f*storey,drain,.28,.067,.19,0x474440);
          }
        }
      }
      if (B.seed%3 && !B.low && (B.board || !commercial)) {
        // Exposed service cupboards, fuse box and ventilation grille at the
        // end of the wall facing approaching cars.
        const z=-width*.5;
        bBox(put,depth*.44,1.61,z-.12,.88,.86,.22,0x8c9188);
        bBox(put,depth*.44,1.76,z-.25,.59,.23,.08,0x30383d);
        bBox(put,depth*.44,1.77,z-.301,.51,.15,.035,0x849699);
        part(put,'cyl',depth*.44,.65,z-.14,.083,1.33,.083,0x555550);
        part(put,'sheet',depth*.25,1.85,z-.09,1.66,1.21,.15,0x655e54);
      }
    }
    for (const end of [-1,1]) {
      const edge = end * width * .5;
      bBox(put, depth * .5, height - .06, edge, depth + .16, .18, .32, trim);
      if (end<0 && !B.far && floors) {
        // A projecting cornice with a recessed shadow course. Extend the
        // corner piers down to the base on exposed brick and stone ends.
        const cap=older ? (B.city==='lahore'?CREAM_TRIM:0x845032) : trim;
        bBox(put,depth*.5,height+.08,edge-.18,depth+.49,.19,.69,cap);
        bBox(put,depth*.5,height-.21,edge-.084,depth+.15,.11,.32,0x635748);
        if(older && B.seed%5!==0) {
          for(let i=0;i<=2;i++) {
            const bx=.21+(depth-.42)*i*.5;
            bBox(put,bx,height*.5,edge-.073,.26,height,.24,cap);
            if(!B.low)bBox(put,bx,height-.39,edge-.12,.44,.28,.39,cap);
          }
        }
      }
      bBox(put, depth * .73, 1.39, edge, 1.55, 2.5, .14, 0x433b33);
      bBox(put, depth * .73, 2.74, edge + end*.18, 1.96, .16, .74, trim);
      if (!B.far && !B.low) {
        part(put, 'cyl', depth * .91, height*.5, edge+end*.12, .11, height, .11, 0x665f55);
        for (let j = 0; j < 3; j++) {
          bBox(put, depth*.27, 2.13+j*.16, edge, 1.92,.085,.16,0x413c36);
        }
      }
      for (let f = 0; f < floors; f++) {
        const y = ground + storey * f;
        bBox(put, depth * .5, y + .06, edge, depth+.12, .17, .24, trim);
        for (let j = 0; j < bays; j++) {
          if(end<0 && j===hiddenBay) continue;
          const ix = hashSeed(B.seed,end,17*f+j);
          const lit = B.night > .16 && ix%11 < B.night*7;
          const x = depth * ((j + .5) / bays);
          const w=panelWidth, h=panelHeight;
          const framed=end<0 && !B.far && !B.low;
          if (!framed) bBox(put, x, y+1.6, edge, w+.22, h+.22, .15, trim);
          part(put, lit ? 'room' : 'glass', x, y+1.6, edge+end*.08, w,h,.08,
            lit ? WINDOW_WARM[ix & 3] : GLASS_DAY[ix & 3]);
          if(end<0 && !B.far && screened && j!==(B.seed&1))
            shutters(put,x,y+1.6,edge,w,h,ix);
          if (!B.far && !B.low) {
            bBox(put, x, y+1.48-h*.5, edge, w+.36, .13, .54, trim);
            if(framed) {
              part(put,'reveal',x,y+1.6,edge-.085,w,h,1.32,trim,0,0,Math.PI);
              if (!office) bBox(put,x,y+1.68+h*.5,edge-.27,w+.43,.119,.64,trim);
            }
          }
        }
      }
    }
    // A lower-cost front remains visible beyond the detailed façade range.
    if (B.far) {
      part(put, 'glass', -.03, ground*.46, 0, .08, ground*.72, width*.86, GLASS_DAY[B.seed & 3]);
      for (let f = 0; f < floors; f++) {
        for (let j = -1; j <= 1; j++) {
          const lit = B.night > .25 && (B.seed + f + j) % 3;
          part(put, lit ? 'room' : 'glass', -.03, ground+storey*f+1.59, j*width*.31,
            .08, 1.7, width*(office ? .28 : .16), lit ? 0xffd797 : GLASS_DAY[B.seed & 3]);
        }
      }
    }
  }

  function shopBay(put, cz, width, height, open = true) {
    part(put, 'display', -.074, .27+height*.5, cz, .09, height, width,
      open ? (B.night > .18 ? 0xffe7b8 : 0xd7d3cd) : 0x504949);
    for (const s of [-1,1]) {
      bBox(put, -.15, .27+height*.5, cz+s*width*.13,.09,height,.064,0x484544);
      if (!B.low) {
        bBox(put,-.16,1.37,cz+s*width*.092,.068,.51,.034,0xd2cbb9);
        // Angled support rods actually carry the striped awnings.
        bBox(put,-.86,height-.15,cz+s*width*.48,1.45,.056,.067,0x434749,B.side*.28);
      }
    }
    if(!B.low && (B.seed+Math.floor(cz))%3===0) {
      // A few produce stands, set into individual bays.
      const market=cz+width*.29;
      bBox(put,-.68,.56,market,.74,.63,.97,0x76523b);
      for(let k=0;k<3;k++)bBox(put,-1.06,.34+k*.22,market,.046,.14,1.02,0xb38648);
      for(let k=0;k<7;k++)put('flower',B.side*(B.front-.81),
        B.y+.93+.047*Math.cos(k*3),market-.38+k*.128,.12,.098,.1,k%2?0xdf9421:0x98a64d,cz);
    }
    if (open && B.night > .18 && !B.low) {
      part(put, 'spill', -1.6, .155, cz, 4.7, 1, width*1.12, 0xffb150);
    }
  }

  function entrance(put, width, height) {
    bBox(put, -.025, height*.5, 0, .08, height-.2, width-.42, 0x202833);
    for (let i = 0; i < 4; i++) {
      const lit = B.night > .16 && i > 0 && i < 3;
      part(put, lit ? 'room' : 'glass', -.085, 1.85, (i-1.5)*width*.22, .08, 3.04, width*.21,
        lit ? 0xffecd4 : 0xcfdfea);
    }
    bBox(put, -.85, .145, 0, 1.75, .3, width*.48, 0xa2a09a);
    bBox(put, -1.88, .02, 0, .42, .30, width*.53, 0x99938b);
    for (const s of [-1,1]) bBox(put, -.23, 1.5, s*.34, .075, 1.04, .055, 0xdedacc);
  }

  // Rooftop details: Pakistani plastic water tank on masonry plinth, satellite dish, TV aerials, AC unit.
  function drawRoofTank(put, back, roofY, along, col) {
    bBox(put, back, roofY + 0.32, along, 1.35, 0.64, 1.35, STONE_PLINTH_LIGHT);
    part(put, 'cyl', back, roofY + 1.24, along, 1.22, 1.20, 1.22, col);
    part(put, 'cyl', back, roofY + 1.88, along, 0.44, 0.12, 0.44, 0x2b3136);
  }

  function drawDish(put, back, roofY, along) {
    part(put, 'cyl', back, roofY + 0.40, along, 0.09, 0.80, 0.09, 0x454c52);
    part(put, 'dish', back - 0.04, roofY + 0.80, along, 0.96, 0.80, 0.96, 0xdeddd8, B.side * 0.68, 0.25);
  }

  function aerial(put,back,roof,along) {
    if(B.low || B.far || B.seed%3===0) return;
    const metal=0x868480;
    bBox(put,back,roof+1.14,along,.049,2.31,.049,metal);
    bBox(put,back,roof+2.18,along,.052,.05,1.68,metal);
    for(let i=-2;i<=2;i++) bBox(put,back,roof+2.21,along+i*.37,1.12-.14*i,.038,.04,metal);
  }

  function drawACUnit(put, back, cy, along) {
    bBox(put, back, cy, along, 0.38, 0.54, 0.82, AC_COLOR);
    part(put, 'cyl', back - 0.19, cy, along - 0.13, 0.34, 0.06, 0.34, 0x3b4248, Math.PI / 2);
  }

  function drawGroundShopfront(put, width, gfH, pierCol, awningColA, awningColB, accentGlow, hasSign, shopIdx) {
    // Deep recessed shadowed shop interior
    bBox(put, -.025, gfH * 0.48, 0, .06, gfH - 0.15, width - 1.1, 0x1e242a);
    bBox(put, -.65, .025, 0, 1.55, .25, width, 0xa2998e);
    // Steel rolling shutter headers / shop bays
    const bays = width >= 11.5 ? 3 : 2;
    const bayW = (width - 1.0) / bays;
    for (let i = 0; i <= bays; i++) {
      const pz = -width * 0.5 + 0.5 + i * bayW;
      bBox(put, 0.06, gfH * 0.5, pz, 0.62, gfH, 0.54, pierCol);
    }
    for (let i = 0; i < bays; i++) {
      const cz = -width * 0.5 + 0.5 + (i + 0.5) * bayW;
      const shutterDown = ((B.seed + i * 3) % 5) === 0;
      if (shutterDown) {
        part(put,'sheet',-.12,gfH*.42,cz,.14,gfH*.82,bayW-.62,SHUTTER_STEEL);
        bBox(put,-.19,.28,cz,.072,.13,bayW-.62,0x484744);
        bBox(put, -.21, .49, cz, .08, .054, .42, 0xb7ac9a);
      } else {
        shopBay(put, cz, bayW-.64, gfH*.67);
      }
      // Projecting fascia light tube under awning eave
      if (B.night > 0.18 && accentGlow) {
        bLight(put, -0.58, gfH - 0.92, cz, 0.12, 0.07, bayW * 0.64, 0xffdf9a);
      }
    }
    if(B.night>.18 && !B.far) {
      // Bring the warmer shop light over the threshold and onto the pavement.
      const tone=shopIdx%3===0 ? 0xffca81 : shopIdx%3===1 ? 0xffac64 : 0xa4d9e6;
      part(put,'spill',10.95-B.front,.093,0,4.4,1,width*.91,tone,0,B.grade);
    }
    // Striped angled fabric awning
    const slats = Math.floor(width / 1.15);
    const sw = width / slats;
    for (let i = 0; i < slats; i++) {
      const sz = -width * 0.5 + (i + 0.5) * sw;
      bBox(put, -0.82, gfH - 0.72, sz, 1.58, 0.12, sw + 0.02, i % 2 ? awningColB : awningColA, B.side * 0.24);
    }
    // Signboard fascia band & bilingual shop sign
    bBox(put, -0.26, gfH + 0.12, 0, 0.48, 0.84, width - 0.2, 0x232930);
    if (hasSign) {
      // Clear the projecting upper-storey cornices and balconies.
      bBox(put, -1.73, gfH-.24, 0, .18, 1.38, 5.68, 0x382d24);
      bSign(put, shopIdx, -1.84, gfH-.24, 0, 5.55, 1.29);
    } else {
      bladeSign(put, shopIdx, width, gfH);
    }
  }

  // ---- City-specific building generators ----

  function karachiBays(put,depth,width,ground,storey,floors,wall,trim,rail,coastal) {
    const edge=-width*.5,top=ground+storey*floors;
    const bow=coastal && B.seed%3!==0 && B.canExtend;
    const x=depth*.25;
    if (bow) {
      // Rounded apartment bays inspired by Karachi's interwar Art Deco
      // facades. Stack sun visors, sill bands and continuous curved glass.
      const dark=B.seed%2?0x6e988e:0x6592aa;
      part(put,'ledge',x,ground-.12,edge,3.98,.41,3.98,trim);
      for(let f=0;f<floors;f++){
        const y=ground+storey*f;
        part(put,'ledge',x,y+.47,edge,3.45,.99,3.45,wall);
        part(put,'bow',x,y+1.79,edge,3.24,1.79,3.24,dark);
        part(put,'ledge',x,y+2.91,edge,3.45,.55,3.45,wall);
        part(put,'ledge',x,y+2.69,edge,3.93,.16,3.93,trim);
        if(!B.far&&!B.low){
          part(put,'ledge',x,y+.93,edge,3.57,.11,3.57,trim);
          part(put,'ledge',x,y+.24,edge,3.52,.09,3.52,rail);
          for(let k=-2;k<=2;k++) {
            const a=k*Math.PI/6;
            bBox(put,x+Math.sin(a)*1.62,y+1.79,edge-Math.cos(a)*1.62,.082,1.72,.085,trim);
          }
        }
      }
      part(put,'ledge',x,top+.29,edge,3.55,.68,3.55,wall);
      part(put,'ledge',x,top+.68,edge,3.76,.15,3.76,trim);
    } else if (coastal) {
      // Recessed stair tower screened with ventilated concrete panels.
      part(put,'stone',depth*.5,top*.5+.41,edge-.39,2.32,top+1.28,1.04,wall);
      bBox(put,depth*.5,top+1.13,edge-.48,2.69,.21,1.36,trim);
      for(let f=0;f<=floors;f++) {
        const y=1.95+storey*f;
        part(put, B.night>.21?'room':'glass',depth*.5,y,edge-.93,1.71,2.18,.1,0xb4ac92);
        if(!B.far) part(put,'lattice',depth*.5,y,edge-1.04,1.83,2.26,1,trim,0,0,Math.PI);
      }
    } else {
      // Deep sandstone loggia returns around the corner above the arcade.
      const x=depth*.26;
      for(let f=0;f<floors;f++) {
        const y=ground+f*storey;
        bBox(put,x,y+.19,edge-.52,depth*.52,.22,1.17,trim);
        bBox(put,x,y+.42,edge-1.07,depth*.51,.26,.17,wall);
        bBox(put,x,y+1.22,edge-1.07,depth*.51,.082,.15,rail);
        for(const s of [-1,1]) {
          const post=x+s*depth*.236;
          bBox(put,post,y+1.77,edge-1.03,.19,3.13,.24,trim);
          if(!B.far) bBox(put,post,y+2.38,edge-1.02,.32,.26,.33,trim);
        }
        if(!B.far) {
          part(put,'arch',x,y+2.74,edge-1.03,.28,1.15,depth*.49,wall,0,0,Math.PI*.5);
          part(put,'lattice',x,y+.855,edge-1.07,depth*.43,.68,1,rail,0,0,Math.PI);
        }
      }
      bBox(put,x,top+.15,edge-.62,depth*.55,.22,1.44,trim);
    }
    if(B.far) return;
    // Air-conditioning condenser and its drain on the exposed return wall.
    if(!B.low && floors>1 && B.seed%3) {
      const at=depth*.89;
      bBox(put,at,ground*.5+1.3,edge-.24,.076,ground+2.6,.06,0x695746);
      bBox(put,at-.33,ground+2.31,edge-.41,.85,.59,.4,AC_COLOR);
      part(put,'cyl',at-.24,ground+2.31,edge-.62,.437,.043,.437,0x343c3c,0,Math.PI*.5);
      for(let j=-2;j<=2;j++) bBox(put,at-.24,ground+2.31+j*.071,edge-.656,.42,.018,.03,0xb1b3ac);
      bBox(put,at-.33,ground+1.99,edge-.36,.99,.08,.86,rail);
    }
  }

  function buildKarachi(put, isCoastal) {
    const seed = B.seed;
    const commercial=B.zone==='shahrah' && seed%4!==0;
    const width = isCoastal ? 11.4 + (seed % 3) * 0.6 : 12.6 + (seed % 2) * 0.8;
    const depth = isCoastal ? 8.8 : 8.2;
    const floors = commercial ? 5 + ((seed>>>2)%4) : isCoastal ? 2 + (seed % 4) : 2 + (seed % 2);
    const gfH = 4.0, flH = 3.2;
    const totalH = gfH + floors * flH;
    const wall = isCoastal ? KARACHI_COAST_WALLS[seed & 3] : KARACHI_SADDAR_WALLS[seed & 3];
    const trim = isCoastal ? 0xf2ebdc : 0xdfd0b2;
    const rail = isCoastal ? 0x3b6e64 : 0x4b4238;

    // Grounded foundation plinth extending below outer terrain grade
    bBox(put, depth * 0.5, -0.35, 0, depth + 0.4, 1.25, width + 0.3, STONE_PLINTH_LIGHT);
    // Main structural mass
    shell(put, depth, width, gfH, flH, floors, wall, trim, 'stone', commercial);
    if(!commercial) karachiBays(put,depth,width,gfH,flH,floors,wall,trim,rail,isCoastal);
    // Cornice & parapet roofline
    bBox(put, -0.22, totalH + 0.18, 0, 0.78, 0.36, width + 0.45, trim);
    bBox(put, 0.18, totalH + 0.66, 0, 0.38, 0.78, width + 0.08, wall);
    bBox(put, 0.18, totalH + 1.09, 0, 0.46, 0.14, width + 0.22, trim);

    if (commercial) {
      // Shahrah-e-Faisal's office blocks step back behind a street podium.
      const frame=seed%3?0x778080:0xab8f6c, end=-width*.5;
      const band=seed%2?0x355667:0x42615e;
      part(put,'stone',depth*.74,totalH+1.58,0,3.68,3.24,7.63,wall);
      bBox(put,depth*.74,totalH+3.22,0,4.05,.17,8.11,trim);
      bBox(put,depth*.5,gfH+.15,end-.41,depth+.35,.39,1.49,trim);
      for(let k=0;k<4;k++){
        const x=k*depth/3;
        bBox(put,x,totalH*.5+2.11,end-.32,.22,totalH-3.69,.78,frame);
      }
      for(let f=0;f<floors;f++){
        const y=gfH+flH*f;
        bBox(put,depth*.5,y+2.87,end-.38,depth+.17,.17,.93,trim);
        bBox(put,-.38,y+.26,0,.96,.43,width+.15,trim);
        if(B.far) continue;
        for(let j=0;j<4;j++) {
          const z=(j-1.5)*width*.239;
          const lit=B.night>.26 && (seed+f*7+j*13)%9<4;
          part(put,lit?'room':'glass',-.077,y+1.71,z,.085,2.4,width*.228,lit?0xffdfb2:0xaac6ce);
          bBox(put,-.23,y+1.67,z,.17,2.47,.072,band);
        }
      }
      for(let j=-2;j<=2;j++) bBox(put,-.33,(totalH+gfH)*.5,j*width*.239,.86,totalH-gfH,.16,frame);
      if(!B.far) {
        entrance(put,width,gfH);
        bBox(put,-1.32,3.63,0,2.83,.29,width+.37,band);
        for(const s of [-1,1]) bBox(put,-2.28,1.78,s*width*.41,.39,3.71,.47,frame);
        bSign(put,seed%SHOPS.length,-2.78,3.87,0,4.48,.97);
      }
      return;
    }

    if (B.far) {
      // Preserve clean coastal balcony bands or Saddar stone horizontal cornice
      for (let f = 0; f < floors; f++) {
        bBox(put, -0.35, gfH + f * flH + 0.32, 0, 0.75, 0.28, width * 0.92, trim);
      }
      return;
    }

    if (isCoastal) {
      // Clifton coastal apartments: recessed/curved-feel balconies, sea-breeze terrace, low coastal wall
      for (const s of [-1,1]) {
        bBox(put, -3.9, .48, s * width*.30, .38, 1.05, width*.36, 0xded4bf);
        bBox(put, -3.9, .62, s * width*.12, .52, 1.38, .52, trim);
        bBox(put, -3.9, 1.06, s * width*.30, .46, .14, width*.37, trim);
      }

      // Ground lobby & modest commercial arcade
      entrance(put, width, gfH);
      for (let i = -2; i <= 2; i++) {
        bBox(put, 0.04, gfH * 0.5, i * (width * 0.22), 0.52, gfH, 0.52, trim);
      }
      // Frangipani and flowering creepers spilling past the low garden walls.
      for (const s of [-1,1]) {
        for (let j=0;j<(B.low?3:6);j++) {
          const z=s*width*.3+1.8*Math.sin(seed+j*1.85);
          const h=1.68+.37*Math.cos(seed+j*2.39);
          part(put,'spray',-3.3,h*.59,z,1.75,h,1,0xb8ce9c,0,.38,j*2.39);
          if(!B.low && j%2) for(let t=0;t<4;t++)
            part(put,'flower',-3.7,1.23+t*.081,z+t*.12,.135,.128,.132,seed%2?0xb53969:0xf2c090);
        }
      }

      // Upper recessed balconies + AC units + vertical sea-breeze fins
      for (let f = 0; f < floors; f++) {
        const fy = gfH + f * flH;
        // Slab floor extending out
        bBox(put, -0.78, fy + 0.14, 0, 1.65, 0.24, width - 0.4, trim);
        // Divided balcony parapet walls with thin steel railing top
        for (let b = -1; b <= 1; b++) {
          const bz = b * (width * 0.31);
          const bw = width * 0.27;
          // Recessed sliding balcony glass door
          drawWindow(put, 0.06, fy + 1.48, bz, bw * 0.72, 2.18, 0x3b4952, trim, seed + f * 7 + b * 3, GLASS_DAY[(seed + b) & 3]);
          // Balcony low stucco parapet + top rail
          bBox(put, -1.42, fy + 0.62, bz, 0.20, 0.76, bw, trim);
          bBox(put, -1.42, fy + 1.18, bz, 0.08, 0.08, bw + 0.06, rail);
          if(!B.low && (seed+f*7+b*3)%5===0) {
            bBox(put,-1.48,fy+1.26,bz,.31,.24,1.32,0x955134);
            for(let t=-1;t<=1;t++)part(put,'spray',-1.55,fy+1.45,bz+t*.41,.93,.98,1,0xb6c990,0,.47,t*.63);
          }
          // Side privacy divider fin
          bBox(put, -0.72, fy + 1.56, bz - bw * 0.52, 1.46, 2.86, 0.20, wall);
          if (!B.low && (seed + f + b) % 2 === 0) {
            drawACUnit(put, -0.18, fy + 2.38, bz + bw * 0.40);
          }
        }
      }
      // Sea-breeze rooftop pergola slats
      bBox(put, 2.4, totalH + 1.68, 0, 0.20, 2.1, 0.20, trim);
      bBox(put, 2.4, totalH + 1.68, -2.6, 0.20, 2.1, 0.20, trim);
      bBox(put, 2.4, totalH + 1.68,  2.6, 0.20, 2.1, 0.20, trim);
      for (let s = -2; s <= 2; s++) {
        bBox(put, 2.4, totalH + 2.74, s * 1.28, 3.2, 0.14, 0.20, TRIM_CEDAR);
      }
      drawRoofTank(put, 5.2, totalH + 0.3, -2.2, TANK_COLORS[seed & 1]);
      if (!B.low) drawDish(put, 4.8, totalH + 0.3, 2.8);
    } else {
      // Saddar colonial stone arcade + upper veranda + commercial shops
      const bays = 4;
      const bayW = (width - 0.8) / bays;
      // Dark arcade interior recess
      bBox(put, -.02, gfH * 0.48, 0, .06, gfH - 0.1, width - 0.6, 0x1b2026);
      for (let i = 0; i <= bays; i++) {
        const pz = -width * 0.5 + 0.4 + i * bayW;
        // Round colonial column on square stone pedestal
        bBox(put, -0.45, 0.55, pz, 0.66, 1.15, 0.66, trim);
        part(put, 'cyl', -0.45, 2.18, pz, 0.46, 2.30, 0.46, trim);
      }
      for (let i = 0; i < bays; i++) {
        const cz = -width * 0.5 + 0.4 + (i + 0.5) * bayW;
        part(put, 'arch', -0.45, gfH - 0.68, cz, 0.52, 1.44, bayW, wall);
        shopBay(put, cz, bayW - .42, 2.65, (seed+i)%3 !== 0);
      }
      // Stone arcade fascia & shop sign
      bBox(put, -0.68, gfH + 0.18, 0, 0.72, 0.48, width + 0.3, trim);
      if (seed % 3 !== 2) {
        bSign(put, seed % SHOPS.length, -1.06, gfH + 0.18, 0, 6.2, 1.50);
      } else {
        bladeSign(put, seed % SHOPS.length, width, gfH);
      }
      // Upper colonial tall arched/mullioned windows with hoods
      for (let f = 0; f < floors; f++) {
        const fy = gfH + f * flH;
        bBox(put, -0.26, fy + 0.18, 0, 0.55, 0.24, width + 0.18, trim);
        for (let i = 0; i < bays; i++) {
          const cz = -width * 0.5 + 0.4 + (i + 0.5) * bayW;
          drawWindow(put, 0.02, fy + 1.66, cz, 1.55, 2.15, CREAM_TRIM, trim, seed + f * 5 + i * 2, GLASS_DAY[(seed + i) & 3]);
          if (!B.low && (seed + f + i) % 4 === 1) {
            drawACUnit(put, -0.14, fy + 1.05, cz + 1.05);
          }
        }
      }
      drawRoofTank(put, 4.4, totalH + 0.3, 2.6, TANK_COLORS[seed % 3]);
      if (!B.low) drawDish(put, 3.8, totalH + 0.3, -2.9);
    }
  }

  function buildLahore(put, isModern) {
    const seed = B.seed;
    const width = isModern ? 11.8 : 12.8 + (seed % 2) * 0.8;
    const depth = 8.4;
    const floors = isModern ? 3 + (seed % 3) : 2 + (seed % 2);
    const gfH = 4.0, flH = 3.2;
    const totalH = gfH + floors * flH;
    const wall = isModern ? LAHORE_PLAZA_WALLS[seed & 3] : LAHORE_BRICK_WALLS[seed & 3];
    const trim = CREAM_TRIM;

    bBox(put, depth * 0.5, -0.35, 0, depth + 0.4, 1.25, width + 0.3, STONE_PLINTH_DARK);
    shell(put, depth, width, gfH, flH, floors, wall, trim, isModern ? 'stone' : 'brick', isModern);
    // Carved projecting cornice & parapet
    bBox(put, -0.34, totalH + 0.16, 0, 0.96, 0.36, width + 0.55, trim);
    bBox(put, 0.16, totalH + 0.68, 0, 0.38, 0.80, width + 0.12, wall);
    bBox(put, 0.16, totalH + 1.12, 0, 0.48, 0.15, width + 0.25, trim);

    // Reserve domed parapets for the larger civic buildings. Neighbouring
    // shop houses use a shaded loggia or a pierced rooftop screen.
    if (!isModern && seed%5===0) {
      for (const s of [-1, 1]) {
        const cz = s * (width * 0.5 - 0.72);
        bBox(put, 0.68, totalH + 1.38, cz, 1.48, 0.48, 1.48, trim);
        part(put, 'cyl', 0.68, totalH + 2.02, cz, 1.18, 0.88, 1.18, wall);
        part(put, 'dome', 0.68, totalH + 2.42, cz, 1.36, 1.35, 1.36, seed % 2 ? trim : 0xdcb985);
      }
    } else if(!isModern && seed%3===1) {
      const z=seed%2 ? 2.65:-2.65;
      part(put,'brick',3.4,totalH+1.33,z,3.04,2.72,5.18,wall);
      for(let j=-1;j<=1;j++) part(put,'arch',1.26,totalH+2.02,z+j*1.62,.46,1.4,1.66,trim);
      for(let j=-1.5;j<2;j++) bBox(put,1.26,totalH+1.36,z+j*1.62,.33,2.68,.25,trim);
      bBox(put,2.8,totalH+2.8,z,4.59,.19,5.72,trim);
    } else if(!isModern) {
      bBox(put,.18,totalH+1.8,0,.43,.14,width+.21,trim);
      for(let j=-9;j<=9;j++)bBox(put,.18,totalH+1.43,j*(width-.5)/18,.34,.65,.24,wall);
    }
    if (B.far) return;

    if (isModern) {
      // Gulberg commercial plaza: double-height shops + horizontal sunbreakers
      drawGroundShopfront(put, width, gfH, trim, 0x204e68, 0xd8cdb8, true, seed % 2 === 0, seed % SHOPS.length);
      for (let f = 0; f < floors; f++) {
        const fy = gfH + f * flH;
        bBox(put, -0.58, fy + 0.16, 0, 1.24, 0.24, width + 0.12, trim);
        for (let b = -2; b <= 2; b++) {
          drawWindow(put, 0.04, fy + 1.66, b * 2.15, 1.62, 2.05, 0x3b4148, trim, seed + f * 6 + b, GLASS_DAY[(seed + b) & 3]);
        }
        // Horizontal louver sunshade
        bBox(put, -0.46, fy + 2.86, 0, 0.82, 0.12, width + 0.05, 0x4b423a);
      }
      drawRoofTank(put, 4.5, totalH + 0.3, -2.0, TANK_COLORS[seed & 1]);
      aerial(put, 4.4, totalH + 0.3, 1.8);
      return;
    }

    // Indo-Saracenic Anarkali / Food Street: red-brick arches + vibrant awnings + illuminated wooden jharokas
    const bays = 3;
    const bayW = (width - 0.8) / bays;
    // Recessed ground shop bays with brick arch spandrels
    bBox(put, -.02, gfH * 0.48, 0, .06, gfH - 0.1, width - 0.8, 0x1e1a18);
    for (let i = 0; i <= bays; i++) {
      const pz = -width * 0.5 + 0.4 + i * bayW;
      bBox(put, -0.05, gfH * 0.5, pz, 0.68, gfH, 0.56, wall);
    }
    for (let i = 0; i < bays; i++) {
      const cz = -width * 0.5 + 0.4 + (i + 0.5) * bayW;
      part(put, 'arch', -0.06, gfH - 0.72, cz, 0.62, 1.54, bayW, wall);
      shopBay(put, cz, bayW - .54, 2.48);
    }
    // Vibrant Anarkali striped awnings set below the brick arch apex
    const awA = ANARKALI_AWNINGS[seed % ANARKALI_AWNINGS.length];
    const awB = 0xefdcb5;
    const slats = 10, sw = width / slats;
    for (let i = 0; i < slats; i++) {
      bBox(put, -0.96, gfH - 1.18, -width * 0.5 + (i + 0.5) * sw, 1.62, 0.12, sw + 0.02, i % 2 ? awB : awA, B.side * 0.25);
    }
    bladeSign(put, (seed + 3) % SHOPS.length, width, gfH);

    // Upper floor: carved wooden projecting jharokas flanked by arched windows
    for (let f = 0; f < floors; f++) {
      const fy = gfH + f * flH;
      bBox(put, -0.22, fy + 0.14, 0, 0.52, 0.24, width + 0.14, trim);
      for (let i = 0; i < bays; i++) {
        const cz = -width * 0.5 + 0.4 + (i + 0.5) * bayW;
        if ((f === 0 && i === 1) || (floors >= 2 && f === 1 && i !== 1)) {
          // Projecting Food Street wooden jharoka balcony
          bBox(put, -0.66, fy + 0.38, cz, 1.38, 0.28, 2.35, TRIM_DARK_WOOD);
          if (!B.low) {
            for (let c = -1; c <= 1; c++) {
              bBox(put, -0.45, fy + 0.14, cz + c * 0.84, 0.85, 0.24, 0.22, TRIM_DARK_WOOD, -B.side * 0.25);
            }
          }
          // Jharoka carved lattice lower panel & glowing mullioned upper panes
          bBox(put, -0.68, fy + 0.82, cz, 1.24, 0.62, 2.22, TRIM_DARK_WOOD);
          drawWindow(put, -1.24, fy + 1.66, cz, 1.92, 1.18, TRIM_DARK_WOOD, TRIM_DARK_WOOD, seed + f * 5 + i, 0x2c2019);
          // Side windows on projecting bay
          bBox(put, -0.66, fy + 1.66, cz - 1.08, 1.26, 1.18, 0.10, B.night > 0.18 ? 0xffc068 : 0x2c2019);
          bBox(put, -0.66, fy + 1.66, cz + 1.08, 1.26, 1.18, 0.10, B.night > 0.18 ? 0xffc068 : 0x2c2019);
          // Sloped carved chhajja eave above jharoka
          bBox(put, -0.82, fy + 2.48, cz, 1.66, 0.14, 2.66, trim, B.side * 0.24);
          if (B.night > 0.16) {
            bLight(put, -1.36, fy + 2.30, cz, 0.12, 0.16, 0.12, 0xffd27a);
          }
        } else {
          drawWindow(put, 0.02, fy + 1.64, cz, 1.48, 1.98, CREAM_TRIM, trim, seed + f * 3 + i, GLASS_DAY[(seed + i) & 3]);
        }
      }
    }
    drawRoofTank(put, 4.9, totalH + 0.3, 2.0, TANK_COLORS[seed & 1]);
  }

  function buildIslamabad(put) {
    const seed = B.seed;
    const width = 10.6 + (seed % 3) * 0.8;
    const depth = 9.0;
    const floors = 3 + (seed % 4);
    const gfH = 4.2, flH = 3.2;
    const totalH = gfH + floors * flH;
    const wall = ISB_MODERN_WALLS[seed & 3];
    const frame = 0x2f3b44;
    const glass = GLASS_DAY[seed & 3];

    // Wide manicured green setback lawn + low crisp white boundary wall
    bBox(put, -3.2, -0.02, 0, 6.2, 0.18, width + 3.2, 0x3b6738);
    if (!B.far) {
      for (const s of [-1,1]) {
        bBox(put, -5.8, .48, s*(width*.25+.55), .30, 1.05, width*.5-1.1, 0xefede4);
        bBox(put, -5.8, 1.05, s*(width*.25+.55), .38, .12, width*.5-1.1, 0x9aa09e);
      }
      part(put, 'paving', -4.65, .041, 0, 5.25, .14, 1.72, 0xdad6cd);
      // Gate piers
      bBox(put, -5.8, 0.68, -1.1, 0.48, 1.48, 0.48, 0xefede4);
      bBox(put, -5.8, 0.68,  1.1, 0.48, 1.48, 0.48, 0xefede4);
      // Neatly trimmed hedge just inside the white wall
      bBox(put, -4.9, 0.42, -width * 0.26, 0.72, 0.68, width * 0.36, 0x2e5932);
      bBox(put, -4.9, 0.42,  width * 0.26, 0.72, 0.68, width * 0.36, 0x2e5932);
    }

    // Foundation plinth + clean marble/concrete block
    bBox(put, depth * 0.5, -0.35, 0, depth + 0.3, 1.25, width + 0.25, STONE_PLINTH_LIGHT);
    shell(put, depth, width, gfH, flH, floors, wall, frame, 'stone', true);
    // Concrete brise-soleil, recessed stair glazing or a projecting service
    // core breaks up the office end elevation facing the racing line.
    const end=-width*.5;
    if(seed%3===0) {
      for(let i=0;i<7;i++)
        bBox(put,.33+i*1.39,gfH+flH*floors*.5,end-.41,.16,flH*floors,.91,wall);
      bBox(put,depth*.5,totalH+.26,end-.41,depth+.32,.53,1.18,wall);
    } else if(seed%3===1) {
      part(put,'stone',depth*.53,totalH*.5+.56,end-.27,3,totalH+1.95,1.05,0x938878);
      for(let f=0;f<=floors;f++) {
        part(put,(B.night>.12 && f%2)?'room':'glass',depth*.53,2.05+flH*f,end-.86,1.72,1.66,.14,0x9bb8cc);
        bBox(put,depth*.53,2.05+flH*f,end-.98,.075,1.64,.12,frame);
      }
    } else {
      for(let f=0;f<floors;f++)
        bBox(put,depth*.5,gfH+flH*(1+f)-.34,end-.48,depth+.1,.15,1.11,0x747367);
    }
    // Clean flat modernist cornice
    bBox(put, -0.18, totalH + 0.20, 0, 0.70, 0.42, width + 0.35, frame);
    bBox(put, depth * 0.5, totalH + 0.48, 0, depth - 0.4, 0.52, width - 0.4, wall);

    if (B.far) return;

    // Ground floor recessed corporate lobby + sloped modernist entrance canopy
    entrance(put, width, gfH);
    for (let i = -2; i <= 2; i++) {
      bBox(put, -0.04, gfH * 0.5, i * (width * 0.22), 0.36, gfH, 0.32, wall);
    }
    // Sloped modernist entrance canopy using gable prism
    bBox(put, -1.35, gfH - 0.28, 0, 2.65, 0.26, width * 0.48, frame, B.side * 0.09);
    if (B.night > 0.18) {
      bLight(put, -1.30, gfH - 0.43, 0, 1.8, 0.06, width * 0.32, 0xffeed0);
    }

    // Crisp corporate glass facade with concrete vertical fins & spandrels
    const cols = 4;
    const colW = (width - 1.2) / cols;
    for (let i = 0; i <= cols; i++) {
      const cz = -width * 0.5 + 0.6 + i * colW;
      bBox(put, -0.18, gfH + floors * flH * 0.5, cz, 0.44, floors * flH, 0.32, wall);
    }
    for (let f = 0; f < floors; f++) {
      const fy = gfH + f * flH;
      // Spandrel band
      bBox(put, -0.06, fy + 0.24, 0, 0.24, 0.48, width - 0.4, wall);
      for (let i = 0; i < cols; i++) {
        const cz = -width * 0.5 + 0.6 + (i + 0.5) * colW;
        drawWindow(put, 0.04, fy + 1.72, cz, colW - 0.44, 2.02, frame, frame, seed + f * 7 + i * 3, glass);
      }
    }
    // Television aerial and HVAC chiller box
    bBox(put, 4.4, totalH + 1.12, -2.1, 2.0, 0.90, 2.2, 0x9aa2a8);
    aerial(put, 4.2, totalH + 0.72, 1.8);
  }

  function buildPeshawar(put) {
    const seed = B.seed;
    const width = 12.2 + (seed % 2) * 0.9;
    const depth = 8.4;
    const floors = 1 + (seed % 2) + (seed % 3 === 0 ? 1 : 0);
    const gfH = 3.9, flH = 3.1;
    const totalH = gfH + floors * flH;
    const wall = PESHAWAR_WALLS[seed & 3];
    const wood = TRIM_DARK_WOOD;

    bBox(put, depth * 0.5, -0.35, 0, depth + 0.4, 1.25, width + 0.3, 0x7c6852);
    shell(put, depth, width, gfH, flH, floors, wall, wood, 'brick');
    // Terracotta & brick cornice parapet
    bBox(put, -0.26, totalH + 0.14, 0, 0.80, 0.30, width + 0.42, 0x9c4c34);
    bBox(put, 0.18, totalH + 0.60, 0, 0.36, 0.70, width + 0.08, wall);
    bBox(put, 0.18, totalH + 0.98, 0, 0.44, 0.12, width + 0.18, wood);

    if (B.far) return;

    // Horizontal timber lacing bands across brick walls (authentic Peshawar masonry)
    for (let f = 0; f <= floors; f++) {
      bBox(put, -0.02, gfH + f * flH, 0, 0.18, 0.18, width + 0.06, wood);
    }

    // Ground bazaar shopfronts with striped awnings
    const awA = PESHAWAR_AWNINGS[seed % PESHAWAR_AWNINGS.length];
    drawGroundShopfront(put, width, gfH, wood, awA, 0xead7b4, true, seed % 2 === 0, (seed + 1) % SHOPS.length);

    // Prominent projecting carved timber jharoka balconies across upper stories
    const bays = 3;
    const bayW = (width - 1.0) / bays;
    for (let f = 0; f < floors; f++) {
      const fy = gfH + f * flH;
      for (let i = 0; i < bays; i++) {
        const cz = -width * 0.5 + 0.5 + (i + 0.5) * bayW;
        if (i !== 1 || floors === 1 || (seed + f) % 2 === 0) {
          // Timber jharoka deck supported by corbels
          bBox(put, -0.78, fy + 0.36, cz, 1.62, 0.24, bayW * 0.74, wood);
          if (!B.low) {
            for (let c = -1; c <= 1; c++) {
              bBox(put, -0.48, fy + 0.10, cz + c * (bayW * 0.25), 0.96, 0.28, 0.20, wood, -B.side * 0.22);
            }
          }
          // Lattice screen front & glowing interior windows
          bBox(put, -0.78, fy + 0.80, cz, 1.48, 0.64, bayW * 0.70, 0x623b26);
          drawWindow(put, -1.46, fy + 1.66, cz, bayW * 0.58, 1.18, wood, wood, seed + f * 5 + i, 0x2a1f18);
          // Pitched wooden hood eave
          bBox(put, -0.92, fy + 2.48, cz, 1.94, 0.14, bayW * 0.84, 0x9c4c34, B.side * 0.24);
          if (B.night > 0.18 && i === 1) {
            bLight(put, -1.52, fy + 2.24, cz, 0.12, 0.18, 0.12, 0xffcd6e);
          }
        } else {
          drawWindow(put, 0.02, fy + 1.60, cz, 1.38, 1.85, wood, 0x9c4c34, seed + f * 4 + i, GLASS_DAY[0]);
        }
      }
    }
    drawRoofTank(put, 4.8, totalH + 0.3, -2.4, TANK_COLORS[seed % 3]);
    if (!B.low) drawDish(put, 4.2, totalH + 0.3, 2.6);
  }

  function buildQuetta(put, isRural) {
    const seed = B.seed;
    const width = isRural ? 10.2 : 12.0 + (seed % 2) * 0.8;
    const depth = isRural ? 7.6 : 8.4;
    const floors = isRural ? 0 : (seed % 3 === 0 ? 1 : 0);
    const gfH = 3.8, flH = 3.1;
    const totalH = gfH + floors * flH;
    const wall = QUETTA_WALLS[seed & 3];
    const parapet = 0x966e4c;

    // Grounded stone plinth + thick low-slung mud-brick/sandstone shell
    bBox(put, depth * 0.5, -0.45, 0, depth + 0.4, 1.4, width + 0.4, 0x76624f);
    shell(put, depth, width, gfH, flH, floors, wall, parapet);
    // Thick flat-roof mud-brick parapet wall
    bBox(put, 0.26, totalH + 0.48, 0, 0.52, 0.96, width + 0.16, parapet);
    bBox(put, depth - 0.26, totalH + 0.48, 0, 0.52, 0.96, width + 0.16, parapet);
    bBox(put, depth * 0.5, totalH + 0.48, -width * 0.5 + 0.26, depth, 0.96, 0.52, parapet);
    bBox(put, depth * 0.5, totalH + 0.48,  width * 0.5 - 0.26, depth, 0.96, 0.52, parapet);

    // Low mud-brick compound boundary wall set back from sidewalk
    if (!B.far) {
      if (isRural) {
        for(const s of [-1,1]) {
          part(put,'stone',-2.8,.72,s*3.61,.48,1.65,4.78,parapet);
          bBox(put,-2.8,1.56,s*3.61,.56,.14,4.91,0x7c5a3e);
          bBox(put,-2.8,1.06,s*1.37,.58,2.37,.48,parapet);
          part(put,'sheet',-2.8,.85,s*.56,.135,1.93,1.11,0x507c73);
        }
        bBox(put,-2.8,2.21,0,.66,.19,3.63,0x704938);
      } else {
        // Jinnah Road modest commercial front with heavy shutters & awnings
        drawGroundShopfront(put, width, gfH, 0x805e42, 0xb85234, 0xe1cfa8, true, seed % 2 === 0, (seed + 2) % SHOPS.length);
      }
      // Wooden rainwater drain spouts projecting from parapet
      for (const sz of [-width * 0.3, width * 0.3]) {
        bBox(put, -0.32, totalH + 0.12, sz, 0.85, 0.14, 0.16, TRIM_DARK_WOOD);
      }
      // Upper / rural deep-set thermal windows with heavy timber lintels
      if (floors > 0) {
        for (let b = -2; b <= 2; b++) {
          drawWindow(put, 0.06, gfH + 1.56, b * 2.2, 1.24, 1.48, TRIM_DARK_WOOD, TRIM_DARK_WOOD, seed + b * 3, GLASS_DAY[1]);
        }
      } else if (isRural) {
        for (const b of [-1,1])
          drawWindow(put, 0.06, 2.05, b * 2.9, 1.15, 1.28, TRIM_DARK_WOOD, TRIM_DARK_WOOD, seed + b * 2, 0x222c34);
        bBox(put,-.06,1.31,0,.15,2.26,1.47,TRIM_DARK_WOOD);
        bBox(put,-.26,2.56,0,.62,.24,1.95,0x704938);
      }
      // Roof-mounted television antenna
      aerial(put, 3.8, totalH + 0.2, -1.8);
      drawRoofTank(put, 5.2, totalH + 0.2, 3.0, TANK_COLORS[seed % 3]);
      if (!B.low) drawDish(put, 3.6, totalH + 0.2, 3.4);
    }
  }

  function buildMurree(put, isRural) {
    const seed = B.seed;
    const width = isRural ? 8.8 : 10.6 + (seed % 2) * 1.2;
    const depth = isRural ? 7.4 : 8.2;
    const floors = isRural ? 1 : (seed % 2 === 0 ? 1 : 2);
    const eaveH = 3.2 + floors * 2.8;
    const ridgeH = 2.9 + (seed % 3) * 0.45;
    const wall = MURREE_WALLS[seed & 3];
    const roofCol = MURREE_ROOFS[seed & 3];
    const timber = TRIM_CEDAR;

    // Deep rough-stone retaining foundation wall (grounds cottages on mountain slopes!)
    bBox(put, depth * 0.5, -1.0, 0, depth + 0.6, 2.8, width + 0.6, STONE_PLINTH_DARK);
    // Stone retaining terrace wall facing road
    if (!B.far) {
      for(const s of [-1,1]) {
        part(put,'stone',-2.6,.1,s*(width*.25+.9),.68,2,width*.5-.12,STONE_PLINTH_DARK);
        bBox(put,-2.6,1.14,s*(width*.25+.9),.78,.14,width*.5-.02,STONE_PLINTH_LIGHT);
        if(!B.low) part(put,'spray',-2.52,1.33,s*2,2,.69,1,0x99a868,0,.47,.2);
      }
      bBox(put,-2.4,.12,0,.66,.32,1.92,STONE_PLINTH_LIGHT);
      bBox(put,-2.9,.035,0,.51,.21,2.05,STONE_PLINTH_DARK);
    }
    // Cottage main body
    shell(put, depth, width, 3.2, 2.8, floors, wall, timber);
    // Plaster gable end walls (true triangular prism!)
    part(put, 'gable', depth * 0.5, eaveH, 0, depth - 0.1, ridgeH, width - 0.1, wall);

    // Steep pitched corrugated green/red tin roof planes with snow-shedding overhang!
    const halfD = depth * 0.5 + 0.65;
    const slopeLen = Math.hypot(halfD, ridgeH);
    const pitch = Math.atan2(ridgeH, halfD);
    // Tie beams and a louvred attic vent in the gable visible on approach.
    const end=-width*.5-.05;
    bBox(put,depth*.5,eaveH,end,depth+.28,.24,.25,timber);
    for(const s of [-1,1]) {
      bBox(put,depth*.5+s*halfD*.5,eaveH+ridgeH*.5-.09,end-.27,slopeLen,.25,.27,timber,-s*B.side*pitch);
      if(!B.far) bBox(put,depth*.5+s*1.6,eaveH+ridgeH*.18,end-.05,.14,ridgeH*.38,.17,timber);
    }
    bBox(put,depth*.5,eaveH+ridgeH*.42,end-.02,1.72,1.56,.16,timber);
    part(put,seed%3?'room':'glass',depth*.5,eaveH+ridgeH*.42,end-.13,1.48,1.31,.12,
      seed%3 ? 0xf5c695:0xa6b7c2);
    for(let j=-1;j<=1;j++)
      bBox(put,depth*.5,eaveH+ridgeH*.42+j*.34,end-.22,1.52,.085,.13,timber);
    bBox(put,depth*.5,eaveH+ridgeH*.42,end-.22,.12,1.42,.13,timber);
    // Front slope (faces road, pitched downward toward road on BOTH sides)
    part(put, 'sheet', depth * 0.5 - halfD * 0.5, eaveH + ridgeH * 0.5, 0, slopeLen, 0.18, width + 0.95, roofCol, B.side * pitch);
    // Rear slope
    part(put, 'sheet', depth * 0.5 + halfD * 0.5, eaveH + ridgeH * 0.5, 0, slopeLen, 0.18, width + 0.95, roofCol, -B.side * pitch);
    // Ridge beam cap
    bBox(put, depth * 0.5, eaveH + ridgeH + 0.08, 0, 0.34, 0.18, width + 1.05, timber);
    // Stone fireplace chimney stack rising past the ridge
    const chZ = (seed % 2 ? 1 : -1) * (width * 0.28);
    bBox(put, depth * 0.55, eaveH + ridgeH * 0.6 + 0.7, chZ, 0.95, ridgeH + 1.4, 0.95, STONE_PLINTH_LIGHT);
    bBox(put, depth * 0.55, eaveH + ridgeH + 1.45, chZ, 1.15, 0.18, 1.15, STONE_PLINTH_DARK);

    if (B.far) return;

    // Tudor / colonial dark cedar corner quoins & half-timber belt beams
    for (const s of [-1, 1]) {
      bBox(put, -0.02, eaveH * 0.5, s * (width * 0.5 - 0.14), 0.24, eaveH, 0.26, timber);
    }
    bBox(put, -0.02, 3.2, 0, 0.22, 0.20, width + 0.12, timber);

    // Covered timber veranda on ground floor
    bBox(put, -1.05, 0.22, 0, 2.2, 0.36, width - 0.3, STONE_PLINTH_LIGHT);
    bBox(put, -1.15, 3.02, 0, 2.5, 0.16, width + 0.2, roofCol, B.side * 0.22);
    for (const s of [-1,1]) {
      for (const pos of [width*.5-.36,.98])
        part(put,'cyl',-2.02,1.62,s*pos,.16,2.66,.16,timber);
      for (const y of [.58,.96])bBox(put,-2.02,y,s*(width*.25+.31),.12,.1,width*.5-1.33,timber);
    }

    // Warm glowing multi-pane cottage windows (so atmospheric in Murree mist/rain!)
    for (let f = 0; f <= floors; f++) {
      const fy = f === 0 ? 1.68 : 3.2 + (f - 1) * 2.8 + 1.48;
      if (fy + 0.8 > eaveH) continue;
      for (let b = -1; b <= 1; b++) {
        if(f===0 && b===0) {
          bBox(put,-.11,1.53,0,.22,2.45,1.41,timber);
          part(put,'room',-.23,1.98,0,.07,1.03,1.07,0xf2b45f);
          bBox(put,-.27,1.97,0,.09,1.08,.078,timber);
        } else drawWindow(put, 0.04, fy, b * (width * 0.28), 1.48, 1.38, timber, timber, seed + f * 3 + b * 2, 0x445463);
      }
    }
    // Front cross-gable dormer window for classic hill-lodge silhouette
    part(put, 'gable', 1.3, eaveH + 0.6, 0, 2.8, 1.85, 2.8, wall, 0, 0, Math.PI / 2);
    // Flush corrugated tin dormer roof slopes overhanging gable face
    bBox(put, 1.24, eaveH + 1.54, -0.78, 3.06, 0.12, 2.52, roofCol, 0, -0.92);
    bBox(put, 1.24, eaveH + 1.54,  0.78, 3.06, 0.12, 2.52, roofCol, 0,  0.92);
    // Glowing dormer window proud of the gable front (-0.10)
    if (B.night > 0.15) {
      bLight(put, -0.14, eaveH + 1.18, 0, 0.14, 0.96, 1.16, 0xffc870);
    } else {
      bBox(put, -0.14, eaveH + 1.18, 0, 0.14, 0.96, 1.16, 0x243038);
    }
    bBox(put, -0.22, eaveH + 1.18, 0, 0.06, 0.96, 0.07, timber);
    bBox(put, -0.22, eaveH + 1.18, 0, 0.06, 0.07, 1.16, timber);
  }

  function upload(attribute, count) {
    // Avoid re-uploading the unused tail of large pools each frame.
    if (attribute.clearUpdateRanges && attribute.addUpdateRange) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,count*attribute.itemSize);
    } else if (attribute.updateRange) {
      attribute.updateRange.offset=0;
      attribute.updateRange.count=count*attribute.itemSize;
    }
    attribute.needsUpdate=true;
  }

  // Plan plots once in route coordinates. One plot fits between neighbouring
  // shop bays, outside the 12.57 m pavement and inside the 37 m survey band.
  const plans=new WeakMap();
  const markets=new Set(['anarkali','walled_city','qissa_khwani','khyber_bazaar','chowk_yadgar','supermarket','jinnah-road','mall-road','boatbasin']);
  const parks=new Set(['margalla','shakarparian','iqbal_park','faisalave']);
  function layout(track,id) {
    const {N,segments}=track, key=track.stage?.id||id, mod=window.NFSTracks[key];
    id=mod.region||id;
    const pack=window.GTInfill?.[key];
    const period=pack?.N===N && pack.start===track.route?.start ? pack.period : null;
    const prev=plans.get(track);
    if(prev && prev.period===period)return prev;
    const sites=new Array(N*2), stops=[], open=new Uint8Array(N*2);
    for(let n=12;n<N-10;n+=6) {
      const zone=mod.zones.find(a=>n/N>=a.startFrac && n/N<a.endFrac)?.id;
      if(!zone || ((zone==='bolan-pass'||zone==='kashmir-point') && n%160<26))continue;
      const rural=track.route?.surveySettled?!track.route.surveySettled[n]:(key==='gwadar' && zone!=='harbour') || (id==='murree' && zone!=='mall-road') || (id==='quetta' && zone!=='jinnah-road');
      for(const side of [-1,1]){
        const idx=n*2+(side>0?1:0), bit=side>0?1:2;
        if(track.route?.layout!=='authentic' && side>0 && ['hanna-lake','clifton','dodarya'].includes(zone))continue;
        if(mod.landmarkPlacements.some(l=>Math.abs(l.frac*N-n)<18 &&
          (!l.side || l.side===side || l.side===(side<0?'left':'right'))))continue;
        const seed=hashSeed(n,side,49);
        const sparse=!!(Number(period?.verge[n/6]) & (side>0?2:1));
        // Keep market streets continuous and soften sparsely settled suburbs.
        // The coarse map is evidence of neighbourhood density, not lot age.
        if(n%12===6) {
          if(!sparse || rural || markets.has(zone) || seed%4===0)continue;
          open[idx]=1;
        }
        let clear=true;
        for(let j=n-3;j<=n+3;j++){
          const seg=segments[j], limit=side>0?seg.clearanceLeft:seg.clearanceRight;
          if((seg.junctionGap&bit) || limit<26 || Math.abs(track.route?.turn[j]||0)>.043){clear=false;break;}
        }
        if(!clear)continue;
        const grade=Math.abs(track.route?.pitch[n]||0);
        let kind;
        if(rural) {
          if(n%12 || seed%3===0)continue;
          kind=id==='murree'?'fern':zone==='urak-valley'?'orchard':'scrub';
        } else if(sparse || parks.has(zone)) {
          kind=seed%3===0 && grade<.065?'bench':'garden';
        } else {
          const roll=seed%12;
          const commercial=markets.has(zone);
          kind=roll<2?'bench':roll<(commercial?5:3)?'papers':
            roll<(commercial?7:4)?'pco':roll<8?'gate':'garden';
          if(grade>.065)kind='garden';
        }
        if(kind==='papers'||kind==='pco'||kind==='bench')stops.push({n,side});
        sites[idx]=kind;
      }
    }
    const plan={N,period,sites,stops,open};
    plans.set(track,plan);
    return plan;
  }

  // All pieces reuse district instance buffers. Only the two local sign faces
  // have new textures. The low tier and distant plots use silhouettes.
  function streetPlot(put,kind,side,y,seed,grade,low,far,sway,lights,id) {
    const x=d=>d*side, close=!far&&!low;
    const box=(d,h,z,w,a,b,col,roll=0)=>put('box',x(d),y+h,z,w,a,b,col,0,roll);
    const dry=id==='quetta', coast=id==='karachi', hill=id==='murree';
    const wood=seed%2?0x754633:0x583829, metal=0x394a44;
    const wall=dry?0xac8054:id==='lahore'?0xab694b:0xc3ad89;
    const green=dry?0xbab46e:coast?0xc4cc78:0x97bd68;
    const pine=hill||kind==='fern';
    const shrub=(d,z,h,tint)=>{
      const base=y-.06-z*Math.tan(grade);
      for(let j=0;j<(close?3:2);j++) put('spray',x(d),base+h*.39,z,
        h*1.64,h,1,tint,seed+j*1.96,sway,j===0?.27:-.19);
    };
    const tree=(d,h)=>{
      put(pine?'stem':'trunk',x(d),y+h*.28,0,.24,h*.66,.24,0x856348,seed);
      const layers=close?5:3;
      for(let j=0;j<layers;j++) {
        const a=j/(layers-1), w=h*(pine?.46-a*.33:.68);
        put(pine?'pine':'spray',x(d+.42*Math.sin(j*2.4)),y+h*(pine?.38+a*.62:.72+.13*a),
          .58*Math.cos(j*2.4),w,pine?w*1.35:h*.64,pine?w:1,
          pine?0x9db49f:j===2&&id==='islamabad'?0xdec5ec:green,seed+j*2.4,sway,pine?.06:.36*Math.cos(j));
      }
    };
    if(kind==='scrub'||kind==='fern'||kind==='orchard') {
      if(kind==='orchard')tree(19,4.4+seed%3);
      if(far)return;
      for(let j=-1;j<=1;j++){
        const d=14.1+(seed+3*j+8)%5;
        if(kind!=='scrub')shrub(d,j*1.37,1.12+.31*Math.cos(seed+j),green);
        else put('tuft',x(d),y-.08-j*Math.tan(grade),j,1.5,.91,1.45,0xd4b276,seed+j,sway);
      }
      return;
    }

    if(kind==='garden'||kind==='gate'||kind==='bench') {
      const h=kind==='gate'?1.82:.68;
      if(kind!=='bench'||seed%2)tree(19+seed%3,5.6+seed%4);
      if(kind==='gate') {
        for(const s of [-1,1]){
          box(15.86,.75,2.6*s,.38,2.13,2.45,wall);
          box(15.8,1.03,s*1.47,.52,2.62,.42,wall);
          if(!far)box(15.8,2.39,s*1.47,.64,.13,.56,0xd5bf97);
        }
        box(15.88,.83,0,.16,1.9,2.78,seed%2?0x326763:wood);
        if(close)for(let j=-4;j<=4;j++)box(15.77,.89,j*.31,.055,1.78,.041,metal);
      } else {
        box(16,h*.5-.22,0,.41,h+.4,7.3,wall);
        if(!far)box(16,h,0,.52,.12,7.52,0xd5c6a6);
      }
      if(!far) {
        shrub(15.07,2.48,1.26,green);
        shrub(15.24,-2.34,1.05,seed%3?green:0xc28972);
      }
      if(kind==='bench' && !far) {
        box(13.89,.48,0,.65,.1,2.48,wood);
        for(const s of [-1,1]) box(13.94,.18,s*.9,.5,.62,.12,metal);
        box(14.19,.82,0,.096,.44,2.45,wood);
        if(close){
          box(14.14,.85,0,.025,.057,2.42,metal);
          for(const s of [-1,1])box(13.89,.65,s*1.16,.67,.064,.064,metal);
        }
      }
      return;
    }

    // Small roadside public call offices and newspaper stands. The outer
    // sign faces approaching traffic, the open counter faces the footpath.
    const phone=kind==='pco', paint=phone?0xd49d36:0x2c7067;
    box(14.92,.02,0,3.76,.29,3.91,0x99846a);
    box(16.24,1.4,0,.2,2.62,3.24,wood);
    box(14.96,.59,0,2.62,.98,3.23,paint);
    for(const s of [-1,1])box(14.94,1.84,s*1.53,2.7,1.68,.12,paint);
    box(14.83,2.77,0,3.52,.18,3.78,0xbab7a1);
    box(14.51,2.37,-1.63,3.11,.84,.1,paint);
    put(phone?'pco':'papers',x(14.51),y+2.38,-1.692,3.02,.75,1,0xffffff,Math.PI);
    if(far)return;
    box(13.54,1.11,0,.86,.11,3.36,wood);
    box(13.34,2.53,0,1.5,.1,3.57,paint,side*.19);
    box(12.62,2.28,0,.075,.24,3.59,paint);
    if(lights>.12)put('light',x(13.92),y+2.5,0,.09,.08,2.1,0xffdfad);
    if(!close)return;
    for(let j=-3;j<=3;j+=2)box(12.57,2.28,j*.45,.06,.24,.44,0xead5a6);
    if(phone) {
      for(let i=-1;i<=1;i++){
        box(13.66,1.24,i,.32,.17,.42,0x252824);
        box(13.67,1.36,i,.12,.09,.52,0x181a17);
        if(i<1)box(13.89,1.61,i+.5,1.46,.98,.08,wood);
      }
    } else {
      for(let j=-2;j<=2;j++){
        box(13.5,1.24,j*.54,.54,.17,.46,j%2?0xeee0c7:0xe2cead);
        box(13.21,1.27,j*.54,.05,.035,.42,metal);
        box(13.51,1.66,j*.54,.15,.55,.46,j%2?0xc75932:0x317a90);
      }
    }
  }

  // The crossing mesh ends at 47.6 m. Return its shoulders into the
  // verge and give the closed street an actual destination instead of
  // leaving an asphalt slab projecting over the terrain skirt.
  function branchEnd(put,id,side,y,seed,grade,rural,low,far,edge){
    const dry=id==='quetta',hill=id==='murree',park=id==='islamabad';
    const sand=dry?0xb3916a:park?0x99977c:0xb4977e;
    const frame=hill?0x644739:park?0x335443:0x35484a;
    const wall=id==='lahore'||id==='peshawar'?'brick':'stone';
    const floor=z=>y-z*Math.tan(grade);
    const box=(d,z,h,w,l,b,col)=>put('box',side*d,floor(z)+h,z,w,b,l,col,0,0,grade);
    // The old kerb gap was 26 m across, twice the side-road width.
    // Support the ends of the paving on both sides without coplanar tops.
    for(const sign of [-1,1]){
      put(rural?'verge':'earth',side*10.65,floor(sign*10)-.58,sign*10,5.45,1.14,6.4,
        rural?0xc8ce9f:0xbba890,0,0,grade);
      box(8.28,sign*10,.057,.38,6.36,.17,0xa39479);
    }
    if(edge<46 || Math.abs(grade)>.065)return;
    // Sunken foundation under the gate and lip of the branch.
    box(45.15,0,-2.52,5.15,14.6,4.96,0x837760);
    const width=rural?5.2:6.4;
    put(wall,side*46.5,y+.83,0,.62,2.12,14.5,sand,0,0,grade);
    box(46.5,0,1.95,.85,14.7,.18,0xd5c6a8);
    put('sheet',side*46.05,y+1.21,0,.24,2.46,width,frame,0,0,grade);
    for(const a of [-1,1]){
      box(46.1,a*width*.52,1.33,.73,.61,2.94,sand);
      box(46.1,a*width*.52,2.83,.86,.77,.18,0xd8cbae);
      box(45.9,a*.084,1.19,.09,.08,2.34,0x212824);
      const z=8.7*a,h=(hill?8:dry?4.7:6)+seed%3;
      put(hill?'stem':'trunk',side*42,floor(z)+h*.33,z,.24,h*.78,.24,0x69543e,seed);
      for(let j=0;j<4;j++) {
        const w=h*(hill?.51-j*.10:.73);
        put(hill?'pine':'spray',side*42,floor(z)+h*(hill?.4+j*.19:.8),z,
          w,hill?w*1.3:h*.69,hill?w:1,dry?0xc9bc88:hill?0x9faeaa:0xb8cd90,seed+j*2.39,.12);
      }
    }
    // A shaded bus stop on the opposite corner from the shop row.
    if(far || edge<48)return;
    const z=-9.6,roof=[0x2d6158,0x9c4531,0x3d5665][seed%3];
    box(21,z,.02,6.8,2.98,.32,0xaa9c82);
    for(const s of [-1,1]){
      box(21+s*2.47,z-.75,1.53,.14,.15,2.85,frame);
      box(21+s*1.47,z-.2,.41,.16,.68,.49,frame);
    }
    box(21,z-.2,.69,4.32,.56,.13,0x734a31);
    box(21,z-.52,1.08,4.32,.12,.52,0x81573b);
    put('sheet',side*21,floor(z)+2.98,z,5.93,.16,2.63,roof,0,0,grade+.09);
    box(21,z+1.24,2.75,5.92,.13,.32,0xe1d8b9);
    if(!low){
      box(21,z-.88,1.95,4.82,.11,1.16,frame);
      put('shop'+(seed%SHOPS.length),side*21,floor(z-.88)+1.95,z-.8,4.3,.94,1,0xfff0d5,0,0,grade);
      box(24.89,z,.63,.77,.76,1.13,0x416355);
      box(24.89,z,1.23,.86,.84,.13,frame);
    }
  }

  // Wrap a market row around the far corner of a closed side street.
  // The crossing kerb ends at 6.85 m and the mapped second row begins
  // at 37 m. Leave both limits clear, including the awnings and parapets.
  function cornerShops(put,id,side,y,seed,grade,night,low,far) {
    const civic=id==='islamabad', timber=id==='peshawar'||id==='murree';
    const finish=timber||id==='lahore'?'brick':'stone';
    const wall=civic ? ISB_MODERN_WALLS[seed&3] : id==='karachi' ? KARACHI_SADDAR_WALLS[seed&3] :
      id==='lahore' ? LAHORE_BRICK_WALLS[seed&3] : timber ? PESHAWAR_WALLS[seed&3] : QUETTA_WALLS[seed&3];
    const trim=timber ? TRIM_DARK_WOOD : civic?0x405466:CREAM_TRIM;
    const x=side*30.65, z=10.43, floor=y-.09-10*Math.tan(grade);
    const levels=civic ? 2+(seed&1) : (seed>>3)%3;
    const top=floor+3.65+levels*2.94;
    // Both pavements follow the pitch of the crossing.
    for(const edge of [-1,1])
      put('paving',side*23.9,y-.16-edge*8.8*Math.tan(grade),edge*8.8,25.8,.62,3.97,0xc4b6a7,0,0,grade);
    // A planted compound opposite the shops on Lahore's two-sided
    // crossings. Avoid two mirrored rows of identical display windows.
    if(id==='lahore' && side>0) {
      const gate=x-4.7;
      put('brick',x+.52,floor+1.04,z,9.48,2.51,.46,wall);
      put('box',x+.52,floor+2.33,z,9.71,.21,.61,trim);
      put('box',gate-1.27,floor+1.27,z,3.12,2.59,.2,0x334438);
      for(const dx of [-3.06,.49,9.96]) {
        put('brick',gate+dx,floor+1.37,z,.65,3.09,.8,wall);
        put('box',gate+dx,floor+2.98,z,.85,.18,1,trim);
      }
      put('lattice',gate-1.27,floor+1.5,z-.13,3,1.94,1,0xa78b60,Math.PI);
      for(const k of [-1,1]) {
        const tx=x+k*3.25,h=k>0?5.72:4.27;
        put('trunk',tx,floor+h*.5,z+2,.21,h,.21,0x79523b);
        for(let i=0;i<(far||low?3:6);i++)
          put('spray',tx+1.13*Math.sin(i*2.4),floor+h+.78*Math.cos(i*2.33),
            z+2.4+1.11*Math.cos(i*2.4),4.51,4.4,1,i%2?0x99b577:0xd2e1a7,seed+i*2.39,.19,.31);
      }
      return;
    }
    put(finish,x,(floor+top)*.5-.35,z+1.83,10.9,top-floor+.7,3.66,wall);
    put('box',x,top+.04,z+1.62,11.26,.32,4.39,trim);
    for(let f=0;f<levels;f++) {
      const sill=floor+3.65+2.94*f;
      put('box',x,sill,z-.2,11.05,.2,.58,trim);
      for(let j=-1;j<=1;j++) {
        const ix=hashSeed(seed,side,11*f+j), lit=night>.16 && ix%9<night*7;
        put(lit?'room':'glass',x+j*3.51,sill+1.47,z-.08,2.14,1.77,.12,
          lit?WINDOW_WARM[ix&3]:GLASS_DAY[ix&3]);
        if(!far && !low) put('reveal',x+j*3.51,sill+1.47,z-.1,2.14,1.77,1.53,trim,Math.PI);
      }
    }
    const cloth=civic ? 0x364f56:ANARKALI_AWNINGS[seed%5];
    for(let j=-1;j<=1;j++) {
      const bx=x+j*3.55, closed=(j+seed)%4===0;
      put(civic?'glass':closed?'sheet':'display',bx,floor+1.51,z-.09,3.24,2.73,.16,
        civic?GLASS_DAY[(seed+j)&3]:closed?0x808d91:0xe3d1a7);
      put('box',bx,floor+2.91,z-.71,3.5,.13,1.54,j===0?0xdbbd82:cloth,0,0,-.19);
    }
    put('box',x,floor+3.41,z-.15,10.98,.78,.41,trim);
    if(!civic)put('shop'+seed%SHOPS.length,x,floor+3.41,z-.39,3.32,.71,1,0xfff4da,Math.PI);
    if(far || low)return;
    for(let k=0;k<4;k++)put('box',x-5.31+k*3.54,floor+1.56,z-.35,.23,3.07,.56,trim);
    if(levels && seed%2) put('cyl',x+2.1,top+.93,z+2.19,1.76,1.71,1.76,TANK_COLORS[seed%4]);
    put('shade',x,y+.17-9.44*Math.tan(grade),9.44,15.28,1,4.11,0xffffff,0,0,grade);
  }

  function update(T, scene, race, path, behind, base, tier, night, project, smashed, frustum, eye) {
    if (!scenes.has(scene)) scenes.set(scene, build(T, scene));
    const { pools, put, frame, face, seenCities, localBoards, installBenchmark } = scenes.get(scene);
    installBenchmark(race.stage.id);
    scenes.get(scene).setView(frustum,tier!=='low');
    for (const m of Object.values(pools)) m.count = 0;

    const id = race.stage.region||race.stage.id;
    const lots=layout(race.track,id);
    B.authRegion=!!race.stage.region&&race.track.route?.layout==='authentic';
    localBoards(B.authRegion?race.stage.id:id);
    B.city=id;
    for(let j=0;j<3;j++) pools['board'+j].material.emissiveIntensity=.12+.84*night;
    const profile = profiles[id];
    const [, , , wall, trim, accent] = profile;
    if (!seenCities[id] && !window.GTGeoSignage) {
      for (let j = 0; j < 3; j++) {
        face(id + j, profile[j], '↑   ' + race.stage.city.toUpperCase() + '   •   0' + (j + 1), '#07543e');
      }
      seenCities[id] = true;
    }

    const { xs, ys, zs, yaws } = path;
    const N = race.track.N;
    const low = tier === 'low';
    const alpine=race.stage.id==='hunza';
    const surveyedShoulder=alpine&&race.track.route?.layout==='authentic';
    const surveyGround=surveyedShoulder?window.GTTerrain?.surface?.(scene,race.track.route):null;
    const dryCoast=race.stage.id==='gwadar'&&race.track.route?.layout==='authentic';
    const coast = id === 'karachi';
    const hill = id === 'murree';
    const dry = id === 'quetta';
    const box = (x, y, z, w, h, d, c, yaw, roll, pitch) => put('box', x, y, z, w, h, d, c, yaw, roll, pitch);
    const mod = window.NFSTracks[race.stage.id];
    // At Murree's existing rain density, by 86 segments (~206 metres)
    // the fog transmits less than 0.4% of the original surface contrast.
    // Keep nearby detail and the terrain silhouette untouched.
    const limit = low ? 72 : hill && tier==='med' ? 86 : 118;
    const wet = Math.min(1, race.fx?.rain || 0);
    const lights = Math.min(1,night * 1.7 + wet * .42);
    const time=race.time || 0;
    const hasTreeModels=!!window.NFSEnvModels?.hasFoliage?.(id);
    const daylight=1-night*.75;
    const basin=coast?'sea':'lake';
    const river=pools[basin]?.material;
    const route=race.track.route;
    const boardPlan=window.GTGeoSignage?.roadBoards?.(race.stage.id,route?.layout,N,route?.step);
    const boardPadding=Math.ceil(14/(route?.step||2.4));
    const yaw=(route?.heading[base] || 0)+yaws[behind], c=Math.cos(yaw), s=Math.sin(yaw);
    scenes.get(scene).setSurfaces(id,route,base,c,s,xs[behind],zs[behind],ys[behind]);
    if (river && route && (coast || dry)) {
      river.uniforms.uWaveBasis.value.set(c,s,
        -route.east[base]-c*xs[behind]+s*zs[behind],
        route.north[base]-s*xs[behind]-c*zs[behind]);
      const sun=scene.children.find(light=>light.isDirectionalLight);
      river.userData.update(time,{night,sunDir:sun?.position,sunColor:sun?.color,
        horizonColor:scene.fog?.color,fogColor:scene.fog?.color,fogDensity:scene.fog?.density});
    }
    pools.glass.material.envMapIntensity=.88*daylight;
    pools.bow.material.envMapIntensity=1.11*daylight;
    if(pools.room.material.userData.depthMix) {
      pools.glass.material.userData.depthMix.value=low?0:1;
      pools.room.material.userData.depthMix.value=low?0:1;
      pools.display.material.userData.depthMix.value=low?0:1;
    }
    pools.paving.material.roughness=.86-wet*.54;
    pools.paving.material.color.setScalar(1-.34*wet);
    pools.sheet.material.roughness=.52-wet*.22;
    for (const wall of [pools.stone.material,pools.brick.material,pools.plaster.material]) {
      wall.roughness=.89-wet*.19;
      if (wall.userData.rain) wall.userData.rain.value=wet;
    }
    pools.spray.material.emissive.setRGB(.024*daylight,.038*daylight,.009*daylight);
    pools.pine.material.emissive.setRGB(.012*daylight,.027*daylight,.017*daylight);
    pools.spill.material.opacity = .42 * lights;

    B.night = night;
    B.low = low;

    // Join the two offset road normals. The inside curb contracts on bends
    // while the outside stretches. A small overlap covers the mitred edges.
    let stepX, stepZ, rise, midY, sinTurn, cosTurn;
    function strip(key, x, height, w, h, color) {
      const dx = stepX + x * (cosTurn - 1);
      const dz = stepZ - x * sinTurn;
      const length = Math.hypot(dx, dz);
      const pitch = -Math.atan2(rise, length);
      const overlap = .008 + w * Math.abs(sinTurn) * .55;
      put(key, x + dx * .5, midY + height, dz * .5, w, h,
        Math.hypot(length, rise) + overlap, color, Math.atan2(dx, dz), 0, pitch);
    }
    const segments = race.track.segments;
    for (let k = -Math.min(behind,24); k < limit && k + behind + 1 < xs.length; k++) {
      const i = k + behind;
      const n = (base + k + N) % N;
      const f = n / N;
      const bench=window.GTBenchmark?.active(id,n)&&!!pools.benchTurf;
      const benchFrame={x:xs[i],z:zs[i],yaw:yaws[i]};
      const bt=(x,y,z,h,seed,w=1,kind='broad')=>window.GTBenchmark.tree(put,eye,benchFrame,x,y,z,h,seed,w,kind);
      frame(xs[i], zs[i], yaws[i]);
      const cx = 0, y = ys[i], z = 0;
      const bend = segments[n].curve;
      const junction = segments[n].junctionGap;
      const zone = mod.zones.find(a => f >= a.startFrac && f < a.endFrac)?.id;
      const rockShelf=(x,y,z,w,h,d,col,yaw=0,roll=0,pitch=0)=>{
        if(window.GTRouteGeometry?.footprintClear(route,n,x,z,w+h*.08,d+h*Math.abs(Math.sin(pitch)),yaw)!==false)put('shelf',x,y,z,w,h,d,col,yaw,roll,pitch);
      };
      const rural = route?.surveySettled?!route.surveySettled[n]:((race.stage.id==='gwadar' && zone!=='harbour') || (hill && zone !== 'mall-road') || (dry && zone !== 'jinnah-road') ||
        zone === 'margalla' || zone === 'shakarparian' || zone === 'iqbal_park');
      const sea = race.track.route?.layout!=='authentic' && ['clifton','dodarya','hanna-lake'].includes(zone);
      const vista = mod.landmarkPlacements?.find(l => Math.abs(l.frac * N - n) < 15);
      const far = k > (low ? 32 : tier==='med' ? 41 : 50);
      const vx = xs[i+1] - xs[i], vz = zs[i+1] - zs[i];
      const c = Math.cos(yaws[i]), s = Math.sin(yaws[i]);
      stepX = vx * c - vz * s;
      stepZ = vx * s + vz * c;
      rise = ys[i+1] - y;
      midY = y + rise * .5;
      sinTurn = Math.sin(yaws[i+1] - yaws[i]);
      cosTurn = Math.cos(yaws[i+1] - yaws[i]);
      const grade = -Math.atan2(rise, Math.hypot(vx, vz));

      if (!junction && lights > .04 && n && n%14 === 0 && !(low && n%28) && !smashed?.has('LAMP_'+n)) {
        const side = n%28 ? 1 : -1;
        const hue = hill || id==='islamabad' ? 0x9eceff : 0xffac51;
        put('spill',side*5.6,y+.038,z,7.8,1,13,hue,0,0,grade);
        put('spill',side*9.9,y+.17,z,5.2,1,8,hue,0,0,grade);
        if(wet>.2) {
          for(let j=0;j<3;j++) put('spill',side*(5.8+j*.23),y+.046+Math.tan(grade)*4,z-4,
            .33,1,(15-j*2)*wet,hue,0,0,grade);
        }
      }
      // Snow/rock protection galleries (Bolan Pass & Kashmir Point)
      const gallery = (zone === 'bolan-pass' || zone === 'kashmir-point') && n % 160 < 25;
      if (gallery && !junction) {
        strip('box', 0, 7.65, 26, 1.1, wall);
        strip('box', 12, 3.5, 1, 7.3, trim);
        if (n % 4 === 0) {
          box(cx - 11.9, y + 3.55, z, 0.91, 7.3, 1.04, wall);
          box(cx, y + 6.92, z, 24, 0.44, 0.91, trim);
          for (const b of [-1, 1]) put('light', cx + b * 4, y + 6.64, z, 2.25, 0.14, 0.33, 0xffd889);
        }
      }

      // Footbridge with a clear 5.9 m envelope, open trusses and
      // two stair flights landing on opposite pavements. Avoid junctions.
      if (!junction && !vista && (zone === 'bluearea' || zone === 'shahrah' || zone === 'gulberg' || zone === 'jamrud_karkhano') &&
          n%180===48 && Math.abs(bend)<.8 && !segments[(n+4)%N].junctionGap && !segments[(n+N-4)%N].junctionGap &&
          segments[n].clearanceLeft>17 && segments[n].clearanceRight>17) {
        const steel=0x3c5255, rail=0xbacabf, stone=0x9d9688;
        box(0,y+6.35,0,28,.34,3.8,0xaca79a);
        box(0,y+9.34,0,28,.16,4.15,steel);
        for(const b of [-1,1]) {
          const col=b*11.93, edge=b*1.79;
          box(col,y+3,0,.91,6,2.7,stone);
          box(col,y+5.91,0,2.38,.56,3.62,stone);
          box(col,y+.52,0,1.48,1.04,3.16,0x68635d);
          box(0,y+6.12,edge,28,.47,.25,steel);
          box(0,y+6.33,edge,28,.08,.32,rail);
          box(0,y+7.63,edge,b>0?21:28,.082,.1,rail);
          for(let a=-4;a<=4;a++) {
            const x=a*3.25;
            box(x,y+7.86,edge,.13,2.87,.13,steel);
            if(a<4 && (b<0||Math.abs(a+.5)<3)) box(x+1.625,y+7.87,edge,4.14,.112,.112,steel,0,a%2?.68:-.68);
            if (a%2===0) put('light',x,y+5.87,edge,.77,.06,.14,0xffdaa1);
          }
          if(!low&&!far) for(let a=-24;a<=24;a++) if(b<0||Math.abs(a)<19)box(a*.553,y+7.07,edge,.052,1.07,.052,rail);
          // Upper flight descends away from the bridge. The lower flight
          // returns parallel to it, alongside the pier.
          for (const lower of [0,1]) {
            const x=col+b*(lower?-1.02:.61);
            const sign=lower?-1:1;
            const level=y+(lower?1.735:4.925);
            const pitch=sign*Math.atan2(3.19,5.58);
            box(x,level-.18,4.64,1.48,.26,6.43,stone,0,0,pitch);
            for(const side of [-1,1]) {
              box(x+side*.734,level+1.01,4.64,.062,.073,6.43,steel,0,0,pitch);
            }
            if(!low&&!far) for(let j=0;j<18;j++) {
              const atZ=4.64+sign*(j-8.5)*.31, atY=level+(8.5-j)*3.19/18;
              box(x,atY-.058,atZ,1.47,.17,.34,0x8a8074);
              if(j%3===0)for(const side of [-1,1])box(x+side*.734,atY+.51,atZ,.061,1.06,.061,steel);
            }
          }
          box(col-b*.21,y+3.16,8.09,3.21,.34,1.52,stone);
          box(col-b*.21,y+1.56,8.28,.56,3.1,.69,stone);
          box(col-b*.21,y+4.33,8.74,3.21,.082,.1,steel);
          for(let j=-2;j<=2;j++)box(col-b*.21+j*.741,y+3.83,8.74,.072,1.04,.072,steel);
        }
      }

      for (const side of [-1, 1]) {
        const junction = segments[n].junctionGap & (side>0 ? 1 : 2);
        const water = sea && side === 1;
        const reserved = vista && (!vista.side || (vista.side==='left' ? -1 : vista.side==='right' ? 1 : vista.side)===side);
        const seed = hashSeed(n, side, 0);
        const at = d => cx + side * d;
        const clearance = (side > 0 ? segments[n].clearanceLeft : segments[n].clearanceRight) ?? Infinity;
        if (clearance < 8) continue;

        // Continuous raised paving (7.97..12.57m), drainage curb, and outer earth/water slab
        if (!junction && clearance >= 12.6) {
          const planted=rural && !dry;
          strip(planted?'verge':rural?'earth':'paving',side*10.27,-.19,4.6,.66,
            planted?(bench?(hill?0xa3b39d:0x97a386):hill?0xe9efcd:0xdae8c5):rural?0xe9dfce:0xc4b6a7);
          if(bench&&rural&&!water){
            // Muted aged concrete curb, patches of compacted earth at the
            // foot of the planted strip; no new collision geometry.
            strip('earth',side*8.52,-.015,.84,.09,0xbcb1a0);
            strip('stone',side*8.09,.085,.25,.17,seed%3===0?0xaaa397:0xc1b8aa);
          }else strip('box', side * 8.12, .09, .28, .20, n % 2 ? 0x393732 : 0xe6c987);
        }
        // Keep the beach and verge off the next carriageway at switchbacks.
        // A strip that crosses the inside radius would fold back on itself.
        const radius = side*sinTurn > 0 ? stepZ/(side*sinTurn) : Infinity;
        const edge = Math.min(clearance, radius*.94, water ? (coast ? 105 : alpine ? 65 : 90) : 49);
        if(surveyedShoulder&&edge>12){
          // The surveyed Hunza cut is the outer land surface. A flat 38m
          // road-relative fill above the downhill DEM forms a floating plate.
          // Retain only the structural shoulder beneath the paved verge and
          // guardrail; seat its bottom in the actual ground at both ends.
          const bank=Math.min(edge,14.5),inner=8.0,top=-.08;
          let lowest=-2.7;
          if(surveyGround){
            const next=(n+1)%N,r=route;
            for(const f of [0,.5,1]){
              const heading=r.heading[n]+r.turn[n]*f;
              const e=r.east[n]+(r.east[next]-r.east[n])*f;
              const north=r.north[n]+(r.north[next]-r.north[n])*f;
              const elev=r.elevation[n]+(r.elevation[next]-r.elevation[n])*f;
              for(const d of [inner,(inner+bank)*.5,bank]){
                const g=surveyGround(-e+Math.cos(heading)*side*d,north+Math.sin(heading)*side*d);
                if(g&&!g.water)lowest=Math.min(lowest,g.y-elev);
              }
            }
          }
          const depth=top-lowest+.35;
          strip('earth',side*(inner+bank)*.5,top-depth*.5,bank-inner,depth,dry?0xffcfac:0xcbe0b6);
        } else if (edge > 12 && water && coast) {
          const beach = Math.min(32, edge);
          strip('verge', side*(12+beach)*.5, -.96, beach-12, 2, 0xffe4bd);
          if (edge > 31) strip(river?basin:'box', side*(31+edge)*.5,river?-.29:-1.29,edge-31,2,0x14384e);
        } else if (edge > 12) {
          const start = water ? 12 : 11;
          strip(water ? (river ? basin : 'box') : rural ? 'verge' : 'earth', side*(edge+start)*.5,water&&river?-.21:-1.08,edge-start,2,
            water ? 0x14384e : rural ? (bench&&!dry?(seed%4?0x8d9e83:0x9eaa8d):dry?0xffcfac:0xcbe0b6) : 0xcebfaf);
        }
        if (junction && (segments[n].junction & (side>0?1:2)) && !reserved && !water)
          branchEnd(put,id,side,y,seed,grade,rural,low,far,edge);
        if (junction && (segments[n].junction & (side>0?1:2)) && !reserved && !water && !rural &&
            clearance>40 && radius>90 && Math.abs(grade)<.031 && Math.abs(sinTurn)<.008)
          cornerShops(put,id,side,y,seed,grade,night,low,far);
        if (junction || clearance < 12.6) continue;

        const plot=n*2+(side>0?1:0);
        const site=lots.sites[plot];
        if (site && edge>23 && radius>26 && k<(low?32:70))
          streetPlot(put,site,side,y,seed,grade,low,far,.022*Math.sin(time*1.4+seed),lights,id);

        // Coastal promenade railing or rural guardrail
        if (water || rural) {
          // At Hanna Lake and Clifton, let the path open onto the deck
          // between two of the existing railing posts.
          const deck=water && n%36===3 && !vista && edge>25 && radius>50 &&
            Math.abs(grade)<.052 && !segments[(n+1)%N].junctionGap && !segments[(n+N-1)%N].junctionGap;
          if(!deck) strip('box', side * 11.8, .94, .16, .18, water ? 0xe3e2cc : 0xb7b7a8);
          box(at(11.8), y + 0.55, z, 0.17, 1.02, 0.17, 0x3e4445);
          if(deck) {
            const top=y+(dry ? .76:.34), centre=1.2;
            const roof=dry ? (seed%2?0x27898e:0x8b3930) : (seed%2?0xd18133:0x317988);
            const wood=0x674533;
            box(15.9,top-.21,centre,6.2,.38,4.78,wood);
            for(let s=0;s<3;s++) {
              const h=(top-y-.13)*(s+1)/3;
              box(11.98+s*.34,y+.09+h*.5,centre,.36,h+.06,2,0xbb9c72);
            }
            if(!low&&!far) for(let j=0;j<19;j++)
              box(15.91,top,centre+(j-9)*.25,6.23,.08,.238,(seed+j)%3?0xa17653:0x986644);
            for(const s of [-1,1]) {
              for(const x of [13.13,16.63,18.8]) {
                box(x,top-.74,centre+s*2.17,.24,1.85,.24,wood);
                box(x,top+.53,centre+s*2.17,.12,1.12,.12,wood);
              }
              box(15.92,top+1.04,centre+s*2.17,6.02,.11,.15,0xb7996d);
              box(14.99,top+.49,centre+s*1.36,2.43,.12,.49,wood);
              for(const x of [13.74,16.32]) {
                box(x,top+1.38,centre+s*1.61,.117,2.78,.117,wood);
                box(x,top+.25,centre+s*1.36,.15,.48,.45,wood);
              }
            }
            box(18.8,top+1.04,centre,.14,.12,4.36,0xb7996d);
            box(14.97,top+2.71,centre,3.55,.11,.12,wood);
            put('canopy',14.97,top+2.75,centre,3.65,1.36,4.43,roof);
            if(lights>.12){
              put('light',15,top+2.59,centre,1.56,.095,.15,0xffd88d);
              put('spill',15,top+.056,centre,4.12,1,3.47,0xe8ae53);
            }
          }
        }

        // Curve chevrons & road edge cat's-eye studs
        if (n % 7 === 0 && Math.abs(bend) > 1.7 && side === Math.sign(bend)) {
          box(at(8.73), y + 0.84, z, 0.09, 1.6, 0.09, 0x44433e);
          box(at(8.73), y + 1.58, z, 1.12, 1.04, 0.09, 0x191c24);
          for (const h of [-1, 1]) put('light', at(8.73), y + 1.58 + h * 0.19, z - 0.062, 0.61, 0.17, 0.04, 0xffc32e, 0, h * side * 0.73);
        }
        if (n % 6 === 0 && k > 0) put('light', at(7.44), y + 0.036, z, 0.11, 0.04, 0.19, 0xffc958);

        // Overhead/side highway district signs
        if (side === -1 && (boardPlan?boardPlan.has(n):n%48===18)) {
          const mapped=window.GTGeoSignage?.get(race.stage.id,route?.layout,n,N);
          const label=mapped?'map|'+id+'|'+mapped.primary+'|'+mapped.secondary:id+Math.floor(f*3);
          if(mapped&&!pools[label])face(label,mapped.primary.toUpperCase(),mapped.secondary.toUpperCase(),'#07543e');
          box(at(9), y + 2.3, z, 0.15, 4.6, 0.15, 0x40484b);
          box(at(8.1), y + 4.35, z, 5.64, 1.49, 0.18, 0x253c42);
          put(label, at(8.1), y + 4.35, z - 0.11, 5.5, 1.38, 1, 0xffffff, Math.PI);
        }

        // Stagger the avenue around signposts, corners and shop entrances.
        const offset = n + (side > 0 ? 3 : 0);
        // Keep palms on the promenade. Inland, mix them with broader,
        // staggered shade trees clear of the signs and racing surface.
        const avenue=coast && !dryCoast && !water && zone!=='clifton' && zone!=='dodarya';
        const spacing = dryCoast ? 31 : avenue ? 7 : !hasTreeModels ? 8 : coast ? 10 : hill ? 9 : 11;
        let nearBoard=!boardPlan&&n%48===18;
        if(side===-1&&boardPlan)for(let a=-boardPadding;a<=boardPadding&&!nearBoard;a++)nearBoard=boardPlan.has((n+N+a)%N);
        const treeSlot = !gallery && !reserved && n % 14 !== 0 && !nearBoard &&
          (bench&&rural ? (offset%11===2&&seed%7!==1 || offset%17===5&&seed%5<=1) : offset%spacing===2);
        const gust=(race.fx?.gust||0)*.35+wet*.43;
        const sway = (.021+gust*.025)*Math.sin(time*1.63+n*.19)+.014*Math.sin(time*2.62+seed*.37);
        if (treeSlot) {
          const spreading=avenue && seed%5!==0;
          const x=at(spreading?9.84+(seed%5)*.16:9.19+(seed%11)*.069);
          const h=(spreading?6.23:hill?5.12:4.13)+(seed%29)*(hill?.167:.118);
          put('shade',x+sway*h*.52,y+.155,z,Math.min(5.4,h*.8),1,
            Math.min(7,h*(.78+night*.18)),0xffffff,0,0,grade);
          if(!far) put('shade',x,y+(rural?.167:.192),z,1.47,1,1.95,0xffffff,0,0,grade);
          if (!rural) {
            box(x,y+.155,z,.95,.045,1.6,0x594937);
            for (const s of [-1,1]) box(x+s*.495,y+.2,z,.096,.105,1.72,0xbeb2a0);
          }
          if (!low&&!far) for(let j=-1;j<=1;j+=2) {
            const pos=j*(rural?.62:.46), scale=rural?.96:.56;
            put('tuft',x+.115*j,y+.176-pos*Math.tan(grade),z+pos,scale,.54+.24*Math.sin(seed+j),scale,
              dry?0xbc995d:hill?0x819150:0x92ae51,seed*3+j,sway);
          }
          const kind=coast&&!spreading?'palm':hill?'pine':dry?'dry':id==='peshawar'&&seed%4===1?'dry':'broad';
          const dx=bench?1.35*((seed%13)/12-.5):0,along=(seed%11-5)*.14;
          const speciesH=h*(kind==='palm'?1.23:kind==='pine'?1.48:kind==='dry'?.84:.94+.12*Math.sin(seed));
          const replaced=bench&&bt(x+side*dx,y+.13,along,speciesH,seed,.88+(seed%13)*.027,kind);
          if(replaced){} else if (coast && !spreading) {
            const lean=.024+.089*Math.sin(seed), stemH=h*1.23;
            const tip=x-side*stemH*Math.sin(lean), top=y+stemH*Math.cos(lean);
            put('palmStem',x,y,z,.96,stemH,.96,0xfff1db,0,side*lean);
            const palms=[0x557839,0x869e42,0x43693a,0x748e40];
            // Older fronds curl down. Fresh leaves and short spears point up.
            for(let a=0;a<(far||low?12:19);a++) {
              const layer=a%3, tilt=layer===2?.54:layer===1?.12:-.19;
              const scale=(layer===2?.71:.97)*(.95+.10*Math.cos(seed+a));
              const wave=sway*(1.19-.25*layer)+.011*Math.sin(time*2.6+a);
              put('leaf',tip,top,z,scale,scale,scale,palms[(a+seed)%4],
                a*2.4+seed,tilt+.18*Math.sin(seed+a*5)+wave,.17*Math.cos(a+seed));
            }
            if (!low&&!far) for(let a=0;a<4;a++){
              const angle=seed+a*1.58, s=.31+.09*Math.cos(seed+a);
              put('leaf',tip,top-.13,z,s,s*1.34,s,0x9e813f,angle,-1.03+sway);
              put('cyl',tip+.29*Math.cos(angle),top-.22,z+.29*Math.sin(angle),.18,.41,.18,
                a%2?0xb1853d:0x88602b,angle,-.31);
            }
          } else if (hill) {
            const tall=1.44+.37*(seed%7)/6, tiers=low||far?7:10;
            put('stem',x,y+h*tall*.5,z,.218,h*tall,.218,0x80654d);
            for(let a=0;a<tiers;a++) {
              const t=a/(tiers-1), w=(.31-.248*t)*h*(.98+.19*Math.cos(seed*7+a*2.9));
              const tier=tall*(.32+t*.67+.03*Math.sin(seed+a*4));
              put('pine',x,y+h*tier,z,w,w*(.96+.41*t**3+.13*Math.sin(seed+a)),w,
                t<.3?0x83988b:t>.75?0xc2cab2:0xafb5a6,seed+a*2.31,
                sway*(a+1)*.21+.123*Math.cos(seed+a*2.18),.126*Math.sin(seed+a));
            }
          } else {
            // Visible forks and uneven crowns break up the avenue silhouette.
            const spread=(spreading?1.1:dry?.86:id==='islamabad'?1.15:id==='lahore'?1.09:1)*(.91+(seed%11)*.022);
            put('trunk',x,y+h*.31,z,.205,h*.62,.205,0x816247,seed);
            if(!low&&!far) for(let a=0;a<4;a++) {
              const angle=seed+a*2.38, tilt=.62+.071*a, len=h*.33*spread, d=.5*len*Math.sin(tilt);
              put('trunk', x+Math.cos(angle)*d, y+h*(.414+.034*a)+len*.5*Math.cos(tilt), z-Math.sin(angle)*d,
                .096,len,.096,0x82674e,angle,-tilt);
            }
            for(let a=0;a<(far||low?6:12);a++) {
              const angle=a*2.4+seed, r=a<3 ? .35 : h*spread*(.245+.095*Math.cos(a*7.71+seed));
              const size=h*spread*(a<3 ? .70 : .59)*(1+.16*Math.sin(a*2.62));
              const hue=dry ? (a%3 ? 0xf2d68a:0xe1c985) : spreading && a>2 && a%4===0 ? 0xf0ba66 : a<3?0xf9f9ee:a%3?0xe1e1d7:0xbdc5ad;
              // Sodium light grazes lower roadside leaves at dusk.
              if(spreading && lights>.3 && !far && a===0) {
                put('spill',x,y+.17,z,4.1,1,5.8,0xf9be71,0,0,grade);
              }
              put('spray',x+Math.sin(angle)*r,y+h*((a<3 ? .80 : .70)+.084*Math.sin(a+seed)),z+Math.cos(angle)*r,
                size,size*(a<3?1:.87),1,hue,angle,(a%3-1)*.33+sway,a<3 ? .75+.40*Math.sin(seed+a) : .95+.31*Math.sin(a*2.1+seed));
            }
          }
        }

        // Irregular shelves in the gap between the pavement and mountain mesh.
        // Never lay rocks in city parks, on the beach or across a switchback.
        const lodgeSite=hill && offset%18===0 && (zone==='sunny-bank'||seed%2===0);
        const compoundSite=dry && ((zone==='urak-valley' && offset%18===0) ||
          (zone==='koh-e-murdar' && offset%24===0));
        if (rural && !water && !lodgeSite && !compoundSite && clearance>38 && radius>44 && offset%6===0) {
          if ((hill || dry) && race.track.route?.layout!=='authentic') {
            const h = (dry ? 3.1 : 2.4) + (seed%10)*.54;
            rockShelf(at(26),y-.27,z,8+seed%3,h,11,alpine ? 0xaab6c8 : dry ? 0xffd8b3:0xc5caba,(seed%9-4)*.08);
            if (!low && !far) rockShelf(at(18),y-.09,z,4,h*.35,6,alpine?0xb8bbc3:dry?0xe4b799:0xaaa997,seed);
          }
          if (!dry&&!dryCoast) {
            for(let j=0;j<(far||low?1:2);j++) {
              const x=at(14.8+((seed+j*3)%6)), h=5+(seed+j*7)%6, along=j*5-2;
              const floor=y-.08-along*Math.tan(grade);
              if(bench&&bt(x,floor,along,h*(hill?1.35:1),seed+j*27,.86+(seed%9)*.04,hill?'pine':'broad'))continue;
              put(hill?'stem':'trunk',x,floor+h*.49,along,.21,h*1.05,.21,0x6a523f);
              if(!far)put('shade',x,floor+.026,along,4.84,1,4.57,0xffffff,0,0,grade);
              const tiers=far||low ? 4 : hill ? 7 : 5;
              for(let tier=0;tier<tiers;tier++) {
                const a=tier*(4/(tiers-1));
                const w=(.42-a*.083)*h;
                if(hill)put('pine',x,y+h*(.39+a*.16),along,w,w*1.18,w,0x8bae9b,seed+a*1.7,sway);
                else put('spray',x,y+h*.81,along,h*.8,h*.85,1,0xb4d095,seed+a*2.4,sway,a%2 ? .37 : -.18);
              }
            }
          }
        }

        // Fill the second planted band rather than repeating the roadside
        // row. Only mapped parks, rural verges or Islamabad garden lots have
        // permission for extra vegetation; no buildings, junctions, water or
        // steep switchbacks. Sparse 3–4-piece silhouettes stay cheap at range.
        // Break up empty parcels behind garden walls and fill the
        // exposed ground between guardrails and the distant tree line.
        const openLot=lots.open[plot] && !water && !reserved && edge>36 && radius>54;
        if(openLot && !rural){
          const fence=id==='lahore'||id==='peshawar'?'brick':'stone';
          const finish=dry?0xbf9f76:coast?0xcebda1:0xab946f;
          put(fence,at(28),y+.67,0,.55,1.82,13.2,finish,0,0,grade);
          box(at(28),y+1.63,0,.67,.14,13.4,0xd4c8af,0,0,grade);
          for(const a of [-1,1]){
            const d=23.8+(seed%4)*.62,pos=a*4.9,floor=y-pos*Math.tan(grade);
            const h=4.6+(seed+(a+1)*5)%6;
            if(bench&&bt(at(d),floor,pos,h*(dry?.85:1),seed+a*37+5,.93,dry?'dry':hill?'pine':'broad'))continue;
            put('trunk',at(d),floor+h*.31,pos,.24,h*.75,.24,0x67543d,seed);
            for(let j=0;j<3;j++)put('spray',at(d+.62*Math.cos(j*2.3)),floor+h*.81,pos+.63*Math.sin(j*2.3),
              h*.8,h*.72,1,dry?0xc9b585:0xb5c984,seed+j*2.36,sway,.28);
          }
        }
        if(rural&&!water&&!reserved&&!lodgeSite&&!compoundSite&&edge>41&&radius>61&&offset%8===3){
          const h=1.24+(seed%6)*.31,d=31+seed%6;
          for(let j=0;j<(low?2:4);j++){
            const along=j*1.88-2.9,ground=y-.12-along*Math.tan(grade);
            if(dry)rockShelf(at(d+1.7*Math.sin(j+seed)),ground-.29,along,h*1.74,h,h*1.82,0xdcb98b,seed+j*2.23,sway,.21);
            else put('spray',at(d+1.7*Math.sin(j+seed)),ground+h*.39,along,h*2.2,h,1,hill?0x81996d:0xa8be72,seed+j*2.23,sway,.21);
          }
        }
        const midGreen=rural || parks.has(zone) || (id==='islamabad' && site==='garden');
        if(!low && midGreen && !water && !reserved && !lodgeSite && !compoundSite &&
           edge>40 && radius>55 && (n+(side>0?9:0))%18===0) {
          const d=Math.min(edge-4,32+seed%11),along=(seed%5)-2;
          const ground=y-.08-along*Math.tan(grade),x=at(d);
          if(dry && zone!=='urak-valley'){
            for(let j=-1;j<=1;j++){
              const h=.43+(seed+j*7+19)%7*.12;
              put('tuft',x+j*.75,ground,along+j*.61,h*1.48,h,h*1.4,
                j%2?0xc9ae6c:0x9e9a66,seed+j*2.2);
            }
            put('spray',x,ground+.58,along+.7,1.7,1.2,1,0xaa9c69,seed,.12);
          } else {
            const h=hill?7+seed%5:4.6+seed%5*.72;
            const realTree=bench&&bt(x,ground,along,h,seed+187,.98,hill?'pine':dry?'dry':'broad');
            if(!realTree)put(hill?'stem':'trunk',x,ground+h*.45,along,.19,h*.91,.19,0x705740,seed);
            if(realTree){}else if(hill){
              for(let j=0;j<4;j++){
                const w=h*(.39-j*.071);
                put('pine',x,ground+h*(.37+j*.18),along,w,w*1.26,w,0x93a99a,seed+j*2.39,.023*Math.sin(time+seed+j));
              }
            }else{
              const hue=id==='islamabad'&&seed%8===0?0xd1b5d4:id==='peshawar'?0xc0c989:0xbed28d;
              for(let j=0;j<3;j++){
                const a=seed+j*2.39,w=h*(j?.62:.78);
                put('spray',x+Math.cos(a)*h*.15,ground+h*(.77+j*.055),along+Math.sin(a)*h*.15,
                  w,w*.92,1,hue,a,.16*Math.sin(a));
              }
            }
          }
        }

        if(bench && !water && !far && clearance>15 && radius>24 && (rural||parks.has(zone)) && offset%2===1){
          // Narrow real-shaped blade clumps, grounded off the sidewalk.
          const count=dry?(low?1:2):low?2:tier==='med'?3:5;
          for(let j=0;j<count;j++){
            const d=12.78+((seed+j*71)%613)/100,along=(j-count*.5)*.57+.22*Math.sin(seed+j);
            if(d>clearance-.8)continue;
            const scale=.72+.50*(.5+.5*Math.sin(seed*.73+j*2.37));
            put('benchTurf',at(d),y-.066-along*Math.tan(grade),along,scale,scale,scale,
              dry?0xd2bd85:j%3?0xb7c59a:0xd3cda3,seed*2+j,0,grade);
          }
        }else if (rural && !water && !low && !far && clearance>17 && radius>21 && offset%3===1) {
          for(let j=-1;j<=1;j++) {
            const scale=.65+.39*Math.cos(seed+j*2.4);
            const inside=hill&&j!==1, pos=j*.64;
            const x=inside?11.64+.58*Math.sin(seed+j):12.97+1.4*Math.abs(Math.sin(seed+j));
            put('tuft',at(x),y+(inside?.147:-.066)-pos*Math.tan(grade),z+pos,scale,
              scale*(dry?.66:hill?.73:1),scale,dry?0xceaf77:hill?(seed%3?0x84955c:0xbaae75):0xa7b968,seed+j*2.03,sway,grade);
          }
        }

        // Staggered planters with recessed earth, leaf clusters and small blooms.
        if (!far && !rural && !treeSlot && offset%8===5) {
          put('shade',at(8.93),y+.158,z,1.73,1,3.49,0xe9d7c9,0,0,grade);
          box(at(8.93),y+.34,z,.78,.42,2.25,wall);
          box(at(8.93),y+.57,z,.84,.08,2.34,0xd1c6b2);
          box(at(8.93),y+.619,z,.69,.035,2.16,0x372925);
          for(let a=-1;a<=1;a++) {
            const pos=z+a*.65;
            for(let j=0;j<3;j++)put('spray',at(8.93),y+.78,pos,1.04,.69,1,
              j?0xaaca84:0x7d956f,seed+j*2.35,.07+sway,.34);
            if(!low)for(let j=-2;j<=2;j++)put('flower',at(8.91+.17*Math.cos(seed+j)),
              y+.93+.068*Math.cos(j+a),pos+j*.137,.056,.058,.063,
              (a+j)%3 ? accent:0xffede0,seed+a+j);
          }
        }

        // ---- Street-facing buildings, with junction and landmark clearances ----
        const urbanBldg = !lots.open[plot] && !reserved && !water && !rural && (n % 12 === 6);
        const murreeRuralLodge = lodgeSite && rural && !reserved && !water;
        const quettaRuralCompound = compoundSite && rural && !reserved && !water;

        // A turning on one side should leave the opposite street wall intact.
        const access=side>0 ? 1 : 2;
        if ((urbanBldg || murreeRuralLodge || quettaRuralCompound) &&
            clearance >= 32 && radius > 38 &&
            !((segments[(n+N-3)%N].junctionGap | segments[(n+3)%N].junctionGap) & access)) {
          B.y = y + 0.08;
          B.side = side;
          B.far = far;
          B.seed = seed;
          B.grade = grade;
          B.rural=rural;
          B.zone=zone;
          B.canExtend=!segments[(n+N-4)%N].junctionGap && radius>64;
          const setback = (seed%9)*.15;

          if (id === 'karachi') {
            const isCoastal = zone === 'clifton' || zone === 'dodarya' || zone === 'boatbasin';
            B.front = (isCoastal ? 17.25 : 15.55) + setback;
            buildKarachi(put, isCoastal);
          } else if (id === 'lahore') {
            const isModern = zone === 'gulberg';
            B.front = (isModern ? 16.7 : 15.55) + setback;
            buildLahore(put, isModern);
          } else if (id === 'islamabad') {
            B.front = 18.9 + setback;
            buildIslamabad(put);
          } else if (id === 'peshawar') {
            B.front = 15.58 + setback;
            buildPeshawar(put);
          } else if (id === 'quetta') {
            B.front = (quettaRuralCompound ? 19.8 : 16.36) + setback;
            buildQuetta(put, quettaRuralCompound);
          } else if (id === 'murree') {
            B.front = (murreeRuralLodge ? 20.9 : 16.87) + setback;
            buildMurree(put, murreeRuralLodge);
          }
        }

        // Overhead festive bunting & glowing lanterns in Lahore & Peshawar bazaars
        if (side === 1 && !rural && (id === 'lahore' || id === 'peshawar') && n % 28 === 8) {
          for (let a = -1; a <= 1; a += 2) box(at(a * 9), y + 3.9, z, 0.12, 7.8, 0.12, trim);
          for (let b = -9; b <= 9; b++) {
            const height = y + 6.16 + b * b * 0.02;
            box(cx + b, height, z, 1.05, 0.045, 0.046, 0x372820, 0, b * 0.04);
            const flicker=.18*Math.sin(time*2.15+b*.65+n);
            put('flag',cx+b,height,z,.57,.78,1,b%3 ? (b%2 ? accent:0xfde3a1) : 0x00805d,
              flicker,b*.04+flicker*.38,flicker+.13);
            if(lights>.11 && b%2===0) {
              box(b,height-.26,z,.027,.52,.027,0x382e23);
              put('light',b,height-.59,z,.125,.19,.125,0xffd789);
            }
          }
        }
      }
    }

    frame(0, 0, 0); // project() returns world coordinates.
    // Traffic uses the broad ground shade. The race renderer places the
    // racers' contacts at their live wheel pivots in the skid trail batch.
    function shadow(v) {
      if (v.car && (!eye || wet<.045 || v.wreckTimer>0)) return;
      const q = project(v.z, v.x * .9);
      if (!q || v.ghost || v.finished || v.eliminated || q.z < -12 || q.z > 148) return;
      const length=v.car?.dims?.[0] || (v.kind==='motorbike'?2:4.1);
      const width=v.car?.dims?.[1] || (v.kind==='motorbike'?.64:1.7);
      const angle=q.yaw-(v.bodyYaw||0)*(v===race.player?.45:.35);
      const c=Math.cos(angle), s=Math.sin(angle), y=q.y-.086;
      const pitch=Math.tan(q.pitch), gradeX=Math.sin(q.yaw)*pitch, gradeZ=Math.cos(q.yaw)*pitch;
      if (!v.car) {
        put('shade',q.x,y,q.z,width*1.72,1,length*1.46,0xffffff,angle,0,q.pitch);
        return;
      }
      // Reflect the lamp about the local road plane. The eye-to-virtual-lamp
      // intersection sets the hotspot, pulling it toward the observer at low angles.
      if (q.z>78) return;
      const lampHeight=(v.car.dims?.[2] || 1.42)*.52;
      const eyeHeight=eye.y-y+(eye.x-q.x)*gradeX+(eye.z-q.z)*gradeZ;
      const t=lampHeight/(lampHeight+Math.max(1,eyeHeight));
      const braking=v.braking || v.speed<4;
      const intensity=wet*(braking?.85:.25)*(.44+.56*lights)*Math.min(1,(78-q.z)/28);
      const red=new T.Color().setRGB(intensity,.026*intensity,.008*intensity);
      for(const side of [-1,1]){
        const lx=q.x+c*side*width*.36-s*length*.49;
        const lz=q.z-s*side*width*.36-c*length*.49;
        const dx=eye.x-lx,dz=eye.z-lz;
        if(dx*s+dz*c>=0)continue;
        const dist=Math.min(t,5/Math.max(.1,Math.hypot(dx,dz)));
        const x=lx+dist*dx,z=lz+dist*dz;
        const h=y-gradeX*(x-q.x)-gradeZ*(z-q.z);
        put('tail',x,h,z,.55+.36*wet,1,1.5+wet*Math.min(6,1+q.z*.15),red,Math.atan2(dx,dz),0,-q.pitch);
      }
    }
    shadow(race.player);
    race.rivals.forEach(shadow);
    race.track.traffic.forEach(shadow);

    for (const m of Object.values(pools)) {
      m.visible=m.count>0;
      if (m.count) {
        upload(m.instanceMatrix,m.count);
        upload(m.instanceColor,m.count);
      }
    }
    return lots;
  }

  // The track module places its model trees after the district pass. Project
  // the exact roots onto the grass/sand and append AO to the same draw.
  function groundProps(scene,props,race,path,behind,base) {
    const state=scenes.get(scene);
    if(!state)return;
    const {pools,put}=state, shade=pools.shade, start=shade.count;
    const N=race.track.N, region=race.stage.region||race.stage.id, coast=region==='karachi', lake=region==='quetta';
    const zones=window.NFSTracks[race.stage.id].zones;
    for(const obj of props) {
      const tag=obj.userData, kind=tag.kind;
      const tree=tag._isFoliageGLB || /tree|pine|cedar|palm|acacia|neem/i.test(kind);
      if(!tree && !/beachHut|dhaba|cottage|gazebo|stall/i.test(kind))continue;
      const ws=tag.assignedWs, idx=(ws-base+N+behind)%N;
      if(idx<0 || idx+1>=path.ys.length)continue;
      const pos=obj.position, a=path.yaws[idx];
      const grade=-Math.atan2(path.ys[idx+1]-path.ys[idx],
        Math.hypot(path.xs[idx+1]-path.xs[idx],path.zs[idx+1]-path.zs[idx]));
      const waterside=race.track.route?.layout!=='authentic' && tag.side>0 && (lake||coast) && zones.some(z=>ws/N>=z.startFrac && ws/N<z.endFrac &&
        (z.id==='clifton'||z.id==='dodarya'||z.id==='hanna-lake'));
      if(waterside && lake && tree) {obj.visible=false;continue;}
      const level=path.ys[idx]+(waterside?(lake?-.22:.04):-.08);
      // The renderer resets each object to the road datum before every call.
      pos.y=level-(tree?.085:.03);
      if(idx>behind+31 || waterside && lake)continue;
      const cluster=tree && /cluster/i.test(kind);
      const w=tree?(cluster?5.57:3.71):7.87;
      put('shade',pos.x,level+.021,pos.z,w,1,w*1.19,0xffffff,a,0,grade);
      if(tree && idx<behind+19)
        put('shade',pos.x,level+.026,pos.z,1.21,1,1.35,0xffffff,a,0,grade);
    }
    if(start!==shade.count) {
      shade.visible=true;
      upload(shade.instanceMatrix,shade.count);
      upload(shade.instanceColor,shade.count);
    }
  }

  window.Districts = { update, layout, loadSurfaces, surfaceMap, groundProps, palmBladeMap };
})();
