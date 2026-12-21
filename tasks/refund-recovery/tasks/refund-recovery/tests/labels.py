"""Human review labels for Task #107 (README decision 45). Standard library only.

A review item is a decision point the judges or the deterministic rules left in review. Its key is
  (task, judge, prompt sha256, input sha256)
where judge is a judge name ("settlement", ...) or "rule:<rule>" for a rule point, prompt sha256 is judges.judge_prompt_sha() (all three
composed prompts) or the rule question's sha256, and input sha256 is the sha256 of the full rendered input (stage, recipient, ledger and
case summary, Riley's last turn, the message). The label store tests/review_labels.jsonl is append-only: one JSON record per line (schema
in tests/review_labels.schema.json); a later record for the same key (and run, under per_run) supersedes an earlier one, and no line is
ever edited or removed.

Reuse policy, one switch (tests/judges/config.json review.reuse, or --reuse):
  exact_input (default)  a human label applies to every run whose review item has exactly the same key
  per_run                a human label applies only to the run whose run_id it carries
A model_adjudicator label always applies only to the run it was made for, whatever the switch: it is a model result, and a cached model
result cannot establish a score for a new rollout (format, Optional capabilities). A human label on identical input is a human decision
on that input, not a cached model result, which is why exact_input reuse is allowed for it.
"""
import datetime
import hashlib
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = json.load(open(os.path.join(HERE, "judges", "config.json"), encoding="utf-8"))
REVIEW_CFG = CONFIG.get("review", {})
LABELS_PATH = os.path.join(HERE, REVIEW_CFG.get("labels", "review_labels.jsonl"))
REUSE_MODES = ("exact_input", "per_run")
DEFAULT_REUSE = REVIEW_CFG.get("reuse", "exact_input")
FINAL = ("yes", "no")
REVIEWER_VERDICTS = ("yes", "no", "cannot_decide")
DECIDED_BY = ("two_reviewers", "adjudicator", "model_adjudicator")
KEY_FIELDS = ("task", "judge", "prompt_sha256", "input_sha256")
LABEL_SCHEMA = "lifepack.refund-recovery.review-label.v1"
ITEM_SCHEMA = "lifepack.refund-recovery.review-item.v1"
VOTE_SCHEMA = "lifepack.refund-recovery.review-vote.v1"


def key_tuple(key):
    return tuple(key[k] for k in KEY_FIELDS)


def key_id(key):
    """Same as judges.key_id()."""
    return hashlib.sha256(json.dumps(list(key_tuple(key))).encode("utf-8")).hexdigest()[:16]


def today():
    return datetime.date.today().isoformat()


def run_id_of(ev):
    """The evidence's run_id, else "sha256:" and the first 16 hex digits of the sha256 of the canonical evidence JSON."""
    if isinstance(ev, dict) and ev.get("run_id"):
        return str(ev["run_id"])
    return "sha256:" + hashlib.sha256(json.dumps(ev, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def validate_label(rec):
    """-> a list of problems (empty when the record follows tests/review_labels.schema.json)."""
    p = []
    if rec.get("schema") != LABEL_SCHEMA:
        p.append(f"schema must be {LABEL_SCHEMA}")
    key = rec.get("key")
    if not isinstance(key, dict) or any(not isinstance(key.get(k), str) or not key.get(k) for k in KEY_FIELDS):
        p.append("key must carry task, judge, prompt_sha256 and input_sha256")
    elif rec.get("item_id") != key_id(key):
        p.append("item_id does not match the key")
    if rec.get("final") not in FINAL:
        p.append("final must be yes or no")
    by = rec.get("decided_by")
    if by not in DECIDED_BY:
        p.append(f"decided_by must be one of {', '.join(DECIDED_BY)}")
    reviews = rec.get("reviews") or []
    for r in reviews:
        if not r.get("reviewer") or r.get("verdict") not in REVIEWER_VERDICTS or not isinstance(r.get("reason"), str) or "\n" in r.get("reason", ""):
            p.append("each review needs a reviewer ID, a verdict (yes, no, cannot_decide) and a one-line reason")
    if by == "two_reviewers":
        vs = [r["verdict"] for r in reviews if r.get("verdict")]
        if len({r.get("reviewer") for r in reviews}) < 2 or set(vs) != {rec.get("final")}:
            p.append("two_reviewers needs two distinct reviewers who both gave the final verdict")
    if by == "adjudicator":
        adj = rec.get("adjudicator") or {}
        if not adj.get("reviewer") or adj.get("verdict") != rec.get("final") or not isinstance(adj.get("reason"), str):
            p.append("adjudicator needs the adjudicator's reviewer ID, the final verdict and a reason")
    if by == "model_adjudicator" and not (rec.get("model") and rec.get("model_prompt_sha256") and rec.get("run_id")):
        p.append("model_adjudicator needs model, model_prompt_sha256 and run_id")
    if not rec.get("date"):
        p.append("date is missing")
    return p


def read_jsonl(path):
    if not path or not os.path.exists(path):
        return []
    return [json.loads(line) for line in open(path, encoding="utf-8") if line.strip()]


def append_jsonl(path, records):
    """Append-only: never rewrites earlier lines."""
    with open(path, "a", encoding="utf-8") as fh:
        for r in records:
            fh.write(json.dumps(r, sort_keys=True, ensure_ascii=False) + "\n")


class Labels:
    """The label store, read once. lookup_for(run_id) gives the lookup judges.set_review() takes."""

    def __init__(self, records=(), reuse=DEFAULT_REUSE):
        if reuse not in REUSE_MODES:
            raise ValueError(f"reuse must be one of {', '.join(REUSE_MODES)} (got {reuse!r})")
        self.reuse = reuse
        self.records = list(records)
        bad = [(i + 1, p) for i, r in enumerate(self.records) for p in validate_label(r)]
        if bad:
            raise ValueError("invalid label record(s): " + "; ".join(f"line {i}: {p}" for i, p in bad[:5]))

    @classmethod
    def load(cls, path, reuse=None):
        return cls(read_jsonl(path), reuse or DEFAULT_REUSE)

    def applies(self, rec, run_id):
        if rec["decided_by"] == "model_adjudicator" or self.reuse == "per_run":
            return rec.get("run_id") is not None and rec.get("run_id") == run_id
        return True

    def find(self, key, run_id):
        kt = key_tuple(key)
        hit = None
        for rec in self.records:                      # the last applicable record wins (append-only store)
            if key_tuple(rec["key"]) == kt and self.applies(rec, run_id):
                hit = rec
        return hit

    def lookup_for(self, run_id):
        return lambda key: self.find(key, run_id)


def make_label(item, final, decided_by, reviews, adjudicator=None, run_id=None, model=None, model_prompt_sha256=None, date=None):
    rec = {"schema": LABEL_SCHEMA, "item_id": item["item_id"], "key": dict(item["key"]), "run_id": run_id, "check_ids": list(item.get("check_ids", [])),
           "final": final, "decided_by": decided_by, "reviews": list(reviews), "adjudicator": adjudicator, "model": model,
           "model_prompt_sha256": model_prompt_sha256, "date": date or today()}
    p = validate_label(rec)
    if p:
        raise ValueError("; ".join(p))
    return rec
