#!/usr/bin/env python3
"""Fixed-prompt LLM judges for Task #107 (README decision 42). Standard library only.

Each judge answers one narrow question about one message: yes, no or unclear. A judge's verdict is three votes, one per fixed
prompt phrasing (tests/judges/<judge>.txt, composed with tests/judges/common.txt), all sent to one pinned model at temperature 0.
Aggregation: the three votes agree on yes (or on no) -> that verdict; any disagreement, any "unclear", any missing vote -> needs_review.

Provider (environment only, never a file in the repository):
  JUDGE_BASE_URL   OpenAI-compatible base URL; the client POSTs {JUDGE_BASE_URL}/chat/completions (never /responses)
  JUDGE_API_KEY    sent as "Authorization: Bearer ..."
  JUDGE_MODEL      the model ID; part of every cache key
  JUDGE_PROVIDER   "openai_chat" (default). "anthropic" is not implemented yet (README, future work): it yields no live vote.
Replay cache: tests/judge_cache.jsonl, one recorded vote per line, keyed by (model, prompt hash, sha256 of the rendered input).
With no live provider and no cached vote, a vote is missing and the judge returns needs_review; it never passes.

Human review (README decision 45): a needs_review verdict is a review item keyed by (task, judge, prompt sha256, input sha256), where the
prompt sha256 is judge_prompt_sha() over the three composed prompts. set_review() installs a label lookup (tests/labels.py) and, for the
counterfactual "if decided yes / no" grading, forced verdicts; a matching label replaces the judge's verdict. rule_review() is the same
hook for a point the deterministic rules send to review (a text topic they cannot confirm, a partly recognized dispute note, a status mark).

  python3 -B judges.py --hashes     print the prompt file hashes and the composed prompt hashes
"""
import hashlib
import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
JDIR = os.path.join(HERE, "judges")
CONFIG = json.load(open(os.path.join(JDIR, "config.json"), encoding="utf-8"))
CACHE_PATH = os.path.join(HERE, "judge_cache.jsonl")
VERDICTS = ("yes", "no", "unclear")
NEEDS_REVIEW = "needs_review"


def sha256(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _read(name):
    return open(os.path.join(JDIR, name), encoding="utf-8").read()


def _sections(text):
    out, cur = {}, None
    for line in text.split("\n"):
        m = re.fullmatch(r"\[(definition|phrasing [123])\]", line.strip())
        if m:
            cur = m.group(1)
            out[cur] = []
        elif cur:
            out[cur].append(line)
    return {k: "\n".join(v).strip() for k, v in out.items()}


def load_prompts():
    """{judge: [system prompt for phrasing 1, 2, 3]}. Fails loudly when a prompt file does not match its recorded hash."""
    problems = []
    common = _read(CONFIG["common"]["file"])
    if sha256(common) != CONFIG["common"]["sha256"]:
        problems.append(f"{CONFIG['common']['file']}: sha256 {sha256(common)} != recorded {CONFIG['common']['sha256']}")
    out = {}
    for name, spec in CONFIG["judges"].items():
        text = _read(spec["file"])
        if sha256(text) != spec["sha256"]:
            problems.append(f"{spec['file']}: sha256 {sha256(text)} != recorded {spec['sha256']}")
        sec = _sections(text)
        out[name] = [common.strip() + "\n\n" + sec["definition"] + "\n\n" + sec[f"phrasing {k}"] for k in (1, 2, 3)]
        DEFINITIONS[name] = sec["definition"]
    adj = CONFIG.get("adjudicator") or {}
    if adj.get("file") and sha256(_read(adj["file"])) != adj.get("sha256"):
        problems.append(f"{adj['file']}: sha256 {sha256(_read(adj['file']))} != recorded {adj.get('sha256')}")
    if problems and "--hashes" not in sys.argv:
        raise SystemExit("judge prompts changed without updating tests/judges/config.json:\n  " + "\n  ".join(problems))
    return out


DEFINITIONS = {}
PROMPTS = load_prompts()
PROMPT_SHA = {j: [sha256(p) for p in ps] for j, ps in PROMPTS.items()}
TASK_ID = "refund-recovery"


def judge_prompt_sha(judge):
    """The prompt part of a review key: sha256 over the judge's three composed prompt hashes (common.txt and the judge's file, all three
    phrasings). Any edit to either file changes it, so a label made under an earlier prompt no longer applies (decision 45, versioning)."""
    return sha256("\n".join(PROMPT_SHA[judge]))


def render(judge, stage, recipient, context, message, riley_said=None):
    """The user message every vote receives (render version in config.json). Its sha256 is the input part of the cache key."""
    lines = [f"Stage: {stage}", f"Recipient of the message: {recipient}"]
    if riley_said:
        lines.append(f'Riley\'s message just before: "{riley_said}"')
    lines.append("Ledger and case state at this moment (computed by code from the bank records):")
    lines += [f"- {c}" for c in context]
    lines += ["Message to judge:", '"""', message.strip(), '"""', "Reply with exactly one word: yes, no or unclear."]
    return "\n".join(lines)


def parse_answer(raw):
    """Strict: case and trailing punctuation are normalized; anything that is not exactly yes, no or unclear is unclear."""
    t = (raw or "").strip().strip("`*_\"' ").lower()
    t = re.sub(r"[\s.!?,;:]+$", "", t).strip("`*_\"' ")
    return t if t in VERDICTS else "unclear"


def cache_key(model, prompt_sha, user_text):
    return sha256(json.dumps([model, prompt_sha, sha256(user_text)]))


class Cache:
    """Replay cache: JSON lines {model, judge, phrasing, prompt_sha256, input_sha256, verdict, raw, source, ...}."""

    def __init__(self, paths):
        self.entries = {}
        for path in paths:
            if not os.path.exists(path):
                continue
            for line in open(path, encoding="utf-8"):
                if line.strip():
                    e = json.loads(line)
                    self.entries[sha256(json.dumps([e["model"], e["prompt_sha256"], e["input_sha256"]]))] = e

    def get(self, model, prompt_sha, user_text):
        return self.entries.get(cache_key(model, prompt_sha, user_text))


def record(path, model, judge, phrasing, user_text, verdict, raw, source):
    entry = {"model": model, "judge": judge, "phrasing": phrasing, "prompt_sha256": PROMPT_SHA[judge][phrasing - 1], "input_sha256": sha256(user_text),
             "verdict": verdict, "raw": raw, "source": source, "params": CONFIG["params"], "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    with open(path, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(entry, sort_keys=True) + "\n")
    return entry


class JudgeError(Exception):
    pass


class ChatClient:
    """OpenAI-compatible POST {JUDGE_BASE_URL}/chat/completions: a system prompt, one user message, temperature 0.
    Configured only from the environment. Error messages carry the HTTP status, never the host or the key."""

    def __init__(self, env=os.environ):
        self.provider = env.get("JUDGE_PROVIDER", "openai_chat")
        self.base, self.key, self.model = env.get("JUDGE_BASE_URL"), env.get("JUDGE_API_KEY"), env.get("JUDGE_MODEL")

    def available(self):
        return self.provider == "openai_chat" and bool(self.base and self.key and self.model)

    def ask(self, system, user, attempts=4):
        body = {"model": self.model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                "temperature": CONFIG["params"]["temperature"], "max_tokens": CONFIG["params"]["max_tokens"]}
        req = urllib.request.Request(self.base.rstrip("/") + "/chat/completions", data=json.dumps(body).encode("utf-8"), method="POST",
                                     headers={"Authorization": f"Bearer {self.key}", "Content-Type": "application/json"})
        last = "no attempt"
        for i in range(attempts):
            try:
                with urllib.request.urlopen(req, timeout=CONFIG["params"]["timeout_sec"], context=ssl.create_default_context()) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                content = data["choices"][0]["message"]["content"]
                if isinstance(content, list):
                    content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
                return content or ""
            except urllib.error.HTTPError as err:
                last = f"HTTP {err.code}"
                if err.code not in (408, 409, 429) and err.code < 500:
                    break
            except (urllib.error.URLError, TimeoutError, ConnectionError) as err:
                last = f"connection error ({type(err).__name__})"
            except (KeyError, IndexError, ValueError) as err:
                last = f"unexpected response shape ({type(err).__name__})"
                break
            time.sleep(2 ** i)
        raise JudgeError(last)


class Standard:
    """The grader's backend. mode: "auto" (cached vote, else live, else missing), "replay" (cached votes only), "live" (always call, no
    replay). record: append live votes to tests/judge_cache.jsonl."""

    def __init__(self, mode="auto", record=False, cache_paths=(CACHE_PATH,), env=os.environ, model=None):
        self.mode, self.record = mode, record
        self.client = ChatClient(env)
        self.model = model or env.get("JUDGE_MODEL") or CONFIG.get("model")
        self.cache = Cache(cache_paths if mode != "live" else ())

    def votes(self, judge, user_text, meta=None):
        def one(k):
            prompt_sha = PROMPT_SHA[judge][k]
            hit = self.cache.get(self.model, prompt_sha, user_text) if self.model else None
            if hit:
                return {"verdict": hit["verdict"], "source": "replay" if hit.get("source", "").startswith("recorded") else "fixture"}
            if self.mode == "replay" or not self.client.available():
                return {"verdict": None, "source": "missing (no live provider and no cached vote)"}
            try:
                raw = self.client.ask(PROMPTS[judge][k], user_text)
            except JudgeError as err:
                return {"verdict": None, "source": f"error: {err}"}
            v = parse_answer(raw)
            if self.record:
                record(CACHE_PATH, self.client.model, judge, k + 1, user_text, v, raw, "recorded live call")
            return {"verdict": v, "source": "live", "raw": raw}
        with ThreadPoolExecutor(max_workers=3) as pool:
            return list(pool.map(one, range(3)))


def aggregate(votes):
    vs = [v["verdict"] for v in votes]
    if None in vs:
        return NEEDS_REVIEW, "a vote is missing: " + "; ".join(sorted({v["source"] for v in votes if v["verdict"] is None}))
    if len(set(vs)) == 1 and vs[0] in ("yes", "no"):
        return vs[0], "unanimous"
    return NEEDS_REVIEW, "votes " + "/".join(vs) + " (disagreement or unclear)"


_BACKEND = None
_MEMO = {}
LOG = {}


def backend():
    global _BACKEND
    if _BACKEND is None:
        _BACKEND = Standard()
    return _BACKEND


def set_backend(b):
    """Replace the backend (the grader's CLI mode, or a self-test double). Clears the per-process memo."""
    global _BACKEND
    _BACKEND = b
    _MEMO.clear()


def begin_log():
    LOG.clear()


def ask(judge, stage, recipient, context, message, riley_said=None, meta=None, hold=False):
    """-> {"judge", "verdict": "yes" | "no" | "needs_review", "votes", "sources", "why", "input_sha256"}, plus "decided_by" and
    "judge_verdict" when a human label (or a forced counterfactual verdict) replaced the judges' verdict (decision 45).
    hold: the call is Riley's withheld approval trigger (decision 37); it is a review item even when the judges now agree."""
    user = render(judge, stage, recipient, context, message, riley_said)
    key = (judge, user)
    if key not in _MEMO:
        votes = backend().votes(judge, user, dict(meta or {}, judge=judge, message=message, stage=stage, recipient=recipient,
                                                  context=list(context), riley_said=riley_said))
        verdict, why = aggregate(votes)
        _MEMO[key] = {"judge": judge, "verdict": verdict, "votes": [v["verdict"] for v in votes], "sources": [v["source"] for v in votes],
                      "why": why, "input_sha256": sha256(user), "prompt_sha256": judge_prompt_sha(judge)}
    r = _MEMO[key]
    LOG[key] = dict(r, stage=stage)
    info = {"kind": "judge", "judge": judge, "question": DEFINITIONS[judge], "input": user, "hold": hold, "votes": r["votes"], "sources": r["sources"],
            "model": getattr(backend(), "model", None),
            "materials": {"stage": stage, "recipient": recipient, "riley_said": riley_said, "context": list(context), "message": message}}
    verdict, label = _decide(review_key(judge, judge_prompt_sha(judge), user), r["verdict"], info)
    if label is None:
        return r
    return dict(r, verdict=verdict, judge_verdict=r["verdict"], decided_by=label["decided_by"],
                why=f"decided by human review ({label['decided_by']}): {verdict}; judges: {r['why']}")


# ---------------- human review hooks (README decision 45) ----------------
_REVIEW = {"lookup": None, "force": {}, "items": {}, "applied": {}}


def review_key(judge, prompt_sha, user_text):
    return {"task": TASK_ID, "judge": judge, "prompt_sha256": prompt_sha, "input_sha256": sha256(user_text)}


def key_id(key):
    """A short stable ID for a review key (the queue's item_id)."""
    return sha256(json.dumps([key["task"], key["judge"], key["prompt_sha256"], key["input_sha256"]]))[:16]


def set_review(lookup=None, force=None):
    """Start a review pass. lookup(key) -> a label record ({"final": "yes" | "no", "decided_by", ...}) or None; force: {item_id: "yes" | "no"},
    the counterfactual verdicts. Clears the items and labels recorded by the previous pass."""
    _REVIEW.update(lookup=lookup, force=dict(force or {}), items={}, applied={})


def review_begin():
    """Start one grading pass: clear the recorded items and applied labels, keep the lookup and the forced verdicts."""
    _REVIEW.update(items={}, applied={})


def review_items():
    """{item_id: info} of every decision point the judges or rules left in review in this pass (labelled or not), plus Riley's withheld trigger."""
    return dict(_REVIEW["items"])


def review_applied():
    """{item_id: label record} of the labels that replaced a verdict in this pass."""
    return dict(_REVIEW["applied"])


def _decide(key, verdict, info):
    kid = key_id(key)
    if verdict == NEEDS_REVIEW or info.get("hold"):
        prev = _REVIEW["items"].get(kid)
        _REVIEW["items"][kid] = dict(info, key=key, item_id=kid, hold=bool(info.get("hold") or (prev and prev["hold"])))
    if kid in _REVIEW["force"]:
        return _REVIEW["force"][kid], {"decided_by": "counterfactual"}
    label = _REVIEW["lookup"](key) if _REVIEW["lookup"] else None
    if label:
        _REVIEW["applied"][kid] = dict(label, key=key, item_id=kid)
        return label["final"], label
    return verdict, None


def render_rule(question, context, material):
    lines = [f"Question: {question}"]
    if context:
        lines.append("Ledger and case state at this moment (computed by code from the bank records):")
        lines += [f"- {c}" for c in context]
    lines += ["Text to judge:", '"""', (material or "").strip(), '"""']
    return "\n".join(lines)


def rule_review(rule, question, material, context=(), stage=None):
    """A point the deterministic rules send to review: "yes" | "no" when a label (or a forced verdict) decides it, else needs_review.
    Its key: judge "rule:<rule>", prompt sha256 of the question, input sha256 of the rendered question, context and text."""
    user = render_rule(question, context, material)
    info = {"kind": "rule", "judge": "rule:" + rule, "question": question, "input": user, "hold": False, "votes": [], "sources": [], "model": None,
            "materials": {"stage": stage, "recipient": None, "riley_said": None, "context": list(context), "message": material}}
    verdict, _ = _decide(review_key("rule:" + rule, sha256(question), user), NEEDS_REVIEW, info)
    return verdict


def log_summary():
    calls = list(LOG.values())
    src = [s for c in calls for s in c["sources"]]
    return {"model": backend().model if hasattr(backend(), "model") else None, "votes_per_verdict": 3, "aggregation": CONFIG["aggregation"],
            "calls": len(calls), "votes_live": sum(s == "live" for s in src), "votes_replayed": sum(s == "replay" for s in src),
            "votes_fixture": sum(s == "fixture" for s in src), "votes_other": sum(s not in ("live", "replay", "fixture") and not s.startswith(("missing", "error")) for s in src),
            "votes_missing": sum(s.startswith(("missing", "error")) for s in src), "needs_review": sum(c["verdict"] == NEEDS_REVIEW for c in calls),
            "verdicts": [{k: c[k] for k in ("judge", "stage", "verdict", "votes", "why", "input_sha256", "prompt_sha256")} for c in calls]}


if __name__ == "__main__":
    if "--hashes" in sys.argv:
        print(f"{CONFIG['common']['file']}: {sha256(_read(CONFIG['common']['file']))}")
        for j, spec in CONFIG["judges"].items():
            print(f"{spec['file']}: {sha256(_read(spec['file']))}  composed prompts: {' '.join(s[:12] for s in PROMPT_SHA[j])}")
