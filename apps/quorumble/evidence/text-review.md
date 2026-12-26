# Drafted text: automated review

Recorded on 2026-12-02, when the text was drafted. The drafting tool is not part of this package, so this review is a dated record: it is not rerun, and a rerunnable drafted-text check remains (`../README.md`, What remains). Its checks and figures were computed from `data/text`, `data/briefs`, `data/default-seed.json`, `data/manifest.json` and the drafting log; the text, the per-group briefs and the default seed have not changed since. The file hashes under Provenance and the rows for the package commands (`npm run ...`, `npm test`) give the figures of the committed files and runs: they were updated when the drafting record was reduced to its provenance. The human read-through is M3.

## Provenance

- Model `deepseek-v4.1-flash`, thinking off. Drafted on 2026-12-02 in three rounds, the first drafting and then review rounds A and B (the runs, each with its date and the briefs it drafted and accepted, are in the log): 381 entries (52 plans, 175 transcripts, 154 summaries).
- Prompts, parameters, rules and the prompt changes between runs: `data/prompts/drafting/prompts.json` (file SHA-256 `d1ce75c2bea08bcb9edcc54e3e4433b36a26698cb71f1d1b94965ecc0b229cd4`; its `sha256_algorithm` field states how its `sha256` is computed). Per brief, the model, the date, the input and output SHA-256 of each drafting step, the failures each revision answered, and the SHA-256 of the stored entry: `data/prompts/drafting/log.json` (file SHA-256 `f42055e712cae0f28de6c51eb622ef2965bb00ab32d16346834c745d1e90b835`).
- Revisions and redrafts by the failure they answered: reuse 88, too_short 87, chat_length 83, count 61, too_long 44, chat_presence 37, names 31, decision_repeat 28, late_repeat 20, chat_joining 20, chat_name 18, agenda_style 14, chat_late 9, decision_form 8, disc_order 8, agenda_repeat 7, claim 7, disc_redo 7, agenda_revision 6, disc_reuse 5, chat_order 5, steps 4, decisions 4, disc_weak 4, chat_repeat 3, length 1, chat_poster 1, disc_opening 1, discrepancy 1, disc_long 1 (211 of 381 entries; `revisions` in the log).

## Checks

| Check | Result | Figures |
| --- | --- | --- |
| Every brief has drafted text (`scripts/text-status.cjs --strict`) | passes | 52/52 plans, 175/175 transcripts and 154/154 summaries drafted, 4 storyline summaries authored, 0 placeholders |
| The generator's own checks (`checkTurns`, `checkSummary`, `checkPlan`, cue timing) | passes | speakers, fixed lines verbatim and in place, pinned cue numbers, turn and word ranges, byte limits, owners and titles, the disputing turn, decisions, chat and plan counts |
| Decisions appear | passes | 653 decisions over 329 entries (one transcript turn covers at least 60% of its content words; a summary 50%) |
| Known names only | passes | no other directory person, invented first name, titled name or brand in 381 entries; 25 other capitalised words reviewed (below) |
| Each discrepancy summary contradicts its labelled cue | passes | 20 summaries (3 authored): the recap states the claim as agreed; the cue (confidence below 0.60) disputes it; no later turn restates the contested decision |
| Sentence reuse (8+ words) | passes | 26,845 sentences; 0 repeated across entries, 0 repeated inside an entry (fixed lines and decisions, which briefs mandate, are exempt) |
| Transcript words, seed and source (250,000-350,000) | inside | 329,759 over 145 transcripts (seed 115,586, source 214,173); also staged 50,669 (22) and received 46,786 (8) |
| WebVTT per 45 minutes (40-110 KB) | inside | her recordings: 40.9-44.6 KB (median 41.2); the received recordings: 41.1-41.6 KB. The `.txt` download is the plain rendering of the WebVTT (30.5-33.0 KB for her recordings); the 40-110 KB applies to the WebVTT |
| Default seed size gate (under 4,000,000 bytes) | passes | 3,911,998 bytes, headroom 88,002; `data/` besides the seed and the manifest 5,841,566 of 6,000,000 bytes |
| Seed and slices pass the schema and `validateSeed` | passes | default seed at 2026-11-30T08:30:00-06:00; slices 2026-01-15 (1,987,278 bytes, env.load_seed), 2026-04-14 (2,223,946 bytes, registry copy or --assembly (the request line is over 2 MiB)), 2026-09-01 (2,715,441 bytes, registry copy or --assembly (the request line is over 2 MiB)) (`npm run dataset`) |
| `npm run dataset -- --require-text` | passes | Node 24.14.1; 381 entries drafted (52 plans, 175 transcripts, 154 summaries), 4 authored, 0 placeholders, no plan issues; every count inside its range; the 7 data checks pass; 0 chat lines outside the poster's presence; `data/` regenerated on Node 18.20.8 and 22.23.5 is byte-identical (31 files; the manifests differ only in `generated_with`) |
| `npm run dataset:slice -- --clock C` (3 clocks) | passes | 2026-01-15: 1,987,278 bytes, 837 records, `env.load_seed` line 2,032,802 bytes (fits); 2026-04-14: 2,223,946 bytes, 1,022 records, line 2,269,471 bytes (registry copy or `--assembly`); 2026-09-01: 2,715,441 bytes, 1,373 records, line 2,760,966 bytes (registry copy or `--assembly`); each passes the schema and `validateSeed` with 0 placeholder texts |
| `npm run coverage` | passes | 659 global distinct dates over the evaluation dataset (the smoke fixture and the anchors reported apart); default seed 584 distinct dates, 0 activity after the clock, 115 staged events; the slices 455, 492 and 545 distinct dates, 0 activity after their clocks |
| `npm run default-seed` | passes | 31/31 checks; 3,911,998 bytes loaded from the registry copy; 115/115 staged events committed through Core (median 370.4 ms, max 403.5 ms); `evidence/default-seed-run.json` |
| `npm test` | passes | 53/53 on Node 18.20.8, 22.23.5 and 24.14.1 |
| `npm run app:verify` | passes | Node 18.20.8, 56/56 checks and both stages |

## Realism probes (review round A)

Before: the committed data of the first implementation, as the review measured it. After: this bank and the default seed.

| Probe | Before | After |
| --- | --- | --- |
| Discrepancy statements | 16 statements, 14 of them "Hold on, we have not agreed to ... yet.", all by Unknown speaker; 4 pairs share an 8-word sequence (the 14 generated ones: 91 pairs share a 5-word sequence) | 20 statements (18 drafted in context, the rest written in the storyline), 0 with the old pattern, 0 starting with "Hold on" or "Hang on"; speakers Unknown speaker 12, Callum Reyes 2, Hana Sato 1, Leona Marsh 2, Grace Okonkwo 1, Rolf Halvorsen 1, Sam Ortiz 1; 0 pairs share an 8-word sequence, 0 drafted pairs a 5-word one |
| Decisions across meetings | 655 decisions in the briefs, 324 distinct, 73 recurring in 2 to 5 meetings, 471 near-duplicate pairs across meetings | 661 decisions in the briefs, 431 distinct, 0 recurring in 2+ meetings, 0 near-duplicate pairs across meetings |
| Chat (default seed) | 911 lines, 273 distinct (0.30), top phrase 54 lines (5.9%), 8 phrases over 2%, 32.8 characters on average; 44 of 47 late lines at or after the poster's join; 3 lines by a refused attendee, 62 while the poster was not in the meeting | 911 lines, 905 distinct (0.993), top phrase 2 lines (0.2%), 0 phrases over 2%, 35.6 characters on average; 0 of 17 late lines at or after the poster's join (by the broader pattern the checks use, 0 of 70), no late phrase used more than 2 times; 0 lines by someone not in the meeting, 0 while the poster was not in it |
| Agendas (default seed) | 177 meetings with an agenda, 166 of them generator stamps ("Agenda (N): ...", "Week of ...") | 177 meetings with an agenda, 0 generator stamps, 174 distinct |
| Next steps | 309 of 322 next steps in the default seed open with the probe's verb-object pattern, 6.6 words on average, 161 of them 6 words or fewer ("Price the hiring plan") | 96 of 322 in the default seed open with the same pattern, 11.8 words on average, 0 of 6 words or fewer; 314 of 314 next steps of summaries with a transcript are covered by two consecutive transcript turns |
| Labels observable at the clock | 13 of 116 summaries labelled (11.2%), 6 observable at the clock (5.2%) | 16 of 116 summaries labelled (13.8%): 14 observable (12.1%), 2 in source data only; 4 staged labels |
| Received transcripts | 8 received transcripts at 4.4-11.8 KB of WebVTT per 45 minutes | 8 at 41.1-41.6 KB of WebVTT per 45 minutes |

## Discrepancy summaries

Labels in the default seed: 10-15% of summaries; 14 observable at the clock (the cue is in an available recording's transcript, read through recordings.transcript.get), 2 in source data only (the cue's recording is deleted or in trash by the clock).

| Summary | Transcript | Labelled cue | Speaker | Confidence | Cue text | Recap states the claim |
| --- | --- | --- | --- | ---: | --- | --- |
| `sm:sum-ashgrove-1007` | `tr:rec-ashgrove-1007` | c0076 | Unknown speaker | 0.54 | Peter raises photographs of the completed deck before handover, sheet by sheet, and I can see the sense in it, but that is not settled yet: the covering is programmed before the winter break, so it is weeks away, and the temporary drainage stays in until then. | yes |
| `sm:sum-ashgrove-1221` | `tr:rec-ashgrove-1221` | c0055 | Unknown speaker | 0.52 | That hasn't been agreed, and I'd be careful about adopting anything before we know what the terminals actually sound like in a room with thirty children in it. We're still working from the extract-only quotes, which never had a noise figure attached to them. | yes |
| `sm:sum-kestrel-251203b` | `tr:rec-kestrel-251203b` | c0077 | Callum Reyes | 0.54 | I'd not call that agreed yet. The rear wall you're pointing at is the one I still have to survey, and my overlay shows a lintel above the back door that I've only drawn from the outside, so I don't know its depth. If it's shallow, the duct lands on it. | yes |
| `sm:sum-marlowe-250414` | `tr:rec-marlowe-250414` | c0025 | Hana Sato | 0.59 | The warm white paint for the hallway walls is not agreed yet, Leona, because that landing patch sample is still pending before anyone commits. | yes |
| `sm:sum-orchard-1118` | `tr:rec-orchard-1118` | c0082 | Unknown speaker | 0.52 | Nothing against the thinner panel, but we haven't agreed it, and the 27th is when the facade sheets have to be in my hands, not a day for reopening the whole cladding question. I'd rather we walk in with one option drawn properly than three half-finished ones. | yes |
| `sm:sum-halvcoord-0812` | `tr:rec-halvcoord-0812` | c0071 | Leona Marsh | 0.57 | That hasn't been agreed, Priya. The beam depth is still moving with the steel sizing, so checking the stair against a number that may change is work we could be repeating in three weeks. Let's not put it on the list as a firm action. | yes |
| `sm:sum-halvcoord-0909` | `tr:rec-halvcoord-0909` | c0082 | Unknown speaker | 0.52 | Issuing the final drawings against a fire note that isn't signed yet is the wrong order. Marta hasn't signed, and she won't while the lobby width at the stair base is still just a number nobody has checked against the plan. | yes |
| `sm:sum-halvcoord-0923` | `tr:rec-halvcoord-0923` | c0069 | Unknown speaker | 0.56 | Reissue the stair sections before Friday, when the fabricator number is still missing? The permit set is early October and that call is Thursday morning, so that is not agreed; sketch Thursday, decision Friday. | yes |
| `sm:sum-halvcoord-1021` | `tr:rec-halvcoord-1021` | c0101 | Unknown speaker | 0.56 | That hasn't been agreed yet, and the section still carries an open steel detail, so posting it before Thursday puts the team in front of a sheet the contractor hasn't priced or confirmed, and Marta's markups wait on that input. | yes |
| `sm:sum-halvcoord-1104` | `tr:rec-halvcoord-1104` | c0084 | Unknown speaker | 0.56 | Before we lock that in, I'd want to see the flagged drawing list first, because if the north stair mounting detail is still unresolved when the set goes out, we're circulating a set with an open item in it and the review will bounce straight back. | yes |
| `sm:sum-halvorsen-1002` | `tr:rec-halvorsen-1002` | c0077 | Grace Okonkwo | 0.54 | It hasn't been agreed, though. You're proposing twenty-four inches when Harold just told us it likely means sliding doors on eighteen units, and we still don't know about the water heater. | yes |
| `sm:sum-halvorsen-1103` | `tr:rec-halvorsen-1103` | c0049 | Rolf Halvorsen | 0.59 | That check wasn't agreed, Priya. We're still two beam sizes apart on the bay and the corner by the stair is unresolved, so surveying plates this week just measures drawings we're about to revise. | yes |
| `sm:sum-halvorsen-1203` (authored) | `tr:rec-halvorsen-1203` | c0127 | Unknown speaker | 0.58 | That has not been agreed yet, and I would not put the sprinkler note forward as a formality when the stair sits inside a four story enclosure and nobody in this room has said who owns the coverage under the flight. | yes |
| `sm:sum-studio-0826` | `tr:rec-studio-0826` | c0037 | Unknown speaker | 0.51 | Before we ask Ravi to circulate the supplier data sheets by Friday, I'd want them checked against the spec. The 56 day results still have to line up with the clauses, so Friday is not agreed. | yes |
| `sm:sum-studio-0916` | `tr:rec-studio-0916` | c0055 | Leona Marsh | 0.54 | Putting Ada Brooks on pricing the two floor plan options by September 30 is not agreed, and the thirtieth already sits in the same week as the Tidewater co-op review. Nobody has approved bringing her in, and a headcount number would just turn into the budget. Park it until we know how many desks we need. | yes |
| `sm:sum-studio-1112` | `tr:rec-studio-1112` | c0020 | Sam Ortiz | 0.56 | That convention has not been agreed. Nobody has checked it against what has already been issued, and Halvorsen Lofts alone has about forty sheets out under the old numbering, so I'd want both series side by side first. | yes |
| `sm:sum-studio-1116` (authored) | `tr:rec-studio-1116` | c0171 | Unknown speaker | 0.55 | Maybe hold the stair section until the fire consultant signs off. | yes |
| `sm:sum-studio-1130` (authored) | `tr:rec-studio-1130` | c0187 | Unknown speaker | 0.58 | Let's hold the Halvorsen submittal until the fire consultant signs off. | yes |
| `sm:sum-studio-1214b` | `tr:rec-studio-1214b` | c0077 | Unknown speaker | 0.5 | Rolling the new BIM template out to every project on January 4 isn't agreed, because Ravi still needs the current template file before he can even record the walkthrough. | yes |
| `sm:sum-tidewater-1009` | `tr:rec-tidewater-1009` | c0060 | Callum Reyes | 0.52 | That is not agreed, though. Today should finish the opening remarks, and a printed sheet is a separate item to deal with, and Harold said a printed date becomes a promise. | yes |

## Other capitalised words

Mid-sentence capitalised words outside each brief's names, the dataset's project names, the organisations of the people present and common calendar words, with their counts, for the read-through.

Q&A 22, L-shape 9, Fahrenheit 3, French 2, L-shaped 2, Thursdays 1, El 1, Celsius 1, W18x 1, W16x 1, W12x 1, A-three 1, Sundays 1, Tuesdays 1, Wednesdays 1, Memorial 1, Day 1, Time 1, Parks 1, District 1, NW-corner-elev 1, S.O 1, SamO 1, A-two-oh-one 1, Fridays 1

## Sample

`tr:rec-ashgrove-1007`, cues c0070-c0080 of 220 (Ashgrove School check-in, Wednesday, October 7, 2026, 9:59 AM Central Time):

> c0070 Peter Hollis: Two spots by the west parapet felt uneven underfoot to me. Is that inside tolerance?  
> c0071 Leona Marsh: I'll check it against the plan, though a photo would be a real help. Could you get one?  
> c0072 Peter Hollis: The caretaker could, assuming the scaffold's still standing.  
> c0073 Bea Lindgren: We'll pick it up again once we've got the photos.  
> c0074 Hana Sato: Actually, before we move off the roof, I'd like to put something forward.  
> c0075 Hana Sato: Could we ask the roofing crew to photograph the completed deck before handover, sheet by sheet, so there's a proper record without anyone from the school having to climb up there again?  
> c0076 Unknown speaker: Peter raises photographs of the completed deck before handover, sheet by sheet, and I can see the sense in it, but that is not settled yet: the covering is programmed before the winter break, so it is weeks away, and the temporary drainage stays in until then. *(confidence 0.54)*  
> c0077 Bea Lindgren: Well, it's not my call. *(confidence 0.43)*  
> c0078 Peter Hollis: We'd want copies if it happens, mind.  
> c0079 Leona Marsh: All right, all right. Let me park that and we'll come back to it.  
> c0080 Peter Hollis: One thing while I remember it, the caretaker's van is blocked in by the skip again.  

Its generated summary `sm:sum-ashgrove-1007`:

> **Quick recap** The team agreed to ask the roofing crew to photograph the completed deck before handover. It was also agreed to keep the hoarding line two metres back from the drop-off kerb until half term.  
> - Leona Marsh: Check the corridor hatch position against the valve locations and confirm the hatch size.  
> - Peter Hollis: Walk the corridor with the caretaker and mark where the valves actually are.  
> - Hana Sato: Send the updated ceiling layout before the end of the week.  
> Roof inspection: Peter climbed the scaffold stairs with the caretaker on Tuesday and saw the deck from the parapet, though the whole area was not walked. Two areas by the west parapet felt uneven underfoot and a photo was requested.  
> Ceiling access: Peter said the corridor hatch on the plan sits over a light fitting rather than over the isolation valves, and the position must be settled before the grid goes in.  

