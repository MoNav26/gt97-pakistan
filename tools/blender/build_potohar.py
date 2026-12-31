"""NFS II: Pakistan — Suzuki Potohar (Jimny/Samurai SJ410, 1988) 3D Builder.

Original 1997 street-tribute stylized-realistic sculpted model built on top of
`tools/blender/nfs_style_lib.py` following `assets/models/STYLE_GUIDE.md`.

Proportions: [L, W, H] = [3.42, 1.46, 1.68] m
Signature cues:
  - Upright boxy 2-door mini 4x4 jeep with flat horizontal hood & cowl louvers
  - Vertical slatted front grille flanked by twin round headlamps (1 per side)
  - Nearly vertical flat upright windshield & exposed classic door hinges
  - Bold bolted matte-black fender flares, tall ground clearance, rear mudflaps
  - Tailgate-mounted full-size spare tire & twin roof bars hitting 1.68 m height
  - Classic steel wheels, compact matte nudge bar, QTA regional plates
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

from nfs_style_lib import (
    _HAS_BPY,
    _add_beveled_box_bm,
    _add_strut_bm,
    _finish_bmesh_object,
    _join_objects,
    build_accessories,
    build_fascia_front,
    build_fascia_rear,
    build_sculpted_body,
    build_wheel,
    finalize_and_export,
    make_materials,
    reset_scene,
)


SPEC: Dict[str, Any] = {
    "id": "potohar",
    "name": "Suzuki Potohar 1988",
    "dims": [3.42, 1.46, 1.68],
    "plate_text": "GT97",
    "plate_city": "QTA",
    "plate_style": "white",
    # Heritage Potohar / SJ410 forest teal-green (recolored by Garage swatches)
    "paint_color": (0.14, 0.34, 0.25),
    "paint_metallic": 0.36,
    "paint_roughness": 0.22,
    # Tall boxy 4x4 stance: generous ground clearance & chunky steel wheels
    "wheel_z_front": 1.05,
    "wheel_z_rear": -0.96,
    "wheel_track_half": 0.640,
    "wheel_r": 0.335,
    "wheel_w": 0.185,
    "wheel_style": "steel",
    "rim_finish": "steel",
    "arch_clearance": 0.055,
    "arch_flare": 0.022,
    "subsurf_level": 1,
    "bumper_style": "matte",
    "body_style": "suv",
    "open_cabin_floor": True, "runtime_steering": True, "runtime_rearview": True,
    "seat_anchor": (0.64, -0.06, 0.24),
    # 13 stations sorted rear -> front (z span -1.52..+1.58 + spare tire & bumpers -> ~3.42 m)
    "stations": [
        # Flat upright rear tailgate face
        {"z": -1.52, "y_bot": 0.32, "y_belt": 1.00, "y_top": 1.01, "w_bot": 0.590, "w_mid": 0.640, "w_belt": 0.638, "w_top": 0.590, "crown": 0.012, "crease": 0.60, "is_cabin": True, "rocker_lift": 0.03},
        # Rear roof header (boxy upright back glass)
        {"z": -1.44, "y_bot": 0.30, "y_belt": 1.00, "y_top": 1.585, "w_bot": 0.600, "w_mid": 0.652, "w_belt": 0.648, "w_top": 0.595, "crown": 0.020, "crease": 0.52, "is_cabin": True, "rocker_lift": 0.03},
        # Rear quarter over axle
        {"z": -1.20, "y_bot": 0.28, "y_belt": 1.00, "y_top": 1.600, "w_bot": 0.606, "w_mid": 0.658, "w_belt": 0.652, "w_top": 0.600, "crown": 0.020, "crease": 0.50, "is_cabin": True, "rocker_lift": 0.03},
        # Rear axle station
        {"z": -0.96, "y_bot": 0.27, "y_belt": 1.00, "y_top": 1.602, "w_bot": 0.608, "w_mid": 0.660, "w_belt": 0.654, "w_top": 0.602, "crown": 0.020, "crease": 0.50, "is_cabin": True, "rocker_lift": 0.03},
        # Rear edge of 2-door opening / B-pillar zone
        {"z": -0.52, "y_bot": 0.27, "y_belt": 0.995, "y_top": 1.602, "w_bot": 0.608, "w_mid": 0.660, "w_belt": 0.654, "w_top": 0.602, "crown": 0.020, "crease": 0.48, "is_cabin": True, "rocker_lift": 0.03},
        # Mid door
        {"z": -0.10, "y_bot": 0.27, "y_belt": 0.99, "y_top": 1.600, "w_bot": 0.608, "w_mid": 0.660, "w_belt": 0.654, "w_top": 0.600, "crown": 0.020, "crease": 0.48, "is_cabin": True, "rocker_lift": 0.03},
        # Front roof header (classic steep upright jeep windshield)
        {"z": 0.20, "y_bot": 0.27, "y_belt": 0.99, "y_top": 1.590, "w_bot": 0.606, "w_mid": 0.658, "w_belt": 0.650, "w_top": 0.590, "crown": 0.018, "crease": 0.52, "is_cabin": True, "rocker_lift": 0.03},
        # Windshield base / firewall cowl
        {"z": 0.46, "y_bot": 0.28, "y_belt": 0.985, "y_top": 0.995, "w_bot": 0.604, "w_mid": 0.656, "w_belt": 0.648, "w_top": 0.610, "crown": 0.020, "crease": 0.55, "is_cabin": True, "rocker_lift": 0.03},
        # Rear flat hood
        {"z": 0.72, "y_bot": 0.28, "y_belt": 0.955, "y_top": 0.990, "w_bot": 0.600, "w_mid": 0.652, "w_belt": 0.645, "w_top": 0.598, "crown": 0.020, "crease": 0.55, "is_cabin": False, "rocker_lift": 0.03},
        # Front axle under long boxy hood
        {"z": 1.05, "y_bot": 0.28, "y_belt": 0.935, "y_top": 0.972, "w_bot": 0.596, "w_mid": 0.648, "w_belt": 0.640, "w_top": 0.590, "crown": 0.018, "crease": 0.55, "is_cabin": False, "rocker_lift": 0.03},
        # Forward hood shoulder
        {"z": 1.38, "y_bot": 0.30, "y_belt": 0.915, "y_top": 0.948, "w_bot": 0.588, "w_mid": 0.640, "w_belt": 0.630, "w_top": 0.578, "crown": 0.016, "crease": 0.58, "is_cabin": False, "rocker_lift": 0.03},
        # Upright SJ410 grille brow
        {"z": 1.54, "y_bot": 0.32, "y_belt": 0.895, "y_top": 0.922, "w_bot": 0.578, "w_mid": 0.628, "w_belt": 0.620, "w_top": 0.568, "crown": 0.012, "crease": 0.62, "is_cabin": False, "rocker_lift": 0.03},
        # Front vertical grille & twin round headlamp plane
        {"z": 1.58, "y_bot": 0.34, "y_belt": 0.865, "y_top": 0.885, "w_bot": 0.568, "w_mid": 0.618, "w_belt": 0.610, "w_top": 0.558, "crown": 0.010, "crease": 0.64, "is_cabin": False, "rocker_lift": 0.03},
    ],
    "pillars": {
        "a_width": 0.056,
        "b_width": 0.082,
        "c_width": 0.115,
        "d_width": 0.0,
        "b_z": -0.34,
        "b_blackout": False,  # Classic SJ410 body-colored B-pillar
        "glass_inset": 0.012,
        "roof_crown": 0.020,
        "drip_rails": True,
        "rhd": True,
    },
    "front": {
        # "round" places ONE large round headlamp per side (twin round headlamps total!)
        "headlight_style": "round",
        "headlight_w": 0.165,
        "headlight_h": 0.145,
        "headlight_x": 0.435,
        "headlight_y": 0.71,
        "headlight_sweep": 0.0,
        "corner_signal": True,
        "grille_style": "slats_v",
        "grille_w": 0.58,
        "grille_h": 0.195,
        "grille_y": 0.71,
        "grille_slats": 7,
        "bumper_y": 0.44,
        "bumper_h": 0.135,
        "bumper_depth": 0.11,
        "air_dam": False,
        "fog_lamps": False,
        "plate_y": 0.44,
        "emblem_chrome": False,
    },
    "rear": {
        "taillight_style": "cluster",
        "taillight_w": 0.22,
        "taillight_h": 0.095,
        "taillight_x": 0.46,
        "taillight_y": 0.50,
        "light_bar": False,
        "chmsl": False,
        "bumper_y": 0.41,
        "bumper_h": 0.13,
        "bumper_depth": 0.11,
        "exhaust_count": 1,
        "exhaust_x": 0.38,
        "exhaust_r": 0.026,
        "plate_y": 0.42,
    },
    "accessories": {
        "mirrors": True,
        "mirror_style": "matte",
        "mirror_z": 0.30,
        "mirror_y": 1.07,
        "door_handles": True,
        "handle_zs": [-0.14],  # 2-door mini 4x4
        "fuel_flap": True,
        "fuel_z": -1.24,
        "fuel_y": 0.80,
        "fuel_side": -1,
        "wipers_front": True,
        "wiper_rear": False,
        "antenna": True,
        "antenna_pos": "front_left",
        "spoiler": None,
        "roof_rack": "bars",
        "spare_tire": True,
        "spare_radius": 0.325,
        "spare_width": 0.185,
        "spare_y": 0.94,
        "fender_flares": True,
        "mudflaps": True,
        "rub_strips": False,
        "pinstripe": None,
        "sliding_door_track": False,
    },
}


def build(out_glb=None,preview_dir=None):
    # First-party car geometry; no imported mesh or manufacturer badges.
    out_glb=out_glb or str(_THIS_DIR.parents[1]/"assets"/"models"/"potohar-original.glb")
    SPEC["rear"]["exhaust_count"]=1
    from nfs_style_lib import build_car_from_spec
    return build_car_from_spec(SPEC,out_glb=out_glb,preview_dir=preview_dir)

if __name__=="__main__":
    build()
