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
    murree:    ['EXPRESSWAY',   'MALL ROAD',  'GALIYAT',     0xc4b59e, 0x274f3f, 0x8d3228]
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
    murree:    [['کشمیر','KASHMIR  •  LODGE','#793427'],['چنار','CHINAR  •  INN','#254d40'],['بادل','BADAL  •  HOTEL','#234055']]
  };

  // Shared subtle architectural colour palettes (avoid garish/neon walls)
  const KARACHI_COAST_WALLS  = [0xe2d8c5, 0xd8cbb2, 0xcfc4ad, 0xe6dfd0];
  const KARACHI_SADDAR_WALLS = [0xcfb78d, 0xc5a87c, 0xd8c39b, 0xbfa178];
  const LAHORE_BRICK_WALLS   = [0xa24b36, 0x93402e, 0xb05840, 0x8b3a2b];
  const LAHORE_PLAZA_WALLS   = [0xcbb08e, 0xbda181, 0xd3bc9c, 0xb88664];
  const ISB_MODERN_WALLS     = [0xe0ded5, 0xd4d2c7, 0xe6e4dc, 0xc4c7c4];
  const PESHAWAR_WALLS       = [0xc08a59, 0xb1784b, 0xc99667, 0xa26640];
  const QUETTA_WALLS         = [0xb78e66, 0xa97f57, 0xc49c74, 0x9d7450];
  const MURREE_WALLS         = [0xccc0aa, 0xbdaea0, 0xd6cab6, 0xb3a189];
  const MURREE_ROOFS         = [0x215442, 0x1b4636, 0x8b3228, 0x762921];
  const ANARKALI_AWNINGS     = [0xb0322b, 0xd89328, 0x1f6950, 0x245a6e, 0x8f3348];
  const PESHAWAR_AWNINGS     = [0xa63928, 0x254f5e, 0xc88d2c, 0x3b6347];
  const GLASS_DAY            = [0xabc1c9, 0xc2d4df, 0x99afb7, 0xd0e4eb];
  const WINDOW_WARM          = [0xffbc68, 0xffd38e, 0xffad52, 0xcbe4f5];
  const TANK_COLORS          = [0x245c8a, 0x2d343a, 0xd8d3c5, 0x3b6c5a];
  const AC_COLOR             = 0xd6d4ce;
  const TRIM_DARK_WOOD       = 0x4b2f20;
  const TRIM_CEDAR           = 0x3e2d22;
  const STONE_PLINTH_LIGHT   = 0x8f8779;
  const STONE_PLINTH_DARK    = 0x676058;
  const SHUTTER_STEEL        = 0x5c646a;
  const SOLAR_PANEL          = 0x1a2d4c;
  const SOLAR_FRAME          = 0xb8bec4;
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
      for(let i=0;i<36;i++) {
        c.fillStyle='rgba(70,59,47,.055)';
        c.fillRect(256*random(),0,1+random()*3,random()*random()*140);
      }
    });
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
  function conifer(T) {
    const needles=finish(T,256,256,(c,random)=>{
      c.strokeStyle='#5d5040'; c.lineWidth=6;
      c.beginPath(); c.moveTo(128,256); c.lineTo(128,13); c.stroke();
      for(let k=0;k<43;k++) {
        const t=k/43, x=128, y=255-t*230;
        for(const side of [-1,1]) {
          const dx=side*(.58+.42*random())*(110-91*t);
          const dy=-Math.min(y-3,(.38+.53*random())*68);
          c.strokeStyle='#67725c'; c.lineWidth=2.5;
          c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
          c.strokeStyle=k%3===0?'#a0b28c':k%3===1?'#638064':'#829e75';
          c.lineWidth=2;
          for(let j=0;j<13;j++) {
            const u=j/13, ax=x+u*dx, ay=y+u*dy;
            c.beginPath(); c.moveTo(ax,ay);
            c.lineTo(ax+side*(random()*19-6),ay-random()*16-3); c.stroke();
          }
        }
      }
    });
    const vertices=[],indices=[],uv=[];
    for(let i=0;i<15;i++) {
      const shoot=i>=9, a=i*2.39996+.08*Math.sin(i*6.7);
      const length=shoot ? .28+.13*Math.cos(i*4.47) : .83+.21*Math.sin(i*4.15+.93);
      const pitch=shoot ? .46+.18*Math.sin(i*5.3) : .17*Math.sin(i*7.9);
      const twist=.38*Math.cos(i*3.75);
      for(let j=0;j<=3;j++) for(let k=-1;k<=1;k++) {
        const t=j/3,r=t*length,w=k*(.17+.13*Math.sin(t*3.14)-.05*t)*(shoot ? .78 : 1);
        const y=pitch*t+(shoot ? .065*Math.sin(t*3.14) : -.30*t*t+.081*Math.sin(5*t)+.15*t**6);
        vertices.push(Math.cos(a)*r+Math.sin(a)*w,y-Math.abs(w)*.48+twist*w,
          Math.sin(a)*r-Math.cos(a)*w);
        uv.push((k+1)*.5,t);
        const q=vertices.length/3-1;
        if(j&&k>-1) indices.push(q-4,q-1,q,q-4,q,q-3);
      }
    }
    return [surface(T,vertices,indices,uv),new T.MeshLambertMaterial({
      map:needles, alphaTest:.39, side:T.DoubleSide
    })];
  }

  function palmFrond(T) {
    const p=[], faces=[], uv=[];
    const high=t=>4.8*t-5.8*t*t;
    // Central rachis supports two rows of tapering, independently bent leaflets.
    for(let i=0;i<=18;i++) {
      const t=i/18;
      for(const k of [-1,1]) {p.push(t*3.85,high(t),k*(.05-.037*t));uv.push(t,k>0?1:0);}
      const v=i*2;
      if(i)faces.push(v-2,v-1,v,v,v-1,v+1);
    }
    for(let i=0;i<33;i++)for(const side of [-1,1]) {
      const t=.045+i*.028;
      const len=(.36+.13*Math.sin(i*3.46+side))*Math.sin(t*Math.PI)**.55;
      const x=t*3.85, y=high(t), v=p.length/3;
      p.push(x-.052,y,0, x+.064,high(t+.016),0,
        x+.14,y-.08,side*len*.55,x+.264,y-.085,side*len*.55,
        x+.4,y-.25-len*.34,side*len);
      uv.push(0,0,1,0,0,.6,1,.6,.5,1);
      faces.push(v,v+1,v+2,v+1,v+3,v+2,v+2,v+3,v+4);
    }
    return surface(T,p,faces,uv);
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

  function build(T, scene) {
    const pools = {}, dummy = new T.Object3D(), tint = new T.Color();
    const grainTex = buildGrainTexture(T);
    const wallMat = new T.MeshLambertMaterial({ map: grainTex });
    const trimMat = new T.MeshLambertMaterial();

    function batch(key, geometry, count, material = trimMat) {
      if (key==='pine' || key==='leaf' || key==='spray') window.GTLighting?.foliage(material);
      const m = new T.InstancedMesh(geometry, material, count);
      m.name='District / ' + key;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Allocate colours before the first frame, even if a night-only batch is empty.
      m.setColorAt(0,tint.set(0xffffff));
      m.instanceColor.setUsage(T.DynamicDrawUsage);
      m.receiveShadow = true;
      // Only silhouette batches enter the shadow pass. Hundreds of individual
      // window frames, signs and pavement blocks don't need depth draws.
      m.castShadow = key === 'stone' || key === 'brick' || key === 'gable' || key === 'canopy' ||
        key === 'shelf' || key === 'leaf' || key === 'pine' || key === 'stem' || key === 'trunk' || key === 'spray';
      m.count = 0;
      scene.add(m);
      pools[key] = m;
    }

    batch('box',   new T.BoxGeometry(), 8000, wallMat);
    for (const key of ['paving', 'brick', 'stone']) {
      const map=masonry(T,key);
      batch(key, new T.BoxGeometry(), key === 'paving' ? 330 : 120,
        new T.MeshStandardMaterial({map, roughness:.89, bumpMap:map, bumpScale:key==='brick' ? .032 : .014}));
    }
    batch('sheet',new T.BoxGeometry(),150,new T.MeshStandardMaterial({
      map:foldedMetal(T), metalness:.3, roughness:.49
    }));
    batch('glass', new T.BoxGeometry(), 1660, new T.MeshStandardMaterial({
      map: glazing(T,false,false), roughness:.21,metalness:.18,envMapIntensity:.82
    }));
    batch('room', new T.BoxGeometry(), 920, new T.MeshBasicMaterial({map: glazing(T,false,true)}));
    batch('display', new T.BoxGeometry(), 140, new T.MeshBasicMaterial({map: glazing(T,true,false)}));
    batch('light', new T.BoxGeometry(), 840,  new T.MeshBasicMaterial());
    batch('gable', makeGableGeo(T), 120, wallMat);
    batch('arch',  makeArchGeo(T),  180, wallMat);
    batch('dome',  makeDomeGeo(T),  120, wallMat);
    batch('cyl',   new T.CylinderGeometry(0.5, 0.5, 1, 10), 300, trimMat);
    batch('dish',  makeDishGeo(T),  72,  new T.MeshLambertMaterial({ side: T.DoubleSide }));
    batch('shelf', shelf(T), 96, new T.MeshLambertMaterial({map:grainTex}));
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
    canopy.width=canopy.height=256;
    const twigBrush=canopy.getContext('2d');
    let state=32521;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    function twig(x,y,angle,length,depth) {
      const u=x+Math.sin(angle)*length, v=y-Math.cos(angle)*length;
      twigBrush.strokeStyle='#493827'; twigBrush.lineWidth=.6+depth*.72;
      twigBrush.beginPath(); twigBrush.moveTo(x,y); twigBrush.lineTo(u,v); twigBrush.stroke();
      if (depth>0) {
        for(let b=-1;b<=1;b++) twig(u,v,angle+b*.67+random()*.42-.21,length*(.63+random()*.23),depth-1);
      }
      if (depth<2) for (let l=0;l<22;l++) {
        const a=random()*6.283, d=Math.sqrt(random())*21;
        const px=u+Math.sin(a)*d, py=v+Math.cos(a)*d;
        if (px<9 || px>247 || py<9 || py>247) continue;
        const light=Math.floor(34+random()*36-v*.071);
        twigBrush.fillStyle='hsl('+(72+random()*37)+',34%,'+light+'%)';
        twigBrush.beginPath();
        twigBrush.ellipse(px,py,2+random()*2,5+random()*3,-a,0,6.283);
        twigBrush.fill();
      }
    }
    for(const a of [-.62,-.22,.22,.62]) twig(128,243,a,51,4);
    const crownTex=colorTexture(T,canopy);
    batch('spray',canopyGeometry(T),750,new T.MeshLambertMaterial({
      map:crownTex,alphaTest:.43,side:T.DoubleSide
    }));
    const [pine,needles]=conifer(T);
    batch('pine',pine,560,needles);
    batch('trunk',new T.CylinderGeometry(.64,1,1,9),380,new T.MeshLambertMaterial({map:bark(T)}));
    batch('stem',new T.CylinderGeometry(.105,1,1,9),120,pools.trunk.material);
    batch('leaf',palmFrond(T),420,new T.MeshLambertMaterial({side:T.DoubleSide}));

    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const c = cv.getContext('2d'), g = c.createRadialGradient(128, 128, 8, 128, 128, 126);
    g.addColorStop(0, 'rgba(9,7,18,.90)');
    g.addColorStop(0.52, 'rgba(9,7,18,.52)');
    g.addColorStop(1, 'rgba(9,7,18,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    batch('shade', new T.PlaneGeometry().rotateX(-Math.PI / 2), 240, new T.MeshBasicMaterial({
      map: new T.CanvasTexture(cv), transparent: true, depthWrite: false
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

    // Place the whole cross-section in its own right/forward frame, including
    // small details like veranda posts that used to drift away on bends.
    let ox = 0, oz = 0, heading = 0, cos = 1, sin = 0;
    function frame(x, z, angle) {
      ox = x; oz = z; heading = angle;
      cos = Math.cos(angle); sin = Math.sin(angle);
    }
    function put(key, x, y, z, w, h, d, color, yaw = 0, roll = 0, pitch = 0) {
      const m = pools[key];
      if (!m) return;
      const i = m.count;
      if (i >= m.instanceMatrix.count) return;
      dummy.position.set(ox + x * cos + z * sin, y, oz - x * sin + z * cos);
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
      scv.width = 1024;
      scv.height = 256;
      const ctx = scv.getContext('2d');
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

    const seenCities = Object.create(null);
    return { pools, put, frame, face, seenCities, localBoards };
  }

  // Reusable local-to-world placement state (zero per-frame allocations)
  const B = { y: 0, side: 1, front: 18, night: 0, far: false, low: false, seed: 0 };

  function part(put, key, back, ly, along, wDepth, h, wAlong, col, roll = 0, pitch = 0, extraYaw = 0) {
    put(key, B.side * (B.front + back), B.y + ly, along, wDepth, h, wAlong, col, extraYaw, roll, pitch);
  }

  function bBox(put, back, ly, along, wDepth, h, wAlong, col, roll = 0, pitch = 0) {
    part(put, 'box', back, ly, along, wDepth, h, wAlong, col, roll, pitch);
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
  function shell(put, depth, width, ground, storey, floors, wall, trim, finishKey = 'stone', office = false) {
    const height = ground + storey * floors;
    part(put, finishKey, depth * .5, height * .5, 0, depth, height, width, wall);
    const bays = office ? 3 : 2;
    const commercial=!B.rural;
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
          const ix = B.seed + j*7 + f*3 + end;
          const lit = B.night > .16 && Math.abs(ix % 11) < B.night*7;
          const x = depth * ((j + .5) / bays);
          const w = office ? 2.54 : 1.56, h = office ? 2.14 : 1.65;
          bBox(put, x, y+1.6, edge, w+.22, h+.22, .15, trim);
          part(put, lit ? 'room' : 'glass', x, y+1.6, edge+end*.08, w,h,.08,
            lit ? WINDOW_WARM[ix & 3] : GLASS_DAY[ix & 3]);
          if (!B.far && !B.low) bBox(put, x, y+1.48-h*.5, edge, w+.36, .13, .54, trim);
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

  // Rooftop details: Pakistani plastic water tank on masonry plinth, satellite dish, solar panels, AC unit.
  function drawRoofTank(put, back, roofY, along, col) {
    bBox(put, back, roofY + 0.32, along, 1.35, 0.64, 1.35, STONE_PLINTH_LIGHT);
    part(put, 'cyl', back, roofY + 1.24, along, 1.22, 1.20, 1.22, col);
    part(put, 'cyl', back, roofY + 1.88, along, 0.44, 0.12, 0.44, 0x2b3136);
  }

  function drawDish(put, back, roofY, along) {
    part(put, 'cyl', back, roofY + 0.40, along, 0.09, 0.80, 0.09, 0x454c52);
    part(put, 'dish', back - 0.04, roofY + 0.80, along, 0.96, 0.80, 0.96, 0xdeddd8, B.side * 0.68, 0.25);
  }

  function drawSolarArray(put, back, roofY, along, count) {
    for (let i = 0; i < count; i++) {
      const z = along + (i - (count - 1) * 0.5) * 1.48;
      bBox(put, back, roofY + 0.26, z, 0.10, 0.52, 1.05, 0x525860);
      bBox(put, back - 0.08, roofY + 0.56, z, 1.55, 0.06, 1.28, SOLAR_FRAME, B.side * 0.36);
      bBox(put, back - 0.08, roofY + 0.59, z, 1.44, 0.05, 1.16, SOLAR_PANEL, B.side * 0.36);
    }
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

  function buildKarachi(put, isCoastal) {
    const seed = B.seed;
    const width = isCoastal ? 11.4 + (seed % 3) * 0.6 : 12.6 + (seed % 2) * 0.8;
    const depth = isCoastal ? 8.8 : 8.2;
    const floors = isCoastal ? 2 + (seed % 4) : 2 + (seed % 2);
    const gfH = 4.0, flH = 3.2;
    const totalH = gfH + floors * flH;
    const wall = isCoastal ? KARACHI_COAST_WALLS[seed & 3] : KARACHI_SADDAR_WALLS[seed & 3];
    const trim = isCoastal ? 0xf2ebdc : 0xdfd0b2;
    const rail = isCoastal ? 0x3b6e64 : 0x4b4238;

    // Grounded foundation plinth extending below outer terrain grade
    bBox(put, depth * 0.5, -0.35, 0, depth + 0.4, 1.25, width + 0.3, STONE_PLINTH_LIGHT);
    // Main structural mass
    shell(put, depth, width, gfH, flH, floors, wall, trim);
    // Cornice & parapet roofline
    bBox(put, -0.22, totalH + 0.18, 0, 0.78, 0.36, width + 0.45, trim);
    bBox(put, 0.18, totalH + 0.66, 0, 0.38, 0.78, width + 0.08, wall);
    bBox(put, 0.18, totalH + 1.09, 0, 0.46, 0.14, width + 0.22, trim);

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
      if (!B.low) drawSolarArray(put, 4.4, totalH + 0.3, 1.8, 2);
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
    // Modernist solar array & tucked HVAC chiller box
    bBox(put, 4.4, totalH + 1.12, -2.1, 2.0, 0.90, 2.2, 0x9aa2a8);
    if (!B.low) drawSolarArray(put, 4.2, totalH + 0.72, 1.8, 2);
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
      // Prominent angled solar panel arrays (Quetta rooftop signature!)
      drawSolarArray(put, 3.8, totalH + 0.2, -1.8, B.low ? 2 : 3);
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

  function update(T, scene, race, path, behind, base, tier, night, project, smashed) {
    if (!scenes.has(scene)) scenes.set(scene, build(T, scene));
    const { pools, put, frame, face, seenCities, localBoards } = scenes.get(scene);
    for (const m of Object.values(pools)) m.count = 0;

    const id = race.stage.id;
    localBoards(id);
    B.city=id;
    for(let j=0;j<3;j++) pools['board'+j].material.emissiveIntensity=.12+.84*night;
    const profile = profiles[id];
    const [, , , wall, trim, accent] = profile;
    if (!seenCities[id]) {
      for (let j = 0; j < 3; j++) {
        face(id + j, profile[j], '↑   ' + race.stage.city.toUpperCase() + '   •   0' + (j + 1), '#07543e');
      }
      seenCities[id] = true;
    }

    const { xs, ys, zs, yaws } = path;
    const N = race.track.N;
    const low = tier === 'low';
    const coast = id === 'karachi';
    const hill = id === 'murree';
    const dry = id === 'quetta';
    const box = (x, y, z, w, h, d, c, yaw, roll, pitch) => put('box', x, y, z, w, h, d, c, yaw, roll, pitch);
    const mod = window.NFSTracks[id];
    const limit = low ? 72 : 118;
    const wet = Math.min(1, race.fx?.rain || 0);
    const lights = Math.min(1,night * 1.7 + wet * .42);
    const time=race.time || 0;
    const hasTreeModels=!!window.NFSEnvModels?.hasFoliage?.(id);
    const daylight=1-night*.75;
    const basin=coast?'sea':'lake';
    const river=pools[basin]?.material;
    const route=race.track.route;
    if (river && route && (coast || dry)) {
      const yaw=route.heading[base]+yaws[behind], c=Math.cos(yaw), s=Math.sin(yaw);
      river.uniforms.uWaveBasis.value.set(c,s,
        -route.east[base]-c*xs[behind]+s*zs[behind],
        route.north[base]-s*xs[behind]-c*zs[behind]);
      const sun=scene.children.find(light=>light.isDirectionalLight);
      river.userData.update(time,{night,sunDir:sun?.position,sunColor:sun?.color,
        horizonColor:scene.fog?.color,fogColor:scene.fog?.color,fogDensity:scene.fog?.density});
    }
    pools.glass.material.envMapIntensity=.88*daylight;
    pools.paving.material.roughness=.86-wet*.54;
    pools.paving.material.color.setScalar(1-.34*wet);
    pools.sheet.material.roughness=.52-wet*.22;
    pools.spray.material.emissive.setRGB(.024*daylight,.038*daylight,.009*daylight);
    pools.pine.material.emissive.setRGB(.012*daylight,.027*daylight,.017*daylight);
    pools.spill.material.opacity = .36 * lights;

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
    for (let k = -6; k < limit && k + behind + 1 < xs.length; k++) {
      const i = k + behind;
      const n = (base + k + N) % N;
      const f = n / N;
      frame(xs[i], zs[i], yaws[i]);
      const cx = 0, y = ys[i], z = 0;
      const bend = segments[n].curve;
      const junction = segments[n].junctionGap;
      const zone = mod.zones.find(a => f >= a.startFrac && f < a.endFrac)?.id;
      const rural = (hill && zone !== 'mall-road') || (dry && zone !== 'jinnah-road') ||
        zone === 'margalla' || zone === 'shakarparian' || zone === 'iqbal_park';
      const sea = zone === 'clifton' || zone === 'dodarya' || zone === 'hanna-lake';
      const vista = mod.landmarkPlacements?.find(l => Math.abs(l.frac * N - n) < 15);
      const far = k > 52;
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
          strip(rural ? 'box' : 'paving', side * 10.27, -.19, 4.6, .66, rural ? 0x998875 : 0xc4b6a7);
          strip('box', side * 8.12, .09, .28, .20, n % 2 ? 0x393732 : 0xe6c987);
        }
        // Keep the beach and verge off the next carriageway at switchbacks.
        // A strip that crosses the inside radius would fold back on itself.
        const radius = side*sinTurn > 0 ? stepZ/(side*sinTurn) : Infinity;
        const edge = Math.min(clearance, radius*.94, water ? (coast ? 105 : 90) : 49);
        if (edge > 12 && water && coast) {
          const beach = Math.min(32, edge);
          strip('box', side*(12+beach)*.5, -.96, beach-12, 2, 0xc8aa7a);
          if (edge > 31) strip(river?basin:'box', side*(31+edge)*.5,river?-.29:-1.29,edge-31,2,0x14384e);
        } else if (edge > 12) {
          const start = water ? 12 : 11;
          strip(water&&river?basin:'box', side*(edge+start)*.5,water&&river?-.21:-1.08,edge-start,2,
            water ? 0x14384e : rural ? (dry ? 0x87563d : 0x365334) : 0x7c7061);
        }
        if (junction || clearance < 12.6) continue;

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
        if (n % 48 === 18 && side === -1) {
          const label = id + Math.floor(f * 3);
          box(at(9), y + 2.3, z, 0.15, 4.6, 0.15, 0x40484b);
          box(at(8.1), y + 4.35, z, 5.64, 1.49, 0.18, 0x253c42);
          put(label, at(8.1), y + 4.35, z - 0.11, 5.5, 1.38, 1, 0xffffff, Math.PI);
        }

        // Stagger the avenue around signposts, corners and shop entrances.
        const offset = n + (side > 0 ? 3 : 0);
        const spacing = !hasTreeModels ? 8 : (coast || hill) ? 11 : 14;
        const treeSlot = !gallery && !reserved && offset % spacing === 2 && n % 14 !== 0 && n % 48 !== 18;
        const sway = Math.sin(time*1.63+seed)*.025 + .018*Math.sin(time*2.62+seed*.37);
        if (treeSlot) {
          const x = at(9.08), h = 4.25 + (seed % 29) * .106;
          put('shade', x, y + .16, z, 5, 1, 5, 0xffffff, 0, 0, grade);
          if (!rural) {
            box(x,y+.155,z,.95,.045,1.6,0x594937);
            for (const s of [-1,1]) box(x+s*.495,y+.2,z,.096,.105,1.72,0xbeb2a0);
          }
          if (coast) {
            const lean=.04+.025*Math.sin(seed), tip=x-side*h*lean;
            put('trunk',x-side*h*lean*.5,y+h*.5,z,.234,h,.234,0x9a7954,0,side*lean);
            if (!low&&!far) for(let a=0;a<5;a++)
              put('cyl',tip+side*a*.12*lean,y+h-.11-a*.12,z,.43,.075,.43,0x665740);
            const palms=[0x375830,0x789b49,0x446633];
            for(let a=0;a<(far||low?9:15);a++) {
              const scale=(a<9?1:.73)*(.87+.083*Math.cos(seed+a));
              put('leaf',tip,y+h,z,scale,scale,scale,palms[a%3],
                a*2.4+seed,(a<9 ? -.16+.14*Math.sin(seed+a*5) : .36+(a-9)*.085)+sway);
            }
          } else if (hill) {
            put('stem',x,y+h*.735,z,.16,h*1.47,.16,0x80654d);
            for(let a=0;a<8;a++) {
              const w=(.39-a*.042)*h*(.96+.19*Math.cos(seed*7+a*2.9));
              const tier=.436+a*.146+.042*Math.sin(seed+a*4);
              put('pine',x,y+h*tier,z,w,w*(.85+.16*Math.sin(seed+a)),w,
                a<2 ? 0x6e978b : a%2 ? 0x95b5ae : 0xa6c9b0,seed+a*2.31,sway*(a+1)*.2+.123*Math.cos(seed+a*2.18),.126*Math.sin(seed+a));
            }
          } else {
            // Visible forks and uneven crowns break up the avenue silhouette.
            const spread=(dry ? .9 : 1.05)*(.91+(seed%11)*.022);
            put('trunk',x,y+h*.31,z,.205,h*.62,.205,0x816247,seed);
            if(!low&&!far) for(let a=0;a<4;a++) {
              const angle=seed+a*2.38, d=.49*spread;
              put('trunk', x+Math.cos(angle)*d, y+h*.57, z-Math.sin(angle)*d,
                .086,h*.36,.086,0x755b44,angle,-.62-.07*a);
            }
            for(let a=0;a<(far||low?6:12);a++) {
              const angle=a*2.4+seed, r=a<3 ? .18 : spread*(.68+.3*Math.cos(a*7.71+seed));
              const size=h*spread*(a<3 ? .82 : .59)*(1+.13*Math.sin(a*2.62));
              const hue=dry ? (a%3 ? 0xebc67f:0xf7d790) : (a%3 ? 0xdce8b9:0x99b58c);
              put('spray',x+Math.sin(angle)*r,y+h*((a<3 ? .82 : .695)+.078*Math.sin(a+seed)),z+Math.cos(angle)*r,
                size,size,1,hue,angle,(a%3-1)*.33+sway,a<3 ? .08 : .47);
            }
          }
        }

        // Irregular shelves in the gap between the pavement and mountain mesh.
        // Never lay rocks in city parks, on the beach or across a switchback.
        const lodgeSite=hill && offset%18===0 && seed%2===0;
        const compoundSite=dry && (zone==='urak-valley'||zone==='koh-e-murdar') && offset%24===0;
        if (rural && !water && !lodgeSite && !compoundSite && clearance>38 && radius>44 && offset%6===0) {
          if (hill || dry) {
            const h = (dry ? 3.1 : 2.4) + (seed%10)*.54;
            put('shelf',at(26),y-.27,z,8+seed%3,h,11,dry ? 0xa48769:0x647254,(seed%9-4)*.08);
            if (!low && !far) put('shelf',at(18),y-.09,z,4,h*.35,6,dry?0x957758:0x666756,seed);
          }
          if (!dry) {
            for(let j=0;j<(far||low?1:2);j++) {
              const x=at(14.8+((seed+j*3)%6)), h=5+(seed+j*7)%6, along=j*5-2;
              put(hill?'stem':'trunk',x,y+h*.49,along,.21,h*1.05,.21,0x6a523f);
              const tiers=far||low ? 3 : 5;
              for(let tier=0;tier<tiers;tier++) {
                const a=tier*(4/(tiers-1));
                const w=(.43-a*.072)*h;
                if(hill)put('pine',x,y+h*(.39+a*.16),along,w,w*1.18,w,0x8bae9b,seed+a*1.7,sway);
                else put('spray',x,y+h*.81,along,h*.8,h*.85,1,0xb4d095,seed+a*2.4,sway,a%2 ? .37 : -.18);
              }
            }
          }
        }

        // Staggered planters with recessed earth, leaf clusters and small blooms.
        if (!far && !rural && !treeSlot && offset%8===5) {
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

        // ---- Logically Architected Pakistani Buildings (cleanly interleaved between three-race GLB slots at n % 12 === 0) ----
        const urbanBldg = !reserved && !water && !rural && (n % 12 === 6);
        const murreeRuralLodge = lodgeSite && rural && !reserved && !water;
        const quettaRuralCompound = compoundSite && rural && !reserved && !water;

        if ((urbanBldg || murreeRuralLodge || quettaRuralCompound) &&
            clearance >= 32 && radius > 38 &&
            !segments[(n+N-3)%N].junctionGap && !segments[(n+3)%N].junctionGap) {
          B.y = y + 0.08;
          B.side = side;
          B.far = far;
          B.seed = seed;
          B.grade = grade;
          B.rural=rural;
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
    function shadow(v) {
      const q = project(v.z, v.x * 0.9);
      if (!q || v.ghost || v.finished || v.eliminated) return;
      put('shade', q.x, q.y - .105, q.z, 3.6, 1, 6.2, 0xffffff, q.yaw,0,q.pitch);
      if (lights < .03 || q.z > 95 || !v.car) return;
      const rear = -(v.car.dims?.[0] || 4.1)*.5 - .55 - wet;
      const width = (v.car.dims?.[1] || 1.7)*.34;
      for(const side of [-1,1]){
        const red = v.braking || v.speed < 4 ? 0xff1707 : 0x840800;
        put('spill',q.x+Math.sin(q.yaw)*rear+Math.cos(q.yaw)*side*width,q.y-.092-Math.sin(q.pitch)*rear,
          q.z+rear*Math.cos(q.yaw)-Math.sin(q.yaw)*side*width,1.04,1,2.4+wet*5,red,q.yaw,0,q.pitch);
      }
    }
    shadow(race.player);
    race.rivals.forEach(shadow);
    race.track.traffic.forEach(shadow);

    for (const m of Object.values(pools)) {
      if (m.count) {
        upload(m.instanceMatrix,m.count);
        upload(m.instanceColor,m.count);
      }
    }
  }

  window.Districts = { update };
})();
