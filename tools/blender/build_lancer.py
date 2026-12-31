"""NFS II: Pakistan — Blender 4.5 LTS Builder: Mitsubishi Lancer 6th Gen (CB/CD, 1992).

Original 1997 street-tribute athletic low-slung 90s rally sedan wedge.
Slanted pointed nose with slim horizontal headlamps + wrap amber corners,
center chrome grille divider, sculpted front aero air dam with round fog lamps,
curved low greenhouse, side aero skirts, subtle trunk lip spoiler, crisp
red/amber tail clusters, rally 6-spoke alloys, mudflaps, PEW plates.

Run headlessly:
    blender --background --python tools/blender/build_lancer.py
Exports:
    assets/models/lancer-original.glb
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict, List

_HERE = Path(__file__).resolve().parent
if str(_HERE) not in sys.path:
    sys.path.insert(0, str(_HERE))

import nfs_style_lib as lib  # noqa: E402


# Authentic Mitsubishi Lancer 6th gen (CB/CD, 1992) — dims [L, W, H] = [4.27, 1.69, 1.35]
SPEC: Dict[str, Any] = {
    "id": "lancer",
    "name": "Mitsubishi Lancer (1992)",
    "dims": [4.27, 1.69, 1.35],
    "plate_text": "GT97",
    "plate_city": "PEW",
    "plate_style": "white",
    # Classic 1992 rally gunmetal metallic lacquer
    "paint_color": (0.30, 0.34, 0.39),
    "paint_metallic": 0.56,
    "paint_roughness": 0.19,
    # Balanced rally CB/CD wheelbase (~2.50 m)
    "wheel_z_front": 1.25,
    "wheel_z_rear": -1.25,
    "wheel_track_half": 0.748,
    "wheel_r": 0.286,
    "wheel_w": 0.186,
    "wheel_style": "rally",
    "rim_finish": "alloy",
    "arch_clearance": 0.044,
    "arch_flare": 0.032,
    "subsurf_level": 1,
    "bumper_style": "body",
    "body_style": "sedan",
    "open_cabin_floor": True, "runtime_steering": True, "runtime_rearview": True,
    "seat_anchor": (.43,-.12,.29),
    # 13 athletic lofted stations rear (-Z) -> front (+Z): low sleek pointed rally wedge
    "stations": [
        {
            "z": -2.055, "y_bot": 0.205, "y_belt": 0.790, "y_top": 0.812,
            "w_bot": 0.675, "w_mid": 0.762, "w_belt": 0.735, "w_top": 0.675,
            "crown": 0.013, "crease": 0.44, "rocker_lift": 0.030,
        },
        # Taut rear trunk lip line
        {
            "z": -1.86, "y_bot": 0.182, "y_belt": 0.840, "y_top": 0.868,
            "w_bot": 0.715, "w_mid": 0.812, "w_belt": 0.774, "w_top": 0.708,
            "crown": 0.015, "crease": 0.42, "rocker_lift": 0.028,
        },
        # Athletic short rear deck
        {
            "z": -1.56, "y_bot": 0.160, "y_belt": 0.850, "y_top": 0.876,
            "w_bot": 0.742, "w_mid": 0.834, "w_belt": 0.792, "w_top": 0.725,
            "crown": 0.015, "crease": 0.40, "rocker_lift": 0.028,
        },
        # Swept rear backlight base
        {
            "z": -1.25, "y_bot": 0.150, "y_belt": 0.848, "y_top": 0.858,
            "w_bot": 0.752, "w_mid": 0.842, "w_belt": 0.798, "w_top": 0.730,
            "crown": 0.014, "crease": 0.38, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Low curved rear roof header
        {
            "z": -0.78, "y_bot": 0.145, "y_belt": 0.840, "y_top": 1.310,
            "w_bot": 0.758, "w_mid": 0.848, "w_belt": 0.802, "w_top": 0.618,
            "crown": 0.024, "crease": 0.36, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Rear door mid
        {
            "z": -0.36, "y_bot": 0.142, "y_belt": 0.828, "y_top": 1.324,
            "w_bot": 0.758, "w_mid": 0.850, "w_belt": 0.804, "w_top": 0.625,
            "crown": 0.026, "crease": 0.36, "is_cabin": True, "rocker_lift": 0.028,
        },
        # B-pillar / roof peak
        {
            "z": 0.06, "y_bot": 0.142, "y_belt": 0.816, "y_top": 1.324,
            "w_bot": 0.758, "w_mid": 0.850, "w_belt": 0.804, "w_top": 0.625,
            "crown": 0.026, "crease": 0.36, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Front roof header (sleek aero rake)
        {
            "z": 0.44, "y_bot": 0.145, "y_belt": 0.802, "y_top": 1.306,
            "w_bot": 0.755, "w_mid": 0.845, "w_belt": 0.798, "w_top": 0.612,
            "crown": 0.022, "crease": 0.36, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Low cowl / windshield base
        {
            "z": 0.94, "y_bot": 0.148, "y_belt": 0.778, "y_top": 0.785,
            "w_bot": 0.750, "w_mid": 0.838, "w_belt": 0.790, "w_top": 0.720,
            "crown": 0.016, "crease": 0.40, "is_cabin": True, "rocker_lift": 0.028,
        },
        # Over front axle
        {
            "z": 1.25, "y_bot": 0.152, "y_belt": 0.735, "y_top": 0.756,
            "w_bot": 0.745, "w_mid": 0.836, "w_belt": 0.784, "w_top": 0.710,
            "crown": 0.018, "crease": 0.40, "rocker_lift": 0.028,
        },
        # Slanted hood slope
        {
            "z": 1.64, "y_bot": 0.165, "y_belt": 0.660, "y_top": 0.685,
            "w_bot": 0.718, "w_mid": 0.806, "w_belt": 0.760, "w_top": 0.682,
            "crown": 0.016, "crease": 0.40, "rocker_lift": 0.030,
        },
        # Aggressive tapered nose
        {
            "z": 1.90, "y_bot": 0.180, "y_belt": 0.602, "y_top": 0.622,
            "w_bot": 0.684, "w_mid": 0.768, "w_belt": 0.730, "w_top": 0.648,
            "crown": 0.014, "crease": 0.44, "rocker_lift": 0.032,
        },
        # Sharp pointed CB/CD Lancer nose face
        {
            "z": 2.055, "y_bot": 0.200, "y_belt": 0.572, "y_top": 0.588,
            "w_bot": 0.648, "w_mid": 0.728, "w_belt": 0.702, "w_top": 0.618,
            "crown": 0.012, "crease": 0.50, "rocker_lift": 0.034,
        },
    ],
    "pillars": {
        "a_width": 0.056,
        "b_width": 0.072,
        "c_width": 0.122,
        "d_width": 0.0,
        "b_z": -0.02,
        "b_blackout": True,
        "glass_inset": 0.015,
        "roof_crown": 0.026,
        "drip_rails": False,
        "rhd": True,
    },
    "front": {
        "headlight_style": "slim",
        "headlight_w": 0.275,
        "headlight_h": 0.098,  # slim -> sharp 0.071 m rally eyes
        "headlight_x": 0.470,
        "headlight_y": 0.488,
        "headlight_sweep": 0.036,
        "corner_signal": True,
        "grille_style": "slats_h",
        "grille_w": 0.585,
        "grille_h": 0.076,
        "grille_y": 0.484,
        "grille_slats": 2,
        "bumper_y": 0.320,
        "bumper_h": 0.172,
        "bumper_depth": 0.088,
        "air_dam": True,
        "fog_lamps": True,
        "fog_style": "round",
        "plate_y": 0.292,
        "emblem_chrome": False,
    },
    "rear": {
        "taillight_style": "cluster",
        "taillight_w": 0.335,
        "taillight_h": 0.112,
        "taillight_x": 0.515,
        "taillight_y": 0.660,
        "light_bar": False,
        "chmsl": True,
        "bumper_y": 0.340,
        "bumper_h": 0.170,
        "bumper_depth": 0.088,
        "exhaust_count": 2,
        "exhaust_x": 0.415,
        "exhaust_r": 0.032,
        "plate_y": 0.545,
    },
    "accessories": {
        "mirrors": True,
        "mirror_style": "body",
        "mirror_z": 0.76,
        "mirror_y": 0.845,
        "door_handles": True,
        "handle_zs": [0.06, -0.66],
        "fuel_flap": True,
        "fuel_z": -1.52,
        "fuel_y": 0.71,
        "fuel_side": 1,
        "wipers_front": True,
        "wiper_rear": False,
        "antenna": True,
        "antenna_pos": "rear_left",
        "spoiler": "lip",
        "roof_rack": None,
        "spare_tire": False,
        "fender_flares": False,
        "mudflaps": True,  # Rally heritage mudflaps
        "rub_strips": True,
        "pinstripe": None,
        "sliding_door_track": False,
    },
}


def build(out_glb=None,preview_dir=None):
    # The common first-party sculpting primitives produce the complete,
    # unbadged saloon. No imported mesh, textures or model-derived detail.
    if out_glb is None:
        out_glb=str(_HERE.parents[1]/"assets"/"models"/"lancer-original.glb")
    return lib.build_car_from_spec(SPEC,out_glb=out_glb,preview_dir=preview_dir)

if __name__=="__main__":
    build()
