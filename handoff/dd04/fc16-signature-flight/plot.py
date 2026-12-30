from pathlib import Path
import json
root=Path(__file__).resolve().parent
def read(path):return json.loads((root/'evidence'/path).read_text())['frames']
a=read('fc15/result-pad.json')
b=read('result-pad.json')
c=read('result-keyboard.json')
data=[[f['phase'],*[round(x[k],3) for k in ['y','vy','vx'] for x in row]] for row in zip(a,b,c) for f in [row[1]]]
html="""<!doctype html><meta charset="utf-8"><title>DD04 · Flight comparison</title>
<style>body{background:#0b1628;color:#ecf1ff;max-width:920px;margin:5vh auto;padding:0 18px;font:17px system-ui}
small{color:#88dacf;letter-spacing:1px}h1{font-size:clamp(22px,4vw,36px);margin:8px 0}svg,input{width:100%}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:8px;border-bottom:1px solid #40526a}td:first-child,th:first-child{text-align:left}p{line-height:1.45}b{color:#fbb264}strong{color:#78e0ca}</style>
<small>DRAGON DEFENSE · WAVE 17 · GUARDIAN SEED 1704</small>
<h1>Paulo’s diagonal pullout</h1>
<p>Vertical speed in world units per second. <b>FC15 simulated pad</b> and <strong>FC16 simulated pad</strong> follow the same dive. The dashed keyboard trace tracks the FC16 climb.</p>
<svg viewBox="0 0 880 290" id="graph"></svg>
<label for="time" id="label"></label><input id="time" type="range" min="0" max="70" value="55">
<table><thead><tr><th>Measure</th><th>FC15 pad</th><th>FC16 pad</th><th>FC16 keys</th></tr></thead><tbody id="rows"></tbody></table>
<p>Drag through 71 rendered samples. Each step represents 50 ms of game time. At the end of pullout the simulated controller recovers the full keyboard climb rate.</p>
<script>const d=DATA, graph=document.querySelector('#graph'), time=document.querySelector('#time'), X=i=>55+11.4*i,Y=v=>87-v*1.65;
function draw(){const i=+time.value,r=d[i];let s='<rect x="551" y="5" width="137" height="264" fill="#263a52"/><text x="564" y="18" fill="white" font-size="13">PULLOUT</text>';
for(let v of [-100,-50,0,38])s+='<text x="4" y="'+(Y(v)+5)+'" fill="#bbcada">'+v+'</text><path stroke="#425776" d="M55 '+Y(v)+'h800"/>';
for(let j=4;j<=6;j++)s+='<polyline fill="none" stroke="'+['#fbb264','#78e0ca','white'][j-4]+'" stroke-width="'+(j===6?1.6:4)+'" stroke-dasharray="'+(j===6?'5 6':'none')+'" points="'+d.map((f,n)=>X(n)+','+Y(f[j])).join(' ')+'"/>';
graph.innerHTML=s+'<path d="M'+X(i)+' 4v270" stroke="white"/>';
document.querySelector('#label').textContent=((i+1)*.05).toFixed(2)+' s · '+r[0];
document.querySelector('#rows').innerHTML=['Altitude','Vertical speed','Horizontal speed'].map((t,j)=>'<tr><td>'+t+'</td>'+r.slice(1+3*j,4+3*j).map(v=>'<td>'+v.toFixed(2)+'</td>').join('')+'</tr>').join('')}
time.oninput=draw;draw()</script>"""
(root/'Flight.html').write_text(html.replace('DATA',json.dumps(data)))
