'use strict';
// Shared helpers for dev/build-dataset.cjs: a seeded random number generator, calendar and time-zone helpers, invented
// names and the list of real league, team and player names the generator refuses.
const {zonedInstant, zonedTime, localDate, addDays, weekday, wallParts} = require('../../src/domain-utils.cjs');

// mulberry32: a small, fast, seeded generator. Every draw in the dataset comes from one of these, so a rebuild is
// byte-identical.
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: list => list[Math.floor(next() * list.length)],
    chance: p => next() < p,
    normal: (mean = 0, sd = 1) => {const u = Math.max(next(), 1e-12), v = next(); return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);},
    shuffle: list => {const out = [...list]; for (let i = out.length - 1; i > 0; i--) {const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]];} return out;},
    weighted: pairs => {const total = pairs.reduce((s, [, w]) => s + w, 0); let x = next() * total; for (const [v, w] of pairs) {x -= w; if (x < 0) return v;} return pairs.at(-1)[0];},
  };
  return r;
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
// Largest-remainder rounding: integer parts of total in proportion to weights.
function allocate(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0) || 1, raw = weights.map(w => total * w / sum), out = raw.map(Math.floor);
  let rest = total - out.reduce((s, x) => s + x, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) out[order[k][1]]++;
  return out;
}

// A local wall-clock time in a zone, written with its offset, with seconds.
const at = (date, hhmm, tz, seconds = 0) => zonedTime(zonedInstant(date, hhmm, tz) + seconds * 1000, tz);
const plus = (iso, minutes, tz) => zonedTime(Date.parse(iso) + Math.round(minutes * 60000), tz);
const two = n => String(n).padStart(2, '0');
const hhmm = minutes => two(Math.floor(minutes / 60) % 24) + ':' + two(minutes % 60);
const dates = (from, to) => {const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out;};
const WEEKDAYS = {mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday'};
const dayName = date => WEEKDAYS[weekday(date)];
// The nth weekday of a month (Thanksgiving: the fourth Thursday of November).
function nthWeekday(year, month, wd, n) {
  let d = year + '-' + two(month) + '-01', seen = 0;
  for (;; d = addDays(d, 1)) if (weekday(d) === wd && ++seen === n) return d;
}

// Given names and surnames for the generated players: real names from many origins, as a professional league draws
// them. Each is used by at most two players in the league (buildPlayers), and full names are checked against real players.
const FIRST = ['Aaron', 'Adebayo', 'Adrian', 'Ahmad', 'Alec', 'Alonzo', 'Amadou', 'Amir', 'Andre', 'Andrius', 'Arnas', 'Arturo', 'Bakari', 'Bayo',
  'Bilal', 'Blaise', 'Bogdan', 'Bojan', 'Bruno', 'Caleb', 'Cedric', 'Chidi', 'Colin', 'Corey', 'Cornell', 'Cristian', 'Damon', 'Dante', 'Darius',
  'Dayo', 'Dejan', 'Devon', 'Diego', 'Dmitri', 'Dominic', 'Duncan', 'Elijah', 'Emeka', 'Emil', 'Emilio', 'Emmanuel', 'Ethan', 'Ezequiel', 'Farid',
  'Femi', 'Finn', 'Gabriel', 'Garrett', 'Goran', 'Grant', 'Hakeem', 'Hamza', 'Haruki', 'Ian', 'Iker', 'Isaiah', 'Ivan', 'Jabari', 'Jamal', 'Jared',
  'Javier', 'Jerome', 'Joel', 'Jonah', 'Jorge', 'Julian', 'Jun', 'Kareem', 'Keith', 'Kendall', 'Kenji', 'Kenta', 'Kofi', 'Kwame', 'Kwesi', 'Lamar',
  'Lamont', 'Leon', 'Lucas', 'Luis', 'Malcolm', 'Mamadou', 'Marco', 'Marcus', 'Mario', 'Mateo', 'Matias', 'Micah', 'Mikael', 'Miles', 'Mindaugas',
  'Moses', 'Nate', 'Nemanja', 'Nikolai', 'Noah', 'Obinna', 'Omar', 'Oscar', 'Ousmane', 'Owen', 'Pablo', 'Paolo', 'Pierre', 'Rafael', 'Rashad',
  'Reggie', 'Ricardo', 'Rodrigo', 'Ruben', 'Ryan', 'Samir', 'Santiago', 'Sean', 'Sekou', 'Sergio', 'Simon', 'Stefan', 'Tadas', 'Tariq', 'Terrence',
  'Thabo', 'Theo', 'Thiago', 'Tomas', 'Trevor', 'Tyler', 'Ugo', 'Vince', 'Vuk', 'Wes', 'Xavier', 'Yaw', 'Yusuf', 'Zach', 'Zoran', 'Desmond', 'Ronan',
  'Soren', 'Idris', 'Marek', 'Niall', 'Gideon', 'Orrin', 'Tavish', 'Gunnar',
  // Added for the 390-player league (2026-12-12).
  'Abel', 'Ade', 'Aidan', 'Akim', 'Alden', 'Alois', 'Amos', 'Anatoli', 'Anwar', 'Ari', 'Armando', 'Arvid', 'Augustin', 'Barnaby', 'Basil', 'Benedikt',
  'Caius', 'Calvin', 'Cesar', 'Ciaran', 'Cosmo', 'Cyrus', 'Dalton', 'Damir', 'Davor', 'Duarte', 'Eamon', 'Edgar', 'Efrem', 'Elias', 'Enzo', 'Erlan',
  'Esteban', 'Ezio', 'Fabian', 'Faisal', 'Fintan', 'Florian', 'Gael', 'Gavril', 'Hamish', 'Harlan', 'Hector', 'Ignatius', 'Imre', 'Isak', 'Ivo',
  'Jaroslav', 'Joaquin', 'Jonas', 'Jules', 'Kaito', 'Kasimir', 'Keanu', 'Laszlo', 'Leander', 'Levente', 'Linus', 'Lorcan', 'Lucian', 'Magnus',
  'Mattias', 'Mehmet', 'Milan', 'Mirko', 'Nnamdi', 'Oisin', 'Olumide', 'Osman', 'Pavel', 'Pieter', 'Quentin', 'Radu', 'Sami', 'Santino', 'Sebastian',
  'Sergei', 'Silvio', 'Stellan', 'Sunil', 'Tadeo', 'Teodor', 'Tiberius', 'Ulrich', 'Vasco', 'Vikram', 'Wendell', 'Yuri', 'Zeno', 'Zoltan'];
const LAST = ['Adams', 'Afolabi', 'Alvarez', 'Ambrose', 'Andersen', 'Ashworth', 'Bailey', 'Banks', 'Barrett', 'Beaumont', 'Bell', 'Bennett',
  'Bianchi', 'Blackmore', 'Brooks', 'Caldwell', 'Campbell', 'Carver', 'Castillo', 'Chambers', 'Chen', 'Coleman', 'Collins', 'Cruz', 'Dawson',
  'Delgado', 'Dempsey', 'Diallo', 'Dixon', 'Douglas', 'Driscoll', 'Dubois', 'Ellis', 'Evans', 'Fairfax', 'Ferreira', 'Fischer', 'Fleming', 'Foster',
  'Gallagher', 'Garcia', 'Gibson', 'Gomez', 'Graham', 'Greene', 'Hamilton', 'Hansen', 'Hargreaves', 'Harper', 'Hayes', 'Henderson', 'Hoffman',
  'Holland', 'Horvat', 'Howard', 'Hughes', 'Ibrahim', 'Jackson', 'Jansen', 'Jenkins', 'Jensen', 'Kamara', 'Keller', 'Kelly', 'Kendrick', 'Kim',
  'Kinsella', 'Kovac', 'Kowalski', 'Lambert', 'Lancaster', 'Larsen', 'Lawson', 'Lewis', 'Lindgren', 'Lopez', 'Mahmoud', 'Mallory', 'Marshall',
  'Martin', 'Mendes', 'Mensah', 'Meyer', 'Mitchell', 'Morales', 'Morgan', 'Murphy', 'Nakamura', 'Nelson', 'Nguyen', 'Nichols', 'Novak', 'Nwankwo',
  'Okafor', 'Okoro', 'Oliveira', 'Ortiz', 'Owens', 'Palmer', 'Park', 'Patel', 'Perry', 'Petrovic', 'Phillips', 'Popescu', 'Porter', 'Price',
  'Pritchard', 'Quinn', 'Radford', 'Ramirez', 'Reed', 'Richards', 'Rivera', 'Roberts', 'Robinson', 'Rossi', 'Santos', 'Schmidt', 'Sesay', 'Shaw',
  'Silva', 'Sinclair', 'Singh', 'Sokolov', 'Spencer', 'Stewart', 'Sullivan', 'Sutton', 'Tanaka', 'Thorne', 'Torres', 'Toure', 'Traore', 'Tucker',
  'Turner', 'Vargas', 'Vega', 'Wagner', 'Wallace', 'Ward', 'Warren', 'Watson', 'Webb', 'Whitaker', 'Yilmaz', 'Zimmerman', 'Bekele', 'Haile', 'Eze',
  'Diaz', 'Moreno', 'Quispe', 'Takeda', 'Wojcik',
  // Added for the 390-player league (2026-12-12).
  'Abernathy', 'Achterberg', 'Aldana', 'Alvarenga', 'Amundsen', 'Arceneaux', 'Ashby', 'Aucoin', 'Balogun', 'Barros', 'Beaulieu', 'Bergstrom',
  'Blackwood', 'Bodnar', 'Borja', 'Bradshaw', 'Brennan', 'Brightman', 'Calloway', 'Carvalho', 'Castellanos', 'Chikwe', 'Corcoran', 'Cuthbert',
  'Dalgaard', 'Delacroix', 'Dimitrov', 'Dorsey', 'Drummond', 'Easterly', 'Echeverria', 'Egbuna', 'Ellery', 'Engstrom', 'Eriksen', 'Fairbanks',
  'Falconer', 'Fenwick', 'Figueroa', 'Fitzwilliam', 'Galloway', 'Garnier', 'Gathii', 'Gonsalves', 'Granger', 'Haldane', 'Hargrove', 'Hollister',
  'Iwasaki', 'Jablonski', 'Kaminski', 'Kavanagh', 'Kettering', 'Kowalczyk', 'Lachance', 'Langford', 'Lockridge', 'Mabry', 'Macaulay', 'Mansfield',
  'Marchetti', 'Mbeki', 'Nakagawa', 'Nyberg', 'Obiora', 'Ostrowski', 'Pacheco', 'Pendleton', 'Quarshie', 'Radcliffe', 'Rasmussen', 'Redmond',
  'Rinaldi', 'Rockwell', 'Saavedra', 'Sandoval', 'Sato', 'Sherwood', 'Sorensen', 'Stavros', 'Takahashi', 'Thornbury', 'Trevino', 'Underhill',
  'Valdivia', 'Vanterpool', 'Wakefield', 'Westbrook', 'Whitfield', 'Winslow', 'Yamamoto', 'Zielinski'];

// Real league, team and player names the generator rejects. Team nicknames are matched as words; people as full names.
const REAL_TEAMS = ['Hawks', 'Celtics', 'Nets', 'Hornets', 'Bulls', 'Cavaliers', 'Mavericks', 'Nuggets', 'Pistons', 'Warriors', 'Rockets', 'Pacers', 'Clippers',
  'Lakers', 'Grizzlies', 'Heat', 'Bucks', 'Timberwolves', 'Pelicans', 'Knicks', 'Thunder', 'Magic', '76ers', 'Suns', 'Trail Blazers', 'Kings', 'Spurs',
  'Raptors', 'Jazz', 'Wizards', 'Dream', 'Sky', 'Sun', 'Wings', 'Fever', 'Aces', 'Sparks', 'Lynx', 'Liberty', 'Mercury', 'Storm', 'Mystics', 'Valkyries',
  'Ravens', 'Falcons', 'Eagles', 'Seahawks', 'Cardinals', 'Bluejays', 'Orioles', 'Penguins', 'Ducks', 'Coyotes', 'Kraken'];
const REAL_LEAGUES = ['NBA', 'WNBA', 'NCAA', 'EuroLeague', 'G League', 'ESPN', 'NBA League Pass', 'TNT', 'Bally Sports'];
// Well-known real basketball players, kept only as the first 16 hex digits of the SHA-256 of the normalized name
// (personName below), so that no real person's name is written in the package.
const REAL_PEOPLE_SHA256 = [
  '17c40c7eb7c61bc4', '220e544c0e1716ed', '232d2c6cb0f702e0', '240a3853600268f9', '2c3481491f3795cf', '2f05e74187a95fab',
  '362deb2fd051446a', '3b202baf529106d6', '42d680cd4f3c62b8', '4605e9fd1dea9c69', '577f43d52ccc3117', '59249e5f69580e7f',
  '695bb4e61858e8ef', '6a94a28b80e340be', '6aebcc86b626593a', '72b7d530a26244ba', '74678981e89619a5', '78d6b116563ded88',
  '8254cfcf9ef604b4', '84c94c0a6a879ee4', '8e2847841220bbcd', '8f5513e5c1d26e50', '938d41c8da02c0a6', '947085b950d604db',
  'a35b62d9c51c0752', 'a82854a4b5dc8f27', 'b227392336bed0ce', 'b53a87d939b510c9', 'be195dd4a64cb831', 'be9169f9ef63b8bb',
  'bf23820d29c03413', 'c304ce4e1db8c6c2', 'c4d4f0b6da65c90d', 'c9430705fc7f0898', 'cf5ff662fff85eb6', 'd1991c3f6dd1389a',
  'd4ea02b5e2652d75', 'd55c80fa50abdbcc', 'dc4d4a4753bb9b68', 'df366cfac37844ae', 'e10a17290f74a2c9', 'f0fb7fb8c7e80c44',
  'f2c213d814247a0b', 'f2e1a88bd41f4a6b', 'f856674072fd2091', 'fa398f4dac357210'];
const personName = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const personHash = name => require('node:crypto').createHash('sha256').update(personName(name)).digest('hex').slice(0, 16);
// Real NBA players' names the invented-name lists could form (dev/import-real-names.cjs).
const REAL_PLAYER_HASHES = new Set(require('./real-player-names.json').hashes);
const isRealPerson = name => REAL_PEOPLE_SHA256.includes(personHash(name)) || REAL_PLAYER_HASHES.has(personHash(name));
function checkNames(names) {
  for (const name of names) {
    if (isRealPerson(name)) throw Error('Real person\'s name: ' + name);
    for (const t of [...REAL_TEAMS, ...REAL_LEAGUES]) if (new RegExp('\\b' + t + '\\b').test(name)) throw Error('Real team or league name in "' + name + '": ' + t);
  }
}

module.exports = {rng, clamp, allocate, at, plus, two, hhmm, dates, dayName, nthWeekday, FIRST, LAST, REAL_TEAMS, REAL_LEAGUES, REAL_PEOPLE_SHA256, REAL_PLAYER_HASHES, isRealPerson, personHash, checkNames,
  zonedInstant, zonedTime, localDate, addDays, weekday, wallParts};
