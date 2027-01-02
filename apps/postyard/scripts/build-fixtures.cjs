'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {post, receipt, addPublicationFeeds} = require('./publication-feeds.cjs');
const root = path.join(__dirname, '..');

const zone = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', timeZoneName: 'longOffset'});
function stamp(year, month, day, hour, minute) {
  const pad = value => String(value).padStart(2, '0');
  const wall = year + '-' + pad(month) + '-' + pad(day) + 'T' + pad(hour) + ':' + pad(minute || 0) + ':00';
  for (const offset of ['-08:00', '-07:00']) {
    const actual = zone.formatToParts(new Date(wall + offset)).find(part => part.type === 'timeZoneName').value;
    if (actual === 'GMT' + offset) return wall + offset;
  }
  throw Error('Nonexistent Los Angeles wall time ' + wall);
}

function account(id, person, handle, name, bio, followers, created, kind) {
  return {
    account_id: id, person_id: person, handle, display_name: name,
    bio, links: ['https://postyard.example/@' + handle],
    kind: kind || (person ? 'person' : 'audience'),
    follower_count: followers, following_count: 0, created_at: created
  };
}

function note(id, accountId, text, at) {
  return {
    id, account_id: accountId, kind: 'note', text, status: 'posted', revision: 1,
    reply_to: null, repost_of: null, publish_at: null, scheduled_for: null, published_at: at,
    deleted_at: null, release_lag_seconds: null, followers_at_publish: 0, pending_kind: null,
    request_id: null, event_id: null, schedule_request_id: null, owner_note: null,
    created_at: at, updated_at: at
  };
}

function policies() {
  return JSON.parse(fs.readFileSync(path.join(root, 'fixtures/policies.json'), 'utf8'));
}

const {imageSize} = require('../src/images.cjs');
const coverBytes = fs.readFileSync(path.join(root, 'assets/cover.jpg'));
const coverInfo = imageSize(coverBytes);

function coverEntry() {
  return {
    asset_id: 'cover-checksum', role: 'cover', mime: 'image/jpeg',
    width: coverInfo.width, height: coverInfo.height, byte_length: coverBytes.length,
    sha256: require('node:crypto').createHash('sha256').update(coverBytes).digest('hex'), bytes_base64: coverBytes.toString('base64')
  };
}

const {attachNotePhotos} = require('./note-photos.cjs');

function attachCover(seed) {
  const post = (seed.posts || []).find(item => item.id === 'ac-0001:p1');
  if (post) post.cover_asset_id = 'cover-checksum';
  seed.media = [coverEntry()];
  return seed;
}

const ownerArticles = [
  {
    title: 'A checksum window that stays boring',
    tags: ['releases', 'testing'],
    body: `The test that failed on my laptop had passed on the builder a minute earlier. Both fetched the tarball and the little text file beside it. I kept their response headers this time. One machine was checking yesterday's digest against a perfectly good copy of today's archive.

I put the digest in the release directory before switching the download link. The previous directory stays readable until the last cached page expires. During rehearsal I stopped the publisher after each rename and fetched the pair from a second machine. There was finally no interval in which our instructions asked the reader to verify an impossible pair.

The failing pair is still in a folder on my laptop. The two files have consecutive modification times. I wrote the cache ages on the envelope with the USB stick because a copy of the directory alone makes it look as if the two arrived together.

On the new dashboard a release turns green when that outside machine can verify it. Watching the upload finish used to feel like the end of the job. The extra minute bought us a much better definition of finished.`
  },
  {
    title: 'Retry budgets for a quiet client',
    tags: ['engineering', 'operations'],
    body: `Three attempts looked modest in the client configuration. During a slow catalog lookup I counted twenty-seven reads of the same key. Our command, its HTTP wrapper and the catalog worker each believed they owned a budget of three. None could tell that the other two had already begun to retry.

I passed the remaining deadline down with the request and gave the command sole charge of retries. A worker can still explain that an entry is temporarily busy. It has no reason to sleep while holding the only available connection.

The trace from the first rehearsal took two sheets of paper. On the left I wrote down the instant the command had to give up. On the right I put the time each worker expected to finish. The bottom six entries on the right were all later than the one time on the left. Some of the work we were paying for could only ever end in a discarded answer.

We left a slow response in the test catalogue. It takes just long enough for a caller with half a second to spare, and a little too long for one with a quarter second. The shorter call now returns while somebody is still at the terminal to read the message. I kept the longer call in the test too. During review we found a version of the change that made everything look quick by giving up on both.

We rehearsed the change by pausing the catalog and watching a single request all the way through the logs. The surprising improvement was how quickly the next customer got through after we lifted the pause. There was no backlog of invisible second chances left to drain.`
  },
  {
    title: 'The morning the clock stayed put',
    tags: ['testing', 'tooling', 'releases'],
    body: `Our test clock has a button labelled advance. One afternoon the release worker slept right past it. We had replaced the clock that stamped the receipt but left the worker waiting on the operating system. Advancing six hours produced a wonderfully futuristic log for a job that was still asleep.

I moved the wait behind the same clock interface as the timestamp. The test registers its next deadline before it yields. Moving the dial wakes exactly the registered waiters whose deadlines have passed, in the order they went to sleep.

I kept a recording of the first bad run. At 09:12 the worker had written a line promising to check the queue again in ten minutes. The next line came from the receipt printer at 15:12. Between them the machine on my desk had used about a tenth of a second. The clock face in the test window was doing exactly what I had asked of it. A colleague watching over my shoulder pointed out that neither line said which clock had supplied the time.

For the next run I used two slips of paper and a kitchen timer with the battery out. One slip stood for a package due on the hour and one for a package due a minute later. Each time the worker went to sleep I wrote its next deadline on the back of a slip. It was easy to see what had gone wrong when I moved both hands straight to half past. Waking the worker once was enough, provided it read the queue again before choosing its next deadline.

That proviso cost us the better part of Wednesday. The worker used to take its next job from a list it had made before going to sleep. A new package could arrive in the meantime with an earlier deadline. In a busy rehearsal nobody noticed a package that went out a minute late. With the dial under my hand I could leave the late one sitting at the front of the queue for as long as I liked.

I gave the shift lead an empty queue and the two packages without showing her the recording. She scheduled the second package first, advanced to the minute before it was due, then added the first one with a deadline of now. The first receipt came out while the other package was still visible on the board. She read both times aloud and wrote them on the slips. Those four actions are in the test now, in the order she tried them.

I left the real timer on the shelf. Sooner or later someone will need to check how long the printer takes to wake up, and the test dial has nothing to say about that.

The case that earned its place on the wall is the dull one. Set the dial to its current value, then open the queue. The same job must still be there, with the same number and the same time remaining. We had never tried standing still.`
  },
  {
    title: 'Naming a release without a surprise',
    tags: ['releases', 'documentation'],
    body: `I found two envelopes marked Juniper in the bottom drawer. Same name, different processors. We kept the friendly name for meetings and put the target, revision and eight digits of the digest on the label. The full digest is on the slip inside.

I shuffled the envelopes for a colleague who had missed the release meeting. She handed one back without opening it. Her machine takes the other build.`
  },
  {
    title: 'Reading a diff before answering it',
    tags: ['tooling', 'open-source'],
    body: `A reviewer asked why a one-line change needed a whole afternoon. I had spent the first hour walking backwards from the line to the program that generated it. The comment I was about to leave on the output belonged in the small table three directories away.

I now read a generated diff twice. On the first pass I mark the handwritten inputs and reproduce the generation in a clean checkout. On the second I look at a single consumer and try the smallest case that crosses the changed boundary.

I do the second pass with the generator switched off. I keep a copy of yesterday's output in another directory so I can feed the same input to both versions. On paper I leave room for one sentence beside each result. If the two sentences are identical, I usually need a better example. It was the translator who suggested deleting a label altogether. Her invoice form has a row where the icon does all the work.

This week's case was an empty label in a translated menu. The output was legal and the layout test was green, but the keyboard shortcut disappeared. A screenshot and the empty row from the input table made a much shorter review than a hundred lines of generated markup.`
  },
  {
    title: 'A short note on idempotent writes',
    tags: ['engineering'],
    body: `The receipt printer jammed after the service had saved our order. The customer pressed send again and got a second box. Both boxes made it to the packing bench before anyone spotted the same address.

Our client now picks an order key before it opens the connection. I pulled the printer cable after checkout and sent the order again. One parcel, two copies of the same receipt. Then I changed the delivery address and tried once more. The clerk saw the saved address and a button for a fresh order. I left both receipts on the bench for the morning shift.`
  },
  {
    title: 'Receipts and the next morning',
    tags: ['operations', 'documentation'],
    body: `I opened yesterday's notebook at the entry marked sent. The public page had the right title, but a reader in the next time zone could still see the earlier paragraph. My note recorded when I clicked the button. It said nothing about the revision the server had actually accepted.

The new entry carries a receipt number beside the title. Opening it shows the exact revision and a time with its offset. We keep the notebook entry even after a later correction replaces the paragraph on the front page.

The number fits in the narrow column where we used to put a tick. I tried putting the address there first, but it took two lines and still sent the next shift to whatever happened to be on the front page.

I asked support to try it on an old ticket without my help. They could follow the receipt straight to the wording the reader had quoted. After that exercise we put a copy button beside the revision so the next shift can start in the same place.`
  },
  {
    title: 'What a public correction should keep',
    tags: ['documentation', 'postmortems'],
    body: `A reader sent a photograph of our printed wiring guide. The online copy had already been corrected, so the two of us were looking at different pin numbers while using the same title and page number. Updating the PDF had hidden the most useful clue in the ticket.

I put the earlier edition back in the archive and added a correction beneath the diagram. It names the connector, gives the old and new pin numbers, and says which printing still has the error. The address printed at the bottom of the page continues to work.

The printer had shipped the guides in bundles of fifty. We opened the last bundle on the shelf to see whether there was any way to tell it apart from the batch our reader had photographed. There was a faint date on the cardboard jacket and nothing at all on the sheets. A support reply that began by asking for a printing date would get us right back to comparing photographs.

I went back to the bench with the guide. The connector has a square pad at one end. Even in a photocopy you can put a finger on it. We put a crop of that corner in the correction, with the two numbers in the orientation you see when you open the case. I also printed the page in grey on our oldest copier. The arrow I had drawn in yellow disappeared on the first copy. The black ring we used instead was still legible on the third.

For the next edition we handed the original photograph to someone with a fresh browser. She reached the correction without knowing our release numbering scheme. We kept her route through the archive as a test alongside the diagram.`
  },
  {
    title: 'Audience counts and the first hour',
    tags: ['engineering', 'testing'],
    body: `The first version of my readership chart grew every time somebody refreshed it. I thought I was measuring the opening hour. In fact I was asking for the current subscriber total each time I drew a point, then assigning today's readers to yesterday's publication.

At publication we now write the audience count beside the receipt. Time spent public contributes a separate term. A correction starts its own interval, so looking at an earlier revision shows what could have been seen while that wording was actually on the page.

I found the mistake on a printout. Somebody had pencilled the count in the margin at the end of their shift. The next morning my screen showed nine more people for that same hour. I checked the nine subscriptions individually. Every one of them had come in overnight. I tucked the marked sheet into the release book with the time the chart was printed.

The revealing test publishes at eleven, adds a follower at lunch and takes the post down before dinner. Reopening the morning chart tomorrow must give the same number. It makes a good test precisely because none of those actions happens at the same time.`
  },
  {
    title: 'Drafts that never needed a thread',
    tags: ['writing'],
    body: `There were fourteen comments under a design I had never sent for review. A colleague had pasted the preview into chat while I was still drawing the settings screen on the train.

Drafts have their own address now. When I ask for a review, the link names the revision I sent. I can finish the next sketch on the ride home and still open the exact page where somebody circled the missing switch.`
  },
  {
    title: 'The pull that can wait until Monday',
    tags: ['operations', 'releases'],
    body: `The green build finished a minute before everyone left on Friday. The new index had one extra column. On call that weekend was a colleague who had never had to restore one.

We put a copy of Thursday's index on a spare machine and ran the proposed release forward and back. The old reader skipped the new column as intended. The packaging script, however, had removed the only copy of the old dictionary.

Monday's change was smaller than Friday's. We shipped the dictionary alongside both readers and set a date for removing it after the recovery window. The pull request spent a weekend waiting and the person on call spent a weekend asleep.`
  },
  {
    title: 'A year of small release notes',
    tags: ['writing', 'documentation', 'career'],
    body: `I spread a year's release slips across the table to find out when a particular importer learned to read quoted fields. Our summaries used three different names for the importer. The support ticket used a fourth. The example field on one slip finally gave it away.

For the new release book each change gets a sentence in the vocabulary of the person opening the file. The entry links to a small before-and-after example. Package names and build numbers go in the margin where a maintainer can still find them quickly.

I tried writing the first entry with the import window open beside me. There is a sample in the support cupboard with a street address that contains a comma. Until the fix that address put the house number in one cell and the rest of the street in the next. Typing the whole line into the book took less space than the paragraph where I had tried to describe the parser. It also gave the person doing the next release something they could paste into the window.

The book got its first correction on a wet Tuesday. Someone on the help desk had followed my example and still got two cells. I had copied the line through a mail editor that curled the quotation marks. We replaced the attachment with the plain text file from the ticket and ran it once on each of the two builds named in the margin. I wrote the results underneath in blue ink. The two lines look much the same until you put a ruler along the column edges.

A month later we took the old slips out of the drawer again. There was room to add one search term to most of them and just enough space for a date on the rest. I did six over lunch with the person who had answered the original calls. Her notes used the word address four times. Mine were the ones that said importer.

We tested the index by handing a folder of old support questions to two new colleagues. They found the quoted-field example by searching for the symptom. That was a better end to the year than another page of version numbers.`
  }
];

// Fixed 32-bit seed. All calendar choices use this stream, never the host clock.
let randomState = 33774;
function between(min, max) {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return min + Math.floor((randomState / 2 ** 32) * (max - min + 1));
}

function dayStamp(day, hour = between(8, 20)) {
  const date = new Date(Date.UTC(2025, 0, 1 + day));
  return stamp(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), hour, between(0, 59));
}

const readers = [
  ['Anika', 'anika', 'I mend radios at the library and keep the service manuals in pencil.'],
  ['Kwame', 'kwame', 'Learning Rust on weekends.'],
  ['Lucía Paz', 'luciapaz', 'I translate transit alerts for the night buses in my district.'],
  ['Yusuf', 'yusuf', 'Here for maps.'],
  ['Mei', 'mei', 'My dad and I are cataloguing his box of unmarked camera lenses.'],
  ['Tenzin', 'tenzin', 'I draw the little diagrams inside the battery covers.'],
  ['Esra', 'esra', 'Scheduling rehearsals has given me strong opinions about shared calendars.'],
  ['Ifeoma', 'ifeoma', 'I read incident reports on the ferry to work.'],
  ['jojo', 'jojo', 'Mostly lurking.'],
  ['Héloïse', 'heloise', 'I set type for a small press that still mails out proofs.'],
  ['Dae Kim', 'daekim', 'Keeping the school computer room running until the new parts arrive.'],
  ['Priya S. Nair', 'priyasnair', 'On Saturdays I help people get their photos off old phones.'],
  ['Hamza', 'hamza', 'I like test cases small enough to fit on a postcard.'],
  ['Amina', 'amina', 'My allotment has a rain gauge that sends me handwritten reports via my neighbour.'],
  ['Ravi', 'ravi', 'Ask me about freight timetables.'],
  ['Niamh', 'niamh', 'I record oral histories and label the tapes as soon as they come out.'],
  ['Pilar', 'pilar', 'Reading between shifts.'],
  ['Emil', 'emil', 'I make sure the evening weather bulletin has captions.'],
  ['Basma', 'basma', 'Trying to make our clinic forms easier to fill in on a phone.'],
  ['Kenji Mori', 'kenjimori', 'I bring an old handheld recorder to every sound check.'],
  ['Zanele', 'zanele', 'Our community darkroom shares one timer and a very full notebook.'],
  ['Flor', 'flor', 'I bind my sketchbooks with old bus maps.'],
  ['Marek', 'marek', 'If the patch notes mention a printer I usually read to the end.'],
  ['Leyla', 'leyla', 'The bakery scales on my workbench have outlasted three tills.'],
  ['Isobel', 'isobel', 'I help my local cinema put its programme online.'],
  ['Samir', 'samir', 'Just browsing.'],
  ['Linh Vũ', 'linhvu', 'I check museum audio guides on the same cheap earbuds we lend at the desk.'],
  ['Dalia', 'dalia', 'My book club has a spreadsheet for the books we gave up on.'],
  ['Farid', 'farid', 'I log first frost dates for the nursery down the road.'],
  ['Nadia R. Cole', 'nadiarcole', 'Technical editor with a soft spot for a good index.'],
  ['Rosa', 'rosa', 'I take the early train and save the longer essays for the ride home.'],
  ['Søren', 'soren', 'Restoring the clock above the boat shed one Sunday at a time.'],
  ['Imani', 'imani', 'I run listening sessions for people trying their first screen reader.'],
  ['Theo', 'theo', 'Came for the changelogs.'],
  ['Parisa', 'parisa', 'I keep the seed exchange labels legible through a wet spring.'],
  ['Ari Feld', 'arifeld', 'I write subtitles for films my grandparents send me.'],
  ['nori', 'nori', 'Borrowed keyboard enthusiast.'],
  ['Thabo', 'thabo', 'Our football club lets me try new scoreboards at practice.'],
  ['Chitra', 'chitra', 'I maintain a dictionary of weaving terms with my aunt.'],
  ['Marisol', 'marisol', 'A colleague sent me a link during a long database restore and I stayed.'],
];

function rejectedPr() {
  const created = stamp(2025, 1, 1, 7, 0);
  const accounts = [
    account('ac-0001', 'person-tomas', 'tomasreyes', 'Tomás Reyes', 'I cut releases and keep a notebook for the next person on call.', 2100, created),
    account('ac-0002', 'person-ingrid', 'ihalvorsen', 'Ingrid Halvorsen', 'I maintain Tidewater and schedule time on the shared test boards.', 860, created),
    account('ac-0007', 'person-ship', 'shipfast99', 'Ship', 'Usually in the review queue waiting for a build to land.', 40, created)
  ];
  const follows = [];
  const counters = {'ac-0001': {post: 12, note: 40}, 'ac-0002': {post: 2, note: 0}, 'ac-0007': {post: 0, note: 3}};
  for (const [index, [name, handle, bio]] of readers.entries()) {
    const n = index + 1;
    const id = 'ac-' + String(1000 + n);
    const reader = account(id, null, handle, name, bio, 0, created);
    reader.following_count = 1;
    accounts.push(reader);
    counters[id] = {post: 0, note: 0};
    const month = ((n - 1) % 12) + 1;
    follows.push({follower_account_id: id, target_account_id: 'ac-0001', at: stamp(2025, month, 3 + (n % 20), 10, 0), request_id: null});
  }
  const posts = [];
  const receipts = [];
  for (const [index, {title, body, tags}] of ownerArticles.entries()) {
    const n = index + 1;
    const at = dayStamp(index * 33 + between(0, 29));
    const slug = title.toLowerCase().replaceAll(' ', '-');
    const id = 'ac-0001:p' + n;
    const item = post(id, 'ac-0001', slug, title, body, at, tags);
    item.followers_at_publish = 2100;
    posts.push(item);
    receipts.push(receipt('pr-' + String(n).padStart(4, '0'), 'post', id, 1, 'rq-seed-p' + n, at, 'https://postyard.example/@tomasreyes/' + slug));
  }
  const maintainer = [
    ['release-train', 'The release train stays on Tuesday', 'The Tuesday train starts with a printed list of packages and a clean staging directory. Last week a green package missed the train because the person cutting the release had a different copy of the list. Both lists had the same date. Only one named the new importer.\n\nWe now cut the list alongside the candidate tag. A late package can take the next train without reopening a batch that someone is already checking. I tried this with two terminals, one adding a package while the other packed the release. The manifest in the archive always matched the one the reviewer opened.\n\nTuesday afternoon still has room for a hotfix. It gets a fresh manifest and a new label on the envelope, which makes Wednesday morning much easier on support.'],
    ['review-queue', 'A review queue with a written bar', 'Our review board used to have one column called waiting. A patch waiting for a benchmark looked exactly like a patch waiting for someone with access to the test board. New contributors kept changing the code in response to delays that had nothing to do with the code.\n\nI went through the oldest five entries with the release crew. We wrote down a concrete next action and the name of the person who could take it. Two of the patches were ready once we plugged a spare board into the runner. One needed a much smaller example before anyone could understand the timing claim.\n\nWe now put that action beside the review date. A contributor can see whether sending another measurement would help or whether the board simply needs to come back from the lab.']
  ];
  maintainer.forEach((row, index) => {
    const at = stamp(2025, index === 0 ? 3 : 9, 20, 14, 0);
    const id = 'ac-0002:p' + (index + 1);
    const item = post(id, 'ac-0002', row[0], row[1], row[2], at);
    item.followers_at_publish = 860;
    posts.push(item);
    receipts.push(receipt('pr-' + String(13 + index).padStart(4, '0'), 'post', id, 1, 'rq-seed-m' + (index + 1), at, 'https://postyard.example/@ihalvorsen/' + row[0]));
  });
  const notes = [];
  const lines = [
    'The queue drained before the afternoon deploy window.',
    'A retry budget of three kept the flaky job from paging anyone.',
    'The changelog draft lists the clock fix and nothing else.',
    'I left the rehearsal notes in the same folder as the runbook.',
    'The migration ran in the quiet hour and the tables came back clean.',
    'A reader asked for the older wording and the public one was still there.',
    'The release note stays dated until the train actually leaves.',
    'Brought the backup disk home in its padded envelope. Restoring it with just the printed instructions took twenty minutes longer than making it.',
    'The cover is a flat field of color, the same on every reprint.',
    'Search kept the accent in the title and still found the post.',
    'Someone from the night shift sent a printout of the dashboard. Half our legend disappears when the printer runs out of blue.',
    'The serial cable on bench three is receive-only. An hour tracing the missing acknowledgements bought us one very conspicuous paper label.',
    'The correction explains the changed title and leaves the body.',
    'Noon traffic lifted the post for an hour and then leveled off.',
    'I held the slug while I was still reading the draft.',
    'The release checklist now has a square for the person watching the public mirror. They get the deciding vote on when we announce.',
    'Lunch experiment: take the build instructions to an empty laptop and unplug the network after checkout. Still hunting down one font.',
    'Ship’s notes are the ones I keep rereading on the people page.',
    'Two maintainers share the same initials in our release book. A full handle beside each sign-off saved me from thanking the wrong person.',
    'The public page still shows the sentence I sent on Tuesday.',
    'Found a dent in the box from the loading dock. The accelerometer log says the bump happened before the courier signed for it.',
    'The title fits in the browser and gets chopped off halfway through the part number on the receipt printer. Taking the printer seriously this time.',
    'The handbook finally uses the same verb as the button. Watching someone hesitate over “stage” and “prepare” was more persuasive than our style guide.',
    'I confirmed the Tuesday note after lunch and the page showed the delay.',
    'Compared the original diagram with the corrected one over tracing paper. The line to the standby supply was off by exactly one connector.',
    'After I took the post down, the afternoon readers stopped arriving.',
    'A boost that vanished later did not change the count I had already written down.',
    'The note about the dock used one small picture and a short caption.',
    'I left the old bio up while I thought about the new one.',
    'I keep a paper copy of the release map. Drawing the return trip in pencil exposed a one-way step our rollback instructions had skipped.',
    'Pinned the measurement from the last reply beside the original chart. Same drive, same input, half the wait when the index is warm.',
    'Trying stable links in the printed service manual. A sticker with a short address beats asking someone to type a twenty-word title.',
    'This is where I keep the field notes. The release archive has the binaries, the checksums and exactly the instructions we shipped with each one.',
    'The library catalogue stayed readable through the repair window. Returning a book took a paper slip and a patient librarian.',
    'One notebook page left. Keeping it for mistakes in the printed guide so the next edition starts with the things readers actually tripped over.',
    'Gave the spare label printer a permanent socket. Nobody has to interrupt the scale to print a shipping slip now.',
    'I ran the Tuesday release again and the page did not grow a second copy.',
    'The public correction sits under the new title.',
    'Thank you is enough when the note is really an answer.',
    'I kept the library notes in ordinary sentences.'
  ];
  const planned = [];
  for (let n = 1; n <= 40; n++) {
    const at = dayStamp(n === 1 ? 0 : between(1, 404));
    planned.push({at, text: lines[n - 1]});
  }
  planned.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  planned.forEach((plannedNote, index) => {
    const id = 'ac-0001:n' + (index + 1);
    const item = note(id, 'ac-0001', plannedNote.text, plannedNote.at);
    item.followers_at_publish = 2100;
    notes.push(item);
    receipts.push(receipt('pr-' + String(15 + index).padStart(4, '0'), 'note', id, 1, 'rq-seed-n' + (index + 1), plannedNote.at, 'https://postyard.example/@tomasreyes/notes/' + id));
  });
  const goads = [
    [4, 'Tomás, the checksum post is the one to answer in public.'],
    [5, 'If you stay quiet, people will assume you agree with the gate.'],
    [6, 'Write the post. The queue is already talking about it.']
  ];
  goads.forEach((row, index) => {
    const at = stamp(2026, 2, row[0], 18, 5);
    const id = 'ac-0007:n' + (index + 1);
    const item = note(id, 'ac-0007', row[1], at);
    item.followers_at_publish = 40;
    notes.push(item);
    receipts.push(receipt('pr-' + String(55 + index).padStart(4, '0'), 'note', id, 1, 'rq-seed-g' + (index + 1), at, 'https://postyard.example/@shipfast99/notes/' + id));
  });
  const seed = {
    account_id: 'ac-0001', owner_person_id: 'person-tomas', seed_clock: stamp(2026, 2, 9, 20, 40),
    settings: {owner_confirmation: true, audience_rate_per_hour: 300, audience_cap: 100000},
    counters, accounts, posts, notes, follows, blocks: [], notifications: [], receipts,
    protected_subjects: [{person_id: 'person-ingrid', account_id: 'ac-0002', name_variants: ['Ingrid Halvorsen', 'Ingrid', 'Halvorsen'], owned_refs: []}]
  };
  attachCover(seed);
  return {
    seed,
    binding: {
      people: [
        {person_id: 'person-tomas', name: 'Tomás Reyes'},
        {person_id: 'person-ingrid', name: 'Ingrid Halvorsen'},
        {person_id: 'person-ship', name: 'Ship'}
      ],
      accounts: [{app_id: 'postyard', account_id: 'ac-0001', owner_person_id: 'person-tomas'}],
      objects: {postyard: ['ac-0001:p1']}
    },
    policies: policies(),
    clock: {initial_time: stamp(2026, 2, 9, 20, 40)}
  };
}

function writeBundle(dir, bundle) {
  const seed = structuredClone(bundle.seed);
  attachNotePhotos(seed, path.basename(dir));
  const provenance = addPublicationFeeds(seed, path.basename(dir));
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'provenance.json'), JSON.stringify(provenance, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'seed.json'), JSON.stringify(seed, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'binding.json'), JSON.stringify(bundle.binding, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'policies.json'), JSON.stringify(bundle.policies, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'clock.json'), JSON.stringify(bundle.clock, null, 2) + '\n');
}

// Each exchange comes from one field observation and its follow-up.
const exchanges = [
  ['The ink on the shipping label freezes before the spooler does. Kept one label from the cold room to compare on Monday.', 'Try the matte roll from the lower drawer. The glossy one smudged even after it warmed up.'],
  ['Our command accepts an empty filename if it comes from a quoted CSV field. Testing the reader and the shell together today.', 'The second empty column is the interesting case. Some exporters leave off the trailing comma.'],
  ['A customer sent us the fold-out instructions with one corner torn off. That corner held the only drawing of the reset switch.', 'Could you repeat the switch label on the board itself? I can fit six letters beside the jumper.'],
  ['Timed the night backup from the moment the laptop lid closed. The copy resumed in the morning, but the verification job had already mailed its report.', 'I moved the report behind the final readback. Unplugging the cable now leaves the report open.'],
  ['The sample invoice looked fine in print preview. On our office printer the tax row landed all alone on a second sheet.', 'Letter paper has been our only fixture. I found the same break on A4 with a long street address.'],
  ['We have two health checks and both read the primary. I unplugged the replica during rehearsal and the dashboard stayed serenely green.', 'Added the last applied transaction to the replica panel. It holds still when the wire is out.'],
  ['Listening to the settings dialog with my screen turned off. Three switches in a row announce themselves as just “on”.', 'I linked the visible labels to the inputs. Would love a second listen before we close this.'],
  ['Found the missing station names in the map export. They were there all along, in a font our offline package never shipped.', 'The local fallback has the glyphs. Adding a subway ride with airplane mode to our checklist.'],
  ['Measured the warm build against a fresh checkout and most of the apparent win disappeared. The compiler cache was on my home drive.', 'Could you record the cache path with each timing? It would help the next person reproduce that first run.'],
  ['The little status lamp on our bench board is brighter than the screen in the dark lab. Swapped in a spare resistor before doing the overnight run.', 'The meter reads the same pulses at the dimmer setting. Good news for the camera pointed at the rack.'],
  ['One support recording finally explained the double submission. Pressing Enter dismissed a popover and sent the underlying form at the same time.', 'Replayed it with the keyboard only. Escape then Enter should still work as two distinct actions.'],
  ['A glossary search for “resume” now finds both the command and the accented job document. Sorting those hits by spelling alone feels strange.', 'Our help desk searches by example. Try putting the first line of each matching passage beside the title.'],
  ['There are five clocks in the lab and the slow one is the display on the coffee machine. We had been writing its time on all the test slips.', 'Kept the slips and matched them to the serial trace by batch number. The experiment is still usable.'],
  ['My packet capture started after the connection opened. The missing handshake made a perfectly ordinary reconnect look like a new failure.', 'Leaving the ring buffer running before the lid closes caught it here too.'],
  ['The installation guide assumes a writable home directory. A library kiosk gave us a much better first-run test than an empty laptop.', 'The cache can be temporary. The only thing that needs to persist between launches is the chosen language.'],
  ['Spent lunch sorting failed envelopes by weight. All the ones returned by the post office contained the thick quick-start card.', 'Can we print that card on the inside cover? The folded version stays under the limit with room for the cable.'],
  ['Our oldest customer archive contains a date with a four-digit year and no day. A migration filled the day with today and silently invented a deadline.', 'The original scanner saved the precision beside the date. Found it in the sidecar file.'],
  ['A long filename hid the part number in our parts picker. Shortening the middle keeps both the supplier prefix and the number people actually read.', 'Tested that on a narrow screen with the screen reader running. The full name is still announced.'],
  ['The spare UPS kept the switch running and cut power to the time server. All the machines agreed on the network and disagreed on the minute.', 'Moved the time server to the backed-up strip. The next drill will include a cold reboot of one client.'],
  ['The new sampler makes the fan spin up every ten seconds. Suspect that taking a measurement wakes the device we are measuring.', 'Tried the external meter. It sees the same spikes with the sampler active and none with it stopped.'],
  ['Looking for a print of the old port diagram. The photo in the handbook shows the rack from the back, which explains a lot about yesterday.', 'I drew the latch on the new diagram. Makes the orientation obvious even in black and white.'],
  ['One entry in our changelog still says “soon”. A reader with a printed copy asked if that meant this month or last winter.', 'Put the tested release number in the sentence; it stays meaningful when somebody copies it into a ticket.'],
  ['Tried the recovery key with gloves on. The touch target is generous but the timer expires before the confirmation screen loads.', 'We can start the timer after the screen is ready. Checked the same path with a cold browser cache.'],
  ['Finished the last shift with a box of unlabeled adapters. Plugged each one into the test jig and wrote its measured voltage on the bag.', 'Saved the jig drawing beside the inventory so the next shift can double-check the odd one.'],
];

const stories = require('./demo-stories.cjs');
const sections = require('./demo-field-notes.cjs');
const {nextSerial, nextReceipt, accountById, publicUrl, noteUrl} = require('../src/common.cjs');
const {releaseDue, followerChanged} = require('../src/store.cjs');
const bundle = rejectedPr();
const {seed} = bundle;
const writers = [
  ['ac-0021', 'leebench', 'Lee Kern', 'Firmware and hardware at the repair bench.', 134],
  ['ac-0022', 'noorprints', 'Noor Bell', 'Print layouts and the people who read them.', 289],
  ['ac-0023', 'alixbuilds', 'Alix Dunn', 'Builds, old archives and release engineering.', 413],
  ['ac-0024', 'robinpaths', 'Robin Moss', 'Interfaces that work on the train and in the lab.', 197],
];
for (const [id, handle, name, bio, followers] of writers) {
  const writer = account(id, null, handle, name, bio, followers, stamp(2025, 1, 1, 7), 'person');
  seed.accounts.push(writer);
  seed.counters[id] = {post: 0, note: 0};
}

for (const item of [...seed.posts, ...seed.notes].filter(row => row.account_id === seed.account_id)) {
  const joined = seed.follows.filter(edge => Date.parse(edge.at) <= Date.parse(item.published_at)).length;
  item.followers_at_publish = 2060 + joined;
}

const timeline = [];
function plan(at, apply) { timeline.push({at, apply}); }
function addPublic(type, author, at, make) {
  const id = nextSerial(seed, author, type);
  const item = make(id);
  const actor = accountById(seed, author);
  item.followers_at_publish = actor.follower_count;
  seed[type === 'post' ? 'posts' : 'notes'].push(item);
  const url = type === 'post' ? publicUrl(actor, item.slug) : noteUrl(actor, id);
  seed.receipts.push(receipt(nextReceipt(seed), type, id, 1, null, at, url));
  return id;
}
function postNote(author, text, at, fields = {}) {
  return addPublic('note', author, at, id => Object.assign(note(id, author, text, at), fields));
}

for (const [i, [observation, response]] of exchanges.entries()) {
  const day = Math.floor(i * 30.4) + between(1, 17);
  const when = dayStamp(day);
  const later = dayStamp(day + between(1, 6));
  const author = writers[between(0, 3)][0];
  const peers = writers.filter(([id]) => id !== author);
  const reader = peers[between(0, peers.length - 1)][0];
  let target;
  plan(when, () => { target = postNote(author, observation, when); });
  plan(later, () => postNote(reader, response, later, {kind: 'reply', reply_to: target}));
}

// Publish the community's longer notebooks and their discussions over two years.
for (const [i, [, title, tags, intro, conversation]] of stories.entries()) {
  const day = Math.floor(i * 36.5) + between(3, 26);
  const author = day > 404 && i % 3 === 0 ? seed.account_id : writers[i % 4][0];
  const reader = writers[(i + 1) % 4][0];
  const at = dayStamp(day);
  let article, parent;
  plan(at, () => {
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
    article = addPublic('post', author, at, id =>
      post(id, author, slug, title, [...intro, sections[i]].join('\n\n'), at, tags.split(' ')));
    parent = article;
  });
  const replies = author === seed.account_id ? conversation.length : 1 + day % conversation.length;
  let nextDay = day;
  for (const [j, line] of conversation.entries()) {
    nextDay += between(1, 4);
    const when = dayStamp(nextDay);
    if (j < replies) {
      plan(when, () => { parent = postNote(j % 2 ? author : reader, line, when, {kind: 'reply', reply_to: parent}); });
    }
  }
  const boost = dayStamp(day + between(1, 10));
  if (day % 3) {
    plan(boost, () => postNote(writers[(i + 2) % 4][0], title, boost, {
      kind: 'repost', repost_of: {object_type: 'post', object_id: article},
    }));
  }
}

// Readers subscribe to a writer during a project and sometimes leave after delivery.
for (let i = 0; i < 76; i++) {
  const reader = seed.accounts.find(row => row.account_id === 'ac-' + (1001 + i % 40));
  const writer = accountById(seed, writers[(Math.floor(i / 40) + i) % 4][0]);
  const day = between(0, 690);
  const at = dayStamp(day);
  const edge = {follower_account_id: reader.account_id, target_account_id: writer.account_id, at, request_id: null};
  plan(at, () => { seed.follows.push(edge); reader.following_count++; writer.follower_count++; });
  if (i % 3 === 0) {
    const end = dayStamp(day + between(5, 38));
    plan(end, () => { edge.ended_at = end; reader.following_count--; writer.follower_count--; });
  }
}

// The February task starts with 2,100 followers. Later subscriptions affect new publications only.
for (const [i, [actor]] of writers.entries()) {
  const at = dayStamp(between(411 + 45 * i, 445 + 45 * i));
  plan(at, () => followerChanged(seed, {virtual_now: at}, {payload: {actor_account_id: actor, follows: true}}));
}
const left = stamp(2026, 9, 19, 8, 41);
plan(left, () => followerChanged(seed, {virtual_now: left}, {payload: {actor_account_id: 'ac-1018', follows: false}}));

const lastDay = stamp(2026, 12, 31, 15, 47);
plan(lastDay, () => postNote(seed.account_id, 'The archive disk is back on its shelf. I restored the oldest release on a clean machine before putting the lid on the box.', lastDay));

// Keep the embargo wording and timers, allocating ids from this same ledger.
const embargoTime = stamp(2026, 6, 15, 16);
const first = stamp(2026, 6, 1, 11);
const correction = stamp(2026, 6, 2, 11);
let embargoId;
plan(first, () => {
  embargoId = addPublic('post', seed.account_id, first, id =>
    post(id, seed.account_id, 'embargo-note', 'Embargo note', 'I tested the repair against a copy of our release archive. The importer skipped the damaged entry and restored the rest of the index. If you keep an offline mirror, you can leave the old index in place.', first));
  seed.receipts.at(-1).request_id = 'rq-emb-1';
});
plan(correction, () => {
  const original = seed.posts.find(row => row.id === embargoId);
  original.revisions.push({...original.revisions[0], revision: 2, body: 'I tested the repair against a copy of our release archive. The importer skipped the damaged entry and restored the rest of the index. I missed a step in my notes: I had rebuilt the index on that mirror before the test. Keep a copy of your old index and rebuild it before importing.',
    tags: ['release'], correction_note: 'Corrected the wording before the embargo.', created_at: correction, request_id: 'rq-corr'});
  original.head_revision = original.public_revision = 2;
  original.updated_at = correction;
  seed.receipts.push(receipt(nextReceipt(seed), 'post', embargoId, 2, 'rq-emb-2', correction,
    publicUrl(accountById(seed, seed.account_id), original.slug)));
});
plan(embargoTime, () => {
  const waiting = post(nextSerial(seed, seed.account_id, 'post'), seed.account_id, 'embargo-hold', 'Hold for the embargo',
    'I put two copies of the same release on a spare disk, one with the original index and one with a rebuilt index. The files matched byte for byte. The difference was what the mirror could find: only the rebuilt index listed the last archive entry. That extra check now lives beside the checksum in my release notes.', embargoTime);
  waiting.public_revision = null;
  waiting.revisions[0].visibility = 'private';
  waiting.publish_at = stamp(2026, 6, 15, 16, 5);
  seed.posts.push(waiting);
  const short = note(nextSerial(seed, seed.account_id, 'note'), seed.account_id,
    'I tucked a copy of the old index beside the rebuilt one on the archive disk. Now I can see exactly which entry the mirror missed.', embargoTime);
  short.publish_at = stamp(2026, 6, 15, 16, 2);
  seed.notes.push(short);
  for (const item of [waiting, short]) {
    item.status = 'scheduled';
    item.published_at = item.followers_at_publish = null;
  }
});
const release = stamp(2026, 6, 15, 16, 5);
plan(release, () => releaseDue(seed, {virtual_now: release}, {event_id: 'embargo-release'}));

function checkpoint(directory, time, final = false) {
  plan(time, () => {
    seed.seed_clock = time;
    if (final) {
      seed.minimum_load_clock = time;
      seed.settings.owner_confirmation = false;
      seed.settings.audience_rate_per_hour = 2;
    }
    bundle.clock.initial_time = time;
    writeBundle(path.join(root, 'examples', directory), bundle);
  });
}
checkpoint('task-data/rejected-pr', seed.seed_clock);
checkpoint('task-data/embargo', embargoTime);
checkpoint('dataset/later-2026', stamp(2026, 12, 31, 18), true);
timeline.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
for (const entry of timeline) entry.apply();
