"""Offline source-data illustration, not a Unity render or playtest."""
import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
plan=json.loads((root/"Assets/DD40/Resources/GuardianMission.json").read_text())
im=Image.new("RGB",(1500,830),"#101b2a");d=ImageDraw.Draw(im)
def font(n,b=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans"+("-Bold" if b else "")+".ttf",n)
def txt(x,y,t,n=25,c="#ecf4fa",b=False):d.text((x,y),t,font=font(n,b),fill=c)
txt(54,35,"Guardian Preview 05",43,b=True);txt(55,92,"OFFLINE SOURCE-DATA REVIEW  •  NOT A UNITY SCREENSHOT",19,"#f1c272",True)
txt(54,150,"Campaign progression",27,b=True)
total=sum(s["count"] for s in plan["stages"])
x=55
for s in plan["stages"]:
    w=round(1390*s["count"]/total)
    d.rounded_rectangle((x,195,x+w-10,320),12,fill="#24384e")
    txt(x+16,211,s["title"],24,b=True);txt(x+16,259,f'{s["count"]} encounters',22,"#a9dbe9");x+=w
txt(55,339,f"{total} resolved encounters across 3 stages  •  8 initial reserve",22,"#b9c9d5")
txt(55,398,"Optional maneuver practice",27,b=True)
for i,name in enumerate(("Climb","Glide","Dive","Pullout","Brake")):
    x=55+i*280;d.rounded_rectangle((x,442,x+260,502),10,fill="#24384e");txt(x+17,457,name,22,b=True)
txt(55,516,"Practice does not advance or score the campaign.",20,"#b9c9d5")
txt(55,574,"Modular promenade • 1 of 13 fictional scenic chunks",27,b=True)
# Flat illustrative elevation of the repeated decorative parts; not real world geography.
d.rectangle((59,747,1441,766),fill="#889098");d.rectangle((59,738,1441,747),fill="#bbb4a6")
for x in (405,1095):
    d.rectangle((x-15,723,x+15,738),fill="#9f9d94");d.rectangle((x-5,627,x+5,723),fill="#5e7180")
    d.rectangle((x-14,623,x+14,630),fill="#5e7180");d.rectangle((x-10,605,x+10,623),fill="#f6bb62");d.rectangle((x-15,600,x+15,605),fill="#5e7180")
d.rectangle((721,719,779,738),fill="#80838a");d.rectangle((720,715,780,720),fill="#a98460")
txt(55,785,"Paving + curb + 2 five-piece lamps + 2-piece bench = 14 per chunk / 182 total",20,"#b9c9d5")
im.save(root/"Evidence/preview05-vertical-slice-review.png")
