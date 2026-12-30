# Winter visits, drafts and the denim vest

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/274#issuecomment-8214794052)

CloudLab passed App verification and 102 tests with Node 22. The new
[winter test](../../apps/mendline/tests/winter.test.cjs) checks all 45
available textiles for a resolution, service credit, remaining-work
assessment and provider ticket. It creates Ruth's quilt repair from the
bundled seed without adding any terms. It issues a provider draft,
approves replacement with return of the original, delivers with a missing
part, opens the claim, locates and delivers the original, resolves and
closes the claim, settles the invoice and credit, and closes the job.
Only the quilt exercised the full sequence.

In Chromium the recovery test typed into #032 and returned through Back
from both Requests and New repair. Drafts stay in memory by repair and
form during navigation. Reloading the document clears them.

[The vest capture](../../apps/mendline/evidence/household-photos/screenshots/ruth-item-4.png)
uses Wildfeuer's [original scout uniform photograph](https://commons.wikimedia.org/wiki/File:German_Royal_Rangers_uniform.jpg)
under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
It illustrates sleeveless denim construction. Chromium decoded 620 × 783
pixels, checked the vest at 390 and 1440 px, and reloaded without errors.
The other photo results are retained from the prior full run.

Run from the repository root with Chromium and Playwright installed.

```sh
npm run app:verify -- --app apps/mendline --output /tmp/mendline-verify.json
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/review-recovery-browser.cjs
node apps/mendline/tests/household-photos-browser.cjs
```
