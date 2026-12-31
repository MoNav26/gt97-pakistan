"""NFS II: Pakistan — Blender 4.5 LTS Builder: Honda Accord 4th Gen (CB7, 1990).

Original 1997 street-tribute stylized-realistic low, wide GT saloon.
Signature razor-slim swept-back headlamps with amber wrap corners, thin chrome
horizontal grille, crisp wide rear light bar, body-colored bumpers with black
impact rub molding, multi-spoke alloy wheels, full chrome greenhouse window
trim, dual chrome exhaust tips, and subtle rectangular bumper fog lamps.

Run headlessly:
    blender --background --python tools/blender/build_accord.py
Exports:
    assets/models/accord-original.glb
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict, List

_HERE = Path(__file__).resolve().parent
if str(_HERE) not in sys.path:
    sys.path.insert(0, str(_HERE))

import nfs_style_lib as lib  # noqa: E402


# Authentic Honda Accord 4th gen (CB7, 1990) — dims [L, W, H] = [4.68, 1.72, 1.38]
SPEC: Dict[str, Any] = {
    "id": "accord",
    "name": "Honda Accord CB7 1990",
    "dims": [4.68, 1.72, 1.38],
    "plate_text": "GT97",
    "plate_city": "ICT",
    "plate_style": "white",
    # Classic CB7 Bordeaux Red / Burgundy showroom finish (Garages recolor dynamically)
    "paint_color": (0.54, 0.125, 0.16),
    "paint_metallic": 0.48,
    "paint_roughness": 0.18,
    # Long planted CB7 executive wheelbase (~2.72 m)
    "wheel_z_front": 1.39,
    "wheel_z_rear": -1.33,
    "wheel_track_half": 0.765,
    "wheel_r": 0.295,
    "wheel_w": 0.190,
    "wheel_style": "mesh",
    "rim_finish": "alloy",
    "arch_clearance": 0.044,
    "arch_flare": 0.028,
    "subsurf_level": 1,
    "bumper_style": "body",
    "body_style": "sedan",
    "open_cabin_floor": True, "runtime_steering": True, "runtime_rearview": True,
    "seat_anchor": (0.45, -0.12, 0.3),
    # 13 multi-station lofted cross-sections (rear -> front): low cowl, wide taut GT saloon
    "stations": [
        # Rear bumper valance plane
        {
            "z": -2.24, "y_bot": 0.210, "y_belt": 0.780, "y_top": 0.800,
            "w_bot": 0.680, "w_mid": 0.770, "w_belt": 0.740, "w_top": 0.680,
            "crown": 0.012, "crease": 0.48, "rocker_lift": 0.030,
        },
        # Rear deck trailing edge
        {
            "z": -2.06, "y_bot": 0.185, "y_belt": 0.840, "y_top": 0.870,
            "w_bot": 0.720, "w_mid": 0.820, "w_belt": 0.785, "w_top": 0.720,
            "crown": 0.015, "crease": 0.46, "rocker_lift": 0.028,
        },
        # Wide executive trunk mid
        {
            "z": -1.70, "y_bot": 0.160, "y_belt": 0.852, "y_top": 0.882,
            "w_bot": 0.750, "w_mid": 0.845, "w_belt": 0.805, "w_top": 0.740,
            "crown": 0.015, "crease": 0.44, "rocker_lift": 0.028,
        },
        # Backlight base / rear cabin boundary
        {
            "z": -1.36, "y_bot": 0.150, "y_belt": 0.856, "y_top": 0.872,
            "w_bot": 0.760, "w_mid": 0.855, "w_belt": 0.812, "w_top": 0.745,
            "crown": 0.014, "crease": 0.42, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Rear roof header
        {
            "z": -0.84, "y_bot": 0.145, "y_belt": 0.852, "y_top": 1.340,
            "w_bot": 0.765, "w_mid": 0.862, "w_belt": 0.815, "w_top": 0.635,
            "crown": 0.024, "crease": 0.42, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Rear door mid
        {
            "z": -0.42, "y_bot": 0.142, "y_belt": 0.842, "y_top": 1.352,
            "w_bot": 0.765, "w_mid": 0.865, "w_belt": 0.818, "w_top": 0.642,
            "crown": 0.026, "crease": 0.42, "is_cabin": True, "rocker_lift": 0.028,
        },
        # B-pillar / roof peak
        {
            "z": 0.02, "y_bot": 0.142, "y_belt": 0.830, "y_top": 1.354,
            "w_bot": 0.765, "w_mid": 0.865, "w_belt": 0.818, "w_top": 0.642,
            "crown": 0.026, "crease": 0.42, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Front roof header
        {
            "z": 0.42, "y_bot": 0.145, "y_belt": 0.818, "y_top": 1.338,
            "w_bot": 0.765, "w_mid": 0.860, "w_belt": 0.812, "w_top": 0.625,
            "crown": 0.024, "crease": 0.42, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Signature low Honda cowl / windshield base
        {
            "z": 0.98, "y_bot": 0.150, "y_belt": 0.802, "y_top": 0.818,
            "w_bot": 0.760, "w_mid": 0.855, "w_belt": 0.805, "w_top": 0.735,
            "crown": 0.015, "crease": 0.44, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Front axle fender crest
        {
            "z": 1.39, "y_bot": 0.155, "y_belt": 0.752, "y_top": 0.774,
            "w_bot": 0.755, "w_mid": 0.848, "w_belt": 0.800, "w_top": 0.720,
            "crown": 0.016, "crease": 0.44, "rocker_lift": 0.028,
        },
        # Long sleek hood mid
        {
            "z": 1.78, "y_bot": 0.165, "y_belt": 0.680, "y_top": 0.706,
            "w_bot": 0.735, "w_mid": 0.825, "w_belt": 0.785, "w_top": 0.695,
            "crown": 0.015, "crease": 0.42, "rocker_lift": 0.028,
        },
        # Swept front nose taper
        {
            "z": 2.08, "y_bot": 0.180, "y_belt": 0.618, "y_top": 0.640,
            "w_bot": 0.705, "w_mid": 0.790, "w_belt": 0.760, "w_top": 0.665,
            "crown": 0.013, "crease": 0.46, "rocker_lift": 0.030,
        },
        # Low wide CB7 front nose plane
        {
            "z": 2.24, "y_bot": 0.205, "y_belt": 0.585, "y_top": 0.602,
            "w_bot": 0.670, "w_mid": 0.755, "w_belt": 0.735, "w_top": 0.640,
            "crown": 0.010, "crease": 0.50, "rocker_lift": 0.030,
        },
    ],
    "pillars": {
        "a_width": 0.056,
        "b_width": 0.072,
        "c_width": 0.116,
        "d_width": 0.0,
        "b_z": -0.06,
        "b_blackout": True,
        "glass_inset": 0.015,
        "roof_crown": 0.026,
        "drip_rails": True,
        "rhd": True,
    },
    "front": {
        "headlight_style": "slim",
        "headlight_w": 0.300,
        "headlight_h": 0.095,  # slim factor 0.72 -> crisp 0.068 m CB7 razor slit
        "headlight_x": 0.500,
        "headlight_y": 0.495,
        "headlight_sweep": 0.032,
        "corner_signal": True,
        "grille_style": "slats_h",
        "grille_w": 0.620,
        "grille_h": 0.072,
        "grille_y": 0.488,
        "grille_slats": 1,
        "bumper_y": 0.320,
        "bumper_h": 0.160,
        "bumper_depth": 0.115,
        "air_dam": True,
        "fog_lamps": True,
        "fog_style": "rect",
        "plate_y": 0.300,
        "emblem_chrome": False,
    },
    "rear": {
        "taillight_style": "bar",
        "taillight_w": 0.320,
        "taillight_h": 0.110,
        "taillight_x": 0.540,
        "taillight_y": 0.695,
        "light_bar": True,
        "chmsl": True,
        "bumper_y": 0.340,
        "bumper_h": 0.160,
        "bumper_depth": 0.115,
        "exhaust_count": 2,
        "exhaust_x": 0.420,
        "exhaust_r": 0.029,
        "plate_y": 0.535,
    },
    "accessories": {
        "mirrors": True,
        "mirror_style": "body",  # Body-colored aero mirrors on CB7
        "mirror_z": 0.80,
        "mirror_y": 0.865,
        "door_handles": True,
        "handle_zs": [0.06, -0.68],
        "fuel_flap": True,
        "fuel_z": -1.62,
        "fuel_y": 0.72,
        "fuel_side": 1,
        "wipers_front": True,
        "wiper_rear": False,
        "antenna": True,
        "antenna_pos": "rear_left",  # Iconic CB7 rear-quarter power antenna
        "spoiler": None,
        "roof_rack": None,
        "spare_tire": False,
        "fender_flares": False,
        "mudflaps": True,  # Subtle factory Honda mudflaps
        "rub_strips": True,
        "pinstripe": None,
        "sliding_door_track": False,
    },
}


def build(out_glb=None,preview_dir=None):
    # First-party car geometry; no imported mesh or manufacturer badges.
    out_glb=out_glb or str(_HERE.parents[1]/"assets"/"models"/"accord-original.glb")
    # The game roster is the 4.32 m slot. Shorten only the longitudinal stations
    # and wheelbase; preserve adult cabin height and width from the original recipe.
    import copy
    spec=copy.deepcopy(SPEC); k=4.32/float(spec["dims"][0]);spec["dims"][0]=4.32
    for section in spec["stations"]:section["z"]*=k
    for key in ("wheel_z_front","wheel_z_rear"):spec[key]*=k
    for key in ("b_z",):
        if key in spec["pillars"]:spec["pillars"][key]*=k
    for key in ("mirror_z","fuel_z"):
        if key in spec["accessories"]:spec["accessories"][key]*=k
    if "handle_zs" in spec["accessories"]:spec["accessories"]["handle_zs"]=[v*k for v in spec["accessories"]["handle_zs"]]
    spec["rear"]["exhaust_count"]=1
    return lib.build_car_from_spec(spec,out_glb=out_glb,preview_dir=preview_dir)

if __name__=="__main__":
    build()
