# Checking SignalDesk against Google Fi

On December 22, 2026 UTC I opened four Android demonstrations linked from Google Fi Help. In Chrome 159.0.8154.110 I selected every numbered step in the linked v171 versions and checked the current step and loaded product image. All 20 steps displayed distinct images within their respective walkthroughs. The links open public demonstrations hosted by Modea. The help articles document behaviour. Neither source establishes the current subscriber website layout. No personal account or third-party subscriber screenshot was used.

## Group and usage

| Fi reference and what to inspect | SignalDesk check | Differences and evidence limits |
| --- | --- | --- |
| [Check data usage](https://support.google.com/fi/answer/6061922?hl=en) and [usage demo, steps 1–3](https://fi.sds.modeaondemand.com/en-us/tutorial/app-googlefi-android-smartphone/v171/feature_data_usage-checking-an-account-member-s-data-usage/). Choose a member, open activity and inspect the daily breakdown. | From Account & usage open See activity for Sam. The browser checks each displayed date against that line’s current-cycle MCP traffic. [Desktop](workflows/member-activity.jpg) · [Phone](workflows/member-activity-mobile.jpg) | The member row expands in place. Days without traffic are omitted. Traffic is synthetic and updates on event settlement. Application-level tracking, a live network and Fi’s reporting delays are outside the model. The meter uses the approved shared pool. |
| [Group permissions](https://support.google.com/fi/answer/7131470?hl=en) and [invitation demo, steps 1–9](https://fi.sds.modeaondemand.com/en-us/tutorial/app-googlefi-android-smartphone/v171/adding-members-to-your-group-plan/). The demonstration shows the add-person control and invitation process. | The owner sees three lines. The member run exposes only Sam’s activity and hides owner controls and plan downloads. The business suite checks denied writes. [Household](workflows/account-smoke.jpg) | Fi distinguishes owners, managers, admins and ordinary members. Owners and managers can change membership and inspect call details. Admins also manage data settings and pauses. Ordinary members can see the group and manage their own settings. SignalDesk restricts member visibility and models only owner and member. Fixed membership, no pauses, no data or international setting edits and no call logs keep this within the approved three-line task. |

## Plan changes

[Fi’s switching policy](https://support.google.com/fi/answer/9462005?hl=en) describes Actions under Manage plan, owner-only group changes, a monthly limit, immediate Standard or Essentials upgrades to Premium and next-cycle timing for other switches. The [plan demo, steps 1–6](https://fi.sds.modeaondemand.com/en-us/tutorial/app-googlefi-android-smartphone/v171/switching-your-google-fi-plan/) shows the Plan tab, selection, confirmation, agreement and completion.

1. At the November 18 default clock, open Manage plan → Actions → Switch plan. Select Premium and preview. SignalDesk shows a December 1 UTC start, following the approved next-cycle rule even for this upgrade. The review and confirm step combines the demo’s separate confirmation and agreement screens. [Preview](workflows/plan-02-review.jpg)
2. Confirm and reload. The pending plan survives. The owner can follow the top account notice to review and cancel it before the boundary. Browser tests confirm cancellation clears the MCP pending change. [Account notice](workflows/switch-notice.jpg) · [Mobile](workflows/switch-notice-mobile.jpg)
3. The simulation permits replacement of a pending request before the boundary, so at most one switch settles at that boundary. Fi documents one switch per month. Members in SignalDesk lack the group-wide pending notice. The exact signed-in notice placement and checkout styling remain unverified.

## Statements and simulation

[Fi’s billing instructions](https://support.google.com/fi/answer/6079367?hl=en) cover newest-first history, expansion, downloads and a ten-day Home AI summary. The [bill demo, steps 1–2](https://fi.sds.modeaondemand.com/en-us/tutorial/app-googlefi-android-smartphone/v171/viewing-your-most-recent-bill/) shows bill selection. Download behaviour is documented in the article. [Understanding a Fi bill](https://support.google.com/fi/answer/6079344) describes prepaid monthly service and other possible items.

- In Statements & notices, expand November 2026 and select Download statement. The browser reads the resulting text file and checks the Standard plan and $90.00 total. A separate $28 World activation in the simulation ledger leaves the plan download at $90.00. The MCP test compares both totals and entries before and after settlement. [Desktop](workflows/statement.jpg) · [Phone](workflows/statement-mobile.jpg)
- The example covers monthly plan charges from the start of a UTC cycle. Fi makes a statement available at cycle end. The local text export uses a SignalDesk layout. Payments, taxes, device balances, AI summaries and emailed bills are outside this simulation. Fi’s exact download format and signed-in screens remain unverified.
- [Scope exception requested](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7971653941). Fi has no matching pass product. The [order review](workflows/pass-06-review.jpg) and ledger display a fictional charge. The [scope note](../README.md) documents the pending decision.

## Reproduction

Run the [browser suite](../tests/browser.cjs) using the [three widths](README.md#reproduction) and the [business tests](../tests/business.test.cjs). The local tests run offline. For the external check open each versioned tutorial in a separate browser, select its numbered steps in order, and check the current step and displayed phone image at each step. The versioned usage link resolves the broken latest alias. The external pages may change independently.
