"""Run once before serving the release root."""
from pathlib import Path
import hashlib,sys
with Path(__file__).with_name('inputs.sha256').open() as manifest:
 for row in manifest:
  digest,path=row.strip().split('  ',1)
  if hashlib.sha256((Path(sys.argv[1])/path).read_bytes()).hexdigest()!=digest:
   raise SystemExit('Input differs: '+path)
print('integration.33 flight inputs match')
