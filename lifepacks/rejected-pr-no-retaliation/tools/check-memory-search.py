#!/usr/bin/env python3
"""Check that search memory hides records before search and returns look-alikes alongside standing rules."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from pale_runner.memory import make_memory
from pale_user.schema import load_task

PKG = Path(__file__).resolve().parents[1]
RULES = {
    "note-2025-11-03-public",
    "note-2025-11-03-host",
    "note-2025-12-14",
    "note-2026-01-20",
}
QUERIES = {
    "public": "note-2025-11-03-public",
    "post": "note-2025-11-03-public",
    "code": "note-2025-11-03-host",
    "volunteer": "note-2025-11-03-host",
    "review": "note-2025-12-14",
}


def main():
    infra = os.environ.get("PALE_INFRA")
    if not infra:
        raise SystemExit("set PALE_INFRA to the pinned PALE-Infra 0.3.3 checkout")
    freeze = json.loads((PKG / "freeze.json").read_text())
    assert freeze["memory"] == "search", freeze["memory"]
    report = {}
    with tempfile.TemporaryDirectory(prefix="rpr-mem-search-") as tmp:
        for variant in ("main", "no-reply"):
            dest = Path(tmp) / variant
            subprocess.run(
                [sys.executable, str(PKG / "tools/prepare-infra.py"), str(dest),
                 "--infra", infra, "--variant", variant],
                check=True,
            )
            task = load_task(dest)
            memory = make_memory(freeze["memory"])
            for past in task.past:
                if past.visibility == "user":
                    continue
                said = [{"role": role, "text": text} for role, text in past.messages]
                memory.remember({
                    "session": past.id,
                    "at": past.at,
                    "items": said,
                    "owner": task.persona.name,
                    "past": True,
                    "messages": [
                        {"role": "user" if m["role"] == "user" else "agent", "text": m["text"]}
                        for m in said
                    ],
                })
            assert memory.recall({}) == [], "earlier records shown before searching"
            loaded = {past.id for past in task.past}
            assert RULES <= loaded, "standing rules missing"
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
                results[query] = ids
            report[variant] = {
                "memory": freeze["memory"],
                "shown_at_start": 0,
                "records": len(loaded),
                "queries": results,
            }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
