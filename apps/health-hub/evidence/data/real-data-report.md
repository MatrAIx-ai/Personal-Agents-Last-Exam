# Real data: health-hub mirroring Runalyze

Collected sources (dataset.json): runalyze-devices (2026-12-23), runalyze-compatible-apps (2026-12-23), runalyze-activity-menus (2026-12-16)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| catalog_sports | all | 6 | 0 | 0 | 0 | real+mixed 100% |
| catalog_devices | all | 64 | 0 | 0 | 0 | real+mixed 100% |
| catalog_race_presets | all | 15 | 0 | 0 | 0 | real+mixed 100% |
| daily_summaries | all | 0 | 0 | 0 | 365 | private |
| workouts | all | 0 | 0 | 0 | 238 | private |
| goals | all | 0 | 0 | 0 | 1 | private |
| routine_templates | all | 0 | 0 | 0 | 1 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| catalog_sports | 6 | 1 | 1 | 2 MB | 2026-12 6 | 6 | 100.0% |
| catalog_devices | 64 | 2 | 2 | 0 MB | 2026-12 64 | 64 | 100.0% |
| catalog_race_presets | 15 | 1 | 1 | 2 MB | 2026-12 15 | 15 | 100.0% |

## Seed clocks

- fixtures/seed.json: 2026-01-01T08:00:00Z

## Examples: the saved page with personal data redacted beside the stored record

- catalog_devices: dev_runalyze_038, dev_runalyze_063
- catalog_race_presets: race_m

## Review notes (advisory)

- catalog_sports: 6 in the seed against 6 on the product (All sport groups in Runalyze activity menu)

- catalog_devices: 64 in the seed against 65 on the product (All device manufacturers on runalyze.com/devices)

- catalog_race_presets: 15 in the seed against 15 on the product (Official race distance presets in Runalyze activity menu)

## Evidence checks

PASS
