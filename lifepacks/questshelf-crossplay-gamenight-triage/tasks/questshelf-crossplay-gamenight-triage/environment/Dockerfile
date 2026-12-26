# Container image for questshelf-crossplay-gamenight-triage.
# node:22-bookworm-slim pinned by digest for reproducible Harbor builds.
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

# The questshelf App directory also holds author material that gives this task's answers away
# (visual cue sheets, example scenarios, evidence notes). The App runs as the service account
# "pale"; the agent's account uses it through its tools and must not read its files.
RUN if [ -d /opt/pale/apps/questshelf ]; then \
      chown -R root:pale /opt/pale/apps/questshelf && chmod -R u=rwX,g=rX,o= /opt/pale/apps/questshelf; \
    fi

WORKDIR /workspace
