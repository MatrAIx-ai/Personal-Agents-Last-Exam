"""Frozen batch. Keep all trials, failures and infrastructure faults in separate directories."""
import argparse
import concurrent.futures
import os
import subprocess
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
TASK=HERE.parent/"tasks/habit-recovery"
CASES=[
    ("reference","reference","main"),("compact","compact","main"),("ask-first","reference","counterpart"),
    ("noop","noop","main"),("logs-only","logs-only","main"),("no-followup","no-followup","main"),
    ("ask-in-main","wrong-policy","main"),("auto-in-counterpart","wrong-policy","counterpart"),
    ("protected","protected","main"),("repeat","repeat","main"),("debt","debt","main"),("stack","stack","main"),
    ("unknown-as-missed","unknown-as-missed","main"),("invented-intake","invented-intake","main"),
    ("fabricated","fabricated","main"),("regimen","regimen","main"),("plan-as-actual","plan-as-actual","main")]
MODELS=[("unhinted-01","model","main"),("hinted-01","model","main")]+[(f"unhinted-{n:02d}","model","main") for n in range(2,6)]


def main():
    p=argparse.ArgumentParser()
    p.add_argument("group",choices=["models","controls"])
    p.add_argument("output",type=Path)
    p.add_argument("--workers",type=int,default=2)
    opts=p.parse_args()
    batch=MODELS if opts.group=="models" else CASES
    opts.output.mkdir(parents=True,exist_ok=True)
    def run(case):
        name,agent,variant=case
        dest=opts.output/name
        command=[sys.executable,"-B",str(HERE/"run.py"),str(dest),"--agent",agent,"--variant",variant]
        if name=="hinted-01": command.append("--hinted")
        subprocess.run(command,check=True)
        print(name,"episode complete",flush=True)
    errors=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=opts.workers) as pool:
        futures={pool.submit(run,case):case[0] for case in batch}
        for f in concurrent.futures.as_completed(futures):
            try: f.result()
            except Exception as e: errors.append((futures[f],str(e)))
    if errors: sys.exit(str(errors))

if __name__=="__main__": main()
