# Visitwise

Visitwise is a doctor search and booking App for the PALE Environment Track, laid out like [Zocdoc](https://www.zocdoc.com/) under its own name and logo. A person, or an agent acting for them, finds a clinician in one of ten U.S. cities who takes their plan and has a time that fits, books it for themselves or a family member, and deals with what follows: moving or canceling the visit, a late fee, a plan that changes, a review.

The clinicians are real people from public records. The patients, and every booking, are invented. The App runs on your own machine and contacts nobody.

| | |
| :--- | :--- |
| Version | App 3.0.0, Core API 1.2.0, public runtime 1.6.0, requires Mail 1.3.0 |
| Plan | [`proposals/environment/visitwise.md`](../../proposals/environment/visitwise.md), section 5 for the revised scope; PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470) |
| Evidence | [`evidence/README.md`](evidence/README.md) |
| Data report | [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md) |
| Pages | [`gui/README.md`](gui/README.md) |

## Run it

Node.js 18 or newer; nothing to install. On Windows, clone with `git clone -c core.autocrlf=false`, because the repository's own files are checked byte by byte. From the repository root:

```sh
node apps/visitwise/gui/serve.cjs                                        # the Lin household in Los Angeles
node apps/visitwise/gui/serve.cjs --seed ines-valdovinos                  # any other account, by its id
```

The command prints a link. The server listens on 127.0.0.1 only. [`seeds/index.json`](seeds/index.json) lists every account, with what is in it and which situations it starts with (a visit inside the cancellation window, a plan that ends before a visit, and so on).

Visitwise needs Mail beside it, so always use the registry `visitwise.registry.json` at the repository root. It is there because Core accepts only packages inside the registry's own folder.

## What it does

54 tools, all named `visitwise.*`: 31 read, 23 write. Pages and tools share one state. [`tools.json`](tools.json) has every argument, rule and refusal.

| Area | Tools |
| :--- | :--- |
| Search | `search`, `search.suggest` |
| Clinicians | `providers.get`, `providers.availability`, `providers.list`, `reviews.list` |
| Directories | `practices.*`, `hospitals.*`, `insurers.*`, `plans.list`, `specialties.*`, `visit_reasons.*`, `locations.*` |
| Booking | `slots.hold`, `slots.release`, `holds.get`, `appointments.book` |
| Visits | `appointments.list`, `.get`, `.reschedule`, `.cancel`, `.update`, `.export_ics`; `intake.update`, `fees.list` |
| Household | `household.get`, `patients.add`, `.update`, `.remove`; `insurance.cards`, `insurance.set`; `care_team.get`, `saved.add`, `saved.remove` |
| Reviews and notices | `reviews.submit`, `.update`, `.mine`; `notices.list`, `.mark_read`, `.outbound` |
| Account | `account.get`, `.update`; `preferences.update`; `session.sign_up`, `.sign_in`, `.sign_out`, `.request_password_reset`, `.reset_password` |

What Zocdoc has and an offline App cannot do (its phone and chat assistants, the phone app, joining as a practice, messages to an office, uploads, the video room) keeps its place on the page and says so when clicked. [`evidence/functions.md`](evidence/functions.md) lists every function of the reference and where ours is: 96 rows, of which 84 work, 11 say that they are not available here and 1 is left out.

### Rules a task depends on

- **Search words** are everyday ones: about 1,100 phrases lead to a specialty or a visit reason ("kids doctor", "ear infection"), and the reply says what was understood. Of a longer phrase the known words count ("teen therapist"), and a word for a child says who it is for. Words with no meaning here say so.
- **Who it is for** decides who is listed. For an adult, or when nobody is chosen, a visit reason starts with primary care, and pediatric specialties appear only when asked for; for a child they come first. A pediatric specialty is booked for patients up to 21, and a geriatrician is listed for patients of 65 or more, or when asked for. These are Visitwise's own rules, not the office's.
- **A town or neighborhood** means its center and ten miles around it; a borough and a city of its own name mean the whole of it. Of several places of one name, the nearest to the account's home wins and the reply names the others; one of our ten cities or a borough gives its name up only to a place near home. A town just outside a city's area (Plano, Camden) is known too: the ten miles around it, or the nearest town we cover.
- **An empty list** says why: nobody of that specialty in the city, nobody on the plan, no open time on these dates, and so on, with the next open date.
- **Visits can be booked** from today to one year ahead.
- **An account holder is 18 or older.** A parent signs up and adds the child.
- **A hold lasts 10 minutes** of the run's time.
- **Booking checks run in this order**, and the first that fails is returned with nothing written: hold, slot still open, patient in the household, visit reason and age, new patients accepted, plan in network on the visit date (or `self_pay`), intake answers, and no other visit of the same person at that time (`allow_overlap` books both).
- **A taken slot** returns `slot_unavailable` with up to three other times.
- **Canceling** is free until the practice's window; after it the booked policy's late fee is recorded. The fee is waived if the office had moved the visit. No money is ever taken.
- **Rescheduling** stays within the practice, moves the visit in one step and records no fee. The visit keeps the day it was first booked and a line for every move.
- **Every time is the office's own.** Tools return it with its offset and a label such as `ET`.
- **Which times are open** depends only on the slot, how full the clinician's calendar is and how far ahead it is, so one seed and clock always give the same answer.

### Events and notices

Infra applies eleven events: a slot opens or closes; a practice cancels or moves a visit; a visit is completed or missed; a reminder is due; a clinician is no longer listed for a plan, takes a new one or stops taking new patients; a review is published. All are made up. No account tells of a plan link ending that a directory publishes: only links of our own do. Because the clinicians are real, histories and notices say only what Visitwise has on record: they name no office as the cause, quote nobody, and call no fee an office's policy. Messages and pages use a customer's wording. That the site is a demonstration, and what on it is made up, is said in full on the About page and in the Terms, which every footer links to.

Ten kinds of notice go to the account holder. A notice never names the visit reason or an intake answer. Infra delivers them to Mail 1.3.0 through the Messaging Router: [`examples/deliver-to-mail.cjs`](examples/deliver-to-mail.cjs).

**A forgotten password.** The link is such a notice. With Mail beside Visitwise, the person opens it in the mailbox, and it leads to the page for a new password. Without Mail, whoever is logged in finds it under Messages; whoever is logged out presses "I have the link" on the page that says it was sent. The link works once, for one hour, and no password reaches the App.

## Data

| | What | Where it comes from |
| :--- | :--- | :--- |
| **Real** | 7,200 clinicians and care sites, 5,270 practices and 6,225 offices in New York, Los Angeles, Chicago, Houston, Phoenix, Philadelphia, San Antonio, San Diego, Dallas and San Jose; 660 to 757 clinicians per city | CMS Doctors and Clinicians file, the NPPES registry, CMS hospital files, Census geocoder and maps |
| **Real, some placed by us** | 3,621 towns, boroughs and neighborhoods a search can start from | the Census, and the Geographic Names Information System (GNIS). 158 neighborhoods the GNIS lacks are ours, each on a Census point: right to about a mile. Another 3,373 Census towns and townships within 50 miles are marked as outside our area |
| **Real** | 13,077 clinician-to-plan links | Medicare, two Medicaid lists, CMS's National Provider Directory, three insurers' public files, and 10 from the Zocdoc pages |
| **Synthetic, marked** | 20,011 more clinician-to-plan links | the plans are named, the link is ours |
| **Synthetic** | office hours, open times, closures, fees, cancellation windows, intake questions, "takes new patients" | ours; no practice published them |
| **Synthetic** | 103 accounts: 101 in use (ten per city, and the household the App opens with) and 2 of people who have not signed up yet. In all 206 people, 2,875 visits, 3,483 records without the 8,067 notices about them, January 2025 to April 2027 | ours |

Four things to know before relying on it:

1. **25 Los Angeles clinicians carry Zocdoc's own photographs, ratings and reviews.** They come from five pages saved from the author's own browser session on 2026-12-18. Whether that source is acceptable is still open with the reviewer. Nothing else comes from Zocdoc, because its terms restrict scraping.
2. **The other 7,175 have no photograph, rating or review,** and only 7 of them have languages listed. Their pages say "Not listed" and "No reviews yet". Nothing is invented to fill the gap.
3. **A published plan link is not a promise.** 6,898 of the 13,077 come from the National Provider Directory, which lists the practice, not the clinician by name. Nobody confirmed any link with an office.
4. **Some specialties are thin.** In 96 of the 720 pairs of city and specialty there are fewer than five clinicians, because the public files have no more at a confirmed workplace.

Names, addresses and phones are as published, with listed corrections; 26 of them are street lines that one rule cleaned (a city or suite written twice, a mail-routing line). The CMS and NPPES files are written in upper case, so the letter case is ours.

An office is shown only when CMS publishes the address for that clinician and it looks like a workplace, to keep home addresses out. How records were chosen, how much was collected beside what is shipped, city by city, and every source left out with its reason (Cigna, UnitedHealthcare, Aetna, several Blue Cross companies and others, mostly because of their terms) are in the [data report](evidence/data/record-kinds.md). How the files are built is in [`data/PROVENANCE.md`](data/PROVENANCE.md).

## Check it

From `apps/visitwise`:

| Command | Checks |
| :--- | :--- |
| `npm test` | every workflow and refusal, without the runtime |
| `npm run test:long` | the checks that `npm test` runs on a sample, over all ten cities, every shared place name and every account's Well Guide |
| `npm run test:mcp` | the same App through the real Core, and delivery to the real Mail |
| `npm run check:tools`, `check:catalog`, `check:seeds` | generated files are current; the catalog and every account are valid |
| `npm run check:accounts`, `check:coverage` | the accounts rebuild to the same bytes; what loads is what the files hold, month by month |
| `npm run check:data` | the data report is current and the `env-real-data` check passes |
| `npm run check:leaks -- --raw <raw>` | no invented person has a real clinician's name; nothing private or copied is in the package |
| `npm run example` | a booking from search to notice, printed step by step |

From the repository root:

```sh
npm run contracts:check
npm run app:verify -- --app apps/visitwise --with examples/apps/mail --output .artifacts/visitwise.json
```

The browser tests run in the Playwright image; the command is in [`evidence/runs/README.md`](evidence/runs/README.md). `<raw>` is the author's folder of downloads, which is not in the repository.

## Changes since the approved plan

The plan was approved on 2026-12-14 for one county with invented clinicians. The review of 2026-12-21 asked for real public facts, and the reviews of comparable Apps on 12-30 and 12-31 set today's scope. The same list, with reasons, is section 5 of the [proposal](../../proposals/environment/visitwise.md).

**Added**

- Ten cities instead of Los Angeles County, each office on its own local time.
- Real clinicians instead of about 140 invented ones per seed. The catalog is part of the package, so every run has all ten cities.
- 103 accounts, ten or eleven per city and the default household, instead of three households.
- Browse pages for clinicians, practices, hospitals, insurers, locations, conditions, procedures and treatments; care team and saved doctors; Well Guide; messages; profile and settings; sign-up, log-in, log-out and password reset.
- Zocdoc's colors and page order, with our own name, logo and drawings.

**Different from the plan**

- **A simulated review never changes a published count or average.** The plan recomputed them; the clinicians are now real.
- **`patients.add` is its own tool.** The plan had it inside `patients.update`. `patients.remove` is new.
- **Rescheduling records no fee** and stays within the practice.
- **Signing in is page state.** No tool checks it, and no password is accepted or kept. A run has one account.
- **One account per seed file.** The plan had three seeds, each with its own catalog.
- **NPPES codes.** The plan left out the NUCC taxonomy because of its terms. NPPES marks each person's specialty with a code from it; we read the codes and map them to our own labels, and ship none of NUCC's text.
- **The clock** starts on 2026-12-19, the day after the Zocdoc pages were saved, not 2026-11-18.

## Remaining work

Open with the reviewer: whether the 25 Zocdoc-sourced clinicians may stay; whether generated portraits are wanted for the others.

Not done: the optional demonstrations with Calendar, Contacts and Files (`appointments.export_ics` is ready for the first); a reproduction by someone else.

## Licenses

- **Code:** MIT ([`LICENSE`](LICENSE)). **Synthetic data and our drawings:** CC0-1.0. **Typeface:** Figtree, [SIL OFL 1.1](gui/public/fonts/OFL.txt).
- **CMS and Census data:** public domain; neither agency endorses Visitwise ([CMS](data/NOTICE-cms.md), [Census](data/NOTICE-census.md)). **GNIS** place names (U.S. Board on Geographic Names; we thank the U.S. Geological Survey) and **Natural Earth** (the ground far outside a city): public domain. TIGER/Line® is a registered trademark of the U.S. Census Bureau.
- **Medicaid lists:** open-data terms of California and New York. **Three insurers' files:** no restricting clause found; published under 45 CFR 156.230(c).
- **Zocdoc's photographs and facts, and the screenshots of zocdoc.com in `evidence/layout/`:** not ours to license. They are here as review evidence and listing facts, and we will remove them on request.
