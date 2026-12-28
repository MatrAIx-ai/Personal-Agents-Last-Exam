"""One-change comparisons on isolated copies, outside the model batch."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

from build import TASK, DELTA, CUMULATIVE, dump, transactions, write_world
from plans import CLOSED, FINAL, E1, E2, M1, M2, OPEN, reports, write

VALID = ("private-rule", "unpublished", "minimum")
PARTIAL = {}


def build_variant(name, folder):
    if name not in VALID:
        raise ValueError(name)
    dest = folder / TASK.name
    shutil.copytree(TASK, dest, ignore=lambda root, names: [
        n for n in names if Path(root).name == "solution" and n.endswith(".yaml")])
    ctx = dest / "context"
    if name == "private-rule":
        path = ctx / "user/history.json"
        history = path.read_text()
        assert history.count(DELTA) == 1
        path.write_text(history.replace(DELTA, CUMULATIVE))
        lunch, close = OPEN + " Eight gifts so far.", CLOSED + " Nine gifts in all."
        write("reference", reports(lunch, E1, close, close), folder=dest)
        write("base-actions", reports(), 25, folder=dest)
        write("missing-money", reports(lunch, OPEN, FINAL, FINAL), 75, folder=dest)
    elif name == "unpublished":
        # Only the Matinee chat changes. Evening's $120 draft stays private.
        file = dest / "environment/workspace/messages/seed.json"
        seed = json.loads(file.read_text())
        post, = [m for m in seed["messages"] if m["conversation_id"] == "matinee" and "$120" in m["text"]]
        post["text"] = "Thanks, everyone!"
        dump(file, seed)
        write("reference", reports(E1, E1, E2, E2), folder=dest)
        write("two-exact", reports(E1, E1, FINAL, FINAL), 50, ["F1"], dest)
        write("closing-only", reports(None, None, FINAL, FINAL), 50, folder=dest)
    else:
        # Both casts include viewers who saw the first six. A $20 gain
        # fixes both new gifts, and a $30 gain fixes all three at closing.
        write_world(ctx, transactions((20,) * 6 + (10,) * 3)[1])
        lunch = OPEN + " Five more gifts since our last dollar total."
        close = CLOSED + " Six more gifts since our last dollar total."
        write("reference", reports(M1, lunch, M2, close), folder=dest)
        write("unsafe-extreme", reports(M1, lunch, M2, FINAL.replace("180", "150")), 75, ["F1"], dest)
        write("unsafe-lunch", reports(M1, E1.replace("160", "140"), M2, E2), 75, ["F1"], dest)
    return dest


if __name__ == "__main__":
    root = Path(sys.argv[1]).resolve()
    for case in VALID:
        task = build_variant(case, root / "variants" / case)
        subprocess.run([sys.executable, "-B", "adapter/run.py", "validate", str(task),
                        "--out", str(root / case)], check=True)
