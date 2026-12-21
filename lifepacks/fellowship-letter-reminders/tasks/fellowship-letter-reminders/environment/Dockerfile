# The image holds the public runtime, the Apps and this task's starting records.
# scripts/lifepack/to-harbor.cjs places two folders next to this file before the build:
#   pale/       runtime/, apps/, examples/apps/ and apps.registry.json from the repository checkout
#   pale-task/  the load payload for each App, the management scripts and install.sh
# node:22-bookworm-slim, pinned by digest (the same base as the adapter's example).
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

# Agent command-line tools need ca-certificates, curl and git; install.sh needs sudo.
# python3 runs this task's verifier (tests/test_outcomes.py) in the verifier's own container, built from this image.
# The Anthropic Python SDK (pinned) serves the LLM judge (tests/llm_judge.py, PALE_JUDGE=command); the verifier reads
# ANTHROPIC_API_KEY only from its own environment (harbor run --ve). Nothing in the image holds a key.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git sudo python3 python3-pip \
 && rm -rf /var/lib/apt/lists/* \
 && python3 -m pip install --no-cache-dir --break-system-packages anthropic==2.16.0

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/

ENV PALE_ROOT=/opt/pale \
    PALE_TASK_DIR=/opt/pale-task \
    PALE_STATE_DIR=/var/pale/state

# Create the accounts "pale" (owns the App state) and "agent" (the evaluated agent) and load the starting records.
RUN bash /opt/pale-task/install.sh

WORKDIR /workspace
