import functools,http.server,threading,base64,time,sys
from pathlib import Path
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'scratch';out.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
  threading.Thread(target=sv.serve_forever,daemon=True).start()
  p=b.new_page(viewport={'width':960,'height':560},service_workers='block');err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=120000)
  p.locator('#splashStart').wait_for(timeout=120000)
  p.evaluate("""()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});lab.setSize(440,300);window.sc=new THREE.Scene();sc.background=new THREE.Color(0xc6d0df);sc.add(new THREE.HemisphereLight(0xffffff,0x4d5b68,2));let l=new THREE.DirectionalLight(0xffffff,3.0);l.position.set(4,6,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(38,440/300,.03,100);const road=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x626a72}));road.rotation.x=-Math.PI/2;sc.add(road)}""")
  ids=p.evaluate('NFS_GAME.cars.map(c=>c.id)');styles=p.evaluate('Object.keys(NFSCarModels.rimStyles)')
  if '--restored' in sys.argv: ids=['fx','bolan','corolla','sunny','civic01','santro2000'];styles=[]
  for id,style in [(x,'factory') for x in ids]+[('w123',x) for x in styles]:
   result=p.evaluate("""async ({id,style})=>{const spec=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(spec,'#24436b',{detail:'race',livery:style==='factory'?{}:{rimStyle:style,rimColor:'#b5bcc7',rimFinish:'metallic'}});if(!g.userData.isExternalGLB)throw Error('wrong asset');sc.add(g);for(const w of g.userData.wheels){w.rotation.x=1.08;if(w.userData.front&&style==='factory')w.rotation.y=.22;}g.updateMatrixWorld(true);const w=g.userData.wheels.find(w=>w.userData.front&&w.position.x>0);const c=w.getWorldPosition(new THREE.Vector3());let side=style==='factory'?1.65:1.7;cam.position.set(c.x+side,c.y+.26,c.z+(style==='factory'?.75:.27));cam.lookAt(c.x,c.y+.05,c.z);lab.render(sc,cam);const png=lab.domElement.toDataURL('image/png');sc.remove(g);return png;}""",{'id':id,'style':style})
   (out/f'wheel-grid-{id}-{style}.png').write_bytes(base64.b64decode(result.split(',')[1]))
  assert not err,err;p.close();sv.shutdown()
 b.close()
def sheet(items,cols,name):
 w,h=440,322;im=Image.new('RGB',(w*cols,h*((len(items)+cols-1)//cols)),(25,32,40));d=ImageDraw.Draw(im)
 for i,(id,style) in enumerate(items):
  x,y=(i%cols)*w,(i//cols)*h
  im.paste(Image.open(out/f'wheel-grid-{id}-{style}.png'),(x,y));d.text((x+8,y+303),id if style=='factory' else style,fill='white')
 im.save(out/name,quality=91)
sheet([(x,'factory') for x in ids],3 if '--restored' in sys.argv else 4,'6-restored-stock-tyres.jpg' if '--restored' in sys.argv else '24-stock-wheel-audit.jpg')
if styles: sheet([('w123',x) for x in styles],5,'10-rim-styles.jpg')
print('Actual race-model wheel contact sheets captured: 24 stock wheels, ten custom styles')
