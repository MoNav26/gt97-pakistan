import json,urllib.parse,urllib.request,concurrent.futures,time
from pathlib import Path
boxes={'gwadar':(25.07,62.26,25.20,62.41),'saltrange':(32.66,72.55,32.88,72.84),'swat':(34.69,72.28,34.87,72.50),'hunza':(36.23,74.54,36.39,74.78)}
allow='motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service'
def fetch(item):
 c,b=item
 q=f'[out:json][timeout:55];way["highway"~"^({allow})$"]({",".join(map(str,b))});out geom;'
 for host in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
  try:
   url=host+'?'+urllib.parse.urlencode({'data':q})
   req=urllib.request.Request(url,headers={'User-Agent':'GrandTrunk97-OSM-TrackBuilder/1.0 (https://github.com/MoNav26/gt97-pakistan)'})
   with urllib.request.urlopen(req,timeout=65) as r:data=json.load(r)
   roads=[]
   for el in data['elements']:
    t=el.get('tags',{})
    if t.get('access') in ('private','no','customers') or t.get('motorcar') in ('no','private') or t.get('motor_vehicle') in ('no','private') or t.get('service') in ('parking_aisle','driveway','drive-through') or t.get('surface') in ('sand','mud','dirt','earth','unpaved','grass','ground') or t.get('construction') is not None:continue
    if not el.get('geometry') or len(el['nodes'])!=len(el['geometry']):continue
    roads.append([el['id'],t,[[n,p['lat'],p['lon']] for n,p in zip(el['nodes'],el['geometry'])]])
   if not roads:raise ValueError('No roads returned')
   Path(f'scratch/osm-{c}.online.json').write_text(json.dumps({'roads':roads},ensure_ascii=False,separators=(',',':')),'utf8')
   print(c,len(roads),'road ways',flush=True);return
  except Exception as exc:print(c,host,type(exc).__name__,str(exc)[:150],flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(fetch,boxes.items()))
