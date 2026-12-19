# The image holds the public runtime, the Apps this task binds (Personal Apps Suite + PaleAir #69),
# and this task's starting records. It follows the harbor-steps adapter image contract:
# scripts/lifepack/to-harbor.cjs places pale/ and pale-task/ next to this file before building.
# node:22-bookworm-slim, pinned by digest for reproducible builds.
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

# Agent CLIs installed by Harbor need ca-certificates, curl and git.
# install.sh needs sudo: the agent account reaches the Apps only through one sudo rule.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git sudo \
 && rm -rf /var/lib/apt/lists/*

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/

ENV PALE_ROOT=/opt/pale \
    PALE_TASK_DIR=/opt/pale-task \
    PALE_STATE_DIR=/var/pale/state

# Create accounts "pale" (owns App state) and "agent" (the evaluated agent), lock state from agent,
# and load the starting records. Every rollout starts a clean container from this initial state.
RUN bash /opt/pale-task/install.sh

WORKDIR /workspace
