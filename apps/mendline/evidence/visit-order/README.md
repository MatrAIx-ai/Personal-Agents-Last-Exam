# Explicit household visit sequences

The former builder selected textile `n % 12` for every household. Different dates
and request wording still produced the same inventory rotation. Each authored
visit now specifies its textile ID in `history-schedules.json`; the builder
selects its actual textile specification and detects previous visits by identity,
not by whether twelve earlier jobs exist. Repeated visits can occur before some
other textiles have their first request. Four households have distinct sequences.
No random shuffling occurs at generation time.

The new arrangements start Ruth with scarf/jacket/rainwear, Devin with gloves and
kitchen clothing, Cam with coat and event cloth, and Lee with cardigan/shirt/coat.
These are fictional authored choices, not demographic predictions or observed
seasonal demand. They do not establish independent realism or model difficulty.

`migration.json` maps every new visit position to its prior position at baseline
`0bf7690`. The audit compared all 120 visits: each retains the exact request text,
textile identity, terminal status, ordered business-action names, offered methods,
prices and disposition options. All attachment records are unchanged. Request
and special-event assignments move together. Intake dates remain the household's
existing schedule; episodes, generated IDs and downstream timestamps regenerate.
The final six visits retain their positions. This is not a claim that every
historical field is unchanged or that all template patterns have been removed.

A misleading prior narrative called Devin's unresolved case a rain-shell case.
The underlying visit concerns the canvas book bag; its description and dataset
summary now identify that bag. The actual case and outcome are retained.

## Validation

- 89 tests pass, including per-textile chronology: every repeat starts after the
  previous return and final recorded action; unresolved claims cannot silently
  become another repair of the same textile.
- The authoring guard rejects later reuse of an unresolved textile by actual ID,
  replacing the old assumption that a sufficiently late visit index was safe.
  Rental replacement checks use the selected item's ownership.
- Four full public-MCP imports compare all returned jobs/items and exact snapshots
  with the seed, then reset to that same loaded baseline. All pass.
- Chrome navigation checks pass with the new historical data: default populated
  startup, search/filter/sort, five detail routes, direct visits, reload,
  back/forward, responsive widths and launcher restart. No page errors.
- Seed hashes in the migration report bind the delivered inputs; regeneration
  reproduces them. Counts remain 48 items, 120 jobs and 997 linked records.

```sh
node apps/mendline/dataset/build.cjs
node apps/mendline/dataset/analyze-history.cjs
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/dataset-import.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser-routes.cjs
```

Nominal workflow phases, some fees and three visits for the first six inventory
items remain shared construction choices. Public-reference layout comparison,
independent realism review and Infra acceptance are still outstanding. Older
reports and screenshots describe their original snapshots, not this revised data.
