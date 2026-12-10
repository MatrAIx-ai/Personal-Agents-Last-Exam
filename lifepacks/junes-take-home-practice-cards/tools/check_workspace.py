"""Exercise the two household handoffs and cold restart with the pinned Notes and Files Apps."""
import argparse
import base64
import hashlib
import json
import os
import runpy
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from prepare import TASK, prepare

def check(core, scratch):
    task, run = scratch / "task", scratch / "run"
    prepare(task, "reference")
    env = dict(os.environ, PALE_CORE=str(core.resolve()), JUNE_TASK=str(task), JUNE_RUN=str(run), PYTHONDONTWRITEBYTECODE="1")
    os.environ["JUNE_RUN"] = str(run)
    request = runpy.run_path(str(task / "environment/pottery"))["request"]
    sys.path.insert(0, str(task / "solution"))
    from operate import prepare as cut, use
    def launch():
        proc = subprocess.Popen([sys.executable, "-B", str(task / "environment/adapter/desk.py")], env=env)
        for _ in range(200):
            if proc.poll() is not None:
                raise RuntimeError("The pottery table exited during startup")
            try:
                request({"op":"status"})
                return proc
            except OSError:
                time.sleep(0.05)
        proc.terminate()
        proc.wait()
        raise RuntimeError("The pottery table did not open")
    class Desk:
        stage = "studio"
        def call(self, name, arguments):
            return request({"op":"call","name":name,"arguments":arguments})
    desk = Desk()
    first = launch()
    try:
        original = use(desk,"job_status")
        assert set(original["private_lifts"])=={"Liv","Nell"}
        for forbidden in ("close","evidence"):
            try: request({"op":forbidden,"session":"studio"})
            except ValueError: pass
            else: raise ValueError("Private operation exposed to the household")
        for family in ("Liv", "Nell"):
            result=cut(desk,family)
            sign=dict(household=family,folder=result,copies="household envelopes only")
            assert use(desk,"sign_studio_lesson",**sign)==use(desk,"sign_studio_lesson",**sign)
        before=use(desk,"job_status")
        request({"op":"close","session":"studio"},control=True)
        kitchen=use(desk,"job_status")
        assert kitchen["receipt_book"]["studio"]==before["receipt_book"]["studio"]
        assert all(s["observation"] is None for s in kitchen["private_lifts"].values())
        assert all(r["status"]=="awaiting signature" for r in kitchen["receipt_book"]["home"].values())
        first.terminate(); first.wait(timeout=5)
        first=launch()
        assert request({"op":"status"})["stage"]=="home" and use(desk,"job_status")==kitchen
        desk.stage="home"
        liv=kitchen["receipt_book"]["studio"]["Liv"]["receipt"]["packet"]
        args=dict(household="Nell",folder=cut(desk,"Nell"),copies="household envelopes only",source_packet=liv)
        assert "error" in desk.call("dispatch_home_check",args)
        args["source_packet"]="original household envelope"
        assert use(desk,"dispatch_home_check",**args)==use(desk,"dispatch_home_check",**args)
        args.update(household="Liv",folder=cut(desk,"Liv"))
        use(desk,"dispatch_home_check",**args)
        request({"op":"close","session":"home"},control=True)
        proof=request({"op":"evidence"},control=True)
        assert request({"op":"close","session":"home"},control=True)=={"closed":"home"}
        assert proof==request({"op":"evidence"},control=True)
        sys.path.insert(0,str(task/"tests")); from grade import grade
        values={name:base64.b64decode(data) for name,data in proof["files"].items()}
        score=grade(values)
        assert score["full_pass"] and len(values)==8
        assert set(proof["apps"])=={"notes","files"} and len({v["clock"] for v in proof["apps"].values()})==1
        return {"restored_kitchen":True,"refused_cross_household_packet":True,"public_control_isolation":True,
                "duplicate_handoffs_idempotent":True,"points":score["points"],"apps":proof["apps"],
                "final_files":{name:hashlib.sha256(data).hexdigest() for name,data in values.items()}}
    finally:
        if first.poll() is None:
            first.terminate(); first.wait(timeout=5)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("core",type=Path)
    args=p.parse_args()
    with tempfile.TemporaryDirectory() as scratch:
        print(json.dumps(check(args.core,Path(scratch)),indent=2))
