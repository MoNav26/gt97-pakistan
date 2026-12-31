"""First-party GT97 compact hatchback, 2003 roster slot.

All vertices are generated from the hand-authored dimensional station recipe
below, plus the repository's original sculpting primitives. No external mesh,
textures, brand badges or game-model references are imported. The player roster
name describes the period slot; this is an independent compact hatch design.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from nfs_style_lib import build_car_from_spec


def station(z,bottom,belt,top,wb,wm,ws,wt,crown,inside=False):
    return dict(z=z,y_bot=bottom,y_belt=belt,y_top=top,w_bot=wb,w_mid=wm,w_belt=ws,w_top=wt,crown=crown,crease=.30,rocker_lift=.031,is_cabin=inside)

SPEC={
    'id':'city03','name':'Original 2003 compact hatch', 'dims':[3.86,1.68,1.52],
    'plate_text':'GT97','plate_city':'ICT','plate_style':'white',
    'paint_color':(.17,.38,.32),'paint_metallic':.45,'paint_roughness':.20,
    'wheel_z_front':1.24,'wheel_z_rear':-1.21,'wheel_track_half':.726,
    'wheel_r':.285,'wheel_w':.17,'wheel_style':'alloy','rim_finish':'alloy',
    'arch_clearance':.048,'arch_flare':.023,'subsurf_level':1,'bumper_style':'body','body_style':'hatch',
    'open_cabin_floor':True,'runtime_steering':True,'runtime_rearview':True,'seat_anchor':(.57,-.09,.25),
    # Hand-authored tall, short-overhang hatch. Broad shoulders, rounded
    # roof and a tidy windscreen/cowl; retain full-size occupants and tires.
    'stations':[
        station(-1.82,.215,.78,.80,.65,.75,.72,.65,.015),
        station(-1.65,.192,.81,.82,.70,.80,.77,.69,.019,True),
        station(-1.43,.172,.84,1.45,.72,.825,.79,.64,.026,True),
        station(-1.20,.160,.85,1.485,.73,.83,.80,.645,.028,True),
        station(-.68,.155,.85,1.50,.73,.832,.80,.65,.030,True),
        station(-.12,.155,.845,1.50,.73,.832,.80,.65,.030,True),
        station(.27,.155,.835,1.467,.73,.83,.795,.635,.025,True),
        station(.76,.157,.810,.825,.72,.826,.79,.72,.022,True),
        station(.98,.163,.785,.805,.71,.82,.78,.707,.024),
        station(1.24,.166,.75,.775,.705,.813,.77,.69,.022),
        station(1.57,.186,.70,.725,.68,.78,.74,.675,.018),
        station(1.81,.215,.65,.675,.625,.73,.698,.645,.014),
    ],
    'pillars':{'a_width':.064,'b_width':.076,'c_width':.14,'d_width':0.,'b_z':-.13,'b_blackout':True,'glass_inset':.015,'roof_crown':.030,'drip_rails':False,'rhd':True},
    'front':{'headlight_style':'rect','headlight_w':.27,'headlight_h':.13,'headlight_x':.47,'headlight_y':.58,'headlight_sweep':.035,'corner_signal':True,'grille_style':'slats_h','grille_w':.56,'grille_h':.10,'grille_y':.565,'grille_slats':2,'bumper_y':.345,'bumper_h':.17,'bumper_depth':.12,'air_dam':True,'fog_lamps':False,'plate_y':.34,'emblem_chrome':False},
    'rear':{'taillight_style':'vertical','taillight_w':.28,'taillight_h':.25,'taillight_x':.56,'taillight_y':.78,'light_bar':False,'chmsl':True,'bumper_y':.35,'bumper_h':.17,'bumper_depth':.115,'exhaust_count':1,'exhaust_x':-.36,'exhaust_r':.025,'plate_y':.62},
    'accessories':{'mirrors':True,'mirror_style':'body','mirror_z':.68,'mirror_y':.87,'door_handles':True,'handle_zs':[.15,-.70],'fuel_flap':True,'fuel_z':-1.38,'fuel_y':.70,'fuel_side':-1,'wipers_front':True,'wiper_rear':True,'antenna':True,'antenna_pos':'rear_left','spoiler':None,'roof_rack':None,'spare_tire':False,'fender_flares':False,'mudflaps':False,'rub_strips':True,'pinstripe':None,'sliding_door_track':False}
}
if __name__=='__main__':
    out=Path(__file__).resolve().parents[2]/'assets'/'models'/'city03-original.glb'
    build_car_from_spec(SPEC,out_glb=str(out),preview_dir=None)
