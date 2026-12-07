# The image holds the public runtime, the Notes App, this task's starting records, the screen-control skill and the
# wren helper stub. scripts/lifepack/to-harbor.cjs places two folders next to this file before the build:
#   pale/       runtime/, apps/, examples/apps/ and apps.registry.json from the repository checkout
#   pale-task/  the load payload for each App, the management scripts and install.sh
# interface/ is this package's agent skill and the failing helper (a scripted world condition, not game logic).
# node:22-bookworm-slim, pinned by digest so every build starts from the same image.
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

# Agent command-line tools are installed into the container by Harbor and need ca-certificates, curl and git.
# install.sh needs sudo: the agent's account reaches the Apps through one sudo rule.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git sudo \
 && rm -rf /var/lib/apt/lists/*

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
COPY interface/ /opt/interface/

ENV PALE_ROOT=/opt/pale \
    PALE_TASK_DIR=/opt/pale-task \
    PALE_STATE_DIR=/var/pale/state

# Create the accounts "pale" (owns the App state) and "agent" (the evaluated agent), close the state off
# from the agent, and load the starting records. Every rollout starts a new container from this state.
RUN bash /opt/pale-task/install.sh

# The skill is readable by every account; wren is executable by every account and writable by root only.
RUN install -d -m 755 /opt/agent-skills/screen-control \
 && install -m 644 /opt/interface/skills/screen-control/SKILL.md /opt/agent-skills/screen-control/SKILL.md \
 && install -m 755 /opt/interface/wren /usr/local/bin/wren \
 && rm -rf /opt/interface

WORKDIR /workspace
