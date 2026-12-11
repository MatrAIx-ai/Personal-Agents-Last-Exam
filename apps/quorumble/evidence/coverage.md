# Data coverage: Quorumble

Window **2025-01-01 to 2026-12-31**, time zone `America/Chicago`. Reproduce from `apps/quorumble`: `node scripts/coverage-report.cjs` (rewrites this file and `coverage.json`).

Overall: **passed** (no seed activity after its clock, no staged event before it or out of order, every dataset count inside its range).

Global deduplicated distinct dates in the window over the evaluation dataset (the default seed with its staged schedule, the slices, the timeline and the transcripts kept in source data): **659** (2025-01-02 to 2026-12-28). Reported apart: the smoke fixture, 37 distinct dates (2025-10-06 to 2026-12-14); the anchors' dated facts (IANA transitions, OPM holidays), 30 distinct dates (2025-01-01 to 2026-12-25); every source together, 661 distinct dates (2025-01-01 to 2026-12-28).

Each dated field is normalized to a calendar date in America/Chicago. An entry is placed in the month of its authoritative date. Columns: scheduled (bookings by start: single meetings and occurrences, cancelled ones as their own types; they may follow the clock), activity (held meetings by actual_start, segments by join, chat lines by at, recordings by recording_start, transcripts and summaries by ready_at, shares by shared_at, accesses by at, received shares by received_at, invitee and summary emails by sent_at, trash by trashed_at, deletions by deleted_at, refused joins and never-started records by at; none may follow the clock), staged (the events of the staged schedule by at, after the clock). The after-clock check also covers meeting and occurrence change times and every App history entry. Distinct dates count every dated field an entry carries: its authoritative date, plus actual_end (held meetings), leave (segments), processed_at (recordings) and revoked_at (received shares); months use the authoritative date only. Partition: a record named in data/partitions.json is mixed (one field sourced from an anchor); everything else in a seed is synthetic; the anchors are real and reported as source data. Sparse and empty months are reported as they are.

## Dataset counts against their ranges

Each range is the proposal's (§4 Synthetic data) unless it is marked a package choice, with its reason; the default seed at its clock, transcripts split between the seed and source data (recomputed from the committed files).

| Count | Value | Range | Range from | Inside | Note |
| --- | ---: | --- | --- | --- | --- |
| people | 42 | 40-50 | proposal §4 | yes |  |
| licensed_members | 9 | 9-9 | proposal §4 | yes |  |
| hosted_series | 9 | 8-10 | proposal §4 | yes | as explicit occurrences |
| single_meetings | 192 | 150-200 | proposal §4 | yes | hosted 169, invited 23 |
| hosted_single_meetings | 169 | 150-200 | proposal §4 | yes | the same range when only her own single meetings count |
| single_meetings_ahead | 29 | 25-40 | proposal §4 | yes | start after the clock; hosted 27 |
| course_terms | 3 | 3-3 | proposal §4 | yes |  |
| invited_client_meetings | 23 | 20-30 | proposal §4 | yes |  |
| partners_series_as_alternative_host | 2 | 1-2 | package choice: the proposal names monthly partners' meetings as alternative host without a count; one series per year of the window | yes |  |
| previous_meetings | 429 | 380-450 | proposal §4 | yes | hosted 367, attended 62 |
| segments | 1925 | 1800-2600 | proposal §4 | yes |  |
| chat_lines | 911 | 900-1300 | proposal §4 | yes |  |
| refused_joins | 48 | 40-60 | proposal §4 | yes |  |
| never_started | 13 | 10-20 | proposal §4 | yes |  |
| recordings | 156 | 150-190 | proposal §4 | yes |  |
| recordings_available | 46 | 40-55 | proposal §4 | yes |  |
| recordings_trash | 6 | 4-8 | proposal §4 | yes |  |
| recordings_failed | 5 | 3-6 | proposal §4 | yes | processing_error 3, storage_full 2 |
| recordings_deleted | 99 | 0-190 | package choice: the proposal gives the rest (auto-deleted metadata) no range of its own; it is bounded by the 150-190 recordings | yes | the rest: auto-deleted metadata (98) and purged (1) |
| recordings_exempt_from_2025 | 4 | 3-5 | proposal §4 | yes |  |
| transcripts_in_seed | 48 | 45-60 | proposal §4 | yes | her recordings with cues at the clock |
| transcripts_in_source_data | 97 | 90-120 | proposal §4 | yes | her recordings deleted by the clock; text in data/text by brief ID |
| transcript_words_low | 316668 | 250000-350000 | proposal §4 | yes | sum of the briefs' lower word bounds, seed and source transcripts |
| transcript_words_high | 341265 | 250000-350000 | proposal §4 | yes | sum of the briefs' upper word bounds; drafted text lies between the two sums |
| summaries | 116 | 110-150 | proposal §4 | yes |  |
| summaries_with_discrepancy | 16 | 12-17 | proposal §4 | yes | 10-15% of summaries; 14 observable at the clock (the cue is in an available recording's transcript, read through recordings.transcript.get), 2 in source data only (the cue's recording is deleted or in trash by the clock) |
| summaries_with_observable_discrepancy | 14 | 12-16 | review round A (M5): at least 10% of summaries, within the labelled 10-15% | yes | labels whose cue recordings.transcript.get reads at the clock |
| shares | 30 | 25-40 | proposal §4 | yes | recordings she ever shared (shared_at kept after deletion) |
| accesses | 76 | 60-120 | proposal §4 | yes |  |
| received_shares | 38 | 35-50 | proposal §4 | yes |  |
| received_shares_with_cues | 8 | 0-10 | package choice: cues travel only with a visible transcript, and at most 10 received shares carry them to keep the default seed under 4,000,000 bytes | yes |  |
| invitee_emails | 744 | 500-800 | proposal §4 | yes |  |
| history_entries | 2579 | 2500-4000 | proposal §4 | yes | App history entries (history lists) |

## Minimal smoke fixture

Scope: smoke fixture only (fixtures/minimal.json at fixtures/clock.json), not the evaluation dataset. Seed `fixtures/minimal.json` (SHA-256 `676d8afe3b9d49d41954bd6cdfa1ae2ced2c21ee97d1c62d6f905971eaa2cb84`, 86210 bytes), clock `2026-11-18T09:00:00-08:00`, no staged schedule.

- Seed records (as loaded by Core): 46; dated entries: 98 (scheduled 28, activity 70, staged 0); real 0, mixed 0, synthetic 98.
- Distinct dates in the window: **37** (scheduled 26, activity 22, staged 0).
- Earliest 2025-10-06, latest 2026-12-14; scheduled 2025-10-06 to 2026-12-14; activity 2025-10-06 to 2026-11-17; staged - to -. Out of window: 1. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none; out of at order: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| meeting_hosted | scheduled | synthetic | 7 | 7 | 2025-10-06 | 2026-12-03 | 1 | 0 |
| occurrence_hosted | scheduled | synthetic | 13 | 13 | 2026-10-18 | 2026-12-14 | 6 | 0 |
| occurrence_invited | scheduled | synthetic | 8 | 7 | 2026-11-05 | 2026-12-08 | 5 | 1 |
| access_attempt | activity | synthetic | 2 | 2 | 2026-08-04 | 2026-08-06 | 0 | 0 |
| chat_line | activity | synthetic | 3 | 1 | 2026-11-16 | 2026-11-16 | 0 | 0 |
| deleted | activity | synthetic | 1 | 1 | 2026-10-18 | 2026-10-18 | 0 | 0 |
| held_attended | activity | synthetic | 1 | 1 | 2026-11-17 | 2026-11-17 | 0 | 0 |
| held_hosted | activity | synthetic | 7 | 7 | 2025-10-06 | 2026-11-16 | 0 | 0 |
| invitee_email | activity | synthetic | 9 | 5 | 2026-07-20 | 2026-11-12 | 0 | 0 |
| never_started | activity | synthetic | 1 | 1 | 2026-11-08 | 2026-11-08 | 0 | 0 |
| received_share | activity | synthetic | 2 | 2 | 2026-11-11 | 2026-11-13 | 0 | 0 |
| recording | activity | synthetic | 7 | 7 | 2025-10-06 | 2026-11-16 | 0 | 0 |
| refused_join | activity | synthetic | 2 | 2 | 2026-07-29 | 2026-11-16 | 0 | 0 |
| segment | activity | synthetic | 23 | 8 | 2025-10-06 | 2026-11-17 | 0 | 0 |
| share | activity | synthetic | 1 | 1 | 2026-08-03 | 2026-08-03 | 0 | 0 |
| summary | activity | synthetic | 1 | 1 | 2026-11-16 | 2026-11-16 | 0 | 0 |
| summary_email | activity | synthetic | 3 | 1 | 2026-11-16 | 2026-11-16 | 0 | 0 |
| transcript | activity | synthetic | 5 | 5 | 2025-10-06 | 2026-11-16 | 0 | 0 |
| trashed | activity | synthetic | 2 | 2 | 2026-09-18 | 2026-11-06 | 0 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 1 | 7 | 0 | 0 | 0 | 8 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 1 | 5 | 0 | 0 | 0 | 6 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 2 | 14 | 0 | 0 | 0 | 16 |
| 2026-08 | 0 | 3 | 0 | 0 | 0 | 3 |
| 2026-09 | 1 | 6 | 0 | 0 | 0 | 7 |
| 2026-10 | 3 | 5 | 0 | 0 | 0 | 8 |
| 2026-11 | 13 | 30 | 0 | 0 | 0 | 43 |
| 2026-12 | 6 | 0 | 0 | 0 | 0 | 6 |

Gaps: months without activity: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-06, 2026-12; months without scheduled meetings: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-06, 2026-08; months without any record: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-06. Longest run of days without activity: 225 (2025-10-07 to 2026-05-19). Days between the last activity date and the clock date: 1.

## Default seed

Scope: evaluation dataset: the default seed and its staged December schedule. Seed `data/default-seed.json` (SHA-256 `0f2876db5601a5bd193191ff90e221977eb85eeb19bc8f180ae502db113b81c7`, 3911998 bytes), clock `2026-11-30T08:30:00-06:00`, staged schedule `data/staged-schedule.json` (SHA-256 `c57b9a960701e8021b47dfd82c34b135f84796c494591110b6997da147390ffa`, 115 events).

- Seed records (as loaded by Core): 1876; dated entries: 5585 (scheduled 585, activity 4885, staged 115); real 0, mixed 102, synthetic 5483.
- Distinct dates in the window: **584** (scheduled 424, activity 539, staged 20).
- Earliest 2025-01-02, latest 2026-12-28; scheduled 2025-01-06 to 2026-12-28; activity 2025-01-02 to 2026-11-30; staged 2026-11-30 to 2026-12-27. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none; out of at order: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| meeting_hosted | scheduled | synthetic | 158 | 126 | 2025-01-10 | 2026-12-24 | 26 | 0 |
| meeting_hosted_cancelled | scheduled | synthetic | 11 | 11 | 2025-05-02 | 2026-12-10 | 1 | 0 |
| meeting_invited | scheduled | synthetic | 23 | 22 | 2025-03-20 | 2026-12-10 | 2 | 0 |
| occurrence_hosted | scheduled | mixed | 5 | 5 | 2025-10-26 | 2026-10-25 | 0 | 0 |
| occurrence_hosted | scheduled | synthetic | 307 | 300 | 2025-01-06 | 2026-12-27 | 13 | 0 |
| occurrence_hosted_cancelled | scheduled | mixed | 14 | 13 | 2025-01-20 | 2026-10-12 | 0 | 0 |
| occurrence_hosted_cancelled | scheduled | synthetic | 3 | 3 | 2025-12-26 | 2026-12-28 | 1 | 0 |
| occurrence_invited | scheduled | synthetic | 64 | 64 | 2025-01-09 | 2026-12-08 | 3 | 0 |
| access_attempt | activity | synthetic | 76 | 71 | 2025-01-16 | 2026-11-22 | 0 | 0 |
| chat_line | activity | synthetic | 911 | 215 | 2025-01-06 | 2026-11-27 | 0 | 0 |
| deleted | activity | synthetic | 99 | 88 | 2025-06-10 | 2026-11-22 | 0 | 0 |
| held_attended | activity | synthetic | 62 | 58 | 2025-01-09 | 2026-11-24 | 0 | 0 |
| held_hosted | activity | mixed | 4 | 4 | 2025-10-26 | 2026-10-25 | 0 | 0 |
| held_hosted | activity | synthetic | 363 | 297 | 2025-01-06 | 2026-11-29 | 0 | 0 |
| invitee_email | activity | mixed | 60 | 14 | 2025-01-12 | 2026-10-03 | 0 | 0 |
| invitee_email | activity | synthetic | 684 | 189 | 2025-01-02 | 2026-11-30 | 0 | 0 |
| never_started | activity | synthetic | 13 | 12 | 2025-02-11 | 2026-11-08 | 0 | 0 |
| received_share | activity | synthetic | 38 | 42 | 2025-01-16 | 2026-11-18 | 0 | 0 |
| recording | activity | synthetic | 156 | 133 | 2025-01-10 | 2026-11-27 | 0 | 0 |
| refused_join | activity | synthetic | 48 | 44 | 2025-01-14 | 2026-11-16 | 0 | 0 |
| segment | activity | mixed | 19 | 4 | 2025-10-26 | 2026-10-25 | 0 | 0 |
| segment | activity | synthetic | 1906 | 320 | 2025-01-06 | 2026-11-29 | 0 | 0 |
| share | activity | synthetic | 30 | 30 | 2025-01-12 | 2026-11-13 | 0 | 0 |
| summary | activity | synthetic | 116 | 102 | 2025-01-10 | 2026-11-27 | 0 | 0 |
| summary_email | activity | synthetic | 50 | 14 | 2025-05-05 | 2026-11-23 | 0 | 0 |
| transcript | activity | synthetic | 145 | 126 | 2025-01-10 | 2026-11-27 | 0 | 0 |
| trashed | activity | synthetic | 105 | 93 | 2025-05-11 | 2026-11-27 | 0 | 0 |
| event:meeting.changed_by_host:cancelled | staged | synthetic | 1 | 1 | 2026-12-01 | 2026-12-01 | 1 | 0 |
| event:meeting.held | staged | synthetic | 38 | 20 | 2026-11-30 | 2026-12-27 | 38 | 0 |
| event:recording.processed:available | staged | synthetic | 23 | 15 | 2026-11-30 | 2026-12-24 | 23 | 0 |
| event:summary.ready | staged | synthetic | 31 | 16 | 2026-11-30 | 2026-12-24 | 31 | 0 |
| event:transcript.ready | staged | synthetic | 22 | 15 | 2026-11-30 | 2026-12-24 | 22 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 16 | 191 | 0 | 0 | 6 | 201 |
| 2025-02 | 17 | 105 | 0 | 0 | 6 | 116 |
| 2025-03 | 22 | 154 | 0 | 0 | 0 | 176 |
| 2025-04 | 18 | 157 | 0 | 0 | 0 | 175 |
| 2025-05 | 18 | 147 | 0 | 0 | 6 | 159 |
| 2025-06 | 17 | 170 | 0 | 0 | 0 | 187 |
| 2025-07 | 17 | 162 | 0 | 0 | 0 | 179 |
| 2025-08 | 15 | 164 | 0 | 0 | 5 | 174 |
| 2025-09 | 29 | 225 | 0 | 0 | 1 | 253 |
| 2025-10 | 31 | 244 | 0 | 0 | 18 | 257 |
| 2025-11 | 29 | 201 | 0 | 0 | 6 | 224 |
| 2025-12 | 24 | 220 | 0 | 0 | 4 | 240 |
| 2026-01 | 24 | 225 | 0 | 0 | 6 | 243 |
| 2026-02 | 24 | 228 | 0 | 0 | 6 | 246 |
| 2026-03 | 25 | 207 | 0 | 0 | 13 | 219 |
| 2026-04 | 23 | 195 | 0 | 0 | 0 | 218 |
| 2026-05 | 25 | 226 | 0 | 0 | 6 | 245 |
| 2026-06 | 23 | 216 | 0 | 0 | 0 | 239 |
| 2026-07 | 25 | 179 | 0 | 0 | 0 | 204 |
| 2026-08 | 26 | 270 | 0 | 0 | 5 | 291 |
| 2026-09 | 30 | 297 | 0 | 0 | 1 | 326 |
| 2026-10 | 32 | 311 | 0 | 0 | 13 | 330 |
| 2026-11 | 31 | 391 | 5 | 0 | 0 | 427 |
| 2026-12 | 44 | 0 | 110 | 0 | 0 | 154 |

Gaps: months without activity: 2026-12; months without scheduled meetings: none; months without any record: none. Longest run of days without activity: 5 (2025-05-06 to 2025-05-10). Days between the last activity date and the clock date: 0.

## Slice at 2026-01-15T08:30:00-06:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2026-01-15T08:30:00-06:00, cut in memory from data/timeline.json). Seed `data/timeline.json cut at 2026-01-15T08:30:00-06:00 (in memory, not committed)` (SHA-256 `0f778070594323ca1e7298c6745b147a19684c0f15b0ea36bb02199977d4ad8a`, 1987279 bytes), clock `2026-01-15T08:30:00-06:00`, no staged schedule.

- Seed records (as loaded by Core): 837; dated entries: 2680 (scheduled 439, activity 2241, staged 0); real 0, mixed 66, synthetic 2614.
- Distinct dates in the window: **455** (scheduled 360, activity 271, staged 0).
- Earliest 2025-01-02, latest 2026-12-28; scheduled 2025-01-06 to 2026-12-28; activity 2025-01-02 to 2026-01-14; staged - to -. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none; out of at order: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| meeting_hosted | scheduled | synthetic | 68 | 56 | 2025-01-10 | 2026-01-28 | 5 | 0 |
| meeting_hosted_cancelled | scheduled | synthetic | 6 | 6 | 2025-05-02 | 2025-12-23 | 0 | 0 |
| meeting_invited | scheduled | synthetic | 7 | 7 | 2025-03-20 | 2026-01-21 | 1 | 0 |
| occurrence_hosted | scheduled | mixed | 9 | 9 | 2025-10-26 | 2026-10-25 | 8 | 0 |
| occurrence_hosted | scheduled | synthetic | 287 | 283 | 2025-01-06 | 2026-12-28 | 150 | 0 |
| occurrence_hosted_cancelled | scheduled | mixed | 10 | 9 | 2025-01-20 | 2026-01-19 | 1 | 0 |
| occurrence_hosted_cancelled | scheduled | synthetic | 2 | 2 | 2025-12-26 | 2025-12-29 | 0 | 0 |
| occurrence_invited | scheduled | synthetic | 50 | 50 | 2025-01-09 | 2026-12-03 | 11 | 0 |
| access_attempt | activity | synthetic | 36 | 34 | 2025-01-16 | 2025-12-17 | 0 | 0 |
| chat_line | activity | synthetic | 404 | 96 | 2025-01-06 | 2026-01-12 | 0 | 0 |
| deleted | activity | synthetic | 39 | 32 | 2025-06-10 | 2026-01-10 | 0 | 0 |
| held_attended | activity | synthetic | 32 | 32 | 2025-01-09 | 2026-01-08 | 0 | 0 |
| held_hosted | activity | mixed | 1 | 1 | 2025-10-26 | 2025-10-26 | 0 | 0 |
| held_hosted | activity | synthetic | 166 | 134 | 2025-01-06 | 2026-01-14 | 0 | 0 |
| invitee_email | activity | mixed | 40 | 10 | 2025-01-12 | 2026-01-11 | 0 | 0 |
| invitee_email | activity | synthetic | 310 | 94 | 2025-01-02 | 2026-01-13 | 0 | 0 |
| never_started | activity | synthetic | 5 | 4 | 2025-02-11 | 2025-10-20 | 0 | 0 |
| received_share | activity | synthetic | 20 | 23 | 2025-01-16 | 2025-12-04 | 0 | 0 |
| recording | activity | synthetic | 78 | 68 | 2025-01-10 | 2026-01-14 | 0 | 0 |
| refused_join | activity | synthetic | 18 | 18 | 2025-01-14 | 2026-01-09 | 0 | 0 |
| segment | activity | mixed | 6 | 1 | 2025-10-26 | 2025-10-26 | 0 | 0 |
| segment | activity | synthetic | 912 | 149 | 2025-01-06 | 2026-01-14 | 0 | 0 |
| share | activity | synthetic | 15 | 15 | 2025-01-12 | 2025-12-07 | 0 | 0 |
| summary | activity | synthetic | 37 | 35 | 2025-01-10 | 2026-01-09 | 0 | 0 |
| summary_email | activity | synthetic | 2 | 2 | 2025-05-05 | 2025-08-07 | 0 | 0 |
| transcript | activity | synthetic | 73 | 64 | 2025-01-10 | 2026-01-14 | 0 | 0 |
| trashed | activity | synthetic | 47 | 38 | 2025-05-11 | 2026-01-11 | 0 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 16 | 191 | 0 | 0 | 6 | 201 |
| 2025-02 | 17 | 105 | 0 | 0 | 6 | 116 |
| 2025-03 | 22 | 154 | 0 | 0 | 0 | 176 |
| 2025-04 | 18 | 157 | 0 | 0 | 0 | 175 |
| 2025-05 | 18 | 147 | 0 | 0 | 6 | 159 |
| 2025-06 | 17 | 170 | 0 | 0 | 0 | 187 |
| 2025-07 | 17 | 162 | 0 | 0 | 0 | 179 |
| 2025-08 | 15 | 164 | 0 | 0 | 5 | 174 |
| 2025-09 | 29 | 225 | 0 | 0 | 1 | 253 |
| 2025-10 | 31 | 244 | 0 | 0 | 18 | 257 |
| 2025-11 | 29 | 201 | 0 | 0 | 6 | 224 |
| 2025-12 | 24 | 220 | 0 | 0 | 4 | 240 |
| 2026-01 | 23 | 101 | 0 | 0 | 6 | 118 |
| 2026-02 | 16 | 0 | 0 | 0 | 1 | 15 |
| 2026-03 | 16 | 0 | 0 | 0 | 3 | 13 |
| 2026-04 | 15 | 0 | 0 | 0 | 0 | 15 |
| 2026-05 | 16 | 0 | 0 | 0 | 1 | 15 |
| 2026-06 | 15 | 0 | 0 | 0 | 0 | 15 |
| 2026-07 | 14 | 0 | 0 | 0 | 0 | 14 |
| 2026-08 | 16 | 0 | 0 | 0 | 0 | 16 |
| 2026-09 | 14 | 0 | 0 | 0 | 1 | 13 |
| 2026-10 | 16 | 0 | 0 | 0 | 2 | 14 |
| 2026-11 | 14 | 0 | 0 | 0 | 0 | 14 |
| 2026-12 | 11 | 0 | 0 | 0 | 0 | 11 |

Gaps: months without activity: 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12; months without scheduled meetings: none; months without any record: none. Longest run of days without activity: 5 (2025-05-06 to 2025-05-10). Days between the last activity date and the clock date: 1.

## Slice at 2026-04-14T08:30:00-05:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2026-04-14T08:30:00-05:00, cut in memory from data/timeline.json). Seed `data/timeline.json cut at 2026-04-14T08:30:00-05:00 (in memory, not committed)` (SHA-256 `2f86c203e6b3715b55d9f25ac35f015953261aeef1533409cba0fc7125bd0c85`, 2223947 bytes), clock `2026-04-14T08:30:00-05:00`, no staged schedule.

- Seed records (as loaded by Core): 1022; dated entries: 3348 (scheduled 470, activity 2878, staged 0); real 0, mixed 81, synthetic 3267.
- Distinct dates in the window: **492** (scheduled 378, activity 343, staged 0).
- Earliest 2025-01-02, latest 2026-12-28; scheduled 2025-01-06 to 2026-12-28; activity 2025-01-02 to 2026-04-13; staged - to -. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none; out of at order: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| meeting_hosted | scheduled | synthetic | 82 | 67 | 2025-01-10 | 2026-04-17 | 1 | 0 |
| meeting_hosted_cancelled | scheduled | synthetic | 7 | 7 | 2025-05-02 | 2026-04-03 | 0 | 0 |
| meeting_invited | scheduled | synthetic | 12 | 12 | 2025-03-20 | 2026-04-23 | 1 | 0 |
| occurrence_hosted | scheduled | mixed | 8 | 8 | 2025-10-26 | 2026-10-25 | 4 | 0 |
| occurrence_hosted | scheduled | synthetic | 298 | 294 | 2025-01-06 | 2026-12-28 | 120 | 0 |
| occurrence_hosted_cancelled | scheduled | mixed | 11 | 10 | 2025-01-20 | 2026-02-16 | 0 | 0 |
| occurrence_hosted_cancelled | scheduled | synthetic | 2 | 2 | 2025-12-26 | 2025-12-29 | 0 | 0 |
| occurrence_invited | scheduled | synthetic | 50 | 50 | 2025-01-09 | 2026-12-03 | 8 | 0 |
| access_attempt | activity | synthetic | 39 | 37 | 2025-01-16 | 2026-03-14 | 0 | 0 |
| chat_line | activity | synthetic | 541 | 128 | 2025-01-06 | 2026-04-13 | 0 | 0 |
| deleted | activity | synthetic | 59 | 50 | 2025-06-10 | 2026-03-30 | 0 | 0 |
| held_attended | activity | synthetic | 39 | 38 | 2025-01-09 | 2026-04-02 | 0 | 0 |
| held_hosted | activity | mixed | 3 | 3 | 2025-10-26 | 2026-03-22 | 0 | 0 |
| held_hosted | activity | synthetic | 221 | 179 | 2025-01-06 | 2026-04-13 | 0 | 0 |
| invitee_email | activity | mixed | 45 | 11 | 2025-01-12 | 2026-02-05 | 0 | 0 |
| invitee_email | activity | synthetic | 359 | 112 | 2025-01-02 | 2026-04-09 | 0 | 0 |
| never_started | activity | synthetic | 6 | 5 | 2025-02-11 | 2026-01-25 | 0 | 0 |
| received_share | activity | synthetic | 22 | 25 | 2025-01-16 | 2026-04-09 | 0 | 0 |
| recording | activity | synthetic | 95 | 84 | 2025-01-10 | 2026-04-03 | 0 | 0 |
| refused_join | activity | synthetic | 28 | 25 | 2025-01-14 | 2026-04-06 | 0 | 0 |
| segment | activity | mixed | 14 | 3 | 2025-10-26 | 2026-03-22 | 0 | 0 |
| segment | activity | synthetic | 1183 | 195 | 2025-01-06 | 2026-04-13 | 0 | 0 |
| share | activity | synthetic | 16 | 16 | 2025-01-12 | 2026-03-06 | 0 | 0 |
| summary | activity | synthetic | 50 | 48 | 2025-01-10 | 2026-04-02 | 0 | 0 |
| summary_email | activity | synthetic | 2 | 2 | 2025-05-05 | 2025-08-07 | 0 | 0 |
| transcript | activity | synthetic | 89 | 79 | 2025-01-10 | 2026-04-03 | 0 | 0 |
| trashed | activity | synthetic | 67 | 57 | 2025-05-11 | 2026-04-11 | 0 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 16 | 191 | 0 | 0 | 6 | 201 |
| 2025-02 | 17 | 105 | 0 | 0 | 6 | 116 |
| 2025-03 | 22 | 154 | 0 | 0 | 0 | 176 |
| 2025-04 | 18 | 157 | 0 | 0 | 0 | 175 |
| 2025-05 | 18 | 147 | 0 | 0 | 6 | 159 |
| 2025-06 | 17 | 170 | 0 | 0 | 0 | 187 |
| 2025-07 | 17 | 162 | 0 | 0 | 0 | 179 |
| 2025-08 | 15 | 164 | 0 | 0 | 5 | 174 |
| 2025-09 | 29 | 225 | 0 | 0 | 1 | 253 |
| 2025-10 | 31 | 244 | 0 | 0 | 18 | 257 |
| 2025-11 | 29 | 201 | 0 | 0 | 6 | 224 |
| 2025-12 | 24 | 220 | 0 | 0 | 4 | 240 |
| 2026-01 | 24 | 225 | 0 | 0 | 6 | 243 |
| 2026-02 | 24 | 228 | 0 | 0 | 6 | 246 |
| 2026-03 | 25 | 207 | 0 | 0 | 13 | 219 |
| 2026-04 | 20 | 78 | 0 | 0 | 0 | 98 |
| 2026-05 | 17 | 0 | 0 | 0 | 1 | 16 |
| 2026-06 | 16 | 0 | 0 | 0 | 0 | 16 |
| 2026-07 | 15 | 0 | 0 | 0 | 0 | 15 |
| 2026-08 | 17 | 0 | 0 | 0 | 0 | 17 |
| 2026-09 | 15 | 0 | 0 | 0 | 1 | 14 |
| 2026-10 | 17 | 0 | 0 | 0 | 2 | 15 |
| 2026-11 | 15 | 0 | 0 | 0 | 0 | 15 |
| 2026-12 | 12 | 0 | 0 | 0 | 0 | 12 |

Gaps: months without activity: 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12; months without scheduled meetings: none; months without any record: none. Longest run of days without activity: 5 (2025-05-06 to 2025-05-10). Days between the last activity date and the clock date: 1.

## Slice at 2026-09-01T00:00:00-05:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2026-09-01T00:00:00-05:00, cut in memory from data/timeline.json). Seed `data/timeline.json cut at 2026-09-01T00:00:00-05:00 (in memory, not committed)` (SHA-256 `3ceec336d16b6b37c4c685584bc584292b1526400f8f7b4bd2c12527759564af`, 2715442 bytes), clock `2026-09-01T00:00:00-05:00`, no staged schedule.

- Seed records (as loaded by Core): 1373; dated entries: 4404 (scheduled 518, activity 3886, staged 0); real 0, mixed 91, synthetic 4313.
- Distinct dates in the window: **545** (scheduled 402, activity 459, staged 0).
- Earliest 2025-01-02, latest 2026-12-28; scheduled 2025-01-06 to 2026-12-28; activity 2025-01-02 to 2026-08-31; staged - to -. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none; out of at order: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| meeting_hosted | scheduled | synthetic | 112 | 94 | 2025-01-10 | 2026-09-10 | 3 | 0 |
| meeting_hosted_cancelled | scheduled | synthetic | 10 | 10 | 2025-05-02 | 2026-08-13 | 0 | 0 |
| meeting_invited | scheduled | synthetic | 17 | 17 | 2025-03-20 | 2026-08-19 | 0 | 0 |
| occurrence_hosted | scheduled | mixed | 6 | 6 | 2025-10-26 | 2026-10-25 | 2 | 0 |
| occurrence_hosted | scheduled | synthetic | 308 | 301 | 2025-01-06 | 2026-12-28 | 60 | 0 |
| occurrence_hosted_cancelled | scheduled | mixed | 13 | 12 | 2025-01-20 | 2026-09-07 | 1 | 0 |
| occurrence_hosted_cancelled | scheduled | synthetic | 2 | 2 | 2025-12-26 | 2025-12-29 | 0 | 0 |
| occurrence_invited | scheduled | synthetic | 50 | 50 | 2025-01-09 | 2026-12-03 | 4 | 0 |
| access_attempt | activity | synthetic | 52 | 49 | 2025-01-16 | 2026-08-29 | 0 | 0 |
| chat_line | activity | synthetic | 752 | 180 | 2025-01-06 | 2026-08-31 | 0 | 0 |
| deleted | activity | synthetic | 86 | 75 | 2025-06-10 | 2026-08-22 | 0 | 0 |
| held_attended | activity | synthetic | 48 | 47 | 2025-01-09 | 2026-08-19 | 0 | 0 |
| held_hosted | activity | mixed | 3 | 3 | 2025-10-26 | 2026-03-22 | 0 | 0 |
| held_hosted | activity | synthetic | 302 | 251 | 2025-01-06 | 2026-08-31 | 0 | 0 |
| invitee_email | activity | mixed | 55 | 13 | 2025-01-12 | 2026-08-27 | 0 | 0 |
| invitee_email | activity | synthetic | 493 | 153 | 2025-01-02 | 2026-08-31 | 0 | 0 |
| never_started | activity | synthetic | 12 | 11 | 2025-02-11 | 2026-08-02 | 0 | 0 |
| received_share | activity | synthetic | 26 | 30 | 2025-01-16 | 2026-08-27 | 0 | 0 |
| recording | activity | synthetic | 117 | 104 | 2025-01-10 | 2026-08-26 | 0 | 0 |
| refused_join | activity | synthetic | 36 | 33 | 2025-01-14 | 2026-08-20 | 0 | 0 |
| segment | activity | mixed | 14 | 3 | 2025-10-26 | 2026-03-22 | 0 | 0 |
| segment | activity | synthetic | 1591 | 269 | 2025-01-06 | 2026-08-31 | 0 | 0 |
| share | activity | synthetic | 22 | 22 | 2025-01-12 | 2026-08-27 | 0 | 0 |
| summary | activity | synthetic | 74 | 71 | 2025-01-10 | 2026-08-26 | 0 | 0 |
| summary_email | activity | synthetic | 3 | 3 | 2025-05-05 | 2026-06-10 | 0 | 0 |
| transcript | activity | synthetic | 110 | 98 | 2025-01-10 | 2026-08-26 | 0 | 0 |
| trashed | activity | synthetic | 90 | 79 | 2025-05-11 | 2026-08-29 | 0 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 16 | 191 | 0 | 0 | 6 | 201 |
| 2025-02 | 17 | 105 | 0 | 0 | 6 | 116 |
| 2025-03 | 22 | 154 | 0 | 0 | 0 | 176 |
| 2025-04 | 18 | 157 | 0 | 0 | 0 | 175 |
| 2025-05 | 18 | 147 | 0 | 0 | 6 | 159 |
| 2025-06 | 17 | 170 | 0 | 0 | 0 | 187 |
| 2025-07 | 17 | 162 | 0 | 0 | 0 | 179 |
| 2025-08 | 15 | 164 | 0 | 0 | 5 | 174 |
| 2025-09 | 29 | 225 | 0 | 0 | 1 | 253 |
| 2025-10 | 31 | 244 | 0 | 0 | 18 | 257 |
| 2025-11 | 29 | 201 | 0 | 0 | 6 | 224 |
| 2025-12 | 24 | 220 | 0 | 0 | 4 | 240 |
| 2026-01 | 24 | 225 | 0 | 0 | 6 | 243 |
| 2026-02 | 24 | 228 | 0 | 0 | 6 | 246 |
| 2026-03 | 25 | 207 | 0 | 0 | 13 | 219 |
| 2026-04 | 23 | 195 | 0 | 0 | 0 | 218 |
| 2026-05 | 25 | 226 | 0 | 0 | 6 | 245 |
| 2026-06 | 23 | 216 | 0 | 0 | 0 | 239 |
| 2026-07 | 25 | 179 | 0 | 0 | 0 | 204 |
| 2026-08 | 26 | 270 | 0 | 0 | 5 | 291 |
| 2026-09 | 20 | 0 | 0 | 0 | 1 | 19 |
| 2026-10 | 19 | 0 | 0 | 0 | 2 | 17 |
| 2026-11 | 17 | 0 | 0 | 0 | 0 | 17 |
| 2026-12 | 14 | 0 | 0 | 0 | 0 | 14 |

Gaps: months without activity: 2026-09, 2026-10, 2026-11, 2026-12; months without scheduled meetings: none; months without any record: none. Longest run of days without activity: 5 (2025-05-06 to 2025-05-10). Days between the last activity date and the clock date: 1.

## Source data

The timeline (every step of the history, including the staged December events after the default clock), the transcripts kept only in source data, and the anchors the generator reads; URLs, terms and retrieval dates are in `contribution/dataset.json` and in each anchor file.

| Source | What | Partition | Records | Dated | Distinct dates | Earliest | Latest | Out of window | SHA-256 |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: | --- |
| data/timeline.json | every step of the history (bookings, events as Infra applies them, evaluator labels); steps after the default clock are the staged December activity | synthetic (mixed records listed in data/partitions.json) | 2282 | 2282 | 634 | 2025-01-02 | 2026-12-27 | 0 | `a62858a14d11946e` |
| data/timeline.json + data/text (transcripts in source data only) | transcripts of her recordings deleted by the default clock, by ready date; the text is referenced by brief ID | synthetic | 97 | 97 | 87 | 2025-01-10 | 2026-06-24 | 0 | `a62858a14d11946e` |
| data/anchors/iana-tz.json | IANA 2026f transitions of the five dataset zones (one record per transition) | real | 17 | 16 | 8 | 2025-03-09 | 2026-11-01 | 0 | `a0e93412c541a095` |
| data/anchors/opm-holidays.json | OPM federal holidays 2025 and 2026 (one record per listed holiday) | real | 23 | 23 | 22 | 2025-01-01 | 2026-12-25 | 0 | `362e5176b4ff7d8b` |
| data/anchors/ami-corpus.json | AMI Meeting Corpus aggregate statistics (one undated record; parameters of cue timing) | real | 1 | 0 | 0 | - | - | 0 | `4d46505ddc33ed52` |

`data/timeline.json` steps by kind: invitation.received 28, book 17, user.acted 1117, meeting.held 480, summary.ready 147, recording.processed 177, transcript.ready 167, share.received 38, share.access_attempt 76, share.revoked 5, org.updated 7, label 16, meeting.changed_by_host 7; after the default clock: 115.

Records by month:

| Month | S1 | S2 | S3 | S4 | S5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 86 | 5 | 0 | 3 | 0 |
| 2025-02 | 64 | 3 | 0 | 1 | 0 |
| 2025-03 | 78 | 4 | 4 | 0 | 0 |
| 2025-04 | 86 | 7 | 0 | 0 | 0 |
| 2025-05 | 80 | 7 | 0 | 1 | 0 |
| 2025-06 | 76 | 6 | 0 | 1 | 0 |
| 2025-07 | 64 | 5 | 0 | 1 | 0 |
| 2025-08 | 69 | 4 | 0 | 0 | 0 |
| 2025-09 | 99 | 9 | 0 | 1 | 0 |
| 2025-10 | 110 | 7 | 1 | 1 | 0 |
| 2025-11 | 99 | 3 | 3 | 2 | 0 |
| 2025-12 | 67 | 7 | 0 | 1 | 0 |
| 2026-01 | 100 | 7 | 0 | 2 | 0 |
| 2026-02 | 84 | 5 | 0 | 1 | 0 |
| 2026-03 | 77 | 5 | 4 | 0 | 0 |
| 2026-04 | 77 | 4 | 0 | 0 | 0 |
| 2026-05 | 94 | 6 | 0 | 1 | 0 |
| 2026-06 | 80 | 3 | 0 | 1 | 0 |
| 2026-07 | 71 | 0 | 0 | 1 | 0 |
| 2026-08 | 112 | 0 | 0 | 0 | 0 |
| 2026-09 | 129 | 0 | 0 | 1 | 0 |
| 2026-10 | 141 | 0 | 1 | 1 | 0 |
| 2026-11 | 229 | 0 | 3 | 2 | 0 |
| 2026-12 | 110 | 0 | 0 | 1 | 0 |

S1 = `data/timeline.json`; S2 = `data/timeline.json + data/text (transcripts in source data only)`; S3 = `data/anchors/iana-tz.json`; S4 = `data/anchors/opm-holidays.json`; S5 = `data/anchors/ami-corpus.json`.
