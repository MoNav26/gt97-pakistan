"""Adult cabin geometry regression using real game models and actual render.
Player male/female at minimum/maximum creator heights, all 32 cars; before/after
matched views can be saved in scratch. Driver avatar never globally shrunk."""
import functools,http.server,threading,json,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
(root/'scratch').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio']);p=b.new_page(viewport={'width':850,'height':600},service_workers='block');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=180000);p.locator('#splashStart').wait_for();p.evaluate('GTDrivers.preload(GTDrivers.normalize())')
  p.evaluate('''()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});lab.setSize(650,420);window.sc=new THREE.Scene();sc.background=new THREE.Color(0x9ebbd5);sc.add(new THREE.HemisphereLight(0xffffff,0x60666b,2));let l=new THREE.DirectionalLight(0xffffff,2.8);l.position.set(-3,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(48,650/420,.028,200);}''')
  results=[];bad=[]
  for id in p.evaluate('NFS_GAME.cars.map(c=>c.id)'):
   out=p.evaluate('''async id=>{const c=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const out=[];for(const profile of [{height:50},{height:0},{height:100},{body:'feminine',height:0},{body:'feminine',height:100,headwear:'dupatta',outfit:'kurta'}]){const g=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true});sc.add(g);const vehicleScale=g.scale.toArray();GTDrivers.install(g,c,GTDrivers.normalize(profile),{});const a=g.userData.driver;if(!a)return null;g.updateMatrixWorld(true);const item={id,profile,fit:a.fit,scale:a.group.scale.toArray(),head:a.bones.Head.getWorldPosition(new THREE.Vector3()).toArray(),hip:a.bones.Hips.getWorldPosition(new THREE.Vector3()).toArray(),maxY:-99,minX:99,maxX:-99};if(['mehran','civic96','pajero','bolan','khyber','w123'].includes(id)&&(profile.height===50||profile.body==='feminine'&&profile.height===100)){cam.position.set(-2.45,a.fit.roof+.12,a.fit.viewZ+.8);cam.lookAt(a.fit.x,a.fit.roof-.25,a.fit.viewZ+.04);lab.render(sc,cam);item.shot=lab.domElement.toDataURL('image/jpeg',.87);cam.position.set(-1.65,a.fit.roof+.10,a.fit.viewZ+2.6);cam.lookAt(a.fit.x,a.fit.roof-.20,a.fit.viewZ);lab.render(sc,cam);item.front=lab.domElement.toDataURL('image/jpeg',.87);}for(const steer of [-.9,0,.9]){for(let n=0;n<10;n++)GTDrivers.update(a,{speed:95,gear:3,steer,drift:Math.abs(steer)*.4},.09,n*.09,'high',true);g.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(a.group,true);item.maxY=Math.max(item.maxY,bb.max.y);item.minX=Math.min(item.minX,bb.min.x);item.maxX=Math.max(item.maxX,bb.max.x);}const q=GTDriverCockpit.setActive(g,true,{car:c});GTDriverCockpit.setActive(g,false);item.restored=a.group.visible&&JSON.stringify(vehicleScale)===JSON.stringify(g.scale.toArray());sc.remove(g);out.push(item);}return out;}''',id)
   for a in out:
    name=f'{id}-{a["profile"].get("body","masculine")}-{a["profile"]["height"]}'
    for k in ('shot','front'):
     if k in a:(root/'scratch'/f'after-{name}-{k}.jpg').write_bytes(base64.b64decode(a.pop(k).split(',')[1]))
    if a['maxY']>=a['fit']['roof'] or a['minX']<=-a['fit']['w']/2 or a['maxX']>=a['fit']['w']/2 or a['scale']!=[1,1,1] or not a['restored']:bad.append(a)
   results.extend(out);print(id,[(x['profile'], round(x['maxY']-x['fit']['roof'],3),round(x['hip'][1],3),round(x['hip'][2],3),round(x['minX'],3)) for x in out],flush=True)
  (root/'scratch'/'adult-seats.json').write_text(json.dumps(results,indent=2));b.close();assert not errors,errors;assert not bad,[(a['id'],a['profile'],a['fit'],a['maxY']) for a in bad];print('All 32 adult driver cabins at both height limits, animation roof/side clearance and scale/restoration passed.',flush=True)
