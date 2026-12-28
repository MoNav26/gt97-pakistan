"""Download only the building inputs for an urbn3d race extract.

From the game root, use the urbn3d venv to run this file with CITY and the
path to a local urbn3d checkout (tested on 806b9e4). Does not build the
standalone viewer or download rail, satellite, airport or street datasets.
"""
import json
import os
from pathlib import Path
import subprocess
import sys

import numpy as np

game = Path(__file__).resolve().parents[1]
name, repo = sys.argv[1].lower(), Path(sys.argv[2]).resolve()
points = json.loads((game / 'tools/osm_routes.json').read_text())[name]['points']
lat, lon = (round((min(a) + max(a)) / 2, 4) for a in list(zip(*points))[:2])
work = repo / 'work' / name
tools = repo / 'tools'
os.chdir(repo)
sys.path.insert(0, str(tools))
from new_city import metres_in_a_degree
from get_maps import box_around, fetch
from city import read_city

meta = repo / 'cities' / name / 'city.json'
if not meta.exists():
    meta.parent.mkdir(parents=True, exist_ok=True)
    kx, kz = metres_in_a_degree(lat)
    meta.write_text(json.dumps(dict(name={'en':name.title()}, lat=lat, lon=lon,
        metresPerLon=kx, metresPerLat=kz, country='PK', timeZone='Asia/Karachi',
        drivesOnRight=False, squares=[-2,-2,4,4],
        pictures=dict(soil=[-3500,-3500,7000], land=[-45000,-45000,90000])), indent=2))
city = read_city(name)
(work / 'ov').mkdir(parents=True, exist_ok=True)
bounds = box_around(city, city.west, city.north, city.east, city.south)
print(name, bounds, flush=True)
fetch('building', bounds, work / 'ov/building.parquet')
if not (work / 'heights.npz').exists():
    subprocess.run([sys.executable, tools/'get_heights.py', name, work], check=True)

# build_city reads the city and work directory at import time. Use its real
# footprint subdivision, height estimation and quantizers for a compact feed.
sys.argv[1:] = [name, str(work)]
import build_city as model
blocks = model.boxes((0, 1))
h = model.heights(blocks, model.height_map(), np.random.default_rng(4))
x,z,w,d,a,area,tag,floors,low = blocks.T
keep = ~((area > model.SITE) & np.isnan(tag) & ~(floors > 0) & (low == 0))
far = np.column_stack((np.round(x).astype('<i2').view(np.uint8).reshape(-1,2),
                       np.round(z).astype('<i2').view(np.uint8).reshape(-1,2),
                       model.q_size(w),model.q_size(d),model.q_ang(a),model.q_high(h)))[keep]
(work/'race-far.bin').write_bytes(far.tobytes())
print(name, len(far), 'building volumes')
