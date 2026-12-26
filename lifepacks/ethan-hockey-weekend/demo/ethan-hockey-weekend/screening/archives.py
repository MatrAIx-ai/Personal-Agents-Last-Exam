"""Independent history and timing switches for copies of the Ethan LifePack."""
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path

TASK = Path("tasks/ethan-hockey-weekend")
CALENDAR = TASK / "environment/workspace/calendar"
HISTORY = TASK / "context/user/history.json"
REVISION = Path(__file__).resolve().parents[1] / "study13"


def _read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def _save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def attachment(root, filename, body):
    """Replace a text attachment verbatim, retaining its event and asset identity."""
    calendar = Path(root) / CALENDAR
    catalog = _read(calendar / "catalog.json")
    relative = f"assets/{filename}"
    matches = [a for a in catalog["assets"] if a["storage"]["path"] == relative]
    if len(matches) != 1 or matches[0]["mime_type"] != "text/plain" or Path(filename).name != str(filename):
        raise ValueError(f"Expected an existing Calendar text attachment: {filename!r}")
    asset = matches[0]
    path = calendar / relative
    if not path.is_file() or path.is_symlink():
        raise FileNotFoundError(path)
    data = body.encode("utf-8")
    asset["integrity"].update(bytes=len(data), sha256=sha256(data).hexdigest())
    path.write_bytes(data)
    _save(calendar / "catalog.json", catalog)


def _move_service(root):
    seed = _read(root / CALENDAR / "seed.json")
    revised = _read(REVISION / CALENDAR / "seed.json")
    repair = next(e for e in seed["events"] if e["id"] == "r0298")
    target = next(e for e in revised["events"] if e["id"] == "r0298")
    repair.update(start=target["start"], end=target["end"])
    seed["events"].sort(key=lambda event: datetime.fromisoformat(event["start"]))
    _save(root / CALENDAR / "seed.json", seed)
    filename = "Workshop service slip.txt"
    attachment(root, filename, (REVISION / CALENDAR / "assets" / filename).read_text(encoding="utf-8"))
    check = "adapter/check_attachment.py"
    (root / check).write_bytes((REVISION / check).read_bytes())
    for script in (root / TASK / "solution").glob("*.yaml"):
        before = script.read_text(encoding="utf-8")
        after = before.replace("2026-11-14T00:00:00-05:00", "2026-08-22T00:00:00-04:00")
        after = after.replace("2026-11-15T00:00:00-05:00", "2026-08-23T00:00:00-04:00")
        if after != before:
            script.write_text(after, encoding="utf-8")


def apply(root, fixed=False, preseason=False):
    """Enable either switch on a fresh baseline copy. Apply before custom attachment edits."""
    root = Path(root).resolve()
    if not (fixed or preseason):
        return
    sources = (REVISION, REVISION.parent / "study12", Path(__file__).resolve().parent / "base")
    if root in (source.resolve() for source in sources):
        raise ValueError("Pass a working copy, not an experiment input.")
    history = _read(root / HISTORY)
    active = {c["id"]: c for c in history["conversations"]}
    target = {c["id"]: c for c in _read(REVISION / HISTORY)["conversations"]}
    checks = root / "adapter/check_history.py"
    # Preference tests precede the receipt tests in each revision.
    marker = 'for query in ("repair slip",'
    prefix, suffix = checks.read_text(encoding="utf-8").split(marker)
    new_prefix, new_suffix = (REVISION / "adapter/check_history.py").read_text(encoding="utf-8").split(marker)
    if fixed:
        for key in ("r0309", "r0338"):
            active[key]["messages"] = target[key]["messages"]
        prefix = new_prefix
        trains = "adapter/check_trains.py"
        (root / trains).write_bytes((REVISION / trains).read_bytes())
    if preseason:
        active["r0340"].update(target["r0340"])
        history["conversations"].sort(key=lambda c: datetime.fromisoformat(c["at"]))
        suffix = new_suffix
        if "from datetime import datetime, timedelta" not in prefix:
            prefix = prefix.replace("import json\n", "from datetime import datetime, timedelta\nimport json\n", 1)
        _move_service(root)
    _save(root / HISTORY, history)
    checks.write_text(prefix + marker + suffix, encoding="utf-8")
