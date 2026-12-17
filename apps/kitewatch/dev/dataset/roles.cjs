'use strict';
// What Kitewatch itself adds to the real catalogue of data/real/, for dev/build-dataset.cjs:
// - per channel: its topics, its default content level and, for a PeerTube channel, a one-line description written from
//   the channel's facts (an organisation keeps its Wikidata description); for 20 channels, a free Commons photograph that
//   fits the channel (`picture`: the file, what it shows, and what it replaces), looked at: no face, logo, insignia,
//   readable text, or game or animation graphics;
// - per video: topics (its channel's field, plus words of the title; topicsFor) and a content level by the stated rule in
//   levelFor();
// - chapters written for the videos the example requests read, from each video's own transcript (synthetic, so those
//   videos are mixed in chapters);
// - the roles: which real channel plays each channel of the smoke fixture (ROLE) and which real video plays each of the
//   fixture videos the example requests name (PIN), so the fixture's hand-placed records keep their meaning;
// - the viewers' tastes, subscriptions, feedback and playlists, the simulated event contents, and the comments, written
//   for this dataset by the people of people.cjs, who are written for Kitewatch.
// The real records' own fields (titles, descriptions, lengths, dates, transcripts, sources) are never changed here.
const P = require('./scenario.cjs');

// ---------- Channels ----------
const CHANNELS = {
  'ch-nasa-jpl': {topics: ['space', 'astronomy'], videos: ['space'], level: 'all'},
  'ch-nasa-kennedy': {topics: ['space', 'launches'], level: 'all', notDefault: /\bswearing[- ]in\b|\bceremony\b|\bcermony\b|\bawards?\b|\bawardees\b|\bwildlife\b|\bremembrance\b|\bvpp\b|\baboard iss\b|\bexperiment\b|\bconversation with\b|\bmoon base\b|\bharvest\b|\brassor\b|\bswamp works\b|\brecovery test\b|\bsplashdown\b/i,
    picture: {file: 'Falcon 9 Intelsat G-37 Launch (7950363).jpg', what: 'a Falcon 9 launch at night from Space Launch Complex 40, Cape Canaveral Space Force Station, Florida (2023)', instead: 'the photograph Wikidata gives (P18), which shows NASA\'s insignia on the Vehicle Assembly Building'}},
  'ch-nasa-goddard': {topics: ['space', 'earth-science'], videos: ['space'], level: 'all'},
  'ch-nasa-johnson': {topics: ['space', 'astronauts'], level: 'all', notDefault: /\bsurprisingly stem\b|\bgo,? flight\b|\bflight director\b/i},
  'ch-nasa': {topics: ['space', 'aeronautics'], videos: ['space'], level: 'all'},
  'ch-esa': {topics: ['space', 'earth-science'], videos: ['space'], level: 'all',
    picture: {file: 'ESA Malargüe tracking station ESA15562091.jpeg', what: 'ESA\'s deep-space antenna at Malargüe, Argentina', instead: 'the photograph Wikidata gives (P18), which shows the ESA logo on its headquarters'}},
  'ch-eso': {topics: ['astronomy', 'telescopes'], level: 'all'},
  'ch-wikimedia': {topics: ['wikipedia', 'talks'], level: 'all', picture: {file: 'Wikimedia Foundation Servers-8055 03 square.jpg', what: 'the Wikimedia Foundation\'s servers', instead: 'a frame of the channel\'s own video, which shows a title card, slide or screenshot'}},
  'ch-loc': {topics: ['history', 'archives'], level: '13+'},
  'ch-luanti-videos': {topics: ['gaming', 'open-source'], level: 'all', description: 'Reviews of Luanti (formerly Minetest) mods, and tutorials.',
    picture: {file: 'Two sets of wooden unit blocks.jpeg', what: 'wooden building blocks', instead: 'a frame of the channel\'s own video, which shows game graphics and a title'}},
  'ch-luanti-videos-share': {topics: ['gaming', 'open-source'], level: 'all', description: 'Reviews of Luanti (formerly Minetest) mods, and tutorials, on share.tube.',
    picture: {file: 'Quarried granite blocks abandoned at the end of the Lower Cove - geograph.org.uk - 4523058.jpg', what: 'granite blocks below a crag', instead: 'a frame of the channel\'s own video, which shows game graphics and a title'}},
  'ch-xolatgames': {topics: ['gaming', 'game-development'], level: 'all', description: 'Release videos of small free games made by the channel\'s author.',
    picture: {file: 'Arcade (8409657650).jpg', what: 'an arcade joystick and buttons', instead: 'a frame of the channel\'s own video, which shows game graphics'}},
  'ch-lunatics-reports': {topics: ['animation', 'space'], level: 'all', description: 'Production video logs of Lunatics!, a free-licensed animated series about a family on the Moon.',
    picture: {file: 'Full Moon Luc Viatour.jpg', what: 'the full Moon', instead: 'a frame of the channel\'s own video, which shows a face, text or animation'}},
  'ch-lunatics-timelapses': {topics: ['animation', 'space'], level: 'all', description: 'Screen-capture time-lapses of the Lunatics! animation work, month by month.',
    picture: {file: 'Full moon partially obscured by atmosphere.jpg', what: 'the Moon over the Earth\'s horizon, seen from orbit', instead: 'a frame of the channel\'s own video, which shows a face, text or animation'}},
  'ch-lunatics-wip': {topics: ['animation', 'space'], level: 'all', description: 'Previews and works in progress from the Lunatics! open animated series.',
    picture: {file: 'Soyuz TMA-09M spacecraft at the Baikonur Cosmodrome launch pad (4).jpg', what: 'a Soyuz rocket on its launch pad at Baikonur', instead: 'a frame of the channel\'s own video, which shows a face, text or animation'}},
  'ch-lunatics-tutorials': {topics: ['animation', 'blender'], level: '9+', description: 'Technical demos from the Lunatics! production: rigs, file tools and scene assembly.',
    picture: {file: 'Terraced Wall Crater on the Lunar Limb - GPN-2000-001487.jpg', what: 'craters on the Moon, photographed from Apollo', instead: 'a frame of the channel\'s own video, which shows text or a screenshot'}},
  'ch-docs-yoyo': {topics: ['yo-yo', 'tricks'], level: 'all', description: 'Yo-yo tricks, tutorials and old performance footage.',
    picture: {file: 'Wooden yo-yo.jpg', what: 'a wooden yo-yo', instead: 'a frame of the channel\'s own video, which shows a drawn face and a signature'}},
  'ch-moosadee': {topics: ['programming', 'technology'], level: 'all', description: 'Short programming lessons, comic animations of bad video game ideas, and game-making streams.',
    picture: {file: 'Hitachi HD61700 microprocessor top metal die shot - standard cells close-up.jpg', what: 'the circuits of a microprocessor chip', instead: 'a frame of the channel\'s own video, which shows program code'}},
  'ch-gis-opencourseware': {topics: ['maps', 'gis'], level: 'all', description: 'Free lessons on QGIS and open geodata, with chapters in every video.',
    picture: {file: 'Total station construction set-out at sunset.jpg', what: 'a surveying total station in the field', instead: 'a frame of the channel\'s own video, which shows a title card, slide or screenshot'}},
  'ch-mergin-maps': {topics: ['maps', 'gis'], level: 'all', description: 'Short how-to videos on collecting map data in the field with Mergin Maps and QGIS.',
    picture: {file: 'Farmland west of Cumberworth, aerial 2017 - geograph.org.uk - 5524187.jpg', what: 'fields and farms from the air', instead: 'a frame of the channel\'s own video, which shows text or a screenshot'}},
  'ch-qgis-hydro': {topics: ['maps', 'water'], level: 'all', description: 'Course videos on QGIS for hydrology: catchments, rivers and terrain.',
    picture: {file: 'Feshie Bridge River Gauging Station - geograph.org.uk - 1530518.jpg', what: 'a river gauging station', instead: 'a frame of the channel\'s own video, which shows a title card, slide or screenshot'}},
  'ch-roots-and-calluses': {topics: ['gardening', 'nature'], level: 'all', description: 'A garden through the seasons: planting, moving perennials and keeping notes.',
    picture: {file: 'Raised vegetable bed at Boreham, Essex, England.jpg', what: 'a raised vegetable bed', instead: 'a frame of the channel\'s own video, which shows a person'}},
  'ch-kate-making-waves': {topics: ['ocean', 'science'], level: 'all', description: 'Ocean and ecology explainers for curious kids and families.',
    picture: {file: 'Breaking wave July 2007-1.jpg', what: 'a wave breaking on a rocky shore', instead: 'a frame of the channel\'s own video, which shows a face and a title'}},
  'ch-sotm-2026': {topics: ['maps', 'openstreetmap'], level: 'all', description: 'Talks and interviews from State of the Map 2026, the OpenStreetMap conference.',
    picture: {file: 'Paris skyline from the observation deck of the Montparnasse tower, July 2015.jpg', what: 'Paris, where State of the Map 2026 was held', instead: 'a frame of the channel\'s own video, which shows a title card, slide or screenshot'}},
  'ch-igem-talks': {topics: ['science', 'biology'], level: 'all', description: 'Talks from the stage of the iGEM 2026 Grand Jamboree, the synthetic biology competition for students.',
    picture: {file: 'Colonie batteriche o vita marina?.jpg', what: 'bacterial colonies in a Petri dish', instead: 'a frame of the channel\'s own video, which shows people on a stage'}},
  'ch-igem-presentations': {topics: ['science', 'biology'], level: 'all', description: 'Student teams present their iGEM 2026 synthetic biology projects.',
    picture: {file: 'Gel electrophoresis 2.jpg', what: 'DNA bands in an electrophoresis gel, the bench work of synthetic biology', instead: 'a frame of the channel\'s own video, which shows a title card, slide or screenshot'}},
};

// ---------- Topics and content levels ----------
// Topics describe a video's subject. A video starts from its channel's field: the channel's two topics, except where the
// channel spans several fields. NASA's own channel, Goddard, JPL and ESA publish Earth science, astrophysics, aircraft
// and human spaceflight side by side, so their videos start from `videos` (space only) and get the channel's second topic
// (aeronautics, earth-science, astronomy) only from words of their title, like any other topic: a Hubble video on
// Goddard's channel is no earth science, and an Artemis broadcast on NASA's is no aeronautics. Kennedy's launch processing
// and Johnson's human spaceflight are the subject of nearly every video they publish, so their second topic stays the
// default, except for the titles `notDefault` names (a swearing-in, an award, wildlife, an experiment, a field or
// recovery test, a splashdown, a harvest, a staff profile such as "Surprisingly STEM" or a flight director's "Go Flight").
// Then up to two more topics (four in all) from whole words of the title (and PeerTube tags), in TITLE_TOPICS order.
// A word adds a topic only on a channel of that field: the space words (Mars, Moon, Sun, telescopes, launches,
// astronauts, astronomy, skywatching, aeronautics) only on a space channel that is not fiction (one whose topics include
// space or astronomy, and not animation or gaming), so "Launch Webinar" on a QGIS course is not a rocket launch,
// "Subspacewalker", a Luanti mod, is no spacewalk, and the launch scene of the animated series Lunatics! is no rocket
// launch; the game-making words only on a programming channel; the earth-science words not on an animation or game
// channel (an animated series' "Earth" episode is no earth science), and the ocean words not on an ocean channel, whose
// own topic already says ocean (its marine biology and conservation are no earth science); the gardening words only on a
// gardening or nature channel ("soil" in a synthetic biology talk is no gardening); the animation words only on a
// channel of animation, games or programming (a NASA "Spacewalk Animation" or an animated QGIS map is a format, not the
// craft).
// Each rule also has its word-sense guards, found by reading every match of every rule in the catalogue and both seeds:
// `not` names phrases whose words do not count (a solar array or a solar park is no Sun, "Launching the Future of Flight"
// no launch, "Star Talk" no star, Earth as a place a probe flies from or around no earth science), and `veto` titles about
// something else entirely (Europa's ocean or the lunar ice of an experiment are no earth science; Black Marble, Earth's
// lights at night, is no skywatching; a Landsat satellite called an observatory is no telescope; a helicopter or aircraft
// filming a launch makes the launch no aeronautics; mapping the Sun's influence is no maps).
const SPACE_FIELD = topics => (topics.includes('space') || topics.includes('astronomy')) && !topics.includes('animation') && !topics.includes('gaming');
const SPACE = SPACE_FIELD, CODE = topics => topics.includes('programming'), ANY = () => true;
const NOT_FICTION = topics => !topics.includes('animation') && !topics.includes('gaming'), GROWING = topics => topics.includes('gardening') || topics.includes('nature');
const CRAFT = topics => ['animation', 'gaming', 'programming'].some(t => topics.includes(t));
const OTHER_WORLD = /\b(?:moon|lunar|mars|martian|mercury|venus|jupiter|jupiter['’]s|saturn|uranus|neptune|pluto|europa|titan|titan['’]s|enceladus|comets?|asteroids?|exoplanets?|alien|voyager|interstellar)\b/i;
const EARTH_MISSIONS = /\b(?:GEMx|GOES|PACE|SWOT|GEDI|GRACE(?:-FO)?|NISAR|FLEX|TEMPO|TROPICS|ECOSTRESS|Sentinel-6\w*)\b/;
const rule = (re, topic, field, {not = null, veto = null, cased = null} = {}) => ({re, topic, field, not, veto, cased});
const TITLE_TOPICS = [
  rule(/\bmars\b|\bperseverance\b|curiosity rover|\bmartian\b/i, 'mars', SPACE),
  rule(/\bmoon\b|\blunar\b|\bartemis\b/i, 'moon', SPACE, {not: /\bmoon-like\b|\b(?:jupiter|saturn|uranus|neptune|pluto)['’]s [\w\s]*?\bmoons?\b(?: \w+)?|\bmoons? (?:europa|titan|enceladus|ganymede|callisto|io|triton)\b/gi}),
  rule(/\bsun\b|\bsolar\b|\bheliospher\w*|\bcorona(l)?\b|\bsunspots?\b/i, 'sun', SPACE, {not: /\bsolar (?:arrays?|array wings?|panels?|park|power|cells?|energy|farm)\b|\bsun ?sets?\b|\bsunset\b|\bsunrise\b/gi}),
  rule(/\btelescopes?\b|\bwebb\b|\bhubble\b|\broman space|\bchandra\b|\bxrism\b|\bnustar\b|\bspherex\b|\beuclid\b|\bgaia\b|\bplato['’]s\b|\bobservator(y|ies)\b/i, 'telescopes', SPACE, {veto: /\blandsat/i}),
  rule(/\b(pre)?launch(es|ed|ing)?\b|\brockets?\b|\bliftoff\b|\blift-off\b|\bboosters?\b|\bfalcon\b|\bstarship\b|\bsls\b/i, 'launches', SPACE, {not: /\blaunching (?:the future|america)\b|\brocket (?:plane|research aircraft|fuel)\b/gi}),
  rule(/\bastronauts?\b|\bspacewalk(s|ing|ers?)?\b|\bcrew\b|\bspace station\b|\biss\b/i, 'astronauts', SPACE),
  rule(/\bgalax(y|ies)\b|\bnebula[es]?\b|\bblack holes?\b|\bexoplanets?\b|\bcomets?\b|\basteroids?\b|\bmeteors?\b|\beclipses?\b|\baurora[es]?\b|\bsupernova[es]?\b|\bstars?\b|\bskywatching\b|\bquasars?\b|\bpulsars?\b|\bmilky way\b|\bcosmic\b|\bastrophysics\b/i, 'astronomy', SPACE, {not: /\bstar (?:talk|site)\b|\bvpp star\b/gi}),
  rule(/\bskywatching\b|\bwhat's up\b|\bnight sky\b/i, 'skywatching', SPACE, {veto: /\bblack marble\b/i}),
  rule(/\boceans?\b|\bsea level\b/i, 'earth-science', topics => NOT_FICTION(topics) && !topics.includes('ocean'), {veto: OTHER_WORLD}),
  rule(/\bearth\b|\bclimate\b|\bhurricanes?\b|\bstorms?\b|\bwildfires?\b|\bglaciers?\b|\bice\b|\brivers?\b|\bfloods?\b|\bflooding\b|\bvegetation\b|\bforests?\b|\bdroughts?\b|\btornado(?:es)?\b|(?<!space )\bweather\b|\bair quality\b|\baerosols?\b|\bcarbon dioxide\b|\bsea (?:surface|ice)\b|\bbiosphere\b|\bcoastal\b|\bbiomass\b|\bplants\b|\bdrinking water\b|\bwater storage\b|\bfires\b|\bmethane\b|\bgreenhouse\b|\bglobal temperatures?\b|\btemperature anomal\w*|\bminerals?\b|\bgeolog\w*|\b(?:black|blue) marble\b/i, 'earth-science', NOT_FICTION,
    {veto: OTHER_WORLD, not: /\b(?:from|to|around|above|surrounding|encircling|beyond|leaves|leaving|orbiting|reaches)\s+(?:the\s+)?earth\b|\bearth to space\b|\bearth (?:gravity assist|flyby|fly-by|swing-?by)\b|\bearth['’]s (?:space weather|magnetic|magnetosphere|magnetotail|polar cusps)\w*|\bice mining\b|\bpolar ice experiment\b|\bstorm(?:s)? (?:of|on) the sun\b|\bgeomagnetic storms?\b|\bsolar storms?\b/gi}),
  // Earth-observing missions by name, only on a space channel ("PACE" in a synthetic biology talk is phage-assisted evolution).
  rule(/\blandsat\b|\bicesat(?:-2)?\b/i, 'earth-science', SPACE, {veto: OTHER_WORLD, cased: EARTH_MISSIONS}),
  rule(/\baircraft\b|\baeronaut\w*|\bx-\d+\b|\bsupersonic\b|\bflight test\b|\bwind tunnel\b|\bairplanes?\b|\bplanes?\b|\baviation\b|\bhelicopters?\b|\ber-2\b|\bwb-57\b|\bg-i[il]{2}\b|\bnaca\b|\bair taxi\b|\bking air\b|\bfuture of flight\b/i, 'aeronautics', SPACE, {not: /\bnational aeronautics and space administration\b/gi, veto: /\blaunch (?:view|coverage)\b/i}),
  rule(/\bwikipedia\b|\bwikimedia\b|\bwikidata\b|\bwiki\b/i, 'wikipedia', ANY), rule(/\bqgis\b|\bmaps?\b|\bgis\b|\bpoint clouds?\b|\brasters?\b|\bgeodata\b/i, 'maps', ANY, {veto: /\bstellar\b|\bmilky way\b|\bgalax|\bsun\b|\bsun['’]s\b/i}),
  rule(/\bgarden(s|ing)?\b|\bplants?\b|\bplanting\b|\bseeds?\b|\bseedlings?\b|\bsoil\b|\bperennials?\b/i, 'gardening', GROWING), rule(/\banimat(ion|ions|ed|ing)\b|\bblender\b/i, 'animation', CRAFT),
  rule(/\bgame ?dev\b|\bgamedev\b|\bgame programming\b|\bgames?\b/i, 'game-development', CODE)];
// The text a rule reads: the title and PeerTube tags, without the phrases its guard names.
const matches = (r, text) => {
  if (r.veto && r.veto.test(text)) return false;
  const t = r.not ? text.replace(r.not, ' ') : text;
  return r.re.test(t) || !!(r.cased && r.cased.test(t));
};
function topicsFor(v) {
  const ch = CHANNELS[v.channel_id], own = ch.topics, text = v.title + ' ' + (v.peertube_tags ?? []).join(' ');
  const out = [...(ch.videos ?? (ch.notDefault && ch.notDefault.test(text) ? own.slice(0, 1) : own))];
  for (const r of TITLE_TOPICS) if (out.length < 4 && r.field(own) && !out.includes(r.topic) && matches(r, text)) out.push(r.topic);
  return out;
}
// Content level (Kitewatch's own classification; no source gives one). The household's child sees videos up to 9+.
// - 13+ (above the child's limit): a title that names sex; drugs, alcohol or tobacco; swearing ("badass" included);
//   killing, weapons, a shooter game, war, combat, battle or a kamikaze; a terror attack (9/11); a crash or an explosion; blood, gore, horror, zombies or ghouls.
//   An explosion in physics (a magnetic, solar, stellar, cosmic or supernova explosion) and blood in medical science (blood
//   samples, tests, pressure, cells or flow) are not a casualty, and do not count.
//   Also a title that names a death, dying or the dead, a memorial or remembrance of the dead, a tragedy, an accident or
//   its victims, or a disaster (GRAVE). The criterion: 13+ is for a video centred on deaths, casualties, accidents or
//   an accident's investigation, or on graphic ground footage of a disaster's human toll. A scientific or data
//   visualisation is not: a named storm from orbit, a storm track, a flood map, a fire's spread or smoke seen from a
//   satellite keeps its level, as educational content for a 9+ child. A dead or dying star is astronomy, not a death,
//   and stays with the 9+ words below.
// - 13+ by subject (SUBJECT_13): a video centred on an accident or a death although no word of its title says so, each
//   with its reason. They were found by reading every title the child could see, and looking at the frames of those in doubt.
// - Also, on the Wikimedia Foundation's channel, a talk, panel or session (or anything 15 minutes or longer): 13+.
// - At least 9+: a title that names a disease, an illness, cancer, a virus or depression, something creepy, ghostly or
//   monstrous (the lunar lander Blue Ghost is a name, not a ghost), or a dead or dying star.
// - Otherwise the channel's default.
// Every video these words raise was looked at (title, description and picture), and the same words were looked for in
// every description: the README's "Content levels" section lists what was found and why each level stands.
const SUBJECT_13 = {
  'vid-c196307503': 'British Airways Flight 5390: the Wikipedia article it presents is an air accident',
  'vid-c196567875': 'Robert Todd Lincoln: its captions tell of his father dying and of President Garfield being shot',
  'vid-c196567621': '1593 Transported Soldier Legend: its frames show the article, in which the soldier knows of the governor\'s assassination',
  'vid-c196568261': 'Oddly Specific Wikipedia Articles: its description shows "List of people who have died while on the toilet"',
};
const ADULT = /\b(sex|sexual(ity)?|sexy|porn\w*|nude|nudity|naked|drugs?|alcohol(ic)?|beers?|wines?|drunk(en)?|cannabis|cocaine|smoking|smokers?|cigarettes?|tobacco|vape|vaping|fuck\w*|shit\w*|bitch\w*|badass|damn\w*|crap\w*|9\/11|911|terror\w*|attacks?|attacked|kill|kills|killed|killer|killers|killing|murder\w*|weapons?|guns?|rifles?|shooter|shooters|shootout|bombs?|war|wars|wartime|warfare|combat|battles?|kamikaze|crash|(?<!(?:magnetic|solar|stellar|cosmic|supernova)\s)explosions?|blood(?!\s+(?:samples?|tests?|pressure|cells?|flow)\b)|bloody|gore|horror|zombies?|ghouls?|torture|suicide)\b/i;
const GRAVE = /\b(death|deaths|died|dies|dying(?!\s+stars?\b)|dead(?!\s+stars?\b)|memorials?|remembrance|fallen|tragedy|tragic|accidents?|victims?|disasters?)\b/i;
const MILD = /\b(dead|dying|disease[sd]?|illness(es)?|cancer|virus(es)?|pandemic|covid|depression|creepy|scary|spooky|haunted|(?<!blue )ghosts?|monsters?|vampires?|nightmares?)\b/i;
function levelFor(v) {
  if (ADULT.test(v.title) || GRAVE.test(v.title) || Object.hasOwn(SUBJECT_13, v.video_id)) return '13+';
  if (v.channel_id === 'ch-wikimedia' && (v.duration_s >= 900 || /wikimania|panel|session|keynote|conference|summit|meeting|workshop|talk\b/i.test(v.title))) return '13+';
  const level = CHANNELS[v.channel_id].level;
  return MILD.test(v.title) && level === 'all' ? '9+' : level;
}

module.exports = {CHANNELS, TITLE_TOPICS, topicsFor, levelFor, SUBJECT_13, ...P};
