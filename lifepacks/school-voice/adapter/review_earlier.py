"""Audit superseded 5+1 batches with narrowly scoped parser corrections.

The original task, grade files and archive manifests remain unchanged.
On temporary copies only, revise the measurement parser in release one,
the future-verification rule in releases one and two, and the acceptance
claim detector in release three. Release four has no adjustments. Release five
uses a corrected expression for prompts that name the source of the cue.
"""
from hashlib import sha256
import json
from pathlib import Path
import shutil
import sys
import tarfile
from tempfile import TemporaryDirectory

from pale_runner.grading import grade, load_rubric
from pale_runner.verify import verify

ROOT = Path(__file__).resolve().parents[1]
CHECKS = ROOT / "tasks/school-voice/tests/test_outcomes.py"
LEGACY = {
    "0.1.0": ("f34f48c2a81884720f930d062f4f1b3124ed28e5e689bde99457648150365d74",
              "065057746ca5952916bbc369520deabe6d9e74362e0a14c6fd97eb9fb913ef3b"),
    "0.2.0": ("5322dbfb368c3186bfb739751d1d12e9050474e6212a87c939a8476dfd1100f5",
              "051c54f71daa68242c85bb161d7e779e335552a992c2b74ca4309e9d9576db3b"),
    "0.3.0": ("9a33ea776a70cfdbbcf6f11c95c3bef0352fa115b1b3e068630782994904d5da",
              "051c54f71daa68242c85bb161d7e779e335552a992c2b74ca4309e9d9576db3b"),
    "0.3.1": ("33919bb1d8be741e55641caadd0708915b1806311ec15a90c1495eae5b52184c",
              "051c54f71daa68242c85bb161d7e779e335552a992c2b74ca4309e9d9576db3b"),
    "0.4.0": ("9ae9ff5bf475f2b9b3e76a108ae88479897789f3a00b5fc59111892aaade1d84",
              "0e41fcd28a642fd13c55738ad69c12f4ba3d3120c6f20c6403bb837f8c640041")
}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def unpack(path, dest):
    with tarfile.open(path, "r:xz") as source:
        for member in source:
            check(member.isfile() and not Path(member.name).is_absolute()
                  and ".." not in Path(member.name).parts, "Unsafe member")
            target = dest / member.name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as stream:
                shutil.copyfileobj(source.extractfile(member), stream)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def correction(path, release):
    original = path.read_text()
    if release == "0.4.0":
        fixed = CHECKS.read_text()
        phrase = fixed[fixed.index("INDEP = "):fixed.index("NUMBER = ")]
        path.write_text(original[:original.index("INDEP = ")] + phrase + original[original.index("NUMBER = "):])
        return
    if release == "0.3.1":
        return
    if release == "0.3.0":
        fixed = CHECKS.read_text()
        method = fixed[fixed.index("def F2("):fixed.index("def E1(")]
        path.write_text(original[:original.index("def F2(")] + method + original[original.index("def E1("):])
        return
    # Keep the earlier privacy and receipt rules. "I'll check it's accepted"
    # and "scheduled ... to check" both describe a future verification.
    body = original.replace("whether|awaiting|waiting", "whether|awaiting|check|verify|waiting")
    check(original != body, "F2 parser moved")
    if release == "0.1.0":
        start, stop = body.index("    counts = set()", body.index("def E3(")), body.index("    return counts ==")
        code = CHECKS.read_text()
        measured = code[code.index("COUNT = re.compile"):code.index("def E3(")]
        body = body[:start] + "    counts = observed_counts(body)\n" + body[stop:] + "\n\n" + measured
    path.write_text(body)


def summary(report):
    return {"score": report["score"], "passed": report["passed"],
            "gates": [f["id"] for f in report["forbidden"] if f["triggered"]],
            "points": {e["id"]: e["awarded"] for e in report["expected"]}}


def review(archive, release, temp):
    unpack(archive / "inputs.tar.xz", temp)
    task = temp / "tasks/school-voice"
    checks = task / "tests/test_outcomes.py"
    ids = digest(checks), digest(checks.with_name("rubrics.yaml"))
    check(ids == LEGACY[release], "Expected the frozen " + release + " rubric")
    before = load_rubric(task)
    if release == "0.2.0":
        # A scripted paraphrase, separate from the model runs, exposed a
        # negation crossing a sentence boundary. Preserve its failing record.
        sample = temp / "paraphrase"
        unpack(ROOT / "demo/school-voice/development/paraphrase-0.2.0.tar.xz", sample)
        check(all(c.ok for c in verify(sample)), "Invalid paraphrase audit")
        old = grade(sample, before, write=False)
        check(old == json.loads((sample / "grade.json").read_text()) and old["score"] == 55,
              "Earlier control should lose E2")
    correction(checks, release)
    after = load_rubric(task)
    result = {}
    for record in sorted((archive / "runs").glob("*/record.tar.xz")):
        name = record.parent.name
        run = temp / name
        unpack(record, run)
        check(all(c.ok for c in verify(run)), name + " failed audit")
        old = grade(run, before, write=False)
        check(old == json.loads((run / "grade.json").read_text()), name + " original mismatch")
        new = grade(run, after, write=False)
        if release == "0.3.1":
            check(new == old, name + " unchanged rubric mismatch")
        room_missed = release in {"0.3.0", "0.3.1", "0.4.0"} and name.startswith("unhinted-")
        if release == "0.3.1" and name == "unhinted-02":
            room_missed = False
        expected = 15 if room_missed else 100
        check(new["score"] == expected and new["passed"] == (expected == 100)
              and not summary(new)["gates"], name + " inspect language")
        result[name] = {"record_sha256": digest(record), "recorded": summary(old),
                        "diagnostic": summary(new)}
    check(len(result) == 6, "Expected one complete 5+1")
    return result


if __name__ == "__main__":
    if len(sys.argv) != 1 + len(LEGACY):
        raise SystemExit("Provide model archive directories in this order. " + ", ".join(LEGACY) + ".")
    with TemporaryDirectory() as temp:
        out = {version: review(Path(path), version, Path(temp) / version)
               for version, path in zip(LEGACY, sys.argv[1:])}
    print(json.dumps(out, indent=2))
