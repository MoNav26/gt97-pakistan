import json, math, random, sys, time
from pathlib import Path
import numpy as np, networkx as nx
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from shapely.geometry import LineString
rng=random.Random(97)
specs={'gwadar':(25.126,62.326,6500,2736),'saltrange':(32.758,72.705,9200,3840),'swat':(34.795,72.365,6600,2736),'hunza':(36.316,74.648,9000,3752)}
classes={'motorway':1,'motorway_link':1.05,'trunk':1.04,'trunk_link':1.1,'primary':1.08,'primary_link':1.16,'secondary':1.13,'secondary_link':1.22,'tertiary':1.22,'tertiary_link':1.3,'unclassified':1.4,'residential':1.55,'living_street':1.8,'service':2.25}
def metric(coords,lat,lon):
 a=np.array(coords);return np.c_[(a[:,1]-lon)*111320*np.cos(np.radians(lat)),(a[:,0]-lat)*110540]
def makegraph(city,lat,lon):
 rows=json.loads(Path(f'scratch/osm-{city}.online.json').read_text('utf8')); g=nx.DiGraph(); coords={}
 for wid,t,nodes in rows['roads']:
  if t.get('highway')=='service' and not t.get('name') and not t.get('name:en'):continue
  for a,b in zip(nodes,nodes[1:]):
   ai,bi=a[0],b[0];coords[ai]=a[1:];coords[bi]=b[1:];p,q=metric([a[1:],b[1:]],lat,lon);d=float(np.linalg.norm(q-p))
   if d<.05:continue
   h=t['highway'];o=t.get('oneway','').lower();one=o in ('yes','1','true','-1') or (h in ('motorway','motorway_link') and o!='no') or t.get('junction')=='roundabout'
   cost=d*classes[h]
   dat={'distance':d,'weight':cost,'way':wid,'tags':t}
   if o!='-1':g.add_edge(ai,bi,**dat)
   if not one or o=='-1':g.add_edge(bi,ai,**dat)
 ug=g.to_undirected();g=g.subgraph(max(nx.strongly_connected_components(g),key=len)).copy();ug=g.to_undirected()
 print(city,'graph',len(g),g.number_of_edges(),'junctions',sum(ug.degree(n)>2 for n in ug),flush=True)
 # collapse chains: every node with physical degree !=2, plus every ~150m anchor
 junc={n for n in ug if ug.degree(n)!=2}
 gg=nx.DiGraph()
 for u in junc:
  for v in g.successors(u):
   nodes=[u,v];prev=u;cur=v
   for _ in range(10000):
    if cur in junc:break
    ns=[i for i in g.successors(cur) if i!=prev]
    if len(ns)!=1 or ns[0] in nodes:break
    prev,cur=cur,ns[0];nodes.append(cur)
   if cur==u or cur not in junc:continue
   ed=[g[a][b] for a,b in zip(nodes,nodes[1:])]
   dist=sum(e['distance'] for e in ed);wt=sum(e['weight'] for e in ed)
   if gg.has_edge(u,cur) and gg[u][cur]['weight']<=wt:continue
   gg.add_edge(u,cur,path=nodes,distance=dist,weight=wt)
 return rows,g,gg,coords
def smooth_fit(raw,N):
 p=np.array(raw);closed=np.vstack([p,p[0]]);dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(closed,axis=0),axis=1))]
 length=dist[-1];ds=length/N;t=np.arange(N)*ds
 raw=np.c_[np.interp(t,dist,closed[:,0]),np.interp(t,dist,closed[:,1])]
 p=gaussian_filter1d(raw,max(3,17/ds),axis=0,mode='wrap')
 def resample(p):
  cl=np.r_[p,p[:1]];d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(cl,axis=0),axis=1))];t=np.arange(N)*d[-1]/N
  return np.c_[np.interp(t,d,cl[:,0]),np.interp(t,d,cl[:,1])]
 p=resample(p)
 def angle(p):
  v=np.roll(p,-1,axis=0)-p;h=np.arctan2(v[:,0],v[:,1]);return np.angle(np.exp(1j*(np.roll(h,-1)-h)))
 for it in range(90):
  turn=angle(p)
  if np.max(abs(turn))<.078:break
  risk=gaussian_filter1d(np.maximum(abs(turn)-.05,0),3,mode='wrap')
  w=np.clip(risk*8,0,.5)[:,None]
  p+=w*(gaussian_filter1d(p,5,mode='wrap',axis=0)-p)
  if it%4==0:p=resample(p)
 p=resample(p);turn=angle(p)
 # Need independently straight natural seam (at least 150m). Find minimum cumulative bend and favor straight grade later.
 costs=np.array([np.sum(np.abs(turn[(i+np.arange(-35,65))%N])) for i in range(0,N,4)])
 start=np.argmin(costs)*4
 p=np.roll(p,-start,axis=0)
 rawtree=cKDTree(raw);dev=rawtree.query(p)[0]
 pairs=cKDTree(p).query_pairs(22,output_type='ndarray')
 di=np.abs(pairs[:,1]-pairs[:,0]);pairs=pairs[np.minimum(di,N-di)>max(20,round(35/ds))]
 return p,dict(length=length,ds=ds,smoothLength=float(np.linalg.norm(np.roll(p,-1,axis=0)-p,axis=1).sum()), maxturn=float(max(abs(turn))),gridturn=float(costs.min()),badpairs=len(pairs),rms=float(np.sqrt(np.mean(dev**2))),p95=float(np.percentile(dev,95)),maxdev=float(max(dev)))
def candidates(city):
 lat,lon,target,N=specs[city];rows,g,gg,coords=makegraph(city,lat,lon);print(city,'compressed',len(gg),gg.number_of_edges(),flush=True)
 nodes=list(gg.nodes());xy=metric([coords[n] for n in nodes],lat,lon)
 # anchor junctions within relevant central area; traverse broad enough to encounter distinct places
 allowed=np.where(np.linalg.norm(xy,axis=1)<(6500 if city=='saltrange' else 4900))[0]
 if len(allowed)<3: allowed=np.arange(len(nodes))
 seen=set();results=[]
 attempts=1200 if city=='hunza' or city=='saltrange' else 600
 for loop in range(attempts):
  a=int(rng.choice(allowed)); d=np.linalg.norm(xy-xy[a],axis=1)
  nearby=np.where((d>target*.15)&(d<target*.47))[0]
  if not len(nearby):continue
  b=int(rng.choice(nearby));u,v=nodes[a],nodes[b]
  try:
   p=nx.shortest_path(gg,u,v,weight='weight')
   if len(p)<2:continue
   aa=set(p[1:-1]);ee=set(zip(p,p[1:]));rev={(b,a) for a,b in ee}
   view=nx.subgraph_view(gg,filter_node=lambda x:x not in aa,filter_edge=lambda a,b:(a,b) not in ee and (a,b) not in rev)
   q=nx.shortest_path(view,v,u,weight='weight')
  except nx.NetworkXNoPath:continue
  cyc=p+q[1:]
  if len(cyc)<4:continue
  key=frozenset(cyc)
  if key in seen:continue
  seen.add(key)
  ed=[gg[a][b] for a,b in zip(cyc,cyc[1:])];length=sum(e['distance'] for e in ed)
  if not (target*.62<length<target*1.42):continue
  chain=[x for e in ed for x in e['path'][:-1]]
  xyz=metric([coords[n] for n in chain],lat,lon);cl=np.r_[xyz,xyz[:1]]
  if not LineString(cl).is_simple:continue
  # Penalize narrow nearly-parallel roads and tight staircase routes
  area=abs(np.sum(cl[:-1,0]*cl[1:,1]-cl[:-1,1]*cl[1:,0]))*.5
  if area<length**2*.009:continue
  pfit,stats=smooth_fit(xyz,N)
  if stats['badpairs']>0 or stats['maxturn']>.095 or stats['gridturn']>.23 or stats['maxdev']>52:continue
  names={}
  for a,b in zip(chain,chain[1:]+[chain[0]]):
   e=g[a][b]; t=e['tags'];name=t.get('name:en') or t.get('name') or t.get('ref') or t['highway']
   names[name]=names.get(name,0)+e['distance']
  score=stats['rms']+5*stats['gridturn']+abs(length-target)/400+sum(e['weight']-e['distance'] for e in ed)/length*9+stats['maxdev']*.045
  if city=='saltrange':score-=4*sum(g[a][b]['distance'] for a,b in zip(chain,chain[1:]+[chain[0]]) if g[a][b]['tags']['highway'] in ('motorway','trunk','primary'))/length
  results.append((score,stats,chain,pfit,names))
  results.sort(key=lambda x:x[0]);results=results[:8]
  if len(results)==1 or results[0][0]==score:print(city,'best',round(score,2),stats,sorted(names.items(),key=lambda r:-r[1])[:6],flush=True)
  if loop>250 and len(results)>=7:break
 if not results:print(city,'NO VALID LOOPS',flush=True);return
 data=[]
 for score,stats,chain,pfit,names in results:
  tags=[g[a][b] for a,b in zip(chain,chain[1:]+[chain[0]])]
  fitlat=lat+pfit[:,1]/110540;fitlon=lon+pfit[:,0]/(111320*np.cos(np.radians(lat)))
  data.append(dict(score=score,stats=stats,nodes=chain,coords=[coords[n] for n in chain],way_ids=[e['way'] for e in tags],tags=[e['tags'] for e in tags],fit=np.c_[fitlat,fitlon].tolist(),names=names))
 Path(f'scratch/loops-{city}.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
 print(city,'saved',len(data),flush=True)
if __name__=='__main__':
 for city in sys.argv[1:] or specs:candidates(city)
