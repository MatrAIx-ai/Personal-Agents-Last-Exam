# Kinthread layout comparison

Status: **incomplete, every planned pair is N/A**. All eight Kinthread pages that can be reached are measured at 1440 x 900 and 1280 x 800 and committed here, including member info and the checklist, which were added on December 9, 2026. [layout-compare.txt](layout-compare.txt) lists each planned pair with its N/A reason, the Kinthread measurements, and the scores of the public WhatsApp pages against every Kinthread page. The report pages are [report-1440x900/](report-1440x900/index.html) and [report-1280x800/](report-1280x800/index.html); open them from a checkout, since GitHub shows their source.

Kinthread models the group side of [WhatsApp Web](https://web.whatsapp.com/): the chat list, a group's conversation pane with its system lines and pinned message, the Group info drawer, member info, group permissions, and Media, links and docs. Every one of those pages needs a WhatsApp account linked from a phone. No account was linked or created for this work, and no page was saved from anyone's private session. The public pages that open without sign-in are marketing pages, Help Center pages and the WhatsApp Web loading screen, so none of them is used as a reference.

## What the public pages give

Measured again on December 9, 2026 against the current Kinthread pages. The table below is from December 3, 2026. On December 9 the most structures any public page shared with a Kinthread page was 4, and the 1440 x 900 download page scored 0.22 against chats. See [layout-compare.txt](layout-compare.txt), section C.

On 3 December 2026, at 1440 x 900 and 1280 x 800, with the same scripts and settings as below, these pages were measured without signing in:

- web.whatsapp.com (the scan-to-log-in page), whatsapp.com home, `/download`, `/channels` and `/communities`.
- The Help Center home and four help articles: create and invite into a group, add and remove group members, link a device, unlink a device.

Every page was scored against every Kinthread page. The full tables, URLs and commands are in [public-reference-scores.md](public-reference-scores.md), and the facts files are in [public-reference/](public-reference/).

| Result | Value |
| --- | --- |
| Most structures a public page shares with a Kinthread page | 7 (communities against Settings), under the bar of 8 |
| Group help article against the group page | 0.15 (1440) and 0.19 (1280), 2 structures |
| Member help article against Group info | 0.16 (1440) and 0.11 (1280), 3 structures |
| web.whatsapp.com sign-in page | unscored, it has no content column, card grid or list the tool counts |
| Highest score on any pair | 0.68 (download page against chats, 1280), 5 structures |

None of this is accepted as a reference. A help article about a step is not that step's page, and the download and communities pages are marketing pages. They share a two-column body and a top bar with Kinthread, which says nothing about a chat list or a Settings screen. They are recorded so a reviewer can see how far the public pages are from the bar. Kinthread has no sign-in page, so the sign-in page is not paired with anything.

## What cannot be referenced publicly

The chat list, an open group conversation, Group info, contact info, the remove confirmation, the admins-only refusal, Media, links and docs (and its empty state), the group description editor, chat search, and Settings all need a signed-in WhatsApp Web session. They are N/A for this submission, with that reason. WhatsApp Web also has no checklist page, which is N/A as before.

An optional procedure for a maintainer who has a test account is in the [capture checklist](capture-checklist.md). If they capture and score those pages with the commands below, the scores can replace the N/A rows.

## Pairs the page models

Reference status for each pair: N/A, signed-in page. Viewports: 1440 x 900 and 1280 x 800. WhatsApp Web is a desktop product; on a phone people use the WhatsApp app instead. Kinthread's own 390 x 844 layout is checked by the browser test and shown in [10-mobile.png](../screens/10-mobile.png), with no reference pair.

| Pair | Kinthread page (demo run) | WhatsApp Web page and state | Kinthread facts |
| --- | --- | --- | --- |
| chats | `/` | Chat list, no chat open | measured |
| group | `/groups/grp-osei-care` | A group chat open, with system lines and a pinned message | measured |
| info | `/groups/grp-osei-care/info` | Group info drawer open | measured |
| vault | `/groups/grp-osei-care/vault` | Group info, Media, links and docs, Docs tab | measured |
| note | `/groups/grp-osei-care/note` | Group info with the group description editor open | measured |
| settings | `/settings` | Settings, Account | measured |
| member | `/groups/grp-osei-care/info?member=person-mercy` | Contact info opened from Group info | measured |
| remove-confirm | "Remove member" dialog | "Remove ... from the group?" dialog | not measured, no reference |
| refused | Reveal refused for a member without a grant | Group info as a non-admin when only admins can edit, showing the refusal | not measured, no reference |
| vault-empty | A group's vault with no items | Docs tab of a group with no documents | not measured, no reference |
| search-empty | Chat search with no match | Chat search with no match | not measured, no reference |
| checklist | `/groups/grp-osei-care/checklist` | N/A. WhatsApp Web has no checklist page. Polls and events are posted as messages and follow a different workflow, so they are not this page. | measured |

Click states would need a Playwright script that reaches the state and evaluates `FACTS` from `layout_facts.py`, as the skill describes.

Kinthread's measured pages expose 5 to 7 of the 13 structures (columns, content start and width, the right drawer, picture share, and list rows on Settings). A signed-in WhatsApp capture would be scored against that, and a pair under the 8-structure rule would be raised with the reviewer together with its scores.

## Capture details for the Kinthread side

- App commit: `39108e94` on `environment-proposal/kinthread-family-chat`, measured again on December 9, 2026 after the GUI changes from the December 9 review. The December 3 public-page tables above are kept for comparison.
- Host: `runtime/web/server.cjs` from public runtime 1.6.0, Node v24.22.1.
- Browser: Google Chrome 156.0.8078.47, headless, through Python Playwright 1.65.3.
- Settle time: 1500 ms.
- Synthetic run: `group-demo`, sandbox profile, started by `node apps/kinthread/gui/demo.cjs` (fixture a-family-care plus the groups from b-school-parents and c-friends), fresh state directory.
- The access token is not stored in the facts files. The port in their URLs is the one the Host picked for that run.

## Commands

From the repository root, start the demo and keep its printed access link:

```sh
node apps/kinthread/gui/demo.cjs
```

With `ACCESS` set to the printed link and `ORIGIN` to its origin, for each viewport (1440 x 900 shown; 1280 x 800 in `candidate-1280x800/`):

```sh
S=skills/env/skills/gui-layout-compare/scripts
G="$ORIGIN/groups/grp-osei-care"
python3 $S/layout_facts.py candidate.json --width 1440 --height 900 --settle-ms 1500 --shots shots-app --first "$ACCESS" \
  chats="$ORIGIN/" group="$G" info="$G/info" member="$G/info?member=person-mercy" \
  vault="$G/vault" note="$G/note" checklist="$G/checklist" settings="$ORIGIN/settings"
```

If a maintainer captures signed-in references, measure them with the same names and viewport, then score:

```sh
python3 $S/layout_facts.py reference.json --width 1440 --height 900 --settle-ms 4000 --shots shots-ref \
  chats=file:///PATH/chats-1440.mhtml group=file:///PATH/group-1440.mhtml info=file:///PATH/info-1440.mhtml \
  vault=file:///PATH/vault-1440.mhtml note=file:///PATH/note-1440.mhtml settings=file:///PATH/settings-1440.mhtml
python3 $S/layout_compare.py reference.json candidate-1440x900/candidate.json --title "Kinthread and WhatsApp Web (1440 x 900)" > layout-compare.txt
```

The MHTML files stay outside the repository, as the skill requires.
