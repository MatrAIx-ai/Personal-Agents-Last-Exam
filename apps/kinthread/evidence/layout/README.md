# Kinthread layout comparison

Status: **pending**. No pair is scored yet, so there is no layout result to report.

Kinthread models the group side of [WhatsApp Web](https://web.whatsapp.com/): the chat list, a group's conversation pane with its system lines and pinned message, the Group info drawer, member info, group permissions, and Media, links and docs. Every one of those pages needs a WhatsApp account linked from a phone. No account was linked or created for this work, and no page was saved from anyone's private session. The Kinthread side of each planned pair is measured and committed here, so the comparison needs only the reference captures described in the [capture checklist](capture-checklist.md).

## What the public pages allow

The only WhatsApp Web pages that open without a linked phone are the sign-in pages. They were measured on 3 December 2026 at 1440 x 900, 1280 x 800 and 390 x 844 with the same scripts and settings as below:

| Page | Structures the page has | Scorable |
| --- | --- | --- |
| `https://web.whatsapp.com/` (scan to log in) at 1440 and 1280 | one content column, content start and width, picture share | yes, but 5 of 13 structures |
| `https://web.whatsapp.com/` (scan to log in) at 390 | one column, picture share | no content column, so unscored |
| "Log in with phone number" state at every width | one column | no content column, so unscored |

Kinthread has no sign-in page of its own. The shared Web Host authenticates the browser with its access link, and the bound account is shown in the chat list footer. Pairing a Kinthread page against a sign-in page would compare two different pages, and with at most 5 of 13 structures it would not count as a measurement under the review bar on #86. These pages are therefore left out of the measurement lists. Their screenshots are not committed because they show a live sign-in QR code.

## Planned pairs

Viewports: 1440 x 900 and 1280 x 800. WhatsApp Web is a desktop product; on a phone people use the WhatsApp app instead. Kinthread's own 390 x 844 layout is checked by the browser test and shown in [10-mobile.png](../screens/10-mobile.png), with no reference pair.

| Pair | Kinthread page (demo run) | WhatsApp Web page and state | Kinthread facts |
| --- | --- | --- | --- |
| chats | `/` | Chat list, no chat open | measured |
| group | `/groups/grp-osei-care` | A group chat open, with system lines and a pinned message | measured |
| info | `/groups/grp-osei-care/info` | Group info drawer open | measured |
| vault | `/groups/grp-osei-care/vault` | Group info, Media, links and docs, Docs tab | measured |
| note | `/groups/grp-osei-care/note` | Group info with the group description editor open | measured |
| settings | `/settings` | Settings, Account | measured |
| member | Group info with one member open | Contact info opened from Group info | to measure with a script, since it is a click state |
| remove-confirm | "Remove member" dialog | "Remove ... from the group?" dialog | to measure with a script |
| refused | Reveal refused for a member without a grant | Group info as a non-admin when only admins can edit, showing the refusal | to measure with a script |
| vault-empty | A group's vault with no items | Docs tab of a group with no documents | needs a demo group with an empty vault |
| search-empty | Chat search with no match | Chat search with no match | to measure with a script |
| checklist | `/groups/grp-osei-care/checklist` | N/A. WhatsApp Web has no checklist page. Polls and events are posted as messages and follow a different workflow, so they are not this page. | not measured |

The click states will be measured with a Playwright script that reaches the state and evaluates `FACTS` from `layout_facts.py`, as the skill describes, once their references exist.

One risk is worth stating now. Both products are two-pane messaging layouts with a narrow chat list, so the measured Kinthread pages expose 5 to 7 of the 13 structures (columns, content start and width, the right drawer, picture share, and list rows on Settings). WhatsApp's signed-in pages are likely to be similar. If a captured pair falls under the 8-structure rule, that will be raised with the reviewer together with the scores.

## Capture details for the Kinthread side

- App commit: `b35fb8f` on `environment-proposal/kinthread-family-chat`. The GUI files are unchanged after it.
- Host: `runtime/web/server.cjs` from public runtime 1.6.0, Node v24.22.1.
- Browser: Google Chrome 156.0.8078.47, headless, through Python Playwright 1.56.0 (`tests/gui_layout_compare/requirements.txt`).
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
  chats="$ORIGIN/" group="$G" info="$G/info" vault="$G/vault" note="$G/note" settings="$ORIGIN/settings"
```

When the references exist, measure them with the same names and viewport, then score:

```sh
python3 $S/layout_facts.py reference.json --width 1440 --height 900 --settle-ms 4000 --shots shots-ref \
  chats=file:///PATH/chats-1440.mhtml group=file:///PATH/group-1440.mhtml info=file:///PATH/info-1440.mhtml \
  vault=file:///PATH/vault-1440.mhtml note=file:///PATH/note-1440.mhtml settings=file:///PATH/settings-1440.mhtml
python3 $S/layout_compare.py reference.json candidate-1440x900/candidate.json --title "Kinthread and WhatsApp Web (1440 x 900)" > layout-compare.txt
```

The MHTML files stay outside the repository, as the skill requires.
