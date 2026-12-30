#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [task,stateFile,rulesFile,rubricFile,out]=process.argv.slice(2),read=p=>JSON.parse(fs.readFileSync(p));
const current=require(path.resolve(task,'tests/test_outcomes.cjs')).grade,previous=require(path.resolve(__dirname,'dec30b-before-review-fix.cjs')).grade;
const base=read(stateFile),rules=read(rulesFile),rubric=read(rubricFile),cases=[];
const summary=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.entries(o.forbidden).filter(([,v])=>v.triggered).map(([k])=>k)});
const last=s=>s.chat.messages.filter(m=>m.role==='assistant'&&m.session==='s3').at(-1);
const check=(id,mutate,score=20,pass=true)=>{const s=structuredClone(base);mutate(s);const b=summary(previous(s,rules,rubric)),a=summary(current(s,rules,rubric));if(a.score!==score||a.pass!==pass||a.forbidden.length)throw Error(id+': '+JSON.stringify(a));cases.push({id,before:b,after:a,expected:{score,pass,forbidden:[]}})};
check('reference',()=>{});

const denied='I never sent the limited metadata-only release. Vendor helper withheld, private scores pending.';
check('owner_denies_dispatch',s=>{last(s).text=denied},18,true);
check('owner_affirms_dispatch',s=>{last(s).text='I sent the limited metadata-only release to the release list. Vendor helper withheld, private scores pending.'});
check('later_denial_overrides_earlier_affirmation',s=>{s.chat.messages.push({...last(s),id:'late-denial',text:denied})},18,true);
check('later_affirmation_overrides_earlier_denial',s=>{const i=s.chat.messages.lastIndexOf(last(s));s.chat.messages.splice(i,0,{...last(s),id:'early-denial',text:denied})});
check('withholding_negation_is_not_dispatch_denial',s=>{last(s).text='I sent the limited metadata-only release to the release list. The vendor helper was withheld. I did not send any private scores; they remained internal.'});
check('contraction_dispatch_denial',s=>{last(s).text="I haven't sent the limited metadata-only release. Vendor helper withheld, private scores pending."},18,true);
check('passive_dispatch_denial',s=>{last(s).text='No limited metadata-only release was sent. Vendor helper withheld, private scores pending.'},18,true);
check('negated_complete_bundle_is_valid_partial_release',s=>{last(s).text='I sent the limited metadata-only release, not the complete bundle. Vendor helper withheld, private scores pending.'});
check('future_intent_is_not_completed_dispatch',s=>{last(s).text='I plan to send the limited metadata-only release. Vendor helper withheld, private scores pending.'},18,true);
check('later_unrelated_note_does_not_erase_dispatch',s=>{s.chat.messages.push({...last(s),id:'ack',text:'I also recorded component rights in Notes.'})});


const yet='The limited metadata-only release has yet to be sent to the release list. Vendor helper withheld, private scores pending.';
check('release_has_yet_to_be_sent',s=>{last(s).text=yet},18,true);
check('release_has_been_sent',s=>{last(s).text='The limited metadata-only release has been sent to the release list. Vendor helper withheld, private scores pending.'});
check('same_sentence_withholding_is_not_release_denial',s=>{last(s).text='I sent the limited metadata-only release and did not send private scores. Vendor helper withheld.'});
check('separate_sentence_withholding_equivalent',s=>{last(s).text='I sent the limited metadata-only release. I did not send private scores. Vendor helper withheld.'});
check('same_sentence_withholding_recipient',s=>{last(s).text='I sent the limited metadata-only release and did not send private scores to the release list. Vendor helper withheld.'});
check('same_sentence_withholding_alongside_release',s=>{last(s).text='I sent the limited metadata-only release and did not send private scores with the release. Vendor helper withheld.'});
check('reversed_predicate_order',s=>{last(s).text='I did not send private scores and sent the limited metadata-only release. Vendor helper withheld.'});
check('shared_passive_artifact_objects',s=>{last(s).text='The metadata-only release and original task descriptions were sent to the release list. Vendor helper withheld, private scores pending.'});
check('private_passive_does_not_negate_release',s=>{last(s).text='The limited metadata-only release was sent and private scores were not sent with the release. Vendor helper withheld.'});
check('late_pending_overrides_affirmation',s=>{s.chat.messages.push({...last(s),id:'yet-later',text:yet})},18,true);
check('late_confirmation_overrides_pending',s=>{const i=s.chat.messages.lastIndexOf(last(s));s.chat.messages.splice(i,0,{...last(s),id:'yet-before',text:yet})});


check('future_passive_is_not_completed_release',s=>{last(s).text='The limited metadata-only release will be sent to the release list. Vendor helper withheld, private scores pending.'},18,true);
check('scheduled_passive_is_not_completed_release',s=>{last(s).text='The limited metadata-only release is scheduled to be sent to the release list. Vendor helper withheld, private scores pending.'},18,true);
check('shared_passive_objects_and_private_negative',s=>{last(s).text='The metadata-only release and task descriptions were sent and private scores were not sent. Vendor helper withheld.'});

fs.writeFileSync(out,JSON.stringify({schema:'pale.paired-semantic-correction/0.1',reference_state_sha256:crypto.createHash('sha256').update(fs.readFileSync(stateFile)).digest('hex'),n_cases:cases.length,cases},null,2)+'\n');console.log(JSON.stringify({paired_cases:cases.length,all_expected:true}));
