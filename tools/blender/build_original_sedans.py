"""Three independent late-1990s/early-2000s sedan designs for GT97.

Each mesh is built exclusively from dimensioned original station recipes,
period-appropriate component primitives and GT97's original local materials.
No external models, game-derived geometry or manufacturer badges are imported.
Roster names/handling remain separate from these first-party visual designs.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from nfs_style_lib import build_car_from_spec

# Hand-authored dimensionless section designs: z fraction, belt height fraction,
# roof/deck fraction, half-width fraction. Separate shapes, not reskinned meshes.
# Inside flags distinguish cowl/deck transitions from the real open greenhouse.
RECIPES={
 'e46':dict(dims=(4.47,1.74,1.41),wheelbase=2.70,seat=(.45,-.16,.34),color=(.18,.24,.30),wheel='mesh',
   sections=[(-.475,.535,.55,.87,0),(-.416,.56,.58,.94,0),(-.335,.572,.59,.98,0),(-.264,.575,.59,1,1),(-.172,.574,.964,.997,1),(-.080,.57,.981,1,1),(.005,.568,.979,1,1),(.10,.563,.96,.99,1),(.205,.55,.57,.98,1),(.29,.537,.556,.975,0),(.39,.50,.522,.96,0),(.475,.46,.48,.88,0)],
   nose='twin_round',grille='slats_v',grw=.48,grh=.15,headw=.26,headheight=.127,roof_w=.76,crease=.42,exhaust=4,spoiler=None),
 'lancer03':dict(dims=(4.48,1.76,1.45),wheelbase=2.60,seat=(.47,-.12,.28),color=(.82,.80,.72),wheel='rally',
   sections=[(-.475,.56,.575,.88,0),(-.422,.575,.591,.95,0),(-.340,.586,.60,.98,0),(-.26,.588,.606,1,1),(-.165,.587,.97,1,1),(-.085,.582,.987,1,1),(.014,.578,.985,1,1),(.118,.568,.967,.99,1),(.218,.552,.565,.98,1),(.30,.527,.544,.98,0),(.404,.49,.507,.95,0),(.475,.455,.47,.885,0)],
   nose='rect',grille='mesh',grw=.66,grh=.12,headw=.29,headheight=.12,roof_w=.78,crease=.49,exhaust=1,spoiler='lip'),
 'w210':dict(dims=(4.81,1.79,1.44),wheelbase=2.83,seat=(.49,-.13,.27),color=(.59,.60,.63),wheel='aero',
   sections=[(-.475,.555,.575,.86,0),(-.422,.574,.595,.94,0),(-.345,.584,.604,.986,0),(-.255,.588,.604,1,1),(-.160,.588,.968,1,1),(-.073,.584,.982,1,1),(.025,.580,.984,1,1),(.116,.571,.965,.99,1),(.222,.554,.57,.98,1),(.312,.54,.553,.975,0),(.40,.511,.532,.95,0),(.475,.475,.493,.875,0)],
   nose='twin_round',grille='slats_h',grw=.52,grh=.20,headw=.29,headheight=.153,roof_w=.79,crease=.34,exhaust=1,spoiler=None)
}

def build_spec(car_id,r):
    l,w,h=r['dims']; half=w*.5; wb=r['wheelbase']*.5
    rows=[]
    for z,belt,top,width,inside in r['sections']:
        # Curved shoulders taper softly at the bumpers; the roof is a
        # separate watertight surface instead of a solid cabin block.
        b=max(.155,.16+max(0,abs(z)-.25)*.24)
        rows.append(dict(z=z*l,y_bot=b,y_belt=belt*h,y_top=top*h,w_bot=half*width*.90,w_mid=half*width*.996,w_belt=half*width*.965,w_top=half*(r['roof_w'] if top>.90 else width*.90),crown=.022 if top>.90 else .014,crease=r['crease'],rocker_lift=.029,is_cabin=bool(inside)))
    return dict(id=car_id,name='Original period sedan '+car_id,dims=list(r['dims']),plate_text='GT97',plate_city='ICT',plate_style='white',paint_color=r['color'],paint_metallic=.49,paint_roughness=.19,wheel_z_front=wb,wheel_z_rear=-wb,wheel_track_half=half-.108,wheel_r=.292 if car_id!='w210' else .309,wheel_w=.19 if car_id!='w210' else .20,wheel_style=r['wheel'],rim_finish='alloy',arch_clearance=.045,arch_flare=.024,subsurf_level=1,bumper_style='body',body_style='sedan',open_cabin_floor=True,runtime_steering=True,runtime_rearview=True,seat_anchor=r['seat'],stations=rows,
       pillars=dict(a_width=.056,b_width=.07,c_width=.135,d_width=0.,b_z=-.05,b_blackout=True,glass_inset=.015,roof_crown=.026,drip_rails=False,rhd=True),
       front=dict(headlight_style=r['nose'],headlight_w=r['headw'],headlight_h=r['headheight'],headlight_x=w*.28,headlight_y=.59,headlight_sweep=.026,corner_signal=True,grille_style=r['grille'],grille_w=r['grw'],grille_h=r['grh'],grille_y=.59,grille_slats=4,bumper_y=.35,bumper_h=.16,bumper_depth=.12,air_dam=True,fog_lamps=car_id!='w210',fog_style='rect',plate_y=.335,emblem_chrome=False),
       rear=dict(taillight_style='cluster',taillight_w=.34 if car_id=='w210' else .31,taillight_h=.13,taillight_x=w*.28,taillight_y=.66,light_bar=False,chmsl=True,bumper_y=.36,bumper_h=.16,bumper_depth=.12,exhaust_count=r['exhaust'],exhaust_positions=[-.43,-.35,.35,.43] if car_id=='e46' else None,exhaust_x=-.38,exhaust_r=.026,plate_y=.62),
       accessories=dict(mirrors=True,mirror_style='body',mirror_z=l*.16,mirror_y=.88,door_handles=True,handle_zs=[.12,-.64],fuel_flap=True,fuel_z=-l*.34,fuel_y=.72,fuel_side=-1,wipers_front=True,wiper_rear=False,antenna=True,antenna_pos='rear_left',spoiler=r['spoiler'],roof_rack=None,spare_tire=False,fender_flares=False,mudflaps=car_id=='lancer03',rub_strips=True,pinstripe=None,sliding_door_track=False))

if __name__=='__main__':
    root=Path(__file__).resolve().parents[2]/'assets'/'models'
    for car,r in RECIPES.items():
        build_car_from_spec(build_spec(car,r),out_glb=str(root/(car+'-original.glb')),preview_dir=None)
