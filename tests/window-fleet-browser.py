"""Capture matched actual GT97 glass geometry in controlled studio reflection light.
Run from game worktree: python -B tests/window-fleet-browser.py before [ids ...]
No external network or runtime patches; output is local under scratch/window-audit.
"""
from pathlib import Path
import functools,http.server,threading,base64,json,sys
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
label=sys.argv[1]; selected=sys.argv[2:]; out=root/'scratch'/'window-audit'/label;out.mkdir(parents=True,exist_ok=True)
angles=[('front-left',-42),('front-right',42),('left',-90),('right',90),('rear-left',-138),('rear-right',138),('front',0),('rear',180)]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-gpu','--force-high-performance-gpu','--use-angle=d3d11'])
  page=browser.new_page(viewport={'width':900,'height':600},service_workers='block');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  origin=f'http://127.0.0.1:{sv.server_port}/';page.route('**/*',lambda r:r.continue_() if r.request.url.startswith((origin,'data:','blob:')) else r.abort())
  page.goto(origin+'index.html?window-audit',wait_until='domcontentloaded',timeout=180000);page.locator('#splashStart').wait_for(timeout=180000)
  page.evaluate('''()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});lab.setSize(900,600);lab.toneMapping=THREE.ACESFilmicToneMapping;lab.toneMappingExposure=1.14;window.sc=new THREE.Scene();sc.background=new THREE.Color(0x85909a);sc.add(new THREE.HemisphereLight(0xffffff,0x57616b,1.7));let key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(3,6,5);sc.add(key);let fill=new THREE.DirectionalLight(0xc9e2ff,1);fill.position.set(-6,4,-5);sc.add(fill);let env=new THREE.Scene();env.background=new THREE.Color(0x151f2d);function strip(x,y,z,sx,sy,color,rx,ry){const m=new THREE.Mesh(new THREE.PlaneGeometry(sx,sy),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);env.add(m);}strip(0,8,0,18,3,0xffffff,Math.PI/2,0);strip(0,5,10,16,1.5,0xffffff,0,Math.PI);strip(0,2,10,16,1,0x8db4e9,0,Math.PI);strip(-10,4,0,14,2,0xd4ebff,0,Math.PI/2);strip(10,4,0,14,2,0xffffff,0,-Math.PI/2);strip(0,4,-10,14,1.5,0xffe3be,0,0);let pm=new THREE.PMREMGenerator(lab);sc.environment=pm.fromScene(env,0.05).texture;pm.dispose();window.cam=new THREE.PerspectiveCamera(33,900/600,.03,100);window.auditModel=null;}''')
  ids=selected or page.evaluate('NFS_GAME.cars.map(c=>c.id)');report=[]
  for id in ids:
   setup=page.evaluate('''async id=>{const spec=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(spec,'#41678a',{detail:'showroom',driver:true,livery:{tintStrength:0}});if(!g.userData.isExternalGLB)throw Error('fallback '+id);if(auditModel)sc.remove(auditModel);window.auditModel=g;sc.add(g);g.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g,true),center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3()),glass=[];g.traverse(o=>{if(!o.isMesh||!o.visible)return;const mats=Array.isArray(o.material)?o.material:[o.material];if(!mats.some(m=>m?.userData?.gtGlass))return;const bb=new THREE.Box3().setFromObject(o,true),d=bb.getSize(new THREE.Vector3());glass.push({name:o.name,verts:o.geometry?.attributes?.position?.count,lo:bb.min.toArray(),hi:bb.max.toArray(),opacity:mats.map(m=>m?.opacity),extent:d.toArray()});});return {id,center:center.toArray(),size:size.toArray(),glass};}''',id)
   for name,angle in angles:
    png=page.evaluate('''({angle,center,size})=>{const a=angle*Math.PI/180, r=Math.max(size[2],size[0])*1.55; const cy=.60*size[1]+center[1]-.5*size[1];cam.position.set(center[0]+Math.sin(a)*r,cy+.27*size[2],center[2]+Math.cos(a)*r);cam.lookAt(center[0],cy,center[2]);lab.render(sc,cam);return lab.domElement.toDataURL('image/jpeg',.92);}''',dict(angle=angle,center=setup['center'],size=setup['size']))
    (out/f'{id}-{name}.jpg').write_bytes(base64.b64decode(png.split(',')[1]))
   report.append(setup); print(id,'glass',len(setup['glass']),flush=True)
  assert not errors,errors;json.dump(report,(out/'report.json').open('w'),indent=2);browser.close()
 sv.shutdown()
font=ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf',18)
for start in range(0,len(ids),6):
 group=ids[start:start+6]; iw,ih=340,230; sheet=Image.new('RGB',(iw*4,ih*len(group)*2+38),(16,22,32));d=ImageDraw.Draw(sheet);d.text((10,5),f'GT97 {label.upper()} | rendered live model geometry | matched glass reflection studio',font=font,fill='white')
 for n,id in enumerate(group):
  for j,(name,_) in enumerate(angles):
   x=j%4*iw;y=38+(n*2+j//4)*ih;im=Image.open(out/f'{id}-{name}.jpg');im.thumbnail((iw,ih-24));sheet.paste(im,(x+(iw-im.width)//2,y));d.text((x+5,y+ih-24),f'{id} / {name}',font=font,fill='white')
 sheet.save(out/f'fleet-{start//6+1}.jpg',quality=90)
print('WINDOW_FLEET_NATIVE_PASS',len(ids),len(ids)*len(angles),flush=True)
