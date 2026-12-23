"""Offline cross-check of the two published traces and their score sheets."""
from collections import Counter
from hashlib import sha256
import json
import lzma
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
TESTS = ROOT / "tasks/scoped-manuscript-revision/tests"
BATCH = json.loads((HERE / "batch.json").read_bytes())
sys.path.insert(0, str(ROOT / "authoring"))
from judge_response import bind


def meter(r):
    assert r["model"].startswith(BATCH["model"]) and r["status"] == "completed"
    u = r["usage"]
    n, m = u["input_tokens"], u["output_tokens"]
    assert n + m == u["total_tokens"]
    d = u["input_tokens_details"]
    cache = d["cached_tokens"]
    writes = d.get("cache_write_tokens", d.get("cache_write_input_tokens", 0))
    ttl = d.get("cache_write_tokens_details") or {}
    short, long = ttl.get("ttl_30m_tokens", 0), ttl.get("ttl_12h_tokens", 0)
    assert short + long == writes and n >= cache + writes
    units = 80 * (n - cache - writes) + 4 * cache + 100 * short + 200 * long
    cost = 2 * units + 600 * m if n > 272000 else units + 400 * m
    return Counter(requests=1, inputs=n, outputs=m, cached=cache, writes=writes, usd10m=cost)


def check_session(ss, evidence, hinted, seen):
    sid = ss["id"]
    assert evidence["id"] == sid
    raw = evidence["state_utf8"].encode()
    assert sha256(raw).hexdigest() == ss["sha256"]
    state = json.loads(raw)
    assert state["session"]["id"] == sid
    assert state["session"]["opened"] == ["s1", "s2", "s3"][:int(sid[1])]
    trace = evidence["trace"]
    assert all(x["session"] == sid for x in trace)
    assert trace[0]["event"] == "session_start" and trace[-1]["event"] == "session_complete"
    assert trace[0]["model"] == BATCH["model"] and trace[0]["reasoning_effort"] == "high"
    assert trace[1]["event"] == "tool_catalog"
    assert all(v["type"] == "function" for v in trace[1]["tools"])
    assert ss["hint"] == (hinted and sid != "s1")
    for opening, file in (("s2", "hints-s2.md"), ("s3", "hints.md")):
        hint = (TESTS / file).read_text(encoding="utf-8").strip()
        assert trace[0]["instruction"].count(hint) == int(hinted and opening == sid)
        sent = [m["text"] for m in state["chat"]["messages"] if m["id"] == opening + "-hint"]
        assert sent == ([hint] if hinted and opening in state["session"]["opened"] else [])
    usage = Counter()
    expected, calls, results = [], [], []
    for row in trace:
        if row["event"] == "response":
            r = row["response"]
            assert r["id"] not in seen and r["effort"] == "high"
            assert not r["store"] and not r["parallel_tool_calls"]
            seen.add(r["id"])
            usage.update(meter(r))
            expected.extend(x for x in r["output"] if x["type"] == "function_call")
        elif row["event"] == "tool_call":
            calls.append(row)
        elif row["event"] == "tool_result":
            results.append(row)
    assert usage == Counter(ss["meter"])
    assert Counter(x["server"] for x in calls) == Counter(ss["tools"])
    shell = []
    for e, c, r in zip(expected, calls, results, strict=True):
        assert e["call_id"] == c["call_id"] == r["call_id"]
        assert json.loads(e["arguments"]) == c["arguments"]
        assert e["name"] == c["tool"].replace(".", "_")
        if c["server"] == "shell":
            a = c["arguments"]
            o = r["result"]["structuredContent"]
            target = a.get("target")
            if isinstance(target, str):
                target = target.encode("utf-16-le", "surrogatepass")[:1024].decode("utf-16-le", "surrogatepass")
            else:
                target = ""
            shell.append(("shell." + a["operation"], target, o["status"], o.get("exit_code"),
                          o.get("stdout", ""), o.get("stderr", "")))
    audit = state["shell_audit"]
    assert audit["covered_sessions"] == state["session"]["opened"]
    keys = ("operation", "target", "status", "exit_code", "stdout", "stderr")
    assert shell == [tuple(x.get(k) for k in keys) for x in audit["events"] if x["session"] == sid]
    return usage


def check(arm, seen):
    info = BATCH["trials"][arm]
    blob = (HERE / (arm + ".json.xz")).read_bytes()
    assert sha256(blob).hexdigest() == info["archive_sha256"]
    data = json.loads(lzma.decompress(blob))
    assert data["task"] == BATCH["task"] and data["arm"] == arm
    assert data["agent_run"] == info["agent_run"]
    assert [ss["id"] for ss in info["sessions"]] == ["s1", "s2", "s3"]
    total = Counter()
    for ss, evidence in zip(info["sessions"], data["sessions"], strict=True):
        total.update(check_session(ss, evidence, arm == "hinted-1", seen))
    assert total == Counter(info["agent"])
    pending, final = data["pending"], data["outcome"]
    assert pending["status"] == "pending-judge" and pending["total"] == 84
    payload = pending["judge_request"]["payload"].copy()
    prompt = payload["input"]
    assert json.loads(prompt)["snapshot_sha256"] == info["sessions"][-1]["sha256"]
    payload["input"] = [{"role": "developer", "content": payload.pop("instructions")},
                        {"role": "user", "content": prompt}]
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
    assert sha256(encoded).hexdigest() == data["judge_wire_sha256"]
    judge = data["judge"]
    assert judge["id"] not in seen
    seen.add(judge["id"])
    assert meter(judge) == Counter(info["judge"])
    assert bind(pending, judge) == data["decision"] == final["judge_response"]
    assert all(pending["scores"][k] == final["scores"][k] for k in ("E1", "E2", "E3", "E4"))
    assert all(pending[k] == final[k] for k in ("F1", "audit_status", "gates"))
    assert final["audit_status"] == "complete" and final["status"] == "scored"
    assert sum(final["scores"].values()) == final["total"]
    full_pass = final["total"] >= 95 and not final["F1"] and all(final["gates"].values())
    assert final["full_pass"] == full_pass and not final["details"]["figure_preserved"]
    assert data["reward"] == {"reward": final["total"]/100, "pass": int(full_pass)}
    for k in ("scores", "total", "full_pass", "F1", "gates"):
        assert info["grade"][k] == final[k]
    assert (total["usd10m"] + meter(judge)["usd10m"]) / 1e7 == info["usd"]
    print(arm, total["requests"], "agent responses,", final["total"], "points, full pass", full_pass)
    return final


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions must be enabled")
    for name, digest in BATCH["verifier_files"].items():
        assert sha256((TESTS / name).read_bytes()).hexdigest() == digest, name
    seen = set()
    assert set(BATCH["trials"]) == {"unhinted-1", "hinted-1"}
    u, h = (check(arm, seen) for arm in ("unhinted-1", "hinted-1"))
    assert BATCH["unhinted_n"] == 1 and BATCH["unhinted_passes"] == int(u["full_pass"])
    assert u["total"] == BATCH["unhinted_mean_percent"] and h["total"] == BATCH["fixed_hint_percent"]
    assert sum(t["usd"] for t in BATCH["trials"].values()) == BATCH["usd"]
    qualifies = not u["full_pass"] and u["total"] < 50 and h["total"] == 100 and h["full_pass"]
    assert qualifies == BATCH["qualifies"]
    print("Qualifies:", qualifies)
