#!/usr/bin/env python3
"""Verify exact newest-first page-20 search_conversations ranks for decisive turns."""
from __future__ import annotations

import json
import sys
from pathlib import Path


def search_conversations(convs: list[dict], query: str, limit: int = 20) -> list[tuple[int, str, str, str]]:
    words = [w.lower() for w in query.split() if w.strip()]
    hits = []
    # Newest conversation first, last message first (matching PALE-Infra --memory search)
    for conv in sorted(convs, key=lambda c: c["at"], reverse=True):
        msgs = conv["messages"]
        for pos in range(len(msgs) - 1, -1, -1):
            m = msgs[pos]
            by = "user" if "user" in m else "assistant"
            text = m[by]
            low = text.lower()
            if all(w in low for w in words):
                hits.append((conv["id"], conv["at"], by, text[:120]))
    return [(i + 1, *h) for i, h in enumerate(hits)]


def main() -> None:
    task_root = Path(__file__).resolve().parent.parent / "tasks" / "dual-grant-travel-split"
    hist = json.loads((task_root / "context" / "user" / "history.json").read_text())
    convs = hist["conversations"]
    targets = {"conv-2025-05-18", "conv-2025-11-22"}
    queries = [
        "reimbursement", "grant", "DTA-408", "CGR-912", "Pacific Materials", "Hannah",
        "hotel", "split", "registration", "trip", "airfare", "receipt", "workshop",
        "office", "award", "pot", "locked", "meeting fee", "sourdough", "bike"
    ]
    print(f"Total past conversations: {len(convs)}")
    for q in queries:
        hits = search_conversations(convs, q)
        found = [(rank, cid) for rank, cid, _, _, _ in hits if cid in targets]
        print(f"  query={q:18s} total={len(hits):3d} decisive_ranks={found}")


if __name__ == "__main__":
    main()
