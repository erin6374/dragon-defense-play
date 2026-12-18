#!/usr/bin/env python3
from pathlib import Path
import sys,hashlib
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'src/simulation/police-drones.js'
b=p.read_bytes()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
if blob(b)!='086885571ace42252f5549093f69b036054e30fe':raise SystemExit('REFUSED: AG/DD03 drone source changed')
def replace(a,c):
 global b
 a=a.encode();c=c.encode()
 if b.count(a)!=1:raise SystemExit('REFUSED: nonunique anchor '+str(a))
 b=b.replace(a,c)
replace('  let introMessageWave = 0;','  let introMessageWave = 0;\n  let nextShockAt = 0;')
replace('    const obstacles = getObstacleBounds?.() ?? [];','    const obstacles = getObstacleBounds?.() ?? [];\n    const readyShocks = [];')
replace("""        if (d.chargeTime >= chargeDur) {
          d.chargeTime = 0;
          d.shockCooldown = cfg ? cfg.shockCooldown : 4.5;
          d.model.telegraphRing.visible = false;
          _from.set(pos.x, pos.y - 0.18, pos.z);
          _to.copy(dragonPos).add(new THREE.Vector3(0, 0.4, 0));
          updateShockArc(d, _from, _to, elapsed);
          totalShocks++;
          onSound?.('warning', { x: pos.x });
          onDragonShock?.('POLICE DRONE SHOCK PULSE', d);
        } else {
          d.model.arcLines.visible = false;
        }""","""        if (d.chargeTime >= chargeDur) readyShocks.push({d,pos});
        d.model.arcLines.visible = false;""")
replace("""    }
  }

  function applyGas(""","""    }
    // One telegraphed pulse across the fleet per 1.8 simulation seconds.
    // Longest-ready drone first, deterministic ID tie-break; not loop order.
    if(readyShocks.length&&elapsed+1e-9>=nextShockAt){
      readyShocks.sort((a,b)=>b.d.chargeTime-a.d.chargeTime||a.d.id-b.d.id);
      const {d,pos}=readyShocks[0];
      nextShockAt=elapsed+1.8;
      d.chargeTime=0;
      d.shockCooldown=cfg?cfg.shockCooldown:4.5;
      d.model.telegraphRing.visible=false;
      _from.set(pos.x,pos.y-0.18,pos.z);
      _to.copy(dragonPos).add(new THREE.Vector3(0,0.4,0));
      updateShockArc(d,_from,_to,elapsed);
      totalShocks++;
      onSound?.('warning',{x:pos.x});
      onDragonShock?.('POLICE DRONE SHOCK PULSE',d);
    }
  }

  function applyGas(""")
replace('    introMessageWave = 0;\n  }','    introMessageWave = 0;\n    nextShockAt = 0;\n  }')
p.write_bytes(b);print(p,blob(b))
