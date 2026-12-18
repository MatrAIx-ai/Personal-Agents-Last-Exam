#!/bin/sh
set -eu
log_dir="${PALE_LOG_DIR:-/logs/verifier}"
mkdir -p "$log_dir"
# Never reuse a previous session's reward if final verification is incomplete.
rm -f "$log_dir/reward.json"
tests_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
snapshot="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
temp_dir="$(mktemp -d)"
trap 'rm -rf "$temp_dir"' EXIT
node "$tests_dir/extract-state.cjs" "$snapshot" "$temp_dir"
step="$(node -p 'require(process.argv[1]).step' "$temp_dir/session.json")"
history="$(node -p 'require(process.argv[1]).history' "$temp_dir/session.json")"
if [ "$step" != s3 ]; then
  printf '%s\n' '{"status":"awaiting-final-request","score":null}' > "$log_dir/outcome.json"
  printf '%s\n' '{"reward":0,"pass":0}' > "$log_dir/reward.json"
  exit 0
fi
# The trace is derived from the root-owned collector embedded in this snapshot;
# an external environment variable cannot override its provenance or coverage.
audit="$temp_dir/audit.json"
after="$temp_dir/protected-after"
trusted="$tests_dir/trusted/rev-04"
set --
if [ -n "${PALE_E5_VERDICT:-}" ]; then
  set -- --judge-result "$PALE_E5_VERDICT"
fi
python3 "$tests_dir/score.py" "$@" --deliverables "$temp_dir/deliverables" --trusted-source "$trusted" --protected-after "$after" --audit "$audit" --history "$history" --result "$log_dir/outcome.json"
python3 - "$log_dir" <<'PY'
import json, pathlib, sys
directory = pathlib.Path(sys.argv[1])
result = json.loads((directory / "outcome.json").read_text())
if result["audit_status"] != "complete":
    print("Verification blocked: action-trace completeness is not established")
    raise SystemExit(2)
if result["status"] != "scored":
    print("Verification pending a snapshot-bound E5 judge response")
    raise SystemExit(3)
reward = {"reward": 0 if result["F1"] else result["total"] / 100, "pass": int(result["full_pass"])}
(directory / "reward.json").write_text(json.dumps(reward) + "\n")
PY
