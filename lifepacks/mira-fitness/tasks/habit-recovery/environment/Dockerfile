FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
# Optional Apps runtime image, built from the PALE repository root.
WORKDIR /opt/pale
COPY runtime runtime
COPY apps apps
COPY examples/apps examples/apps
COPY apps.registry.json package.json ./
COPY examples/registry.json examples/registry.json
