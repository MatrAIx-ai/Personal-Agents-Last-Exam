#!/bin/bash
# One fresh three-session model run with the host-side agent and the review-waiting verifier.
# Usage: PALE_ANTHROPIC_ENV_FILE=/path/to/key.env authoring/run-model.sh BUILD_DIR NEW_RUN_DIR
# The run directory receives jobs/, review/ and runmeta/. A reviewer places decisions.json
# next to review/<packet-sha256>/review-packet.json before the verifier's wait ends.
set -eu
: "${PALE_ANTHROPIC_ENV_FILE:?set PALE_ANTHROPIC_ENV_FILE to a host file holding ANTHROPIC_API_KEY}"
pkg="$(cd "$(dirname "$0")/.." && pwd)"
build="$(cd "$1" && pwd)"
test ! -e "$2"
mkdir -p "$2/runmeta" "$2/review"
run="$(cd "$2" && pwd)"
cp -R "$pkg/authoring/model-agent" "$run/client"
export PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$run/client:$pkg/authoring"
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDE_CODE_OAUTH_TOKEN
harbor run -p "$build" -a pale_opus_agent:PaleOpusAgent -m claude-opus-5-5 \
  --verifier harbor_review:AddressProofReview --verifier-kwarg "review_dir=$run/review" --verifier-kwarg wait_seconds=2400 \
  --max-retries 0 -k 1 --jobs-dir "$run/jobs" --job-name model-run > "$run/runmeta/harbor.log" 2>&1
