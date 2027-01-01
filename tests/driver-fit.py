"""Driver fit using the actual models and visible skinned vertices.
Checks swept sole, legs, accessories, body, cabin-restoration and original
underside cover in a full roster matrix. Run through served game entrypoint."""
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
  page=browser.new_page(viewport={'width':850,'height':600},service_workers='block');errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=180000);page.locator('#splashStart').wait_for();page.evaluate('GTDrivers.preload(GTDrivers.normalize())')
  page.evaluate('''()=>{window.lab=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});lab.setSize(560,340);window.sc=new THREE.Scene();sc.background=new THREE.Color(0xa6b9cc);sc.add(new THREE.HemisphereLight(0xffffff,0x60666b,2));let l=new THREE.DirectionalLight(0xffffff,2.8);l.position.set(-3,5,3);sc.add(l);window.cam=new THREE.PerspectiveCamera(45,560/340,.028,200);}''')
  ids=sys.argv[1:] or page.evaluate('NFS_GAME.cars.map(c=>c.id)')
  results=[];bad=[]
  for ident in ids:
   out=page.evaluate('''async id=>{
    const c=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const V=()=>new THREE.Vector3(),out=[],floorCache=new Map();
    const profiles=[
     {height:50}, {height:100,headwear:'pakol',outfit:'street'},
     {height:0,outfit:'smart',watch:'steel',drivingStyle:'sport'},
     {body:'feminine',height:100,headwear:'dupatta',outfit:'kurta',eyewear:'aviator'},
     {body:'feminine',height:0,outfit:'smart',watch:'leather'},
     {...GTDrivers.npc(id+'|1'),height:100,rival:true},
     {...GTDrivers.npc(id+'|2'),height:0,rival:true},
     {body:'masculine',outfit:'kurta',height:100,rival:true}];
    for(let pi=0;pi<profiles.length;pi++){
     const profile=profiles[pi],g=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true});sc.add(g);const gs=g.scale.toArray(),a=GTDrivers.install(g,c,GTDrivers.normalize(profile),{},!!profile.rival);
     if(!a)return null;g.updateMatrixWorld(true);
     const parts=[],floorMeshes=[];g.traverse(o=>{if(!o.isMesh||!o.visible)return;let inside=false;for(let q=o;q;q=q.parent){if(q===a.group){inside=true;break}}
      if(!inside&&!/shadow|wheel|tyre|tire|rim|neon|glow|light|glass|mirror|steer/i.test(o.name+' '+(o.material?.name||''))&&o.material?.opacity===1)floorMeshes.push(o);
     });a.group.traverse(o=>{if(!o.isMesh)return;let q=o,region='other';while(q&&q!==a.group){if(/_feet/i.test(q.name)){region='feet';break}if(/_legs/i.test(q.name)){region='legs';break}q=q.parent}parts.push([o,region]);});
     const item={id,profile,fit:a.fit,scale:a.group.scale.toArray(),clearance:99,legClearance:99,roofClearance:99,sideClearance:99,holes:0,lowerBounds:[],badPose:[],cup:[],shots:[]};
     // Reuse actual ray intersections in stable local coordinates. No floor
     // check treats the entire car's bounding box as a solid shell.
     const r=new THREE.Raycaster(),cache=floorCache,ray=xz=>{
      const [x,z]=xz,k=(x*25).toFixed(0)+'/'+(z*25).toFixed(0);if(cache.has(k))return cache.get(k);
      r.set(new THREE.Vector3(x,-.08,z),new THREE.Vector3(0,1,0));r.far=2;
      const hits=r.intersectObjects(floorMeshes,false).filter(h=>h.point.y>.06&&h.point.y<a.fit.roof*.60);
      const y=hits[0]?.point?.y??null;cache.set(k,y);return y;
     };const sample=()=>{
      const ct=new THREE.Box3().setFromObject(a.group,true),feet=[],legs=[],v=V();
      for(const [o,region] of parts){if(!o.visible||!(region==='feet'||region==='legs'))continue;const verts=o.geometry.attributes.position.count;
       for(let i=0;i<verts;i+=(region==='feet'?1:5)){o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);if(region==='feet')feet.push(v.clone());else legs.push(v.clone());}
      }
      const footbox=new THREE.Box3();for(const q of feet)footbox.expandByPoint(q);const mb=(verts,depth)=>{
       let margin=99,holes=0;const sampled=new Map();for(const q of verts){
        if(q.y>footbox.min.y+depth)continue;
        const k=Math.round(q.x*12.5)+'/'+Math.round(q.z*12.5);if(!sampled.has(k)||sampled.get(k).y>q.y)sampled.set(k,q);
       }
       for(const q of sampled.values()){const y=ray([q.x,q.z]);if(y==null){holes++;continue;}margin=Math.min(margin,q.y-y);}
       return [margin,holes];
      };
      const [footMargin,holes]=mb(feet,.09),[legMargin]=mb(legs,.26);return {footMargin,legMargin,holes,roof:a.fit.roof-ct.max.y,side:Math.min(ct.min.x+a.fit.w/2,a.fit.w/2-ct.max.x),bounds:[footbox.min.toArray(),footbox.max.toArray()]};
     };
     for(const [index,pose] of [{steer:0,speed:105,gear:3},{steer:-.95,lean:-.23,speed:115,drift:.5,gear:4},{steer:.95,lean:.23,speed:95,gear:3,braking:true},{steer:0,speed:70,gear:2,braking:true}].entries()){
      for(let n=0;n<4;n++)GTDrivers.update(a,pose,.12,index+n*.12,'high',true);g.updateMatrixWorld(true);
      const q=sample();item.clearance=Math.min(item.clearance,q.footMargin);item.legClearance=Math.min(item.legClearance,q.legMargin);item.roofClearance=Math.min(item.roofClearance,q.roof);item.sideClearance=Math.min(item.sideClearance,q.side);item.holes+=q.holes;item.lowerBounds.push(q.bounds);
      if(q.footMargin<.012||q.legMargin<0||q.roof<0||q.side<0||q.holes)item.badPose.push([index,q]);
     }
     if(pi===0){a.group.visible=true;for(const [key,x,y,z] of [['front',-2.6,1.7,3.7],['rear',-3.1,1.6,-3.7],['side',-3.5,.53,0],['under',-1.8,-1.7,0]]){
      cam.position.set(x,y,z);cam.lookAt(0,.65,0);lab.render(sc,cam);item.shots.push([key,lab.domElement.toDataURL('image/jpeg',.85)])}}
     if(!profile.rival){GTDriverCockpit.setActive(g,true,{car:c});GTDriverCockpit.setActive(g,false);item.restored=a.group.visible&&JSON.stringify(g.scale.toArray())===JSON.stringify(gs);}
     item.good=item.scale.every(x=>x===1)&&item.badPose.length===0&&item.restored!==false;
     out.push(item); GTDrivers.dispose(a);sc.remove(g);
    } return out;
   }''',ident)
   assert out,ident
   for o in out:
    for key,data in o.pop('shots'):(root/'scratch'/f'v87-fit-{ident}-{key}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
    results.append(o)
    if not o['good']:bad.append(o)
   print(ident,'min sole',round(min(x['clearance'] for x in out),3),'min leg',round(min(x['legClearance'] for x in out),3),'roof',round(min(x['roofClearance'] for x in out),3),'side',round(min(x['sideClearance'] for x in out),3),'holes',sum(x['holes'] for x in out),'failed',sum(not x['good'] for x in out),flush=True)
  (root/'scratch'/'driver-fit-report.json').write_text(json.dumps(results,indent=2));browser.close()
  assert not errors,errors
  if bad:
   print('Failures',[(x['id'],x['profile'],x['badPose']) for x in bad],flush=True)
   raise SystemExit(2)
  print('PASS',len(results),'profiles × 4 poses; all floors, roofs, side clearance and restored camera checked.',flush=True)

