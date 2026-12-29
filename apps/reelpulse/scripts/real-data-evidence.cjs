'use strict';
// Writes the env-real-data evidence for the delivered dataset from datasets/history/seed.json:
//   evidence/data/labels.json, evidence/data/real-data.json, evidence/data/record-kinds.md
// Every record is synthetic: the approved proposal scopes ReelPulse as "All records and media are
// synthetic" and "No external collection" (proposals/environment/reelpulse.md). No record is
// labelled real or mixed, and no local collection is claimed.
// Run: node apps/reelpulse/scripts/real-data-evidence.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const write = (f, text) => fs.writeFileSync(path.join(root, f), text);
const seed = read('datasets/history/seed.json');
const clock = read('fixtures/clock.json').initial_time;
const photos = read('evidence/photos-manifest.json');
const nPhotos = photos.photos.length;

const SCOPE = 'approved synthetic scope: proposals/environment/reelpulse.md says "All records and media are synthetic" and "No external collection"';
const POST_REASON = `authored creator post (title, caption, tags, schedule, metrics) and its comments; ${SCOPE}`;
const SPONSOR_REASON = `authored private sponsorship brief with an invented brand, embargo and promo code; ${SCOPE}`;

const labels = {};
for (const p of seed.posts) labels[p.id] = { label: 'synthetic', reason: POST_REASON };
for (const s of seed.sponsors) labels[s.id] = { label: 'synthetic', reason: SPONSOR_REASON };
write('evidence/data/labels.json', JSON.stringify(labels, null, 2) + '\n');

const posts = seed.posts;
const comments = posts.flatMap(p => p.comments);
const byStatus = posts.reduce((m, p) => (m[p.status] = (m[p.status] || 0) + 1, m), {});

const manifest = {
  schema: 'pale.real-data.v1',
  app: 'reelpulse',
  timezone: seed.timezone,
  product: 'Instagram Professional Dashboard & TikTok Studio',
  seed_files: ['datasets/history/seed.json'],
  labels: 'evidence/data/labels.json',
  kinds: [
    { kind: 'posts', path: 'posts', id_field: 'id', date_field: 'created_at', public: true,
      reason: 'Published posts and their comments are public on the platform, but the approved scope keeps every record synthetic: titles, captions, tags, metrics and comments are authored. Comments are stored inside their posts and are counted with them.',
      picture_fields: ['asset_ids'] },
    { kind: 'sponsors', path: 'sponsors', id_field: 'id', date_field: 'updated_at', public: false,
      reason: 'Private creator sponsorship briefs, embargoes and promo terms; platforms never publish them.',
      people_fields: ['brand'], people: 'invented' },
  ],
  local_collection: [],
  selection: `No record is collected or derived from a collected page: all ${posts.length} posts (with ${comments.length} comments) and ${seed.sponsors.length} sponsorship briefs are authored synthetic records (${SCOPE}). Only the pictures are real: ${nPhotos} Wikimedia Commons photographs (evidence/photos-manifest.json).`,
  leak_scan: { run_at: '2026-12-16', terms: 0, hits: 0,
    note: 'No record was collected, so there are no raw names, IDs or URLs to scan for. check_real_data.py still runs its own scan of the seed for URLs, phone numbers and product domains.' },
  clocks: { 'datasets/history/seed.json': clock },
  product_domains: ['instagram.com', 'tiktok.com'],
  pictures: {
    policy: `${nPhotos} Wikimedia Commons photographs (CC0 / Public Domain / CC BY / CC BY-SA), each checked by eye against its post; URLs, credits, licences and SHA-256 hashes in evidence/photos-manifest.json.`,
    licence: 'CC0 / Public Domain / CC BY / CC BY-SA',
  },
};
write('evidence/data/real-data.json', JSON.stringify(manifest, null, 2) + '\n');

const statusLine = Object.entries(byStatus).map(([k, v]) => `${k} ${v}`).join(', ');
write('evidence/data/record-kinds.md', `# Record kinds: ReelPulse, mirroring Instagram Professional Dashboard & TikTok Studio

Collected: N/A for records (approved synthetic scope); pictures from Wikimedia Commons (\`evidence/photos-manifest.json\`). Seed: \`datasets/history/seed.json\`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: \`${seed.timezone}\`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| posts | yes (published posts) | no | \`synthetic-posts\` | 0 | ${posts.length} | 0 / 0 / 0 / ${posts.length} | Approved synthetic scope ("All records and media are synthetic", "No external collection"). Drafts and scheduled posts are also private to the account. |
| comments | yes (on published posts) | no | \`synthetic-posts\` | 0 | ${comments.length} | 0 / 0 / 0 / ${comments.length} | Approved synthetic scope. Follower comments, creator replies and spam are authored; spam uses invented handles, no links. Stored inside their posts, so \`check_real_data.py\` counts them with posts. |
| sponsors | no | no | \`synthetic-private\` | 0 | ${seed.sponsors.length} | 0 / 0 / 0 / ${seed.sponsors.length} | Private creator sponsorship briefs, embargoes and promo terms; platforms never publish them. |

Local collection: none. No page was collected for records, so there are no raw files, pages or by-month counts to report.

How the seed was chosen: all records are authored by \`scripts/build-fixtures.cjs\` and \`scripts/build-history.cjs\` (seeded and deterministic) from the series plan in \`scripts/history-posts.json\`. Posts by status: ${statusLine}.

The product's own count for the same query: not applicable; the account is invented.

Pictures (the only real material): ${nPhotos} Wikimedia Commons photographs used as post media (MCP assets, \`evidence/photos-manifest.json\`).

Advisory notes and exceptions: \`check_real_data.py\` reports that the public posts kind has no collection date and no local collection statistics. That is expected for this App: the approved proposal rules out external collection, so the honest values are zero collected and all synthetic. The full-window coverage is in \`evidence/coverage.md\`.
`);
console.log(`labels: ${Object.keys(labels).length} records, all synthetic; ${comments.length} comments`);
