// Lantern Table brand content for the pages. The shop, its address and its people are fictional.

export const VENUE = {
  name: 'Lantern Table',
  street: '2219 SE Alder Street',
  city: 'Portland, OR 97214',
  room: 'Back room, six tables',
  hours: 'Doors open 30 minutes before each round'
};

export const DESK = 'Lantern Table desk';
export const GAME = 'Lantern Table house rules · best of three games';

// Each league's photograph (Wikimedia Commons, credits in /media/photos/credits.json), by the month of its first round;
// the eight rotate, so neighbouring leagues show different rooms and tables. It is the league's banner and also its
// picture wherever start.gg shows a tournament's or an event's picture: the league card, profile, side panel, rail,
// registration summary and the Doubles event, cropped to each slot (style.css `.photo`).
const PHOTOS = ['table-camel-up', 'hall-besancon', 'cards-dominion', 'card-and-game-day', 'table-carcassonne', 'hall-cordoba', 'tiles-players', 'hall-catan-giant'];

export function leaguePhoto(ed) {
  const d = new Date(new Date(ed.rounds[0].start).toLocaleString('en-US', {timeZone: 'America/Los_Angeles'}));
  return '/media/photos/' + PHOTOS[(d.getFullYear() * 12 + d.getMonth()) % PHOTOS.length] + '.jpg';
}
export const VENUE_PHOTO = '/media/photos/venue-club.jpg';
