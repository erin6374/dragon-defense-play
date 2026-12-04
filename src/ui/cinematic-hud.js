// Reversible presentation-only HUD layout. No gameplay/render/health changes.
const qs=new URLSearchParams(location.search);
const button=document.getElementById('cinema-hud-toggle');
const desktopAlerts=matchMedia('(min-width:851px)');
const hud=document.getElementById('hud'),power=document.getElementById('power-status'),toast=document.getElementById('toast');
const chapter=document.getElementById('campaign-chapter-label'),model=document.getElementById('model-status');
const controls=document.getElementById('bottom');
function setLayoutOffset(key,value){
 const css=value+'px';
 if(document.body.style.getPropertyValue(key)!==css)document.body.style.setProperty(key,css);
}
function layoutDesktopAlerts(){
 if(controls)setLayoutOffset('--dd-controls-clearance',Math.ceil(innerHeight-controls.getBoundingClientRect().top)+8);
 if(!desktopAlerts.matches||document.body.classList.contains('cinematic-hud')||!hud||!power||!toast)return;
 const powerTop=Math.max(120,Math.ceil(hud.getBoundingClientRect().bottom)+8);
 const toastTop=Math.max(166,powerTop+Math.ceil(power.getBoundingClientRect().height)+8);
 const warningTop=Math.max(208,toastTop+Math.ceil(toast.getBoundingClientRect().height)+8);
 const chapterTop=Math.ceil(hud.getBoundingClientRect().bottom)+8;
 const modelTop=chapterTop+Math.ceil(chapter.getBoundingClientRect().height)+6;
 const barrageTop=modelTop+Math.ceil(model.getBoundingClientRect().height)+8;
 for(const [key,value] of [['--dd-power-top',powerTop],['--dd-toast-top',toastTop],['--dd-warning-top',warningTop],
  ['--dd-chapter-top',chapterTop],['--dd-model-top',modelTop],['--dd-barrage-top',barrageTop]])setLayoutOffset(key,value);
}
// Observe size changes, not text mutations or simulation frames. A wrapped
// status or announcement gets new clearance; top-only writes do not resize it.
const alertResize=new ResizeObserver(layoutDesktopAlerts);
for(const el of [hud,power,toast,chapter,model,controls])if(el)alertResize.observe(el);
desktopAlerts.addEventListener('change',layoutDesktopAlerts);
window.addEventListener('resize',layoutDesktopAlerts);
function setEnabled(on){
 const enabled=Boolean(on);
 document.body.classList.toggle('cinematic-hud',enabled);
 button?.setAttribute('aria-pressed',String(enabled));
 if(button)button.textContent=enabled?'◱ Full HUD (H)':'🎬 Cinematic HUD (H)';
 layoutDesktopAlerts();
 return enabled;
}
const defaultMode=qs.get('hud')==='cinematic'||(qs.get('hud')!=='full'&&qs.get('qa')!=='1');
setEnabled(defaultMode);
button?.addEventListener('click',()=>setEnabled(!document.body.classList.contains('cinematic-hud')));
document.addEventListener('keydown',event=>{
 if(event.code!=='KeyH'||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
 const target=event.target;
 if(target?.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(target?.tagName))return;
 event.preventDefault();setEnabled(!document.body.classList.contains('cinematic-hud'));
});
window.__DD_CINEMA_HUD={setEnabled,snapshot:()=>({
 enabled:document.body.classList.contains('cinematic-hud'),
 toggleVisible:button?getComputedStyle(button).display!=='none':false,
 version:document.getElementById('game-build')?.textContent||''
})};
