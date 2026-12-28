"""Sample DLR WSF Evolution for the game's 1997 setting. Offline build step only."""
from pathlib import Path
import math
import urllib.request
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'scratch' / 'wsf-evolution'
CACHE.mkdir(parents=True,exist_ok=True)
def tile(lat,lon):
    return f'WSFevolution_v1_{2*math.floor(lon/2)}_{2*math.floor(lat/2)}'
def download(name):
    file = CACHE/(name+'.tif')
    if not file.exists():
        url=f'https://download.geoservice.dlr.de/WSF_EVO/files/{name}/{name}.tif'
        with urllib.request.urlopen(url,timeout=65) as response:
            data=response.read()
        if data[:2] not in (b'II',b'MM'):
            raise ValueError(name)
        file.write_bytes(data)
    return file


def period(city, route, rows, sky, road, origin, scale):
    # WSF pixels measure settlement, not the construction year of a building.
    # Require multiple late detections around the site before retiring an
    # outline. Untagged slopes and parks are candidates for open frontages.
    n, start = route['N'], route['start']
    grid = road.interpolate(start*road.length/n)
    def sample(points):
        ll = np.asarray(points)/scale + origin
        counts = np.zeros((len(points), 2),dtype=int)
        groups = {}
        for i,(lon,lat) in enumerate(ll):
            groups.setdefault(tile(lat,lon),[]).append(i)
        for name,indices in groups.items():
            with Image.open(download(name)) as image:
                dx,dy,_ = image.tag_v2[33550]
                west,north = image.tag_v2[33922][3:5]
                x,y = np.floor((ll[indices]-[west,north])/[dx,-dy]).astype(int).T
                x0,y0 = x.min()-1,y.min()-1
                values = np.asarray(image.crop((int(x0),int(y0),int(x.max()+2),int(y.max()+2))))
                for a in (-1,0,1):
                    for b in (-1,0,1):
                        cell = values[y-y0+a,x-x0+b]
                        counts[indices,0] += (cell>=1985) & (cell<=1997)
                        counts[indices,1] += cell>1997
        return counts

    def side_point(i,left,forward=0):
        dist=((i+start)%n)*road.length/n
        centre=road.interpolate(dist)
        end=road.interpolate((dist+1)%road.length)
        yaw=math.atan2(end.x-centre.x,end.y-centre.y)
        return (centre.x-left*math.cos(yaw)+forward*math.sin(yaw),
                centre.y+left*math.sin(yaw)+forward*math.cos(yaw))

    points=[side_point(i,side*35) for i in range(0,n,6) for side in (-1,1)]
    plots=len(points)
    for i,h,*ring in rows:
        points.append(side_point(i,*np.asarray(ring).reshape(-1,2).mean(axis=0)))
    points.extend((grid.x-x,grid.y+z) for x,z,*_ in sky)
    counts=sample(points)
    # Every six segments, encode the two sides of a street in one digit.
    sparse=counts[:plots,0].reshape(-1,2)<2
    verge=''.join(str(int(a)+2*int(b)) for a,b in sparse)
    def later(values):
        return [i for i,(early,late) in enumerate(values) if early<=1 and late>=3]
    omitted=later(counts[plots:plots+len(rows)])
    distant=later(counts[plots+len(rows):])
    print(city,'open road sides',sparse.sum(),'/',plots,'later plots',len(omitted),'sky',len(distant))
    return dict(year=1997, verge=verge, omit=omitted, distant=distant)
