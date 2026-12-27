"""Offline Notes probe. Vary only search arguments on the initial state before any write."""
from pathlib import Path
import json
import shutil
import subprocess
import tempfile
import yaml

HERE = Path(__file__).resolve().parent
PKG = HERE.parents[2]
TASK = Path("tasks") / HERE.parent.name


def probe():
    queries = [
        {"query": "Alder"},
        {"query": "Alder", "include_inactive": True},
        {"query": "Trip tags", "include_inactive": True},
        {"query": "tag", "include_inactive": True},
        {"query": "Spring field book"},
        {"query": "Spring field book", "include_inactive": True},
        {"include_inactive": True},
    ]
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        shutil.copytree(PKG / TASK, root / TASK)
        solutions = root / TASK / "solution"
        control = yaml.safe_load((solutions / "reference.yaml").read_text())
        control["sessions"]["fit"][:0] = [{"call": "notes.list", "arguments": q} for q in queries]
        (solutions / "search.yaml").write_text(yaml.safe_dump(control, sort_keys=False))
        for cmd in (["replay", str(TASK), "--approach", "search", "--out", "run"], ["verify", "run"]):
            subprocess.run(["pale-run", *cmd], cwd=root, check=True, capture_output=True)
        run = root / "run"
        expected = json.loads((HERE.parent / "evidence" / "freeze.json").read_text())
        meta = json.loads((run / "run.json").read_text())
        assert meta["task_sha256"] == expected["task_sha256"]
        assert not meta["served"]["agent"]["models"] and not meta["faults"]
        assert json.loads((run / "grade.json").read_text())["passed"]
        trace = [json.loads(line) for line in (run / "conversation.jsonl").read_text().splitlines()]
        results = []
        for i, query in enumerate(queries):
            request, reply = trace[1 + 2*i:3 + 2*i]
            assert request["tool"] == "notes.list" and request["arguments"] == query
            assert reply["result"]["status"] == "ok"
            notes = [n["id"] for n in reply["result"]["items"]]
            results.append({"arguments": query, "returned_ids": notes, "key_available": "spring-book" in notes})
        assert [row["key_available"] for row in results] == [False, False, False, True, False, True, True]
        result = {"task_sha256": meta["task_sha256"], "scripted": True, "model_calls": 0, "searches": results}
        path = HERE / "search-results.json"
        if path.is_file():
            assert result == json.loads(path.read_text())
        print(json.dumps(result, indent=2))


if __name__ == "__main__":
    probe()
