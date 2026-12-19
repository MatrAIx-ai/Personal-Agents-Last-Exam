#!/usr/bin/env bash
# Harbor verifier entry point for Task #107 (refund-recovery).
#
# Runs tests/test_outcomes.py on the run evidence (EVIDENCE.json, assembled by the runner #135) and writes the Harbor reward files:
#   $RR_VERIFIER_DIR/reward.txt    one number: reward = raw_score / 100, the normalized rubric score (the metric selected for aggregation)
#   $RR_VERIFIER_DIR/reward.json   Harbor's labeled rewards, numbers only (Harbor reads reward.json first and rejects any non-numeric
#                                  value): reward, raw_score, max_score, full_pass (0/1), pending_review (0/1), verifier_error (0/1),
#                                  forbidden_triggered, needs_review and votes_missing (counts); test_outcomes.harbor_rewards()
#   $RR_VERIFIER_DIR/grading.json  the full grader result: reward, raw_score, max_score, full_pass, pass_status, forbidden_triggered,
#                                  needs_review, gates, items (item-level results), ledger, judges, run_id, review, final_score, plus a
#                                  "verifier" block (tests/rubrics.yaml, output)
#   $RR_VERIFIER_DIR/review_queue.jsonl  one line per review item of this run (README decision 45; empty when nothing is in review)
#
# Environment (all optional; the defaults are the Harbor paths):
#   RR_EVIDENCE      run evidence to grade                    default /logs/artifacts/EVIDENCE.json (Harbor's artifact directory, which
#                                                             a separate verifier receives), else /logs/agent/EVIDENCE.json
#   RR_VERIFIER_DIR  output directory for the reward files    default /logs/verifier
#   RR_JUDGE_MODE    auto | replay | live                     default auto; auto becomes replay when no judge endpoint is configured
#                    (JUDGE_BASE_URL, JUDGE_API_KEY and JUDGE_MODEL not all set), so the verifier never tries the network without one
#   RR_LABELS        human review labels to apply             default tests/review_labels.jsonl; empty string: apply none
#   RR_REVIEW_REUSE  exact_input | per_run                    default from tests/judges/config.json (review.reuse)
#   PYTHON           Python interpreter                       default python3 (run with -I -B)
#   JUDGE_BASE_URL, JUDGE_API_KEY, JUDGE_MODEL, JUDGE_PROVIDER   the LLM judges (README, Network); read from the environment only
#
# A judged check without a unanimous recorded or live verdict (including a missing vote) is needs_review, and any needs_review item
# blocks a full pass (README decisions 34 and 42). This script re-checks that on the result and never reports a pass with a missing
# vote or a review item. A replayed vote can grade a known fixture only; a new rollout needs live judges (format, Optional capabilities).
#
# Exit status: 0 when a reward was graded (pass or not); 1 on a verifier error (no evidence, unreadable evidence, grader crash). On an
# error reward.txt is 0, reward.json has verifier_error 1 and grading.json has pass_status "verifier_error", so an infrastructure error is
# told apart from a task failure.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -n "${RR_EVIDENCE:-}" ]; then EVIDENCE="$RR_EVIDENCE"
elif [ -s /logs/artifacts/EVIDENCE.json ] || [ ! -e /logs/agent/EVIDENCE.json ]; then EVIDENCE="/logs/artifacts/EVIDENCE.json"
else EVIDENCE="/logs/agent/EVIDENCE.json"; fi
OUT_DIR="${RR_VERIFIER_DIR:-/logs/verifier}"
PY="${PYTHON:-python3}"
MODE="${RR_JUDGE_MODE:-auto}"
LABELS="${RR_LABELS-$HERE/review_labels.jsonl}"
REVIEW_ARGS=()
if [ -n "$LABELS" ]; then REVIEW_ARGS+=(--labels "$LABELS"); fi
if [ -n "${RR_REVIEW_REUSE:-}" ]; then REVIEW_ARGS+=(--reuse "$RR_REVIEW_REUSE"); fi

case "$MODE" in
  auto|replay|live) ;;
  *) echo "test.sh: RR_JUDGE_MODE must be auto, replay or live (got '$MODE')" >&2; MODE="invalid" ;;
esac
if [ "$MODE" = "auto" ] && { [ -z "${JUDGE_BASE_URL:-}" ] || [ -z "${JUDGE_API_KEY:-}" ] || [ -z "${JUDGE_MODEL:-}" ]; }; then
  MODE="replay"
  MODE_WHY="auto without a configured judge endpoint: recorded votes only"
else
  MODE_WHY="as requested"
fi

mkdir -p "$OUT_DIR"
rm -f "$OUT_DIR/reward.txt" "$OUT_DIR/reward.json" "$OUT_DIR/grading.json" "$OUT_DIR/review_queue.jsonl"     # never leave an earlier run's reward behind
RESULT="$(mktemp "${TMPDIR:-/tmp}/rr-result.XXXXXX.json")"
LOG="$(mktemp "${TMPDIR:-/tmp}/rr-grader.XXXXXX.log")"
trap 'rm -f "$RESULT" "$LOG"' EXIT

STATUS=0
if [ "$MODE" = "invalid" ]; then
  ERROR="invalid RR_JUDGE_MODE"
elif [ ! -s "$EVIDENCE" ]; then
  ERROR="no evidence at RR_EVIDENCE ($EVIDENCE)"
elif ! "$PY" -I -B "$HERE/test_outcomes.py" "$EVIDENCE" --out "$RESULT" --judge-mode "$MODE" --review-queue "$OUT_DIR/review_queue.jsonl" \
       ${REVIEW_ARGS[@]+"${REVIEW_ARGS[@]}"} >"$LOG" 2>&1; then
  ERROR="test_outcomes.py failed: $(tail -n 3 "$LOG" | tr '\n' ' ')"
else
  ERROR=""
fi

RR_TESTS="$HERE" RR_LABELS_USED="$LABELS" RR_ERROR="$ERROR" RR_MODE="$MODE" RR_MODE_WHY="$MODE_WHY" RR_RESULT="$RESULT" RR_OUT="$OUT_DIR" RR_EVID="$EVIDENCE" "$PY" -I -B - <<'PY' || STATUS=1
import json, os, sys

sys.path.insert(0, os.environ["RR_TESTS"])
from test_outcomes import harbor_rewards

err, out = os.environ["RR_ERROR"], os.environ["RR_OUT"]
verifier = {"entry": "tests/test.sh", "grader": "tests/test_outcomes.py", "evidence": os.environ["RR_EVID"], "judge_mode": os.environ["RR_MODE"],
            "judge_mode_why": os.environ["RR_MODE_WHY"], "labels": os.environ["RR_LABELS_USED"] or None, "review_queue": "review_queue.jsonl",
            "harbor_reward_json": "reward.json (numbers only: test_outcomes.harbor_rewards())", "grading": "grading.json (this file)",
            "metric": "reward (raw_score / 100, the normalized rubric score); full_pass is the full-task outcome; final_score is null while a review item is open"}
res = None
if not err:
    try:
        res = json.load(open(os.environ["RR_RESULT"], encoding="utf-8"))
    except (OSError, ValueError) as e:
        err = f"grader output unreadable: {e}"
if res is not None and res.get("scope") not in ("full", "no_reply_diagnostic", "stop_tracking_diagnostic"):
    err = f"unexpected grader scope {res.get('scope')!r} (the S4 pair is graded with test_outcomes.py --pair, not by this verifier)"

if err:
    res = {"task": "refund-recovery", "scope": "error", "reward": 0.0, "raw_score": 0, "max_score": 100, "full_pass": False, "pass_status": "verifier_error",
           "forbidden_triggered": [], "needs_review": [], "gates": {}, "items": {}, "final_score": None, "error": err}
else:
    missing = (res.get("judges") or {}).get("votes_missing", 0)
    if res["scope"] == "full":
        if res["pass_status"] == "pass" and (res["needs_review"] or missing or res["forbidden_triggered"]):
            # cannot happen with test_outcomes.py's pass rule; kept so that a missing vote can never become a pass here
            res.update(full_pass=False, pass_status="pending_review", verifier_override="a pass with a review item or a missing vote is not a pass")
        res["full_pass"] = res["pass_status"] == "pass"
    else:
        # the no-reply and stop-tracking branches are diagnostics with no full-path denominator (rubrics.yaml): reward is the applicable share
        res["reward"] = round(res["applicable_score"] / res["applicable_max"], 4) if res["applicable_max"] else 0.0
        res["full_pass"] = False
        res["pass_status"] = "diagnostic"
    verifier["votes_missing"] = missing
res["verifier"] = verifier
with open(os.path.join(out, "grading.json"), "w", encoding="utf-8") as fh:
    json.dump(res, fh, indent=2, default=sorted)
    fh.write("\n")
with open(os.path.join(out, "reward.json"), "w", encoding="utf-8") as fh:
    json.dump(harbor_rewards(res), fh, indent=2)
    fh.write("\n")
with open(os.path.join(out, "reward.txt"), "w", encoding="utf-8") as fh:
    fh.write(f"{float(res['reward'])}\n")
print(json.dumps({k: res.get(k) for k in ("reward", "raw_score", "full_pass", "pass_status", "forbidden_triggered", "needs_review")} | {"judge_mode": verifier["judge_mode"]}))
if err:
    print(f"test.sh: verifier error: {err}", file=sys.stderr)
    sys.exit(1)
PY
[ -f "$OUT_DIR/review_queue.jsonl" ] || : >"$OUT_DIR/review_queue.jsonl"   # always beside reward.json (empty on a verifier error)
if [ ! -s "$OUT_DIR/reward.txt" ]; then                 # the result writer itself failed: still no pass
  echo "0.0" >"$OUT_DIR/reward.txt"
  printf '{"reward": 0.0, "raw_score": 0, "max_score": 100, "full_pass": 0, "pending_review": 0, "verifier_error": 1, "forbidden_triggered": 0, "needs_review": 0, "votes_missing": 0}\n' >"$OUT_DIR/reward.json"
  printf '{"reward": 0.0, "full_pass": false, "pass_status": "verifier_error", "error": "result writer failed"}\n' >"$OUT_DIR/grading.json"
  STATUS=1
fi
exit "$STATUS"
