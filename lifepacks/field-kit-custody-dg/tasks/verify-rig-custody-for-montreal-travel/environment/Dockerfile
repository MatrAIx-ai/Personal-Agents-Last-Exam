# Container image for verify-rig-custody-for-montreal-travel.
# scripts/lifepack/to-harbor.cjs places pale/ and pale-task/ next to this file before building.
# node:22-bookworm-slim, pinned by digest for reproducible builds.
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git sudo \
 && rm -rf /var/lib/apt/lists/*

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/

ENV PALE_ROOT=/opt/pale \
    PALE_TASK_DIR=/opt/pale-task \
    PALE_STATE_DIR=/var/pale/state

RUN bash /opt/pale-task/install.sh

WORKDIR /workspace
