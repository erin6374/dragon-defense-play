"""Matched offline elevation schematic of base vs new procedural accent recipe.
Uses actual fictional CityPlan dimensions and ArchitectureCore-compatible seeds; not Unity rendering."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
from verify_presentation04 import ROOT,choose,count,ground_window
import json,math
W,H=1500,900
im=Image.new("RGB",(W,H),"#101c2a");d=ImageDraw.Draw(im)
def font(n,bold=False):
    path="/usr/share/fonts/truetype/dejavu/DejaVuSans"+("-Bold" if bold else "")+".ttf"
    try:return ImageFont.truetype(path,n)
    except OSError:return ImageFont.load_default()
title=font(30,True);sub=font(16);label=font(19,True);small=font(14)
d.text((34,23),"DD40  /  MODULAR ARCHITECTURE REVIEW",fill="#f6f1e6",font=title)
d.text((35,65),"Offline matched elevation schematic • actual fictional CityPlan dimensions and deterministic accent recipe • NOT Unity rendering",fill="#bcc9d6",font=sub)
allb=json.loads((ROOT/"Assets/DD40/Resources/CityPlan.json").read_text())["buildings"]
chosen=[]
for kind in ("rowhouse","masonry","glass"):
    candidates=[b for b in allb if b["typ"]==kind]
    # Representative detailed module, with moderate height for readable comparison.
    subset=[b for b in candidates if 2<=b["floors"]<= (3 if kind=="rowhouse" else 6 if kind=="masonry" else 12)]
    chosen.append(max(subset or candidates,key=lambda b:count(b)))
for i,b in enumerate(chosen):
    x0=34+i*480;pw=466;a=choose(b)
    d.rounded_rectangle((x0,111,x0+pw,851),radius=15,fill="#1a2939",outline="#30485b",width=1)
    d.text((x0+15,124),b["typ"].upper(),fill="#f5f1e9",font=label)
    d.text((x0+15,153),f'{b["floors"]} floors · {b["width"]:.1f} m wide · {count(b)} accents',fill="#a9bac8",font=small)
    for after in (False,True):
        top=185+(330 if after else 0);bottom=top+299
        d.rounded_rectangle((x0+12,top,x0+pw-12,bottom),radius=9,fill="#35485a" if not after else "#394759")
        d.text((x0+24,top+9),"04 • DETAILED" if after else "03 • BASE",fill="#f2d1a0" if after else "#d2dce4",font=label)
        h=b["floors"]*b["floorHeight"];w=b["width"]
        scale=min(350/w,202/(h+3));left=x0+pw/2-w*scale/2;ground=bottom-20
        def rect(cx,cy,ww,hh,c):
            d.rectangle((left+(cx-ww/2)*scale,ground-(cy+hh/2)*scale,left+(cx+ww/2)*scale,ground-(cy-hh/2)*scale),fill=c)
        glass=b["typ"]=="glass";row=b["typ"]=="rowhouse"
        wall=("#876454","#8f654b","#ab7c5e")[b["palette"]] if row else "#688092" if glass else "#a6a398"
        trim=("#aa9d86","#d9c4a0","#627780")[a["trim"]]
        rect(w/2,h/2,w,h,wall);rect(w/2,h+.15,w+.25,.3,"#424752")
        cols=max(2,math.floor(w/(2.4 if glass else 3 if row else 3.7)));spacing=w/(cols+1);ww=spacing*(.83 if glass else .61)
        for fl in range(b["floors"]):
            y=(fl+.52)*b["floorHeight"];wh=b["floorHeight"]*(.79 if glass else .58)
            if not row:rect(w/2,(fl+1)*b["floorHeight"]-.12,w,.15,"#6c7781")
            for c in range(cols):
                x=spacing*(c+1);window_width=ww
                if after and fl==0:
                    gx,window_width=ground_window(b,cols,c,ww);x=gx+w/2
                n=(b["windowSeed"]+fl*374761393+c*668265263)&0xffffffff;n=((n^(n>>13))*1274126177)&0xffffffff;n^=n>>16
                pane=("#d2a560","#f1d383","#92b4c5")[(n>>8)%3] if n%100<43 else "#263747"
                rect(x,y,window_width+.19,wh+.2,"#b1aba1" if not glass else "#71838c");rect(x,y,window_width,wh,pane);rect(x,y,.065,wh,"#5b666e")
                if row:rect(x,y-wh/2-.09,window_width+.3,.1,"#c9b79d")
        if after:
            par=.23+a["roof"]*.17;rect(w/2,h+par*.5,w+.25,par,trim)
            if a["accent"]:
                ch=2.1+a["roof"]*.4 if glass else .65+a["roof"]*.2
                rect(w*.64,h+ch*.5,w*.28,ch,"#37404a");rect(w*.64,h+ch+.09,w*.31,.18,trim)
            if row:
                dx=1.12;dw=1.22+a["door"]*.12
                rect(dx,1.55,dw+.32,2.8,trim);rect(dx,1.54,dw,2.55,"#45342d");rect(dx,2.92,dw+.48,.18,trim)
                rect(dx,.12,dw+.6,.24,"#b7a996");rect(dx,.31,dw+.32,.18,trim);rect(w/2,h-.62,w+.34,.22,trim)
                if a["awning"]:rect(dx,3.12,dw+.68,.16,"#506e75")
                if a["planter"]:
                    tx=w*.81;rect(tx,.55,1.42,.55,trim);rect(tx,1.85,.25,2.4,"#705143")
                    for cy,r,ht in ((3.33,1.32,2.3),(4.18,.85,1.75)):
                        cx=left+tx*scale;cyy=ground-cy*scale;d.polygon([(cx,cyy-ht*.57*scale),(cx+r*scale,cyy),(cx,cyy+ht*.43*scale),(cx-r*scale,cyy)],fill="#54734e")
            elif not glass:
                ew=min(4.2,w*.26);rect(w/2,2,ew+.55,3.65,trim);rect(w/2,1.78,ew,3.05,"#48372d")
                rect(w/2,3.91,ew+1,.32,trim);rect(w/2,.17,ew+1.2,.34,trim)
                for x in (w*.07,w*.93):rect(x,h/2,.4,h,trim)
                rect(w/2,h-.53,w+.45,.33,trim)
                if a["awning"]:rect(w/2,4.22,ew+1.45,.20,"#506e75")
            else:
                ew=w*.25;rect(w/2,2.05,ew+.32,4.1,"#71838c");rect(w/2,1.95,ew,3.8,"#334a60");rect(w/2,4.3,ew+1.5,.27,"#b9a990")
                for x in (w*.05,w*.95):rect(x,h/2,.22,h,"#738897")
                rect(w/2,h-.34,w+.28,.24,trim)
        d.line((x0+24,ground,x0+pw-24,ground),fill="#89929a",width=2)
d.text((35,870),"Plan retained: 130 scenery buildings  |  39 mesh chunks  |  5,948 windows  |  1,818 additional accent pieces",fill="#ccd6df",font=sub)
out=ROOT/"Evidence/preview04-architecture-review.png";im.save(out);print(out)
