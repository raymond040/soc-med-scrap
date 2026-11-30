#!/usr/bin/env python3
"""Export only local XHS source/state from the correct workspace. No browser/network/scheduler.
Requires paused tasks and no writers. Refuses active markers/locks, symlinks, output overwrite.
Copies redact xsec_token values. Never restores/changes state, clears gates or runs old code.
Not a transactional backup: pause/stop writers first; hashes detect observed changes.
"""
import argparse,hashlib,json,re,sys,zipfile,os
from pathlib import Path
from datetime import datetime,timezone
p=argparse.ArgumentParser();p.add_argument('--workspace',required=True);p.add_argument('--out',required=True);a=p.parse_args()
w=Path(a.workspace).resolve();roots=[w/'output/xhs-pulse',w/'output/xhs-live'];out=Path(a.out).resolve()
if not all(r.is_dir() for r in roots):sys.exit('Missing required source/live directories; verify workspace mapping.')
if not (roots[1]/'state.json').is_file():sys.exit('Missing state.json; never seed from a historical export.')
if out.exists() or out.with_suffix(out.suffix+'.part').exists():sys.exit('Output or partial already exists. Inspect before choosing a new output name.')
for root in roots:
 if root==out or root in out.parents:sys.exit('Output must be outside collected trees.')
paths=sorted([f for r in roots for f in r.rglob('*') if f.is_file() or f.is_symlink()])
for f in paths:
 if f.is_symlink():sys.exit('Symlink refused: '+str(f))
 if f.name.endswith('.lock') or f.name=='active-run.json':sys.exit('Lock/active marker present; investigate without deleting it: '+str(f))
state=json.loads((roots[1]/'state.json').read_text())
if state.get('schema')!=1 or not isinstance(state.get('posts'),dict):sys.exit('Unexpected master schema.')
before={str(f):hashlib.sha256(f.read_bytes()).hexdigest() for f in paths};redactions=[];manifest=[]
part=out.with_suffix(out.suffix+'.part');out.parent.mkdir(parents=True,exist_ok=True)
try:
 with zipfile.ZipFile(part,'w',zipfile.ZIP_DEFLATED) as z:
  for f in paths:
   b=f.read_bytes();rel=f.relative_to(w).as_posix()
   if hashlib.sha256(b).hexdigest()!=before[str(f)]:raise RuntimeError('File changed while exporting: '+rel)
   try:
    s=b.decode('utf-8');s,n=re.subn(r'(?i)(xsec_token(?:=|%3D))[A-Za-z0-9_+/%=\-]{20,}',r'\1[REDACTED]',s)
    if n:b=s.encode();redactions.append({'path':rel,'signed_tokens_removed':n})
   except UnicodeDecodeError:pass
   z.writestr(rel,b);manifest.append({'path':rel,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()})
  after=sorted([str(f) for r in roots for f in r.rglob('*') if f.is_file() or f.is_symlink()])
  if after!=[str(f) for f in paths]:raise RuntimeError('Collection membership changed during export.')
  for f in paths:
   if f.is_symlink() or hashlib.sha256(f.read_bytes()).hexdigest()!=before[str(f)]:raise RuntimeError('File changed during export: '+str(f))
  z.writestr('EXPORT_MANIFEST.json',json.dumps({'created_at':datetime.now(timezone.utc).isoformat(),'workspace_role':'Operator must confirm authoritative project','master_posts':len(state['posts']),'files':manifest,'redactions':redactions,'warning':'Internal data. Not complete anonymization. No browser session/credentials intentionally collected. Review for unexpected files before transfer.'},indent=2))
 os.replace(part,out)
except BaseException:
 if part.exists():part.unlink()
 raise
print(json.dumps({'path':str(out),'master_posts':len(state['posts']),'files':len(manifest),'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'no_scan_or_schedule_change':True},indent=2))
