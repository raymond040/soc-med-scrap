#!/usr/bin/env python3
"""Offline checksum verification. Reads only; does not scan, authenticate or schedule."""
import argparse,hashlib,json,sys
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('root',nargs='?',default='.');a=p.parse_args();root=Path(a.root).resolve()
m=json.loads((root/'MANIFEST.json').read_text());errors=[]
for r in m['files']:
 rel=Path(r['path'])
 if rel.is_absolute() or '..' in rel.parts:errors.append('Unsafe path '+str(rel));continue
 f=root/rel
 if f.is_symlink() or not f.is_file():errors.append('Missing/unsafe '+str(rel));continue
 b=f.read_bytes()
 if len(b)!=r['bytes'] or hashlib.sha256(b).hexdigest()!=r['sha256']:errors.append('Mismatch '+str(rel))
expected={r['path'] for r in m['files']}|{'MANIFEST.json'}
extra=[str(f.relative_to(root)) for f in root.rglob('*') if f.is_file() and str(f.relative_to(root)) not in expected]
print(json.dumps({'files_checked':len(m['files']),'errors':errors,'extra_files':extra,'notice':'Hashes cover delivered copies; not a signature, original-history hash, or live-platform test.'},indent=2));sys.exit(1 if errors else 0)
