// Fail-closed Preview 11 acceptance policy. Evidence must identify the exact
// candidate SHA, never a preceding build. A software-renderer pass is not
// native GPU acceptance. The policy does not publish or merge anything.
export function evaluatePark13Release(sha,evidence={}){
 const gates=[];
 const add=(name,ok,reason)=>gates.push({name,passed:!!ok,reason:ok?'verified':reason});
 const exact=r=>r?.source===sha&&/^[a-f0-9]{40}$/.test(sha);
 const {source,browser,native,visual,package:pkg}=evidence??{};
 add('source',exact(source)&&source.passed===true&&source.records===165&&source.originalParcels===122&&source.footprintChecks===33825&&source.surfaceChecks===326880&&source.rearTies===5&&source.conflicts===0&&source.lifecycleTargets===165,'exact source audit evidence missing or incomplete');
 const runs=Array.isArray(browser?.runs)?browser.runs:[];
 const on=runs.find(r=>r?.enabled===true),off=runs.find(r=>r?.enabled===false);
 add('browser',exact(browser)&&browser.passed===true&&Array.isArray(browser.errors)&&browser.errors.length===0&&browser.runs?.length===2&&on?.school&&off?.school&&on.parcels===122&&off.parcels===122&&on.expansion?.buildings===165&&off.expansion===null&&on.liveMeteor?.after?.damage>0&&on.liveMeteor?.repaired?.damage===0&&on.afterRepairDelay?.meteors===0&&on.afterRepairDelay?.fragments===0,'exact baseline/expansion browser evidence and live meteor/repair required');
 const hardware=String(native?.renderer??'');
 const metrics=Array.isArray(native?.cases)?native.cases.filter(Boolean):[];
 const validCase=c=>Number.isFinite(c.averageFPS)&&Number.isFinite(c.p95FrameMs)&&Number.isFinite(c.samples)&&c.samples>=300&&c.contextLost===0&&c.focused===true&&c.completed===true;
 // Initial candidate thresholds, anchored to Preview 10's 45 FPS Balanced
 // target and 33.5 ms p95 on RTX 3060. A paired baseline is mandatory.
 const required=['traverse','bombardment'];
 const nativeOK=required.every(name=>{
  const base=metrics.find(c=>c.name===name&&c.expansion===false),test=metrics.find(c=>c.name===name&&c.expansion===true);
  return base&&test&&validCase(base)&&validCase(test)&&base.averageFPS>=40&&test.averageFPS>=40&&test.p95FrameMs<=40&&test.averageFPS>=base.averageFPS*.9&&test.p95FrameMs<=base.p95FrameMs*1.2;
 });
 add('native',exact(native)&&native.passed===true&&/RTX\s*3060/i.test(hardware)&&!/swiftshader|llvmpipe|software|warp/i.test(hardware)&&native.preset==='Balanced'&&native.fpsCap===45&&native.viewport?.width===1280&&native.viewport?.height===720&&nativeOK,'matched RTX 3060 native baseline and expansion runs required');
 const visualNames=['north','central','south','campus','street-seams','damage-repair'];
 add('visual',exact(visual)&&visual.approved===true&&typeof visual.reviewer==='string'&&visual.reviewer.trim().length>0&&visualNames.every(name=>Array.isArray(visual.views)&&visual.views.some(v=>v?.name===name&&v.approved===true&&typeof v.evidence==='string'&&v.evidence.length>0)),'explicit review of all six views required');
 const packageCases=[['baseline','baseline','5.5.0-integration.11',0],['expansion','expansion','5.5.0-integration.11',165],
  ['rollback','rollback','5.5.0-integration.10',0],['candidate-relaunch','expansion','5.5.0-integration.11',165]];
 const packageOK=Array.isArray(pkg?.checks)&&pkg.checks.length===packageCases.length&&packageCases.every(([label,mode,version,expansion],i)=>{
  const c=pkg.checks[i],b=c?.browser,r=b?.runtime;
  return c?.label===label&&c.mode===mode&&c.version===version&&(mode!=='rollback'||c.rollbackCompatibility==='process-local-mime')&&b?.passed===true&&b.version===version&&b.enabled===(mode==='expansion')&&Array.isArray(b.errors)&&b.errors.length===0&&r?.version===version&&r.school===true&&r.parcels===122&&r.expansion===expansion&&r.draws>0;
 });
 add('package',exact(pkg)&&pkg.passed===true&&pkg.platform==='win32'&&typeof pkg.archive==='string'&&/^[a-f0-9]{64}$/.test(pkg.sha256??'')&&pkg.launcherSmoke===true&&pkg.version==='5.5.0-integration.11'&&pkg.rollbackVerified===true&&pkg.rollbackSource==='9603dcd0ff83867d25d435749354ca1681a0834b'&&/^[a-f0-9]{64}$/.test(pkg.rollbackSHA256??'')&&packageOK,'exact Windows archive launch, immutable Preview 10 rollback and candidate relaunch evidence required');
 return {source:sha,ready:gates.every(g=>g.passed),gates};
}
