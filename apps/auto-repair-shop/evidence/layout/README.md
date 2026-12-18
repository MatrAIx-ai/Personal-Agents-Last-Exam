# Layout comparison with the reference

The booking page of this App, measured against the reference product's live booking page, with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). The skill measures in a real browser the structure each page was laid out with (a bar at the top, a side rail, columns, the content column, repeated blocks, the share of pictures) and scores how far the two agree. It says nothing about whether controls work; that is the browser sequences in [../gui/README.md](../gui/README.md).

| Pair | Reference page | This App's page | Score |
| :--- | :--- | :--- | :--- |
| `services` | Tekmetric Online Booking, the page a shop's customer books on, at its list of services: [booking.tekmetric.com/?shop=a895cc57-…](https://booking.tekmetric.com/?shop=a895cc57-db2b-442d-9b75-f7e8a8c4edf4) | The booking page at its list of services: `/book/lkf-4471` | **1.00** |
| | | Average, one pair, scored | **1.00**, pass (pass mark 0.50) |

Both pages are a narrow card in the middle of the window, with a picture and the shop's name at its head, a list of services under it and one button at its foot. Neither has a bar across the top, a side rail, columns, a grid of cards or a list of wide rows, so three facts are compared: where the text starts (448 px on both), how wide it runs (377 px here, 353 px there) and the share of the window that is a picture (10% on both). The similarity is 0.979 and the score, after the skill's ceiling of 0.97, is 1.00.

## Which pages are measured, and which are not

The six views of this App serve the four workflows. One of their pages can be opened on the reference without a customer's record; the others are N/A, each with its reason.

| Workflow | Main page here | The reference's page | Measured |
| :--- | :--- | :--- | :--- |
| 2, appointments | The booking page | Tekmetric Online Booking: public, no sign-in. A shop links it from its own website | Yes: the pair above |
| 3, estimates and authorization | Estimate & repair | The estimate a customer opens to approve or decline work | N/A. It opens only from a link the shop sends to one of its own customers for one repair order; there is no public address and no demonstration account. Compared by eye with the vendors' own documentation pictures in [../reference-comparison.md](../reference-comparison.md) |
| 4, invoice and payment | Invoice & payment | The invoice a customer opens to pay | N/A, for the same reason. Compared by eye in the same file |
| 3, estimates and authorization | Review the estimate (M4) | The same estimate a customer opens, where the jobs are marked and authorized with one button | N/A, for the same reason as Estimate & repair. Compared by eye with B1, B2, C1 and C2 (pair 11 of the comparison file) |
| 1, vehicles, history and shop rules | My garage (M4) | None: neither Tekmetric nor Shopmonkey has a page where a customer browses a vehicle's history; their history screens are the shop staff's | N/A: there is no original page to measure (pair 12) |
| 1, vehicles, history and shop rules | Activity (M4) | The shop's text messages to its customer, which are not a page | N/A: compared by eye with A3 (pair 13) |

Two more states of the booking page are not in the measured list, each for a stated reason:

- **The reference's first screen in one of its two forms** ("What brings you in?", two rows). It holds fewer than twelve pieces of text, so the skill finds no content column and cannot score it. The list of services, one click further, is the state measured.
- **The reference's later steps.** They are reached by pressing Continue on a real shop's booking page, which sends a form to that shop. That was not done, so those steps were neither seen nor measured. This App's own second and third steps are in the browser sequences ([appointments-07](../gui/appointments-07.png), [appointments-08](../gui/appointments-08.png)).

A help article is not used as a substitute page in the score, as `docs/gui-standard.md` requires.

## The reference page

The shop whose page is measured is the one whose booking ID Tekmetric prints in its own help article [Installing Tekmetric Online Booking](https://support.tekmetric.com/hc/en-us/articles/28473625801623-Installing-Tekmetric-Online-Booking) (read 2026-12-02), in the sample code a shop pastes into its website. Its booking page is public: it is what the article's "direct link" opens. Nothing was typed into it and nothing was sent. In one of the page's two forms the script clicks the row "Select service(s)" to see the list; it does not choose a service and does not press Continue.

**Two forms.** The product serves the page in one of two forms and chooses itself which. In one the list of services is on the first screen, under a box for free text; in the other the first screen asks "What brings you in?" and "Select service(s)" leads to the list. `dev/layout-reference.py` brings either to the list and prints which it met. The run kept here met the first form. Measured against the second form on the same day, the text runs 300 px wide and the score is 0.96 (similarity 0.932).

**The picture.** The head of the reference page is a photograph of a person at work. The page is measured first, exactly as it is served, and only then is the photograph replaced by a plain shade, with a line that says so, before the page's picture is taken. The facts in `reference.json` are those of the unchanged page; the picture share of 10% is the photograph's.

The approved proposal says the cited pages are interaction references and are not copied as screenshots. `docs/gui-standard.md` asks for this report, which shows the reference beside the implementation, so one picture of the reference's public page is in the package for that purpose. The fourteen published pictures the other views are compared with are in [../reference/](../reference/README.md). If maintainers prefer, it can be removed; the measured facts and the score do not depend on it.

## Differences, and why

| Fact or feature | Here | Reference | Why |
| :--- | :--- | :--- | :--- |
| Content width | 377 px | 353 px (300 px in the other form) | A service's description runs up to its choice mark here; the reference's lines are shorter |
| Body text size (listed, not scored) | 14 px | 16 px | The portal's pages use 14 px throughout |
| One service or several | One service, marked with a round mark | Any number, each with a tick box | An appointment of this App has one service type (approved data model) |
| "Find my vehicle" and a box for free text on the first screen | Not there. The head names the vehicle; what the shop should look at is asked in the last step | There | The customer is already in their account with a vehicle chosen, and the concerns belong to the appointment that is sent in the last step |
| The picture at the head | A drawing of a repair bay, this package's own work | A photograph | No third party's photograph is used on the page |

## Files

| File | What it is |
| :--- | :--- |
| [reference.json](reference.json) | The measured facts of the reference page |
| [candidate.json](candidate.json) | The measured facts of this App's page |
| [layout-compare.txt](layout-compare.txt) | The score, fact by fact, and the verdict |
| [report/index.html](report/index.html) | The report page: the pair side by side, with its score and its table of facts. It loads nothing from elsewhere. GitHub shows an HTML file as source, so open it from a checkout |
| `report/shots/` | The two pictures the report shows: each page at 1280 by 900. [The reference](report/shots/ref-f13bd41f98f1bcb8f3cbb404812c25b945ea2ef73e4a3d6a663a0b33d6c6b2dc.jpg), [this App](report/shots/app-1fe49215b32552016c85be0e7cde37e56aee47714cdba30fbccc4aa5f360283e.jpg) |

## How it was measured

Measured on 2026-12-02, from the commit that contains these files. This App's page was measured again on 2026-12-03 with Google Chrome 158.0.8127.108, after the car in the drawing at the head of the booking page was redrawn: its facts in `candidate.json`, the scores in `layout-compare.txt` and the reference side are unchanged, and only this App's picture in `report/shots/` and the report's date changed.

| | |
| :--- | :--- |
| App | `auto-repair-shop` 1.0.0 on public runtime 1.6.0, Core API 1.2.0 |
| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, started by `dev/serve.cjs` |
| Run measured | run `serve-layout`, profile `sandbox`, the packaged seed `fixtures/minimal.json` (synthetic account `ars-amara`, clock 2026-03-02T07:30:00-05:00), freshly loaded and unchanged |
| Browser | Google Chrome 158.0.8127.107, headless, driven by Playwright 1.56.0 for Python (Python 3.14.3) |
| Viewport | 1280 by 900 on both sides, device scale factor 1 |
| Settle time | reference: 4,000 ms after load, then until the list of services is drawn, then 1,500 ms; this App: 2,500 ms |
| Skill | `gui-layout-compare`, facts version 9, pass mark 0.50, ceiling 0.97 (its defaults) |

The commands, from this directory, with the skill's scripts in `K=<checkout>/skills/env/skills/gui-layout-compare/scripts`:

```sh
# Step 2, the reference side. The skill's own measurement; the wrapper brings the page to its list of
# services and takes the photograph out of the picture.
python3 ../../dev/layout-reference.py reference.json --shots shots-ref

# Step 2, this App. In another terminal: node ../../dev/serve.cjs --port 4392 --run serve-layout
python3 $K/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 2500 --shots shots-app \
  --first "<the access link serve.cjs printed>" "services=http://127.0.0.1:4392/book/lkf-4471"

# Step 3: score, and write report/
python3 $K/layout_compare.py reference.json candidate.json \
  --title "Auto Repair Shop Portal and Tekmetric Online Booking" > layout-compare.txt
```

`shots-ref/` and `shots-app/` are where step 2 writes its pictures. Step 3 copies them into `report/shots/`, and only that copy is kept here, so each picture is in the package once. To score again from the two JSON files without touching the report, add `--no-report` to step 3.

## Limits

- One pair. The other pages cannot be opened on the reference or have no page there, so their layout is compared by eye and not scored.
- The score compares structure only: three facts here, because both pages are a single narrow card. It does not see type, colour, wording or the order of the rows.
- The reference page is a live page of a product that changes; the form it is served in is the product's choice. A later measurement can differ. `reference.json` keeps what was measured on the day.
- Measured in one browser at one window size. The page at phone width is in the browser sequences ([phone-03](../gui/phone-03.png)), not in this comparison.
