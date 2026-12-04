'use strict';

// Author, title, tags, field notes, and the conversation under each story.
module.exports = [
  [
    1,
    'The clock that skipped a release',
    'testing devops',
    [
      'Our release bell rang twice on Sunday. Both entries said 1:15, and both had perfectly good signatures. We had used the wall clock as the release key.',
      'I saved the offset alongside each reading. The same fixture now has two local labels and two distinct instants. The queue keeps the instant as its key.',
      'The regression test advances the clock across the change and counts receipts. Two releases should leave exactly two rows.',
    ],
    [
      'Which offset did the second receipt carry?',
      'The later receipt carries UTC-08. Both still display 1:15 locally.',
      'Putting the offset in the review screen would have saved us a morning.',
      'Added the offset to the details panel. The short label can stay short.',
    ],
  ],
  [
    1,
    'A small migration for a busy table',
    'postgres database',
    [
      'Our catalog has enough old entries that one long update held the writer for a whole lunch break. I tried the migration again on a copy with a fixed batch size.',
      'Each pass remembers the highest primary key it actually changed. Rows inserted while the backfill runs get the new default.',
      'There is one more rehearsal to do. I want to interrupt the process between the update and the checkpoint and count the changed rows.',
    ],
    [
      'The new default is worth setting before the backfill.',
      'We hit the same issue with rows added during lunch.',
      'A second pass over missing values made a tidy final check.',
      'Keeping the checkpoint with the transaction fixed our interrupted batch.',
    ],
  ],
  [
    1,
    'What to keep in a release envelope',
    'devops opensource',
    [
      'I emptied our release directory onto a whiteboard. The installer and checksum were obvious. The little file explaining which compiler produced them kept getting lost.',
      'Our envelope now includes the revision, compiler version and dependency digest. A reader can compare two envelopes without downloading the binaries.',
      'On Monday I will run the comparison against the oldest supported build. That is the one most likely to have a missing field.',
    ],
    [
      'I would include the target architecture too.',
      'That caught a mixed build on our arm runner last week.',
      'Our manifest names the architecture in the same row as the digest.',
      'The sample envelope is in my next release note.',
    ],
  ],
  [
    1,
    'A checksum belongs beside its download',
    'opensource testing',
    [
      'Two files travelled through different caches on the way to our download page. For eleven minutes the page served a new archive and an old checksum.',
      'I moved the pair under a directory named for the release digest. The last operation switches the single public pointer.',
      'Our smoke test fetches both files from the public address, computes the digest locally, and saves the response headers with the result.',
    ],
    [
      'Does the pointer itself get cached?',
      'Yes, for sixty seconds. Either generation contains a matching pair.',
      'That gives the old archive a clean retirement window.',
      'I copied the response-header check into our release checklist.',
    ],
  ],
  [
    1,
    'Retiring the preview endpoint',
    'webdev',
    [
      'A preview route survived three redesigns because our support notes still linked to it. Access logs showed six visits a week, all from one handbook.',
      'We updated the handbook, added a redirect and watched the old route for a full billing period. The redirect carried a short cache lifetime.',
      'The final change removed a database permission as well as a handler. That permission was the part I would have missed without a checklist.',
    ],
    [
      'The handbook link explains those six visits.',
      'I usually search the support macros as well.',
      'Found one macro in a translated guide.',
      'All three guides point to the new route now.',
    ],
  ],
  [
    1,
    'Saving the last line of a build log',
    'devops testing',
    [
      'Our build worker printed the useful error just as the log collector closed its connection. The test report ended with a stack frame and half a filename.',
      'I moved the final flush into the worker shutdown path. A test sink accepts one byte per write, so a short final write has nowhere to hide.',
      'The collector now saves an explicit end marker after the flush succeeds. A log without that marker gets labelled incomplete in the build summary.',
    ],
    [
      'Does the collector block while the worker flushes?',
      'Only for the small tail buffer. The rest of the log is already on disk.',
      'That end marker would help distinguish a killed job from a clean exit.',
      'The build summary now links straight to the last complete line.',
    ],
  ],
  [
    1,
    'Keeping the cursor still during a refresh',
    'javascript webdev',
    [
      'The editor refreshed while I was adding a sentence. The right paragraph came back from the server, but my cursor landed at the end of the document.',
      'I saved the selection offsets against the paragraph identifier. When the same paragraph returns, the editor restores the selection after it replaces the text.',
      'Our keyboard test inserts a word in the middle of a line and triggers a refresh between two letters. Reading the resulting sentence tells us exactly where focus went.',
    ],
    [
      'What if someone removes the paragraph while you are typing?',
      'I keep the unfinished sentence beside the conflict message.',
      'Testing two letters catches jumps that a focus assertion misses.',
      'I tried this on a tablet with a hardware keyboard too.',
    ],
  ],
  [
    8,
    'A keyboard tour of our settings page',
    'accessibility webdev',
    [
      'I put the mouse in a drawer and tried to change a notification setting. The switch worked. Focus vanished when the confirmation message replaced it.',
      'The fix leaves the switch mounted and puts the result into a nearby status region. Its label stays the same after a save.',
      'My acceptance test now changes the switch twice using Space. On the second press I know whether focus really stayed put.',
    ],
    [
      'The second press is a great regression check.',
      'We found the same issue after dismissing an inline error.',
      'Keeping the label stable helped our screen reader test too.',
      'I added a case for returning from the confirmation dialog.',
    ],
  ],
  [
    10,
    'Packing a map for a day offline',
    'javascript webdev',
    [
      'The trail above Cedar Tarn loses reception before the first turn. I wanted the route description and the last water stop available at the same time.',
      'A manifest lists the map tiles and the text together. The worker fills a fresh cache and switches its active name only after every response arrives.',
      'I tested the walk by disconnecting halfway through the download. The previous map still opened with its own set of directions.',
    ],
    [
      'Do you keep the previous map after the switch?',
      'For one launch. That covers the walk back to reception.',
      'Bundling the text with the tiles is a lovely detail.',
      'The water-stop list turned out to be the most used part.',
    ],
  ],
  [
    4,
    'The invisible queue in our delivery pipeline',
    'devops testing',
    [
      'Builds looked slower every Friday. The compiler timings stayed flat, so I wrote down the instant each worker first touched a job.',
      'The gap was in the checkout queue. Four large archives started together and shared the same disk. Staggering the fetches cut the worst wait in half.',
      'We now draw the wait as a separate band on the build chart. It is possible to see a full worker and a quiet compiler on the same screen.',
    ],
    [
      'Did the archive size change on Fridays?',
      'Only the number of jobs. The release rehearsal starts four at once.',
      'Separating queue time made our weekly chart readable too.',
      'The checkout queue is the first graph I open now.',
    ],
  ],
  [
    6,
    'Pairing on the last failing test',
    'career testing',
    [
      'A flaky test had acquired a warning in three handbooks. When I paired with our newest teammate she asked what a passing run was supposed to prove.',
      'We replaced the sleep with a signal from the writer. The assertion could then read the actual committed row.',
      'I kept her question at the top of the review. Naming the evidence took longer than changing the test.',
    ],
    [
      'That is a good question for a review template.',
      'It made us delete one assertion that checked the test helper.',
      'We tried a writer signal after reading this. Much calmer CI.',
      'The helper can still simulate a writer that never finishes.',
    ],
  ],
  [
    12,
    'CSS that survives a translated label',
    'css webdev accessibility',
    [
      'A compact toolbar fit beautifully until our reading group switched the interface to Finnish. One button took most of the row and hid the final action.',
      'I gave the buttons a wrapping container and removed the fixed label width. Long words can wrap inside their own button as a last resort.',
      'Our visual fixture now includes a narrow window, a long label and larger text. All three can happen on the same morning.',
    ],
    [
      'Zoom exposed the same issue in our date picker.',
      'I like testing narrow width and zoom together.',
      'We added a long surname to the account button fixture.',
      'The tooltips can wrap safely now as well.',
    ],
  ],
  [
    11,
    'Reading a Postgres plan from the leaves',
    'postgres database',
    [
      'The top line of the query plan looked expensive. At the bottom, a small index lookup ran once per invoice. That count told a different story.',
      'Grouping the invoice ids first gave the planner a much smaller input. I compared actual rows at each join before looking at elapsed time.',
      'I saved both plans with the fixture size. Timing alone will move when someone runs the example on a different disk.',
    ],
    [
      'What was the ratio of estimated to actual rows?',
      'About forty to one at the join, even after updating statistics.',
      'The saved plans made that difference much easier to spot.',
      'I tried the grouping on a smaller fixture and got a different plan.',
    ],
  ],
  [
    3,
    'An afternoon with the slowest key on my keyboard',
    'rust hardware',
    [
      'One key occasionally delivered its letter twice. Looking at the switch contacts through a cheap logic probe showed a short burst after the first edge.',
      'I recorded the trace and replayed its timestamps in a Rust test. That let me tune the debounce window without typing the same sentence a hundred times.',
      'The final window was short enough for a deliberate double press. Keeping both traces in the fixture prevents either case from slipping away.',
    ],
    [
      'The double-press trace is the tricky half.',
      'I recorded mine with a much lighter switch.',
      'A trace file is such a handy way to share a physical bug.',
      'Both boards pass the same replay test now.',
    ],
  ],
  [
    14,
    'A desk check before the incident review',
    'devops career',
    [
      'We drew the alert path on paper before opening the incident report. Three people drew different owners for the same pager.',
      'I walked a sample signal from the collector through the routing file. The fallback address belonged to a team that had moved.',
      'Our review ended with one named owner per branch and a scheduled test call. The drawing stays beside the configuration.',
    ],
    [
      'A paper route catches old team names quickly.',
      'Our fallback still pointed to a retired schedule.',
      'We sent the test call during office hours.',
      'The new owner answered on the first ring.',
    ],
  ],
  [
    5,
    'Teaching a parser to explain one bad comma',
    'rust opensource',
    [
      'A missing value in a configuration list used to produce an error at the closing bracket. I wanted the reader to see the comma that introduced the empty entry.',
      'The parser keeps the byte range of the last separator until it receives a complete value. An empty entry can point straight back to that range.',
      'For the display column I count characters in the source line. A test with an accented name keeps byte offsets out of the printed caret.',
    ],
    [
      'Does the caret align after a tab?',
      'The renderer expands tabs using the same stops as the source view.',
      'I tried the accented-name fixture with a wide character too.',
      'That found a useful separate display-width test.',
    ],
  ],
  [
    13,
    'Why our board has a column for waiting',
    'career opensource',
    [
      'A small maintenance request spent nine days in progress. The patch took twenty minutes. Most of the time went into finding someone with the test hardware.',
      'We added a waiting column and ask each card to name the next person who can move it. Nobody has to guess whether another patch would help.',
      'After a month the biggest cluster was hardware reviews. The next budget request was for a spare board.',
    ],
    [
      'Naming the next person is the part I will borrow.',
      'One spare board changed our review queue completely.',
      'Our waiting column includes a date to check back.',
      'The date keeps old requests visible during planning.',
    ],
  ],
  [
    15,
    'A notebook for the on-call handover',
    'devops career',
    [
      'I inherited a page of green charts and one sentence about a slow import. The import was still running, but nobody had written down how far it had got.',
      'Our handover now records the last completed batch, the next expected signal and a safe command to inspect progress.',
      'At the next shift change we tested the note from a fresh terminal. One missing directory name was all that stood between a useful note and a late phone call.',
    ],
    [
      'Trying the command in a fresh terminal is a good habit.',
      'It caught a shell alias in our old handover.',
      'The last completed batch is easier to check than a percentage.',
      'We now put the batch number in the log message too.',
    ],
  ],
  [
    16,
    'One less request on a cold page',
    'javascript performance',
    [
      'Our first page needed a settings request before it could choose a date format. On the train that meant a blank panel until the second tunnel ended.',
      'I moved the small public locale setting into the page response. The heavier preferences still load after the first render.',
      'The network trace lost one dependency. A fresh browser profile now paints the first date while the longer request is in flight.',
    ],
    [
      'Did moving the locale affect the response cache?',
      'Yes. We added the locale to the cache key.',
      'I like how the trace shows the dependency disappearing.',
      'We measured the first date on a throttled connection too.',
    ],
  ],
  [
    2,
    'What the server rack taught me about graceful shutdown',
    'devops rust opensource',
    [
      'The last request came in while I was standing beside the rack, one hand on the power cable. Our service had stopped listening, but a worker still held a half-written record.',
      'I gave the listener and the writer separate signals. Closing the listener starts the drain. The writer acknowledges the final committed batch before the process exits.',
      '~~~rust\nlistener.close();\nwriter.flush().await?;\nshutdown.acknowledge();\n~~~',
      'We pulled the cable again with a queue full of small jobs. This time the receipt count matched the durable rows. That little acknowledgement is the line I look for during deployments.',
    ],
    [
      'What happens if a writer never acknowledges?',
      'The supervisor has a deadline and records the last durable batch.',
      'We tried the same drain with two workers and a tiny queue.',
      'The receipt count caught a missing acknowledgement on our second worker.',
    ],
  ],
];
