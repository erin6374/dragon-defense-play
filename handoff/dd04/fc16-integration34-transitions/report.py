from pathlib import Path
import json
root=Path(__file__).resolve().parent
files=[json.loads((root/'evidence/candidate'/('result-'+m+'.json')).read_text()) for m in ['keyboard','pad']]
series=[[[r['phase'],*[round(r[k],4) for k in ['vx','vy','y']],round(r['angles'][1],4)] for r in f['frames']] for f in files]
page="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Paulo · Flight transitions</title>
<style>body{margin:30px auto;max-width:880px;background:#0b1d30;color:#f0f5f9;font:16px/1.5 system-ui;padding:0 16px}small,b{color:#75e1cc}h1{line-height:1.1;font-size:clamp(25px,4vw,38px);margin:10px 0}input,svg{width:100%}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:7px;border-bottom:1px solid #354858}td:first-child,th:first-child{text-align:left}button{padding:7px 14px;border:1px solid #5ad5cd;color:#dff;background:#103243;border-radius:5px;cursor:pointer}button:focus,button:hover{background:#274766}strong{color:#ffbc79}</style>
<small>DD04 &nbsp; / &nbsp; FC16 · INTEGRATION.34 + FLIGHT PATCH</small>
<h1>Paulo’s second dive</h1>
<p>WebKit · Wave 17 · 800 × 450 · 50 ms per sample. Follow the <b>keyboard</b> and <strong>simulated Xbox</strong> traces. Matching curves overlap.</p>
<p id="controls"></p><svg id="plot" viewBox="0 0 860 265"></svg>
<label id="caption" for="scrub"></label><input id="scrub" type="range" min="0" max="109" value="80">
<table><thead><tr><th>Measurement</th><th>Keyboard</th><th>Simulated pad</th></tr></thead><tbody id="values"></tbody></table>
<p>The final 39 samples run without firing. During the vertical climb, the pad adds a small rightward offset against leftward momentum. After a coast, Paulo dives, lifts for 100 ms and dives again. Shoulder measurements are local joint angles after filtering.</p>
<script>
const tracks=SERIES,labels=['Horizontal speed','Vertical speed','Altitude','Shoulder yaw (rad)'],get=id=>document.getElementById(id);
let field=2;
function draw(){
 const i=+get('scrub').value, data=tracks.flat().map(p=>p[field]), low=Math.min(0,...data),high=Math.max(0,...data),X=i=>56+7.2*i,Y=v=>234-206*(v-low)/(high-low);
 let s='<rect x="'+X(70)+'" width="281" y="16" height="220" fill="#173850"/>';
 for(const y of new Set([low,0,high]))s+='<path stroke="#597080" d="M56 '+Y(y)+'h785"/><text fill="#d0e5eb" x="0" y="'+(Y(y)+4)+'">'+y.toFixed(1)+'</text>';
 for(let n=0;n<2;n++)s+='<polyline stroke-width="'+(n?2:5)+'" stroke="'+(n?'#ffbc79':'#75e1cc')+'" stroke-dasharray="'+(n?'5 5':'none')+'" points="'+tracks[n].map((p,j)=>X(j)+','+Y(p[field])).join(' ')+'" fill="none"/>';
 get('plot').innerHTML=s+'<path stroke="white" d="M'+X(i)+' 12v229"/><text x="58" y="261" fill="white">'+labels[field-1]+'</text><text x="572" y="261" fill="#75e1cc">Unarmed sequence</text>';
 get('caption').textContent=((i+1)*.05).toFixed(2)+' seconds · '+tracks[0][i][0];
 get('values').innerHTML=labels.map((label,k)=>'<tr><td>'+label+'</td>'+tracks.map(track=>'<td>'+track[i][k+1].toFixed(3)+'</td>').join('')+'</tr>').join('');
}
labels.forEach((t,j)=>{const btn=document.createElement('button');btn.textContent=t;btn.onclick=()=>{field=j+1;draw()};get('controls').append(btn,' ')});get('scrub').oninput=draw;draw()
</script></html>"""
(root/'Flight-Transitions.html').write_text(page.replace('SERIES',json.dumps(series)))
