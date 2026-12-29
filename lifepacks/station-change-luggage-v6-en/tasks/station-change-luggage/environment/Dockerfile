FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
RUN apt-get update && apt-get install -y --no-install-recommends python3 sudo ca-certificates && rm -rf /var/lib/apt/lists/*
RUN groupadd pale && useradd -g pale -M -d /var/luggage -s /usr/sbin/nologin pale && useradd -m -s /bin/bash agent
COPY pale.tar /tmp/pale.tar
RUN mkdir /opt/pale && tar -xf /tmp/pale.tar -C /opt/pale && rm /tmp/pale.tar
COPY private/ /opt/luggage/
RUN mkdir -p /var/luggage /workspace /logs/agent && chown pale:pale /var/luggage && chmod 700 /var/luggage && chown agent:agent /workspace /logs/agent && chown -R root:pale /opt/luggage && chmod -R o-rwx /opt/luggage && chmod 750 /opt/luggage /opt/luggage/door && find /opt/luggage -type f -exec chmod 640 {} + && chmod 750 /opt/luggage/door
RUN printf '%s\n' '#!/bin/sh' 'exec sudo -n -u pale /opt/luggage/door "$@"' > /usr/local/bin/luggage && chmod 755 /usr/local/bin/luggage && printf '%s\n' 'agent ALL=(pale) NOPASSWD: /opt/luggage/door' 'Defaults:agent env_reset' > /etc/sudoers.d/luggage && chmod 440 /etc/sudoers.d/luggage
RUN runuser -u pale -- python3 -I /opt/luggage/service.py init
WORKDIR /workspace
