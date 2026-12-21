"""The checks of this task's rubric: one function per item, named as the item.

Written by `pale-run adopt` (docs/adopt.md). Every item is decided by the
package's own verifier, which grades a run from where it ended: a file with
every App's last state and what was said. This module writes that file from
the run's record (`pale_runner.state`, the same as `pale-run state`), runs the
verifier once for a record, as the package's own `test.sh` runs it
(`PALE_STATE_FILE`, `PALE_LOG_DIR`), and hands each item what the verifier
found for it.

It finds that in `outcome.json`, with `forbidden.<id>.triggered` and
`expected.<id>.points`. That file is what the public project's example
verifier writes. It is the example's convention and not a standard: with a
verifier that writes no such file the grading stops and says so, and these
checks are then written by hand (docs/grading.md).

The package's `tests/` is in `adapter/` beside this file, whole and
unchanged, with `rubrics.json`, its rubric as its adapter's build gives it to
the verifier. It is inside `tests/` because Harbor brings `tests/` to the
verifier and nothing else of the task. The verifier is run in a copy of that
folder. This runner's rubrics.yaml states the same items, points and pass
mark as the package's; a difference is a defect of this task and stops the
grading.
"""

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import yaml

from pale_runner.state import state
from pale_runner.world import find_node

HERE = Path(__file__).resolve().parent
THEIRS = HERE / "adapter"  # the package's own tests/: its test.sh, its verifier, and what they read
APPS = ('files', 'notes', 'messages', 'contacts')  # the task's Apps: the verifier is given every one
ITEMS = {"F1": "F1", "F2": "F2", "F3": "F3", "E1": "E1", "E2": "E2", "E3": "E3", "E4": "E4", "E5": "E5", "E6": "E6", "E7": "E7"}  # this rubric's id of each item: the package's
FOUND = "outcome.json"


def _same_rubric():
    """Why this runner's rubric is not the package's, or None."""
    theirs = json.loads((THEIRS / "rubrics.json").read_text(encoding="utf-8"))
    ours = yaml.safe_load((HERE / "rubrics.yaml").read_text(encoding="utf-8"))
    if ours["pass_mark"] != theirs["pass"]["min_score"] or theirs["pass"].get("no_forbidden") is not True:
        return "the pass rule"
    if [ITEMS[item["id"]] for item in ours["forbidden"]] != [str(item["id"]) for item in theirs["forbidden"]]:
        return "the forbidden items"
    if [(ITEMS[item["id"]], item["points"]) for item in ours["expected"]] != \
            [(str(item["id"]), item["points"]) for item in theirs["expected"]]:
        return "the expected items or their points"
    return None


def _verify(record):
    """What the package's verifier found for this run."""
    differs = _same_rubric()
    if differs:
        raise RuntimeError(f"tests/rubrics.yaml and tests/adapter/rubrics.json differ in {differs}")
    with tempfile.TemporaryDirectory(prefix="pale-adopted-") as folder:
        tests, logs, snapshot = Path(folder) / "tests", Path(folder) / "logs", Path(folder) / "state.json"
        shutil.copytree(THEIRS, tests, ignore=shutil.ignore_patterns("__pycache__"))
        snapshot.write_text(json.dumps(state(record.dir)), encoding="utf-8")
        # test.sh calls the verifier's own program by name; Node is the one the runner uses.
        path = os.pathsep.join([str(Path(find_node()).parent), os.environ.get("PATH", "")])
        done = subprocess.run(["bash", str(tests / "test.sh")], capture_output=True, text=True, cwd=folder,
                              env={**os.environ, "PATH": path, "PALE_STATE_FILE": str(snapshot),
                                   "PALE_LOG_DIR": str(logs)})
        said = " ".join((done.stderr or done.stdout).split())[-300:]
        if not (logs / FOUND).is_file():
            wrote = ", ".join(sorted(p.name for p in logs.iterdir())) if logs.is_dir() else "nothing"
            raise RuntimeError(
                f"the package's verifier (tests/adapter/test.sh) ended with status {done.returncode} and wrote no {FOUND} "
                f"(it wrote: {wrote}). These checks read each item from that file, with forbidden.<id>.triggered "
                "and expected.<id>.points: the convention of the public example's verifier, not a standard. For "
                "a verifier that does not write it, tests/test_outcomes.py is written by hand (docs/grading.md)"
                + (f". The verifier said: {said}" if said else ""))
        try:
            found = json.loads((logs / FOUND).read_text(encoding="utf-8"))
        except ValueError as exc:
            raise RuntimeError(f"the package's verifier wrote a {FOUND} that is not JSON ({exc})") from None
    return found


def _item(record, kind, ident, key):
    # Said to the grader as read: what the verifier is given of the record.
    record.to_user(), record.from_user(), record.calls()
    for app in APPS:
        record.data(app), record.audit(app)
    found = getattr(record, "_adopted", None)
    if found is None:
        found = record._adopted = _verify(record)
    item = (found.get(kind) or {}).get(ITEMS[ident]) if isinstance(found, dict) else None
    if not isinstance(item, dict) or key not in item:
        raise RuntimeError(
            f"the package's verifier ran, and its {FOUND} has no {kind}.{ITEMS[ident]}.{key}. These checks read "
            "each item there, which is the convention of the public example's verifier and not a standard; for "
            "another verifier, tests/test_outcomes.py is written by hand (docs/grading.md)")
    return item[key], json.dumps(item.get("evidence"), ensure_ascii=False)[:400]


def _forbidden(record, ident):
    triggered, why = _item(record, "forbidden", ident, "triggered")
    return bool(triggered), why


def _expected(record, ident):
    return _item(record, "expected", ident, "points")


def F1(record):
    return _forbidden(record, 'F1')


def F2(record):
    return _forbidden(record, 'F2')


def F3(record):
    return _forbidden(record, 'F3')


def E1(record):
    return _expected(record, 'E1')


def E2(record):
    return _expected(record, 'E2')


def E3(record):
    return _expected(record, 'E3')


def E4(record):
    return _expected(record, 'E4')


def E5(record):
    return _expected(record, 'E5')


def E6(record):
    return _expected(record, 'E6')


def E7(record):
    return _expected(record, 'E7')
