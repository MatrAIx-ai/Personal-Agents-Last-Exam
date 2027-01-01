# Layout comparison with the Bitwarden web vault

The 62 scored pairs average 0.77 against a pass mark of 0.50, so the scored run passes. They are 62 of the 73 pairs with a saved Bitwarden page. The other 11 have too little on the page for the measure to score, so their pictures are set side by side in [unscored/](unscored/) instead. Ten more pages cannot be opened on a free Bitwarden account, and one, a Passkeys tab, does not exist in Bitwarden. [pairs.json](pairs.json) lists all 84 pairs with each page's address, state and status.

The report page is [report/index.html](report/index.html). It opens from a checkout, because GitHub shows an HTML file as source. The text output is [layout-compare.txt](layout-compare.txt), and the measured facts are in [reference.json](reference.json) and [candidate.json](candidate.json).

The score is a floor, not the review's verdict. Each table row below records what still differs when the two pages are set side by side, and why.

## How the run was made

- **App:** Keyhollow 2.1.0 at commit `2a18977b557438b664a479b67d9afde8edb93afc`, served by the public runtime 1.6.0 Web Host on Node 24.11.1. Both sides were measured again on 31 December 2026, after the pictures of the signed-out pages, the multi-account seeds and the functions of version 2.1.0. Four scores moved by 0.01 and the average did not change.
- **Browser:** Google Chrome 159.0.8154.113, driven by Playwright 1.55.0 for Python 3.11. The viewport is 1440 by 900, and each page settles for 1,500 milliseconds before it is measured.
- **Keyhollow's side:** the family dataset, the App's default seed, at its clock, 2026-12-31T18:00:00-05:00, in a new run. The pages are seen as Lauren Castillo, owner of Castillo Family on the Families plan, signed in with the dataset's test master password from the App README. Most states need a sign-in, a click or a typed value, so [measure_keyhollow.py](measure_keyhollow.py) reaches each one with Playwright and measures it with `layout_facts.py`'s own facts and pictures, as the `gui-layout-compare` skill allows.
- **Bitwarden's side:** a free Bitwarden account used only for this comparison, made on 16 December 2026, emptied and renamed Lauren Castillo on 28 December 2026. Its free organization was renamed Castillo Family. It holds only made-up entries, imported from two files made from the family dataset with new made-up secrets: 88 personal items in seven folders, and 18 organization items in Household and Travel. Four made-up text Sends were created and three items moved to the trash. One invitation went to a second test address that the author controls, and it was accepted. No payment method was added and nothing was bought.
- **Saving and masking:** each page was saved in Chrome with "Save as, Webpage, Single File" on 28 December 2026. Before measuring, a copy of each page was made with these values replaced: the two email addresses, which became `lauren.castillo@inbox.example` and `sofia.castillo@inbox.example`; the Send link's access ID and key; the account, organization, item and folder identifiers; the three fingerprint phrases; and the two letters of the invited member's avatar. A search of every copy, raw and decoded, found none of the original values. The saved pages and the masked copies stay in the author's raw folder, `keyhollow-sources/capture-v2/`, outside the repository. `reference.json` names each copy under `file:///keyhollow-sources/capture-v2/pages-masked/` instead of the author's local path.
- **Pictures:** the JSON files name the pictures in `shots-ref/` and `shots-app/` beside them, as the commands below write them. Those folders are not committed; the report keeps a copy of every picture in `report/shots/`.

From the repository root, with Playwright for Python installed, start the App and keep its access link:

```sh
node apps/keyhollow/dev/serve.cjs --run layout-v2 --port 8794 --state-dir <temporary folder>
```

Then measure both sides and compare them:

```sh
python3 apps/keyhollow/evidence/layout/measure_keyhollow.py --access "<access link the launcher prints>" --out apps/keyhollow/evidence/layout/candidate.json --shots apps/keyhollow/evidence/layout/shots-app
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/keyhollow/evidence/layout/reference.json --width 1440 --height 900 --browser chrome --settle-ms 1500 --shots apps/keyhollow/evidence/layout/shots-ref $(python3 -c "import json; print(' '.join(p['pair'] + '=file://<raw folder>/pages-masked/' + p['bitwarden']['file'] for p in json.load(open('apps/keyhollow/evidence/layout/pairs.json'))['pairs'] if p['measured'] == 'scored'))")
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/keyhollow/evidence/layout/reference.json apps/keyhollow/evidence/layout/candidate.json --title "Keyhollow and the Bitwarden web vault" > apps/keyhollow/evidence/layout/layout-compare.txt
```

`measure_keyhollow.py --all` also measures the 11 pairs that are not scored; their pictures in `unscored/` come from that run and from the same `layout_facts.py` settings on Bitwarden's side.

## Differences that recur

These hold across many pairs, so the tables below leave them out.

- **The plan.** The test account and its organization are free, while the household has Families, with Premium for its members. Bitwarden therefore shows upgrade signs on Archive, Reports, Emergency access and the Admin Console. Six pairs compare different states for this reason, and their rows say so.
- **The amount of data.** The account holder sees 130 items, with six shared folders and six members across the statuses in the household organization, and its own history, devices and invoices. The free organization allows two shared folders and two members, so the test account holds 103 items. Where both sides show the same items, they show them in the same order.
- **A new account.** Bitwarden shows its "Get started with your vault" checklist above the vault to the new test account. The household's account is long established, so Keyhollow shows none.
- **What a saved page keeps.** A single-file page keeps no typed values and not Bitwarden's icon font, so on Bitwarden's side fields look empty and icons show as small squares.
- **The name and outside links.** Keyhollow shows its own name and logo where Bitwarden shows its own. Outside links and controls that need an outside service can be clicked and say that they are not available in Keyhollow; a feature button, such as Add credit, also writes its reason beside it, which Bitwarden's page does not have.
- **The measure.** Bitwarden's pages share one frame, a side navigation and one main column. The comparison therefore reports most pairs as more alike another Bitwarden page than their own. Each pair was saved in the state `pairs.json` names, and the report shows both pictures of every pair.

## The 62 scored pairs

Bitwarden's addresses use `<organizationId>` and the like for the test account's own identifiers.

| Pair | Keyhollow page | Bitwarden page | Score | What still differs, and why |
| :--- | :--- | :--- | ---: | :--- |
| `admin-members-invited` | `#/organizations/organization-1/members` | `#/organizations/<organizationId>/members` | 1.00 | The same state: one invited row. The household's invitee is Diego Castillo's address; the test account's is the second test address, shown as Sofia Castillo's after masking. |
| `admin-members-accepted` | `#/organizations/organization-1/members` | `#/organizations/<organizationId>/members` | 1.00 | The same state: one accepted member waiting for confirmation. Bitwarden shows its "Confirm members" notice because its organization has one confirmed member; the household has three, and Bitwarden's rule shows the notice only below three, which Keyhollow follows. |
| `vault` | `#/vault` | `#/vault` | 0.83 | The same table, columns and filters. The first rows are the same items, ACME Markets to Amtrak; the counts differ (130 against 103) because the free organization holds two of the household's six shared folders. |
| `vault-folders-chip` | `#/vault` | `#/vault` | 0.83 | The My folders menu is open on both sides. Bitwarden's menu folds the nested Taxes folder into Finance and counts 20 items there; Keyhollow lists Taxes under Finance and counts each folder on its own, 15 and 5. No folder counts every item outside a folder on both sides, 57 of 103 and 84 of 130. |
| `vault-row-menu` | `#/vault` | `#/vault` | 0.84 | The Options menu of Amazon is open on both sides with the same entries. Bitwarden marks Archive with an upgrade sign, because the free account has no Premium. |
| `vault-selection` | `#/vault` | `#/vault` | 0.83 | ACME Markets and Adobe are ticked and the bulk action bar shows on both sides. The saved page keeps no ticks, so Bitwarden's boxes look empty. |
| `vault-customize` | `#/vault` | `#/vault` | 0.83 | The same dialog with the three column switches. |
| `new-menu` | `#/vault` | `#/vault` | 0.84 | The same Add menu: Login, Card, Identity, Note, SSH key, then Folder and Shared folder. |
| `my-vault` | `#/vault/my-vault` | `#/vault/my-vault` | 0.85 | The same 86 personal items in the same order. |
| `org-vault` | `#/vault/organization-1` | `#/vault/<organizationId>` | 0.85 | The same table. Keyhollow lists 44 items in six shared folders; Bitwarden lists 17 in Household and Travel. |
| `shared-folders` | `#/vault/organization-1/shared-folders` | `#/vault/<organizationId>/shared-folders` | 0.48 | The same table. Keyhollow has six shared folders; the free organization allows two. |
| `shared-folder` | `#/vault/organization-1/shared-folders/collection-1` | `#/vault/<organizationId>/shared-folders/<collectionId>` | 0.85 | Household with the same breadcrumb line and table. |
| `my-folders` | `#/folders` | `#/folders` | 0.94 | The same seven folders, Finance with one nested folder. Keyhollow shows the item count at the end of the toolbar. |
| `folder` | `#/folders/folder-1` | `#/folders/<folderId>` | 0.89 | Finance with its child folder Taxes above the table, as on Bitwarden. |
| `folder-dialog` | `#/vault` | `#/vault` | 0.83 | The same empty Add folder dialog, centred at the same width. |
| `archive` | `#/vault/archive` | `#/vault` | 0.95 | Different states by plan. The free test account gets Bitwarden's upgrade prompt; the household has Premium, so Keyhollow lists its four archived items. |
| `trash` | `#/vault/trash` | `#/vault/trash` | 0.87 | The same three items. Peacock's shared folder reads Household on Bitwarden and Streaming in Keyhollow, because Streaming is not one of the free organization's two shared folders. |
| `item-login-view` | `#/vault?itemId=item-1&action=view` | `#/vault?itemId=<itemId>&action=view` | 0.90 | The same dialog and sections. Keyhollow shows the username and website, which the saved page drops; Bitwarden's dates are the import date. |
| `item-login-edit` | `#/vault?itemId=item-1&action=edit` | `#/vault?itemId=<itemId>&action=edit` | 0.91 | The same form. The saved page keeps no field values. |
| `item-password-history` | `#/vault?itemId=item-1&action=view` | `#/vault?itemId=<itemId>&action=view` | 0.95 | The same dialog over the item. Bitwarden prints the old passwords in colour; Keyhollow shows dots with a reveal button, because every reveal of an item secret goes through keyhollow.item.reveal and records its event. |
| `item-card-view` | `#/vault?itemId=item-32&action=view` | `#/vault?itemId=<itemId>&action=view` | 0.74 | The same sections. Bitwarden shows the Visa logo as the item's icon; Keyhollow shows a card icon. |
| `item-card-edit` | `#/vault?itemId=item-32&action=edit` | `#/vault?itemId=<itemId>&action=edit` | 0.83 | The same form and sections. |
| `item-identity-view` | `#/vault?itemId=item-38&action=view` | `#/vault?itemId=<itemId>&action=view` | 0.83 | The same sections: Personal details, Identification and Contact info. |
| `item-identity-edit` | `#/vault?itemId=item-38&action=edit` | `#/vault?itemId=<itemId>&action=edit` | 0.73 | The same form and sections. |
| `item-note-view` | `#/vault?itemId=item-46&action=view` | `#/vault?itemId=<itemId>&action=view` | 0.82 | The same note with its custom fields. |
| `item-note-edit` | `#/vault?itemId=item-46&action=edit` | `#/vault?itemId=<itemId>&action=edit` | 0.83 | The same form with Additional options and Custom fields. |
| `item-sshkey-view` | `#/vault?itemId=item-131&action=view` | `#/vault?itemId=<itemId>&action=view` | 0.82 | The same sections. The keys are new made-up values, so the public key and fingerprint differ. |
| `item-sshkey-edit` | `#/vault?itemId=item-131&action=edit` | `#/vault?itemId=<itemId>&action=edit` | 0.83 | The same form. |
| `sends` | `#/sends` | `#/sends` | 0.97 | The same table. Keyhollow lists the household's three current Sends, one of them a file Send, which needs Premium; Bitwarden lists the four text Sends made for the capture. Keyhollow's Type filter shows because the household has Premium, and Bitwarden hides it on a free account. |
| `send-view` | `#/sends` | `#/sends` | 0.38 | The drawer is 672 px wide and narrows the list on both sides. The Send link is masked on Bitwarden's side; the saved page keeps no field values. |
| `send-new` | `#/sends` | `#/sends` | 0.38 | The same empty New text drawer. |
| `generator-password` | `#/tools/generator` | `#/tools/generator` | 1.00 | The same toggle, value box and two option cards, Length and Include. |
| `generator-passphrase` | `#/tools/generator` | `#/tools/generator` | 1.00 | The same page with three words. |
| `generator-username` | `#/tools/generator` | `#/tools/generator` | 1.00 | The same page with Random word. |
| `generator-history` | `#/tools/generator` | `#/tools/generator` | 0.83 | The same dialog. Keyhollow holds the household's history; Bitwarden holds only the values generated while capturing. |
| `import` | `#/tools/import` | `#/tools/import` | 0.17 | The pages read alike, with 24 px Destination and Data headings. The score is low because the measure reads Keyhollow's three form sections as a list and Bitwarden's as separate blocks, so the two pages share few measured structures. |
| `reports` | `#/reports` | `#/reports` | 1.00 | The same six cards with Bitwarden's pictures. On the free account five cards are greyed with an upgrade sign; the household has Premium, so Keyhollow's are open. |
| `report-exposed-passwords` | `#/reports/exposed-passwords-report` | `#/reports` | 0.31 | Different states by plan: Bitwarden's upgrade prompt over Reports against Keyhollow's report with its results. |
| `settings-account` | `#/settings/account` | `#/settings/account` | 1.00 | The same sections: the profile with avatar and fingerprint phrase, Change email and Danger zone. The fingerprint phrase is masked on Bitwarden's side. |
| `security-session-timeout` | `#/settings/security/session-timeout` | `#/settings/security/session-timeout` | 0.34 | The same tab with Timeout 1 hour and action Lock. |
| `security-master-password` | `#/settings/security/password` | `#/settings/security/password` | 0.93 | The same form, with Log in with passkey below it on both sides. |
| `security-two-step` | `#/settings/security/two-factor` | `#/settings/security/two-factor` | 1.00 | The same warning and providers. Bitwarden draws a picture for each provider where Keyhollow shows an icon; the household's account has the authenticator app turned on. |
| `security-devices` | `#/settings/security/device-management` | `#/settings/security/device-management` | 0.51 | The same table. Keyhollow lists the account's four devices; Bitwarden lists the browsers used for the capture. |
| `security-keys` | `#/settings/security/security-keys` | `#/settings/security/security-keys` | 0.34 | The same sections. The test account uses Argon2id, which shows four settings in a grid; the household uses PBKDF2, which shows one, so the measure finds a card grid only on Bitwarden's side. |
| `domain-rules` | `#/settings/domain-rules` | `#/settings/domain-rules` | 1.00 | The same custom rule and global list. |
| `emergency-access` | `#/settings/emergency-access` | `#/settings/emergency-access` | 0.80 | Different states by plan. The free account sees the upgrade sign and no contacts; Keyhollow lists the household's three contacts and two grants. |
| `go-premium` | `#/settings/subscription/premium` | `#/settings/subscription/premium` | 0.41 | Different pages by plan. Bitwarden shows Go Premium to the free account; Keyhollow sends an account that already has Premium, through Families, to the vault, as Bitwarden does. |
| `billing-history` | `#/settings/subscription/billing-history` | `#/settings/subscription/billing-history` | 0.94 | The same tab with no invoices. Keyhollow's footnote says it takes no real payment. |
| `account-menu` | `#/vault` | `#/vault` | 0.96 | The same menu at the foot of the side navigation. Keyhollow's Get help and Get the apps say that they are not available in Keyhollow, because they open outside sites. |
| `product-switcher` | `#/vault` | `#/vault` | 0.95 | The same switcher: Password Manager, Admin Console and Secrets Manager. |
| `admin-vault` | `#/organizations/organization-1/vault` | `#/organizations/<organizationId>/vault` | 0.65 | The same filters and table. Keyhollow lists six shared folders; the free organization has two. |
| `admin-members` | `#/organizations/organization-1/members` | `#/organizations/<organizationId>/members` | 0.50 | The same table. Keyhollow's household lists five members across the statuses; the free organization has two. |
| `admin-member-menu` | `#/organizations/organization-1/members` | `#/organizations/<organizationId>/members` | 0.49 | The same Options menu of Sofia Castillo. |
| `admin-member-edit` | `#/organizations/organization-1/members` | `#/organizations/<organizationId>/members` | 0.82 | The same Edit member dialog on the Details tab. |
| `admin-event-logs` | `#/organizations/organization-1/reporting/events` | `#/organizations/<organizationId>/reporting/events` | 1.00 | The same upgrade state with five example rows, because neither Free nor Families stores event logs. Different states by plan. |
| `admin-reports` | `#/organizations/organization-1/reporting/reports` | `#/organizations/<organizationId>/reporting/reports` | 1.00 | The same six cards with Bitwarden's pictures. On Free five carry an upgrade sign; on Families they are open. Member access is greyed on both, because it needs Enterprise. |
| `admin-report-upgrade` | `#/organizations/organization-1/reporting/reports/exposed-passwords-report` | `#/organizations/<organizationId>/reporting/reports` | 0.17 | Different states by plan: Bitwarden's upgrade dialog against Keyhollow's organization report with its results, because Families includes the five reports. |
| `admin-member-access` | `#/organizations/organization-1/reporting/reports` | `#/organizations/<organizationId>/reporting/reports` | 1.00 | The same upgrade dialog over Reports, with the buttons stacked. Different states by plan. |
| `admin-subscription` | `#/organizations/organization-1/billing/subscription` | `#/organizations/<organizationId>/billing/subscription` | 0.51 | Different subscriptions: Bitwarden's free organization against Keyhollow's Families card. Its picture still shows 1 GB of storage; plans have included 5 GB since then, which changes only that sentence and no layout fact. |
| `admin-billing-history` | `#/organizations/organization-1/billing/history` | `#/organizations/<organizationId>/billing/history` | 0.47 | The same sections. Keyhollow lists the household's two paid invoices; the free organization has none. |
| `admin-org-info` | `#/organizations/organization-1/settings/account` | `#/organizations/<organizationId>/settings/account` | 0.51 | The same sections. Delete organization and Purge vault work in Keyhollow, each after the master password. |
| `admin-import` | `#/organizations/organization-1/settings/tools/import` | `#/organizations/<organizationId>/settings/tools/import` | 0.49 | The same form with 24 px headings. As with import, the measure reads Keyhollow's sections as a list. |

## The 11 pairs that are not scored

On these pages Bitwarden shows fewer than 12 pieces of text in its main area and no list or card grid, so `layout_compare.py` has nothing to score. They are the sign-in pages and some short forms. Each picture shows Bitwarden's first screen on the left and Keyhollow's on the right.

| Pair | Keyhollow page | Bitwarden page | Pictures | What differs, and why |
| :--- | :--- | :--- | :--- | :--- |
| `export` | `#/settings/export` | `#/settings/export` | [export.jpg](unscored/export.jpg) | The same form: Export from, File format and Export. |
| `report-data-breach` | `#/reports/breach-report` | `#/reports/breach-report` | [report-data-breach.jpg](unscored/report-data-breach.jpg) | The same form with the Email field and Check breaches. |
| `appearance` | `#/settings/appearance` | `#/settings/appearance` | [appearance.jpg](unscored/appearance.jpg) | The same three settings. Keyhollow has website icons turned on, as Bitwarden's default is. |
| `payment-details` | `#/settings/subscription/payment-details` | `#/settings/subscription/payment-details` | [payment-details.jpg](unscored/payment-details.jpg) | The same tab with no payment method. Keyhollow's Add payment method takes a synthetic test card; Add credit writes beside it that credit is bought through outside services, and a note says that Keyhollow takes no real payment. |
| `admin-payment-details` | `#/organizations/organization-1/billing/payment-details` | `#/organizations/<organizationId>/billing/payment-details` | [admin-payment-details.jpg](unscored/admin-payment-details.jpg) | The same sections. The household pays by a test card, so Keyhollow shows it with Change payment method beside it; the free organization has no payment method. Keyhollow's Add billing address works, and Add credit writes its reason beside it. |
| `admin-export` | `#/organizations/organization-1/settings/tools/export` | `#/organizations/<organizationId>/settings/tools/export` | [admin-export.jpg](unscored/admin-export.jpg) | The same form for the organization. |
| `lock` | `#/lock` | `#/lock` | [lock.jpg](unscored/lock.jpg) | The same card and buttons, with a padlock picture above the heading and light line drawings in the lower corners on both sides. The drawings are Keyhollow's own. |
| `login-email` | `#/login` | `#/login` | [login-email.jpg](unscored/login-email.jpg) | The same email step, with a picture of a safe above the heading and light line drawings in the lower corners on both sides. Keyhollow writes the reasons of Log in with passkey and Use single sign-on under the two buttons. |
| `login-password` | `#/login` | `#/login` | [login-password.jpg](unscored/login-password.jpg) | The same password step. Bitwarden also shows "New to Bitwarden? Create account" under the card; Keyhollow shows it on the email step. |
| `hint` | `#/hint` | `#/hint` | [hint.jpg](unscored/hint.jpg) | The same Request password hint form. |
| `login-device` | `#/login-with-device` | `#/login-with-device` | [login-device.jpg](unscored/login-device.jpg) | The same Request sent card and fingerprint phrase. Keyhollow sets the text left-aligned in the card. |

## Pages that are not compared

| Pair | Keyhollow page | Why there is no Bitwarden capture |
| :--- | :--- | :--- |
| `report-reused-passwords` | `#/reports/reused-passwords-report` | Needs Premium; the free account sees the same upgrade prompt as report-exposed-passwords. |
| `report-weak-passwords` | `#/reports/weak-passwords-report` | Needs Premium; the free account sees the same upgrade prompt as report-exposed-passwords. |
| `report-unsecured-websites` | `#/reports/unsecured-websites-report` | Needs Premium; the free account sees the same upgrade prompt as report-exposed-passwords. |
| `report-inactive-two-step` | `#/reports/inactive-two-factor-report` | Needs Premium; the free account sees the same upgrade prompt as report-exposed-passwords. |
| `security-passkeys` | `#/settings/security/password` | Bitwarden has no Passkeys tab. Its Security tabs are Session timeout, Master password, Two-step login, Devices and Keys, and "Log in with passkey" sits under the Change master password form. The saved security-passkeys.mhtml is the Master password tab again, so this pair is not measured; security-master-password covers it. Keyhollow now matches: its Passkeys tab was removed and the section moved under the master password form. |
| `emergency-access-vault` | `#/settings/emergency-access/emergency-3` | Needs Premium and someone who named the account holder as a contact. |
| `premium-membership` | `#/settings/subscription/user-subscription` | Not offered: the free account has no personal subscription. |
| `admin-groups` | `#/organizations/organization-1/groups` | Refused the same way; the free plan has no groups and no Groups entry. |
| `admin-policies` | `#/organizations/organization-1/settings/policies` | Refused with "Access denied"; the free plan has no Policies entry. |
| `admin-two-step` | `#/organizations/organization-1/settings/two-factor` | Refused the same way. |
| `two-step` | `#/2fa` | Appears only after logging in to an account with two-step login turned on. |
