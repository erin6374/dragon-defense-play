"""Software projection contact sheet. Geometry/instance colors only, not game rendering."""
import json,sys
from PIL import Image,ImageDraw,ImageFilter,ImageFont
before,after=[json.load(open(f)) for f in sys.argv[1:3]]
W,H=420,280
types=['rowhouse','concrete','steel']
stages=['intact','light','moderate','severe','collapse','settled']
def render(v):
    im=Image.new('RGB',(W,H),'#48505a'); dr=ImageDraw.Draw(im)
    dr.rectangle((0, H*.71,W,H),fill='#726c61')
    pt=lambda a: ((a[0]+1)*W/2,(1-a[1])*H/2)
    for t in v['triangles']:
        dr.polygon([pt(q) for q in t['q']],fill='#%06x'%t['c'])
    layer=Image.new('RGBA',im.size)
    for p in v['puffs']:
        x,y=pt((p['x'],p['y']))
        rx,ry=p['rx']*W/2,p['ry']*H/2
        dr=ImageDraw.Draw(layer)
        c=p['c']; col=(c>>16,(c>>8)&255,c&255,int(100*p['a']))
        dr.ellipse((x-rx,y-ry,x+rx,y+ry),fill=col)
    return Image.alpha_composite(im.convert('RGBA'),layer.filter(ImageFilter.GaussianBlur(5))).convert('RGB')
for view in ['close','gameplay']:
    page=Image.new('RGB',(W*len(stages),H*6+150),'#222830'); d=ImageDraw.Draw(page)
    font=ImageFont.truetype('DejaVuSans.ttf',16)
    d.text((12,5),'OFFLINE INSTANCE PROJECTION - actual simulated transforms, approximate dust; no authored facade, shader or GPU acceptance',fill='white',font=font)
    for j,stage in enumerate(stages):d.text((j*W+10,26),stage.upper(),fill='white',font=font)
    for i,typ in enumerate(types):
        for k,data in enumerate([before,after]):
            y=50+(i*2+k)*(H+15)
            d.text((8,y),typ+' / '+['published baseline','candidate'][k],fill='white',font=font)
            for j,stage in enumerate(stages):
                page.paste(render(data[typ][stage][view]),(j*W,y+19))
    page.save(sys.argv[3]+'/'+view+'.jpg',quality=83,optimize=True)
