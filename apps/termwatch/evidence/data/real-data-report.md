# Real data: termwatch mirroring Wikidata

Collected sources (dataset.json): wd-places (2026-12-28), wd-terms (2026-12-28)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| items | all | 24 | 0 | 0 | 0 | real+mixed 100% |
| revisions | 2025-01 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-02 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-03 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-04 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-05 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-06 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-07 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-08 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-09 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-10 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-11 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2025-12 | 0 | 7 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-01 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-02 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-03 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-04 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-05 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-06 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-07 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-08 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-09 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-10 | 0 | 15 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-11 | 0 | 16 | 0 | 0 | real+mixed+filled 100% |
| revisions | 2026-12 | 0 | 16 | 0 | 0 | real+mixed 100% |
| patrols | all | 0 | 0 | 0 | 99 | private |
| watches | all | 0 | 0 | 0 | 23 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| items | 24 | 1 | 1 | 0 MB | 2026-12 24 | 24 | 100.0% |
| revisions | 385 | 385 | 385 | 0 MB | 2025-01 17, 2025-02 17, 2025-03 17, 2025-04 17, 2025-05 14, 2025-06 17, 2025-07 14, 2025-08 15, 2025-09 16, 2025-10 17, 2025-11 17, 2025-12 7, 2026-01 16, 2026-02 16, 2026-03 16, 2026-04 17, 2026-05 17, 2026-06 17, 2026-07 17, 2026-08 17, 2026-09 16, 2026-10 17, 2026-11 17, 2026-12 17 | 360 | 93.5% |

## Seed clocks

- fixtures/evaluation.json: 2026-12-31T23:59:59Z

## Examples: the saved page with personal data redacted beside the stored record

- revisions: 2519810438, 2549221915, 2453951719

## Review notes (advisory)

- items: 24 in the seed against 24 on the product (wbgetentities, 24 specified QIDs with English labels)

- revisions: 360 in the seed against 1015 on the product (Single-term metadata candidates on these 24 items, 2025-01-01 to 2026-12-28 00:00 UTC, before checking parent diffs)

- revisions: filter language has values with fewer than 5 records: {'ks': 4, 'id': 2, 'sl': 1, 'tok': 4, 'kcg': 2, 'lb': 4, 'ha': 1, 'lt': 2, 'pl': 1, 'la': 1, 'it': 2, 'grc': 1, 'te': 2, 'cv': 1, 'be-tarask': 1, 'ba': 3, 'chr': 1, 'zh-hk': 1, 'bug': 2, 'ur': 1, 'din': 1, 'sr-ec': 1, 'sms': 3, 'eu': 1, 'kaa': 4, 'pap': 2, 'ml': 1, 'se': 1, 'smn': 3, 'acm': 1, 'bjn': 1, 'zu': 4, 'pt-br': 3, 'pt': 2, 'nah': 4, 'wal': 2, 'ne': 3, 'kk': 3, 'bs': 1, 'cy': 2, 'gn': 1, 'nn': 1, 'ko-kp': 1, 'az': 2, 'tly': 4, 'jv': 3, 'zh-hant': 1, 'vo': 1, 'gsw': 2, 'iba': 1, 'xh': 1, 'skr': 1, 'ast': 1, 'scn': 1, 'bbc': 1, 'sco': 3, 'mk': 3, 'ia': 1, 'frr': 2, 'ko': 2, 'zh-hans': 1, 'sw': 1, 'no': 1, 'min': 1, 'ky': 1, 'ja': 1, 'olo': 1, 'bcl': 1, 'gd': 1, 'co': 2, 'tum': 1, 'rw': 3, 'kai': 1, 'ab': 1, 'sd': 1, 'sh': 2, 'knc': 1, 'bn': 1, 'be': 1, 'fur': 2, 'en-us': 1, 'dga': 1, 'ksh': 2, 'zh-tw': 1, 'ar': 1, 'lzz': 1, 'ka': 1, 'lg': 1, 'mi': 3, 'to': 1, 'kea': 2, 'nv': 3, 'ami': 1, 'yua': 1, 'ug': 1, 'wls': 3}

## Evidence checks

PASS
