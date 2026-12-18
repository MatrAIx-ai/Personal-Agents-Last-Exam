# Replaceable task inputs

Copies of the package fixtures that a task author can edit and load through Infra's `env.load_seed` (seed, binding, policies). `../schedule.json` holds the eight-event scenario schedule in the order a task would apply them with `env.apply_event`; `../scenario.json` is the single event the public verifier applies. Regenerate the seed and the studio images with `node apps/cadence/scripts/generate-fixture.cjs`. The seed here is the member's city and the booking horizon only (about 360 classes); the linked Task #18 supplies its own seed in this shape.
