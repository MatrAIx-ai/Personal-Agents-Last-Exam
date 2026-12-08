FROM node:20-bookworm-slim@sha256:2cf067cfed83d5ea958367df9f966191a942351a2df77d6f0193e162b5febfc0
WORKDIR /workspace
COPY runtime/ runtime/
COPY apps/ apps/
COPY examples/ examples/
COPY apps.registry.json ./
COPY tasks/appointment-note-partial-plan-adoption/demo/ tasks/appointment-note-partial-plan-adoption/demo/
RUN chmod -R a+rX /workspace && mkdir /evidence && chown node:node /evidence
USER node
ENTRYPOINT ["node", "tasks/appointment-note-partial-plan-adoption/demo/run.cjs"]
CMD ["--output", "/evidence"]
