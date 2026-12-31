"""Direct driver-seat regression. 24 actual loaded models, real eye anchor,
central roadway pixels compared against the same unobstructed scene, and
reversible local visibility/material changes. No replacement cockpit."""
import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  p=b.new_page(viewport={'width':900,'height':600},service_workers='block')
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded');p.locator('#splashStart').wait_for()
  p.evaluate("GTDrivers.preload(GTDrivers.normalize())")
  p.evaluate("""()=>{window.lab=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});lab.setSize(640,400);window.sc=new THREE.Scene();sc.background=new THREE.Color(0x9ebbd5);sc.add(new THREE.HemisphereLight(0xffffff,0x60666b,1.9));let l=new THREE.DirectionalLight(0xffffff,2.3);l.position.set(-3,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(74,1.6,.028,200);const road=new THREE.Mesh(new THREE.PlaneGeometry(13,100),new THREE.MeshStandardMaterial({color:0x41474a}));road.rotation.x=-Math.PI/2;road.position.set(0,-.02,27);sc.add(road);window.samples=()=>{const gl=lab.getContext(),out=[];for(const y of [-.055,0,.055])for(const x of [-.12,0,.12]){const a=new Uint8Array(4);gl.readPixels(Math.round((x*.5+.5)*640),Math.round((y*.5+.5)*400),1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);out.push([...a.slice(0,3)]);}return out};}""")
  bad=[]
  for id in p.evaluate("NFS_GAME.cars.map(c=>c.id)"):
   out=p.evaluate("""async id=>{const c=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true});GTDrivers.install(g,c,GTDrivers.normalize(),{});sc.add(g);const driver=g.userData.driver,avatarVisible=driver.group.visible,vehicleScale=g.scale.toArray(),driverScale=driver.group.scale.toArray();const q=GTDriverCockpit.setActive(g,true,{car:c});let grips=[];for(const steer of [-.82,0,.82]){for(let n=0;n<12;n++)GTDrivers.update(driver,{speed:95,gear:3,steer,drift:Math.abs(steer)*.3},.05,n*.05,'high',true);grips.push({visible:driver.group.visible,ok:driver.cockpitGripOK,contactOK:driver.cockpitContactOK,contact:driver.cockpitContact&&{...driver.cockpitContact}});}GTDriverCockpit.updateGauges(g,{speed:85,rpm:.5,gear:3,car:c},1);g.updateMatrixWorld(true);const v=GTDriverCockpit.cameraEye(g);cam.position.copy(v.eye);cam.lookAt(v.eye.x,v.eye.y-(v.gaze??.124)*26,v.eye.z+26);cam.updateMatrixWorld(true);lab.render(sc,cam);const withCar=samples();g.visible=false;lab.render(sc,cam);const clear=samples();g.visible=true;const distance=withCar.map((a,i)=>Math.max(...a.map((v,j)=>Math.abs(v-clear[i][j]))));const vis=[...q.heads,...q.panes],glass=[...q.glass],cuts=q.cuts.slice();GTDriverCockpit.setActive(g,false);const restored=driver.group.visible===avatarVisible&&!driver.cockpitGrip&&JSON.stringify(vehicleScale)===JSON.stringify(g.scale.toArray())&&JSON.stringify(driverScale)===JSON.stringify(driver.group.scale.toArray())&&vis.every(([o,v])=>o.visible===v)&&glass.every(([m,o])=>m.opacity===o)&&cuts.every(({o,original})=>o.material===original);sc.remove(g);return{id,center:distance[4],clear:distance.filter(a=>a<=52).length,restored,grips,gripThreshold:.038*driver.fit.scale,eye:v.eye.toArray(),roof:q.fit.roof};}""",id)
   print(json.dumps(out),flush=True)
   if not(out['center']<=62 and out['clear']>=5 and out['restored'] and out['eye'][1]<out['roof'] and all((not g['visible'] and not g['ok']) or (g['visible'] and g['ok'] and g['contactOK'] and max(g['contact'].values())<=out['gripThreshold']) for g in out['grips'])):bad.append(out)
  assert not bad,bad
  assert not errors,errors
  print('All 24 direct driver-seat central road views, visible grip or camera-only invisible-avatar fallback, preserved model scale and temporary state restoration passed.',flush=True)
  b.close()
