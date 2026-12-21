# Finance layout review

The [layout report](report/index.html) has zero scored pairs. Each of the original product states below requires an authenticated account. The public references support manual workflow review. I propose using the paired frames and the ordered browser runs in the [GUI evidence index](../../../../docs/validation/finance-gui-review/index.md) for this revision.

| Finance page or workflow | Reference state | Layout score |
| --- | --- | --- |
| Checking overview and transaction list | [Chase personal account activity](https://www.chase.com/online/digital/online-banking.html) with a populated checking account | N/A. Sign-in is required. |
| Transfer entry, review and confirmation | [Chase personal transfer flow](https://www.chase.com/digital/customer-service/helpful-tips/online-banking/desktop/transfer-money) with two linked accounts | N/A. Sign-in is required. |
| Position, order and receipt | [Robinhood holdings example](https://robinhood.com/us/en/support/articles/360001226966/) with a populated brokerage account | N/A. Sign-in is required. |
| Failed debit and account fee | [Chase personal account activity](https://www.chase.com/online/digital/online-banking.html) with the corresponding posted events | N/A. Sign-in and matching account history are required. |

The layout tool omits the documented N/A states from both input lists. Recreate the report from the Finance checkout with the upstream scripts from [commit 40393ae](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4/skills/env/skills/gui-layout-compare).

```sh
python3 "$PALE_UPSTREAM/skills/env/skills/gui-layout-compare/scripts/layout_compare.py" \
  apps/finance/evidence/layout/reference.json apps/finance/evidence/layout/candidate.json \
  --title "Finance layout comparison" > apps/finance/evidence/layout/layout-compare.txt
```

The implementation screenshots use the `finance-browser` run and the fictional `finance-demo` account. The [browser report](../../../../docs/validation/finance-gui-review/browser.json) records the Host, Chromium version, desktop viewport and package hash. The test waits for each specific control or state before capturing it. The [reference notes](../../../../docs/validation/finance-gui-review/index.md#reference-captures) record the public sources and viewport limits.

[December review and ordered evidence](../../../../docs/validation/finance-gui-review/revision/README.md) includes the current comparisons and browser readbacks. The access limitations above still apply.
