// Patient search: find a member by member ID and date of birth, or by name and date of
// birth. There is no list of members to browse. The criteria live in the address
// (?member_id=&date_of_birth= or ?last_name=&first_name=&date_of_birth=), so a reload, back
// or a shared link shows the same result. Each member found links to their Eligibility page.
import * as ui from '../lib/ui.js';
import { mountSearch } from './search-form.js';

const KEYS = ['member_id', 'last_name', 'first_name', 'date_of_birth'];

export async function render(ctx) {
  const criteria = {};
  for (const key of KEYS) if (ctx.query.has(key)) criteria[key] = ctx.query.get(key);
  const holder = ui.h('div', { class: 'stack' });
  ctx.root.append(ui.section({
    title: 'Find a patient',
    className: 'patient-search',
    children: [
      ui.h('p', { class: 'note' }, 'Search with the date of birth and either the member ID or the name. '
        + 'For a name, give the full last name and at least the first three letters of the first name; '
        + 'accents and capital letters do not matter. Members are listed with their names as the plan registers them.'),
      holder,
    ],
  }));
  await mountSearch(holder, ctx, {
    criteria,
    onSearch: (typed) => ctx.navigate(ctx.href('patients', {}, typed)),
    memberHref: (member) => ctx.href('eligibility', { id: member.member_id }),
  });
}
