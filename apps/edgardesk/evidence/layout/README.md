# Matched public views

Chrome 159.0.8154.59, Playwright 1.56.0, PALE Web Host 1.6.0, account edgardesk-priya, disposable run research. Candidate revision is the implementation commit pinned by the [delivery index](../README.md). On December 15, 2026 we opened each page at scroll zero, 1× scale, with a 1,800 ms settle after the network-idle wait. The layout seed uses midnight New York on that date. No session credentials are recorded. The browser declared the builder contact, spaced HTTP requests by at least 260 ms and loaded the public scripts required for issuer results. Comparison uses unmodified facts version 9 and the 0.50 mean threshold.

| View and source | Candidate state | 1280×800 | 390×844 | Visual inspection |
|---|---|---:|---:|---|
| [Company search](https://www.sec.gov/edgar/searchedgar/companysearch) redirects to Search Filings | #/ blank search | 0.67 | 0.76 | Left navigation and blue title band lead to the search form. An original mark replaces photography. The smaller resource grid lacks the reference's lower list rows. |
| [Apple](https://www.sec.gov/edgar/browse/?CIK=0000320193) | #/entity/0000320193, collapsed company information | 0.71 | 0.76 | Recent and selected filings occupy two desktop columns. One link replaces separate document and index cells. The offline selection omits forms outside scope. |
| [Latest](https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent) | #/latest, first 40, no query or form filter | 0.88 | 0.89 | Chronological six-column table. On mobile, wider summary rows avoid the reference's right-edge clipping. Archive population differs from the live feed. |
| [Apple 8-K](https://www.sec.gov/Archives/edgar/data/320193/000114036126042798/0001140361-26-042798-index.htm) | #/filing/0001140361-26-042798 | 0.71 | 0.56 | The same acceptance, reporting period, items and two file groups. Availability replaces file sizes. The narrower summary columns and omitted contact block reduce mobile similarity. |
| [Apple annual inline viewer](https://www.sec.gov/ixviewer-plus/ix.xhtml?doc=/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm) | #/filing/0000320193-26-000026/facts, no search or selection | 0.80 | 0.95 | The live loaded viewer document supplies the facts measurement. The outer iframe wrapper alone has no measurable column. EdgarDesk shows a centered financial extract and digest instead of issuer text. Mobile disclosures expand by concept. A high structure score cannot establish taxonomy coverage. |
| Personal workspace, watch, disclosure comparison and certificate | #/workspace and fictional amendments | N/A | N/A | SEC provides no corresponding private research state. The two-column desktop view keeps sources beside watch and recusal controls. Mobile stacks them. Native links, forms and disclosure summaries support keyboard navigation. [Mobile denial](../mobile-block.jpg) shows the error above the preserved draft. |

The [measurement](layout-compare.txt) scored all ten public pairs, mean 0.77. Cross-page suggestions were checked against issuer, accession and route. The compact tables share structures across several views. See [candidate screenshots](implemented/) and [report](report/index.html). The proposal excludes distributing unlicensed reference screenshots. Original captures and the two-sided HTML report stay under the ignored local directory `.artifacts/reference/`. The distributed report uses the same measurements and shows the candidate beside the reference URL. [Capture hashes](captures.json) identify the local originals. Recreate the paired report with the first two commands. The last command independently scores the committed facts without live access.

```sh
python3 apps/edgardesk/scripts/layout.py
python3 apps/edgardesk/scripts/capture.py
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/edgardesk/evidence/layout/reference.json apps/edgardesk/evidence/layout/candidate.json --title 'SEC EDGAR and EdgarDesk · December 15, 2026' > apps/edgardesk/evidence/layout/layout-compare.txt
```

Review live content before accepting a new measurement. The issuer page requires its table libraries. A shell with no issuer records is not a match. The App requires no network outside its local Host.
