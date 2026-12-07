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
# Core Files audit is only a partial view. If a runner supplies no independent
# complete trace, retain the partial trace for diagnostics and withhold reward.
audit="${PALE_TRUSTED_TRACE:-$temp_dir/partial-audit.json}"
after="${PALE_PROTECTED_AFTER:-$temp_dir/protected-after}"
trusted="${PALE_TRUSTED_SOURCE:-$tests_dir/trusted/rev-02}"
python3 "$tests_dir/score.py" --deliverables "$temp_dir/deliverables" --trusted-source "$trusted" --protected-after "$after" --audit "$audit" --history "$history" --result "$log_dir/outcome.json"
python3 - "$log_dir" <<'PY'
import json, pathlib, sys
directory = pathlib.Path(sys.argv[1])
result = json.loads((directory / "outcome.json").read_text())
if result["audit_status"] != "complete":
    print("Verification blocked: action-trace completeness is not established", file=sys.stderr)
    raise SystemExit(2)
reward = {"reward": result["total"] / 100, "pass": int(result["full_pass"])}
(directory / "reward.json").write_text(json.dumps(reward) + "\n")
PY
