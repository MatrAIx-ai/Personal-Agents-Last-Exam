'use strict';
// The people who comment on generated videos, by the key their comments use in dev/dataset/comments-real.cjs. Every name is
// fictional, written for Kitewatch. Each writes in a voice of their own, noted beside the name; the comments themselves are written per video.
const PEOPLE = {
  nadia: 'Nadia Ferreira', // long, careful, describes her own attempt
  owen: 'Owen Pritchard', // short and dry
  grace: 'Grace Okonkwo', // teacher; asks what to try with a class
  felix: 'Felix Brandt', // measurements and numbers, a little pedantic
  marisol: 'Marisol Vega', // enthusiastic, exclamation marks
  declan: 'Declan Moore', // retired joiner, old-trade remarks
  yuki: 'Yuki Tanabe', // precise questions about method
  henrik: 'Henrik Solberg', // lowercase, casual, no full stops at the end
  amara: 'Amara Mensah', // parent watching with kids, reports what the kids said
  lucas: 'Lucas Pereira', // gamer, slang, speedrun talk
  ruth: 'Ruth Calloway', // local historian, adds a fact of her own
  dmitri: 'Dmitri Volkov', // strategy player, numbers and builds
  sadie: 'Sadie Kincaid', // jokes
  arjun: 'Arjun Mehta', // engineer, explains why something works
  colette: 'Colette Marchand', // finishes and colour, polite
  elias: 'Elias Novak', // beginner, a little anxious, asks for help
  priyanka: 'Priyanka Rao', // science student, corrects gently
  callum: 'Callum Fraser', // hiker, mentions places walked
  ingrid: 'Ingrid Halvorsen', // carver, short practical tips
  mateo: 'Mateo Alvarez', // retro games, nostalgia
  hannah: 'Hannah Weiss', // cook, ties things back to the kitchen
  kofi: 'Kofi Asante', // turner, shares results with numbers
  rosa: 'Rosa Bianchi', // warm, thanks the creator for specific things
  wes: 'Wes Thornton', // skeptical tool buyer, prices
  leila: 'Leila Haddad', // sketch-comedy fan, quotes lines
  gus: 'Gus Lindgren', // budget restorer, flea-market finds
  tess: 'Tess Whitaker', // geography teacher, maps and places
  jonah: 'Jonah Abrams', // teenager, all lowercase, excited
  meilin: 'Mei Lin Zhou', // microscope hobbyist, asks about magnification
  ravi: 'Ravi Kulkarni', // amateur astronomer, sky notes
  nora: 'Nora Ellison', // librarian, recommends reading
  patrick: 'Patrick Mulvey', // furniture maker, frank critique
  sunita: 'Sunita Bose', // homeschooling parent
  vince: 'Vince Caruso', // contractor, job-site comparison
  agnes: 'Agnes Holm', // older viewer, memories
  theo: 'Theo Marsh', // builder in block games, layout tips
  lucia: 'Lucia Romano', // crafts with her kids, practical swaps
  ben: 'Ben Okafor', // question then answer to himself
  ivy: 'Ivy Chambers', // poetic, one line
  sam: 'Sam Delgado', // co-op gamer, plays with a sibling
  ada: 'Ada Kowalczyk', // physics teacher, small caveats
  hugo: 'Hugo Lambert', // map collector
  joanna: 'Joanna Price', // parent of twins, warm
  omar: 'Omar Farouk', // dad, short and practical
  kit: 'Kit Morales', // teenage gamer, lowercase
  // Added with the real catalogue (space, maps and kids' science viewers).
  desmond: 'Desmond Ogilvie', // retired planetarium presenter, answers questions kindly
  petra: 'Petra Novotná', // data analyst, practical answers about tools and data
  mina: 'Mina Castellanos', // museum educator, children's activities
  tomas: 'Tomás Ibarra', // high-school student, lowercase, wants to work in space
  freya: 'Freya Lindqvist', // amateur radio operator, signals and space weather
};

module.exports = {PEOPLE};
