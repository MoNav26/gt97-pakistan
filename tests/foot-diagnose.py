import functools,http.server,threading,json,base64,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
(root/'scratch').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  p=browser.new_page(viewport={'width':850,'height':600},service_workers='block');p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=180000);p.locator('#splashStart').wait_for();p.evaluate('GTDrivers.preload(GTDrivers.normalize())')
  p.evaluate('''()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});lab.setSize(650,420);window.sc=new THREE.Scene();sc.background=new THREE.Color(0x9ebbd5);sc.add(new THREE.HemisphereLight(0xffffff,0x60666b,2));let l=new THREE.DirectionalLight(0xffffff,2.8);l.position.set(-3,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(48,650/420,.028,200);}''')
  ids=sys.argv[1:] or p.evaluate('NFS_GAME.cars.map(c=>c.id)')
  result=[]
  for id in ids:
   out=p.evaluate('''async id=>{const c=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const out=[];for (const profile of [{height:50},{height:100},{body:'feminine',height:100,outfit:'kurta'}]){const g=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true});sc.add(g);g.updateMatrixWorld(true);const original=[];g.traverse(o=>{if(o.isMesh&&o.visible&&!/shadow|wheel|tire|tyre|rim|neon|glow|light/i.test(o.name+' '+(o.material?.name||'')))original.push(o)});GTDrivers.install(g,c,GTDrivers.normalize(profile),{});const a=g.userData.driver;if(!a)return null;g.updateMatrixWorld(true);const V=()=>new THREE.Vector3(),v=V(),min=new THREE.Vector3(99,99,99),max=new THREE.Vector3(-99,-99,-99),feet=new THREE.Box3(),legs=new THREE.Box3();const r=new THREE.Raycaster();const item={id,profile,fit:a.fit,groups:{},bounds:{},ray:[],ankles:{},sampleCount:0};const check=(x,z)=>{r.set(new THREE.Vector3(x,-.15,z),new THREE.Vector3(0,1,0));r.far=2;const hits=r.intersectObjects(original,false).map(h=>[Math.round(h.point.y*1000)/1000,h.object.name||h.object.material?.name]);return hits.slice(0,4)};for(const s of ['L','R']){let f=a.bones['Foot'+s].getWorldPosition(V());item.ankles[s]=f.toArray();for(const dx of [-.035,0,.035])for(const dz of [0,.10,.19])item.ray.push({x:f.x+dx,z:f.z+dz,hits:check(f.x+dx,f.z+dz)})}a.group.traverse(o=>{if(!o.isMesh)return;let q=o;let name='misc';while(q){let n=q.name||'';if(/_feet/i.test(n)){name='feet';break}if(/_legs/i.test(n)){name='legs';break}if(/_body/i.test(n)){name='body';break}if(/_head/i.test(n)){name='head';break}q=q.parent}const b=new THREE.Box3();for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);b.expandByPoint(v)};if(!item.groups[name])item.groups[name]=new THREE.Box3();item.groups[name].union(b);if(name==='feet'||name==='legs'){if(name==='feet')feet.union(b);else legs.union(b)}});item.groups=Object.fromEntries(Object.entries(item.groups).map(([k,b])=>[k,[b.min.toArray(),b.max.toArray()]]));item.bounds.feet=[feet.min.toArray(),feet.max.toArray()];item.bounds.legs=[legs.min.toArray(),legs.max.toArray()];if(profile.height===50){cam.position.set(-3,.17,.7);cam.lookAt(0,.25,0);lab.render(sc,cam);item.shot=lab.domElement.toDataURL('image/jpeg',.84);cam.position.set(-2.7,-.8,-.2);cam.lookAt(0,.35,0);lab.render(sc,cam);item.under=lab.domElement.toDataURL('image/jpeg',.84)}out.push(item);sc.remove(g);}return out}''',id)
   assert out,id
   for o in out:
    for k in ['shot','under']:
     if k in o: (root/'scratch'/f'foot-{id}-{k}.jpg').write_bytes(base64.b64decode(o.pop(k).split(',')[1]))
    print(id,o['profile'],'feet',o['bounds']['feet'],'legs',o['bounds']['legs'],'ray',[(round(x['x'],2),round(x['z'],2),x['hits'][:1]) for x in o['ray'][::3]],flush=True);result.append(o)
  (root/'scratch'/'foot-measured.json').write_text(json.dumps(result,indent=2));browser.close()

