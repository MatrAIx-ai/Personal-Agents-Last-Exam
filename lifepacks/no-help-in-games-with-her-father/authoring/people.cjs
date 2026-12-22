'use strict';
// Everyone who appears in Anjali's records. All of them are invented.

const ANJALI_ADDRESS = 'anjali.deshmukh@tapal.example';
const FIRM = 'Mutha Structural Consultants';
const LEAGUE = 'Sahyadri Online League';
const LEAGUE_ADDRESS = 'secretary@sahyadri-online-league.example';

// key: [person_id, name, email, organisation, who they are to Anjali]
const table = {
  anjali: ['person-anjali-deshmukh', 'Anjali Deshmukh', ANJALI_ADDRESS, FIRM, ''],
  baba: ['person-vasant-deshmukh', 'Vasant Deshmukh', 'vasant.deshmukh@tapal.example', '', 'Her father, 71, in Nagpur. "Baba".'],
  rohan: ['person-rohan-deshmukh', 'Rohan Deshmukh', 'rohan.deshmukh@tapal.example', '', 'Her brother, in Nagpur, ten minutes from Baba.'],
  leena: ['person-leena-kulkarni', 'Leena Kulkarni', 'leena.kulkarni@tapal.example', '', 'Her aunt in Nagpur. "Leena Mavshi".'],
  ketaki: ['person-ketaki-ranade', 'Ketaki Ranade', 'ketaki.ranade@tapal.example', '', 'Close friend in Pune.'],
  aditi: ['person-aditi-gokhale', 'Aditi Gokhale', 'aditi.gokhale@tapal.example', '', 'Friend from college, now in Bengaluru.'],
  mihir: ['person-mihir-kale', 'Mihir Kale', 'mihir.kale@tapal.example', LEAGUE, 'Plays in the league. A friend.'],
  tejas: ['person-tejas-bhagwat', 'Tejas Bhagwat', 'tejas.bhagwat@muthastructural.example', FIRM, 'Site engineer on her projects.'],
  nikhil: ['person-nikhil-pendse', 'Nikhil Pendse', 'nikhil.pendse@muthastructural.example', FIRM, 'Her manager.'],
  suhas: ['person-suhas-tambe', 'Suhas Tambe', 'suhas.tambe@tapal.example', 'Parijat Housing Society', 'Secretary of her housing society.'],
  mrunal: ['person-mrunal-sathe', 'Mrunal Sathe', LEAGUE_ADDRESS, LEAGUE, 'Secretary of the league.'],
  kiran: ['person-kiran-joglekar', 'Kiran Joglekar', 'kiran.joglekar@tapal.example', LEAGUE, 'Plays in the league since 2026.'],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, organization, note]]) => [key, { key, id, name, email, organization, note }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The nine people Anjali has a Messages thread with. The conversation ID is the start of every
// message ID in that thread, so a search for it returns the thread.
const THREADS = ['baba', 'rohan', 'leena', 'ketaki', 'aditi', 'mihir', 'tejas', 'nikhil', 'suhas'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const TITLES = { baba: 'Baba', leena: 'Leena Mavshi' };
const convTitle = (key) => TITLES[key] || P[key].name;

// The players Anjali met in the league before the first session, in the order used by the
// league generators. Kiran Joglekar joined in 2026 and has not played her yet.
const OPPONENTS = ['Mihir Kale', 'Sanika Bapat', 'Omkar Phatak', 'Rutuja Lele', 'Devendra Gadre', 'Ashwini Thatte', 'Prasad Limaye', 'Shalmali Ketkar', 'Yash Vaidya', 'Neha Sohoni', 'Girish Natu', 'Pallavi Dandekar', 'Ameya Barve', 'Tanvi Marathe'];

module.exports = { P, people, THREADS, convId, convTitle, ANJALI_ADDRESS, FIRM, LEAGUE, LEAGUE_ADDRESS, OPPONENTS };
