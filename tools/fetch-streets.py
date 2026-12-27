"""Fetch the open street and building geometry near the saved route samples.
Cache raw responses outside the game. Only the reduced district profiles ship."""
import json
import pathlib
import tempfile
import time
import urllib.parse
import urllib.request

src = pathlib.Path(__file__).with_name("osm_routes.json")
out = pathlib.Path(tempfile.gettempdir()) / "gt97-osm"
out.mkdir(exist_ok=True)
for city, data in json.loads(src.read_text(encoding="utf8")).items():
    dest = out / (city + ".json")
    if dest.exists():
        continue
    coords = ",".join(f"{a:.6f},{b:.6f}" for a,b,_ in data["points"][::4])
    query = (f'[out:json][timeout:40];(way[highway~"^(primary|secondary|tertiary|residential|unclassified|trunk|living_street|primary_link|secondary_link)$"](around:42,{coords});'
             f'way[building](around:110,{coords}););out geom;')
    url = "https://overpass-api.de/api/interpreter?" + urllib.parse.urlencode(dict(data=query))
    req = urllib.request.Request(url, headers={"User-Agent": "GrandTrunk97-OSM-TrackBuilder/1.0 (https://github.com/MoNav26/nfs-ii-pakistan)"})
    try:
        with urllib.request.urlopen(req, timeout=70) as response:
            result = json.load(response)
        if not result.get("elements"):
            raise ValueError(result.get("remark", "No data"))
        dest.write_text(json.dumps(result), encoding="utf8")
        print(city,len(result["elements"]),flush=True)
    except Exception as err:
        print(city,err,flush=True)
    time.sleep(2)
