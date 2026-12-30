# GUI sweep: CivicDesk

A systematic pass over the whole product on a fresh sandbox run of the delivered fixture, in a real Chrome (Chrome/159.0.8154.113), Node v24.16.0, 2026-12-30T20:01:11.034Z. Reproduce with `node apps/civicdesk/evidence/sweep.cjs`; the checks are described in that file.

**PASS: 99 checks, 0 failed; 219 pages reached by links at 1280 px and again at 390 px.**

| Section | Check | Result |
| :--- | :--- | :--- |
| pages@1280 | 219 pages reached from the home page by links, none "not found" | pass |
| pages@1280 | no console error and no failed request on any page | pass |
| pages@1280 | every page fits 1280 px with no sideways scroll | pass |
| pages@1280 | no raw code, placeholder, hidden e-mail address or run-together number on any page | pass |
| pages@390 | 219 pages reached from the home page by links, none "not found" | pass |
| pages@390 | no console error and no failed request on any page | pass |
| pages@390 | every page fits 390 px with no sideways scroll | pass |
| pages@390 | no raw code, placeholder, hidden e-mail address or run-together number on any page | pass |
| lists | /search: each of 12 filter boxes shows the number of dockets it lists | pass |
| lists | /search/document: each of 12 filter boxes shows the number of documents it lists | pass |
| lists | /comments: each of 4 filter boxes shows the number of items it lists | pass |
| lists | My Comments with a docket filter: the status counts add up to the entries listed | pass |
| lists | the sort control changes the address for each of its 4 options | pass |
| lists | the pager opens page 2 with results on it | pass |
| lists | removing one filter chip keeps the other filter | pass |
| lists | a complete date in "closes on or after" is applied | pass |
| lists | a date typed only in part is refused at the field; the filter and the results stay | pass |
| lists | a year of five digits is refused at the field; the filter stays | pass |
| lists | a date typed before a filter box is ticked travels along with the filter | pass |
| form | text typed into the form is there again after leaving by the logo and coming Back | pass |
| form | text typed into the form is there again after leaving by "My Comments" in the header and coming Back | pass |
| form | text typed into the form is there again after leaving by the docket title in the band and coming Back | pass |
| form | text typed into the form is there again after leaving by a footer link and coming Back | pass |
| form | text typed into the form is there again after leaving by "Help" in the footer strip and coming Back | pass |
| form | text typed into the form is there again after Reload | pass |
| form | text typed into the form is there again when the form is opened anew | pass |
| form | "discard it" clears the kept text | pass |
| form | none of this saved a draft | pass |
| keyboard | after a filter box is ticked the focus is on that box again | pass |
| keyboard | Tab then moves on inside the refine column, not to the top of the page | pass |
| keyboard | after Save Draft the focus is on the answer under the form | pass |
| keyboard | after Review Comment the focus is on the heading of the review page | pass |
| keyboard | after following a link the focus is on the new page's heading | pass |
| back | "Back to Search" on the docket page keeps the filter and the page | pass |
| back | the browser's Back returns to the place the list was scrolled to (far down, where the last card was) | pass |
| back | "Back to My Comments" keeps the status filter | pass |
| anchors | a direct link to each section of the guidance page lands with its heading in view near the top (390 px); the last section as high as the page allows | pass |
| anchors | a footer link to "Portal rules" followed in the page lands on the heading | pass |
| phone | the review page with a web address of 164 characters fits 390 px | pass |
| phone | a search chip with a word of 130 characters fits 390 px | pass |
| phone | the same on My Comments | pass |
| clicks | a second click 350 ms after the review page opened does not tick the acknowledgment or press a button | pass |
| clicks | a second click 300 ms after a filter chip was removed does not remove the next chip | pass |
| clicks | a click 900 ms later removes the next chip as asked | pass |
| connection | Download with the connection cut says so next to the button | pass |
| connection | opening a page with the connection cut says the portal could not be reached, not "not found" | pass |
| connection | "try again" after the connection is back opens the docket page | pass |
| connection | Save Draft with the connection cut: "Connection lost", the text stays, the drafts are as they were | pass |
| connection | Save Draft again with the connection back saves the text once, into the one draft | pass |
| connection | Save Draft whose answer was lost reports "Draft saved" with the loss named, and the draft holds the new text once | pass |
| connection | the next save after a lost answer is a plain save, not "changed elsewhere" | pass |
| connection | Submit Comment whose answer was lost shows the receipt of the comment that went in; exactly one comment | pass |
| connection | Submit Comment with the connection cut: "Connection lost", says a repeat never submits twice, nothing submitted | pass |
| connection | Submit Comment again with the connection back submits once | pass |
| order | drafts saved at one clock time are listed last saved first | pass |
| order | a draft saved again at the same clock time moves to the top | pass |
| search | "cadmium food" and "food cadmium" find what "cadmium" finds | pass |
| search | a docket ID with spaces around it finds the docket | pass |
| home | "Submitted comments" opens a list of as many entries as its number says | pass |
| home | the "Dockets" pill opens the dockets newest first | pass |
| home | the submissions box on a docket with the member's comment keeps a space before "Your comments" | pass |
| kept | a draft saved from outside after the text was typed: the form keeps the text and warns that the saved draft is newer | pass |
| kept | Save Draft is refused once, as in an open form, and the newer draft is untouched | pass |
| kept | Save Draft pressed again saves the text over the newer draft, as the warning said | pass |
| kept | "Show the latest saved draft" shows the latest saved draft, and no kept text comes back over it | pass |
| kept | Back to the review page after typing more: the page warns about the unsaved text | pass |
| kept | Submit with unsaved text in the form sends nothing and repeats the warning | pass |
| kept | back to the form, the addition is there; saved and reviewed again, the review page shows it and warns no more | pass |
| counts | /search?status=closed: each of 14 boxes of the other groups shows the number it lists under the filter in force | pass |
| counts | /search?agency=FDA: each of 4 boxes of the other groups shows the number it lists under the filter in force | pass |
| counts | /search/document?status=open: each of 14 boxes of the other groups shows the number it lists under the filter in force | pass |
| counts | /search/document?type=notice: each of 14 boxes of the other groups shows the number it lists under the filter in force | pass |
| counts | /comments?docket=FDA-2025-D-4023: each of 4 boxes of the other groups shows the number it lists under the filter in force | pass |
| narrow | 390 px: after a search from Home the filters are folded behind a Filters button and the first result is in view | pass |
| narrow | 390 px: the Filters button opens the panel; a filter ticked there keeps it open and brings the results into view | pass |
| narrow | 390 px: the sign beside a filter heading folds the group | pass |
| narrow | 1024 px: after a search from Home the filters are folded behind a Filters button and the first result is in view | pass |
| narrow | 1024 px: the Filters button opens the panel; a filter ticked there keeps it open and brings the results into view | pass |
| narrow | 1024 px: the sign beside a filter heading folds the group | pass |
| narrow | at 1280 px the Filters button is not shown and the refine column stands beside the results | pass |
| rule-counts | every badge on Home (30) opens a list of as many entries as it says | pass |
| rule-counts | "Your Comments (1)" on a docket with a draft on it too lists 1 comments, not the draft | pass |
| rule-counts | /search?status=closed: each of 14 boxes of the other groups lists the number it shows | pass |
| rule-counts | /search?agency=FDA: each of 4 boxes of the other groups lists the number it shows | pass |
| rule-counts | /search?due=7: each of 14 boxes of the other groups lists the number it shows | pass |
| rule-counts | /search/document?status=open: each of 14 boxes of the other groups lists the number it shows | pass |
| rule-counts | /search/document?type=notice: each of 14 boxes of the other groups lists the number it shows | pass |
| rule-counts | /search/document?agency=EPA: each of 9 boxes of the other groups lists the number it shows | pass |
| rule-counts | /docket/FDA-2025-D-4023/document?type=notice: each of 3 boxes of the other groups lists the number it shows | pass |
| rule-counts | /docket/FDA-2025-D-4023/document?format=text: each of 6 boxes of the other groups lists the number it shows | pass |
| rule-counts | /comments?docket=FDA-2025-D-4023: each of 4 boxes of the other groups lists the number it shows | pass |
| rule-controls | every button outside a writing form, on 9 kinds of page, changes the page when pressed | pass |
| rule-widths | every kind of page fits 768 and 1024 px, and the list pages show the Filters button there | pass |
| rule-errors | a page whose request the portal answers with a server error says so, with "try again", not "not found" | pass |
| rule-errors | a page whose session has ended says so and points to the access link | pass |
| rule-errors | Save Draft whose answer the Host turned into a server error after the portal saved: reported as saved with the error named, and the draft holds the text once | pass |
| rule-errors | Save Draft the Host failed before the portal saw it: "Not saved", the outcome called unknown, the text kept, the draft unchanged | pass |
| rule-errors | the next save after a server error is a plain save that holds the new text | pass |
| home | with no open docket the closing-soon section says so | pass |
