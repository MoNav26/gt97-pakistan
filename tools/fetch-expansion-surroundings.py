import json,urllib.parse,urllib.request,concurrent.futures,math,time
from pathlib import Path
import numpy as np
def fetch(city):
 selected={'gwadar':1,'saltrange':0,'swat':4,'hunza':0}
 c=json.loads(Path(f'scratch/loops-{city}.json').read_text('utf8'))[selected[city]]
 p=np.array(c['coords']);pad=.006;lo=p.min(axis=0)-pad;hi=p.max(axis=0)+pad
 b=','.join(f'{x:.6f}' for x in [*lo,*hi]);q=f'[out:json][timeout:65];(way["building"]({b});way["natural"="water"]({b});way["waterway"~"river|riverbank|canal"]({b});relation["natural"="water"]({b});relation["waterway"="riverbank"]({b});node["place"~"city|town|village|suburb|neighbourhood|locality|hamlet"]({b}););out geom;'
 for host in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
  try:
   req=urllib.request.Request(host+'?'+urllib.parse.urlencode({'data':q}),headers={'User-Agent':'GrandTrunk97-OSM-TrackBuilder/1.0 (https://github.com/MoNav26/gt97-pakistan)'})
   with urllib.request.urlopen(req,timeout=85) as resp:data=json.load(resp)
   buildings=[];water=[];places=[]
   for el in data['elements']:
    tags=el.get('tags',{});g=el.get('geometry') or [];coords=[[x['lat'],x['lon']] for x in g if x]
    if el['type']=='node':places.append([el['id'],el['lat'],el['lon'],tags.get('name:en') or tags.get('name',''),tags.get('place')]);continue
    if el['type']=='way' and 'building' in tags and len(coords)>3 and coords[0]==coords[-1]:buildings.append([el['id'],tags,coords])
    elif el['type']=='way' and ('waterway' in tags or tags.get('natural')=='water') and len(coords)>1:water.append([el['id'],tags,coords])
    elif el['type']=='relation':
     for mem in el.get('members',[]):
      if mem.get('role')!='outer' or not mem.get('geometry'):continue
      coords=[[x['lat'],x['lon']] for x in mem['geometry'] if x]
      if len(coords)>1:water.append([mem['ref'],tags,coords])
   d={'buildings':buildings,'water':water,'places':places}
   Path(f'scratch/surroundings-{city}.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),'utf8')
   print(city,{k:len(v) for k,v in d.items()},flush=True);return
  except Exception as e:print(city,host,type(e).__name__,str(e)[:120],flush=True)
 raise RuntimeError(f'No surroundings data for {city}')
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(fetch,['gwadar','saltrange','swat','hunza']))
