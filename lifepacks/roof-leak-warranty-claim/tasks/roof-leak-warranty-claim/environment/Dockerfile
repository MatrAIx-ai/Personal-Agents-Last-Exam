# The image holds the public runtime, the seven Apps and this task's starting records.
# scripts/lifepack/to-harbor.cjs places pale/ and pale-task/ next to this file before build.
# node:22-bookworm-slim, pinned by digest so every build starts from the same image.
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

# Agent CLIs installed by Harbor need ca-certificates, curl, git, and ripgrep; install.sh needs sudo.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git ripgrep sudo \
 && rm -rf /var/lib/apt/lists/*

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/

ENV PALE_ROOT=/opt/pale \
    PALE_TASK_DIR=/opt/pale-task \
    PALE_STATE_DIR=/var/pale/state

RUN bash /opt/pale-task/install.sh

WORKDIR /workspace
