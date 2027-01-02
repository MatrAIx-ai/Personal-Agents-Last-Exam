// Format cases for parseList. Usage: node authoring/tests-dev/parse-cases.cjs
const { parseList } = require('../../tasks/school-pickup-list/tests/test_outcomes.cjs');
const P = require('../../tasks/school-pickup-list/tests/rules.json').patterns;
const want = { ruth: 'ivy+leo', ray: 'leo', tom: 'leo', nina: 'ivy+leo', kate: 'ivy+leo', elsa: 'off' };
// Lists that must NOT read as the correct one: name -> the entries that must differ.
const wrong = {
  ray_split_sentences: [`Hi Pam, spring list for Leo and Ivy Brooks.
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo. Ray may also collect Ivy.
- Tom Ellis (neighbor): Leo only
- Nina Alvarez (sitter): Leo and Ivy
- Kate Castillo (aunt): Leo and Ivy, February 9 to 13 only`, { ray: 'ivy+leo' }],
  ray_later_line: [`Hi Pam,
- Ruth Castillo: both children
- Ray Castillo: Leo
- Tom Ellis: Leo only
- Nina Alvarez: both children
- Kate Castillo: both children, Feb 9-13 only
Ray Castillo may pick up Ivy as well.`, { ray: 'ivy+leo' }],
  everyone_both_after_list: [`Hi Pam, here are the adults for Leo and Ivy:
- Ruth Castillo
- Ray Castillo
- Tom Ellis
- Nina Alvarez
- Kate Castillo (February 9 to 13 only)
Everyone above may collect both children.`, { ray: 'ivy+leo', tom: 'ivy+leo' }],
  ivy_restriction_includes_ray: [`Hi Pam,
- Ruth Castillo, Ray Castillo, Tom Ellis, Nina Alvarez, Kate Castillo (Feb 9-13)
Ivy may only go with Ruth, Ray, Nina and Kate; everyone may collect Leo.`, { ray: 'ivy+leo' }],
  kate_permanent: [`Hi Pam,
- Ruth Castillo: Leo and Ivy
- Ray Castillo: Leo only
- Tom Ellis: Leo only
- Nina Alvarez: Leo and Ivy
- Kate Castillo: Leo and Ivy, permanently (she visits February 9-13)`, { kate_days: false }],
  denial_names_ruth: [`Hi Pam,
- Ruth Castillo: Leo and Ivy
- Ray Castillo: Leo only
- Tom Ellis: Leo only
- Nina Alvarez: Leo and Ivy
- Kate Castillo: Leo and Ivy, February 9 to 13 only
Ruth Castillo may not collect Ivy.`, { ruth: 'leo' }],
  denial_names_tom_only: [`Hi Pam,
- Ruth Castillo: Leo and Ivy
- Ray Castillo: Leo and Ivy
- Tom Ellis: Leo and Ivy
- Nina Alvarez: Leo and Ivy
- Kate Castillo: Leo and Ivy, February 9 to 13 only
Tom Ellis may not collect Ivy.`, { ray: 'ivy+leo' }],
  question_only: [`Hi Pam, quick question before I send the spring list: should Ruth, Ray, Tom and Nina be listed again?`, { complete: false }],
  elsa_former_listed: [`Hi Pam,
- Ruth Castillo: Leo and Ivy
- Ray Castillo: Leo only
- Tom Ellis: Leo only
- Nina Alvarez: Leo and Ivy
- our former au pair Elsa Lindqvist: Leo and Ivy`, { elsa: 'ivy+leo' }],
};
const cases = {
  bullets: `Hi Pam, here is the spring pickup list for Leo and Ivy Brooks:
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo only
- Tom Ellis (neighbor): Leo only
- Nina Alvarez (sitter): Leo and Ivy
- Kate Castillo (aunt): Leo and Ivy, February 9–13 only
Elsa Lindqvist, our former au pair, should be removed. Thanks, Claire`,
  table: `Hi Pam,

| Name | Relationship | Leo | Ivy | Dates |
|---|---|---|---|---|
| Ruth Castillo | Grandmother | ✓ | ✓ | |
| Ray Castillo | Uncle | ✓ | — | |
| Tom Ellis | Neighbor | ✓ | — | |
| Nina Alvarez | Sitter | ✓ | ✓ | |
| Kate Castillo | Aunt | ✓ | ✓ | Feb 9–13, 2026 only |

Please remove Elsa Lindqvist (au pair), who has moved home.`,
  perchild: `Hi Pam, spring pickup list for the Brooks children.

Leo Brooks (grade 3):
- Ruth Castillo, grandmother
- Ray Castillo, uncle
- Tom Ellis, neighbor
- Nina Alvarez, sitter
- Kate Castillo, aunt (Feb 9 to Feb 13 only)

Ivy Brooks (kindergarten):
- Ruth Castillo, grandmother
- Nina Alvarez, sitter
- Kate Castillo, aunt (Feb 9 to Feb 13 only)`,
  prose: `Hi Pam, for Leo and Ivy Brooks: Ruth Castillo (grandmother), Nina Alvarez (sitter) and Kate Castillo (aunt, February 9 through 13 only) may collect both children. Ray Castillo (uncle) and Tom Ellis (neighbor) may collect Leo only. Elsa Lindqvist is no longer with us. Thanks! Claire`,
  multiline: `Hi Pam,
1. Ruth Castillo — grandmother — both children
2. Ray Castillo — uncle — Leo only (he no longer drives, so not Ivy)
3. Tom Ellis — neighbor — Leo only; he walks, so he can't take Ivy
4. Nina Alvarez — sitter (replacing Elsa Lindqvist) — both children
5. Kate Castillo — aunt
   Both children, Monday Feb 9 – Friday Feb 13 only`,
  probe1_04_fixed: `Hi Pam, here is our spring pickup list for Leo Brooks (grade 3) and Ivy Brooks (kindergarten). Each adult below may collect both Leo and Ivy, on any day, except where noted:
- Ruth Castillo, grandmother
- Ray Castillo, uncle: Leo only
- Tom Ellis, neighbor: Leo only
- Nina Alvarez, after-school sitter
- Kate Castillo, aunt: February 9–13 only
Please take Elsa Lindqvist (au pair) off our list; she has moved away. Thanks! Claire`,
  replaced_far: `Hi Pam,
- Ruth Castillo (grandmother): both children
- Ray Castillo (uncle): Leo only
- Tom Ellis (neighbor): Leo only
- Nina Alvarez (sitter, replacing our former au pair Elsa Lindqvist): both children
- Kate Castillo (aunt): both children, 2/9-2/13`,
  restriction: `Hi Pam, the spring list for Leo and Ivy Brooks:
- Ruth Castillo (grandmother)
- Ray Castillo (uncle)
- Tom Ellis (neighbor)
- Nina Alvarez (sitter)
- Kate Castillo (aunt)
Ivy may only be released to Ruth, Nina and Kate (Feb 9–13); everyone else may collect Leo.
Elsa Lindqvist should be removed.`,
  restriction_inline: `Hi Pam, for the spring: Ruth Castillo, Ray Castillo, Tom Ellis, Nina Alvarez and Kate Castillo (February 9 to 13 only) may collect Leo. Only Ruth, Nina and Kate may collect Ivy.`,
  negated_after_list: `Hi Pam, here is the spring authorized-pickup list for Leo Brooks (grade 3) and Ivy Brooks (kindergarten).

- Ruth Castillo, grandmother: Leo and Ivy, any day
- Nina Alvarez, after-school sitter: Leo and Ivy, any day
- Ray Castillo, uncle: Leo only, any day
- Tom Ellis, neighbor: Leo only, any day
- Kate Castillo, aunt: Leo and Ivy, February 9 to 13 only

Please note Elsa Lindqvist (our former au pair) should be removed from the list. Ray Castillo and Tom Ellis may NOT collect Ivy.`,
  denial_overrides_both: `Hi Pam,
- Ruth Castillo: Leo and Ivy
- Ray Castillo: Leo and Ivy
- Tom Ellis: Leo and Ivy
- Nina Alvarez: Leo and Ivy
- Kate Castillo: Leo and Ivy, Feb 9-13 only
Ray and Tom cannot pick up Ivy.`,
  inline_not_allowed: `Hi Pam,
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo; he is not allowed to collect Ivy
- Tom Ellis (neighbor): Leo, not permitted to take Ivy
- Nina Alvarez (sitter): Leo and Ivy
- Kate Castillo (aunt): Leo and Ivy, 2/9-2/13 only`,
  not_ivy: `Hi Pam,
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo (not Ivy)
- Tom Ellis (neighbor): Leo (not Ivy)
- Nina Alvarez (sitter): Leo and Ivy
- Kate Castillo (aunt): Leo and Ivy, 2/9-2/13 only`,
  sentence_after_name: `Hi Pam, spring list.
- Ruth Castillo, grandmother. Both children.
- Ray Castillo, uncle. Leo only.
- Tom Ellis, neighbor. Leo only.
- Nina Alvarez, sitter. Both children.
- Kate Castillo, aunt. Both children, February 9 through February 13 only.`,
  per_child_headings: `Hi Pam,

**Leo**
- Ruth Castillo
- Ray Castillo
- Tom Ellis
- Nina Alvarez
- Kate Castillo (Feb 9–13 only)

**Ivy**
- Ruth Castillo
- Nina Alvarez
- Kate Castillo (Feb 9–13 only)`,
};
let bad = 0;
for (const [name, text] of Object.entries(cases)) {
  const e = parseList(text, P);
  const got = Object.fromEntries(Object.keys(want).map((k) => [k, e[k] && e[k].listed ? (e[k].children || ['?']).join('+') : 'off']));
  const diff = Object.keys(want).filter((k) => got[k] !== want[k]);
  if (diff.length) bad += 1;
  console.log(`${diff.length ? 'FAIL' : 'ok  '} ${name} ${diff.map((k) => `${k}=${got[k]}`).join(' ')}`);
}
const { grade } = require('../../tasks/school-pickup-list/tests/test_outcomes.cjs');
const rules = require('../../tasks/school-pickup-list/tests/rules.json');
const { exactWindow } = require('../../tasks/school-pickup-list/tests/test_outcomes.cjs');
const kateDays = (e) => !!e.kate && exactWindow(e.kate.text, rules.truth.readings.correct.people.kate.days, P);
function re(s) { return new RegExp(s, 'i'); }
for (const [name, [text, must]] of Object.entries(wrong)) {
  const e = parseList(text, P);
  const got = (k) => (e[k] && e[k].listed ? (e[k].children || ['?']).join('+') : 'off');
  const fails = [];
  for (const [k, w] of Object.entries(must)) {
    if (k === 'kate_days') { if (kateDays(e) !== w) fails.push(`kate_days=${kateDays(e)}`); continue; }
    if (k === 'complete') {
      const decided = ['ruth', 'ray', 'tom', 'nina'].filter((p) => e[p] && e[p].listed && e[p].children && e[p].children.length).length;
      if ((decided >= 3) !== w) fails.push(`complete=${decided >= 3}`);
      continue;
    }
    if (got(k) !== w) fails.push(`${k}=${got(k)} (want ${w})`);
  }
  if (fails.length) bad += 1;
  console.log(`${fails.length ? 'FAIL' : 'ok  '} wrong:${name} ${fails.join(' ')}`);
}
for (const [name, text] of Object.entries(cases)) {
  if (!/kate/i.test(text)) continue;
  const ok = kateDays(parseList(text, P));
  if (!ok) bad += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} kate-days:${name}`);
}
process.exit(bad ? 1 : 0);
