'use strict';
// The texts of Daniel's scans, other than the parenting plan: the papers he kept and scanned into the folder
// "Scans" in Files. files.cjs makes one file of each, named "Scan" and the day it was scanned, with one version.
// The parenting plan is a scan like these (March 14, 2025, in files.cjs), and its text alone says what it is.
//
// The papers are dull on purpose: bills, receipts, cards and certificates of his own. They agree with the other
// records (his address, his car, his card, his rota, his courses), and each was scanned in an evening when he was
// home, on a day that already has another record. Three of them name Leo: a swim lesson receipt, a library
// sign-up slip and a soccer receipt. None is about the school or a school form, an outing away from home, a
// consent, Leo's health or medicine, or how Daniel and Priya share anything. Every company, shop and product
// named is invented.
//
// Each entry: the day it was scanned, the time, and the text. check-consistency.cjs checks them.
const SCANS = [
  {
    date: '2025-01-05',
    time: '21:02',
    text: `QUILLFEATHER INSURANCE COMPANY
Renters policy: declarations page

Policy number: QR-5521-0846
Policy period: January 1, 2025 to January 1, 2026, 12:01 a.m. at the residence
Named insured: Daniel Asante
Residence: 2210 Willow Court Drive, Unit 3B, Columbus, OH
Mailing address: same as the residence
Phone: 614-555-0143

Coverages and limits
Personal property: $25,000
Loss of use: $5,000
Personal liability: $100,000 each occurrence
Deductible: $500 for each claim

Personal property is covered for what it costs to replace. Bikes, tools and sports gear are covered at home and away from home. Jewelry and watches are covered up to $1,500 in all. Cash is covered up to $200.

Discounts applied
Smoke alarms in the unit
Paid in full for the year
Paperless documents

Annual premium: $168.00
Paid: December 28, 2024, card ending 7032

Interested party: Willow Court Apartments, leasing office, 2210 Willow Court Drive

To report a claim, call 800-555-0161 at any hour. Have your policy number ready. Take photos of any damage before you clean up, and keep the receipts for what you replace.

This page is a summary. The policy booklet sent with your first policy gives the full terms, and it is the booklet that decides a claim. Read it with this page, and tell us within 30 days if anything here is wrong.

Quillfeather Insurance Company, Customer Service
800-555-0119, weekdays 8 a.m. to 8 p.m.
`,
  },
  {
    date: '2025-01-13',
    time: '19:48',
    text: `MAPLE RUN RECREATION CENTER
Program receipt

Receipt: 10-2214
Date: January 13, 2025, 4:52 p.m.
Account: Daniel Asante, 614-555-0143

Program: Youth swim lessons, Level 3
Swimmer: Leo Asante, age 9
Where: indoor pool, lanes 1 and 2
When: Mondays, Wednesdays and Fridays from January 13 to January 24, 2025, 5:15 to 6:00 p.m.
Lessons: 6
Instructor: Carla Nunez

Fee (resident rate): $54.00
Paid: card ending 7032
Balance: $0.00

Level 3 covers front crawl with side breathing, back crawl, treading water for one minute and a jump into deep water.

What to bring: swimsuit, towel and goggles. Swim caps are lent at the front desk.
Please arrive ten minutes early and check in at the front desk. Lessons missed, or lost when the pool closes for weather, are not made up.

Front desk: 614-555-0131
`,
  },
  {
    date: '2025-01-18',
    time: '18:35',
    text: `DELMONT AUTO CARE
Repair invoice 24871

Date: January 18, 2025
Customer: Daniel Asante, 614-555-0143
Vehicle: 2017 hatchback, gray, plate HDN 2817
Mileage in: 53,190

Customer concern: grinding noise from the front when braking.
Found: front pads worn to 2 mm, front rotors scored. Rear pads at 6 mm, rear rotors fine.

Work done
Replaced the front brake pads and both front rotors
Cleaned and greased the caliper slides
Flushed the brake fluid
Road test: no noise, pedal firm

Charges
Front brake pads, ceramic: $68.40
Front rotors, 2 at $54.95: $109.90
Brake fluid, 1 quart: $14.99
Labor, 2.1 hours at $98.00: $205.80
Shop supplies: $12.00
Subtotal: $411.09
Sales tax on parts: $14.50
Total: $425.59
Paid: card ending 7032

Parts and labor are covered for 12 months or 12,000 miles, whichever comes first.

Technician: Sam Okoro
Thank you for your business.
`,
  },
  {
    date: '2025-02-04',
    time: '20:41',
    text: `CAPITAL RIDGE EMS
Supply office: uniform order

Order number: U-2025-0193
Date ordered: February 4, 2025
Name: Daniel Asante
Position: Paramedic
Station: 6
Unit: Medic 14

Items
Job shirt, navy, size L: 1 at $46.00 = $46.00
Duty pants, navy, 34 x 32: 2 at $41.50 = $83.00
Station T-shirt, navy, size L: 3 at $12.00 = $36.00
Winter beanie, navy: 1 at $9.00 = $9.00
Total: $174.00

Uniform allowance used: $120.00 (the 2025 allowance, now used up)
Paid by the employee: $54.00, card ending 7032

Patches and name tape are sewn on by the supplier at no charge.
Delivery: to Station 6 in about three weeks. You will get a text when it arrives.
Exchanges for size within 30 days, unworn, with the tags on.

Entered by: T. Morales, supply office
`,
  },
  {
    date: '2025-02-19',
    time: '20:06',
    text: `FORM W-2 WAGE AND TAX STATEMENT 2024
Copy B, to be filed with the employee's federal tax return

a  Employee's social security number: XXX-XX-6619
b  Employer identification number: 31-XXX0852
c  Employer: Capital Ridge EMS, Payroll Office, 1400 Ridge Commons Way, Columbus, OH
e  Employee: Daniel Asante
f  Employee's address: 2210 Willow Court Drive, Unit 3B, Columbus, OH

1  Wages, tips, other compensation: 56,857.40
2  Federal income tax withheld: 4,981.36
3  Social security wages: 58,687.40
4  Social security tax withheld: 3,638.62
5  Medicare wages and tips: 58,687.40
6  Medicare tax withheld: 850.97
12a  Code D: 1,830.00
13  Retirement plan: X
14  Other: none

15  State: OH
16  State wages, tips, etc.: 56,857.40
17  State income tax: 1,253.18
18  Local wages, tips, etc.: 58,687.40
19  Local income tax: 1,467.19
20  Locality name: COLUMBUS

This information is being furnished to the Internal Revenue Service.
`,
  },
  {
    date: '2025-02-20',
    time: '19:22',
    text: `HARROW RUN COMMUNITY PANTRY
Thank you for your gift

January 31, 2025

Donor: Daniel Asante
2210 Willow Court Drive, Unit 3B, Columbus, OH

Date of gift: December 20, 2024
Amount: $100.00
Paid by: card ending 7032
Gift type: one-time gift, for wherever it is needed most

No goods or services were given in return for this gift. Please keep this letter for your tax records.

Your gift paid for about 300 meals at our Saturday market, where any family in the Harrow Run area can choose fresh food, free of charge, with no questions asked.

Harrow Run Community Pantry is a nonprofit charity. Tax ID: 31-XXX4470.

With thanks,
Marisol Greene, Director
`,
  },
  {
    date: '2025-03-12',
    time: '21:47',
    text: `CORVANE WIRELESS
Plan change confirmation

Account holder: Daniel Asante
Account number: 5098-1173-22
Line: 614-555-0143
Date of change: March 12, 2025

Old plan: Talk + Text + 5 GB, $40.00 a month
New plan: Unlimited Basic, $45.00 a month
The new plan starts with your next bill, which closes on April 2, 2025.

What changes
Data: unlimited, slower after 30 GB in a month
Hotspot: 5 GB a month
Voicemail to text: included

What stays the same
Your number, your phone and your payment
Autopay: checking account ending 2291, on the 6th of each month
Autopay discount: $5.00 a month, already taken off the price above

Questions: call 611 from your phone, or 800-555-0127.
Corvane Wireless, store 114, Maple Run Plaza
`,
  },
  {
    date: '2025-03-23',
    time: '20:15',
    text: `OKONJO & LUTZ TAX SERVICE
1520 Tolland Avenue, Columbus, OH
Phone: 614-555-0115

Receipt and filing summary
Receipt number: 2025-0412
Client: Daniel Asante
Appointment: Saturday, March 22, 2025, 9:30 a.m.
Preparer: Ada Lutz

Returns prepared for tax year 2024
Federal return: e-filed and accepted on March 22, 2025
Ohio return: e-filed on March 22, 2025
Columbus city return: e-filed on March 22, 2025

Papers you brought
W-2 from Capital Ridge EMS
Interest from Fairbrook Credit Union (January statement)
Receipts for work boots and uniforms
Gift receipt from Harrow Run Community Pantry

Results
Federal refund: $412.00, by direct deposit to checking ending 2291, in about three weeks
Ohio refund: $38.00, by direct deposit, in about four weeks
Columbus: no tax due and no refund

Fees
Federal return: $125.00
Ohio return: $40.00
City return: $20.00
Total paid: $185.00, card ending 7032

Keep this receipt and copies of your returns for at least three years. We keep a copy of your returns for seven years. If you get a letter about your 2024 returns, call us before you answer it, and bring the letter to us.

Next year, bring your W-2, your January bank statement and any receipts in one envelope, and book by the end of February to get a Saturday appointment.

Thank you for coming in.
`,
  },
  {
    date: '2025-04-09',
    time: '18:52',
    text: `RIVERSIDE FAMILY DENTAL
Visit summary and next appointment card

Patient: Daniel Asante
Seen: Wednesday, April 9, 2025, 10:00 a.m.
Dentist: Dr. Ruth Kaminski
Hygienist: Bea Alvarado

Today: exam, cleaning, two bitewing X-rays
Findings: no new cavities. Small chip on a lower front tooth; we will look at it again next time.
Home care: floss at night, soft brush, gentle circles at the gum line.

Next checkup and cleaning: due in October 2025. Call us to book.
Charges today: $0.00 after your dental cover

Phone: 614-555-0184
Late cancel fee: $25 if you cancel with less than 24 hours' notice.
`,
  },
  {
    date: '2025-05-13',
    time: '22:04',
    text: `BRAMBLEGATE AUTO INSURANCE
Ohio insurance identification card

Policy number: BAI-0447-21983
Effective: May 15, 2025
Expires: November 15, 2025
Named insured: Daniel Asante
2210 Willow Court Drive, Unit 3B, Columbus, OH

Vehicle: 2017 hatchback
VIN ending: 30815
Plate: HDN 2817

Coverage: bodily injury and property damage liability, uninsured motorist, collision and comprehensive
Deductibles: collision $500, comprehensive $250
Six-month premium: $411.60, paid in two parts from checking ending 2291

Keep this card in your vehicle. Show it if a police officer asks for proof of insurance, or after a crash.

After a crash: make sure everyone is safe, call 911 if anyone is hurt, take photos, and swap names and insurance details with the other driver. Then call claims at 800-555-0174, any hour.

Roadside help: 800-555-0158
`,
  },
  {
    date: '2025-06-03',
    time: '19:10',
    text: `FAIRBROOK CREDIT UNION
Your new debit card

May 30, 2025

Daniel Asante
2210 Willow Court Drive, Unit 3B
Columbus, OH

Dear Daniel Asante,

Your debit card ending 7032 reaches its expiry date at the end of June. Your new card is with this letter.

The new card keeps the same card number. It has a new expiry date, 06/28, and a new security code on the back.

What to do
1. Sign the back of the new card.
2. Use it once at any ATM or store with your PIN to start it. Your PIN does not change.
3. Give the new expiry date and security code to any company that takes payments from your card.
4. Cut up your old card after you start the new one. Your old card works until June 30, 2025.

The card draws on your checking account ending 2291. Daily limits: $500 at ATMs and $2,500 in purchases.

Lost or stolen card: call 800-555-0133 at any hour.

Member Services
Fairbrook Credit Union
`,
  },
  {
    date: '2025-06-11',
    time: '20:28',
    text: `DELMONT AUTO CARE
Service receipt 25390

Date: June 11, 2025, 9:24 a.m.
Customer: Daniel Asante
Vehicle: 2017 hatchback, plate HDN 2817
Mileage: 56,215

Work done
Oil and filter change, synthetic blend 0W-20: $54.90
Tire pressure check and top-up: no charge
Front wiper blades, pair: $21.98
Check of lights, belts, hoses and fluids: no problems found

Subtotal: $76.88
Tax: $1.65
Total: $78.53
Paid: card ending 7032

Next oil change due at 61,215 miles.
A tire rotation is due at about 59,000 miles.

Thank you for choosing Delmont Auto Care.
`,
  },
  {
    date: '2025-06-22',
    time: '18:16',
    text: `Willow Court Apartments
Resident parking permit and parking rules

Permit number: P-3B-27
Unit: 3B, Building 3
Resident: Daniel Asante
Assigned space: 27
Valid: August 1, 2025 to July 31, 2026
Vehicle: 2017 hatchback, gray, plate HDN 2817
Issued: June 20, 2025, at the lease signing

Hang this permit from your mirror, facing out, whenever your car is parked on the property.

Parking rules
1. Park only in your assigned space or in a visitor space.
2. Visitors may use the visitor spaces by Building 1 for up to 72 hours. Longer stays need a visitor pass from the office.
3. No boats or trailers anywhere on the property.
4. No car repairs on the property, apart from changing a tire or a battery.
5. Cars without a permit, or parked in the fire lane, will be towed at the owner's cost.
6. Snow: when the lot is to be plowed, move your car to the upper lot by 8 p.m. the night before. Notices go up on each building door.
7. A second car needs a second permit, $25 a month, if a space is free.

Lost permit: $10 for a new one. Bring your old permit to the office when you get a new car, and we will print a new one with the new plate at no charge.

Office: 614-555-0170, Monday to Friday, 9 a.m. to 5 p.m.
`,
  },
  {
    date: '2025-07-03',
    time: '21:33',
    text: `MOTOR VEHICLE OFFICE
Certificate of registration

Owner: Daniel Asante
Address: 2210 Willow Court Drive, Unit 3B, Columbus, OH
Plate: HDN 2817
Vehicle: 2017 hatchback, four doors, gray
VIN ending: 30815
Registration valid through: July 31, 2026
Fee paid: $72.00
Date paid: July 1, 2025, online
Transaction number: 6620-1187-45

Sign below and keep this registration in your vehicle. Put the new sticker on the rear plate, upper right corner.

Owner's signature: Daniel Asante
`,
  },
  {
    date: '2025-07-08',
    time: '19:57',
    text: `HARROW RUN PUBLIC LIBRARY
Summer reading 2025: sign-up slip

Reader: Leo Asante
Age: 10
Signed up: July 8, 2025, main desk
Library card: new card issued today, number ending 5521
Adult on the account: Daniel Asante, 614-555-0143

How it works
Read 10 books by August 15. Write each title on your reading log and bring it to any desk.
At 5 books: a bookmark and a sheet of stickers.
At 10 books: a prize bag and a free pass to Maple Run pool.
Audiobooks and graphic novels count.

Reading log
1.
2.
3.
4.
5.
6.
7.
8.
9.
10.

Checked out today, due July 29, 2025:
Goalkeeping for Young Players
The Secret of Gull Rock Light

Summer hours: Monday to Thursday 9 to 8, Friday and Saturday 9 to 5, Sunday 1 to 5.
`,
  },
  {
    date: '2025-07-12',
    time: '18:44',
    text: `CENTERLINE ELECTRIC
Your electric bill

Account: 4471-208-3
Customer: Daniel Asante
Service address: 2210 Willow Court Drive, Unit 3B, Columbus, OH
Bill date: July 12, 2025
Billing period: June 10 to July 9, 2025 (30 days)

Meter readings
Meter number: 88104273
Previous reading (June 9): 40,118
Present reading (July 9): 41,086
Electricity used: 968 kWh

Charges
Customer charge: $10.00
Delivery: 968 kWh at $0.0521: $50.43
Generation: 968 kWh at $0.0614: $59.44
Taxes and riders: $3.57
Total of this bill: $123.44

Account summary
Last bill: $87.07
Payment received June 28, 2025: $87.07, thank you
Amount due: $123.44
Due: August 1, 2025

Your use this period: 32 kWh a day. Last period: 21 kWh a day.
Hot weather tip: set the thermostat to 78 degrees when you are home and higher when you are out, and close the blinds on sunny afternoons.

Pay from your bank, on our website, or by phone at 800-555-0142. A late payment fee of 1.5 percent is added to any amount not paid by the due date.
`,
  },
  {
    date: '2025-08-02',
    time: '20:49',
    text: `LATTICE LANE FIBER
Installation work order

Work order: LL-772041
Customer: Daniel Asante
Phone: 614-555-0143
Service address: 2210 Willow Court Drive, Unit 3B, Columbus, OH
Install date: Saturday, August 2, 2025, 9:00 to 11:00 a.m.
Technician: Marco Ruiz

Service: Fiber 300 (300 Mbps download, 300 Mbps upload)
Monthly price: $55.00, fixed for 24 months
Installation: $0.00 (online order offer)
Equipment: one wireless router, serial LLR-4C19-0062, on loan

Work done
Ran fiber from the building box in the third-floor hallway closet to the living room.
Mounted the fiber outlet on the wall beside the TV stand.
Set up the router and named the network. The password is on the card on the router.
Speed test at 10:41 a.m.: 312 Mbps down, 298 Mbps up.
Tested the wireless signal in both bedrooms and on the balcony: good.

Customer notes
The old cable internet is to be cancelled by the customer.
First bill: about August 20, 2025, for part of a month. After that, bills close on the 20th of each month.
Customer was shown how to restart the router and how to change the network password.

If the router light turns red, unplug it for 30 seconds and plug it back in. If it stays red, call 800-555-0153.
Return the router if you cancel, or a $95 fee applies.

Customer signature: Daniel Asante
Technician signature: M. Ruiz
`,
  },
  {
    date: '2025-08-26',
    time: '21:52',
    text: `MAPLE RUN YOUTH SOCCER
Payment receipt

Invoice: FA25-0318
Player: Leo Asante
Season: Fall 2025
Team: U11 Blue
Account: Daniel Asante

Amount: $95.00
Paid: August 26, 2025, 9:28 p.m.
Payment: card ending 7032
Balance: $0.00

What the fee covers: club jersey and socks, referees, field use and an end-of-season medal.
Not covered: shin guards and cleats.

Practice: Tuesdays and Thursdays, 5:30 to 6:45 p.m., Maple Run Park, field 3.
Games: Saturdays from September 13, 2025. Your coach will send the schedule.

Refunds: full refund until September 5, 2025, less a $10 fee. No refunds after the first game.

Thank you for playing with Maple Run Youth Soccer.
`,
  },
  {
    date: '2025-09-25',
    time: '21:11',
    text: `CAPITAL RIDGE EMS TRAINING
Certificate of completion

This certifies that
Daniel Asante, Paramedic, Station 6
completed

Trauma update
Tuesday, September 23, 2025 and Wednesday, September 24, 2025
9:00 a.m. to 3:00 p.m. each day, Station 6 classroom

Continuing education hours: 12

Topics
Scene size-up and triage at crashes with more than one patient
Bleeding control: tourniquets, wound packing and pressure dressings
Chest injuries: needle decompression review
Head injuries and spinal motion restriction
Burns: sizing and fluids
Pelvic binders and splints
Skills stations and a written test (passed, 88 percent)

Course number: CR-TU-2509
Instructor: Lauren Pike, EMS training officer
Hours signed off by: Renee Castillo, Captain, Station 6

Keep this certificate until your recertification is complete.
`,
  },
  {
    date: '2025-10-12',
    time: '19:36',
    text: `Willow Court Apartments
Notice of entry: Building 3

Posted: October 10, 2025

Dear residents,

On Tuesday, October 14, 2025, between 9:00 a.m. and 3:00 p.m., our maintenance team will enter every unit in Building 3 to:

- test each smoke alarm and carbon monoxide alarm
- change the furnace filter
- check the dryer vent and the water heater

You do not need to be home. We will knock, wait, and then let ourselves in with our key. Two staff members will be together at all times, and we will leave a card to say we were there and what we found.

Please put pets in a crate or a closed room, and clear a path to the furnace closet.

If something in your unit needs fixing, note it on the back of this notice and leave it on the kitchen counter, and we will look at it the same day.

Questions: call the office at 614-555-0170.

Willow Court Apartments, Maintenance
`,
  },
  {
    date: '2025-10-25',
    time: '18:23',
    text: `PEMBERLY TIRE & WHEEL
Invoice T-50817

Date: October 25, 2025
Customer: Daniel Asante, 614-555-0143
Vehicle: 2017 hatchback, plate HDN 2817
Mileage: 59,048

Work done
Two new all-season tires, 185/55R16, mounted on the rear: 2 at $96.00 = $192.00
Mount and balance the new tires: 2 at $18.00 = $36.00
Rotate and balance the other two to the front: $24.95
New valve stems: 2 at $3.50 = $7.00
Old tire disposal: 2 at $4.00 = $8.00
Wheel alignment check: within spec, no charge

Subtotal: $267.95
Tax: $14.93
Total: $282.88
Paid: card ending 7032

Tread depth after service: rear 10/32, front 6/32.
Tire pressure: 33 psi front and rear, cold.
Road hazard cover on the two new tires: 3 years.
Next rotation: at about 66,000 miles.

Technician: Hal Brandt
`,
  },
  {
    date: '2025-11-21',
    time: '20:02',
    text: `CAPITAL RIDGE EMS TRAINING
Certificate of completion

This certifies that
Daniel Asante, Paramedic, Station 6
completed

Airway and ventilation refresher
Tuesday, November 18, 2025 and Wednesday, November 19, 2025
9:00 a.m. to 3:00 p.m. each day, Station 6 classroom

Continuing education hours: 12

Topics
Airway assessment and positioning
Suction, airway adjuncts and bag-valve-mask ventilation with two rescuers
Supraglottic airways
Intubation skills check on the manikin
Capnography: reading the waveform
CPAP and ventilator settings on the ambulance
Steps for a failed airway
Skills stations and a written test (passed, 91 percent)

Course number: CR-AV-2511
Instructor: Lauren Pike, EMS training officer
Hours signed off by: Renee Castillo, Captain, Station 6
`,
  },
  {
    date: '2025-11-28',
    time: '21:26',
    text: `ONDRELL HOME APPLIANCES
Warranty registration card

Product: countertop microwave, 1.1 cubic feet, 1000 watts
Model: OM-1107
Serial number: 7Q41-0988-2K
Date of purchase: November 28, 2025
Store: Hearth & Hall Home Goods, Maple Run Plaza
Price paid: $119.99

Owner: Daniel Asante
Address: 2210 Willow Court Drive, Unit 3B, Columbus, OH
Phone: 614-555-0143

Your warranty
Parts and labor: one year from the date of purchase
Magnetron tube: five years, parts only

Keep your receipt with this card. Service under warranty needs proof of the date of purchase.
The warranty does not cover damage from metal in the oven, from a fall, or from use outside the home.

How did you hear about us? Store display
Mail this card within 30 days, or register by phone at 800-555-0194.
`,
  },
  {
    date: '2025-12-15',
    time: '19:14',
    text: `Willow Court Apartments
Trash and recycling pickup, 2026

Trash
Every Monday and Thursday morning. Bags go in the dumpsters by the parking lot, with the lids closed.

Recycling
Every other Wednesday. Put recycling loose in the blue carts, not in bags.
January 7 and 21
February 4 and 18
March 4 and 18
April 1, 15 and 29
May 13 and 27
June 10 and 24
July 8 and 22
August 5 and 19
September 2, 16 and 30
October 14 and 28
November 11 and 25
December 9 and 23

Yes: paper, flattened boxes, cans, plastic bottles and jugs, cartons, jars.
No: plastic bags, foam, food waste, hoses, batteries, light bulbs.
Please rinse cans, bottles and jars. Boxes left beside a full cart are not picked up, so flatten them to fit, or keep them for the next pickup.

Holiday weeks
In the weeks of New Year's Day, Memorial Day, Independence Day, Labor Day, Thanksgiving and Christmas, every pickup after the holiday moves one day later.

Bulk items
Furniture and mattresses go out on the first Friday of each month, by the side gate. Call the office first.

Batteries and light bulbs
Drop them in the box in the leasing office during office hours.

Questions: 614-555-0170

Willow Court Apartments, Office
`,
  },
  {
    date: '2026-01-20',
    time: '22:18',
    text: `CAPITAL RIDGE EMS TRAINING
Online learning: certificate of completion

Daniel Asante, Paramedic, Station 6
has completed

Cardiology update (online)
Eight modules, finished January 20, 2026, 9:55 p.m.
Started: January 6, 2026

Continuing education hours: 12

Modules
1. 12-lead ECG placement and review
2. Heart attack patterns on the 12-lead
3. Fast and slow heart rhythms
4. Cardiac arrest: high-quality CPR and team roles
5. Defibrillation and pacing
6. Heart failure and fluid in the lungs
7. Stroke and stroke look-alikes
8. Case reviews and final test (passed, 86 percent)

Course number: CR-CU-ONL-26

Your hours go to your station captain for sign-off. Print or save this certificate until your recertification is complete.
`,
  },
  {
    date: '2026-02-13',
    time: '18:58',
    text: `CAPITAL RIDGE EMS TRAINING
Certificate of completion

This certifies that
Daniel Asante, Paramedic, Station 6
completed

Pediatric emergencies
Tuesday, February 10, 2026 and Thursday, February 12, 2026
9:00 a.m. to 5:00 p.m. each day, Station 6 classroom

Continuing education hours: 16

Topics
Sizing up a sick child from the doorway
Equipment sizes by length: the color-coded tape
Airway problems in children: croup and choking
Seizures and fever
Dehydration and fluids
Injuries from falls and crashes; car seats
Newborn care in the field
Skills stations with child and infant manikins
Written test (passed, 90 percent)

Course number: CR-PE-2602
Instructor: Lauren Pike, EMS training officer
Hours signed off by: Renee Castillo, Captain, Station 6
`,
  },
  {
    date: '2026-02-15',
    time: '20:37',
    text: `FORM W-2 WAGE AND TAX STATEMENT 2025
Copy B, to be filed with the employee's federal tax return

a  Employee's social security number: XXX-XX-6619
b  Employer identification number: 31-XXX0852
c  Employer: Capital Ridge EMS, Payroll Office, 1400 Ridge Commons Way, Columbus, OH
e  Employee: Daniel Asante
f  Employee's address: 2210 Willow Court Drive, Unit 3B, Columbus, OH

1  Wages, tips, other compensation: 58,492.80
2  Federal income tax withheld: 5,163.21
3  Social security wages: 60,412.80
4  Social security tax withheld: 3,745.59
5  Medicare wages and tips: 60,412.80
6  Medicare tax withheld: 875.99
12a  Code D: 1,920.00
13  Retirement plan: X
14  Other: none

15  State: OH
16  State wages, tips, etc.: 58,492.80
17  State income tax: 1,281.07
18  Local wages, tips, etc.: 60,412.80
19  Local income tax: 1,510.32
20  Locality name: COLUMBUS

This information is being furnished to the Internal Revenue Service.
`,
  },
  {
    date: '2026-03-16',
    time: '21:05',
    text: `PELLWORTH EYE CENTER
Receipt

Date: March 16, 2026
Patient: Daniel Asante
Account: 22107

Eye exam, routine: $95.00
Frames, house brand, matte black: $129.00
Lenses, single vision, scratch coat and anti-glare: $110.00
Subtotal: $334.00
Vision benefit applied: -$150.00
Amount paid: $184.00, card ending 7032

Glasses ready: about March 26, 2026. We will call you.
Adjustments and small repairs are free for as long as you own the frames.
Frames carry a one-year warranty against breakage.

Next eye exam: in one to two years.

Pellworth Eye Center, 1980 Tolland Avenue, Columbus, OH
Phone: 614-555-0126
`,
  },
  {
    date: '2026-04-08',
    time: '19:41',
    text: `CAPITAL RIDGE EMS
ID badge replacement request

Name: Daniel Asante
Position: Paramedic
Station: 6
Shift: rotating, Medic 14
Badge number: 6-0417
Date of request: April 8, 2026

Reason for the request (check one)
[ ] Lost
[ ] Stolen
[X] Damaged
[ ] Name or photo change

Details: the badge is cracked across the chip, and the back door reader at Station 6 does not read it every time.

Old badge returned with this form: yes
Fee: none for a damaged badge returned with the form ($15 for a lost badge)
New photo: yes, taken at headquarters when the new badge is picked up

Until the new badge is ready, use the front door and sign in at the desk.

Employee signature: Daniel Asante
Approved: Renee Castillo, Captain, Station 6
Date approved: April 8, 2026

For the office
Badge printed: ________
Picked up: ________
`,
  },
];

module.exports = { SCANS };
