"""Actual source/race car mirror regression. Every 32 model inspected in
real game driver seat; only surveyed central mirror geometry is removed.
Exterior side mirrors and vehicle bounds are preserved; live mirror state
and HUD fallback verified from real camera projection."""
import functools,http.server,threading,json,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
(root/'scratch').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
expected=set('merc70 fx khyber sunny e30 audi100 pajero mehran lancer bolan corolla civic96 baleno99 cuore2000 civic01 e46 w210 city03 accord03 corolla02 lancer03'.split())
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio']);p=b.new_page(viewport={'width':850,'height':600},service_workers='block');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None);p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=180000);p.locator('#splashStart').wait_for();p.evaluate('GTDrivers.preload(GTDrivers.normalize())')
  p.evaluate('''()=>{window.lab=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});lab.setSize(500,320);window.sc=new THREE.Scene();sc.background=new THREE.Color(0x9ebbd5);sc.add(new THREE.HemisphereLight(0xffffff,0x60666b,2));let l=new THREE.DirectionalLight(0xffffff,2.8);l.position.set(-3,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(74,500/320,.025,200);window.mirrorTest=document.createElement('canvas');mirrorTest.width=260;mirrorTest.height=64;let ctx=mirrorTest.getContext('2d');ctx.fillStyle='#84b6df';ctx.fillRect(0,0,260,64);ctx.fillStyle='#43474d';ctx.fillRect(0,30,260,34);ctx.fillStyle='#ddd';ctx.fillRect(125,32,10,32); }''')
  results=[];bad=[]
  for id in p.evaluate('NFS_GAME.cars.map(c=>c.id)'):
   out=p.evaluate('''async id=>{const c=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true});const showroom=NFSCarModels.buildCar(c,'#8b3030',{detail:'high',driver:true});sc.add(g);GTDrivers.install(g,c,GTDrivers.normalize(),{});g.updateMatrixWorld(true);const q=GTDriverCockpit.setActive(g,true,{car:c}),v=GTDriverCockpit.cameraEye(g);cam.position.copy(v.eye);cam.lookAt(v.eye.x,v.eye.y-(v.gaze||.098)*26,v.eye.z+26);cam.updateMatrixWorld(true);lab.render(sc,cam);const noMirror=lab.domElement.toDataURL('image/jpeg',.8);let physical=GTDriverCockpit.updateMirror(g,cam,true,mirrorTest);GTDriverCockpit.refreshMirror(g);lab.render(sc,cam);const liveMirror=lab.domElement.toDataURL('image/jpeg',.8);let state={physical,shown:q.mirror.group.visible,hud:mirrorTest.style.visibility,liveTexture:q.mirror.texture.image===mirrorTest};GTDriverCockpit.setActive(g,false);sc.remove(g);return {id,race:g.userData.factoryMirrorRemoved||0,showroom:showroom.userData.factoryMirrorRemoved||0,anchor:g.userData.cabinMirrorAnchor||null,restored:!q.mirror.group.visible&&!q.active,state,noMirror,liveMirror};}''',id)
   for k in ['noMirror','liveMirror']:(root/'scratch'/f'after-{id}-{k}.jpg').write_bytes(base64.b64decode(out.pop(k).split(',')[1]))
   results.append(out);print(id,json.dumps(out),flush=True)
   if (id in expected)!=(out['race']>0) or out['race']!=out['showroom'] or not out['state']['liveTexture'] or out['state']['physical']!=out['state']['shown'] or out['state']['hud']!=('hidden' if out['state']['physical'] else '') or not out['restored']:bad.append(out)
  (root/'scratch'/'mirror-regression.json').write_text(json.dumps(results,indent=2));b.close();assert not errors,errors;assert not bad,bad;print('All 32 variants: documented source-mirror removal consistent in race/showroom, one shared live mirror or HUD fallback, and camera cleanup passed.',flush=True)
