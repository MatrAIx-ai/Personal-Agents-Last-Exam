FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
RUN apt-get update && apt-get install -y --no-install-recommends sudo ca-certificates && rm -rf /var/lib/apt/lists/*
COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
RUN /opt/pale-task/install.sh
