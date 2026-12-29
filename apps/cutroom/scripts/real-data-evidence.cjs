'use strict';
// Writes the env-real-data evidence for the delivered dataset from datasets/history/seed.json:
//   evidence/data/labels.json, evidence/data/real-data.json, evidence/data/record-kinds.md
// Every project and library record is synthetic: the approved proposal scopes CutRoom as
// "All records and media are synthetic" and "No external collection"
// (proposals/environment/cutroom.md). No record is labelled real or mixed, and no local
// collection is claimed. Run: node apps/cutroom/scripts/real-data-evidence.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const write = (f, text) => fs.writeFileSync(path.join(root, f), text);
const seed = read('datasets/history/seed.json');
const clock = read('fixtures/clock.json').initial_time;
const frames = read('evidence/frames-manifest.json');
const photos = read('evidence/photos-manifest.json');

const SCOPE = 'approved synthetic scope: proposals/environment/cutroom.md says "All records and media are synthetic" and "No external collection"';
const PROJECT_REASON = `authored channel episode (title, description, cuts, review notes, guest releases, A/B results); ${SCOPE}`;
const LIBRARY_REASON = `authored production-music, B-roll and transcript item with an invented title and licence terms; ${SCOPE}`;

const labels = {};
for (const p of seed.projects) labels[p.id] = { label: 'synthetic', reason: PROJECT_REASON };
for (const t of seed.library) labels[t.id] = { label: 'synthetic', reason: LIBRARY_REASON };
write('evidence/data/labels.json', JSON.stringify(labels, null, 2) + '\n');

const manifest = {
  schema: 'pale.real-data.v1',
  app: 'cutroom',
  timezone: seed.timezone,
  product: 'YouTube Studio & Frame.io',
  seed_files: ['datasets/history/seed.json'],
  labels: 'evidence/data/labels.json',
  kinds: [
    { kind: 'projects', path: 'projects', id_field: 'id', date_field: null, public: true,
      reason: 'Released episodes are public on the channel, but the approved scope keeps every record synthetic; drafts, review notes, guest releases and A/B results are private to the studio account.',
      picture_fields: [] },
    { kind: 'library', path: 'library', id_field: 'id', date_field: null, public: true,
      reason: 'Production-music catalogues are public, but the approved scope keeps the library synthetic: track titles, tempos, moods and licence terms are invented, and B-roll and transcripts are the studio\'s own.',
      people_fields: [], people: 'invented' },
  ],
  local_collection: [],
  selection: `No record is collected or derived from a collected page: all ${seed.projects.length} projects and ${seed.library.length} library items are authored synthetic records (${SCOPE}). Only the pictures are real: ${photos.assets.length} Wikimedia Commons photographs as MCP assets (evidence/photos-manifest.json) and ${frames.total_frames} Content-page frames as local GUI files (evidence/frames-manifest.json).`,
  leak_scan: { run_at: '2026-12-16', terms: 0, hits: 0,
    note: 'No record was collected, so there are no raw names, IDs or URLs to scan for. check_real_data.py still runs its own scan of the seed for URLs, phone numbers and product domains.' },
  clocks: { 'datasets/history/seed.json': clock },
  product_domains: ['youtube.com', 'studio.youtube.com', 'frame.io'],
  pictures: {
    policy: `${photos.assets.length} Wikimedia Commons photographs (thumbnails and review keyframes) and ${frames.total_frames} Content-page frames, CC0 / Public Domain / CC BY / CC BY-SA, each checked by eye against its episode; URLs, credits, licences and SHA-256 hashes in evidence/photos-manifest.json and evidence/frames-manifest.json.`,
    licence: 'CC0 / Public Domain / CC BY / CC BY-SA',
  },
};
write('evidence/data/real-data.json', JSON.stringify(manifest, null, 2) + '\n');

const vis = seed.projects.reduce((m, p) => (m[p.visibility] = (m[p.visibility] || 0) + 1, m), {});
write('evidence/data/record-kinds.md', `# Record kinds: CutRoom, mirroring YouTube Studio & Frame.io

Collected: N/A for records (approved synthetic scope); pictures from Wikimedia Commons on 2026-12-14 and 2026-12-16. Seed: \`datasets/history/seed.json\`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: \`${seed.timezone}\`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| projects | yes (released episodes) | no | \`synthetic\` | 0 | ${seed.projects.length} | 0 / 0 / 0 / ${seed.projects.length} | Approved synthetic scope ("All records and media are synthetic", "No external collection"). Drafts, review notes, guest releases and A/B results are private to the studio account. |
| library | yes (production-music catalogues are public) | no | \`synthetic\` | 0 | ${seed.library.length} | 0 / 0 / 0 / ${seed.library.length} | Approved synthetic scope. Track titles, tempos, moods and licence terms are invented; B-roll and transcripts are the studio's own. |

Local collection: none. No page was collected for records, so there are no raw files, pages or by-month counts to report.

How the seed was chosen: all records are authored by \`scripts/build.cjs\` and \`scripts/build-history.cjs\` (seeded and deterministic). Projects by visibility: ${Object.entries(vis).map(([k, v]) => `${k} ${v}`).join(', ')}.

The product's own count for the same query: not applicable; the channel is invented.

Pictures (the only real material): ${photos.assets.length} Wikimedia Commons photographs used as thumbnails and keyframes (MCP assets, \`evidence/photos-manifest.json\`) and ${frames.total_frames} Content-page frames for episodes without a thumbnail (local GUI files in \`gui/frames/\`, \`evidence/frames-manifest.json\`).

Advisory notes and exceptions: \`check_real_data.py\` reports that both public kinds have no collection date and no local collection statistics. That is expected for this App: the approved proposal rules out external collection, so the honest values are zero collected and all synthetic. The full-window coverage is in \`evidence/coverage.md\`.
`);
console.log(`labels: ${Object.keys(labels).length} records, all synthetic`);
