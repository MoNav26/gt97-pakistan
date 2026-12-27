"""Run with Python, numpy and Pillow to refresh the offline DEM atlas.
Source: AWS Terrain Tiles, https://registry.opendata.aws/terrain-tiles/
USGS SRTM and GMTED2010, NOAA ETOPO1. Negative heights are clipped to sea level.
"""
import base64
import concurrent.futures
import io
import json
import math
from pathlib import Path
import tempfile
import urllib.request

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(tempfile.gettempdir()) / "gt97-terrarium"
CACHE.mkdir(exist_ok=True)
# Zoom, half grid size, radius (metres), shortest spacing (metres).
SPECS = {
    "karachi": (10, 32, 12500, 145),
    "lahore": (10, 32, 12500, 145),
    "islamabad": (11, 64, 16000, 65),
    "peshawar": (9, 48, 54000, 270),
    "quetta": (11, 64, 16000, 65),
    "murree": (11, 64, 16000, 65),
}


def tile(key):
    z, x, y = key
    cache = CACHE / f"{z}-{x}-{y}.png"
    if not cache.is_file():
        req = urllib.request.Request(
            f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
            headers={"User-Agent": "GrandTrunk97-offline-DEM/1.0"},
        )
        with urllib.request.urlopen(req, timeout=35) as reply:
            data = reply.read()
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        cache.write_bytes(data)
    with Image.open(cache) as img:
        rgb = np.asarray(img.convert("RGB"), dtype=float)
    return rgb[:, :, 0]*256 + rgb[:, :, 1] + rgb[:, :, 2]/256 - 32768


def bake(city, points, executor):
    zoom, half, radius, spacing = SPECS[city]
    lat, lon, altitude = np.mean(points, axis=0)
    # The centre cells are close to a native DEM pixel. Cubic spacing spends
    # fewer triangles on distant ridges without coarsening the nearby valleys.
    k = np.arange(-half, half+1)
    metres = k * spacing + (k/half)**3 * (radius - half*spacing)
    n = 256 << zoom
    mid = math.radians(lat)
    north = mid + metres / 6378137
    x = (lon/360 + .5 + metres/(2*math.pi*6378137*math.cos(mid))) * n - .5
    y = (.5 - np.arcsinh(np.tan(north))/(2*math.pi)) * n - .5
    x, y = np.meshgrid(x, y)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    keys = [(zoom, i, j) for i in range(x0.min()//256, (x0.max()+1)//256+1)
            for j in range(y0.min()//256, (y0.max()+1)//256+1)]
    tiles = dict(zip(keys, executor.map(tile, keys)))
    dem = np.zeros_like(x)
    for dx in [0, 1]:
        for dy in [0, 1]:
            i, j = x0+dx, y0+dy
            weight = (1-abs(x-i))*(1-abs(y-j))
            for (_, tx, ty), array in tiles.items():
                mask = (i//256 == tx) & (j//256 == ty)
                dem[mask] += weight[mask]*array[j[mask]%256, i[mask]%256]
    dem = np.maximum(0, dem)
    low = int(np.floor(dem.min()))
    step = round((dem.max()-low)/255+0.0001, 4)
    values = np.clip(np.rint((dem-low)/step), 0, 255).astype("u1")
    print(city, len(keys), "tiles", low, "to", int(dem.max()), "m", flush=True)
    return dict(half=half, radius=radius, spacing=spacing, low=low, step=step,
                altitude=round(float(altitude), 2), data=base64.b64encode(values).decode("ascii"))


if __name__ == "__main__":
    routes = json.loads((ROOT / "tools/osm_routes.json").read_text(encoding="utf8"))
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as workers:
        baked = {name: bake(name, routes[name]["points"], workers) for name in SPECS}
    js = ROOT / "vendor/terrain.js"
    original = js.read_text(encoding="utf8")
    begin = original.index("  // BEGIN DEM\n") + len("  // BEGIN DEM\n")
    end = original.index("  // END DEM", begin)
    js.write_text(original[:begin] + "  const atlas = " + json.dumps(baked, indent=2) +
                  ";\n" + original[end:], encoding="utf8", newline="\n")
