#!/bin/bash
# One fresh three-session model run with the host-side agent. The verifier's model judge
# scores it after the last session.
# Usage: GEMINI_API_KEY=... PALE_ANTHROPIC_ENV_FILE=/path/to/key.env authoring/run-model.sh BUILD_DIR NEW_RUN_DIR
# The run directory receives jobs/ and runmeta/. The agent reads its key from the file. Harbor
# passes GEMINI_API_KEY (or GOOGLE_API_KEY) to the verifier's container for the judge.
set -eu
: "${PALE_ANTHROPIC_ENV_FILE:?set PALE_ANTHROPIC_ENV_FILE to a host file holding ANTHROPIC_API_KEY}"
test -n "${GEMINI_API_KEY:-${GOOGLE_API_KEY:-}}" || { echo "set GEMINI_API_KEY for the verifier's judge" >&2; exit 1; }
pkg="$(cd "$(dirname "$0")/.." && pwd)"
build="$(cd "$1" && pwd)"
test ! -e "$2"
mkdir -p "$2/runmeta"
run="$(cd "$2" && pwd)"
cp -R "$pkg/authoring/model-agent" "$run/client"
export PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$run/client"
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDE_CODE_OAUTH_TOKEN PALE_JUDGE_ALL
harbor run -y -p "$build" -a pale_opus_agent:PaleOpusAgent -m claude-opus-5-5 \
  --max-retries 0 -k 1 --jobs-dir "$run/jobs" --job-name model-run > "$run/runmeta/harbor.log" 2>&1
