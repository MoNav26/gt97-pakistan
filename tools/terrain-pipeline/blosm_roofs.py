"""Run in Blender background mode. Build route-local roofs with Blosm 2.9."""
import bpy
import addon_utils
import json
import math
import random
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
CACHE.mkdir(exist_ok=True, parents=True)
if not bpy.app.background:
    raise RuntimeError('This baker requires a separate background Blender process')
BL = 'bl_ext.user_default.blosm'
if BL not in bpy.context.preferences.addons:
    addon_utils.enable(BL, default_set=True)
if BL not in bpy.context.preferences.addons:
    raise RuntimeError('Install the Blender extension bl_ext.user_default.blosm first')
from bl_ext.user_default.blosm import gui
from bl_ext.user_default.blosm.util.transverse_mercator import TransverseMercator

bpy.context.preferences.addons[BL].preferences.dataDir = str(CACHE)
streets = json.loads((ROOT / 'vendor/street-data.js').read_text('utf8').split(' = ', 1)[1].strip().rstrip(';'))
routes = json.loads((ROOT / 'tools/osm_routes.json').read_text('utf8'))
# A temporary, non-overlapping layout keeps both carriageways apart in Blosm.
# Preserve the metric footprint from the shipped, smoothed road frame, with
# lateral = Blender X and longitudinal = Blender Y. No invented OSM uploads.
def offset(i):
    return ((i % 30 - 15) * 400, (i // 30 - 12) * 128)

def osm_xml(city, data, projection):
    xml = ET.Element('osm', version='0.6', generator='Grand Trunk local roof baker')
    node = 0
    ways = []
    for i, (segment, height, *ring) in enumerate(data):
        points = list(dict.fromkeys(zip(ring[::2], ring[1::2])))
        if len(points) < 3:
            continue
        dx, dz = offset(i)
        refs = []
        for x, z in points:
            lat, lon = projection.toGeographic(x + dx, z + dz)
            node += 1
            refs.append(str(node))
            ET.SubElement(xml, 'node', id=str(node), lat=f'{lat:.10f}', lon=f'{lon:.10f}')
        way = ET.Element('way', id=str(100000+i))
        ways.append(way)
        for ref in refs + refs[:1]:
            ET.SubElement(way, 'nd', ref=ref)
        seed = (i * 37 + segment * 11) % 100
        # Modern flat concrete roofs dominate urban districts. Pitched
        # roofs occur frequently in Murree, and occasionally on simpler lots.
        pitch = city == 'murree' or (seed < 13 and len(points) <= 5)
        shape = ('hipped' if seed%2 else 'gabled') if pitch else 'flat'
        roof_h = (1.8 + (seed % 6)*.19) if pitch else 0
        for k,v in {'name':f'gt_{i}', 'building':'yes', 'height':str(8+roof_h),
                    'roof:height':str(roof_h), 'roof:shape':shape}.items():
            ET.SubElement(way, 'tag', k=k, v=v)
    xml.extend(ways)
    path = CACHE / (city+'.osm')
    ET.ElementTree(xml).write(path, encoding='utf-8', xml_declaration=True)
    return path

def bake(city, buildings):
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
    scene = bpy.context.scene
    lat, lon, _ = routes[city]['points'][0]
    scene['lat'], scene['lon'] = lat, lon
    scene.property_unset('blosm')
    cfg = scene.blosm
    cfg.progressiveImport = False
    cfg.setupScript = ''
    cfg.terrainObject = ''
    cfg.coordinatesAsFilter = False
    gui.addDefaultLevels()
    random.seed(1729)
    cfg.dataType = 'osm'
    cfg.osmSource = 'file'
    cfg.osmFilepath = str(osm_xml(city, buildings, TransverseMercator(lat=lat,lon=lon)))
    cfg.mode = '3Dsimple'
    cfg.singleObject = False
    cfg.loadMissingMembers = False
    for key in ('buildings','water','forests','vegetation','highways','railways'):
        setattr(cfg, key, key == 'buildings')
    if bpy.ops.blosm.import_data() != {'FINISHED'}:
        raise RuntimeError('Blosm could not construct '+city)
    bpy.context.view_layer.update()
    rows = [None]*len(buildings)
    for obj in scene.objects:
        if obj.type != 'MESH' or not obj.name.startswith('gt_'):
            continue
        idx = int(obj.name[3:].split('.')[0])
        dx, dz = offset(idx)
        verts = []
        for v in obj.data.vertices:
            x,z,y = obj.matrix_world @ v.co
            verts.append([round(x-dx,2),round(max(0,y-8),2),round(z-dz,2)])
        tris = []
        for t in obj.data.loop_triangles:
            # A pitched roof may share a triangular end with a wall. Clamping
            # the low wall vertices to the eave closes it without duplicate walls.
            if max((obj.matrix_world @ obj.data.vertices[j].co).z for j in t.vertices) < 7.99:
                continue
            tris.append(list(t.vertices))
        if tris and all(abs(x)<=161 and y<9 and abs(z)<40 for x,y,z in verts):
            rows[idx] = [verts,tris]
    count = sum(bool(r) for r in rows)
    print(f'Blosm {city}: imported {count}/{len(rows)} mapped roofs',flush=True)
    if not count:
        raise RuntimeError('Missing Blosm outputs: '+str([(o.name,list(o.keys())) for o in list(scene.objects)[:3]]))
    (CACHE / (city+'.json')).write_text(json.dumps(rows),'utf8')

for key, data in streets.items():
    bake(key, data['buildings'])
