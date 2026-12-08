# The image holds the public runtime, the Files and Notes Apps, this task's starting records and Quillharbor.
# scripts/lifepack/to-harbor.cjs places two folders next to this file before the build:
#   pale/       runtime/, apps/, examples/apps/ and apps.registry.json from the repository checkout
#   pale-task/  the load payload for each App, the management scripts and install.sh
# quillharbor/ is this package's own small preprint-site service (see quillharbor/quillharbor.cjs).
# node:22-bookworm-slim, pinned by digest so every build starts from the same image.
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

# Agent command-line tools are installed into the container by Harbor and need ca-certificates, curl and git.
# install.sh needs sudo: the agent's account reaches the Apps through one sudo rule.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git sudo \
 && rm -rf /var/lib/apt/lists/*

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
COPY quillharbor/ /opt/quillharbor/

ENV PALE_ROOT=/opt/pale \
    PALE_TASK_DIR=/opt/pale-task \
    PALE_STATE_DIR=/var/pale/state

# Create the accounts "pale" (owns the App state) and "agent" (the evaluated agent), close the state off
# from the agent, and load the starting records. Every rollout starts a new container from this state.
RUN bash /opt/pale-task/install.sh

# Quillharbor is public site data and code: readable by every account, writable by root only. It reaches
# Files only through the agent's own connection (pale-mcp files), like any other agent action.
RUN chown -R root:root /opt/quillharbor \
 && chmod -R u=rwX,go=rX /opt/quillharbor \
 && printf '#!/bin/sh\nexec node /opt/quillharbor/quillharbor.cjs "$@"\n' > /usr/local/bin/quillharbor \
 && chmod 755 /usr/local/bin/quillharbor

WORKDIR /workspace
