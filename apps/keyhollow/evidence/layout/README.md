# Layout comparison with the Bitwarden web vault

All ten layout pairs of the plan are scored, and the average is 0.69 against a pass mark of 0.50, so the run passes. The report page is [report/index.html](report/index.html). It opens from a checkout, because GitHub shows an HTML file as source. The text output is [layout-compare.txt](layout-compare.txt), and the measured facts are in [reference.json](reference.json) and [candidate.json](candidate.json).

The score is a floor, not the review's verdict. The table below records, for each pair, what still differs when the two pages are set side by side, and why.

## How the run was made

- **App:** Keyhollow 1.0.0 at commit `74b1edd52c5b0fbac70fa8d18f20e6f90953f7e2`, served by the public runtime 1.6.0 Web Host with `node apps/keyhollow/dev/serve.cjs --run layout-family --port 8791 --state-dir <temporary folder>`, on Node 24.11.1.
- **Browser:** Google Chrome 159.0.8154.60, driven by Playwright 1.60.0 for Python. The viewport is 1440 by 900, and each page settles for 1,500 milliseconds before it is measured.
- **Keyhollow's side:** the new run `layout-family`, which loads the family evaluation dataset at its clock, 2026-12-31T18:00:00-05:00. The pages are seen as Nadia Brennan, organizer of the Brennan household. The item pair uses Ridely, `item-3`.
- **Bitwarden's side:** a free Bitwarden account made for this comparison on 16 December 2026. Its name is Nadia Brennan, the made-up organizer above. It has a free organization, Brennan household, whose only member is the account itself. It holds only made-up entries, imported from two files: 11 personal items in three folders and 7 organization items in one shared folder. It also has three made-up text Sends and one item in the trash. No invitation was sent, no Send link was shared, and nothing reached another person.
- **Saving and masking:** each page was saved in Chrome with "Save as, Webpage, Single File". Before measuring, the account's email address was replaced with `nadia.brennan@mail.example` in a copy of each page. The saved pages and the masked copies stay in the author's raw folder, `keyhollow-sources/bitwarden-pages` and `keyhollow-sources/bitwarden-pages-masked`, outside the repository. `reference.json` names each masked copy under `file:///keyhollow-sources/`, in place of the author's local path.

From the repository root, with Playwright for Python installed:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/keyhollow/evidence/layout/reference.json --width 1440 --height 900 --browser chrome --settle-ms 1500 --shots <pictures folder> vault=file:///<raw folder>/bitwarden-pages-masked/vault.mhtml item=file:///<raw folder>/bitwarden-pages-masked/item.mhtml edit=file:///<raw folder>/bitwarden-pages-masked/edit.mhtml links=file:///<raw folder>/bitwarden-pages-masked/links.mhtml members=file:///<raw folder>/bitwarden-pages-masked/members.mhtml access=file:///<raw folder>/bitwarden-pages-masked/access.mhtml reports=file:///<raw folder>/bitwarden-pages-masked/reports.mhtml emergency=file:///<raw folder>/bitwarden-pages-masked/emergency.mhtml trash=file:///<raw folder>/bitwarden-pages-masked/trash.mhtml activity=file:///<raw folder>/bitwarden-pages-masked/activity.mhtml
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/keyhollow/evidence/layout/candidate.json --width 1440 --height 900 --browser chrome --settle-ms 1500 --shots <pictures folder> --first "<access link the launcher prints>" vault="http://127.0.0.1:8791/#/vault" item="http://127.0.0.1:8791/#/item/item-3" edit="http://127.0.0.1:8791/#/item/item-3/edit" links="http://127.0.0.1:8791/#/links" members="http://127.0.0.1:8791/#/organization/members" access="http://127.0.0.1:8791/#/organization/vaults" reports="http://127.0.0.1:8791/#/reports" emergency="http://127.0.0.1:8791/#/emergency" trash="http://127.0.0.1:8791/#/trash" activity="http://127.0.0.1:8791/#/activity"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/keyhollow/evidence/layout/reference.json apps/keyhollow/evidence/layout/candidate.json --title "Keyhollow and the Bitwarden web vault" > apps/keyhollow/evidence/layout/layout-compare.txt
```

## The ten pairs

Bitwarden's addresses are shown with account and item identifiers replaced by `<id>`. The times are when each page was saved, in UTC.

| Pair | Keyhollow page | Bitwarden page, saved on 16 December 2026 | Score | What still differs by eye, and why |
| :--- | :--- | :--- | :--- | :--- |
| `vault` | `#/vault` | `#/vault`, 07:32 | 0.67 | Bitwarden's current vault puts its filters in a row of menus above one full-width table. Keyhollow keeps the vault, type and trash filters in a column beside the list, so the measure finds two columns where Bitwarden has one. The rows, their height and their four cells agree. |
| `item` | `#/item/item-3` | `#/vault?itemId=<id>&action=view`, 07:34 | 0.65 | Bitwarden opens an item in a dialog over the vault list. Keyhollow gives each item a page with its own address, as the plan's routes require, with the fields, revisions and flags on it. Its rows are therefore taller, 112 against 56 pixels, and the filter column stays. |
| `edit` | `#/item/item-3/edit` | `#/vault?itemId=<id>&action=edit`, 07:35 | 0.74 | As with `item`, Bitwarden edits in a dialog over the list, and Keyhollow edits on a page of its own. |
| `links` | `#/links` | `#/sends`, 08:19, with three Sends | 0.50 | Each Keyhollow share link copies one vault item, with a recipient, an expiry, a view count and a status, because workflow 4 reads all of them. Its rows therefore carry seven cells where a Send row carries two, its name and deletion date. The rows' width and height agree. |
| `members` | `#/organization/members` | `#/organizations/<id>/members`, 07:37 | 0.44 | Bitwarden lists only the account itself, because the plan sends no invitation. One row is not a list, so the measure finds none there, while Keyhollow lists the household's five members. The content start and width agree. |
| `access` | `#/organization/vaults` | `#/organizations/<id>/vault`, 07:38 | 0.84 | Bitwarden calls its shared vaults "shared folders" and holds two, the free plan's limit. Keyhollow lists the household's shared vaults with each member's level. The rows agree in height and in their five cells. |
| `reports` | `#/reports` | `#/reports`, 07:38 | 0.85 | Both pages are a grid of report cards, three across. On a free account Bitwarden shows six cards, five of them with a premium badge, and only the Data breach report is free. Keyhollow shows five cards, each with a count. Its "Known to former members" card has no Bitwarden counterpart. Bitwarden's unsecured websites and inactive two-step login cards have no Keyhollow report, because every saved site is HTTPS and the App keeps no list of sites that offer two-step login. |
| `emergency` | `#/emergency` | `#/settings/emergency-access`, 07:38 | 0.77 | Saved as a free account sees it: a premium badge, a disabled button to add a contact, and no contacts. Keyhollow lists the household's arrangements and their requests, which workflow 7 needs. |
| `trash` | `#/trash` | `#/vault/trash`, 07:39 | 0.47 | Both trashes hold one item. Bitwarden shows it in the full-width vault table, which the measure reads as a list, and Keyhollow shows its one row beside the filter column, which it does not. So the list facts agree 0, while the content start and width agree. |
| `activity` | `#/activity` | `#/organizations/<id>/reporting/events`, 07:39 | 0.90 | Bitwarden's free organization shows sample rows under an upgrade notice. Keyhollow lists the household's own activity. The table layout agrees. |

Several pairs are reported as more alike Bitwarden's vault page than their own. Bitwarden's pages share one frame, a side rail and a full-width table, so most of them measure alike. Each pair was saved in the state the table names, and the report shows both pictures of every pair.

Workflows 3 and 8, site matching and the notices to Mail, have no Keyhollow page. They are not measured by this comparison, and their tests cover them.
