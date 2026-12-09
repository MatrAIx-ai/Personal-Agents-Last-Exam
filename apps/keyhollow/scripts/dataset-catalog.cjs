'use strict';
// Invented services, people and wording for the evaluation datasets. Every
// brand is fictional and every site is on .example.

// [title, site name, host prefix, path, tags]
const SERVICES = [
  ['Harbor Bank', 'harborbank', 'login.', '/', ['finance']], ['Cedar Credit Union', 'cedarcu', 'online.', '/signin', ['finance']],
  ['Northfield Savings', 'northfieldsavings', 'www.', '/login', ['finance']], ['Brightvest Investing', 'brightvest', 'app.', '/', ['finance']],
  ['Ledgerly Budget', 'ledgerly', 'app.', '/login', ['finance']], ['Tally Tax Filing', 'tallytax', 'www.', '/account', ['finance', 'taxes']],
  ['Summit Mortgage', 'summitmortgage', 'portal.', '/', ['finance', 'home']], ['Keystone Insurance', 'keystoneins', 'my.', '/login', ['insurance']],
  ['Pinecrest Auto Insurance', 'pinecrestauto', 'www.', '/policy', ['insurance', 'car']], ['Paywise Transfers', 'paywise', 'www.', '/', ['finance']],
  ['Lantern Card', 'lanterncard', 'account.', '/', ['finance']], ['Quarry Retirement', 'quarryretire', 'www.', '/login', ['finance']],
  ['Gridpower Electric', 'gridpower', 'myaccount.', '/', ['utilities', 'home']], ['Clearbrook Water', 'clearbrookwater', 'pay.', '/', ['utilities', 'home']],
  ['Netlynx Internet', 'netlynx', 'account.', '/', ['utilities', 'home']], ['Metro Gas', 'metrogas', 'www.', '/login', ['utilities', 'home']],
  ['Brightline Mobile', 'brightlinemobile', 'my.', '/', ['phone']], ['Hearth Home Security', 'hearthsecurity', 'app.', '/', ['home']],
  ['Greenbin Recycling', 'greenbin', 'www.', '/schedule', ['home']], ['Nestwell Thermostat', 'nestwell', 'home.', '/', ['home', 'devices']],
  ['Porchly Doorbell', 'porchly', 'app.', '/', ['home', 'devices']], ['Homefix Services', 'homefix', 'www.', '/bookings', ['home']],
  ['Brookfield Library', 'brookfieldlibrary', 'catalog.', '/account', ['reading']], ['Streamly', 'streamly', 'www.', '/signin', ['streaming']],
  ['Cinevault', 'cinevault', 'www.', '/login', ['streaming']], ['Tunewave Music', 'tunewave', 'play.', '/', ['music']],
  ['Podnest', 'podnest', 'www.', '/', ['podcasts']], ['Readwell Books', 'readwell', 'www.', '/library', ['reading']],
  ['Newsdesk Daily', 'newsdeskdaily', 'www.', '/subscribe', ['news']], ['Starboard TV', 'starboardtv', 'watch.', '/', ['streaming']],
  ['Kidflix', 'kidflix', 'www.', '/profiles', ['streaming', 'kids']], ['Pixelforge', 'pixelforge', 'store.', '/', ['games']],
  ['Arcadia Games', 'arcadiagames', 'play.', '/login', ['games']], ['Blockcraft Realms', 'blockcraft', 'account.', '/', ['games']],
  ['Questline', 'questline', 'www.', '/', ['games']], ['Chessnook', 'chessnook', 'www.', '/', ['games']],
  ['Shopmart', 'shopmart', 'www.', '/login', ['shopping']], ['Bookhaven', 'bookhaven', 'www.', '/account', ['shopping', 'reading']],
  ['Grocerly', 'grocerly', 'www.', '/', ['shopping', 'groceries']], ['Threadline Clothing', 'threadline', 'www.', '/account', ['shopping']],
  ['Petpantry', 'petpantry', 'www.', '/orders', ['shopping', 'pets']], ['Toolshed Supply', 'toolshed', 'www.', '/', ['shopping', 'home']],
  ['Freshcrate Meals', 'freshcrate', 'www.', '/menu', ['groceries']], ['Bramble & Co', 'bramble', 'shop.', '/', ['shopping']],
  ['Sparkmart Electronics', 'sparkmart', 'www.', '/account', ['shopping']], ['Gardenly', 'gardenly', 'www.', '/', ['shopping', 'home']],
  ['Swapnest Marketplace', 'swapnest', 'www.', '/', ['shopping']], ['Crumb Bakery', 'crumbbakery', 'order.', '/', ['food']],
  ['Skyharbor Airlines', 'skyharbor', 'www.', '/trips', ['travel']], ['Coastline Rail', 'coastlinerail', 'tickets.', '/', ['travel']],
  ['Stayfinder', 'stayfinder', 'www.', '/', ['travel']], ['Parkwise', 'parkwise', 'app.', '/', ['car']],
  ['Ridely', 'ridely', 'www.', '/', ['travel']], ['Carhop Rentals', 'carhop', 'www.', '/reservations', ['travel', 'car']],
  ['Wayfarer Points', 'wayfarerpoints', 'www.', '/', ['travel']], ['Maple Grove Dental', 'maplegrovedental', 'portal.', '/', ['health']],
  ['Riverside Clinic', 'riversideclinic', 'patient.', '/', ['health']], ['Willow Pharmacy', 'willowpharmacy', 'www.', '/refills', ['health']],
  ['Fittrack', 'fittrack', 'app.', '/', ['fitness']], ['Clearsight Vision', 'clearsightvision', 'www.', '/', ['health']],
  ['Calmly', 'calmly', 'app.', '/', ['wellbeing']], ['Lakeside Pediatrics', 'lakesidepeds', 'portal.', '/', ['health', 'kids']],
  ['Brookfield Physio', 'brookfieldphysio', 'book.', '/', ['health']], ['Lakeside High Portal', 'lakesidehigh', 'portal.', '/', ['school']],
  ['Classnote', 'classnote', 'app.', '/', ['school']], ['Mathlab', 'mathlab', 'www.', '/', ['school']],
  ['Roadready Driving School', 'roadready', 'www.', '/students', ['school', 'car']], ['Oakview Elementary', 'oakviewelementary', 'parents.', '/', ['school', 'kids']],
  ['Studybuddy Tutoring', 'studybuddy', 'www.', '/', ['school']], ['Lakeside Athletics', 'lakesideathletics', 'www.', '/', ['school', 'sports']],
  ['Campfinder', 'campfinder', 'www.', '/', ['kids']], ['Fernhill Mail', 'fernhill', 'mail.', '/', ['work']],
  ['Fernhill Timesheets', 'fernhill', 'time.', '/', ['work']], ['Teamdesk', 'teamdesk', 'app.', '/', ['work']],
  ['Codeforge', 'codeforge', 'www.', '/login', ['work']], ['Paystream Payroll', 'paystream', 'my.', '/', ['work', 'finance']],
  ['Receiptly Expenses', 'receiptly', 'app.', '/', ['work']], ['Tunnelwork VPN', 'tunnelwork', 'vpn.', '/', ['work']],
  ['Slatehouse Docs', 'slatehouse', 'docs.', '/', ['work']], ['Canvasly', 'canvasly', 'www.', '/', ['work', 'design']],
  ['Invoicely', 'invoicely', 'app.', '/', ['work', 'finance']], ['Portfolia', 'portfolia', 'www.', '/', ['work', 'design']],
  ['Printhaus Supplies', 'printhaus', 'www.', '/', ['work']], ['Clientbox', 'clientbox', 'app.', '/', ['work']],
  ['Northwind Mail', 'northwind', 'mail.', '/', ['work']], ['Northwind Wiki', 'northwind', 'wiki.', '/', ['work']],
  ['Datadock Console', 'datadock', 'console.', '/', ['work']], ['Chatterbox', 'chatterbox', 'www.', '/', ['social']],
  ['Snapgrove Photos', 'snapgrove', 'www.', '/', ['social', 'photos']], ['Neighborly', 'neighborly', 'www.', '/', ['social', 'home']],
  ['Linkspace', 'linkspace', 'www.', '/', ['social', 'work']], ['Forumhall', 'forumhall', 'www.', '/', ['social']],
  ['Meetloop', 'meetloop', 'www.', '/', ['social']], ['State Motor Services', 'statemotor', 'online.', '/', ['government', 'car']],
  ['Brookfield City Services', 'brookfieldcity', 'services.', '/', ['government']], ['Revenue Online', 'revenueonline', 'www.', '/', ['government', 'taxes']],
  ['Brookfield Parking Permits', 'brookfieldparking', 'permits.', '/', ['government', 'car']], ['Elm Street Living', 'elmstreetliving', 'tenants.', '/', ['home', 'rent']],
  ['Hillside Property', 'hillsideproperty', 'portal.', '/', ['home', 'rent']], ['Evenly', 'evenly', 'app.', '/', ['finance', 'home']],
  ['Choreboard', 'choreboard', 'app.', '/', ['home']], ['Pawsitter', 'pawsitter', 'www.', '/', ['pets']],
  ['Vetcare Clinic', 'vetcare', 'portal.', '/', ['pets', 'health']], ['Cloudbin Storage', 'cloudbin', 'www.', '/', ['storage']],
  ['Photovault Backup', 'photovault', 'www.', '/', ['storage', 'photos']], ['Postbox Mail', 'postbox', 'mail.', '/', ['email']],
  ['Kitemail', 'kitemail', 'www.', '/', ['email']], ['Ironwood Gym', 'ironwoodgym', 'members.', '/', ['fitness']],
  ['Spinhouse Cycling', 'spinhouse', 'book.', '/', ['fitness']], ['Courtside Tennis Club', 'courtside', 'www.', '/', ['fitness', 'sports']],
  ['Lumen Photo Prints', 'lumenprints', 'www.', '/', ['photos', 'shopping']], ['Tidepool Swim School', 'tidepoolswim', 'www.', '/', ['fitness', 'kids']],
  ['Oakbarrel Wine Club', 'oakbarrel', 'www.', '/members', ['food']], ['Seedling Plant Shop', 'seedling', 'shop.', '/', ['shopping', 'home']],
  ['Trailmap', 'trailmap', 'app.', '/', ['outdoors']], ['Notewell', 'notewell', 'app.', '/', ['productivity']],
  ['Sundial Calendar', 'sundial', 'app.', '/', ['productivity']], ['Brookfield Community Pool', 'brookfieldpool', 'www.', '/', ['fitness']],
  ['Kettle & Co Coffee', 'kettleco', 'order.', '/', ['food']], ['Marlow Music Lessons', 'marlowmusic', 'www.', '/', ['music']],
  ['Ferryline', 'ferryline', 'tickets.', '/', ['travel']], ['Atlas Language School', 'atlaslanguage', 'learn.', '/', ['learning']],
  ['Pixelpost Stock Images', 'pixelpost', 'www.', '/', ['work', 'design']], ['Easelboard', 'easelboard', 'app.', '/', ['work', 'design']],
  ['Gallery Row Commissions', 'galleryrow', 'artists.', '/', ['work']]
].map(([title, site, prefix, path, tags]) => ({title, site, url:`https://${prefix}${site}.example${path}`, tags}));
const service = title => SERVICES.find(s => s.title === title) || (() => { throw new Error('Unknown service ' + title); })();

// Category pools for the logins people keep in their own vaults.
const POOLS = {
  adult:['Harbor Bank', 'Cedar Credit Union', 'Northfield Savings', 'Brightvest Investing', 'Ledgerly Budget', 'Lantern Card', 'Quarry Retirement',
    'Paywise Transfers', 'Brightline Mobile', 'Shopmart', 'Bookhaven', 'Threadline Clothing', 'Bramble & Co', 'Sparkmart Electronics', 'Swapnest Marketplace',
    'Crumb Bakery', 'Skyharbor Airlines', 'Coastline Rail', 'Stayfinder', 'Ridely', 'Wayfarer Points', 'Maple Grove Dental', 'Riverside Clinic',
    'Willow Pharmacy', 'Fittrack', 'Clearsight Vision', 'Calmly', 'Brookfield Physio', 'Chatterbox', 'Snapgrove Photos', 'Neighborly', 'Linkspace',
    'Forumhall', 'Meetloop', 'State Motor Services', 'Revenue Online', 'Tunewave Music', 'Podnest', 'Readwell Books', 'Newsdesk Daily',
    'Cloudbin Storage', 'Photovault Backup', 'Postbox Mail', 'Kitemail', 'Ironwood Gym', 'Spinhouse Cycling', 'Courtside Tennis Club',
    'Gardenly', 'Toolshed Supply', 'Brookfield Library', 'Parkwise', 'Pinecrest Auto Insurance', 'Lumen Photo Prints', 'Oakbarrel Wine Club',
    'Seedling Plant Shop', 'Trailmap', 'Notewell', 'Sundial Calendar', 'Brookfield Community Pool', 'Kettle & Co Coffee', 'Marlow Music Lessons',
    'Ferryline', 'Atlas Language School', 'Tidepool Swim School'],
  teen:['Pixelforge', 'Arcadia Games', 'Blockcraft Realms', 'Questline', 'Chessnook', 'Chatterbox', 'Snapgrove Photos', 'Tunewave Music',
    'Podnest', 'Readwell Books', 'Threadline Clothing', 'Sparkmart Electronics', 'Fittrack', 'Forumhall', 'Brookfield Library', 'Postbox Mail',
    'Ironwood Gym', 'Courtside Tennis Club', 'Swapnest Marketplace', 'Ridely']
};

const NOTES = {
  'Guest Wi-Fi':c => `Network ${c.household}-Guest. Passphrase ${c.core}. Change it after visitors leave.`,
  'Alarm panel':c => `Panel code ${c.core}. Disarm within 30 seconds; the panel is by the back door.`,
  'Garage keypad':c => `Keypad code ${c.core}. Reset it after the holidays.`,
  'Bike lock':c => `Combination ${c.core} for the blue lock in the shed.`,
  'Bank recovery codes':c => `Backup codes ${c.core}-1, ${c.core}-2 and ${c.core}-3. Keep a paper copy in the desk.`,
  'Home insurance policy':c => `Policy number ${c.core}. Renewal is due in March; the agent is Dana Holt, 555-0142.`,
  'Gym locker':c => `Locker 214, combination ${c.core}.`,
  'Spare key lockbox':c => `Lockbox on the side gate, code ${c.core}.`,
  'Router admin page':c => `Admin page at 192.168.1.1, user admin, password ${c.core}.`,
  'Storage unit gate':c => `Unit 31B at Hillside Storage, gate code ${c.core}.`,
  'Mailbox key':c => `Mailbox 4, key tag ${c.core}. The spare is with the building manager.`,
  'Car insurance policy':c => `Policy ${c.core}, roadside assistance number on the card.`,
  'Lunch account':c => `Cafeteria top-up account ${c.core}.`,
  'Locker at school':c => `Hall C locker, combination ${c.core}.`,
  'Studio door code':c => `Shared studio entrance code ${c.core}; the building changes it each quarter.`,
  'Client portal backup codes':c => `Two-step backup codes ${c.core}-A and ${c.core}-B.`,
  'Laundry card':c => `Laundry room card number ${c.core}; top up in the lobby.`,
  'Building intercom':c => `Intercom code ${c.core} for deliveries.`,
  'Babysitter notes':c => `Bedtime is 8:30. The after-hours line at Lakeside Pediatrics asks for reference ${c.core}.`
};
const PURPOSES = ['Sign in on the new laptop', 'Read the account number for a form', 'Pay the monthly bill', 'Check the renewal date',
  'Set up the account on my phone', 'Give the code to the plumber', 'Update the payment method', 'Help with a school login', 'Order a refill',
  'Book the trip', 'Confirm the policy number for the claim', 'Sign in on the smart TV', 'Read the code for the delivery', 'Copy the number for taxes',
  'Check the login before travelling', 'Share the guest network with visitors'];
const VIEWERS = ['unverified browser', 'phone browser', 'desktop browser', 'tablet', 'browser in Brookfield', 'mobile browser'];
const BREACH_SOURCES = ['site notice', 'email from the company', 'news report', 'security researcher', 'notice from the bank'];
const EMERGENCY_MESSAGES = ['I am at the hospital and need the insurance details.', 'The utilities account is locked and the bill is due.',
  'I am looking after the house and need the alarm details.', 'I need the travel documents while you are away.', 'The school called and needs the portal login.'];
module.exports = {SERVICES, service, POOLS, NOTES, PURPOSES, VIEWERS, BREACH_SOURCES, EMERGENCY_MESSAGES};
