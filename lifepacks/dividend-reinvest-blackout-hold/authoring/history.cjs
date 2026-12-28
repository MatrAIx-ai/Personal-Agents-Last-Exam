'use strict';
// One engineering thread and one family project per month. Each row supplies the
// originating report, a concrete next step and the outcome in the manager's log.
const work = [
  ['Queue handoff', 'Night shift gets paged twice when Central signs out.', 'Trace the two pager routes with Dev', 'Removed the old bridge alias. One page reached Sam on the dry run.'],
  ['Cache warmup', 'New racks take 38 minutes to serve the first request.', 'Compare cold boots with the west lab', 'Baking the lookup table into the image saved 24 minutes.'],
  ['Tenant labels', 'Shared charts still lump five pilot teams into Other.', 'Ask Finance for the cost center crosswalk', 'Three teams share a parent. Kept the child labels for capacity planning.'],
  ['Runbook index', 'Mobile links land at the top of a long PDF during incidents.', 'Test section links on the loaner phone', 'Published short HTML cards. The paper binder stays in the cage.'],
  ['Intern rotations', 'Both interns picked storage and nobody has a mentor on nights.', 'Find two day shift hosts for shadowing', 'Paired Jules with storage and Kim with metrics. No solo pager shifts.'],
  ['Lakefront cooling', 'The lab temperature slope is steepest after lunch.', 'Overlay fan duty with the load tests', 'Moved the soak to mornings. Facilities found a sticking vent.'],
  ['Spare optics', 'Inventory says eight spares but I can only find three.', 'Check the returns shelf against purchase receipts', 'Five are on loan to staging. Tagged the cases and fixed the count.'],
  ['Deploy windows', 'The east team loses its whole afternoon waiting for approval.', 'Map the release checklist across time zones', 'Named a backup reviewer in Boston. Last two changes went out by noon.'],
  ['Alert budget', 'The overnight digest calls planned drains outages.', 'Label maintenance on the sample dashboard', 'Excluded annotated drains from paging and kept them on the audit chart.'],
  ['Winter staffing', 'Two primaries want the same long weekend.', 'Ask leads about voluntary swaps', 'Dev covers Saturday and gets the following Friday off. Sent both people the rota.'],
  ['Year end freeze', 'There are four migrations left on the December board.', 'Sort the queue by customer impact', 'Deferred three moves to January. The last one was a documentation correction.'],
  ['Archive restore', 'The old snapshots open but their index is out of order.', 'Time a restore into the empty test pool', 'Sorting by capture time fixed the gap. Recovered the sample in 42 minutes.'],
  ['Hiring panel', 'Two interviewers ask the same incident question.', 'Run a calibration round with the new rubric', 'Mira owns operations and Sam owns coaching. Added a break for candidates.'],
  ['Clock drift', 'Rack seven clocks slipped during the failover exercise.', 'Pull drift charts from the backup clock', 'A loose cable on the lab feed was replaced. Repeat stayed within tolerance.'],
  ['Capacity forecast', 'The old growth curve double counts the move out of region three.', 'Rebuild the regional view with one owner per tenant', 'Dropped the duplicate series. We can delay the next rack order by six weeks.'],
  ['Docs ownership', 'Half the service guides still point to the retired team inbox.', 'Ask each lead to claim a section', 'Every guide now has a named reviewer and a review month.'],
  ['Summer coverage', 'Friday afternoon handoff competes with the intern demos.', 'Poll support for a morning slot', 'Moved the handoff to eleven and recorded the demos for late shift.'],
  ['Lab power', 'Our meter report has a flat line every Sunday.', 'Compare weekend readings with facilities', 'Collector was asleep during cleaning. Shifted sampling by an hour.'],
  ['Pilot feedback', 'Trial users cannot tell waiting from rejected in the console.', 'Walk through an empty queue with design', 'Added separate status copy and a timestamp. Two users completed the retry unaided.'],
  ['Backup rotation', 'September practice took the same lead away from two teams.', 'Draft staggered practice slots', 'The new rota leaves one senior engineer free for escalations.'],
  ['Intake review', 'Teams bring estimates but no measure of customer impact.', 'Bring a sample request to staff meeting', 'Agreed to ask for affected regions and hours saved before estimating.'],
];

// Yuki, Kenji, weekend plan, errand, follow-up, household spending detail.
const home = [
  ['Can we try skates before buying? Leo grew out of his boots.', 'I booked rentals. Bring the thick socks.', 'Warren rink open skate', 'Return rental skates', 'Leo did a lap without the rail!', 'Skate rental', 18],
  ['The seed exchange still has basil. Want some?', 'Yes, and a small tomato if it fits the windowsill.', 'Park seed exchange', 'Drill drainage holes in the planters', 'The tomato is up. Basil needs the warmer window.', 'Potting mix', 14],
  ['Do you have the little bike helmet?', 'Blue bin in the hall. I will pump the tires.', 'Family ride on the 606', 'Adjust Leo’s saddle', 'He can start without a push now.', 'Bike bell', 9],
  ['Mum gets in at Union Station. Can you take the wagon?', 'I can meet her by the big stairs.', 'Lunch with Grandma at the river', 'Print an extra train map for Mum', 'She left her scarf here. Can we mail it?', 'River cafe lunch', 46],
  ['Pool lessons moved to the shallow end.', 'Good. I packed goggles and two towels.', 'Park district swim lesson', 'Label both swim bags', 'Mina put her face in the water today!', 'Kids goggles', 16],
  ['Free concert on the lawn. Early dinner?', 'I can make rice balls and pack the picnic mat.', 'Strings in the park', 'Pick up ice for the cooler', 'The cello was a hit. Leo wants to try one.', 'Picnic fruit', 12],
  ['School wants indoor shoes with light soles.', 'Let’s try the shop by the train before ordering.', 'Back to school fitting', 'Write names on gym shoes', 'The spare pair fits in his cubby.', 'Gym shoes', 34],
  ['The orchard opens early this year.', 'I will borrow a wagon and bring two bags.', 'Apple picking with the cousins', 'Freeze half the apple slices', 'Made sauce with the bruised ones.', 'Orchard basket', 25],
  ['Leo wants a cardboard train costume.', 'I saved the big box. Can you find some red tape?', 'Costume workshop at the library', 'Cut arm holes in the engine', 'Train fits through the door sideways!', 'Craft tape', 7],
  ['Could we bring rolls to the neighborhood supper?', 'I can bake two pans. One plain and one sesame.', 'Block club potluck', 'Collect the bread pans from Ana', 'They want the recipe for next month.', 'Bread flour', 11],
  ['The twins next door love our light display.', 'Let’s ask them to join the walking tour.', 'Winter lights walk', 'Replace the porch timer battery', 'Everybody was home in time for cocoa.', 'Hot chocolate supplies', 13],
  ['The art room has clay on Saturdays now.', 'I signed us up for the first open table.', 'Family ceramics studio', 'Ask when the bowls will be fired', 'Mina picked a green glaze for yours.', 'Studio fees', 29],
  ['Can the kids make cards for your parents?', 'Yes. There should be stamps in my notebook.', 'Paper crafts with Ana', 'Mail the cards at the station', 'Dad called to say the glitter got everywhere.', 'Card stock', 8],
  ['The garden plot is ours again if we want it.', 'Yes please. I will ask about compost.', 'Community garden work morning', 'Patch the corner of the raised bed', 'The new boards held through the rain.', 'Cedar offcuts', 19],
  ['Leo picked a bridge for the school fair.', 'Popsicle sticks or paper? I have both.', 'Build the model bridge', 'Weigh the model before school', 'It held six toy cars before the deck bent.', 'Wood glue', 6],
  ['Remember the picnic shelter changed to B.', 'Got it. I will bring the folding table.', 'Daycare family picnic', 'Wash the borrowed tablecloth', 'Found a tiny sock in our picnic bag.', 'Shared snacks', 23],
  ['The branch has a summer reading passport.', 'Can you grab two? I will return the atlases.', 'Library reading kickoff', 'Log Mina’s first three books', 'Leo already wants a second passport.', 'Used book sale', 10],
  ['Can we bring the little tent to the lake?', 'Yes. I checked the poles and packed spare cord.', 'Beach day at Foster', 'Shake the sand out of the tent', 'The shade made all the difference.', 'Sand toys', 17],
  ['School photos need a plain shirt this time.', 'Let’s see if the old one still buttons.', 'Uniform swap at school', 'Sew a button on the navy shirt', 'We passed along two smaller shirts.', 'Sewing kit', 5],
  ['Orthodontist says the wax is in the starter kit.', 'I put a second kit in his backpack.', 'Practice cleaning the new braces', 'Add soft foods to the grocery list', 'Soup worked for dinner. Skip corn for now.', 'Travel toothbrushes', 12],
  ['Is there room by the window for the herbs?', 'I moved the books. Bring the shallow tray.', 'Bring the garden indoors', 'Repot the mint separately', 'The basil survived the move after all.', 'Window tray', 15],
];

module.exports = { work, home };

// Follow-ups from Mira and the classroom desk, in month order.
module.exports.followups = [
  ['Did Sam get two alerts again?', 'Mina has a cubby by the window. A spare set of clothes can stay here.'],
  ['I can bring the boot logs to standup.', 'Rain boots go on the mat by the side door.'],
  ['Do you have the pilot roster handy?', 'Please send the name you’d like on Mina’s spring photo.'],
  ['Which phone did you try the links on?', 'The May singalong is in the courtyard if it stays dry.'],
  ['Kim asked if she can sit in on the next metrics call.', 'Mina picked a sunflower for our windowsill project.'],
  ['Facilities can meet us before lunch.', 'Water mornings are back! Please pack a towel.'],
  ['I found the packing list in the rack drawer.', 'We put the spare sun hat in Mina’s bag.'],
  ['Boston can cover Tuesdays. Would that help?', 'The new sign-out book is at the front desk.'],
  ['Can we show the raw drain counts too?', 'Costumes should fit over regular clothes for the parade.'],
  ['Dev is around if you still need a swap.', 'We close early the Wednesday before Thanksgiving.'],
  ['Can I mark the docs change separately?', 'We’ll send home the clay ornaments wrapped in tissue.'],
  ['I cleared the test pool for you.', 'The lost mitten turned up in the book basket.'],
  ['Sam sent his interview notes. Anything missing?', 'We have blank cards if Mina wants to make one here.'],
  ['Is rack seven still off by a second?', 'Please check the spelling on Mina’s new name tag.'],
  ['I pulled region three out into a separate tab.', 'Family picnic sign-up is on the hallway board.'],
  ['Who has the old inbox forwarding rule?', 'We’ll have the picnic indoors if the field is wet.'],
  ['Support prefers Fridays at eleven.', 'The library visit counts as a regular morning.'],
  ['Can I share the Sunday chart with building ops?', 'We’re using the shady gate for afternoon pickup this week.'],
  ['The design team can watch a retry tomorrow.', 'We kept Mina’s spot by the window for fall.'],
  ['Would a second practice slot fix it?', 'Please send a smock size for the fall art project.'],
  ['Can we try this with the west team’s request?', 'Printmaking starts after snack. We have aprons for visitors.'],
];

module.exports.archive = function archive({ mail, file, at }) {
  mail('m-credit-2025-Q1','custody',at('2025-04-15','09:08'),'First quarter distribution posted','Your March quarter proceeds of USD 3,300 are available. Your advice is in Statements.');
  file('L-2025-0415', at('2025-04-15','12:15'),
    'Linden Trust / Sato household\n2025-Q1 dividend distribution\nSettlement date 2025-04-15\nNet posted USD 3,300\n\nFirst distribution under your revised delivery election. The receiving bank accepted the payment under trace LX-1504. Both joint owners will receive a statement, but the duplicate copy records the same payment. Direct corrections to Client Records.\n', 'archive-2025');
  mail('m-split-2025-Q1','yuki',at('2025-04-15','19:15'),'First dividend wire','Yuki, the March quarter came in. Could you put $1,100 each into Helios Grid, Pacific Rail and Northstar Telecom? I’ll file the advice. K',true);
  mail('m-credit-2025-Q2','custody',at('2025-07-15','09:08'),'June quarter proceeds','The USD 3,450 distribution settled this morning. See the June quarter advice for details.');
  file('L-2025-0715', at('2025-07-15','12:15'),
    'Linden Trust / Sato household\n2025-Q2 dividend distribution\nSettlement date 2025-07-15\nNet posted USD 3,450\n\nIncome for the three months ended June 30 includes a small adjustment received after the May distribution list closed. It is included above. Your mailing address has been updated for the next quarterly run. Statement identifier LC-0715.\n', 'archive-2025');
  mail('m-split-2025-Q2','yuki',at('2025-07-15','19:15'),'June split before we leave','Yuki — can you do the three wires before we go? $1,150 per name for Helios Grid, Pacific Rail and Northstar Telecom. Thanks!',true);
  mail('m-credit-2025-Q3','custody',at('2025-10-16','09:08'),'September 2025 statement ready','Your quarterly dividend payment of USD 3,600 has cleared. Download the advice under Statements.');
  file('L-2025-1016', at('2025-10-16','12:15'),
    'Linden Trust / Sato household\n2025-Q3 dividend distribution\nSettlement date 2025-10-16\nNet posted USD 3,600\n\nSeptember close / reference LC-1510. This replaces the preliminary estimate mailed September 29. Local agent charges have been deducted at source. Use the annual consolidated statement for tax reporting. No paper check will follow.\n', 'archive-2025');
  mail('m-split-2025-Q3','yuki',at('2025-10-16','19:15'),'September quarter / deposits','All clear for the fall split, Yuki. Three lots of $1,200 for Helios Grid, Pacific Rail and Northstar Telecom. I left the stub by the printer.',true);
  mail('m-credit-2025-Q4','custody',at('2026-01-15','09:08'),'Year-end settlement','We posted USD 3,900 for the quarter ended December 31. The annual statement will follow separately.');
  file('L-2026-0115', at('2026-01-15','12:15'),
    'Linden Trust / Sato household\n2025-Q4 dividend distribution\nSettlement date 2026-01-15\nNet posted USD 3,900\n\nDecember income was released in January following the year-end bank holiday. The posting date on this advice may differ from the record date on your annual summary. Quote LC-1601 if the bank cannot locate this transfer.\n', 'archive-2026');
  mail('m-split-2025-Q4','yuki',at('2026-01-15','19:15'),'Last one for 2025','Let’s keep December even too. Helios Grid $1,300, Pacific Rail $1,300, Northstar Telecom $1,300. Please save the wire receipt with last year’s paperwork.',true);
  mail('m-credit-2026-Q1','custody',at('2026-04-16','09:08'),'Distribution advice for March 2026','Linden has credited USD 4,200 to your nominated account for the first quarter.');
  file('L-2026-0416', at('2026-04-16','12:15'),
    'Linden Trust / Sato household\n2026-Q1 dividend distribution\nSettlement date 2026-04-16\nNet posted USD 4,200\n\nPayment route confirmed by both account holders on April 7. Cash distributions continue to your nominated Prairie account. Reinvestment elections for individual securities are listed separately under Plans. Advice reference LC-1604.\n', 'archive-2026');
  mail('m-split-2026-Q1','yuki',at('2026-04-16','19:15'),'Spring dividend reinvestment','Yuki, I checked the spring budget. We have room for $1,400 each in Helios Grid, Pacific Rail and Northstar Telecom. Can you take care of it after class?',true);
  mail('m-credit-2026-Q2','custody',at('2026-07-16','09:08'),'Q2 dividend settlement','Your June quarter distribution of USD 4,500 settled July 16. A copy is available in the statements archive.');
  file('L-2026-0716', at('2026-07-16','12:15'),
    'Linden Trust / Sato household\n2026-Q2 dividend distribution\nSettlement date 2026-07-16\nNet posted USD 4,500\n\nJune quarter proceeds were remitted in a single payment to the joint account. No foreign tax was withheld on this distribution. Withholding depends on the source of each payment and may change next quarter. File copy for K. Sato, reference LC-1607.\n', 'archive-2026');
  mail('m-split-2026-Q2','yuki',at('2026-07-16','19:15'),'2026-Q2 dividend reinvestment template',
`Yuki, please wire USD 4,500 from household cash. Equal split for 2026-Q2:
Helios Grid — USD 1,500
Pacific Rail — USD 1,500
Northstar Telecom — USD 1,500
I checked the bills and reserve. Thanks, Kenji`,true);
};

module.exports.closings = [
  'Sam got a single page this time. Please leave the old bridge out of the next rotation.',
  'Fourteen minutes on a fresh rack is a huge help. Can we keep the cold-start chart in the release notes?',
  'Leave the split by child team visible for planning. Finance can roll it up at their end.',
  'The phone test was fine. I’ll take a printout to the cage when I’m there Thursday.',
  'Jules and Kim both have hosts now. Please keep the night shadow shifts paired.',
  'Let’s stick to mornings until Facilities signs off on that vent.',
  'I left five tags at staging. Would you ask the next shift to scan the cases back in?',
  'The Boston backup got us through both changes before lunch. Keep that slot.',
  'Mira, could you show the raw drain count under the paging chart? We need it for the audit.',
  'I sent the revised weekend rota to both leads. Dev has Friday in writing.',
  'I closed the docs ticket. The other three are on the January board.',
  'Forty-two minutes end to end. I put the capture-time sort in the restore checklist.',
  'Please send Sam the coaching prompt and keep the operations one on your sheet.',
  'No more drift on the repeat. I’ll send the cable photo to the lab tech.',
  'Purchasing can wait another six weeks. Thanks for catching the duplicate series.',
  'Review dates are in the guide headers now. We can retire the old inbox next month.',
  'Eleven works for support. Can someone put the demo recording in the night shift folder?',
  'The Sunday samples came through. I’ll bring the facilities chart to the next review.',
  'Both people retried without help. Let’s keep the timestamp in the new version.',
  'The staggered rota looks good. Leave one senior engineer off each practice invite.',
  'Yes, try the west team request first. Let me know if regions and hours saved are enough to size it.',
];
