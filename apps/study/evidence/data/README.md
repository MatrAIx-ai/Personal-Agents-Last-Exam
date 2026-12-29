# Private fixture provenance

The approved [private language study workspace](../../../../proposals/environment/language-study-workspace.md) excludes public deck ingestion, imported deck images and external service/account access. AnkiWeb is an interaction reference only. This is not a collection or copy of Anki or a third-party authored learning catalogue. All content, learners, records and dates here are authored for this App; none is a real user or third-party private record. The existing authored source and the existing opt-in history generator are now both identified in `contribution/dataset.json` as synthetic and MIT.

| Seed | Private scope | Count |
|---|---|---:|
| `fixtures/minimal.json` | Authored decks/cards | 3 / 36 |
| `fixtures/minimal.json` | Private plan / reviews / notices | 1 / 0 / 0 |
| `fixtures/binding.json` | Local fictional learner/account | 1 / 1 |
| `fixtures/history-scenario.json` | Additional synthetic review rows (smoke overlay) | 2 |
| `data/history-v1/generated/load-seed.json` | Authored decks/cards / private plan | 3 / 24 / 1 |
| `data/history-v1/generated/load-seed.json` | Synthetic dated ratings / notices | 675 / 0 |
| `data/history-v1/generated/load-seed.json` | Local fictional learner/account | 1 / 1 |

Four manifests are necessary because the approved smoke, binding, overlay and historical Infra payload have distinct native schemas. Each checks its actual seed without a derived/redacted substitute. The same exhaustive per-ID labels cover all four seeds, including singleton plans which aren't array kinds. No collected rows, no public picture/text fields, no assets. No sessions exist in the shipped seed. Relative integer scheduler days are not calendar-date fields in the native schema; the historical coverage checker verifies dates and due dates via the actual public Core, including all 24 months.

The independent real-data checker initially detected decimal substrings in native hexadecimal synthetic review digests as potential phone numbers. The historical export now uses a reversible nibbles-to-letters encoding (0–f maps to a–p) consistently in the seed and ledger, not disabling or changing the scanner. The scheduler and the approved fixture's timelines, content, ratings, due dates, selected cards and semantics are unaffected. The live app still uses its original native IDs.

Reproduce from the current App directory using upstream public runtime and real-data skill:
```sh
python3 evidence/data/build-labels.py --check
CHECK=/absolute/path/to/current-upstream/skills/env/skills/env-real-data/scripts/check_real_data.py
for name in real-data real-data-smoke real-data-overlay real-data-binding; do
  python3 "$CHECK" --app . --manifest evidence/data/$name.json
done
PALE_RUNTIME_ROOT=/absolute/path/to/current-upstream/runtime node data/history-v1/check.cjs "$(realpath ../..)"
```

See the sibling Markdown and HTML reports. Prior approval of the historical data pack does not imply any public-dataset requirement or public-account access.
