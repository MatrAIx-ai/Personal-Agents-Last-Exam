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

// Photographs (Wikimedia Commons, credits in /media/photos/credits.json) rotate by month, so neighbouring editions
// show different rooms and tables.
const BANNERS = ['table-camel-up', 'hall-besancon', 'cards-dominion', 'card-and-game-day', 'table-carcassonne', 'hall-cordoba', 'tiles-players', 'hall-catan-giant'];

// A league has no uploaded picture: its tile shows the month it is played in ("Nov").
export function leagueMark(firstRoundIso) {
  return new Date(firstRoundIso).toLocaleString('en-US', {timeZone: 'America/Los_Angeles', month: 'short'});
}
export function bannerFor(editionId, firstRoundIso) {
  const d = new Date(new Date(firstRoundIso).toLocaleString('en-US', {timeZone: 'America/Los_Angeles'}));
  return '/media/photos/' + BANNERS[(d.getFullYear() * 12 + d.getMonth()) % BANNERS.length] + '.jpg';
}
export const VENUE_PHOTO = '/media/photos/venue-club.jpg';
// The Doubles event has no picture either: its tile shows the event's first letter.
export const EVENT_MARK = 'D';
