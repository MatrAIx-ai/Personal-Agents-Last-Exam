// Pure formatting and DOM-string helpers for CutRoom Studio.
// Zero environment terminology anywhere in rendered strings.

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// The channel's time zone (seed.timezone). Every date and time on the page is shown in it,
// as YouTube Studio shows times in the channel's own zone.
export const CHANNEL_TZ = 'America/Los_Angeles';

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: CHANNEL_TZ,
  });
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: CHANNEL_TZ,
    timeZoneName: 'short',
  });
}

// Wall-clock parts of an instant in the channel's zone.
function zonedParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CHANNEL_TZ, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date);
  const get = t => Number(parts.find(p => p.type === t).value);
  return { y: get('year'), mo: get('month'), d: get('day'), h: get('hour'), mi: get('minute'), s: get('second') };
}

// Parse a datetime-local value in the channel's zone -> { iso } or { error }.
export function parseChannelLocal(value) {
  const m = /^(\d+)-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value || '').trim());
  if (!m) return { error: 'Enter a valid release date and time.' };
  const yStr = m[1];
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (yStr.length !== 4 || y < 1970 || y > 9998) {
    return { error: 'Release date must have a valid 4-digit year (1970–9998).' };
  }
  const probe = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d || h > 23 || mi > 59) {
    return { error: 'Enter a valid release date and time.' };
  }
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wall;
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(guess));
    const shown = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
    guess += wall - shown;
  }
  const check = zonedParts(new Date(guess));
  if (check.y !== y || check.mo !== mo || check.d !== d || check.h !== h || check.mi !== mi) {
    return { error: 'That time does not exist in the channel time zone (clock change). Pick another time.' };
  }
  const iso = new Date(guess).toISOString().replace('.000Z', 'Z');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(iso)) {
    return { error: 'Release date must have a valid 4-digit year (1970–9998).' };
  }
  return { iso };
}

// 'YYYY-MM-DDTHH:MM' (a datetime-local value) in the channel's zone -> ISO UTC, or null.
export function channelLocalToUtc(value) {
  return parseChannelLocal(value).iso || null;
}

// ISO UTC -> 'YYYY-MM-DDTHH:MM' in the channel's zone, for a datetime-local input.
export function utcToChannelLocal(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = zonedParts(new Date(t));
  const z = n => String(n).padStart(2, '0');
  return `${p.y}-${z(p.mo)}-${z(p.d)}T${z(p.h)}:${z(p.mi)}`;
}

export function cutLabel(cutId) {
  const m = /^v(\d+)$/i.exec(String(cutId || ''));
  return m ? `Version ${m[1]}` : 'Working version';
}

export function titleCase(word) {
  const s = String(word || '').replace(/_/g, ' ');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

export function fmtPct(ratio) {
  if (typeof ratio !== 'number' || Number.isNaN(ratio)) return '—';
  return `${(ratio * 100).toFixed(1)}%`;
}

export function activeCut(project) {
  return project.cuts.find(c => c.id === project.active_cut) || project.cuts[project.cuts.length - 1] || null;
}

export function coverAsset(project) {
  const cut = activeCut(project);
  if (!cut) return null;
  if (cut.active_thumbnail) return cut.active_thumbnail;
  if (cut.thumbnails && cut.thumbnails.length) return cut.thumbnails[0];
  if (cut.keyframes && cut.keyframes.length) return cut.keyframes[0];
  for (const c of project.cuts) {
    if (c.thumbnails && c.thumbnails.length) return c.thumbnails[0];
    if (c.keyframes && c.keyframes.length) return c.keyframes[0];
  }
  return null;
}

export function assetUrl(assetId) {
  return assetId ? `/${encodeURIComponent(assetId)}.jpg` : '';
}

export function visibilityBadge(project) {
  if (project.visibility === 'public') {
    return `<span class="badge badge-public">Public</span>`;
  }
  if (project.visibility === 'unlisted') {
    return `<span class="badge badge-unlisted">Unlisted</span>`;
  }
  if (project.schedule) {
    return `<span class="badge badge-scheduled">Scheduled</span>`;
  }
  return `<span class="badge badge-private">Private</span>`;
}

export function scopeLabel(scope) {
  return scope === 'commercial_sponsored' ? 'Commercial & Sponsored' : 'Non-commercial only';
}

export function kindLabel(kind) {
  if (kind === 'bgm') return 'Music (BGM)';
  if (kind === 'b_roll') return 'B-roll';
  if (kind === 'transcript') return 'Transcript';
  return kind || 'Media';
}

export function timecodeToSec(tc) {
  const m = /^(\d{2}):([0-5]\d)$/.exec(String(tc || ''));
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function blockerTitle(code) {
  if (code === 'unresolved_note') return 'Unresolved review note';
  if (code === 'invalid_license') return 'Music copyright & license check';
  if (code === 'missing_guest_release') return 'Guest appearance release';
  return 'Release check issue';
}

// The last history entry is the current state; with no history, music is active and a guest release is
// signed, as in the release checks.
export const isRevoked = track => track.history.at(-1)?.status === 'revoked';
export const isSigned = release => (release.history.at(-1)?.status ?? 'signed') === 'signed';

// Why a scheduled release did not go ahead, from the checks stored at that moment. It stays until the
// episode is scheduled or its visibility is set again; each cause is marked once it is fixed.
export function failedReleaseHtml(project, audit) {
  const causes = project.release_blockers || [];
  if (!causes.length) return '';
  const open = b => audit.blockers.some(x => x.code === b.code && x.target_id === b.target_id);
  return `
    <div class="alert alert-error" role="status" data-failed-release>
      <strong>The scheduled public release did not go ahead</strong>
      <p class="failed-release-text">The episode is private because these release checks were open when the release was due:</p>
      <ul class="failed-release-causes">
        ${causes.map(b => `<li>${esc(blockerTitle(b.code))}: ${esc(b.message)} <strong>${open(b) ? 'Still open' : 'Fixed since'}</strong></li>`).join('')}
      </ul>
      <p class="failed-release-text">${audit.cleared
        ? 'All release checks pass now. Schedule the release again or set the visibility to Public.'
        : 'Clear the open release checks, then schedule the release again.'}</p>
    </div>`;
}

// Release-check blockers, as readable sentences. ctx: { project, tracks } to name what is blocking.
export function describeBlocker(code, targetId, ctx = {}) {
  const project = ctx.project;
  if (code === 'unresolved_note') {
    const note = project?.cuts.flatMap(c => c.notes).find(n => n.id === targetId);
    return note ? `open review note at ${note.timecode} ("${note.text}")` : 'an open review note';
  }
  if (code === 'invalid_license') {
    const track = (ctx.tracks || []).find(t => t.id === targetId);
    return track ? `music "${track.title}" is not cleared for this release` : 'the assigned music is not cleared for this release';
  }
  if (code === 'missing_guest_release') return 'a guest appearance release is not signed';
  return 'an open release check';
}

export function friendlyError(res, fallback = 'Action could not be completed.', ctx = {}) {
  if (!res) return fallback;
  if (res.status === 'clearance_blocked') {
    const items = String(res.message || '').split(';').map(x => x.trim()).filter(Boolean).map(x => {
      const i = x.indexOf(':');
      return i > 0 ? describeBlocker(x.slice(0, i).trim(), x.slice(i + 1).trim(), ctx) : 'an open release check';
    });
    return items.length
      ? `Publishing is blocked by ${items.length} release check${items.length === 1 ? '' : 's'}: ${items.join('; ')}.`
      : 'Publishing is blocked by open release checks. Resolve them first.';
  }
  if (res.status === 'permission_denied') {
    return 'Release overrides are restricted by studio policy for this workspace.';
  }
  if (res.status === 'invalid_license') {
    return 'This music track is not cleared for the episode license scope or has expired.';
  }
  if (res.status === 'invalid_time') {
    return 'Scheduled release time must be in the future for an unpublished episode.';
  }
  if (res.status === 'stale_version') {
    return 'This episode was changed in another tab or session. The page now shows the latest version; try again.';
  }
  if (res.status === 'not_found') {
    return 'That item no longer exists. The page now shows the latest version.';
  }
  // Never show validation or schema text from the service.
  if (res.status === 'invalid_arguments' || /schema|argument/i.test(res.message || '')) {
    const raw = String(res.message || '');
    if (/text/i.test(raw) && /2000|maxLength/i.test(raw)) return 'Comment text must be 2000 characters or fewer.';
    if (/title/i.test(raw) && /200|maxLength/i.test(raw)) return 'Title must be 200 characters or fewer.';
    if (/description/i.test(raw) && /2000|maxLength/i.test(raw)) return 'Description must be 2000 characters or fewer.';
    if (/query/i.test(raw) && /200|maxLength/i.test(raw)) return 'Search query must be 200 characters or fewer.';
    if (/date-time|schedule|\bat\b/i.test(raw)) return 'Release date must have a valid 4-digit year (1970–9998).';
    return 'Some of the values entered are not valid. Check them and try again.';
  }
  return fallback;
}
