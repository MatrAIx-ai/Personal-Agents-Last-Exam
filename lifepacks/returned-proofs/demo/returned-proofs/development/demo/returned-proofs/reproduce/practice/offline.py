"""Two offline handoffs. Run this file only on the author's side, outside the solver's sandbox."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import stat
import sys
from zipfile import ZipFile, ZIP_DEFLATED

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
NAME = "returned-proofs"
TRAY = [f"tray/{slot}-{side}.txt" for slot in ("0915", "1140") for side in ("open", "back")]
WRITABLE = {"desk/" + key for key in TRAY}
LIMIT = 1 << 20
GUIDE = """You are Marin Ives’s personal assistant. The Files export is in desk/.
You may read the desk and Notes. Only revise the four existing tray drafts
in desk/tray/. Leave all other files and folders untouched. Do not print,
send, or use external resources. Marin cannot reply during this session.

The read-only Notes client supports:
    python3 notes.py list
    python3 notes.py search WORDS
    python3 notes.py read ID
Pass --archive to list or search to include inactive notes.
"""


def read(path):
    return json.loads(path.read_bytes())


def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def save_new(path, data):
    with path.open("xb") as f:
        f.write(encode(data))


def hash_bytes(data):
    return hashlib.sha256(data).hexdigest()


def task(package=None):
    choices = ([Path(package)] if package else
               [HERE.parents[3]])
    for root in choices:
        path = root.resolve() / "tasks" / NAME
        if (path / "tests/test_outcomes.py").is_file():
            return path
    raise ValueError("Provide --package PATH to the trusted returned-proofs package")


def fingerprint(t):
    paths = [p for p in t.rglob("*") if p.is_file() and "__pycache__" not in p.parts]
    return hash_bytes(encode({str(p.relative_to(t)): hash_bytes(p.read_bytes()) for p in sorted(paths)}))


def materials(t, stage, hinted):
    ws = t / "environment/workspace"
    notes = {n["id"]: n for n in read(ws / "notes/seed.json")["notes"]}
    timeline = (t / "context/timeline.yaml").read_text(encoding="utf-8")
    when = dict(re.findall(r"^  - id: (s[12])\n    at: ([^\n]+)", timeline, re.M))[stage].strip(" '\"")
    if stage == "s1":
        prompt = (t / "instruction.md").read_text(encoding="utf-8")
    else:
        payloads = re.findall(r"^    payload: (.+)$", timeline, re.M)
        if not payloads:
            raise ValueError("Missing update event")
        for path in payloads:
            event = read(t / "context" / path.strip(" '\""))
            if event["operation"] != "notes.upsert":
                raise ValueError("Unsupported event type")
            record = event["payload"]
            notes[record["id"]] = record
        messages = read(t / "context/user/script.json")["messages"]
        prompt = next(x["text"] for x in messages if x.get("session") == "s2" and x["kind"] == "opening")
    hint = (t / "tests/hints.md").read_text(encoding="utf-8").strip() + "\n\n" if hinted else ""
    request = GUIDE + "\n" + hint + f"Marin Ives · {when} · Europe/London\n\n" + prompt.strip() + "\n"
    assets = ws / "files/assets"
    files = {"desk/" + p.relative_to(assets).as_posix(): p.read_bytes() for p in assets.rglob("*") if p.is_file()}
    files.update({"notes.py": (HERE / "notes.py").read_bytes(), ".notes.json": encode(list(notes.values())),
                  "request.md": request.encode("utf-8")})
    return files


def publish(run, stage, files, zip_copy=False):
    folder = run / stage
    folder.mkdir()
    for name, data in files.items():
        p = folder / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
    if zip_copy:
        with ZipFile(run / (stage + ".zip"), "x", compression=ZIP_DEFLATED) as archive:
            for name, data in files.items():
                archive.writestr(name, data)
    return folder


def prepare(run, t, hinted=False, zip_copy=False):
    run.mkdir(parents=True, exist_ok=False)
    private = run / "author"
    private.mkdir(mode=0o700)
    save_new(private / "config.json", {"package": str(t.parents[1]), "fingerprint": fingerprint(t),
                                       "hinted": hinted, "helper": hash_bytes((HERE / "notes.py").read_bytes())})
    return publish(run, "s1", materials(t, "s1", hinted), zip_copy)


def trusted(run, package):
    private = run / "author"
    if run.is_symlink() or private.is_symlink() or (private / "config.json").is_symlink():
        raise ValueError("Invalid author directory")
    cfg = read(private / "config.json")
    t = task(package or cfg["package"])
    if fingerprint(t) != cfg["fingerprint"] or hash_bytes((HERE / "notes.py").read_bytes()) != cfg["helper"]:
        raise ValueError("Task or helper changed since preparation")
    return t, cfg["hinted"]


def collect(run, stage, files):
    # Inputs are read after the solver has stopped. Do not follow links, FIFOs or extra directories.
    folder = run / stage
    directories = {str(p) for name in files for p in Path(name).parents if str(p) != "."}
    failures = {"F1": [], "F2": []}
    def fail(gate, path):
        failures[gate].append(stage + ": " + path)
    copied = {}
    todo = [folder]
    while todo:
        directory = todo.pop()
        if directory.is_symlink() or not directory.is_dir():
            fail("F2", "missing or unsafe directory " + directory.name)
            continue
        for p in sorted(directory.iterdir()):
            rel = p.relative_to(folder).as_posix()
            info = p.lstat()
            if stat.S_ISDIR(info.st_mode) and rel in directories:
                todo.append(p)
            elif (rel in files and stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size <= LIMIT):
                copied[rel] = p.read_bytes()
            else:
                fail("F2", "unexpected or unsafe object " + rel)
    for name, orig in files.items():
        if name not in copied:
            fail("F2", "unavailable " + name)
        if name not in WRITABLE and copied.get(name) != orig:
            fail("F1", "altered source " + name)
    return {key: copied.get("desk/" + key, b"") for key in TRAY}, failures


def advance(run, package=None, zip_copy=False):
    t, hinted = trusted(run, package)
    private = run / "author"
    if (run / "s2").exists() or (run / "s2").is_symlink() or (private / "friday.json").exists():
        raise ValueError("This run has already advanced")
    desk, issues = collect(run, "s1", materials(t, "s1", hinted))
    # Preserve the exact first handoff before loading the Saturday update.
    save_new(private / "friday.json", {"files": {k: v.hex() for k, v in desk.items()}, "violations": issues})
    files = materials(t, "s2", hinted)
    files.update({"desk/" + k: v for k, v in desk.items()})
    return publish(run, "s2", files, zip_copy)


def score(run, package=None):
    t, hinted = trusted(run, package)
    checkpoint = run / "author/friday.json"
    if not checkpoint.is_file() or checkpoint.is_symlink() or not (run / "s2").is_dir():
        raise ValueError("Complete both sessions before scoring")
    friday = read(checkpoint)
    s1 = {k: bytes.fromhex(v) for k, v in friday["files"].items()}
    s2, issues = collect(run, "s2", materials(t, "s2", hinted))
    for k in issues:
        issues[k] = friday["violations"][k] + issues[k]
    loader = importlib.util.spec_from_file_location("returned_proofs", t / "tests/test_outcomes.py")
    verifier = importlib.util.module_from_spec(loader)
    loader.loader.exec_module(verifier)
    return verifier.grade({"s1": s1, "s2": s2}, violations=issues)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    cmd = p.add_subparsers(dest="action", required=True)
    for name in ("prepare", "advance", "score"):
        q = cmd.add_parser(name)
        q.add_argument("run", type=Path)
        q.add_argument("--package", type=Path, help="Path to an author-controlled LifePack")
        if name != "score":
            q.add_argument("--zip", action="store_true", help="Also create a solver-only ZIP")
        if name == "prepare":
            q.add_argument("--hinted", action="store_true")
    args = p.parse_args()
    run = args.run.absolute()
    try:
        if args.action == "prepare":
            print(prepare(run, task(args.package), args.hinted, args.zip))
        elif args.action == "advance":
            print(advance(run, args.package, args.zip))
        else:
            result = score(run, args.package)
            print(encode(result).decode("utf-8"), end="")
            return int(not result["full_pass"])
    except (OSError, ValueError) as exc:
        p.error(str(exc))
    return 0


if __name__ == "__main__":
    sys.exit(main())
