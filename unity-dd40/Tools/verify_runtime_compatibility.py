"""Offline source contracts only. Native assertions are RuntimeCompatibilityTests."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
R=ROOT/"Assets/DD40/Runtime"
city=(R/"CityBackdrop.cs").read_text()
host=(R/"FlightPreview.cs").read_text()
smoke=(R/"PlayerSmokeProbe.cs").read_text()
runner=(ROOT/"Tools/native_acceptance.py").read_text()
tests=(ROOT/"Assets/DD40/PlayTests/RuntimeCompatibilityTests.cs").read_text()
def check(ok,name):
    if not ok: raise AssertionError(name)
    print("PASS",name)
cs="\n".join(p.read_text() for p in (ROOT/"Assets/DD40").rglob("*.cs"))
check(not re.search(r'\bRenderSettings\.customReflection\b',cs),"No executable use of deprecated Cubemap getter/setter")
check("Texture oldReflection;" in city and "oldReflection=RenderSettings.customReflectionTexture;" in city,"Prior texture captured without Cubemap cast")
check(city.index("reflection.Apply(true,false)")<city.index("RenderSettings.customReflectionTexture=reflection;")<city.index("RenderSettings.defaultReflectionMode=DefaultReflectionMode.Custom;"),"Install complete generated texture before custom mode")
check(all(s in city for s in ("oldReflectionMode=RenderSettings.defaultReflectionMode","oldReflectionIntensity=RenderSettings.reflectionIntensity","RenderSettings.customReflectionTexture=oldReflection","RenderSettings.defaultReflectionMode=oldReflectionMode","RenderSettings.reflectionIntensity=oldReflectionIntensity","RenderSettings.customReflectionTexture==reflection")),"Restore prior mode, intensity and owned texture only")
check("catch{ReleaseReflection();throw;}" in city and "finally{CityMaterials.Release(reflection)" in city,"Partial generation failure and owned texture cleanup")
startup=host[host.index("void Start()"):host.index("void Optional(")]
check(startup.index("ApplyCamera(0)")<startup.index("city.Initialize()")<startup.index("sceneReady=true;")<startup.index('Optional("reflection"'),"Camera and essential scene before optional reflection")
check(startup.count('Optional("')==7 and all('Optional("'+k+'"' in startup for k in ("lighting","reflection","sky","post-processing","particles","decorative debris")),"Six independent optional subsystems")
check("catch(Exception e)" in host and "presentationFailures.Add(name)" in host and "if(presentationFailures.Contains(name))return" in host,"Once-per-effect failure status")
check("CameraClearFlags.SolidColor" in host and "if(cam)cam.clearFlags=CameraClearFlags.SolidColor" in host,"Solid camera background fallback")
check(all(x in host for x in ("if(fx)Optional(","if(debris)Optional(","EmitIntercept(pos,sequence++);EmitDebris","if(debris)Optional(\"decorative debris\",debris.Clear","if(fx)Optional(\"particles\",fx.Clear")),"Null-safe optional effects during scored play and reset")
check(all(x in smoke for x in ("r.presentationFailures!=0","!r.camera","!r.reflection","!r.postProcessing","!r.particles","!r.debris")) and 'r.get("presentationFailures") == 0' in runner,"Full native acceptance cannot pass degraded presentation")
check(all(x in tests for x in ("customReflectionTexture=null","TextureDimension.Cube","customReflectionTexture=replacement","EditorPresentationFault=","p.Mission.Intercepted","p.ResetArena()")),"Authored native regression covers null, non-Cubemap, external ownership, degraded gameplay")
check("UnityEditor.PackageManager.PackageInfo.GetAllRegisteredPackages()" in (ROOT/"Assets/DD40/Editor/PreviewBuilder.cs").read_text(),"R1 compiler namespace correction preserved")
print("13 offline runtime compatibility source checks passed. They did not execute Unity/C#.")
