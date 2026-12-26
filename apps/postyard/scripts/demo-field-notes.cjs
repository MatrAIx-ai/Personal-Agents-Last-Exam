'use strict';

// Additional sections from each writer's notebook, in story order.
module.exports = [
  `## Reading the two slips

The first clue was a strip of label tape on the packaging table. Someone had written down the two build numbers because the second box looked familiar. I put the slips side by side and asked our packer which one she would send to a customer who asked for the afternoon release. She had to open the envelopes to answer.

There are three separate questions on that table. When did the build finish? What did the clock on the wall say? Which box did we hand over? We had stored a single string in all three places. That worked through a summer of ordinary Mondays. Moving the timestamp to UTC fixed the ordering and keeping the zone in the display fixed the conversation with the person who packed it.

1. Write both instants to an empty queue.
2. Claim the first box and stop the worker.
3. Start a fresh worker and claim the second box.

I ran the same exercise in spring. A local hour that never happened needs a clear error at entry. Our two little slips now live beside that example.`,
  `## A rehearsal with a second writer

I picked the largest customer catalog that fits on a development disk. A copy made the locking behavior easy to see, but there was nobody editing it during the first run. For the next rehearsal I opened a second terminal and kept changing the description of one popular item while the migration worked its way past it.

The surprising wait was at the end of a batch. The job had already printed its row count and was still holding the transaction open while it formatted the progress report. I moved the message after commit and used the committed checkpoint as the value printed beside the count. A person restarting the job now sees exactly the same place as the database.

The last page of my notebook has two numbers: how long the slowest edit waited and how many old entries remain. The second number can fall steadily while the first one gets worse. We will watch both during the move.`,
  `## Try opening last winter's envelope

I handed last winter's archive to someone who had joined in June. She could tell which version the file belonged to by reading its name. Her next question was whether it would run on the small machine beside the printer. The build directory had carried that information in its name and we had left the directory behind when we copied the file.

~~~yaml
target: aarch64-unknown-linux-gnu
compiler: rustc 1.82.0
manifest_version: 1
~~~

The manifest is deliberately small enough to print beside a shipping label. Each field has a consumer. Support reads the target before sending a download. A developer comparing two builds reads the compiler and lockfile digest. Our archiver reads the manifest version before interpreting any of the remaining fields. An unfamiliar version causes it to keep the original bytes for later inspection.

Next time we cut a release, the person packing the envelope will swap desks with the person opening it. I want both of them to have a dull afternoon.`,
  `## Following a cached copy

A colleague reproduced the mismatch from a hotel connection after our office machines had all started showing the new file. I asked her to keep both downloads and the address from the browser bar. The addresses matched our release note exactly. The response ages were different by almost the whole duration of the incident. We had tested a fresh origin and missed the copy closest to the reader.

~~~shell
sha256sum -c archive.tar.gz.sha256
~~~

I keep the check in an empty directory with the filenames people actually download. It caught a second, smaller mistake during rehearsal. The checksum file still referred to the name of the archive in the staging directory. A correct digest is difficult to use when the command needs an explanation and a rename before it works.

Once both generations were available side by side, we could change the pointer back during a rehearsal and verify the older pair too. I left that test in the release notes for the next person on duty.`,
  `## Who still has the old address?

Six visits looked small until support explained that one handbook page is shared with every new customer during their first call. One broken example there would have been enough to spoil a whole morning of introductions. We asked the support desk to try the replacement from the same browser profile they use on those calls.

The old route accepted a language in its query string. Our first redirect dropped it. That was invisible on my machine because my preferred language happened to be the default. I added the translated link to the rehearsal and watched the title change on the destination page. We also copied the address into a fresh window to check what a customer would see after the call.

The deletion went in with a short note naming the last known reader and the person who updated the handbook. That gave the next person looking through the history somewhere sensible to start.`,
  `## The last few bytes

I could reproduce the failure on a quiet afternoon by sending a long filename to a sink with a tiny buffer. The worker saw a successful write and assumed it had sent everything. The sink had accepted just enough bytes to end on a slash. From its point of view the write really had succeeded. Our code had forgotten to ask how much it had written.

The new fixture uses a sentence with a distinctive final word. Checking only the number of lines would miss a truncated final line that still had its newline. I compare the complete byte sequence and then ask the reader whether it saw the end marker. Killing the worker between those two operations gives a file that is readable but correctly labelled incomplete.

The build room keeps a printed copy of the last error from a bad release. I replaced our old example with the complete line. It finally names the missing file.`,
  `## Give the selection an address

The failure was easiest to see in a paragraph with two identical sentences. A search for the selected word always found a plausible match, even when the caret belonged in the other sentence. A paragraph id and a pair of offsets gave us an address we could inspect without guessing what the writer meant.

~~~javascript
const selection = [input.selectionStart, input.selectionEnd];
input.value = refreshedText;
input.setSelectionRange(...selection);
~~~

That little example assumes the text before the selection survived the refresh. Our editor makes the same check before applying the offsets. When the paragraph has been replaced, we leave the local text in the editing surface and offer the changed passage beside it. Silently guessing a new insertion point is painful for someone typing on a phone.

I keep one keyboard test with the selection going backwards as well. People do select text from right to left, especially when correcting the beginning of a sentence they have just typed.`,
  `## Start where the reader starts

I first tested the switch by tabbing directly to its container in a component preview. On the real settings page the path was longer. A person coming from the account menu met a heading, a description and a link to help before reaching the switch. Returning them to the top of that sequence after every save felt much more disruptive than the little preview suggested.

- Change the setting with Space and wait for the receipt.
- Read the status announcement once.
- Press Space again without touching Tab.

We tried the same sequence when the server refused a change. The switch kept its last saved value and the message explained which setting needed attention. A second request could be made from exactly the same place. I did the last pass with the monitor turned off and a colleague writing down what she heard.

The mouse went back on my desk the next day. The keyboard tour stayed on the checklist for settings changes.`,
  `## The walk back down

I printed the previous edition of the directions before leaving home. At the fork the wording had changed from a bridge crossing to a trail marker. A map from one edition and directions from the other would send a walker to two different places. Checking whether a tile exists in the cache tells us very little about whether the bundle belongs together.

The download now finishes in a temporary cache named for the edition. One small record identifies the edition the reader has opened. If the connection drops, the reader keeps that edition and can see the date it was saved. The next download removes any unfinished temporary copy after checking that nobody is still using it.

## Who is using the old edition?

One awkward case only showed up on the return journey. My partner opened the old map on her phone, left the directions on screen, and let the next edition download while we stopped for tea. At the fork she panned sideways. Half the old tiles were gone. The download had finished successfully and a cleanup task had immediately removed everything outside the newest edition. That was safe for a freshly opened map. It was a poor choice for someone who was already looking at a trail.

We gave each open map a named edition for the length of its visit. The map keeps reading that edition even if a newer one arrives in the background. On the next launch the reader chooses the newest complete edition and can release the previous copy once its last view closes. Our test opens two views at once, pans one across the edge of the saved area and changes editions in the other. A missing tile has a visible boundary and the text directions still tell you how to get home.

I took the phone out again after supper with data switched off and the application fully closed. The water stop and the directions opened together on a cold start. That is the test I trust before packing my bag.`,
  `## Where the stopwatch starts

The build chart counted the time between invoking the compiler and producing an archive. Release coordinators measured from pressing the button to seeing a download. Both clocks were accurate. The missing interval was long enough for somebody to make tea, check the chart, and reasonably wonder whether the button had worked.

I wrote down four instants per job on a Friday rehearsal. They were the request time, the assignment time, the first successful checkout read and the beginning of compilation. That small list made a pattern visible without installing another collector. The delay appeared after assignment, so adding workers would have added more readers to a disk that was already busy.

At the next rehearsal we let the smallest archive go first and spaced the remaining checkouts a few seconds apart. The final build still started early enough to ship. The coordinator could also see a job moving while the compiler chart stayed flat.

## Count the time a person waits

The first chart after the change looked splendid. Average checkout time was down and the build machines were drawing less power. One small documentation release still took half an hour. It arrived just after the Friday group, waited quietly behind it, and never appeared in the weekly summary because the summary grouped jobs by the day they completed. Shifting a long job past midnight shifted its waiting time into the next day. That wasn't the question the release coordinator had asked us.

We changed the notebook to group by the instant the request arrived and recorded incomplete jobs with an open right edge. A Wednesday request still belongs to Wednesday when it finishes on Thursday. If the operator has to cancel a request to move something urgent, the time the customer spent waiting still appears. Reading the graph that way made the effect on small jobs visible without changing the estimator or inventing a new measure of importance.

We kept the separate wait band even after the Friday backlog went away. It gives us an honest place to put the next unexplained minute.`,
  `## Ask for the receipt

The test had a comment that said to wait for the database. We put that comment on a sticky note and tried to describe what the database would say when it was ready. The answer was pleasantly concrete: the new record should be readable from a second connection after the writer reports its transaction committed.

Our first replacement fixture made the writer signal as soon as it entered the transaction. That version passed on a fast laptop and failed on the build worker for exactly the old reason. We moved the signal to the return from commit and had the test reader use its own connection. The test could then distinguish a write in progress from a row another person could actually read.

My teammate took the sticky note home. Her version of the question now sits in our review template: who can observe the result at the moment this check passes?`,
  `## Keep the verb in view

Our longest translated action had three words. On a narrow screen the first word fitted neatly beside its icon while the remaining two ran into the next button. Reading the English screenshot alone, I would never have looked at that boundary. We set up the toolbar with the longest translation and changed the width slowly enough to see where the layout ran out of choices.

The important decision was which things could move independently. The icon and its label belong together. Two separate actions can move onto separate rows. A line break inside a long word is a last resort for a screen with very little space left. Treating those three decisions separately let us remove two different screen-width exceptions.

I asked the reading group to try the new toolbar at their usual text size. One person enlarged it another step to read outside in sunlight. Every action remained reachable, which made that sunny screenshot a better fixture than the one on my desk.`,
  `## Put the units back in the margin

I copied a plan onto paper and asked a teammate to circle every place a row count changed meaning. At the top we were counting customers. One join lower we were counting invoices. At the bottom the unit was an invoice line. Each number looked reasonable on its own. The difficulty came when I read all of them as if they referred to the same thing.

~~~sql
SELECT customer_id, count(*) AS invoice_count
FROM invoices
GROUP BY customer_id;
~~~

Our smallest fixture contained one invoice per customer and one line per invoice. It made a wonderful demonstration of the syntax and a terrible rehearsal for the production report. I added one customer with a month of daily invoices and put twenty lines on a single invoice. The overall table stayed small enough to inspect by hand. The two arrangements finally gave different counts at the join.

## Carry a pencil through the join

Start with one customer and follow that customer's rows through the original query. On my paper copy I wrote a short stroke each time the same invoice arrived at the price lookup. The price was stable for the whole report. Paying for the lookup a second time could never change its answer. This was the first place where I could explain the extra work in words that made sense to the person who requested the report.

The proposed grouping moves an operation across a boundary, so there is a correctness question before there is a speed question. An invoice with zero lines should still appear in the customer's count. A customer whose last invoice was void should appear according to the rules of the report. I asked our bookkeeper for one example of each case and wrote down her expected answer before changing the query.

1. Compare the grouped totals by customer.
2. Check the two exceptional customers by hand.
3. Save the row counts and the plan with the fixture.

The first run on my laptop was slower after grouping. The original query had just read the tables into memory. Running both versions again in opposite order made the apparent reversal disappear. We kept the counts in the review because another reader could reproduce those on a machine with a different amount of memory. Elapsed times went into a separate column with the database version and the order of the runs.

## Save a plan that somebody else can read

We had a final surprise when a colleague restored the fixture on her laptop. Her planner chose a simple scan for the small exceptional customer and an index for the monthly report. I had expected the same plan shape on both machines. Checking the result rows first helped here. Both reports agreed with the bookkeeper's answer, and the grouped customer count still reduced the input to the price lookup. The disagreement was confined to a choice about how to fetch a small set of rows. Making the test depend on that choice would have tied a business rule to one particular estimate.

The file beside the plan now names the database version, the indexes, the number of customers and the distribution of lines per invoice. I included the statement that fills the exceptional customers as well. Nobody should have to infer whether an empty invoice was deliberate by staring at a plan captured three months ago. When we repeat the experiment after a database upgrade we can check the business answer first and only then ask whether the changed estimates deserve time from a human. That order has already saved us a review of a perfectly healthy sequential scan.`,
  `## Keep a trace of the ordinary press

My first recording was the most spectacular bounce I could find. The contact changed state several times while my finger was still moving down. It made a beautiful test case until I realised that any implementation which ignored a key for a whole second would pass it. An ordinary typist would notice that fix in the first word.

I borrowed a second keyboard with lighter switches and asked its owner to type a short address twice. We kept the raw edge times and a separate list of intended letters. Recording both gives someone adjusting the threshold a way to check every deliberate press against the output. It also leaves us a route back to the original measurements if we change the timer resolution.

The spare keyboard went back to its owner on Friday. The recorded traces take up less space than a single photograph of the board, and both are much easier to send through review than a parcel full of switches.`,
  `## Read the boxes aloud

We gave each person at the table a different colour of pen. First we drew the addresses that existed in the configuration. Then we wrote the names of the people who believed they would receive a test call. The two colours first disagreed at a fallback used only when the primary schedule had nobody on duty.

The old fallback still had a perfectly sensible team name. Checking that the address existed would have marked the route healthy. We picked a quiet time, sent a labelled test signal and waited for a human acknowledgement. The person who answered worked on another product and had been forwarding the occasional late call by hand for six months.

I photographed the drawing before anyone wiped it off. There is a date under each fallback now, along with the name of the person who last answered a real test call. That small bit of pencil has outlasted several copies of the routing diagram.`,
  `## Two ways to count to the comma

The scanner reports a range in bytes because that is how it slices the input. A reader sees characters on a line. For a plain English example the two counts agree often enough to hide the difference. I wrote an accented place name before the empty entry and the underline shifted far enough to point at a perfectly valid value.

We now carry the original byte range all the way to the display function. It finds the start of the line, measures the prefix as the source viewer does, and only then places the caret. Keeping that conversion at the last possible point lets an editor that accepts byte ranges consume the same diagnostic without undoing the display calculation.

I kept the original short error message. Showing the punctuation in the right place did more for the reader than adding another sentence about how the grammar works. The next person to open the broken example fixed it on the first attempt.`,
  `## What happened on the ninth day

The patch author had refreshed the review page every morning. The reviewer thought a different maintainer had taken the hardware home. The board itself was in a cupboard with a label that still named someone who had left the project. Every person involved was willing to help. Our card described only the code change and gave them no clue where to start.

We tried writing a short sentence whenever a card moved into waiting. Mine read that Pia would bring the board on Thursday and Sven would run the test after lunch. That was enough detail for someone else to volunteer a spare cable. It was also enough to tell Friday's maintainer exactly whom to ask if the card still hadn't moved.

At the end of the month we counted the reasons on the waiting cards and ordered the spare that would have released the most work. It arrived with a new label and a home on the shared shelf.`,
  `## Hand the notebook across the desk

My first handover note included the name of a shell alias I had used for years. It worked perfectly in my terminal. At the next desk it meant nothing. Having the incoming person actually run the check while I was still in the room found the problem in about ten seconds. Reading the note aloud had never caught it.

We agreed on three things to leave by the keyboard. The last observed batch gives the next person a starting point. A normal interval between batches gives them a reason to wait or investigate. A read-only command gives them a way to tell which situation they are in. With those three details they can decide what to do even if the outgoing person is already on a train.

The book still has room for drawings and coffee rings. Its most useful page this month has just a batch number, a directory and the name of someone who can explain a pause.`,
  `## Read the first screen on the train

In the office a second request costs so little time that it almost disappears from a recording. On the train I saw the first panel arrive just before the tunnel. The next request had already left the handset when the signal went. The application knew enough to show the date and still left an empty rectangle on the screen.

We listed exactly which settings affected that first panel. The date format belonged to a public locale choice. A private list of preferred topics only affected what appeared farther down the page. Keeping those two categories distinct meant we could move a few bytes into the first response without making a cache entry specific to one reader.

Our cold-start test now opens a fresh profile and delays the preferences response until we can see the date. I took the train again with a different locale selected. The first panel arrived before the tunnel and I could read it all the way through.`,
  require('./demo-drain.cjs'),
];
