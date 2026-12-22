# Cornerpost Task-Data Example

This directory holds a copy of Cornerpost's smoke fixture (`seed.json`, `binding.json`, `policies.json`) that a Task author can replace with task-specific history, reviewers, businesses, and scenario events.

Load into a running Cornerpost instance with Infra MCP tools:

1. `env.validate_bundle` with `data`, `bundle`, `binding`, and `policies`
2. `env.load_seed` with `expected_version`, `virtual_now`, `request_id`, `data`, `binding`, `policies`, and `bundle`

For the full 2025–2026 evaluation dataset, use `apps/cornerpost/data/` (`seed.json`, `dataset.json`, `catalog.json`, `assets/`, `clock.json`) as demonstrated by `apps/cornerpost/scripts/load-query-check.cjs`.
