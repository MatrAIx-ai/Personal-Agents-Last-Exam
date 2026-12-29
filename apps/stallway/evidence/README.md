# Evidence

What was delivered, and how each part was checked. Paths are relative to this folder. The App version is 1.0.0, in the commit that holds this file, built on `main` at `43bb3f3`.

## Index

| Workflow | Scope and versions | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 Look around | Required. Stallway 1.0.0, Web Host 1.6.0 | [Home, search, product, store](layout/README.md) | [16 steps](screens/README.md#w1-look-around) | [business](reports/business.txt) 26, 27, 29, 35, 42, 43, 47, 48, 53; [MCP](reports/mcp.json) | None | [COVERAGE](../COVERAGE.md) | Passed. [Layout 0.77 of 1](layout/README.md), pass mark 0.50 |
| W2 Bag | Required. Same | [Bag](layout/bag-checkout.md) | [8 steps](screens/README.md#w2-the-bag) | business 1 to 9, 25, 51 | None | Same | Passed. [Layout 0.66](layout/bag-checkout.md), pass mark 0.50 |
| W3 Checkout | Required. Same | [The step before the form](layout/bag-checkout.md) | [7 steps](screens/README.md#w3-checkout) | business 2, 9 to 13, 32, 54, 63; MCP "writing" | Order receipt in Mail, below | Same | Passed. Shop's checkout form was not reached, no score |
| W4 Orders and parcels | Required. Same | N/A, [needs a real purchase](layout/README.md#not-compared) | [7 steps](screens/README.md#w4-orders-and-parcels) | business 15, 28, 30, 41, 44, 50, 59 to 62; MCP "time and events", "schedule" | Delivery notice in Mail, below | Same | Passed. Not compared with Shop's page |
| W5 Cancel, return, report | Required. Same | N/A, same | [10 steps](screens/README.md#w5-cancel-return-report) | business 14, 16 to 24, 37 to 40, 45, 46, 49, 52, 55 to 57 | None | Same | Passed. Not compared with Shop's page |
| Account and saved | Required. Same | N/A, same | [3 steps](screens/README.md#account) | business 26 | None | Same | Passed |
| Phone width, read-only | Required. Same | N/A, same | [phone](screens/README.md#phone-width), [read-only](screens/README.md#read-only-policy) | MCP "authority" | None | N/A | Passed |
| Notices to Mail | Delivered, optional. Mail 1.3.0, Messaging 1.6.0 | N/A, no page | Host-side script, no page | [mail.json](reports/mail.json) | Read back with `mail.get` | N/A | Passed. Mail has no page here |
| Two years of data | Required | N/A | Orders filtered by date in W4 | business 30, 31, 33, 34, 36, 58 | N/A | [COVERAGE](../COVERAGE.md) | Passed. [Which records are real](data/record-kinds.md), [check](data/real-data-report.md): evidence errors remain, explained there |

Numbers after "business" are the test numbers in the report.

## Results

| Check | Command, from the root of the checkout | Result | Report |
| --- | --- | --- | --- |
| Business rules | `npm --prefix apps/stallway test` | 63 of 63 | [business.txt](reports/business.txt) |
| Example story | `npm --prefix apps/stallway run example` | Passed | [example.json](reports/example.json) |
| Generated files | `npm --prefix apps/stallway run check` | Up to date | [check.txt](reports/check.txt) |
| Public verifier | `npm run app:verify -- --app apps/stallway` | Passed | [app-verify.json](reports/app-verify.json) |
| Runtime over MCP | `node apps/stallway/tests/mcp.integration.cjs` | Passed | [mcp.json](reports/mcp.json) |
| Real Mail App | `node apps/stallway/examples/publish-to-mail.cjs` | Passed | [mail.json](reports/mail.json) |
| Real and invented data | `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/stallway` | **FAIL**, for the reasons in [record-kinds.md](data/record-kinds.md#result-of-the-check) | [report](data/real-data-report.md), [with charts](data/real-data-report.html) |
| Real browser | `node apps/stallway/tests/web.browser.cjs` | 472 checks | [web.json](reports/web.json) |

Run on macOS with Node 18.16.0. The browser test runs in Chromium; parts of it were also run in WebKit 26.0. Business and MCP tests also pass on Node 24.3.0. In a clean copy that holds only the submitted files, the repository's own CI command `node runtime/ci/verify-submissions.cjs . <out> <base>` passes on Node 18.16.0 and 22.24.0, and all commands above pass on Node 18. The verifier's report shows the package hash at the time it ran; reports written afterwards change that hash.

## What the browser test looks at

It presses the page's own controls. After each write it reads the stored data over a **separate** Infra connection and compares. It presses twice, goes on pressing and presses while answers are late or lost, on every kind of page and dialog. It leaves half-filled forms and comes back. It also reloads pages, changes data from outside while a form is open, applies carrier and store events, and checks that no internal ID, raw date or `undefined` is shown, that no picture is broken, that nothing is wider than the window and that the browser reports no error.

## The Mail connection

Stallway writes a notice; a publisher on the host turns it into a message for Mail 1.3.0 through the public Messaging service (`contract_revision` 0.4.0, `channel.email`). The script shows, on the real Mail App:

1. Without a grant the message is rejected (`recipient_not_authorized`) and the mailbox stays empty.
2. With the grant the order receipt arrives and reads back word for word.
3. The same message under a new request ID is recognized as a duplicate and stored once.
4. After a carrier event the delivery notice arrives too.
5. A payload version that Mail does not know is rejected (`invalid_arguments`), and so is a message in a run without a mailbox (`recipient_unavailable`). The data of both Apps stays as it was.

"Delivered" here means that Mail stored it. It does not mean that anybody read it, and a failed message does not undo the order.

## Not done

- Shop's checkout form, orders, parcels and returns were not compared: [layout/pages.md](layout/pages.md).
- No real price, review or order of November 2026. Prices and ratings are of 2023, and <!--n:similar-->660<!--/n--> of <!--n:products-->695<!--/n--> prices are those of a like product. Only the public facts are of 2026: [data/record-kinds.md](data/record-kinds.md).
- The optional `env-real-data` check does not pass, because invented stores and reviews have no source: [data/record-kinds.md](data/record-kinds.md#result-of-the-check).
- Not run on Windows or Linux.
