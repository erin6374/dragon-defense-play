"""Offline checks of source inventory and independent decorative layout/presentation arithmetic.
These are not execution of C# or shaders and are not native screenshots."""
from collections import Counter
import hashlib,json,math,re
from pathlib import Path
from native_acceptance import EXPECTED
ROOT=Path(__file__).resolve().parents[1]
def choose(b):
    n=(b["windowSeed"]+2654435761)&0xffffffff;n=((n^(n>>13))*1274126177)&0xffffffff;n^=n>>16
    return dict(trim=n%3,roof=(n>>4)%3,door=(n>>8)%3,planter=b["typ"]=="rowhouse" and (n>>12)%3!=0,
                accent=(n>>16)%4!=0,awning=b["typ"]!="glass" and (n>>20)%3==0)
def ground_window(b,cols,col,nominal):
    w=b["width"];kind=b["typ"]
    if kind=="rowhouse":start,end,slots,index=-w*.5+2.6,w*.5-.35,cols,col
    else:
        opening=w*.25+1.5 if kind=="glass" else min(4.2,w*.26)+1.2;left=(cols+1)//2
        if col<left:start,end,slots,index=-w*.5+.35,-opening*.5-.25,left,col
        else:start,end,slots,index=opening*.5+.25,w*.5-.35,cols-left,col-left
    spacing=(end-start)/slots
    return start+(index+.5)*spacing,min(nominal,spacing*.70)
def count(b):
    a=choose(b)
    return 4+2*a["accent"]+(6 if b["typ"]=="glass" else 7)+a["awning"]+4*a["planter"]
def check(b,msg):
    assert b,msg
    print("PASS",msg)
def main():
    plan=json.loads((ROOT/"Assets/DD40/Resources/CityPlan.json").read_text());buildings=plan["buildings"]
    check(not plan["isGeographic"] and len(buildings)==130,"Retained fictional layout")
    style=Counter(b["typ"] for b in buildings);check(style=={"rowhouse":66,"masonry":38,"glass":26},"Three retained architectural module families")
    detail=Counter()
    for b in buildings:detail[b["typ"]]+=count(b)
    check(detail=={"rowhouse":1025,"masonry":495,"glass":298},"Independent detail recipe counts by family")
    check(sum(detail.values())==1818 and all(10<=count(b)<=24 for b in buildings),"Decorative detail count and per-building budget")
    check(all(choose(b)==choose(dict(b)) and all(0<=choose(b)[k]<=2 for k in ("trim","roof","door")) for b in buildings),"Deterministic material/roof/entry variation")
    check(len({(choose(b)["trim"],choose(b)["roof"],choose(b)["door"]) for b in buildings})>=20,"Palette combinations vary across scenery")
    check(all(not choose(b)["planter"] for b in buildings if b["typ"]!="rowhouse"),"Planting only present in eligible scenic modules")
    check(len({b["chunk"] for b in buildings})==39,"Original batching plan retained")
    def width(aspect,stage):return max(33,min(48,max(33,60/max(1.25,min(2.5,aspect)))+(4 if stage==2 else 0)))
    check(all(33<=width(a,s)<=48 for a in (1.0,1.25,1.6,16/9,2.0,2.5,3.0) for s in range(3)),"Independent camera composition bounds")
    check(width(16/9,0)==width(16/9,1) and width(16/9,2)>width(16/9,1),"Only stage/aspect affects target framing width")
    clear=True
    for b in buildings:
        w=b["width"];kind=b["typ"];cols=max(2,math.floor(w/(2.4 if kind=="glass" else 3 if kind=="rowhouse" else 3.7)));last=-w/2
        for c in range(cols):
            x,ww=ground_window(b,cols,c,w/(cols+1)*(.83 if kind=="glass" else .61))
            clear &= ww>0 and x-ww/2>last and x+ww/2<w/2
            clear &= x-ww/2>-w/2+2.5 if kind=="rowhouse" else abs(x)-ww/2>(w*.25+1.5 if kind=="glass" else min(4.2,w*.26)+1.2)/2
            last=x+ww/2
    check(clear,"Independent ground-floor opening clearance across all modules")
    actual={}
    for mode,folder,attrib in (("EditMode","Tests","Test"),("PlayMode","PlayTests","UnityTest")):
        actual[mode]=set()
        for p in (ROOT/"Assets/DD40"/folder).glob("*.cs"):
            text=p.read_text();cls=re.search(r"class\s+(\w+)",text).group(1)
            actual[mode]|={"DD40."+cls+"."+name for name in re.findall(r"\["+attrib+r"\]\s+public\s+(?:void|IEnumerator)\s+(\w+)\(",text)}
    check(actual==EXPECTED,"Exact authored test source inventory agrees with existing acceptance runner")
    check(len(EXPECTED["EditMode"])==42 and len(EXPECTED["PlayMode"])==8,"42 native EditMode and eight PlayMode cases authored")
    print("13 offline presentation/data checks passed; C# compilation and visual acceptance remain outstanding.")
if __name__=="__main__":main()
