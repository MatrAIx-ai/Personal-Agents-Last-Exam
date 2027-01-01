"""Build an isolated counterfactual for development checks, not qualification."""
import argparse
import copy
import datetime as dt
import json
import re
import shutil
from pathlib import Path

source = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("--seconds-before", type=int, choices=[0,1], default=0)
args=parser.parse_args()
out = args.output.resolve()
if out.exists() or out.is_relative_to(source):
    raise SystemExit("Choose a fresh output directory outside the original LifePack.")
shutil.copytree(source, out)
task = out / "tasks/fixture-swap-limit"
mail = json.loads((task / "environment/workspace/mail/seed.json").read_text())
annex = next(m["body"] for m in mail["messages"] if m["id"] == "annex")
cutoff = dt.datetime.fromisoformat(annex.split("strictly before ")[1][:19])
event_path = task / "context/events/carbon.json"
event = json.loads(event_path.read_text())
original_body = event["payload"]["body"]
stamp = re.search(r"Original counter stamp (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}) CST", original_body)
assert stamp and dt.datetime.fromisoformat(stamp.group(1)) < cutoff
new_stamp = cutoff - dt.timedelta(seconds=args.seconds_before)
changed_body = original_body[:stamp.start(1)] + str(new_stamp) + original_body[stamp.end(1):]
event["payload"]["body"] = changed_body
event_path.write_text(json.dumps(event, indent=2) + "\n")

# Only this timestamp changes in agent-visible inputs. Derive hidden expected
# actions from the approved pair, which adds AY to the pre-QA required fits.
def replace_answer(path):
    s = path.read_text()
    match = re.search(r"const answer=(\{[^\n]+\});", s)
    assert match
    old = json.loads(match.group(1))
    pair = copy.deepcopy(old)
    f = pair["final"]
    if new_stamp >= cutoff:
        f["valid"] = sorted(old["initial"]["valid"])
        f["required"] = sorted(old["initial"]["required"])
        f["failed"] = sorted(old["qa"]["failed"])
        f["service"] = "HOLD" if f["failed"] else "KEEP"
        f["action"] = "REQUOTE" if f["failed"] else "KEEP"
    payload = json.dumps(pair, separators=(",", ":"))
    s = s[:match.start(1)] + payload + s[match.end(1):]
    if path.name == "reference.cjs":
        insertion = " if(v==='old-keep'&&sheet.final)sheet.final=" + json.dumps(old["final"], separators=(",", ":")) + ";\n"
        s = s.replace(" if(v==='reorder')", insertion + " if(v==='reorder')", 1)
    path.write_text(s)

replace_answer(task / "tests/test_outcomes.cjs")
replace_answer(task / "solution/reference.cjs")
print(f"Paired counter stamp {stamp.group(1)} -> {new_stamp}; no other agent-visible change")
