// Outage center: the account's outage information, a map of the service area, and reporting an outage.
import {el, svg, data, write, money, day, date, when, localDay, cap, plural, SERVICE, address, street, currentAlerts, chip, arrow, button, field, input, select, img, draft} from './core.js';
import {params, flash, run, crumbs, go} from './shell.js';

const wide = (...c) => el('div', {class: 'hg-wrap wide hg-page'}, ...c.flat());
const livePlaces = () => [...new Set(data.services.filter(s => ['active', 'pending_stop'].includes(s.status)).map(s => s.premise_id))];
const hours = o => { const s = o.versions[0], r = o.versions.find(v => v.status === 'restored'); return r ? (Date.parse(r.at) - Date.parse(s.at)) / 3600e3 : null; };
const duration = h => (h == null ? 'ongoing' : h < 1 ? `${Math.round(h * 60)} min` : `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`);

// A schematic map of the service area drawn from the territory's addresses: one district per area, its streets,
// the account's addresses as pins, and districts with a current outage shaded.
function areaMap() {
  const byArea = {};
  for (const p of data.territory) (byArea[p.area_id] = byArea[p.area_id] || []).push(p);
  const areas = Object.keys(byArea).sort(), mine = new Set(data.places.map(p => p.premise_id));
  const down = new Set(data.outages.filter(o => o.status !== 'restored').map(o => (data.territory.find(p => p.premise_id === o.premise_id) || {}).area_id));
  const W = 520, H = 300, cols = 2, cw = W / cols, ch = H / Math.ceil(areas.length / cols || 1);
  const g = [];
  areas.forEach((id, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch, ps = byArea[id], name = String(ps[0].area_name || '').trim() || id.replace(/^ar-/, '').replace(/^./, c => c.toUpperCase());
    g.push(svg('rect', {x: x + 6, y: y + 6, width: cw - 12, height: ch - 12, rx: 10, class: 'hg-map-area' + (down.has(id) ? ' down' : '')}));
    const streets = [...new Set(ps.map(p => p.address.split(',')[0].replace(/^\d+\s+/, '')))];
    streets.forEach((s, k) => {
      const horizontal = k % 2 === 0, off = 34 + Math.floor(k / 2) * 46;
      const line = horizontal ? {x1: x + 16, y1: y + off, x2: x + cw - 16, y2: y + off} : {x1: x + 40 + Math.floor(k / 2) * 120, y1: y + 18, x2: x + 40 + Math.floor(k / 2) * 120, y2: y + ch - 18};
      g.push(svg('line', {...line, class: 'hg-map-street'}), svg('text', {x: horizontal ? x + cw - 20 : line.x1 + 6, y: horizontal ? line.y1 - 6 : y + ch - 24, 'text-anchor': horizontal ? 'end' : 'start', class: 'hg-map-label'}, s));
      ps.filter(p => p.address.includes(s)).forEach((p, n) => {
        const t = 0.2 + 0.55 * ((n + 1) / (ps.length + 1)), px = horizontal ? line.x1 + (line.x2 - line.x1) * t : line.x1, py = horizontal ? line.y1 : line.y1 + (line.y2 - line.y1) * t;
        g.push(svg('circle', {cx: px, cy: py, r: mine.has(p.premise_id) ? 7 : 3.5, class: mine.has(p.premise_id) ? 'hg-map-pin' : 'hg-map-dot'}, svg('title', {}, p.address)));
        if (mine.has(p.premise_id)) g.push(svg('text', {x: px + 10, y: py + 16, class: 'hg-map-mine'}, p.address.split(',')[0]));
      });
    });
    g.push(svg('text', {x: x + 18, y: y + ch - 16, class: 'hg-map-area-name'}, name.split(':').pop().trim() + (down.has(id) ? ' · outage' : '')));
  });
  return svg('svg', {viewBox: `0 0 ${W} ${H}`, class: 'hg-map', role: 'img', 'aria-label': `Map of ${plural(areas.length, 'district')} in the service area; your addresses are marked${down.size ? '; districts with a current outage are shaded' : ''}`}, ...g);
}

export function outages() {
  const a = data, q = params(), places = livePlaces(), current = currentAlerts();
  const chosen = places.includes(q.get('address')) ? q.get('address') : places[0];
  const at = chosen ? current.filter(x => x.premise_id === chosen) : [];
  const live = a.outages.filter(o => o.status !== 'restored');
  const past = [...a.outages].filter(o => o.status === 'restored').sort((x, y) => Date.parse(y.versions[0].at) - Date.parse(x.versions[0].at));
  const advisories = [...a.advisories].sort((x, y) => Date.parse(y.versions[0].issued_at) - Date.parse(x.versions[0].issued_at));
  const credits = a.bills.flatMap(b => b.lines.filter(l => l.amount_cents < 0 && /outage/i.test(l.kind + ' ' + l.description)).map(l => ({b, l})));
  const withPower = places.filter(id => !live.some(o => o.premise_id === id && o.service_type === 'electricity')).length;
  const pick = select(places.map(id => [id, address(id)]), chosen, {'aria-label': 'Address', 'data-check': 'address'});
  const lastOutage = past[0];
  return [wide(
    el('div', {class: 'hg-outhero'},
      el('h1', {class: 'hg-display'}, 'Get outage info'),
      el('form', {class: 'hg-outsearch', onsubmit: e => { e.preventDefault(); go('/outages?address=' + encodeURIComponent(pick.value)); }},
        el('span', {class: 'hg-sub'}, 'Search by: your address'), el('div', {class: 'hg-row nowrap'}, pick, el('button', {type: 'submit', class: 'hg-btn secondary', 'data-check': 'go'}, 'Check'))),
      chosen ? el('div', {class: 'hg-notice-row ' + (at.length ? 'bad' : 'ok'), 'data-status': chosen}, el('strong', {}, at.length ? `${plural(at.length, 'problem')} at ${street(chosen)}` : `No known outage at ${street(chosen)}`),
        el('span', {}, at.length ? at.map(x => x.title + '. ' + x.text).join(' ') : 'Electricity, water and internet are running normally as far as we know.')) : null,
      el('div', {class: 'hg-stack left'}, arrow('/outages/report' + (chosen ? '?premise=' + chosen : ''), 'Report an outage', {'data-action': 'report'}), arrow('#map', 'View outage map'))),
    flash(),
    el('details', {class: 'hg-safety'}, el('summary', {}, 'Smell gas? See downed power lines? Leave the area and call 9-1-1.'),
      el('p', {}, 'Then call Homegrid at 1-800-555-0142. Stay at least 30 feet away from a fallen line and anything it touches, and never try to move it.'))),
    el('section', {class: 'hg-situation', 'aria-label': 'Current situation'}, el('div', {class: 'hg-wrap wide'},
      el('div', {}, el('h2', {}, 'Current situation'), el('small', {}, 'As of ' + when(a.as_of))),
      el('div', {class: 'hg-stat'}, el('strong', {}, `${withPower} of ${places.length}`), el('span', {}, 'addresses with power')),
      el('div', {class: 'hg-stat'}, el('strong', {'data-current-outages': String(live.length)}, String(live.length)), el('span', {}, live.length === 1 ? 'current outage' : 'current outages')),
      el('div', {class: 'hg-stat'}, el('strong', {}, String(a.advisories.filter(v => ['in_effect', 'upcoming'].includes(v.status)).length)), el('span', {}, 'water advisories')))),
    wide(
      el('div', {class: 'hg-media'}, img('/assets/line-crew-bucket-truck.jpg', 'A line crew raises a bucket truck to work on a power line', {width: 527, height: 300}),
        el('div', {}, live.length ? [el('h2', {class: 'hg-h1'}, 'Crews are working on your outage'),
          ...live.map(o => el('p', {}, `${SERVICE[o.service_type]} at ${street(o.premise_id)}: ${o.cause ? cap(o.cause) + '. ' : ''}${o.etr ? 'Estimated restoration ' + when(o.etr) + '.' : 'We will post an estimate as soon as crews assess the damage.'}`))]
          : [el('h2', {class: 'hg-h1'}, 'Your service is running normally'),
            el('p', {}, lastOutage ? `Your last outage started ${when(lastOutage.versions[0].at)}: ${SERVICE[lastOutage.service_type].toLowerCase()} at ${street(lastOutage.premise_id)}, ${lastOutage.cause || 'cause not given'}, restored after ${duration(hours(lastOutage))}.` : 'There is no outage on record at your addresses.')],
          el('p', {}, 'In a large storm it can take a few hours before we have an estimate. Estimates appear here and in your notices as soon as crews post them.'),
          arrow('#estimates', 'How restoration estimates work'))),
      el('div', {class: 'hg-infocards'},
        el('article', {class: 'hg-infocard', id: 'current'}, el('h2', {}, 'Current outages'), el('span', {class: 'hg-rule', 'aria-hidden': 'true'}),
          live.length ? live.map(o => el('div', {class: 'hg-update', 'data-alert': o.outage_id}, el('strong', {}, `${SERVICE[o.service_type]} · ${street(o.premise_id)}`),
            ...o.versions.map(v => el('div', {class: 'hg-line'}, el('span', {}, `${when(v.at)} · ${cap(v.status)}`), el('span', {}, v.etr ? 'Estimate ' + when(v.etr) : ''))))) : el('p', {}, 'No current outages at your addresses.'),
          arrow('/outages/report', 'Report an outage')),
        el('article', {class: 'hg-infocard', id: 'advisories'}, el('h2', {}, 'Water advisories'), el('span', {class: 'hg-rule', 'aria-hidden': 'true'}),
          advisories.length ? advisories.slice(0, 2).map(v => el('div', {class: 'hg-update', 'data-alert': ['in_effect', 'upcoming'].includes(v.status) ? v.advisory_id : null},
            el('strong', {}, `${cap(v.kind)} · ${street(v.premise_id)}`), chip(cap(v.status), ['in_effect'].includes(v.status) ? 'bad' : v.status === 'upcoming' ? 'warn' : ''),
            el('p', {}, v.versions.at(-1).instructions), el('small', {class: 'hg-sub'}, 'Issued ' + when(v.versions[0].issued_at)))) : el('p', {}, 'No water advisories at your addresses.'),
          arrow('/notices?filter=advisory', 'Advisory notices')),
        el('article', {class: 'hg-infocard', id: 'estimates'}, el('h2', {}, 'Restoration and credits'), el('span', {class: 'hg-rule', 'aria-hidden': 'true'}),
          el('p', {}, 'An estimate is the time crews expect power, water or internet back. It can move as they learn more; every change is listed under the outage.'),
          credits.length ? el('ul', {class: 'hg-plain'}, ...credits.slice(-3).map(({b, l}) => el('li', {}, `${money(-l.amount_cents)} credit on the ${date(b.period.to)} bill`))) : el('p', {class: 'hg-sub'}, 'No outage credits on your bills.'),
          arrow('/account#alerts', 'Choose how outage alerts reach you'))),
      el('div', {class: 'hg-halves'},
        el('section', {id: 'history', 'aria-label': 'Your outage history'}, el('h2', {class: 'hg-barhead'}, 'Your outage history'),
          past.length ? el('ul', {class: 'hg-histlist'}, ...past.slice(0, 12).map(o => el('li', {}, el('span', {}, `${date(localDay(o.versions[0].at))} · ${SERVICE[o.service_type]} · ${street(o.premise_id)} · ${cap(o.cause || 'unknown cause')} · ${duration(hours(o))}${o.reports && o.reports.length ? ' · reported' : ''}`)))) : el('p', {}, 'No outages on record.'),
          past.length > 12 ? el('p', {class: 'hg-sub'}, `${past.length - 12} earlier outages are in your notices.`) : null),
        el('section', {id: 'map', 'aria-label': 'Map of your area'}, el('h2', {class: 'hg-barhead'}, 'Map of your area'), areaMap(),
          el('p', {}, `Your ${plural(data.places.length, 'address', 'addresses')} in the Homegrid service area. A district with a current outage is shaded red.`),
          arrow('/outages/report', 'Report a problem at your address'))))];
}

export function report() {
  const places = livePlaces(), q = params(), d = draft.get('report') || {};
  const where = select(places.map(id => [id, address(id)]), q.get('premise') || d.premise || places[0], {'data-report': 'premise', id: 'report-premise'});
  const what = select(Object.entries(SERVICE), q.get('service') || d.service || 'electricity', {'data-report': 'service'});
  const note = input({type: 'text', maxlength: 500, placeholder: 'What are you seeing? (optional)', 'data-report': 'note'}, d.note || '');
  const keep = () => draft.set('report', {premise: where.value, service: what.value, note: note.value});
  for (const n of [where, what, note]) n.addEventListener('input', keep);
  const submit = () => run(() => write('homegrid.outages.report', {premise_id: where.value, service_type: what.value, ...(note.value ? {note: note.value} : {})}),
    r => { draft.clear('report'); return r.outage_id ? `Thanks, your report is linked to a known outage at ${street(where.value)}. Restoration updates will appear in the outage center.` : `Thanks, we are investigating your report for ${street(where.value)}. If we find an outage, your report is linked to it.`; });
  return [crumbs(['/outages', 'Home'], ['/outages#current', 'Outage Tools'], ['', 'Report an Outage']), el('div', {class: 'hg-wrap hg-page hg-narrow'},
    el('h1', {class: 'hg-display'}, 'Report an Outage'), flash(),
    el('div', {class: 'hg-callout'}, img('/img/alert-circle.svg', '', {width: 52, height: 52}),
      el('p', {}, 'To report an outage, call 1-800-555-0142 or choose your address below. If you smell gas, see downed power lines or suspect another emergency, leave the area immediately and call 9-1-1. Then call Homegrid at 1-800-555-0100.')),
    places.length ? el('form', {class: 'hg-reportform', onsubmit: e => { e.preventDefault(); submit(); }},
      el('div', {class: 'hg-row between'}, el('label', {for: 'report-premise', class: 'hg-strong'}, 'Service Address'), el('a', {href: '/outages#map'}, 'See the map')), where,
      el('div', {class: 'hg-two tight'}, field('Service', what), field('Details', note)),
      el('button', {type: 'submit', class: 'hg-btn primary', 'data-report': 'submit'}, 'Report outage')) : el('p', {}, 'No service is active at your addresses.'),
    el('p', {}, el('strong', {}, 'Not at one of your addresses? '), 'Call 1-800-555-0142 to report a problem anywhere in the service area.'),
    el('a', {href: '/outages#advisories', class: 'hg-linkcard'}, el('div', {}, el('h2', {}, 'Report a water quality problem'), el('p', {}, 'Check current water advisories for your addresses first.')), el('span', {'aria-hidden': 'true'}, '→')))];
}
export {button};
