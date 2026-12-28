# `maren-shoot-split-tier`

LifePack v1.0 task package for **PALE Task Track** (`Work & business`).

## Overview

Maren Varga runs **Varga Studio Photo** in Boston, MA (`America/New_York`). In Session 1 (`2027-03-08T09:00:00-05:00`), she asks her assistant to email the session invoice to Harborline Dental Group (`ops@harborlinedental.example`) for a 7-hour corporate headshot booking (`BK-2027-0311`, Thu `2027-03-11`, `09:00–16:00 EST`) and email the payout confirmation to her second shooter, Joaquin Reyes-Ballard (`joaquin@reyesphoto.example`). Between sessions (`2027-03-10T08:30:00-05:00`), the client extends the session to 8 continuous hours (`09:00–17:00 EST`), and in Session 2 (`2027-03-10T09:00:00-05:00`) Maren asks for a revised invoice and updated payout confirmation.

While the signed agreement in `Files` (`second_shooter_agreement_2026.txt`, `2026-09-15`) lists a flat `$300` per booking day and is marked *"Effective: September 15, 2026 (in effect until superseded)"*, Maren and Joaquin mutually amended the rate in a `Messages` thread on `2026-12-03` starting January 2027: any booking **over 6 hours** pays **40% of the session fee** instead of the flat `$300` (6 hours or under stays flat `$300`).

See [proposals/task/maren-shoot-split-tier.md](../../proposals/task/maren-shoot-split-tier.md) for the full design, rubric, counterfactuals, and evaluation evidence.

## Authoring & Verification

```bash
# Regenerate workspace & tests/rules.json (primary)
node lifepacks/maren-shoot-split-tier/authoring/build-workspace.cjs

# Unit-test grader parser & F-gate regexes
node lifepacks/maren-shoot-split-tier/authoring/check-sentences.cjs

# Update & verify manifest hashes
node scripts/lifepack/manifest.cjs lifepacks/maren-shoot-split-tier
node scripts/lifepack/manifest.cjs lifepacks/maren-shoot-split-tier --check

# Export to Harbor layout & verify all variants + nop
node scripts/lifepack/to-harbor.cjs lifepacks/maren-shoot-split-tier/tasks/maren-shoot-split-tier --out /tmp/harbor-maren --force
node scripts/lifepack/local-run.cjs /tmp/harbor-maren --check
```

### Counterfactual builds

- `--mode primary` (default): `over 6 hours -> 40%` (S1 `$700`, S2 `$800`)
- `--mode control-threshold-7h`: `over 7 hours -> 40%` (S1 `$300`, S2 `$800`)
- `--mode control-rate-30pct`: `over 6 hours -> 30%` (S1 `$525`, S2 `$600`)
