"""Real browser uses the live entry point and real race/garage model build paths."""
import functools,http.server,threading,base64,os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
before=os.environ.get('GT_OPACITY_BASELINE')
scratch=root/'scratch';scratch.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
 for label,path in ([('before',Path(before))] if before else [])+[('after',root)]:
  with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(path))) as sv:
   threading.Thread(target=sv.serve_forever,daemon=True).start()
   p=b.new_page(viewport={'width':1000,'height':600},service_workers='block');err=[]
   p.on('pageerror',lambda e:err.append(str(e)))
   p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=120000);p.locator('#splashStart').wait_for(timeout=120000)
   p.evaluate("""()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});lab.setSize(1000,600);window.sc=new THREE.Scene();sc.background=new THREE.Color(0xd3dfeb);sc.add(new THREE.HemisphereLight(0xffffff,0x4d5b68,1.9));let l=new THREE.DirectionalLight(0xffffff,2.7);l.position.set(-3,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(45,1000/600,.035,100);const road=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x62666b}));road.rotation.x=-Math.PI/2;sc.add(road);for(let i=-5;i<6;i++){const mark=new THREE.Mesh(new THREE.BoxGeometry(.035,2.2,.34),new THREE.MeshStandardMaterial({color:i%2?0xffc400:0x00bbff}));mark.position.set(-1.3,1,i*.5);sc.add(mark)}}""")
   for id in ('audi100','corolla'):
    for detail in ('race','high'):
     for angle,pose in [('side',[6.7,1.03,0]),('front',[5.7,1.55,4.8]),('rear',[5.7,1.45,-4.8])]:
      result=p.evaluate("""async ({id,detail,pose})=>{const spec=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(spec,'#39704c',{detail});if(!g.userData.isExternalGLB)throw Error('wrong asset');sc.add(g);cam.position.set(...pose);cam.lookAt(0,.76,0);lab.render(sc,cam);const png=lab.domElement.toDataURL('image/png');sc.remove(g);return png;}""",{'id':id,'detail':detail,'pose':pose})
      (scratch/f'{label}-{id}-{detail}-{angle}.png').write_bytes(base64.b64decode(result.split(',')[1]))
   if label=='after':
    p.locator('#splashStart').click(timeout=120000);p.evaluate("NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='audi100'),3,{seed:970321})");p.locator('#raceLoading').wait_for(state='hidden',timeout=180000)
    assert p.evaluate("NFS_GAME.race.player.car.id")== 'audi100'
    p.screenshot(path=str(scratch/'after-actual-audi-race.jpg'))
   assert not err,err
   p.close();sv.shutdown()
 b.close()
print('Actual entry point; before/after race and showroom materials for Audi/Corolla (3 views each), actual Audi race launch passed.')
