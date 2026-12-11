'use strict';

// Each paragraph is a separate exchange. The opening tag identifies its first speaker.
const exchanges = [];
function add(thread, colleague, dialogues) {
  for (const paragraph of dialogues.trim().split(/\n\s*\n/)) {
    const [opening, ...replies] = paragraph.split('\n');
    const [, speaker, text] = /^(O|C): (.+)$/.exec(opening);
    exchanges.push({thread: `conv-${thread}`, first: `person-${speaker === 'O' ? 'odalys' : colleague}`, texts: [text, ...replies]});
  }
}

add('ferrand', 'lucia', `
C: The blue bite tray from my first room ended up with the lab slips. Did anybody put a name on the bag?
There's a slip underneath it with your initials and a morning pickup time.
That's the one. Can it go in the bin beside my desk until I can check it?
It's there now, slip facing up.

O: I have two copies of your Tuesday schedule. One still shows a seat at eleven.
Use the copy with the block for my call. The eleven was offered before we knew about the call.
I'll take the other copy off the front counter. Did the patient get a confirmation?
No confirmation went out. The desk can offer my afternoon opening instead.

C: Someone left the photo consent on my stool. Does it need my signature today?
The family signed the first page; the second page is our receipt for the copy.
I can initial that when I bring the chart back.
Leave it in the return tray and I'll get the copy to the family.

O: A parent wants to know which door to use for the early visit. Will the side door be open?
I'll be in the building, but the side door stays locked until the lab comes.
I'll ask them to ring at reception and wait there.
Good. I can hear that bell from my room.

C: Is the estimate with the handwritten change ready to go in the envelope?
Can you tell me which line was changed? I have two open on my desk.
The one where I crossed out the second impression appointment.
Found it. I'll print a clean copy so the front desk can read the dates.

O: Your Friday consult is bringing a disk with images. Should I reserve the laptop cart?
Yes, the little reader lives on that cart. The wall computer doesn't have one.
The cart is in Sam's room at lunch; I'll move it before the consult.
Please leave the cable with it. That's what went missing last time.

C: I handed you a yellow slip on the way into huddle. Was that the only copy?
It was the carbon from the triplicate pad. The top one is still attached.
Great, I need the top sheet for the lab bag.
I'll bring the pad by when I take the mail down.

O: The person in your last hygiene slot asked for a written work excuse with the time they left.
The check-out receipt has that time. My clinical note only has when I came in.
I'll have reception use their recorded time and put the copy in your tray.
Thanks. I'll sign it before I head out.

C: There's a Corvane envelope addressed to the old suite sitting in my mailbox.
Is it an explanation of payment or the address correction card?
Just the card, with a window for the mailing label.
I'll take that one to the manager. She has the address stamp.

O: Do you need the small consult room for the color check or can the interpreter use it?
Give it to the interpreter. I'd rather do the color check beside the window.
I'll switch the room names on the desk copy.
Please tell the assistant as well; she sets up from the wall board.

C: Sam's lab case is on my cart with a note to deliver it. Is his patient already here?
The delivery note was for the courier. His patient isn't on today's book.
That explains the shipping pouch. I'll send the cart back unopened.
I'll put the pouch on the pickup shelf myself.

O: I'm matching signed forms to today's checkouts. Did the consult with the interpreter take a paper copy home?
Yes. I gave her the copy with the large print and kept the regular one.
I'll mark it collected. The regular copy can go in the scanning tray.
Already there, behind the divider for afternoon visits.

C: The front desk left a voicemail slip in my lunch slot. Can you read me the callback window?
It says after three, before the school pickup. No clinical question on it.
I'll ring from the consult room at three fifteen.
I'll let the desk know you've claimed the slip.

O: I can see a half-hour hold next to the delivery appointment. Is that for the courier?
It's for me to check the fit before the patient arrives, if the box makes it in time.
I'll keep the hold and leave the patient's arrival time alone.
That's right. Let me know when you see a box from Mesa.
`);

add('okoye','samuel', `
C: I left a revision on the wax-up slip. Has the lab runner taken the bag yet?
The runner is downstairs. Which part has to go with it?
The sketch on the back; the original scan only shows the front.
I caught him. Both sides are in the clear sleeve now.

O: The Monday template still gives your last consult ten minutes. Is that enough for the interpreter visit?
I'd like the full half hour for that one. The little slot was for reviewing photos.
The photo review can move to the gap after lunch.
Yes, and leave the consult where the interpreter has it booked.

C: Who has the whiteboard card for the delivery that's on hold?
It's clipped behind the yellow cards so it won't get called by mistake.
Please keep it there until I check the replacement crown.
I've penciled your initials on the clip to remind us who will release it.

O: Your patient left the printed estimate on the counter. Did you go through both options?
Only the first. They asked to discuss the other at home.
I'll put the full estimate in a plain envelope for collection.
Thanks, I'll make a note about which option we actually discussed.

C: Can the film from yesterday's consult be sent with the referral?
I have the release and the office address. Does the specialist need the earlier film too?
Both, please. The later one alone won't show why I asked for a comparison.
I'll list the dates separately so their intake desk sees both attachments.

O: There's a gap before your first exam. Can the lab call during it?
As long as they call the workroom extension. Reception will still be opening up.
I'll put the extension on the pickup slip.
Good idea; the courier can take the number back to the bench.

C: One of my packets came back with a check mark beside the fee line. Was the family asking for a discount?
That was my check mark for a fee I already verified. The family's question was about the deposit date.
Could you make that a separate note? I don't want to misread it at the visit.
Done, the question is at the top of the packet now.

O: The cancellation list has a delivery and a consultation waiting. Your opening is twenty minutes.
Offer it to the delivery if the case is on the shelf. I need longer for the consultation.
I found the case under your initials. I'll offer the time.
Let me know if they take it so I can ask for a setup.

C: Did the corrected spelling make it onto the permission slip for this afternoon?
The new slip has it. I kept the misprint in the shred bin.
Thanks. The parent asked to see a clean copy before signing.
Reception has the clean copy in a folder with a pen.

O: You circled two teeth on the referral sketch. Are both on the letter that goes out?
The letter should have only the one with the arrow. The circle by itself is for my follow-up.
I'll return the draft to your tray with the sketch attached.
I'll check them side by side before I sign.

C: The display in room two is showing the schedule for yesterday. Is the desk looking at the same thing?
The desk is current. The room display seems to have lost its connection.
I'll use the paper list for the next patient.
I'll get IT to refresh the display between visits.

O: Your morning visitor is bringing their own captioning device. Do they need the Wi-Fi details?
Yes, and a seat close to an outlet in case the battery runs down.
I've put the guest login card at the end seat by the outlet.
Perfect, I'll meet them there before we start.
`);

add('front-desk','front-desk', `
C: The postage meter printed a label upside down. Can I use a fresh envelope?
Yes. Keep the ruined label on its backing so I can log the spoiled postage.
It's in the drawer with the meter key.
I'll record it when I close the mail batch.

O: Is the front entrance clear for the visitor with a walker?
The plant stand is still by the door. I'll move it against the window.
Check that the rug lies flat there, too.
The rug is flat and the stand is out of the path.

C: Someone dropped off a card in an envelope with no chart number.
Was it handed in at check-in or left in the overnight slot?
At check-in. I know which family it was; I'll ask them to confirm before I scan it.
Give the original back to them when the scan is attached.

O: A family asked me which number shows up when we send their reminder. Is it still the main line?
For calls, yes. The texts come from the short number on the appointment card.
I'll point them to the card and check their preference.
If they want calls only, send me the change while they're here.

C: Both clipboards for the early appointments have the same last name.
Use the appointment time and date of birth at check-in; one is a parent and one is a child.
I separated them into the two appointment folders.
I'll leave the labels loose until you've checked them with the family.

O: The afternoon Corvane card scan is missing the back. Is the family still in the waiting room?
They're at the water fountain. I'll ask for the card again.
Please save the second image with the first so I don't have to chase two records.
Both sides are on the same scan now, and they have the card back.

C: We had a walk-in asking for an estimate from last month. Would it be in your drawer?
The copy in my drawer is for internal review. The signed estimate should be in the chart.
I found the signed one. I'll check identity before I print it.
That's the right version to give them.

O: I got the voicemail about rescheduling two siblings. Did their ride need adjacent times?
Yes, they can wait for one another but can't make a second trip.
There's a pair of openings after lunch if we hold both while calling.
I'll call once about both and release the holds together if they decline.

C: Is the translated welcome sheet the one with the line for preferred language at the top?
That's the current sheet. The old one asks for language on the back.
I found a mix of both in the wall pocket.
Pull out the older ones and I'll print more of the current version.

O: The front window sign says we're closed over lunch, but the courier is expected then.
I can take the delivery through the staff door if they call ahead.
I'll put the staff extension on the courier request.
Please leave the public sign up; I'm the only one covering lunch.

C: A parent called asking if a grandparent can pick up the copied x-rays.
I'll check the release before promising anything. Did they leave a callback number?
Yes, I put it in the secure callback list rather than on the counter pad.
I'll follow up from that list this afternoon.

O: Reception has today's patient list twice. Which one went to the greeting desk?
The one with arrival times. The other printout has chair times for the assistants.
I'll bring the chair copy to the workroom.
Thanks, the greeter has been wondering why everyone seems early.

C: We're almost out of envelopes wide enough for the post-visit folder.
There should be a flat pack under the printer shelf.
Found them. The top pack was narrow, but the one underneath fits.
I'll label the edge of the shelf so we don't reorder the wrong size.

O: A caller says yesterday's receipt has the right amount but no payment date.
It's receipt 42 in yesterday's batch. The register copy shows the date, so I can print a dated duplicate.
Mark it as a duplicate so the family doesn't think it's a new charge.
They picked it up and checked the date at the window.
`);

add('manager','office-manager', `
C: Why are there two September versions of the open-and-close checklist?
One has the old alarm extension. I was waiting for confirmation before replacing the wall copy.
The new extension rang through this morning.
I'll post the corrected copy and recycle the draft.

O: The petty cash total is short the exact amount of a parking receipt.
I have the receipt in my coat pocket. The garage machine didn't print until I hit the button twice.
Can you drop it in the tray before reconciliation?
It's there with the date and purpose written on the back.

C: I'm signing the monthly service tickets. Who witnessed the compressor visit?
The assistant on opening duty let them into the equipment room.
I'll ask her to initial the ticket before I approve the invoice.
I set it beside the maintenance binder for her.

O: Our blank fee sheets have a different footer from the stack in the meeting room.
The meeting copies were for training. They have sample entries that shouldn't reach the front desk.
I'll collect that stack and mark the folder as training.
Leave one with me for the next orientation.

C: The recycling pickup moved to the morning. Can we keep the back hall clear before deliveries?
I can move the empty cartons after check-in settles.
Leave the sealed supply box where it is; the runner needs a signature first.
I'll move only the flattened cartons.

O: The new key tag says storage B, but the old tag on the register says storage two.
Both open the closet by the lab. The register still uses the old room names.
I'll write both names on the same line with today's date.
That's enough until we relabel the doors.

C: Do we have a return address for that Corvane packet that came back unopened?
The return label was folded under the flap. It's the correspondence address.
Can you copy it onto the mail log and leave the packet sealed?
The address is logged. I've put the packet in your inbox.

O: I booked the staff meeting for twelve, but the kitchen calendar says twelve thirty.
Twelve thirty is correct. We moved it so reception can get lunch first.
I'll correct the invite and keep the room booked for setup.
I'll tell the team the calendar invite now has the final time.

C: The fire drill sign-in page only has seven names. Was anyone at the front door?
Our greeter stayed outside with the visitors and signed the visitor page.
I'll attach that page and count the greeter on the staff total.
I can confirm she was there when we did the head count.

O: What date should I put on the request for a standing mat at check-in?
Use the day the trial mat arrived. Finance wants the trial period recorded.
The delivery slip gives me that date. I'll attach it to the request.
Include the mat size as well; the wider one blocks the drawer.

C: I'm checking the participation sheet for session 17 of the phone refresher. We're missing two names.
The two late arrivals used the second sign-in sheet.
I only scanned the page by the door. Do you have the other?
It's under the instructor's folder. I'll scan it with the first one.

O: The mileage sheet has two trips to the same lab on the same day.
One was the pickup and the other was to return their insulated carrier.
I'll add the purposes in the comments so the totals make sense.
Use the courier receipt for the pickup and my note for the return.
`);

add('assistant','assistant', `
C: The fax confirmation shows three pages sent, but the cover lists four.
Does the cover count itself in its total?
It does. The referral attachment has only two pages in the outgoing tray.
I'll hold the copy and ask for the missing attachment before we resend.

O: Can you check whether that Corvane callback was about the visit date or the mailing address?
The representative asked for the date on the service line. The address is already verified.
I'll get the service date from the signed note.
I'll leave the callback entry open for you.

C: The worksheet says the family maximum was verified by phone. I can't find a reference in the notes.
Look in the call log under the subscriber rather than the dependent.
There it is, on the morning call with the timestamp.
Copy the reference into the worksheet so the next person can find it.

O: Did the eligibility printout come from before or after the member corrected their birthday?
Before. I put a pencil star by the line that needs another check.
I'll rerun the lookup with the corrected information.
I removed the printout from the ready pile until you do.

C: The January batch has two remittances with the same deposit amount.
Do the payment dates match as well?
No, one is from the previous week. The bank screen groups them together.
Keep both entries and attach their separate remittance pages.

O: Is this denial letter ready for scanning or are you still using the back page?
I'm copying the mailing deadline. The back page has the return address too.
I'll scan both sides once you're done.
You can take it now; the deadline and address are in my note.

C: The family gave us a new card but said the old one still worked for their last appointment.
Keep the old coverage dates on the historical visit. We need to verify the new card for the upcoming one.
I'll make a separate pending entry rather than overwrite the last check.
Send me the new scan when that entry is ready.

O: I have a payer voicemail with no member name, only a reference ending in six.
There's a callback request with that ending on the second page of the log.
The times line up. I'll confirm the rest of the reference when I call back.
I'll keep the recording attached until the match is confirmed.

C: Which copy of the office fee list should I put in the orientation binder?
Use the one labeled for training. It has sample amounts in the far column.
I almost used the copy from reception. I'll swap it before the meeting.
Put a training tab on it so it doesn't drift back to the counter.

O: The claim attachment has good contrast on screen, but the printed copy looks pale.
The export setting was grayscale. I can send the original image to preview.
Preview it in the payer's attachment view before you finish.
The preview is readable now; I'll save the confirmation with the attachment.

C: I found a check scanned into the wrong week's mail batch.
Is it already posted to the correct account?
Yes. Only the scan is filed with the later delivery.
Move the scan and leave a cross-reference in the later batch.

O: Someone put a sticky note over the issue date on the new plan booklet.
I can see the date on the inside cover without moving the note.
Would you record that date in the document index?
I entered it and left the booklet open to that page for review.
`);

add('lab','lab', `
C: The courier has two stone models in one tote. Is the divider in the tote part of the order?
The divider is ours. It keeps the cases apart on the return trip.
I'll send it back in the same tote with the pickup slip.
Please tuck the slip in the outside pocket so it stays dry.

O: The shade photo on the work order looks darker than the one we printed here.
Our bench print is darker too. Can you send the original image with the tab in the frame?
I found the original file and attached it to the lab order.
We can see the tab clearly on that version. We'll use that image.

C: We have an unsigned change on the case slip. Should we wait for a new slip?
Which change is unsigned? The later page should have the doctor's initials.
The margin note about the contact point. The initials are on a different line.
Please hold the case. I'll have the doctor sign beside the actual change.

O: Tomorrow's pickup includes a box too tall for the usual pouch.
I'll tell the driver to bring the rigid carrier instead.
Does the carrier have room for a second small bag?
Yes, keep the slips separate and we'll put each bag in its own compartment.

C: We received the printed prescription, but the scan link opens an empty case folder.
I may have sent the folder before the upload completed. Hold onto that prescription.
The first file just appeared, and it has the right case label.
The second file is up now. Could you confirm you can open both views?

O: A repair is coming down with the afternoon driver. Should we include the old storage case?
Yes, please. It protects the repaired piece on the way back.
The case has the patient's label inside the lid.
We'll keep that label attached when we repackage it.

C: Your pickup route normally includes the back entrance. Is the loading area still under repair?
The paving is finished, but the stripe paint is still wet.
We'll have the driver stop at the side door and call the desk.
I'll let reception know to have the pickup cart there.

O: Could you send a copy of the packing slip for the two deliveries that arrived together?
Were they in the gray mailer with a clear sleeve?
Yes. The sleeve tore when the desk opened it.
I found both slips under courier run 17. I'll send the individual copies so you can match them to the cases.

C: The return label reads Elmfold, but the suite number is under the tape seam.
The current suite is printed on the prescription header inside the pouch.
I can read that copy. I'll print a new label before dispatch.
Thanks for checking before it went out on the route.

O: Have you had a chance to look at the duplicate impression we sent for comparison?
Yes. It was marked as a spare on the outside, so the bench set it aside.
Please hold onto it until the doctor confirms the delivery fit.
I'll attach a hold tag and keep it with the case model.
`);

add('vendor','vendor', `
C: The carton of small gloves is backordered. Do you want the rest of the order released?
Ship the masks and the bib clips now. Can the glove carton follow on the same purchase order?
Yes. The packing slip will show the gloves as outstanding.
That works; I'll leave that line open in receiving.

O: The pump tops in today's box don't fit the bottles from our last order.
Can you read the neck size off the sticker on one bottle?
It's the narrow neck, and the pumps are marked wide.
I'll exchange just the pumps and send a return sleeve for these.

C: Your recurring paper order includes two colors of appointment cards. Is that intentional?
Yes. The cream cards go to the front desk, and the white ones are for training.
I'll mark the cartons separately so receiving can split the order.
Please put the cream carton on top; that's the one we're waiting for.

O: A case of patient cups arrived crushed on one side. The inner sleeves are still sealed.
How many sleeves have cups that won't separate?
Three. The other sleeves can stay in stock.
I'll credit those three sleeves and attach the credit to today's delivery.

C: We're consolidating deliveries this week. Can the standing order arrive with the special order?
Only if the paper towels come before the afternoon cleaning shift.
The driver's first stop should put them there before noon.
Then combine the orders and use the usual receiving door.

O: The invoice says we ordered the large tray covers, but the boxes are all marked small.
Would you check the item code on the end flap as well?
The end flap agrees with the small label. I have the box count here.
I'll send corrected boxes and a pickup note with the count you give me.

C: Our packing crew found an extra dispenser clip after sealing your shipment.
We ordered clips for both wall units. Which clip did they leave out?
The narrower one for the older unit. I can send it by itself.
Please mark it for the supply closet; receiving has the other clip already.

O: I need the current cleaning instructions for the new privacy screen.
The sheet in the box is for the frame. There's a separate one for the fabric panel.
It's the panel instructions we're missing. Could you email just that page?
It's on its way with the panel model in the subject line.

C: The samples in the front desk organizer come in two heights. Which drawer are you fitting?
The shallow one under the scanner. Tall dividers catch when the drawer shuts.
I'll include only the low dividers on the sample ticket.
We can test those before placing the rest of the order.

O: Could you split the label rolls and the toner into separate lines on the estimate?
They currently share a shipping line. Would a subtotal for each item work?
Yes. Purchasing needs to allocate them to two cost centers.
I'll resend the estimate with both subtotals above the shipping charge.
`);

add('it','it', `
C: I can restart the reception scanner now. Is anyone in the middle of a batch?
I've got one double-sided page in the feeder. Give me a minute to save the batch.
I'll wait until the status light is steady.
The batch is saved and the feeder is empty. You can restart it.

O: The guest network card in the consult room still shows last month's password.
The guest password changed at the start of the week. I have fresh cards printed.
Can you leave one at reception as well as in the consult room?
Both are in sealed sleeves. I'll swap them while the rooms are empty.

C: The backup report lists a workstation named Front2. Is that the one beside the label printer?
That's the old name. The label printer moved, but the workstation stayed by the window.
I'll use the asset tag to match it before I change the report.
I can read you the tag when the afternoon line clears.

O: A PDF prints with the signature box cut off at the bottom.
Is the print dialog using actual size or fit to page?
Actual size. The preview already cuts off the bottom edge.
Choose fit to page for that form; I'll check why its default changed.

C: I'm testing the hold music on the main line. Can you take a call on the spare phone?
The spare phone is free. I'll put you on hold as soon as it rings.
I heard the music, then it went silent after the transfer.
I noted which extension received the transfer for your test log.

O: The claims workstation asks for an update whenever the morning operator signs in.
Is it a browser prompt or a message from the card reader software?
It's the reader software, right after the card light turns green.
I'll schedule the update after the last payment batch closes.

C: We replaced the keyboard in room three. Where did the missing keycap turn up?
It was in the drawer under the spare mouse mat.
I'll bag it with the old keyboard. Return ticket 42 is still open, so we can send them back together.
The empty replacement box is still on the shelf if you need it.

O: An old printer named Checkout still appears when we print an estimate.
There are two queues with similar names. Which one produced the sheet today?
Checkout East did. The plain Checkout queue left the job waiting.
I'll retire the empty queue after I check the other front desk profiles.

C: When you scan in color, does the preview rotate both sides or only the back?
Only the back. The front stays upright, even if I feed the page the other way round.
That sounds like the duplex profile. Can you leave one blank test sheet by the scanner?
There's a test page there with a handwritten arrow at the top.

O: The clock on the waiting room display is five minutes slow. The desk computers look right.
That display was taken off the network during painting. I'll reconnect it for a time sync.
Can you do it before we unlock the doors? People use it for their ride pickup.
I can get there during the opening checklist.
`);

add('team','samuel', `
C: Which workroom are we using for the short huddle today? The usual table has boxes on it.
Use the room by the staff entrance. I'll put the printed handoff list on the table.
I'll bring the two lab slips that need initials.
Leave the finished slips in the blue tray so the courier can take them after huddle.

O: Has anyone claimed the insulated lunch bag in the clean supply closet?
Mine, sorry. I meant to leave it in the staff fridge on the way in.
It's on the staff counter now, away from the supply shelves.
I'll pick it up when I come out of the morning exam.

C: The late clinic has one desk volunteer but two people listed for closing the doors.
One person checks the street door and the other checks the staff entrance.
I can take the street side after my last patient leaves.
I'll put you beside that door on the close sheet and keep the other assignment.

O: The waiting room coloring sheets ran out just before the school pickup crowd.
I have a stack from the community table. They're blank on the back.
I'll put a few at the kids' chairs and leave the rest at reception.
I'll bring the washable pencils from the consult room as well.

C: Can someone confirm whether the courier has already taken the outgoing mail pouch?
The red pouch is gone. The blue one is for deliveries back to the lab.
I nearly dropped a letter into the blue one. I'll hold it for tomorrow's mail.
There's a letter slot under the postage meter for anything that misses pickup.

O: The wall calendar has a pencil mark across two chairs on Friday morning.
That's my equipment check. I only need one chair; the second line is where the tape smudged.
I'll release the extra chair and leave the check on the first one.
Please keep the assistant block alongside it until the equipment is back.

C: There are two bottles of hand lotion on the meeting table after the staff fair.
The unopened one is for the staff room. The open sample has to go back to the rep.
I'll keep the sample with the rep's empty display box.
The rep is collecting that box when she picks up the tablecloth.

O: Someone moved the sign for the accessible restroom during the paint work.
It's leaning behind the bookcase in the hall. The adhesive strips came off with it.
I'll use the freestanding sign until maintenance can rehang the permanent one.
I'll bring the stand out before the waiting room fills.

C: Does the shared desk have a spare headset for the afternoon shift?
Try the drawer under the callback list. There's a headset in a cloth pouch with a charged battery.
That one connected to the spare phone. I'll put it back on charge after the shift.

O: The family workshop sign-up is nearly full. Should we take names after the last chair is booked?
Yes, keep a separate waiting list so nobody is promised a seat by accident.
I'll give reception a second sheet headed Waiting List and call people if seats open.
`);

module.exports = {exchanges};
