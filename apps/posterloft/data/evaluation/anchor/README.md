# Anchor: what is taken from the reference, and what is invented

`reference-program.json` pins the public program reference: the address of each page read, when it was read, and the facts transcribed from it by hand.

| | What | Where it is used |
| :--- | :--- | :--- |
| Sourced, as facts only | The three days that have poster sessions; the start and end of each poster and oral block; how many sessions run at the same time in a block; the labels the schedule uses for kinds of session; which author uploads the poster instructions ask for or recommend, and when; the size and orientation of a printed poster; that an author may move a poster to another session and not to another board | The grid of the December 2026 edition of the evaluation dataset, and the shape of the rules about files and slot changes. The evaluation dataset is not in this version of the package. |
| Generated | Every conference, edition, room, session name, paper, title, abstract, author, person, affiliation, registration, uploaded file, rule text, announcement and notice | Everything a seed holds |

In this version the only seed is the smoke fixture, `fixtures/minimal.json`. Nothing in it is sourced: LEMMA 2026 is invented throughout, its grid included (two poster blocks a day of two hours each, in March, in Lisbon's zone).

Nothing of the reference's own content is stored: no title, abstract, author, speaker, room name, image or page text. The pictures of reference pages under `evidence/gui/reference/` are first-screen captures for the layout comparison, with their own record of address and capture time; they are not data.

`tests/suite-anchor.cjs` checks that this file is well formed: every page has an address and a retrieval time, every block lies on one of the days, and the kinds and times are of the stated form.
