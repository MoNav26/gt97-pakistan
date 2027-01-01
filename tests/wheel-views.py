import functools,http.server,threading,base64,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];label=sys.argv[1];capture=root/'scratch';capture.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
  threading.Thread(target=sv.serve_forever,daemon=True).start()
  p=b.new_page(viewport={'width':960,'height':560},service_workers='block');err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=120000)
  p.locator('#splashStart').wait_for(timeout=120000)
  p.evaluate("""()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});lab.setSize(960,560);window.sc=new THREE.Scene();sc.background=new THREE.Color(0xc4d0e1);sc.add(new THREE.HemisphereLight(0xffffff,0x4d5b68,2));let l=new THREE.DirectionalLight(0xffffff,3.2);l.position.set(4,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(38,960/560,.03,100);const road=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x626a72}));road.rotation.x=-Math.PI/2;sc.add(road)}""")
  for id in ['w123','merc70'] if label=='before' else ['w123']:
   for angle,pose,spin,steer in [('side',[5.5,1.15,0],0,0),('front',[4.3,1.06,3.7],1.08,.30),('rear',[4.4,.85,-3.6],2.0,.0),('detail',[2.4,.69,2.70],2.8,.25)]:
    result=p.evaluate("""async ({id,pose,spin,steer,angle})=>{const spec=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(spec,'#24436b',{detail:'race'});if(!g.userData.isExternalGLB)throw Error('wrong asset');sc.add(g);for(const w of g.userData.wheels){w.rotation.x=spin;if(w.userData.front)w.rotation.y=steer;}cam.position.set(...pose);cam.lookAt(angle==='detail'?.66:0,angle==='detail'?.4:.75,angle==='detail'?1.55:0);lab.render(sc,cam);const png=lab.domElement.toDataURL('image/png');sc.remove(g);return png;}""",{'id':id,'pose':pose,'spin':spin,'steer':steer,'angle':angle})
    (capture/f'{label}-{id}-{angle}.png').write_bytes(base64.b64decode(result.split(',')[1]))
  assert not err,err;p.close();sv.shutdown()
 b.close()
print('Actual race model wheel views captured',label)
