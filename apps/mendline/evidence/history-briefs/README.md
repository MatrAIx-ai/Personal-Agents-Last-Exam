# Visit-specific customer requests

The previous builder appended the same later-visit sentence to every repeat
request. That sentence asserted wear beside an earlier mend even when the record
did not establish that the previous visit completed a repair. It also added an
extra full stop after damage descriptions that already ended in punctuation.

`dataset/history-briefs.json` now supplies an explicit item ID and request for
each of the 120 visits. The first 48 requests retain their damage and preference
content with punctuation cleaned up. The 72 repeat requests are individually
written, without automatically asserting a completed previous repair. The
builder checks one request per scheduled visit, correct textile association,
nonempty text and distinct wording. These checks detect structural mistakes;
they do not establish realistic writing or task difficulty.

Examples of the retained preference boundaries include Ruth's original quilt
materials versus discreet interview-jacket repairs, Devin's work uniform versus
off-duty appearance, Cam's rental authority versus personally owned textiles,
and Lee's current roomy sleeves versus historical fitted clothing. Each request
connects a particular damaged area to its intended use. The text is original
synthetic fixture content, not transcribed customer speech or forum testimony.

## Evidence and reproduction

Compared with baseline `081b13a`, a recursive comparison of all four delivered
seeds found exactly 120 changed scalar fields, all `jobs[].brief`.
`field-audit.json` records those paths and both seed hashes. No job status,
quote, approval, price, part identity, material disposition, event timestamp,
invoice, claim or delivery receipt changed. The 48 photo records are unchanged.

`dataset-import.json` records real public MCP imports for all four accounts.
The existing importer compares every returned job and item with the source,
checks the complete snapshot, and verifies the reset baseline. All 88 existing
App tests pass; output is retained in `unit-tests.txt`.

```sh
node apps/mendline/dataset/build.cjs
node apps/mendline/dataset/analyze-history.cjs
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/dataset-import.cjs
```

The build remains deterministic and retains the existing media references.
This revision addresses request-text repetition only. Recurring item order,
shared nominal workflow phases, synthetic decisions and independent realism
review remain limitations. Rephrasing requests does not prove a harder task,
make an existing outcome satisfy every stated preference, or confer acceptance.
