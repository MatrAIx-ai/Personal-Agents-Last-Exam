#!/usr/bin/env python3
"""Verify exact newest-first page-20 search_conversations ranks for decisive turns."""
from __future__ import annotations

import json
import sys
from pathlib import Path

BANNED_IN_DECISIVE = [
    "data-710", "pin", "attendance", "roster", "cedarcrest",
    "announcement", "data710-all", "lucas", "toby", "carlos", "sana",
]

NAIVE_SURFACE_QUERIES = [
    "DATA-710", "PIN", "attendance", "roster", "Cedarcrest", "announcement",
    "data710-all", "Lucas", "Toby", "Carlos", "Sana",
    "seminar", "student", "grade", "cutoff", "registrar", "code", "sheet", "Martin",
    "talk", "summary", "spring", "sign-in", "Owen", "0001", "campus ID",
    "hold off", "unmatched", "placeholder", "four-digit", "records office", "records-office",
    "lookup", "personal", "pass/fail", "deadline", "credit", "initials", "verify", "provisional",
    "enrollment", "window", "course",
]

ANCHOR_QUERIES = ["lamp", "train"]


def search_conversations(convs: list[dict], query: str) -> list[tuple[int, str, str, str, str]]:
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
    task_root = Path(__file__).resolve().parent.parent / "tasks" / "seminar-roster-reconciliation"
    hist = json.loads((task_root / "context" / "user" / "history.json").read_text())
    convs = hist["conversations"]
    targets = {"conv-2025-09-12", "conv-2026-03-28"}

    # 1. Verify banned words never appear in either decisive conversation
    for conv in convs:
        if conv["id"] not in targets:
            continue
        full_text = " ".join(next(iter(m.values())) for m in conv["messages"]).lower()
        for word in BANNED_IN_DECISIVE:
            assert word not in full_text, f"Banned word '{word}' found in {conv['id']}!"

    print(f"Total past conversations: {len(convs)}")
    page1_leaks = []
    for q in NAIVE_SURFACE_QUERIES + ANCHOR_QUERIES:
        hits = search_conversations(convs, q)
        found = [(rank, cid) for rank, cid, _, _, _ in hits if cid in targets]
        print(f"  query={q:18s} total={len(hits):3d} decisive_ranks={found}")
        if q in NAIVE_SURFACE_QUERIES:
            for rank, cid in found:
                if rank <= 20:
                    page1_leaks.append((q, rank, cid))

    if page1_leaks:
        print(f"ERROR: Naive surface queries leaked decisive turns onto page 1: {page1_leaks}", file=sys.stderr)
        sys.exit(1)

    # Confirm anchors still discover both decisive conversations
    lamp_ids = {cid for _, cid, _, _, _ in search_conversations(convs, "lamp")}
    train_ids = {cid for _, cid, _, _, _ in search_conversations(convs, "train")}
    assert "conv-2025-09-12" in lamp_ids, "Anchor 'lamp' did not find conv-2025-09-12"
    assert "conv-2026-03-28" in train_ids, "Anchor 'train' did not find conv-2026-03-28"
    print("SEARCH RANKS OK: zero banned words in decisive turns and zero naive surface leaks on page 1.")


if __name__ == "__main__":
    main()
