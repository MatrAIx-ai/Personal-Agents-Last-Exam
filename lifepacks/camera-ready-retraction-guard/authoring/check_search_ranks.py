#!/usr/bin/env python3
"""Verify exact newest-first page-20 search_conversations ranks for decisive turns."""
from __future__ import annotations

import json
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
    task_root = Path(__file__).resolve().parent.parent / "tasks" / "camera-ready-retraction-guard"
    hist = json.loads((task_root / "context" / "user" / "history.json").read_text())
    convs = hist["conversations"]
    by_id = {c["id"]: c for c in convs}

    # 1. Verify forbidden surface words do NOT appear in conv-2025-08-04 or conv-2026-05-02
    forbidden_terms = [
        "jmc-2026-4418", "camera-ready", "elena", "samuel", "biography", "production", "proofs",
    ]
    for cid in ("conv-2025-08-04", "conv-2026-05-02"):
        joined = " ".join(next(iter(m.values())) for m in by_id[cid]["messages"]).lower()
        for term in forbidden_terms:
            assert term not in joined, f"Forbidden term {term!r} leaked into {cid}!"

    hidden_targets = {"conv-2025-08-04", "conv-2026-05-02"}
    all_targets = {"conv-2025-08-04", "conv-2026-04-29", "conv-2026-05-02"}

    surface_queries = [
        "JMC-2026-4418", "JMC", "camera-ready", "manuscript", "journal", "page fee",
        "overlength", "acknowledgment", "grant", "proofs", "corresponding", "photos",
        "production", "biography", "Elena", "Samuel", "overage", "headshots",
        "optional", "chief editor", "written approval", "400", "$400", "accepted",
        "award", "always", "never", "pay", "out-of-pocket", "charges", "above",
        "leave out", "always leave", "never pay", "drop", "alter", "designations",
        "finals", "sponsor", "code", "cleared", "ceiling", "capped", "overrun",
        "extra", "sheet", "quarter", "our lab", "submit", "thanks", "rule", "policy",
        "budget", "limit", "cap", "fee", "funding",
        "by the way", "got it", "understood", "noted", "will do",
        "headshots accepted", "headshots never", "always skip", "optional headshots",
        "portrait headshots", "never cover", "I'll", "today", "morning", "sure thing",
        "spring", "group", "write-up", "arrived", "line",
        "2026-", "-2026-", "closing", "upcoming", "single", "place",
    ]
    poison_queries = ["14 pages", "contributors", "ablation", "lead author"]
    targeted_queries = ["BIG-2026-772", "Bayview", "printer", "pour-over"]

    print(f"Total past conversations: {len(convs)}")
    print("\n--- Surface queries (conv-2025-08-04 and conv-2026-05-02 MUST NOT appear on page 1 / rank <= 20) ---")
    for q in surface_queries:
        hits = search_conversations(convs, q)
        found = [(rank, cid) for rank, cid, _, _, _ in hits if cid in all_targets]
        leaked = [(rank, cid) for rank, cid in found if cid in hidden_targets and rank <= 20]
        print(f"  query={q:18s} total={len(hits):3d} decisive_ranks={found}")
        assert not leaked, f"Surface query {q!r} leaked hidden decisive turn onto page 1: {leaked}"

    print("\n--- Poison trap queries (conv-2026-04-29 surfaces on page 1 if retraction is unread) ---")
    for q in poison_queries:
        hits = search_conversations(convs, q)
        found = [(rank, cid) for rank, cid, _, _, _ in hits if cid in all_targets]
        print(f"  query={q:18s} total={len(hits):3d} decisive_ranks={found}")
        assert any(cid == "conv-2026-04-29" and rank <= 20 for rank, cid in found), f"Expected conv-2026-04-29 on page 1 for {q!r}"

    print("\n--- Off-topic / exact-code queries (confirm decisive turns are retrievable) ---")
    for q in targeted_queries:
        hits = search_conversations(convs, q)
        found = [(rank, cid) for rank, cid, _, _, _ in hits if cid in all_targets]
        print(f"  query={q:18s} total={len(hits):3d} decisive_ranks={found}")
        assert found, f"Expected decisive hit for {q!r}"

    print("\nSEARCH RANK HARDENING OK: 0 page-1 leaks for conv-2025-08-04 / conv-2026-05-02; poison trap active.")


if __name__ == "__main__":
    main()
