FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git sudo python3 && rm -rf /var/lib/apt/lists/*
COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
COPY proof-desk.cjs /usr/local/bin/proof-desk
ENV PALE_ROOT=/opt/pale PALE_TASK_DIR=/opt/pale-task PALE_STATE_DIR=/var/pale/state
RUN chmod +x /usr/local/bin/proof-desk && bash /opt/pale-task/install.sh
WORKDIR /workspace
