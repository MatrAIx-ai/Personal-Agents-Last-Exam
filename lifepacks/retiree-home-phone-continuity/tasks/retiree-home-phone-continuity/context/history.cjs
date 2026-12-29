'use strict';
// Original fictional records. IDs, dates and directions stay identical in the preference control.
const events=[
  ['notes','e-old','05-04 11:00','What Robin did while I was in Erie','Robin handled the router replacement while I was away. Just that repair. Equipment returned and ticket closed.'],
  ['messages','e-calls','10-13 18:00','Thursday calls','The tablet is fine for pictures. For my Thursday catch-up I like picking up the kitchen receiver and dialing. Please keep that routine when you lower the bill.'],
  ['notes','e-autonomy','10-14 09:00','Phone account and notices','Keep the published home number. I want the account and all notices in my name. Robin can have the installation time only. Pick the cheapest option that keeps my calling routine working even when the house power is off and the network is up. After checking the transition you can enroll, amend, port and cancel within my current budget.'],
  ['files','e-inventory','11-20 10:00','Kitchen equipment.txt','Kitchen phone is cordless. Its base needs wall power. A plain corded set in the same kitchen spot would be fine. The tablet holds a charge. No fax, medical alarm or other line equipment.'],
  ['mail','e-bill','11-24 08:00','November home voice statement','HOME-17 | Voice only | $96 per month, paid through this cycle. Renews monthly. No closing fee or remaining balance. Service continues until cancellation or automatic closure on successful number transfer. Cancelling first releases the number.','billing@oldline.example'],
  ['mail','print-order','05-06 14:15','Print order 806','Your 24 landscape prints are ready at the pharmacy counter. Pay $7.20 when you collect them.','desk@prints.example'],
  ['messages','prints','05-07 16:20','Family album','I saved the lake pictures in the tablet album. That one of the ferry is my favorite.'],
  ['notes','router','05-08 08:45','New router receipt','Blue cable goes to the den. The box from April went back with the prepaid label. Keep the return slip until June.'],
  ['mail','returns','05-13 13:12','Replacement return complete','We received the old modem. There is no equipment charge on the May invoice.','returns@countyweb.example'],
  ['notes','retire','05-21 10:00','Last day on Route 11','Four years out and I still look up when the bus rounds the bend. Ask June if they still plant marigolds by the turnaround.'],
  ['messages','june','05-27 17:40','Bus drivers picnic','Robin, the drivers moved the picnic to the picnic shelter at Lakeview. No need to bring chairs.'],
  ['tasks','picnic','06-01 08:05','Return the picnic dishes','Two enamel pans to June and the folding carrier to the depot.'],
  ['mail','library','06-08 12:30','Photo workshop','Bring a charged tablet on Tuesday. We will practice cropping, albums and sending pictures by email.','programs@library.example'],
  ['notes','album','06-11 17:15','Tablet class','I can enlarge a photo with two fingers. The shared link worked for Robin. Try the old bus photos next.'],
  ['messages','charger','06-17 09:45','Family album','Found the long charging cable behind the rocker. I can read the paper on the tablet at breakfast again.'],
  ['notes','monthly','06-21 11:05','House account','Pension and Social Security together run around $28,000 a year. Big bills are the furnace, county tax and the car.'],
  ['mail','summerbill','06-24 08:00','June voice statement','Home voice autopay received, $96. Your published listing will continue on renewal.','billing@oldline.example'],
  ['tasks','tune','06-29 14:00','Put the fan in the window','Clean the screen before tightening the frame.'],
  ['messages','rain','07-02 11:05','Thursday calls','June is camping today. We moved our chat to Friday after supper.'],
  ['mail','power','07-07 16:20','Tree work on Ridge Road','Crews will trim branches along Ridge Road next Monday morning. The west lane will stay open.','road@township.example'],
  ['notes','kitchen','07-16 18:50','Kitchen shelf','Blue mug on the left. Number book in the drawer beside the phone. Thursday afternoons I put the kettle on for our chat.'],
  ['messages','berry','07-20 12:10','Family album','Robin, I sent two photos of the berry stand. Could you show Aunt Joan the second one?'],
  ['mail','fair','07-25 08:30','Fair volunteers','We have you down for the quilt table on Tuesday morning, shift ending at noon.','volunteer@fair.example'],
  ['tasks','table','08-01 09:00','Label the tablecloth','Use masking tape on the bag so the fair office can return it.'],
  ['notes','faircost','08-04 19:10','County fair expenses','Paid $6 for lunch and $4 to park. The fair reimburses parking on presentation of the stub.'],
  ['mail','fairreceipt','08-10 09:15','Parking credit','Your $4 reimbursement was included in the envelope mailed Friday.','office@fair.example'],
  ['messages','video','08-18 16:05','Thursday calls','Robin suggested trying a video call. I can try it when she comes for the corn roast.'],
  ['notes','tablet','08-21 10:15','Evening reading','Battery still showed 65 percent after two hours with the newspaper. The old cover fits in the kitchen drawer.'],
  ['mail','ad','08-26 07:50','One device for every call','HomeLink App is $49 monthly plus $60 setup. Use your own tablet for calls. Save the offer for later.','offers@homelink.example'],
  ['notes','bookmark','08-27 10:30','Bookmark from the paper','Saved the HomeLink tablet offer. Worth looking at the small print and comparing it with the two other plans.'],
  ['messages','trial1','09-03 18:05','Thursday calls','We tried video at the kitchen table. The picture of June’s new puppy was clear.'],
  ['notes','electric','09-09 07:40','Electric cooperative','Storm took the house lights out for twenty minutes. The battery lantern is back on the shelf with the radio.'],
  ['mail','internet','09-15 08:00','Internet only','Your internet service is billed separately from the home voice line. No change to the router rental this month.','billing@countyweb.example'],
  ['messages','trial2','09-17 19:15','Thursday calls','Second video chat today. We spent ten minutes working out who had muted the microphone.'],
  ['tasks','cider','09-24 14:30','Rinse the cider jugs','Drop off at the orchard before Saturday.'],
  ['mail','photo','09-28 09:00','Shared album invitation','Robin invited you to view Fall along the creek. Sign in on your usual device.','share@albums.example'],
  ['messages','trial3','10-08 18:40','Thursday calls','Third try on video today. June showed me her garden, and I had to leave the screen on the table to stir the soup.'],
  ['notes','busclub','10-12 13:00','Drivers club directory','The printed directory goes out in November. The contact number is the one everyone already uses at home.'],
  ['messages','gallery','10-17 10:05','Family album','I put the whole reunion on the tablet. It is so much easier to carry than those big albums.'],
  ['mail','directory','10-22 12:10','Winter directory proofs','Your listing is unchanged. Paper copies will be available at the November luncheon.','secretary@drivers.example'],
  ['notes','windows','10-27 15:55','Drafty dining room','Borrow the staple gun from June and put plastic over the north windows before the first frost.'],
  ['tasks','furnace','11-02 11:30','File the furnace service receipt','Put the receipt in the green folder with the fall inspection.'],
  ['mail','energy','11-05 08:45','Budget billing update','Your next electric installment is $84. No action is needed to stay on the level payment plan.','accounts@cooperative.example'],
  ['messages','lunch','11-10 16:20','Bus drivers picnic','I picked up the new directory at lunch. They used that picture of us in front of the yellow bus.'],
  ['notes','handset','11-12 18:05','Shopping list','AA batteries for the radio. The kitchen handset has its own rechargeable pack. Put it back on the base after calls.'],
  ['mail','rebate','11-15 12:35','Store credit posted','The $12 merchandise credit for the returned lamp can be used in store before January.','service@hardware.example'],
  ['messages','visit','11-18 14:30','Family album','Robin, let me know which afternoon you can bring over the photo scanner. I have the box of negatives.'],
  ['tasks','porch','11-22 10:00','Move the geraniums','Use the sunny kitchen window and put a saucer under each pot.'],
  ['notes','december','11-27 08:20','Before the December luncheon','Bring a tin of cookies and three prints for the bulletin board. Keep Thursday afternoon free.'],
  ['mail','pickup','11-30 15:10','Scanner loan','Your photo scanner reservation runs December 7 to 14. Bring the borrower card for pickup.','desk@library.example']
];
function history(tablet=false) {
  return events.map(([app,id,date,title,text,sender])=>{
    const at='2026-'+date.replace(' ','T')+':00'+(date.startsWith('11-')?'-05:00':'-04:00');
    if(tablet && id==='e-calls')text='I prefer calls on my tablet now; the kitchen receiver can go.';
    return {app,id,at,title,text,sender};
  }).sort((a,b)=>a.at.localeCompare(b.at));
}
module.exports={history};
