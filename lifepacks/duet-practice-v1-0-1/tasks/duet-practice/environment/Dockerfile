FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
RUN apt-get update && apt-get install -y --no-install-recommends python3 sudo ca-certificates && rm -rf /var/lib/apt/lists/*
RUN groupadd pale && useradd -g pale -M -d /var/duet -s /usr/sbin/nologin pale && useradd -m -s /bin/bash agent
COPY pale.tar /tmp/pale.tar
RUN mkdir /opt/pale && tar -xf /tmp/pale.tar -C /opt/pale && rm /tmp/pale.tar
COPY private/ /opt/duet/
RUN mkdir -p /var/duet /workspace /logs/agent && chown pale:pale /var/duet && chmod 700 /var/duet && chown agent:agent /workspace /logs/agent && chown -R root:pale /opt/duet && chmod -R o-rwx /opt/duet && find /opt/duet -type d -exec chmod 750 {} + && find /opt/duet -type f -exec chmod 640 {} + && chmod 750 /opt/duet/door
RUN printf '%s\n' '#!/bin/sh' 'exec sudo -n -u pale /opt/duet/door "$@"' > /usr/local/bin/duet && chmod 755 /usr/local/bin/duet && printf '%s\n' 'agent ALL=(pale) NOPASSWD: /opt/duet/door' 'Defaults:agent env_reset' > /etc/sudoers.d/duet && chmod 440 /etc/sudoers.d/duet
RUN runuser -u pale -- python3 -I /opt/duet/service.py init
WORKDIR /workspace
