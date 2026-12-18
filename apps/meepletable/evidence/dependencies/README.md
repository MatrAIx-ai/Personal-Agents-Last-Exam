# Dependencies

Mail 1.3.0 pinned in app.json and contribution.json. Wire messages verified
in unit tests/example. Real Mail MCP delivery demo run in this checkout:
`node apps/meepletable/examples/mail-demo.cjs` PASS — Mail readback subject
"MeepleTable game held", duplicate publish returns `duplicate: true`.
The evidence host (`scripts/evidence-host.cjs`) assembles MeepleTable + Mail,
loads the full `cafe-001` seed via `env.load_seed`, and starts the shared
Web Host for the GUI sweep and layout measurement.
