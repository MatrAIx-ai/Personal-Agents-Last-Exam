#!/usr/bin/env bash
set -euo pipefail
umask 077
root="$(cd "$(dirname "$0")" && pwd)"
pkg="${PALE_ALDER_PACKAGE:?set the package directory}"
out="${PALE_PILOT_OUT:?set a new absolute trial directory}"
case "$1" in
  plain|hinted) mode="$1" ;;
  *) exit 2 ;;
esac
mkdir "$out"
export PATH="$root:$PATH"
export PYTHONDONTWRITEBYTECODE=1
unset OPENAI_API_KEY OPENAI_BASE_URL OPENAI_ORG_ID OPENAI_PROJECT_ID CODEX_API_KEY ANTHROPIC_API_KEY PALE_USER_MODEL PALE_USER_API_KEY PALE_JUDGE PALE_USER_CLAUDE_BIN PILOT_PREFLIGHT
cd "$pkg"
task=tasks/undo-the-alder-weight-cut
pale-run lifepack check --delivery . > "$out/package-check.log"
codex login status > "$out/auth.log" 2>&1
grep -q 'using ChatGPT' "$out/auth.log"
codex --version > "$out/client.txt"
shasum -a 256 "$root/codex_pale.py" | awk '{print $1}' > "$out/adapter.sha256"
shasum -a 256 manifest.json "$task/tests/hints.md" "$task/tests/rubrics.yaml" "$task/tests/test_outcomes.py" > "$out/checksums.txt"
args=(run "$task" --agent 'exec:codex_pale.py --model gpt-6.2-astra' --memory full --write-fields model --max-steps 30 --trace-observations --budget tool_calls=60 --budget output_tokens=32000 --seed "${2:?pass the fixed seed}" --retries 0)
if [ "$mode" = hinted ]; then args+=(--hint); fi
printf '%s\n' "${args[@]}" > "$out/settings.txt"
date -u +%FT%TZ > "$out/started"
rc=0
pale-run "${args[@]}" --out "$out/record" > "$out/run.log" 2>&1 || rc=$?
printf '%s\n' "$rc" > "$out/status"
if [ -e "$out/record/run.json" ]; then
    pale-run verify "$out/record" > "$out/audit.log" 2>&1 || rc=$?
    if [ "$rc" = 0 ]; then
        PALE_TASK="$task" PALE_RUN_DIR="$out/record" PALE_VERIFIER_DIR="$out/verifier" "$task/tests/test.sh" > "$out/verifier.log" 2>&1 || rc=$?
    fi
fi
date -u +%FT%TZ > "$out/ended"
echo "$mode exit=$rc"
test ! -e "$out/verifier/reward.json" || cat "$out/verifier/reward.json"
exit "$rc"
