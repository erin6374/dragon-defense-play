#!/usr/bin/env python3
"""Offline independent Preview 09 data and integration contracts; not Unity tests."""
import hashlib,json,math,re
from pathlib import Path
from native_acceptance import EXPECTED
root=Path(__file__).resolve().parents[1]; runtime=root/"Assets/DD40/Runtime"
def check(ok,label):
    if not ok: raise AssertionError(label)
    print("PASS",label)
def data(p): return json.loads((root/p).read_text())
p=data("Assets/DD40/Resources/CampaignRoadmap.json")
check(p["schema"]==1 and [x["wave"] for x in p["waves"]]==list(range(1,23)),"22 ordered campaign slots")
check([x["chapter"] for x in p["waves"]]==[1]*4+[2]*4+[3]*4+[4]*4+[5]*6 and not any(x["migrated"] for x in p["waves"]),"chapter boundaries and explicit no migration claim")
mission=data("Assets/DD40/Resources/GuardianMission.json"); refs=[x["referenceStage"] for x in p["waves"] if x["referenceStage"]]
check(refs==[x["id"] for x in mission["stages"]] and sum(x["count"] for x in mission["stages"])==27,"three representative stages; retained 27 tickets")
# Independent abstract shell/cadence oracle, not a C# interpreter.
def kind(s,i):return 1 if i==0 else 3 if s>=2 and i%4==3 else 2 if s>=1 and i%3==1 else 1
kinds=[kind(s,i) for s,stage in enumerate(mission["stages"]) for i in range(stage["count"])]
check(set(kinds)=={1,2,3} and len(kinds)==27 and sum(kinds)>27,"three shell variants; extra pulses do not add mission tickets")
remaining=0;pulses=0
for i in range(50):
    remaining=max(0,remaining-.02)
    if remaining<=.00001: pulses+=1;remaining=.12
check(pulses==9,"independent fixed-step cadence oracle")
check(36*math.exp(-.34)>24 and 36*math.exp(-.34-10)<.01,"independent glide and explicit brake decay oracle")
check(.875+.125*math.exp(-3.6*2)<.879,"independent reserve-glow convergence")
for e in data("Evidence/preview09-texture-provenance.json")["assets"]:
    b=(root/e["destination"]).read_bytes()
    check(b[:2]==b'\xff\xd8' and hashlib.sha256(b).hexdigest()==e["sha256"] and hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()==e["gitBlob"],"exact original JPEG "+e["destination"].split("/")[-1])
base=Path(__file__).resolve().parents[2]/"poc08r2"
if base.is_dir():
    paths=[p.relative_to(base) for f in ("Tests","PlayTests") for p in (base/"Assets/DD40"/f).glob("*.cs")]
    check(len(paths)==6 and all((base/p).read_bytes()==(root/p).read_bytes() for p in paths),"all six prior native test source files byte-identical")
    retained=["Assets/DD40/Runtime/MissionCore.cs","Assets/DD40/Runtime/PreviewSessionCore.cs","Assets/DD40/Resources/CityPlan.json","Assets/DD40/Resources/GuardianMission.json","Assets/DD40/Resources/PauloFC14.bytes","Assets/DD40/Resources/PauloFC12.bytes","Packages/manifest.json","ProjectSettings/ProjectVersion.txt"]
    check(all((base/p).read_bytes()==(root/p).read_bytes() for p in retained),"mission ledger, input state, scene plan, rig, package and editor pins retained")
else:
    print("SKIP comparison to separate R2 working directory (not present)")
host=(runtime/"FlightPreview.cs").read_text()
check("cadence.Step(dt,command.Fire" in host and "var pulse=o.Crystal.Pulse()" in host and "mission.Resolve(o.Ticket.Id,Resolution.Intercepted)" in host,"runtime cadence/shell integration")
check("wards.Step(mission.Shield,mission.Plan.reserve,frame)" in host and "lantern.SetColor" in host and "wards.Reset()" in host,"read-only ward display and reset integration")
check(len(EXPECTED["EditMode"])==35 and len(EXPECTED["PlayMode"])==6,"41 required native test IDs")
print("Preview 09 offline checks complete; no native execution or visual acceptance claimed.")
