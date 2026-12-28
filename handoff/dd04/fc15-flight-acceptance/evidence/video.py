from PIL import Image,ImageDraw,ImageFont
import subprocess
src=subprocess.Popen('./render',stdout=subprocess.PIPE)
out=subprocess.Popen('ffmpeg -loglevel error -y -f rawvideo -s 1280x720 -pix_fmt rgb24 -r 30 -i - -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart DD04-FC15-Flight-Acceptance.mp4'.split(),stdin=subprocess.PIPE)
def font(n,b=False):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
h=font(30,True);p=font(20,True);sm=font(17)
for i in range(270):
 im=Image.new('RGB',(1280,720),'#0d1924')
 d=ImageDraw.Draw(im)
 d.text((30,20),'Paulo   /   Flight while firing',font=h,fill='white')
 d.text((32,72),['Glide   •   Watch the wing sweep','Bank   •   Watch the roll','Side view   •   Watch the legs'][i//90],font=p,fill='#c2ddf0')
 for j in range(2):
  im.paste(Image.frombytes('RGB',(640,476),src.stdout.read(640*476*3)),(640*j,120))
  d.text((25+640*j,140),['Integration .29','Acceptance patch'][j],fill=['#ffcb91','#72e2cc'][j],font=p)
 d.line((640,120,640,596),fill='#0d1924',width=2)
 status='FIRE HELD' if 15<=i%90<75 else 'GLIDE' if i//90!=1 else 'BANK'
 d.text((1240,60),status,font=p,anchor='ra',fill='#ffcb91')
 d.rectangle((32,620,1248,624),fill='#284057')
 d.rectangle((32,620,32+i*1216/269,624),fill='#72e2cc')
 d.text((32,655),'Matched rig simulation    /    Same inputs at 60 Hz    /    Software rendering with simplified lighting',font=sm,fill='#b1cee2')
 if i in [55,140,220]:im.resize((640,360)).save(str(i)+'.png')
 out.stdin.write(im.tobytes())
out.stdin.close();assert out.wait()==0 and src.wait()==0
