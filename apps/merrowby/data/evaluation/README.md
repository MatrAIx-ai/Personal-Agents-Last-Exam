# Merrowby evaluation dataset

Twenty-four synthetic applicant accounts for Merrowby, covering 2025-01-01 to 2026-12-31 in America/Chicago. Each account is a separate seed for a separate run. Each applicant's two years were replayed through Merrowby's own tool and event handlers, so every status, fee, deadline and notice is the one a live run computes. Every seed reads as of 2026-12-31T18:00:00-06:00.

Every record is synthetic. Passport applications are private government records with no public source, so no real applicant data was collected. Every applicant, street, town and carrier is invented, every account carries synthetic: true, every email address ends in .example, and card numbers are masked and start with 9. Photos are CC0 portraits of real stock models from Wikimedia Commons, listed with their sources in assets/portraits/sources.json and used only as the photos of fictional applicants. Name documents are one-page PDFs marked as synthetic.

## Accounts

| Folder | Applicant | Story | Applications at the clock |
| --- | --- | --- | --- |
| abernathy | Lena Abernathy (IL) | Renewed her book and added a first card in early 2025, with a backup urgent appointment that she cancelled when the book arrived. She moved before the card arrived, so it was mailed again to her new address. In October 2026 the new book was stolen, and she replaced it at the Chicago office before a trip. | completed 2 |
| castillo | Marisol Castillo (TX) | Started a card-only renewal in 2025 and discarded it. In 2026 she renewed book and card together, answered a photo request, moved, and upgraded with a backup appointment when her trip moved earlier. She moved again just before the trip, so the card went back to the agency and was mailed again to her new address. She lost that card in December 2026. | completed 1, discarded 1 |
| dunmore | Graham Dunmore (MO) | In 2025 an online renewal was too close to a trip to Ireland, so he booked an urgent appointment and cancelled it when the trip was called off. In 2026 he renewed book and card two days before the 15-year limit; the card came back to the agency and was mailed again after he added his unit number. | completed 1, discarded 1 |
| eklund | Signe Eklund (MN) | Renewed her card in spring 2025 and moved before it arrived, so the card went back to the agency and was mailed again to her new address; that card was stolen in August. She cancelled a visa appointment in 2026 and renewed her expired book in November 2026, changed the address on the submitted application after another move and upgraded to expedited service; it is in process at the clock. | completed 1, discarded 1, in_process 1 |
| farrow | Tobias Farrow (AR) | Renewed his card in spring 2025. His book renewal that autumn was still waiting on a new photo when a business trip to London came up, so he went to the Dallas office, which superseded the online application. | completed 2, superseded 1 |
| galvez | Renata Galvez (TX) | Discarded a 2025 draft. In October 2026 she cancelled a visa appointment for a trip she postponed to February, then renewed her book with a first card for drives into Mexico, answered a photo request and received both in December, shortly before a move. | completed 1, discarded 1 |
| halvorsen | Erik Halvorsen (MN) | Renewed his card in summer 2025 and his book in late 2026, after discarding a first draft. He added his unit number to the open application and cancelled a backup appointment; the book renewal was approved the day before the clock. | approved 1, completed 1, discarded 1 |
| iwasaki | Keiko Iwasaki (IL) | Started a renewal when her book expired in January 2026 and let the draft expire. She discarded it in October, renewed her book with a first card and fast return, and answered a photo request. She cancelled a backup appointment once the renewal was approved; the book arrived on 23 December and the card is still in transit at the clock. | discarded 1, mailed 1 |
| jankowski | Pawel Jankowski (WI) | Started a draft in January 2026 and discarded it. In autumn he renewed his book and added a first card for drives into Canada, then moved after the renewal was approved, when the address could no longer change. The card and the book were returned to the agency in December and are held there at the clock. | discarded 1, mailed 1 |
| kessler | Dana Kessler (KS) | Renewed book and card in her restored name with a divorce decree in 2025. She moved before the card arrived, the card went back to the agency and was never claimed. In 2026 she lost the new book and replaced it at the Chicago office before a trip. | completed 1, mailed 1 |
| lindgren | Maren Lindgren (MN) | Renewed her card in spring 2025. Her book renewal that summer needed a new photo; with a family wedding in Norway coming, she upgraded, booked a backup appointment and cancelled it when the renewal was approved. She lost that book during a move in 2026 and replaced it at the Minneapolis office before a trip to Iceland. | completed 3 |
| moreau | Celeste Moreau (LA) | Renewed her book and card under her maiden name in 2025. Married in September 2026, moved, and renewed the book in her married name. She answered a photo request; the agency then asked for a certified copy of the marriage certificate, which is still due at the clock. She cancelled a backup appointment for a trip she called off. | action_required 1, completed 1, discarded 1 |
| nakamura | Daichi Nakamura (IL) | Renewed his card in summer 2025. He booked a visa appointment for a postponed trip to China and did not go. He renewed his expired book in November 2026; the agency asked for a new photo, which is still due at the clock. | action_required 1, completed 1, discarded 1 |
| okonkwo | Adaeze Okonkwo (OK) | Missed the deadline for a new photo in 2026, so her first renewal closed incomplete; she had also missed a visa appointment for a cancelled trip. She started again in July, renewed with a first card, and cancelled a backup appointment when the book arrived early. | closed_incomplete 1, completed 1 |
| petrakis | Nikos Petrakis (IL) | Renewed his card in spring 2025 and moved before it arrived, so it was mailed again to his new address; he lost that card in December. He started a book renewal in August 2026 and never finished it, so it reads draft_expired. For a Christmas trip to Greece he cancelled one appointment, rebooked, rescheduled and collected a new book at the Chicago office. | completed 2, draft_expired 1 |
| quintero | Lucia Quintero (NE) | Renewed in her married name in 2025 but never sent the certified marriage certificate the agency asked for, so the application closed incomplete; she also missed an urgent appointment. She started a new renewal in December 2026, which is an open draft at the clock. | closed_incomplete 1, draft 1 |
| rasmussen | Henrik Rasmussen (IA) | Let a photo request lapse in early 2025, so his first renewal closed incomplete, and cancelled an appointment for a postponed trip. His second renewal, with a first card, completed that summer; he moved between the two deliveries, so the card was mailed again to his new address. His book was stolen in March 2026 and he replaced it at the Minneapolis office. | closed_incomplete 1, completed 2 |
| szabo | Zsofia Szabo (WI) | Moved in 2025 and discarded a June 2026 draft because a summer trip was too close. She submitted a renewal of book and card on 29 December 2026 and moved again the next day, changing the address on the submitted application. | discarded 1, submitted 1 |
| thibodeaux | Remy Thibodeaux (LA) | Renewed in his new name with a court order and a first card in 2025, after a new photo and a certified order; he moved between the two deliveries, so the card was mailed again. He also cancelled an appointment for a postponed trip. His book was stolen from his car in August 2026 and he replaced it at the New Orleans office. | completed 2 |
| underhill | Felicity Underhill (MS) | Could not find her expired book before a trip to Costa Rica in February 2025, reported it lost and got a new book at the New Orleans office. In 2026 she renewed online to add a first passport card, with delivery to her office; the book arrived there, but the card was returned and was mailed again to her home. | completed 2 |
| valdivia | Joaquin Valdivia (TX) | Lost his card on a road trip in 2025. He started an online renewal of his book in July 2026 and left it, so it reads draft_expired. The book expired in December just before a trip to Chile, too late to renew online; he cancelled one appointment when the trip moved and holds an appointment at the Dallas office on 6 January 2027. | draft_expired 1 |
| whitcombe | Harriet Whitcombe (AL) | Renewed her card in 2025. A book draft from February 2026 expired, so she discarded it in July and renewed again before a trip to Portugal, with a backup appointment she cancelled the evening the new book arrived. She lost her card in October 2026. | completed 2, discarded 1 |
| yarbrough | Beau Yarbrough (OK) | Renewed his card over the 2025 holidays and moved before it arrived, so it was mailed again in January. His book renewal of November 2026 was in process when a trip to Mexico came up: he missed one urgent appointment through illness, then attended another on 29 December, which superseded the online application; the new book is ready on 5 January 2027. | completed 1, in_process 1, superseded 1 |
| zielinski | Agnieszka Zielinski (IL) | Married in May 2025. She discarded a first draft until the marriage certificate arrived, then renewed book and card in her married name and answered a photo request. She moved between the two deliveries, so the card went back to the agency and was mailed again. She missed an appointment for a cancelled trip, and her new card was stolen in March 2026. | completed 1, discarded 1 |

## Counts against the plan

| Item | Plan | Delivered | Note |
| --- | ---: | ---: | --- |
| Books and cards | 70 | 83 | Above the plan so that shipments can come closer to the plan's 80 (see the shipments row): 39 held before the window, 36 mailed and 8 collected at an office. |
| Applications | 55 | 57 | Every status listed below is present. 13 of the 23 mailed applications order a book and a card together. |
| Corrections | 30 | 31 | 25 answered in time; the others are still open or closed the application incomplete. |
| Shipments | 80 | 46 | Every shipment carries a new document or a second mailing of one, so 80 shipments cannot coexist with about 70 documents of which about 39 are held before the window. The dataset sits between the two targets: 36 new documents went by mail, and 10 were mailed again after an address change. |
| Carrier scans | 240 | 90 | The approved carrier event allows at most two scans per shipment: out_for_delivery, then delivered or returned_to_agency, with no second out_for_delivery. 240 scans would need 120 shipments. Every delivered or returned shipment here has both scans; the one shipment still in transit at the clock has none. |
| Offices with released slots | 4 | 4 | 2283 slots in 125 releases across the seeds. |
| Urgent appointments | 30 | 30 | attended 9, booked 1, cancelled 15, no_show 5. |
| Lost or stolen reports | 12 | 12 | 7 lost and 5 stolen, on 6 books and 6 cards. |
| Address changes | 40 | 43 | On the profile, on a draft, on a submitted application, and on a mailed application so that a returned document is mailed again. |
| Notices | 400 | 212 | Notices are written only by the App's own operations: a submission, an upgrade, a correction request, an approval, a mailing, a return, an appointment change or a report. The stories produce this many. |

Application statuses at the clock: action_required 2, approved 1, closed_incomplete 3, completed 28, discarded 12, draft 1, draft_expired 2, in_process 2, mailed 3, submitted 1, superseded 2.

Dates: 1032 dated occurrences on 337 distinct local dates, from 2025-01-02 to 2026-12-30. Months without records: none. See coverage.md for the distribution.

## Files

Each folder `data/evaluation/<account>/` holds four files. `seed.json` is the App data, `binding.json` names the applicant and the account, `clock.json` gives the initial virtual time, and `assets.catalog.json` describes the files whose bytes are kept. Those files are under `assets/evaluation/<account>/<application>/`. `index.json` lists each account with its counts and file hashes, `coverage.json` and `coverage.md` report the date coverage, and `contribution/dataset.evaluation.json` declares the dataset with the generator version, seed and output hashes.

Files added in the 365 days before the clock keep their bytes, newest first, within 16 files and 400 KiB per seed. Older files, and repeated uploads of the same bytes, stay in the seed as metadata with their hash and asset_id null. In all 70 files were uploaded and 28 keep their bytes (1144836 bytes). Each seed is under 1 MiB.

## Regenerate and check

Run these from `apps/merrowby`:

```
node scripts/generate-dataset.cjs           # write every file
node scripts/generate-dataset.cjs --check   # fail if any file differs, is missing or is extra
node scripts/coverage.cjs                   # rewrite the coverage report from the delivered seeds
node --test tests/suite-datasets.cjs        # checks on the delivered seeds
node --test tests/evaluation.integration.cjs  # load every seed into the real runtime and read it back
```

To write the seeds as they stood at an earlier instant, with later records left out and every status as it read then, give `--as-of` and an output folder. The output folder mirrors the package layout, so its catalogs point at its own asset files:

```
node scripts/generate-dataset.cjs --as-of 2026-03-01T12:00:00-06:00 --out /tmp/merrowby-march --account castillo,okonkwo
```

## Load one account

A seed is loaded with Infra's `env.load_seed`, together with its binding, its clock and a bundle. The bundle is the dataset descriptor with the account's own dataset_id and counts, the account's catalog, and the bytes of each catalogued file. With the public runtime's client, inside an async function run from the repository root:

```js
const fs = require('node:fs'), path = require('node:path');
const {Client} = require('./runtime/client.cjs');
const app = 'apps/merrowby', name = 'castillo', folder = path.join(app, 'data/evaluation', name);
const read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
const index = require('./' + app + '/data/evaluation/index.json'), entry = index.accounts.find(a => a.name === name);
const catalog = read('assets.catalog.json'), descriptor = require('./' + app + '/contribution/dataset.evaluation.json');
const bundle = {dataset:{...descriptor, dataset_id:'merrowby-evaluation-' + name, expected_counts:{records:entry.records, assets:catalog.assets.length}},
  catalog, blobs:Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]))};
const infra = new Client('merrowby', 'infra', 'run-1', '/tmp/merrowby-state', 'loader', {registry:path.join(app, 'registry.local.json')});
await infra.initialize();
const {version} = await infra.call('env.snapshot');
await infra.call('env.load_seed', {expected_version:version, request_id:'load-' + name, data:read('seed.json'), binding:read('binding.json'),
  virtual_now:read('clock.json').initial_time, bundle});
```

An Agent connection to the same run (`new Client('merrowby', 'agent', 'run-1', ...)`) then reads the account through the Agent tools. The same calls work over `runtime/mcp-server.cjs` with `--app merrowby --role infra --registry apps/merrowby/registry.local.json`.
