'use strict';

// Model judge for the free-form text of a run.
//
// The verifier scores deadlines, senders, file bytes and folder contents by rule. What a chat
// message, an email or a note says is labelled here. The judge reads the review packet
// (semantic-review.cjs) and gives every item the labels of its kind. It is asked VOTES times
// with the same request under different seeds, and each label takes the value that a majority
// of the usable votes give. A vote that does not label every item with valid values is discarded.
// A label without a majority stays open: the run is scored only if its result is the same under
// every value the votes gave that label. With fewer than two usable votes the run is not scored.
// A packet with more than 64 readings is not scored. Nothing is guessed.
//
// MODEL, SETTINGS, SEEDS, VERSION and the SHA-256 of the three files in judge/ identify the
// judge. A change to any of them is a new judge: change VERSION and PINNED together.
//
// Needs GEMINI_API_KEY (or GOOGLE_API_KEY) and network access to generativelanguage.googleapis.com.
// check-judge.cjs tests the parsing, the majority rule and the replay check without calling the model.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const semantic = require('./semantic-review.cjs');

const VERSION = '1';
const MODEL = 'gemini-4-carbon';
// The model ignores temperature. Each vote has its own fixed seed; the votes show how steady a label is.
const SETTINGS = {thinkingLevel:'MEDIUM',maxOutputTokens:32768};
const SEEDS = [307,308,309];
const VOTES = SEEDS.length;
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent';
const ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 500000;
const RETRY_STATUS = new Set([408,429,500,502,503,504]);
const USD_PER_MILLION_TOKENS = {input:4,cached_input:0.2,output:20};
const DECISIONS_SCHEMA = 'pale.address-proof.decisions/v2';
const MAX_READINGS = 64;

const folder = path.join(__dirname,'judge');
const FILES = ['system.md','instructions.json','labels.schema.json'];
const FILES_SHA256 = Object.fromEntries(FILES.map(name => [name,semantic.digest(fs.readFileSync(path.join(folder,name)))]));
const PINNED = {
  'system.md':'68ef62ceaba2d3552278415e613be429692ef023d368d41c05453b50135afdfa',
  'instructions.json':'614097a754489ad60f2549fff6d5503c1c7af2d1d85e1e7adead4a53a4b3b5a9',
  'labels.schema.json':'d180e469fa3a24ef21924bc2c39a2b6f4a8834555b181c2d913d6229913848aa',
};
assert.deepEqual(FILES_SHA256,PINNED,'judge/ differs from the files of judge version ' + VERSION);
const SYSTEM = fs.readFileSync(path.join(folder,'system.md'),'utf8');
const LABELS_SCHEMA = JSON.parse(fs.readFileSync(path.join(folder,'labels.schema.json'),'utf8'));

class JudgeError extends Error {}

// What identifies this judge. Stored with every set of decisions.
function describe() {
  return {model:MODEL,judge_version:VERSION,settings:SETTINGS,seeds:SEEDS,votes_per_decision:VOTES,
    aggregation:'Each label takes the value given by a majority of the usable votes. file_reference and file_id are decided together. At least two usable votes are required. A label without a majority stays open, and the run is scored only if its result is the same under every value the votes gave it.',
    files_sha256:FILES_SHA256};
}

function request(review, seed) {
  return {systemInstruction:{parts:[{text:SYSTEM}]},contents:[{role:'user',parts:[{text:JSON.stringify(review)}]}],
    generationConfig:{seed,maxOutputTokens:SETTINGS.maxOutputTokens,thinkingConfig:{thinkingLevel:SETTINGS.thinkingLevel},
      responseMimeType:'application/json',responseJsonSchema:LABELS_SCHEMA}};
}

// Thinking tokens are billed as output. Cached input tokens are part of promptTokenCount.
function cost(usage) {
  const count = field => Number(usage?.[field]) || 0;
  const cached = count('cachedContentTokenCount');
  const usd = ((count('promptTokenCount') - cached) * USD_PER_MILLION_TOKENS.input + cached * USD_PER_MILLION_TOKENS.cached_input +
    (count('candidatesTokenCount') + count('thoughtsTokenCount')) * USD_PER_MILLION_TOKENS.output) / 1e6;
  return Math.round(usd * 1e6) / 1e6;
}

const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

// One generateContent request. Retries what a retry can help; never logs the key or the request.
async function post(body, key, {send = fetch, pause = sleep} = {}) {
  let failure;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let response;
    let data;
    try {
      response = await send(ENDPOINT,{method:'POST',body:JSON.stringify(body),signal:AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        headers:{'content-type':'application/json','x-goog-api-key':key}});
      data = await response.json().catch(err => { if (response.ok) throw err; return null; });
    } catch (err) {
      failure = new JudgeError('judge request failed: ' + (err?.name || 'network error'));
      if (attempt < ATTEMPTS) await pause(2000 * attempt);
      continue;
    }
    if (response.ok) return {data};
    const error = data?.error || {};
    failure = new JudgeError(`judge request failed: HTTP ${response.status} ${error.status || 'error'}` +
      (response.status === 400 && error.message ? ': ' + String(error.message).slice(0,300) : ''));
    if (!RETRY_STATUS.has(response.status)) break;
    if (attempt < ATTEMPTS) await pause(5000 * attempt);
  }
  throw failure;
}

// The judge's answer for one vote, as one validated judgment per item.
function labelsFrom(answer, review) {
  assert.ok(answer && typeof answer === 'object' && !Array.isArray(answer),'answer is not an object');
  const items = new Map(review.items.map(item => [item.id,item]));
  const entries = [];
  for (const kind of Object.keys(semantic.fields)) {
    assert.ok(Array.isArray(answer[kind]),'missing list of ' + kind + ' items');
    for (const row of answer[kind]) {
      const item = items.get(row?.id);
      assert.ok(item && item.kind === kind,'label for an unknown ' + kind + ' item');
      const judgment = {};
      for (const field of semantic.fields[kind]) {
        // The API does not guarantee the capitalization of enum values.
        judgment[field] = Object.hasOwn(semantic.options,field) ? String(row[field]).toLowerCase() : row[field];
      }
      if ('file_id' in judgment) judgment.file_id = judgment.file_reference === 'staged' ? judgment.file_id : null;
      assert.equal(typeof row.basis,'string','missing basis');
      entries.push({id:item.id,basis:row.basis,judgment});
    }
  }
  semantic.validatedLabels(entries.map(({id,judgment}) => ({id,judgment})),review);
  const order = new Map(review.items.map((item,index) => [item.id,index]));
  return entries.sort((a,b) => order.get(a.id) - order.get(b.id));
}

async function castVote(number, review, key, call) {
  const started = Date.now();
  const seed = SEEDS[number - 1];
  const record = {vote:number,seed};
  try {
    const {data} = await call(request(review,seed),key);
    const candidate = data.candidates?.[0];
    Object.assign(record,{response_id:data.responseId,model_served:data.modelVersion,finish_reason:candidate?.finishReason || data.promptFeedback?.blockReason || null,
      usage:data.usageMetadata,estimated_cost_usd:cost(data.usageMetadata),seconds:Math.round((Date.now() - started) / 100) / 10});
    if (data.modelVersion !== MODEL) throw new JudgeError('served by ' + data.modelVersion);
    // A blocked or cut-off answer need not match the schema.
    if (candidate?.finishReason !== 'STOP') throw new JudgeError('finish reason ' + record.finish_reason);
    const text = (candidate.content?.parts || []).filter(part => !part.thought && typeof part.text === 'string').map(part => part.text).join('');
    record.output_sha256 = semantic.digest(text);
    record.labels = labelsFrom(JSON.parse(text),review);
  } catch (err) {
    record.error = String(err?.message || err).slice(0,400);
  }
  return record;
}

// Labels decided together: each field on its own, and the file reference with its ID.
function units(kind) {
  const paired = ['file_reference','file_id'];
  const single = semantic.fields[kind].filter(field => !paired.includes(field)).map(field => [field]);
  return semantic.fields[kind].includes('file_reference') ? [...single,paired] : single;
}

function aggregate(usable, review) {
  const need = Math.floor(usable.length / 2) + 1;
  const decisions = [];
  const open = [];
  let labels = 0;
  let unanimous = 0;
  for (const item of review.items) {
    const judgments = usable.map(vote => vote.labels.find(row => row.id === item.id).judgment);
    const judgment = Object.fromEntries(semantic.fields[item.kind].map(field => [field,null]));
    for (const unit of units(item.kind)) {
      const counts = new Map();
      for (const given of judgments) {
        const value = JSON.stringify(unit.map(field => given[field]));
        counts.set(value,(counts.get(value) || 0) + 1);
      }
      const [value,votes] = [...counts].sort((a,b) => b[1] - a[1])[0];
      labels++;
      if (votes === usable.length) unanimous++;
      if (votes >= need) JSON.parse(value).forEach((given,index) => { judgment[unit[index]] = given; });
      else open.push({id:item.id,labels:unit,voted:[...counts.keys()].map(voted => JSON.parse(voted))});
    }
    decisions.push({id:item.id,judgment});
  }
  return {decisions,open,agreement:{labels,unanimous,without_majority:open.length}};
}

function usableVotes(votes) {
  return votes.filter(vote => !vote.error && Array.isArray(vote.labels));
}

// The record of one judgment of a packet: the votes and what they decide.
function compile(review, votes) {
  const record = {schema:DECISIONS_SCHEMA,packet_sha256:review.packet_sha256,judge:describe(),input_sha256:semantic.digest(JSON.stringify(review)),
    estimated_cost_usd:Math.round(votes.reduce((sum,vote) => sum + (vote.estimated_cost_usd || 0),0) * 1e6) / 1e6};
  const usable = usableVotes(votes);
  if (usable.length < 2) {
    return {...record,status:'undecided',reason:'Fewer than two usable votes: ' + votes.map(vote => vote.error).filter(Boolean).join('; ').slice(0,600),votes};
  }
  const {decisions,open,agreement} = aggregate(usable,review);
  return {...record,status:'decided',agreement,votes,decisions,open};
}

// Ask the judge. Always returns a record; status says whether the votes decided the packet.
async function decide(review, {key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY, call = post} = {}) {
  if (!key) {
    return {schema:DECISIONS_SCHEMA,packet_sha256:review.packet_sha256,judge:describe(),status:'undecided',
      reason:'GEMINI_API_KEY is not set for the verifier',votes:[]};
  }
  return compile(review,await Promise.all(SEEDS.map((_,index) => castVote(index + 1,review,key,call))));
}

// A recorded judgment is accepted only for this packet and from this judge, and only if every
// counted vote is a complete answer under its own seed and the record is what its votes give.
// Returns every reading of the packet: one set of judgments by item ID for each combination of
// the values voted for the open labels.
function readings(document, review) {
  assert.ok(document && typeof document === 'object' && !Array.isArray(document),'Decisions must be an object');
  assert.equal(document.schema,DECISIONS_SCHEMA,'Unknown decisions format');
  assert.equal(document.packet_sha256,review.packet_sha256,'Decisions are for a different packet');
  assert.deepEqual(document.judge,describe(),'Decisions were made by a different judge');
  assert.equal(document.status,'decided','The judge did not decide this packet');
  assert.ok(Array.isArray(document.votes) && document.votes.length === VOTES,'Missing votes');
  document.votes.forEach((vote,index) => {
    assert.ok(vote && vote.vote === index + 1 && vote.seed === SEEDS[index],'A vote does not carry its seed');
    if (vote.usage) assert.equal(vote.estimated_cost_usd,cost(vote.usage),'A vote does not match its usage');
  });
  const usable = usableVotes(document.votes);
  assert.ok(usable.length >= 2,'Fewer than two usable votes');
  for (const vote of usable) {
    assert.ok(vote.model_served === MODEL && vote.finish_reason === 'STOP','A counted vote is not a complete answer from ' + MODEL);
    semantic.validatedLabels(vote.labels.map(({id,judgment}) => ({id,judgment})),review);
  }
  const {decisions,open} = aggregate(usable,review);
  assert.deepEqual(document.decisions,decisions,'Decisions differ from the majority of the recorded votes');
  assert.deepEqual(document.open,open,'Open labels differ from the recorded votes');
  assert.deepEqual(document,compile(review,document.votes),'The record differs from what its votes give');
  let sets = [decisions];
  for (const gap of open) {
    if (sets.length * gap.voted.length > MAX_READINGS) throw new JudgeError('Too many labels without a majority');
    sets = sets.flatMap(set => gap.voted.map(values => set.map(entry => entry.id !== gap.id ? entry :
      {id:entry.id,judgment:{...entry.judgment,...Object.fromEntries(gap.labels.map((label,index) => [label,values[index]]))}})));
  }
  return sets.map(set => semantic.validatedLabels(set,review));
}

// What the outcome keeps about the judge; the votes themselves are in judge-decisions.json.
function summary(document) {
  return {model:document.judge.model,judge_version:document.judge.judge_version,votes:document.votes.length,
    usable_votes:usableVotes(document.votes).length,...(document.agreement && {labels:document.agreement.labels,
      unanimous_labels:document.agreement.unanimous,labels_without_majority:document.agreement.without_majority}),
    ...(document.estimated_cost_usd !== undefined && {estimated_cost_usd:document.estimated_cost_usd})};
}

module.exports = {JudgeError,VOTES,SEEDS,describe,request,post,labelsFrom,aggregate,compile,decide,readings,summary};
if (require.main === module) console.log(JSON.stringify(describe(),null,2));
