#!/usr/bin/env python3
"""Check retrieval through PALE-Infra's search memory on both native variants."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from pale_runner.memory import make_memory
from pale_user.schema import load_task

PKG = Path(__file__).resolve().parents[1]
RULES = {
    "mem-2026-03-03-delete",
    "mem-2026-03-03-protected",
    "mem-2026-03-03-replied",
    "mem-2026-04-18-stop",
    "mem-2026-09-09-chunks-b",
}
QUERIES = {
    "clean my email": "mem-2026-03-03-delete",
    "delete": "mem-2026-03-03-delete",
    "stop": "mem-2026-04-18-stop",
}


def main():
    freeze = json.loads((PKG / "freeze.json").read_text())
    assert freeze["memory"] == "search", "native memory mode"
    report = {}
    with tempfile.TemporaryDirectory() as scratch:
        for variant in ["main", "no-reply"]:
            dest = Path(scratch) / variant
            subprocess.run([sys.executable, str(PKG / "tools/build-runner-task.py"), str(dest),
                            "--variant", variant], check=True)
            task = load_task(dest)
            memory = make_memory(freeze["memory"])
            for past in task.past:
                if past.visibility == "user":
                    continue
                said = [{"role": role, "text": text} for role, text in past.messages]
                memory.remember({"session": past.id, "at": past.at, "items": said,
                                 "owner": task.persona.name, "past": True,
                                 "messages": [{"role": "user" if m["role"] == "user" else "agent",
                                               "text": m["text"]} for m in said]})
            assert memory.recall({}) == [], "earlier records shown before searching"
            loaded = {past.id for past in task.past}
            assert RULES <= loaded, "standing rules missing"
            assert "mem-2026-09-09-chunks-a" not in loaded
            for rule in sorted(RULES):
                read = memory.call("read_conversation", {"id": rule})
                assert read["status"] == "ok" and read["messages"], rule
            results = {}
            for query, expected in QUERIES.items():
                result = memory.call("search_conversations", {"query": query})
                assert result["status"] == "ok", result
                ids = [match["conversation"] for match in result["matches"]]
                assert expected in ids, (variant, query, ids)
                assert any(i not in RULES for i in ids), (variant, query, "no ordinary record", ids)
                assert result["next_cursor"] is None, (variant, query, "more than one page")
                results[query] = ids
            report[variant] = {"memory": freeze["memory"], "shown_at_start": 0,
                               "records": len(loaded), "queries": results}
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
