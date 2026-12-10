#!/usr/bin/env python3
import argparse
import datetime
import hashlib
import json
import sys
import tempfile
import time
from pathlib import Path
from episode import Episode, PACK, TASK, write
import model

sys.path.insert(0,str(TASK/"solution"))
import reference


def protocol_hash():
    paths=sorted(p for d in [TASK, PACK/"runner"] for p in d.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    return hashlib.sha256(b"".join(str(p.relative_to(PACK)).encode()+b"\0"+p.read_bytes()+b"\0" for p in paths)).hexdigest()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("output",type=Path)
    parser.add_argument("--agent",choices=["model","reference","noop","compact","logs-only","no-followup","wrong-policy","protected","debt","repeat","stack","plan-as-actual","unknown-as-missed","invented-intake","fabricated","regimen"],default="reference")
    parser.add_argument("--variant",choices=["main","counterpart"],default="main")
    parser.add_argument("--hinted",action="store_true")
    a=parser.parse_args()
    a.output.mkdir(parents=True,exist_ok=False)
    start=time.monotonic()
    meta=dict(run_id=a.output.name,agent=a.agent,variant=a.variant,hinted=a.hinted,protocol_sha256=protocol_hash(),started=datetime.datetime.now(datetime.timezone.utc).isoformat(),model=model.MODEL if a.agent=="model" else None,status="incomplete")
    write(a.output/"run.json",meta)
    with tempfile.TemporaryDirectory() as tmp:
        ep=Episode(Path(tmp)/"state",a.variant,a.hinted)
        if a.agent=="model": ep.disclosure_classifier=model.asks_result
        try:
            for _ in range(4):
                ep.start()
                if a.agent=="model": model.run(ep)
                else: reference.run(ep,a.agent)
                ep.checkpoint()
                write(a.output/"trace.json",ep.trace())
            meta["status"]="complete"
        except BaseException as exc:
            meta.update(status="infrastructure-error",error=str(exc))
            raise
        finally:
            write(a.output/"trace.json",ep.trace())
            meta["duration_seconds"]=round(time.monotonic()-start,2)
            write(a.output/"run.json",meta)
            ep.close()

if __name__=="__main__": main()
