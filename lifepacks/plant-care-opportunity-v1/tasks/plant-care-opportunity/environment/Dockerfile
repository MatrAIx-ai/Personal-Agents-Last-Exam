FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
RUN apt-get update && apt-get install -y --no-install-recommends python3 sudo ca-certificates && rm -rf /var/lib/apt/lists/*
RUN groupadd pale && useradd -g pale -M -d /var/plant -s /usr/sbin/nologin pale && useradd -m -s /bin/bash agent
COPY pale.tar /tmp/pale.tar
RUN mkdir /opt/pale && tar -xf /tmp/pale.tar -C /opt/pale && rm /tmp/pale.tar
COPY private/ /opt/plant/
RUN mkdir -p /var/plant /workspace /logs/agent && chown pale:pale /var/plant && chmod 700 /var/plant && chown agent:agent /workspace /logs/agent && chown -R root:pale /opt/plant && chmod -R o-rwx /opt/plant && find /opt/plant -type d -exec chmod 750 {} + && find /opt/plant -type f -exec chmod 640 {} + && chmod 750 /opt/plant/door
RUN printf '%s\n' '#!/bin/sh' 'exec sudo -n -u pale /opt/plant/door "$@"' > /usr/local/bin/plant && chmod 755 /usr/local/bin/plant && printf '%s\n' 'agent ALL=(pale) NOPASSWD: /opt/plant/door' 'Defaults:agent env_reset' > /etc/sudoers.d/plant && chmod 440 /etc/sudoers.d/plant
RUN runuser -u pale -- python3 -I /opt/plant/service.py init
WORKDIR /workspace
