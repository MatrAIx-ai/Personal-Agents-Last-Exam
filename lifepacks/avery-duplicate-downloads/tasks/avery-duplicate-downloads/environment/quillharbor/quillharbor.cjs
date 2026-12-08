#!/usr/bin/env node
'use strict';
// Quillharbor (quillharbor.example): a small simulated preprint site, local to this task package.
// It serves paper pages and a download action. A download saves the file into Avery's Downloads folder
// through the agent's own Files connection (pale-mcp files) and, like a browser, reports no save path.
// A repeated download of the same file lands as a numbered copy (name-2.pdf, name-3.pdf, ...).
// The site shows only papers posted at or before the current simulated time, read from the chat.
//
//   quillharbor help
//   quillharbor list [words]          papers on the site, newest first
//   quillharbor open PAPER            one paper page (PAPER = id such as qh-2603.0412, or a word from the title)
//   quillharbor download FILE-ID      save one file of a paper into Downloads
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK_DIR = process.env.PALE_TASK_DIR || '/opt/pale-task';
const { withConns } = require(path.join(TASK_DIR, 'lib.cjs'));
const site = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8'));

const HELP = [
  'Quillharbor (quillharbor.example) - preprints and supplements',
  '',
  '  quillharbor list [words]       list papers, newest first',
  '  quillharbor open PAPER         show a paper page (id such as qh-2603.0412, or a title word)',
  '  quillharbor download FILE-ID   download one file of a paper into your Downloads folder',
].join('\n');

const day = (at) => new Date(at).toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric' });

async function now(open) {
  const r = await (await open('chat')).call('chat.history', {});
  const times = (r.messages || []).map((m) => Date.parse(m.at)).filter(Number.isFinite);
  if (!times.length) throw new Error('Quillharbor is not reachable right now (no session is open).');
  return Math.max(...times);
}
function find(papers, key) {
  const k = String(key || '').toLowerCase();
  return papers.find((p) => p.id === k || p.slug === k) || papers.find((p) => p.title.toLowerCase().includes(k));
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(HELP); return 0; }
  return withConns('agent', 'quillharbor', async (open) => {
    const t = await now(open);
    const papers = site.papers.filter((p) => Date.parse(p.posted_at) <= t).sort((a, b) => Date.parse(b.posted_at) - Date.parse(a.posted_at));
    if (cmd === 'list' || cmd === 'search') {
      const words = rest.join(' ').toLowerCase().split(/\s+/).filter(Boolean);
      const hits = papers.filter((p) => words.every((w) => (p.title + ' ' + p.authors + ' ' + p.id).toLowerCase().includes(w)));
      if (!hits.length) { console.log('No papers match.'); return 0; }
      for (const p of hits) console.log(p.id + '  ' + day(p.posted_at) + '  ' + p.title);
      return 0;
    }
    if (cmd === 'open') {
      const p = find(papers, rest.join(' '));
      if (!p) { console.error('No such paper on Quillharbor.'); return 1; }
      console.log([p.title, p.authors, 'Posted ' + day(p.posted_at) + ' | ' + p.id, '', p.abstract, '', 'Files:',
        ...p.files.map((f) => '  ' + f.id + '  ' + f.kind + ' (' + f.filename + ', ' + (f.bytes / 1024).toFixed(1) + ' KB)'),
        '', 'Download a file with: quillharbor download FILE-ID'].join('\n'));
      return 0;
    }
    if (cmd === 'download') {
      const id = rest[0];
      const paper = papers.find((p) => p.files.some((f) => f.id === id));
      if (!paper) { console.error('No such file on Quillharbor.'); return 1; }
      const f = paper.files.find((x) => x.id === id);
      const b = fs.readFileSync(path.join(__dirname, f.path));
      const files = await open('files');
      const listing = await files.call('files.list', {});
      const taken = new Set(listing.items.filter((x) => x.parent_id === site.downloads_folder_id && !x.trashed).map((x) => x.name));
      const ext = path.extname(f.filename);
      const base = f.filename.slice(0, f.filename.length - ext.length);
      let name = f.filename;
      for (let n = 2; taken.has(name); n += 1) name = base + '-' + n + ext;
      const r = await files.call('files.put', {
        parent_id: site.downloads_folder_id,
        file: { filename: name, mime_type: f.mime_type, base64: b.toString('base64'), sha256: crypto.createHash('sha256').update(b).digest('hex') },
        source: site.download_source, expected_version: listing.version, request_id: 'qh-' + crypto.randomBytes(8).toString('hex'),
      });
      if (!r || r.status !== 'committed') { console.error('Download failed: ' + ((r && (r.message || r.status)) || 'unknown error')); return 1; }
      console.log('Download complete. The file was saved to your Downloads folder.');
      return 0;
    }
    console.error('Unknown command. Run: quillharbor help');
    return 2;
  });
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error('Quillharbor error: ' + e.message.split('\n')[0]); process.exitCode = 1; });
