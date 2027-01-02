"""Batch A integrity: decode final panes and ensure unrelated GLB data is unchanged."""
import json,struct,subprocess,pathlib
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely.geometry import Polygon
from shapely.ops import unary_union
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='e26aa7581756a97bf59296ea0866f24e507c496a'
ids={'fx':'windowglass','mehran':'Gray_Glass','khyber':'Glass','bolan':'Material_326','starlet':'Material.002','hilux':'material_6_16'}
def unwrap(data):
    n=struct.unpack_from('<I',data,12)[0]
    j=json.loads(data[20:20+n]); blen=struct.unpack_from('<I',data,20+n)[0]
    return j,data[28+n:28+n+blen]
output=ROOT/'scratch-window-a-post.json'
subprocess.run(['node','tools/window-fleet-a-dump.cjs',str(output)],cwd=ROOT,check=True)
after=json.loads(output.read_text())
for id,meshes in after.items():
    rel=f'assets/models/{id}.glb'
    before,binary=unwrap(subprocess.check_output(['git','show',f'{BASE}:{rel}'],cwd=ROOT))
    current,new_binary=unwrap((ROOT/rel).read_bytes())
    assert new_binary[:len(binary)]==binary,(id,'original binary modified')
    if id=='mehran':
        assert before['nodes'][2]['mesh']==2 and 'mesh' not in current['nodes'][2]
        del before['nodes'][2]['mesh'] # detached only the dedicated opaque inner windshield
    assert before['nodes']==current['nodes'] and before['scenes']==current['scenes'],(id,'vehicle transform changed')
    assert before['accessors']==current['accessors'][:len(before['accessors'])]
    assert before['bufferViews']==current['bufferViews'][:len(before['bufferViews'])]
    for a,b in zip(before['materials'],current['materials']):
        if id=='bolan' and a.get('name')=='Material_326':
            a=dict(a,name='windowglass')
        assert a==b,(id,'other material changed')
    changed=0
    for a,b in zip(before['meshes'],current['meshes']):
        for old,new in zip(a['primitives'],b['primitives']):
            if old==new:continue
            assert before['materials'][old['material']]['name']==ids[id],(id,'non-glass primitive modified')
            assert old['material']==new['material'] and set(new['attributes'])==set(old['attributes'])
            changed+=1
    assert changed>0
    for m in meshes:
        p=np.array(m['p']);tri=np.array(m['tri']).reshape(-1,3);n=np.array(m['n'])
        assert np.all(np.isfinite(p)) and np.all(np.isfinite(n))
        scale=np.ptp(p,axis=0).max(); pairs=np.array(list(cKDTree(p).query_pairs(scale*.0002))).reshape(-1,2)
        edges=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]],pairs])
        _,lab=connected_components(coo_matrix((np.ones(len(edges)),(edges[:,0],edges[:,1])),shape=(len(p),len(p))),directed=False)
        for k in sorted(set(lab)):
            q=p[lab==k];t=tri[lab[tri[:,0]]==k]
            if len(q)<3:continue
            _,_,v=np.linalg.svd(q-q.mean(0),full_matrices=False);r=(p-q.mean(0))@v.T
            poly=[Polygon(r[j,:2]) for j in t];poly=[q for q in poly if q.is_valid and q.area>1e-12]
            U=unary_union(poly);ratio=sum(q.area for q in poly)/U.area
            assert abs(ratio-1)<.015,(id,m['name'],k,ratio)
    print(id,changed,'pane primitives updated; original binary/transforms/non-glass exact; single-skin coverage PASS')
