# Comparing the three public views

Open [report/index.html](report/index.html) from a checkout. [Structure scores](layout-compare.txt) and [reference](reference.json) and [candidate](candidate.json) measurements are also available as text. The official PALE checker scored all three pairs and averaged **0.95** against a 0.50 threshold. This measures structure. The [browser actions](../README.md) test behavior.

**App** [5e22e83019397082092062c08a09efe980a9b692](https://github.com/infinityscroll/Personal-Agents-Last-Exam/commit/5e22e83019397082092062c08a09efe980a9b692), 1.0.0. **Host** [PALE 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/web) on Node 22.14.0. Run `termwatch-layout`, account `atelier`, sandbox, full seed at 2026-12-31 23:59:59 UTC. The local captures were repeated on 29 December 2026. Both sides used Chromium 141.0.7390.37 at 1280 × 900, 1×, with 1,200 ms settle time. The skill captures the first 2,400 vertical pixels where available. Local URLs in the facts use an ephemeral port and omit the access token.

| Public state on 28 December 2026 UTC | Reference | Local route and capture | Layout | Largest differences |
| --- | --- | --- | ---: | --- |
| [Recent changes](https://www.wikidata.org/wiki/Special:RecentChanges) at 05:39:11 | [image](shots-ref/changes-d0b4ba2311b3e84977dc4bb320fe72cd85426f5cf14b487a4c5352ae3ad8cb37.jpg) | [`#/changes`](shots-app/changes-d0b4ba2311b3e84977dc4bb320fe72cd85426f5cf14b487a4c5352ae3ad8cb37.jpg) | 0.94 | Content starts at 55 vs 94 px. Rows have 10 vs 12 detected cells. The local list begins farther left and omits user tools, tags and live updates. |
| [Paris history](https://www.wikidata.org/w/index.php?title=Q90&action=history) at 05:39:22 | [image](shots-ref/history-259aa8ef98a8b91de574cd904138ef643240c23080cf24da4793a6f10a43fa9d.jpg) | [`#/history?id=Q90`](shots-app/history-259aa8ef98a8b91de574cd904138ef643240c23080cf24da4793a6f10a43fa9d.jpg) | 0.94 | Rows have 7 vs 12 cells and height 37 vs 47 px. Each time opens one selected edit. Arbitrary revision comparison and talk links are outside the scope. |
| [Chinese description diff](https://www.wikidata.org/wiki/Special:Diff/2567952526) at 05:39:37 | [image](shots-ref/diff-df087996d45b03e7eb8c133c0298fd98d35113fca26aaba58612fef3cc212cad.jpg) | [`#/diff?id=2567952526`](shots-app/diff-df087996d45b03e7eb8c133c0298fd98d35113fca26aaba58612fef3cc212cad.jpg) | 0.96 | The detected table width is 971 vs 698 px, with 3 vs 2 detected cells. The two term values match. The local table lists only tracked labels and descriptions and omits statements. |

The checker also found that the local Recent changes layout resembled the reference history (0.96). The headings, global filters and date groups confirm the pairing. The local feed and history use the selected city edits. The live lists include unrelated activity. Only the revision comparison uses precisely the same record on both sides.

[Design review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8139363463) accepted N/A for restricted watchlist, undo confirmation and patrol controls. Their ordered local evidence is linked from the [index](../README.md). These have no substitute reference scores.

## Reproduction

From the PALE repository root, use a Python environment with Playwright 1.56.0 and its Chromium headless shell. The original comparison used Python 3.12.7. This command starts the real Host and calls `layout_facts.py` and `layout_compare.py` with their public options. Choose a new output directory.

```sh
python3 -m playwright install chromium
out=$(mktemp -d)
PYTHON=python3 node apps/termwatch/scripts/layout.cjs "$out/layout"
```

For an independent rescore of the checked-in measurements run the following.

```sh
tools=skills/env/skills/gui-layout-compare/scripts
here=apps/termwatch/evidence/layout
out=$(mktemp -d)
python3 "$tools/layout_compare.py" "$here/reference.json" "$here/candidate.json" \
  --report "$out/report" --title 'Termwatch and Wikidata' > "$out/scores.txt"
diff -u "$here/layout-compare.txt" "$out/scores.txt"
```

The live source pages change. For collection, open the three public URLs above signed out at the same viewport and save local MHTML captures. Load the captures in isolated contexts, disable network access and check the headings. Use the skill’s `layout_facts.load`, `FACTS` and `shoot`. Record the original public URLs in the facts. Measure before masking. For the distributed images, hide editor names, comments, unrelated personal titles, user links, logos, maps and unrelated media without changing the flow. Gray bars and blank regions mark those omissions. Keep raw captures private.

## Attribution

[Wikidata contributors](https://www.wikidata.org/wiki/Wikidata:Licensing) supplied the reference pages linked above. Structured values are [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Text outside the structured namespaces and the redacted reference extracts are shared here under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes comprise viewport cropping, privacy masks and exclusion of unrelated media. Related samples use only the two diff cells from [2519810438](https://www.wikidata.org/wiki/Special:Diff/2519810438), [2549221915](https://www.wikidata.org/wiki/Special:Diff/2549221915) and [2453951719](https://www.wikidata.org/wiki/Special:Diff/2453951719), captured on the same date. The simulation is independent. No affiliation or endorsement is implied.
