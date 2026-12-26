// Public information pages: Lost and Found home (like the SEA page), the airline desk entry (like the Delta lost-and-found
// landing), who handles what (like the SFO page) and help.
import {h, link, img, badge, itemTitle, reportPhoto, hours, cutoff, money, day, relativeDay, sentence, PLURAL, openText, listText} from '/src/ui.js';

const crumbs = (...parts) => h('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'},
  h('ol', {}, ...parts.map(([label, href]) => h('li', {}, href ? link(href, {}, label) : h('span', {'aria-current': 'page'}, label)))));

const faq = (id, question, ...answer) => h('details', {class: 'faq', id},
  h('summary', {}, h('span', {class: 'faq-q'}, question), h('span', {class: 'faq-toggle', 'aria-hidden': 'true'})),
  h('div', {class: 'faq-a'}, ...answer.map(text => typeof text === 'string' ? h('p', {}, text) : text)));

function holdText(ctx) {
  const supported = ctx.categories.filter(row => row.supported);
  if (new Set(supported.map(row => row.hold_days)).size === 1) return supported[0].hold_days + ' days';
  return supported.map(row => PLURAL[row.id] + ' ' + row.hold_days + ' days').join(', ');
}

export async function home(ctx, app) {
  document.title = 'Airport Lost and Found · GateReturn';
  const {reports} = await app.read('reports.list', {order: 'newest', limit: 4});
  const terminal = ctx.desks.find(row => row.id === 'terminal');
  const airline = ctx.desks.find(row => row.id === 'airline');
  const deskBlock = desk => h('div', {class: 'desk-block'},
    img(desk.id === 'terminal' ? '/media/photos/terminal-desk.jpg' : '/media/photos/airline-desk.jpg', desk.name + ' counter', {width: 369, height: 200}),
    h('h3', {}, desk.name),
    h('dl', {class: 'facts'},
      h('dt', {}, 'Location'), h('dd', {}, desk.office),
      h('dt', {}, 'Hours'), h('dd', {}, sentence(openText(desk))),
      h('dt', {}, 'Phone'), h('dd', {}, desk.phone),
      h('dt', {}, 'Shipping'), h('dd', {}, sentence(money(desk.fee_cents) + ' per item; items ship the same day when the return is booked before ' + cutoff(desk)))));
  return h('div', {class: 'wrap page'},
    crumbs(['GateReturn', '/'], ['Customer help', '/help'], ['Airport Lost and Found']),
    h('h1', {class: 'page-title'}, 'Airport Lost and Found'),
    h('div', {class: 'two-col'},
      h('div', {class: 'main-col'},
        h('figure', {class: 'hero'}, img('/media/photos/lost-found-desk.jpg', 'Shelves of found property at a lost and found office', {width: 755, height: 500, loading: 'eager'})),
        h('p', {class: 'lead'}, 'Welcome to the GateReturn lost property service. If you lost something in the terminal or on a flight, the desks will do everything they can to reunite you with it.'),
        h('section', {id: 'file-a-report', class: 'block'},
          h('h2', {}, 'File a report'),
          h('p', {}, h('strong', {}, 'It is free to file a lost property report. '), 'The fastest way to get help is to ', link('/report', {}, 'file an online report'),
            '. You get a confirmation in Notices straight away, an update three days after filing, then weekly for the following month. Found items are held for at least ', holdText(ctx), '.'),
          h('p', {}, 'The form asks for the item, where and when you last had it, and how you would like it returned. Serial numbers and receipts are asked for privately, only if a desk finds a possible match. If you lost your item on the plane, ',
            link('/airline', {}, 'report it to the airline desk'), ' instead.'),
          h('div', {class: 'cta-row'}, link('/report', {class: 'button'}, 'File a report online'), link('/airline', {class: 'button button-quiet'}, 'Lost it on a plane?'))),
        h('section', {id: 'hours', class: 'block'},
          h('h2', {}, 'Business hours and contact information'),
          h('div', {class: 'desk-grid'}, deskBlock(terminal), deskBlock(airline)),
          h('p', {class: 'small'}, terminal.next_closures?.length ? 'Next closed days: ' + listText(terminal.next_closures.map(row => row.name + ' (' + day(row.date + 'T12:00:00-08:00', {year: true}) + ')')) + '. ' : '',
            'Items left at a security checkpoint reach Airport Lost and Found the next business day.')),
        h('section', {id: 'faqs', class: 'block'},
          h('h2', {}, 'FAQs'),
          faq('faq-cost', 'How much does this cost?', 'Filing a report is free. Shipping an item back costs ' + money(terminal.fee_cents) + ' from Airport Lost and Found or ' + money(airline.fee_cents) + ' from Airline Cabin Property, charged when it ships. Picking it up is free.'),
          faq('faq-where', 'Where do I file a report?', h('p', {}, 'Use the ', link('/report', {}, 'online report'), ' for anything lost in the terminal, at a gate, at a checkpoint or in baggage claim. Use the ', link('/airline/report', {}, 'airline desk form'), ' for items left on board.')),
          faq('faq-plane', 'I left my item on my flight. Who should I contact?', 'Airline Cabin Property handles items left on board the aircraft; anything lost at a gate or elsewhere in the terminal goes to Airport Lost and Found. If you already filed with the terminal desk, it will refer your report and you can transfer it with one click; your reference stays the same.'),
          faq('faq-checkpoint', 'I left my item at a security checkpoint. What should I do?', 'File an online report with "TSA" as the place. Checkpoint items reach Airport Lost and Found the following business day, and the desk compares new items with open reports every day.'),
          faq('faq-match', 'How does the desk find the owner?', 'Each desk compares reports with the items turned in. When something could be yours, you get a notice and are asked for proof only you would know, such as a serial number or what was inside. The desk confirms ownership before anything is released.'),
          faq('faq-away', 'How do I get my item back if I am not at the airport?', 'Choose shipping to a saved United States address, or name someone you have authorized to collect it for you. Both are booked from your report once ownership is confirmed.'),
          faq('faq-found', 'I found something. What do I do?', 'Hand it to any staff member or use a drop box near the gates. Drop boxes are emptied daily.')),
        h('section', {class: 'block related'},
          h('h2', {}, 'Related'),
          h('div', {class: 'related-list'},
            related('/report', '/media/photos/lost-found-door.jpg', 'File a report in five minutes', 'What the form asks for and what happens next.'),
            related('/airline', '/media/photos/cabin.jpg', 'Left something on board?', 'Items found on aircraft go to Airline Cabin Property.'),
            related('/desks', '/media/photos/baggage-claim.jpg', 'Who handles what', 'Terminal, gates, checkpoints, checked baggage and ground transportation.')))),
      h('aside', {class: 'side-col', 'aria-label': 'Help and your reports'},
        h('div', {class: 'side-card side-contact'}, link('/help', {class: 'contact-link'}, h('span', {class: 'contact-arrow', 'aria-hidden': 'true'}, '→'),
          h('span', {}, h('strong', {}, 'Contact GateReturn'), h('small', {}, 'Real people, every day')))),
        h('div', {class: 'side-card'}, h('h2', {}, 'Your reports'),
          reports.length ? h('ul', {class: 'mini-reports'}, ...reports.map(report => h('li', {},
            img(reportPhoto(report), '', {width: 56, height: 56}),
            h('div', {}, link('/reports/' + report.reference, {}, itemTitle(report)), h('small', {}, report.reference + ' · ' + relativeDay(report.updated_at, ctx.now)), badge(report)))))
            : h('p', {}, 'You have no reports yet.'),
          link('/reports', {class: 'more'}, 'All my reports')),
        h('div', {class: 'side-card'}, h('h2', {}, 'Find the desks'),
          img('/media/map-sea-terminals.png', 'Map of the Seattle-Tacoma International Airport terminals and concourses', {class: 'map', width: 329, height: 224}),
          link('/desks', {class: 'more'}, 'Desks, hours and who handles what')),
        h('div', {class: 'side-card'}, h('h2', {}, 'Drop boxes'),
          h('div', {class: 'drop-boxes'},
            img('/media/photos/drop-box.jpg', 'Red lost property drop box with a hatch for found items', {class: 'drop-photo', width: 600, height: 800}),
            h('div', {class: 'drop-places'},
              terminal.drop_boxes?.length ? h('ul', {class: 'plain'}, ...terminal.drop_boxes.map(text => h('li', {}, text))) : h('p', {}, 'Drop boxes are located throughout the concourses.'),
              h('p', {class: 'small'}, 'Emptied once a day.')))))));
}

const related = (href, photo, title, text) => link(href, {class: 'related-item'}, img(photo, '', {width: 330, height: 206}),
  h('span', {}, h('strong', {}, title), h('small', {}, text)));

export async function airline(ctx) {
  document.title = 'Airline Cabin Property · GateReturn';
  return h('div', {class: 'landing'},
    h('h1', {}, 'Do you need to report lost item(s)?'),
    h('p', {}, 'We are sorry you misplaced something on your trip. Airline Cabin Property collects items found on aircraft and will do everything it can to reunite you with yours.'),
    h('div', {class: 'landing-actions'},
      link('/airline/report', {class: 'landing-button'}, 'Report items left on board the aircraft'),
      link('/desks#checked-baggage', {class: 'landing-button'}, 'Report a checked baggage problem'),
      link('/desks#faq', {class: 'landing-button'}, 'Frequently asked questions')),
    h('h2', {}, 'Did you already report lost item(s)?'),
    h('p', {}, 'You can check the status of your items, update your report, choose how to get the item back, and more.'),
    h('div', {class: 'landing-actions'}, link('/reports', {class: 'landing-button'}, 'Manage my reports')));
}

export async function desks(ctx) {
  document.title = 'Desks and hours · GateReturn';
  const desk = id => ctx.desks.find(row => row.id === id);
  const hold = ctx.categories.filter(row => row.supported);
  const deskText = d => [
    h('p', {}, sentence(d.office)),
    h('p', {}, 'Hours: ' + sentence(openText(d).replace(/^Open/, 'open')) + ' Desk time is UTC−08:00.'),
    // Written as on the home page: "Independence Day (Sun, Jul 4, 2027)".
    d.next_closures?.length ? h('p', {}, 'Next closed days: ' + listText(d.next_closures.map(row => row.name + ' (' + day(row.date + 'T12:00:00-08:00', {year: true}) + ')')) + '.') : null,
    h('p', {}, 'Phone: ' + d.phone),
    h('p', {}, 'Returns: pick up in person, send someone you have authorized, or ship within the United States for ' + money(d.fee_cents) + '. Returns booked before ' + cutoff(d) + ' leave the same day.')];
  return [
    h('div', {class: 'page-hero'}, h('div', {class: 'wrap wrap-wide'}, h('h1', {}, 'Lost & Found desks'))),
    h('div', {class: 'wrap wrap-wide page article'},
      h('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, h('ol', {}, h('li', {}, link('/', {'aria-label': 'Home'}, img('/media/home-dark.svg', '', {width: 16, height: 16}))), h('li', {}, h('span', {'aria-current': 'page'}, 'Desks & hours')))),
      h('p', {}, 'Lost something at the airport?'),
      h('p', {}, 'Lost items are handled by different desks depending on where they were left.'),
      h('h2', {id: 'airplane'}, 'On board the aircraft'),
      h('p', {}, 'If you left an item on board the aircraft, contact Airline Cabin Property. ', link('/airline/report', {}, 'File an on-board report'), ' or ', link('/airline', {}, 'visit the airline desk page'), '.'),
      ...deskText(desk('airline')),
      h('h2', {id: 'terminal'}, 'Terminal, gates, security checkpoints and baggage claim'),
      h('p', {}, 'For items lost in public areas of the terminal, at the gates, at a security checkpoint or in baggage claim, contact Airport Lost and Found. ', link('/report', {}, 'File an online report'), '.'),
      ...deskText(desk('terminal')),
      h('h2', {id: 'checked-baggage'}, 'Lost, delayed or damaged checked baggage'),
      h('p', {}, 'If your checked bag is lost, delayed, damaged or awaiting delivery, contact your airline\'s baggage service directly.'),
      h('p', {}, 'Checked baggage is handled by the airline and is not processed through GateReturn.'),
      h('h2', {id: 'ground'}, 'Ground transportation, rideshare and taxis'),
      h('p', {}, 'Items lost on the rental car shuttle, at the airport bus stops or in the rideshare pickup area are handled by Airport Lost and Found: ', link('/report', {}, 'file an online report'), ' and choose "Rental Car Shuttle" or "Ground Transportation" as the place.'),
      h('p', {}, 'Items left inside a rideshare car or taxi stay with the driver and are not handled by GateReturn. Report them in the provider\'s app or to the taxi company.'),
      h('h2', {id: 'not-sure'}, 'Not sure where you lost it?'),
      h('p', {}, 'Use the last place you remember having the item. If you are not sure, file with Airport Lost and Found: if it turns out the item was left on board, the desk refers your report to Airline Cabin Property and you can transfer it without filing again.'),
      h('h2', {id: 'holding'}, 'How long items are held'),
      h('table', {class: 'table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Item'), h('th', {}, 'Held for'), h('th', {}, 'Proof the desk asks for'))),
        h('tbody', {}, ...hold.map(row => h('tr', {}, h('td', {}, row.label), h('td', {}, 'At least ' + row.hold_days + ' days from intake'), h('td', {}, row.proof_fields.map(proofLabel).join(' and ')))))),
      h('p', {class: 'small'}, 'GateReturn handles headphones, umbrellas and backpacks online. For other items, call the desk.'),
      h('h2', {id: 'faq'}, 'Frequently asked questions'),
      faq('faq-updates', 'Will you keep me updated?', 'Yes. You get a notice when you file, three days later, then weekly for a month while the desk is searching, and whenever the desk replies.'),
      faq('faq-proof', 'Why does the desk ask for proof?', 'Several travelers can lose similar items. The desk asks for details only the owner would know before it releases anything.'),
      faq('faq-someone', 'Can someone collect the item for me?', 'Yes, if you have authorized them on your account. Choose "Send someone to collect" when you book the return.'))
  ];
}
export const proofLabel = field => ({serial_number: 'serial number', purchase_reference: 'order or receipt number',
  distinctive_marking: 'a distinctive mark', contents_reference: 'what was inside'})[field] || field;

export async function help(ctx, app) {
  document.title = 'Help · GateReturn';
  let credits = [];
  try { credits = await (await fetch('/media/credits.json')).json(); } catch { credits = []; }
  return h('div', {class: 'wrap page narrow article'},
    h('h1', {class: 'page-title'}, 'Help'),
    h('h2', {id: 'contact'}, 'Contact GateReturn'),
    ...ctx.desks.map(desk => h('p', {}, h('strong', {}, desk.name + ': '), sentence(desk.phone + ', ' + openText(desk).replace(/^Open/, 'open')) + ' ' + sentence(desk.office))),
    h('p', {}, 'Your account: ', ctx.account.name, ctx.account.phone ? ' · ' + ctx.account.phone : '', ctx.account.member_since ? ' · member since ' + day(ctx.account.member_since + 'T12:00:00-08:00', {year: true, weekday: false}) : ''),
    h('h2', {id: 'privacy'}, 'Privacy policy'),
    h('p', {}, 'GateReturn uses the contact details on your account and what you write in a report only to look for your item and return it. Proof of ownership goes to the desk holding the possible match and is never shown to other travelers. Other travelers see none of your reports.'),
    h('h2', {id: 'terms'}, 'Terms of service'),
    h('p', {}, 'Filing a report is free. Desks hold found items for a limited time and release them only after confirming ownership. Shipping fees are charged when an item ships.'),
    h('h2', {id: 'credits'}, 'Photo credits'),
    credits.length ? h('ul', {class: 'credits'}, ...credits.map(row => h('li', {}, row.title, ' by ', row.author, ', ',
      link(row.license_url || row.page, {rel: 'noreferrer'}, row.license), ' (', link(row.page, {rel: 'noreferrer'}, 'source'), ')', row.changes ? '; ' + row.changes : '')))
      : h('p', {}, 'Photo credits are unavailable.'));
}
