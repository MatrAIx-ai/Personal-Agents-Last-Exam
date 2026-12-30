# Ruth's return history and recovery after a saved change

[Review findings](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/274#issuecomment-8176510045) · [Browser regression](../../apps/mendline/tests/review-recovery-browser.cjs)

On d5d2fd70, retrying approval or intake sent two mutation requests in
total. The second attempt failed the version check and reported an
unsaved change even though the first request had committed. Intake
left the browser without a selected job. In a separate baseline replay
that continued past the failed navigation check, the delivered return
message disappeared when the earlier repair closed.

## Reproduction

From the repository root with the [browser prerequisites](../../apps/mendline/gui/README.md)
installed, run the following.

```sh
npm run app:verify -- --app apps/mendline --output /tmp/mendline-verify.json
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/review-recovery-browser.cjs
```

CloudLab ran Node 22.14.0 and Playwright 1.56.1 with Chromium. Verification
passed and all 101 unit tests passed. The browser test starts a fresh Ruth
household. It drops one read after the actual service acknowledges each
write. It compares job snapshots before and after recovery.

| Action | Interrupted read | Recovery | Mutation requests including retry |
| --- | --- | --- | --- |
| Approve job-31 at 1280 px | jobs.list | Press Approve this work ticket again | 1 |
| Create a repair for ruth-item-1 at 390 px | item.list | Press Create repair again | 1 |
| Close the earlier repair at 390 px | jobs.list | Press Refresh | 1 |

Each interruption displayed “Your change was saved, but the records could
not be refreshed. Select Refresh to try again.” Recovery displayed “Saved.
Records refreshed.” All three snapshots stayed unchanged across recovery.
The intake opened the job identified by the receipt.

The test cancels the assessed repair, completes a second repair on the
same visit and records carrier collection and delivery. It checks “The
textile was returned with the later repair.” before closure and again
after reopening the closed record. The stale instruction to arrange a
return was absent. Chromium recorded no page exceptions.

This replay covers failed reads after acknowledgement. It does not
simulate loss of the write response or browser termination.
