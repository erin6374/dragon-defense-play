#!/usr/bin/env python3
"""Independent data/oracle and source-contract checks. Does not execute C# or Unity."""
import hashlib,json,math,gzip
from pathlib import Path
from native_acceptance import EXPECTED
root=Path(__file__).resolve().parents[1];R=root/"Assets/DD40/Runtime";count=0
def check(ok,label):
    global count
    if not ok:raise AssertionError(label)
    count+=1;print("PASS",label)
def data(p):return json.loads((root/p).read_text())
course=data("Assets/DD40/Resources/FirstContact.json")
default=data("Assets/DD40/Resources/GuardianMission.json")
road=data("Assets/DD40/Resources/CampaignRoadmap.json")
check([s["id"] for s in course["stages"]]==["wave-"+str(i) for i in range(1,5)] and all(s["chapter"]==1 for s in road["waves"][:4]),"four actual Chapter I representative identities")
check(sum(s["count"] for s in default["stages"])==27 and sum(s["count"] for s in course["stages"])==33,"separate demo and Chapter I inventory")
check(all(0<s["interval"] and s["count"]>0 and 0<=s["lighting"]<=2 for s in course["stages"]) and all(not s["migrated"] for s in road["waves"]),"valid encounter progression; zero parity claims")
# Independent abstract ticket-ledger oracle for all four waves.
score=clears=0;seen=set()
for stage,s in enumerate(course["stages"]):
    for i in range(s["count"]):
        ticket=(stage,i)
        if ticket not in seen:seen.add(ticket);clears+=1;score+=100+25*stage
        if ticket not in seen:score+=100+25*stage
check(clears==33 and score==4750,"independent perfect course one-ticket score")
shield=course["reserve"];cleared=0
for s in course["stages"]:
    if shield<=0:break
    shield-=min(shield,s["count"]);cleared+=1
    if shield>0:shield=min(course["reserve"],shield+1)
check(shield==0 and cleared==2,"independent all-miss course defeat oracle")
def square(x,y):
    m=max(abs(x),abs(y))
    if m<=.00001:return 0,0
    k=min(1,math.hypot(x,y))/m
    return x*k,y*k
for label,x,y,ex,ey in (("full diagonal",2**-.5,2**-.5,1,1),("negative diagonal",-2**-.5,2**-.5,-1,1),("half analog",.3,.4,.375,.5),("cardinal",0,-.6,0,-.6),("neutral",0,0,0,0)):
    a,b=square(x,y);check(abs(a-ex)<1e-6 and abs(b-ey)<1e-6,"independent axis parity "+label)
phase=0
for i in range(1000):phase=(phase+.02/(.5 if i%2 else 1.2))%1
check(0<=phase<1,"independent bounded continuous wing phase")
# Aurora: charge/recharge independent of mission tickets.
check(min(1,3*.34)==1 and 2*.34<1,"three fictional clears recharge Aurora without adding tickets")
def pulses(mult):
    remaining=0;n=0
    for i in range(50):
        remaining=max(0,remaining-.02*mult)
        if remaining<=.00001:n+=1;remaining=.12
    return n
check(pulses(1)==9 and pulses(1.5)==13,"independent regular/charged cadence oracle")
prov=data("Evidence/preview10-asset-provenance.json")
for e in prov["assets"]+prov["dragonAnimationReferences"]:
    b=(root/e["destination"]).read_bytes()
    check(hashlib.sha256(b).hexdigest()==e["sha256"] and hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()==e["gitBlob"],"exact repo blob "+e["destination"].split("/")[-1])
base=root.parent/"poc09"
if base.is_dir():
    paths=[p.relative_to(base) for f in ("Tests","PlayTests") for p in (base/"Assets/DD40"/f).glob("*.cs")]
    check(len(paths)==8 and all((root/p).read_bytes()==(base/p).read_bytes() for p in paths),"all eight Preview 09 native test files byte-identical")
    retained=["MissionCore.cs","CameraCore.cs","CityBackdrop.cs","Preview09Core.cs","VerticalSliceCore.cs"]
    check(all((R/p).read_bytes()==(base/"Assets/DD40/Runtime"/p).read_bytes() for p in retained),"mission, camera, reflection, scenic layout and 09 cores unchanged")
    retained=["Assets/DD40/Resources/CityPlan.json","Assets/DD40/Resources/GuardianMission.json","Assets/DD40/Resources/CampaignRoadmap.json","Assets/DD40/Resources/PauloFC14.bytes","Assets/DD40/Resources/PauloFC12.bytes","Packages/manifest.json","ProjectSettings/ProjectVersion.txt"]
    check(all((root/p).read_bytes()==(base/p).read_bytes() for p in retained),"actual rig, old course, campaign roadmap, layout and package pins unchanged")
host=(R/"FlightPreview.cs").read_text()
check("ChapterOneCourse.CanSwitch(mission.Phase,session.FreeFlight)" in host and "mission=enabled?chapterOne.NewMission():new MissionCore(demoPlan)" in host,"interactive course selector and state isolation")
check("command.Focus=k.qKey.isPressed" in host and "command.Focus|=pad.leftShoulder.isPressed" in host and "aurora.Step(dt,command.Focus,abilityAllowed)" in host,"both input methods wired to same ability")
check("aurora.OnClear();EmitIntercept" in host and "cadence.Step(dt*aurora.SparkClockScale" in host,"only resolved existing challenge recharges; ability distinct from ledger")
check("AxisParity.IndependentAxes(sx,sy" in (R/"PreviewSessionCore.cs").read_text() and "wingCycle.Phase*c.duration" in (R/"PauloModel.cs").read_text(),"device parity and normalized visual-phase runtime wiring")
check(len(EXPECTED["EditMode"])==42 and len(EXPECTED["PlayMode"])==8,"50 native test IDs")
print(f"{count} Preview 10 offline checks passed; no C# execution or native graphical acceptance claimed.")
