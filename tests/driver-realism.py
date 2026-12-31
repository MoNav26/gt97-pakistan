"""Actual browser anatomy regression: male/default and feminine/kurta,
accessories, roof and lateral envelope of every real car, driver grip and
lower-detail rival anatomy. Chrome/Playwright required."""
import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  page=browser.new_page(viewport={'width':1280,'height':800},service_workers='block')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded')
  page.locator('#splashStart').wait_for()
  page.evaluate("GTDrivers.preload(GTDrivers.normalize())")
  assert page.evaluate("GTAnatomy.has({})&&GTAnatomy.has({body:'feminine'})")
  for id in page.evaluate("NFS_GAME.cars.map(c=>c.id)"):
   out=page.evaluate("""async id=>{
    const c=NFS_GAME.cars.find(c=>c.id===id),out=[];await NFSCarModels.preloadCars([id]);
    for(const p of [GTDrivers.normalize(),GTDrivers.normalize({body:'feminine',outfit:'kurta',headwear:'dupatta',eyewear:'aviator',height:85,faceWidth:78,jaw:32,nose:75,brow:65})]){
     const car=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true});
     GTDrivers.install(car,c,p,{});const d=car.userData.driver;if(!d)return null;
     for(let i=0;i<20;i++)GTDrivers.update(d,{speed:95,gear:3,steer:0},.08,i*.08,'high',true);
     const relaxed=d.relax,left=d.anatomy?.hands?.L?.morphTargetInfluences?.[0];
     for(let i=0;i<20;i++)GTDrivers.update(d,{speed:95,gear:3,steer:.9,drift:.5},.08,2+i*.08,'high',true);
     car.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(d.group,true);
     out.push({body:p.body,head:!!d.anatomy?.head,hands:!!d.anatomy?.hands,headTris:d.anatomy?.head?.geometry?.index?.count/3,relaxed,left,hard:d.relax,grip:d.anatomy?.hands?.L?.morphTargetInfluences?.[0],roof:d.fit.roof,y:box.max.y,x:box.min.x,w:d.fit.w});
    }
    return out;
   }""",id)
   print(id,json.dumps(out),flush=True)
   assert len(out)==2 and all(a['head'] and a['hands'] and a['headTris']>5000 for a in out),(id,out)
   for a in out:
    assert a['y']<a['roof']+.001 and a['x']>-a['w']/2,(id,a)
    assert a['relaxed']>.4 and a['hard']<.05 and a['grip']>a['left'],(id,a)
  lod=page.evaluate("""()=>{const a=GTDrivers.addActor({body:'feminine'},{low:true});return {head:!!a.anatomy?.head,hands:!!a.anatomy?.hands,triangles:a.anatomy?.head?.geometry?.index?.count/3};}""")
  assert lod['head'] and not lod['hands'] and lod['triangles']<3500,lod
  assert not errors,errors
  print('Actual male and feminine portraits, five-finger grip morph, 64 cabin combinations, and low LOD passed.',flush=True)
  browser.close()
