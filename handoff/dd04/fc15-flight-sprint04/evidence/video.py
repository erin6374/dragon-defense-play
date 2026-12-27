from PIL import Image,ImageDraw,ImageFont
import subprocess,numpy as np
src=subprocess.Popen('./render',stdout=subprocess.PIPE)
out=subprocess.Popen('ffmpeg -loglevel error -y -f rawvideo -s 1280x800 -pix_fmt rgb24 -r 30 -i - -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart DD04-Sprint04-City-Flight-Probe.mp4'.split(),stdin=subprocess.PIPE)
def font(n,b=False):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
h=font(24,True);p=font(19);sm=font(16)
for i in range(150):
 im=Image.new('RGB',(1280,800),'#101c29')
 im.paste(Image.frombytes('RGB',(1280,720),src.stdout.read(1280*720*3)))
 m=np.fromfile('frames/cam'+str(i),dtype='f')
 d=ImageDraw.Draw(im);x=(1+m[22])*640;y=(1-m[23])*360
 d.text((32,24),'FC15   /   Center City flight probe',font=h,fill='white')
 d.text((32,64),'Software projection    •    Scripted Xbox input    •    Simplified materials',font=sm,fill='#d3ecff')
 d.text((1245,26),['Dive','Release','Climb','Level','Reverse','Bank back'][sum(i>=u for u in (45,60,81,90,120))],font=h,anchor='ra',fill='white')
 d.text((32,744),f'Altitude    {m[18]:.2f}        Floor    15.35        Horizontal speed    {m[20]:+.1f}        Vertical speed    {m[21]:+.1f}',font=p,fill='white')
 d.text((1240,744),f'{i/30:.2f} s',font=p,anchor='ra',fill='white')
 if i in [20,55,113]:im.resize((640,400)).save(str(i)+'.png')
 out.stdin.write(im.tobytes())
out.stdin.close();assert out.wait()==0
