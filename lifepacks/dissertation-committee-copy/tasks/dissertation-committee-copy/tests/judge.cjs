'use strict';
// LLM judge for the questions in judge_questions.json: a fixed model, three votes, majority.
// Each vote is one Claude Code CLI call in print mode with no tools, run in the same kind of isolated container as
// the agent (see runner/claude-code.cjs), so the judge has no access to anything but the prompt.
//
// Every judgment is recorded in OUT/judge.json with the prompt's SHA-256. PALE_JUDGE_CACHE names an earlier
// judge.json; a vote whose prompt hash is found there is reused, so re-scoring a finished run gives the same result.
// Settings: CLAUDE_CLI, PALE_AGENT_IMAGE, PALE_CREDENTIALS (as for the agent), PALE_JUDGE_MODEL (default from
// rubrics.yaml). PALE_JUDGE=off makes every question fail loudly instead of calling a model.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const Q = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge_questions.json'), 'utf8'));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function makeJudge({ model, votes, outFile }) {
  const cache = new Map();
  if (process.env.PALE_JUDGE_CACHE && fs.existsSync(process.env.PALE_JUDGE_CACHE)) {
    for (const j of JSON.parse(fs.readFileSync(process.env.PALE_JUDGE_CACHE, 'utf8')).judgments || []) cache.set(j.prompt_sha256, j);
  }
  const record = { schema: 'pale.judgments/0.1', model, votes, judgments: [] };
  const save = () => fs.writeFileSync(outFile, JSON.stringify(record, null, 1) + '\n');

  function vote(prompt) {
    const cli = process.env.CLAUDE_CLI, image = process.env.PALE_AGENT_IMAGE;
    if (process.env.PALE_JUDGE === 'off') throw Error('judge disabled (PALE_JUDGE=off)');
    if (!cli || !image) throw Error('judge needs CLAUDE_CLI and PALE_AGENT_IMAGE');
    const creds = process.env.PALE_CREDENTIALS || path.join(os.homedir(), '.claude/.credentials.json');
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-judge-'));
    try {
      fs.mkdirSync(path.join(home, '.claude'));
      fs.copyFileSync(creds, path.join(home, '.claude/.credentials.json'));
      fs.chmodSync(path.join(home, '.claude/.credentials.json'), 0o600);
      const nodeDir = path.dirname(path.dirname(process.execPath));
      const r = spawnSync('apptainer', ['exec', '--containall', '--cleanenv', '--no-mount', 'tmp',
        '--home', home + ':/home/judge', '--pwd', '/home/judge',
        '--bind', path.dirname(cli) + ':/opt/cli:ro', '--bind', nodeDir + ':/opt/node:ro',
        '--env', 'PATH=/opt/node/bin:/usr/local/bin:/usr/bin:/bin,TERM=dumb,TMPDIR=/home/judge',
        image, '/opt/cli/' + path.basename(cli), '-p', prompt, '--model', model, '--setting-sources', '',
        '--tools', '', '--disable-slash-commands', '--no-session-persistence', '--system-prompt', Q.system,
        '--output-format', 'json'], { encoding: 'utf8', timeout: 300e3, maxBuffer: 16 << 20 });
      if (r.status !== 0) throw Error(`judge CLI exited ${r.status}: ${(r.stderr || r.stdout || '').slice(0, 300)}`);
      const text = JSON.parse(r.stdout).result || '';
      const m = text.match(/\{[^{}]*"answer"\s*:\s*"(yes|no)"[^{}]*\}/i);
      if (!m) throw Error('judge reply has no answer: ' + text.slice(0, 200));
      return { answer: m[1].toLowerCase(), raw: m[0] };
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  }

  // ask(question_id, {text, truth}, label) -> true when the majority answers "yes".
  return function ask(id, fill, label) {
    const prompt = Q.questions[id].replace('{{text}}', fill.text || '').replace('{{truth}}', fill.truth || '');
    const h = sha(Q.system + '\n\n' + prompt + '\n\nmodel=' + model);
    let j = cache.get(h);
    if (!j) {
      const results = [];
      for (let i = 0; i < votes; i++) results.push(vote(prompt));
      const yes = results.filter((x) => x.answer === 'yes').length;
      j = { question: id, label, prompt_sha256: h, prompt, votes: results, yes, answer: yes * 2 > votes ? 'yes' : 'no' };
      cache.set(h, j);
    }
    record.judgments.push({ ...j, label });
    save();
    return j.answer === 'yes';
  };
}

module.exports = { makeJudge };
