#!/usr/bin/env python3
"""Apply ONLY to the exact verified DD03 consolidation files; fail closed."""
import hashlib, pathlib, sys
base=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else pathlib.Path('.')
here=pathlib.Path(__file__).resolve().parent
module=base/'src/simulation/dd04/meteor-contact-transaction.js'
game=base/'src/game.js'
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
expected={module:'65735c88f151c7507d5f23f50332947503bc51ca',game:'ff5b8c4c4e7f11f1972eb355d9b88c98ffa92d70'}
for path,sha in expected.items():
 if blob(path.read_bytes())!=sha:raise SystemExit(f'REFUSED: {path} blob differs; review and port narrowly')
g=game.read_bytes()
old=b"dd04WaitingForCapacity=batch.results.some(r=>r.status==='capacity');"
new=b"dd04WaitingForCapacity=batch.pendingCapacity;"
if g.count(old)!=1:raise SystemExit('REFUSED: host anchor missing or ambiguous')
module.write_bytes((here/'meteor-contact-transaction.js').read_bytes())
game.write_bytes(g.replace(old,new))
for p in expected: print(p,blob(p.read_bytes()))
