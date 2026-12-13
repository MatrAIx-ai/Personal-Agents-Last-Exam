'use strict';
// Bounds of the synthetic parental-guide severities, shared by dev/build-fixtures.cjs and dev/build-dataset.cjs. The
// severities are synthetic but bounded by a title's real certificate (a series' assigned one) and its genres: each
// category lies between a floor and a cap.
// - Violence: an R-rated war or horror film rates it severe; an action, adventure, fantasy, science-fiction, crime,
//   thriller, horror, war or western title at least mild at PG and moderate from PG-13; a PG comedy, family or animated
//   title at least mild; a title of none of the violent genres at most moderate, whatever its certificate.
// - Language: an R-rated title at least moderate.
// - Sexual content: a PG-13 romance at least mild, an R-rated romance at least moderate; severe only for an R-rated romance.
// - Frightening scenes: a horror film at least mild (severe at R), a PG-13 or R war film at least moderate; moderate at PG
//   and severe only for frightening genres or war.
// - Substances: severe only for an R-rated crime thriller; a war film at most mild.
// - A family or animated title stays mild or below in sexual content and language, moderate or below in violence and
//   frightening scenes.
const ORDER = ['none', 'mild', 'moderate', 'severe'];
const VIOLENT = ['War', 'Action', 'Crime', 'Thriller', 'Horror', 'Western', 'Adventure', 'Fantasy', 'Science fiction'];
// t: a title (genres, US release certification); level: the certification step of each certificate (0 G to 3 R).
function bounds(t, LEVEL) {
  const g = new Set(t.genres), lv = t.level ?? LEVEL[t.releases.find(r => r.region === 'US').certification], kid = g.has('Family') || g.has('Animation');
  const violent = VIOLENT.some(x => g.has(x)), harsh = g.has('War') || g.has('Horror');
  const scary = ['Horror', 'Thriller', 'Mystery', 'Science fiction', 'Fantasy'].some(x => g.has(x));
  const light = (g.has('Comedy') || kid) && lv >= 1;
  const b = {
    violence: [harsh && lv === 3 ? 'severe' : violent ? ['none', 'mild', 'moderate', 'moderate'][lv] : light ? 'mild' : 'none', ['mild', 'moderate', violent ? 'severe' : 'moderate', violent ? 'severe' : 'moderate'][lv]],
    language: [['none', 'none', 'mild', 'moderate'][lv], ['mild', 'mild', 'moderate', 'severe'][lv]],
    sexual_content: [g.has('Romance') ? ['none', 'none', 'mild', 'moderate'][lv] : 'none', ['none', 'mild', g.has('Romance') ? 'moderate' : 'mild',
      g.has('Romance') ? 'severe' : ['Drama', 'Comedy', 'Crime', 'Thriller'].some(x => g.has(x)) ? 'moderate' : 'mild'][lv]],
    frightening: [g.has('Horror') ? ['mild', 'mild', 'moderate', 'severe'][lv] : g.has('War') && lv >= 2 ? 'moderate' : scary && lv >= 2 ? 'mild' : 'none',
      ['mild', scary || harsh ? 'moderate' : 'mild', scary || harsh ? 'severe' : 'moderate', scary || harsh ? 'severe' : 'moderate'][lv]],
    substances: ['none', g.has('War') ? ['none', 'mild', 'mild', 'mild'][lv] : ['none', 'mild', 'moderate', g.has('Crime') && g.has('Thriller') ? 'severe' : 'moderate'][lv]],
  };
  if (kid) for (const [c, top] of [['violence', 'moderate'], ['frightening', 'moderate'], ['sexual_content', 'mild'], ['language', 'mild']])
    if (ORDER.indexOf(b[c][1]) > ORDER.indexOf(top)) b[c][1] = top;
  for (const c of Object.keys(b)) if (ORDER.indexOf(b[c][0]) > ORDER.indexOf(b[c][1])) b[c][0] = b[c][1];
  return b;
}
module.exports = {ORDER, bounds};
