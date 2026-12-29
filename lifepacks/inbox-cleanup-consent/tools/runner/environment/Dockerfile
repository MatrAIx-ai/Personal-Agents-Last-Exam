FROM pale-icc-world:0.3.3
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY instruction.md task.toml /task/
COPY context /task/context
COPY environment /task/environment
RUN /pale/docker/harbor-task.sh /task
RUN install -m 0755 /task/environment/do-nothing /usr/local/bin/consent-do-nothing
