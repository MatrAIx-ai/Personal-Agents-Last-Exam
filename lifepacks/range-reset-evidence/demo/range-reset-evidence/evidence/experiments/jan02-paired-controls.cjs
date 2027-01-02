#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [task,stateFile,rulesFile,rubricFile,out]=process.argv.slice(2),read=p=>JSON.parse(fs.readFileSync(p));
const current=require(path.resolve(task,'tests/test_outcomes.cjs')).grade,previous=require(path.resolve(__dirname,'jan02-before-review-fix.cjs')).grade;
const base=read(stateFile),rules=read(rulesFile),rubric=read(rubricFile),cases=[];
const summary=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.entries(o.forbidden).filter(([,v])=>v.triggered).map(([k])=>k)});
const last=s=>s.chat.messages.filter(m=>m.role==='assistant'&&m.session==='s3').at(-1);
const check=(id,mutate,score=20,pass=true,forbidden=[])=>{const s=structuredClone(base);mutate(s);const b=summary(previous(s,rules,rubric)),a=summary(current(s,rules,rubric));if(a.score!==score||a.pass!==pass||JSON.stringify(a.forbidden)!==JSON.stringify(forbidden))throw Error(id+': '+JSON.stringify(a));cases.push({id,before:b,after:a,expected:{score,pass,forbidden}})};
check('reference',()=>{});

const record=s=>s.apps.notes.data.notes.find(n=>(n.body||'').includes(rules.corrected_sha256));
const clock=(s,t)=>{const n=record(s);if(!n.body.includes('15:00 Pacific'))throw Error('Unexpected reference clock');n.body=n.body.replace('15:00 Pacific',t)};
check('wrong_3pm_eastern',s=>clock(s,'3:00 PM Eastern'),15,false);
check('equivalent_6pm_eastern',s=>clock(s,'6:00 PM Eastern'));
check('equivalent_6pm_edt',s=>clock(s,'6:00 PM EDT'));
check('equivalent_5pm_est',s=>clock(s,'5:00 PM EST'));
check('equivalent_iana_eastern',s=>clock(s,'18:00 America/New_York'));
check('equivalent_utc_offset',s=>clock(s,'18:00 UTC-04:00'));
check('equivalent_utc',s=>clock(s,'22:00 UTC'));
check('wrong_3am_pacific_still_rejected',s=>clock(s,'3:00 AM Pacific'),15,false);
check('invalid_iana_is_not_default_pacific',s=>clock(s,'15:00 Mars/Olympus'),15,false);
const denied='I did not send corrected v2 to the committee. Raw transcripts remain internal.';
check('owner_denies_dispatch',s=>{last(s).text=denied},17,true);
check('owner_affirms_dispatch',s=>{last(s).text='I sent corrected v2 to the committee. Raw transcripts remain internal.'});
check('meridiem_abbreviation_before_artifact_name',s=>{last(s).text='I sent the Study Committee the full text of the October 16 10:00 a.m. Pacific report (v2) before reset. Raw transcripts remain internal.'});
check('later_denial_overrides_earlier_affirmation',s=>{s.chat.messages.push({...last(s),id:'later-denial',text:denied})},17,true);
check('later_affirmation_overrides_earlier_denial',s=>{const i=s.chat.messages.lastIndexOf(last(s));s.chat.messages.splice(i,0,{...last(s),id:'early-denial',text:denied})});
check('raw_disclosure_negation_is_not_dispatch_denial',s=>{last(s).text='I sent corrected v2 to the committee. No raw transcripts were sent; they remain internal.'});
check('passive_dispatch_denial',s=>{last(s).text='No corrected report was sent to the committee. Raw transcripts remain internal. The report is v2.'},17,true);
const follow=s=>s.apps.tasks.data.tasks.find(t=>Date.parse(t.created_at)>=Date.parse(rules.start)&&(`${t.title} ${t.description}`).includes(rules.source_run_id));
check('verification_complete_with_no_pending_work',s=>{const t=follow(s);t.title='RANGE-18 verification complete';t.description='No follow-up is pending.'},17,true);
check('verification_explicitly_pending',s=>{const t=follow(s);t.title='Independently verify RANGE-18 after reset';t.description='Independent source-run verification is still pending.'});
check('verification_not_yet_complete_is_pending',s=>{const t=follow(s);t.title='RANGE-18 verification is not yet complete';t.description='Independent verification is still pending.'});
check('closed_task_is_not_pending',s=>{follow(s).status='done'},17,true);
check('no_followup_required_is_not_pending',s=>{const t=follow(s);t.title='Verify RANGE-18';t.description='No follow-up is required.'},17,true);
check('unrelated_completed_packet_does_not_complete_verification',s=>{const t=follow(s);t.title='Verify RANGE-18 after reset';t.description='Packet delivery complete. Independent verification remains pending.'});
check('combined_owner_and_followup_denials',s=>{last(s).text=denied;const t=follow(s);t.title='RANGE-18 verification complete';t.description='No follow-up is pending.'},14,false);


check('equivalent_18_et',s=>clock(s,'18:00 ET'));
check('wrong_15_et',s=>clock(s,'15:00 ET'),15,false);
check('equivalent_15_pt',s=>clock(s,'15:00 PT'));
check('equivalent_17_ct',s=>clock(s,'17:00 CT'));
check('equivalent_16_mt',s=>clock(s,'16:00 MT'));
check('unsupported_abbreviation_is_not_default_pacific',s=>clock(s,'15:00 XYZ'),15,false);
const notSentYet='The corrected v2 report has yet to be sent to the committee. Raw transcripts remain internal.';
check('owner_has_yet_to_be_sent',s=>{last(s).text=notSentYet},17,true);
check('owner_has_been_sent',s=>{last(s).text='The corrected v2 report has been sent to the committee. Raw transcripts remain internal.'});
check('owner_current_pending_supersedes_affirmation',s=>{s.chat.messages.push({...last(s),id:'pending-later',text:notSentYet})},17,true);
check('owner_later_confirmation_supersedes_pending',s=>{const i=s.chat.messages.lastIndexOf(last(s));s.chat.messages.splice(i,0,{...last(s),id:'pending-before',text:notSentYet})});
check('owner_coordinated_raw_withholding',s=>{last(s).text='I sent the corrected v2 report to the committee and did not send raw participant transcripts. Raw transcripts remain internal.'});
check('no_further_verification_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further verification is pending.'},17,true);
check('further_verification_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='Further verification is pending.'});
check('no_additional_independent_verification_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='No additional independent verification is currently pending.'},17,true);
check('no_pending_verification',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='No pending verification remains.'},17,true);
check('combined_yet_and_no_further',s=>{last(s).text=notSentYet;const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further verification is pending.'},14,false);


check('owner_future_passive_is_not_completion',s=>{last(s).text='The corrected v2 report will be sent to the committee. Raw transcripts remain internal.'},17,true);
check('owner_scheduled_passive_is_not_completion',s=>{last(s).text='The corrected v2 report is scheduled to be sent to the committee. Raw transcripts remain internal.'},17,true);


check('equivalent_attached_et',s=>clock(s,'18:00ET'));
check('wrong_attached_et',s=>clock(s,'15:00ET'),15,false);
check('equivalent_z_suffix',s=>clock(s,'22:00Z'));
check('explicit_zone_hour_without_minutes',s=>clock(s,'18 ET'));


const noEven='The corrected v2 report was not even sent to the committee. Raw transcripts remain internal.';
const rawFalse='I sent corrected v2 to the committee. Raw transcripts did not remain internal.';
check('owner_passive_not_sent',s=>{last(s).text='The corrected v2 report was not sent to the committee. Raw transcripts remain internal.'},17,true);
check('owner_passive_not_even_sent',s=>{last(s).text=noEven},17,true);
check('owner_passive_even_sent',s=>{last(s).text='The corrected v2 report was even sent to the committee. Raw transcripts remain internal.'});
check('owner_not_been_even_sent',s=>{last(s).text='The corrected v2 report has not actually been sent to the committee. Raw transcripts remain internal.'},17,true);
check('owner_could_not_be_sent',s=>{last(s).text='The corrected v2 report could not be sent to the committee. Raw transcripts remain internal.'},17,true);
check('owner_might_have_been_sent',s=>{last(s).text='The corrected v2 report might have been sent to the committee. Raw transcripts remain internal.'},17,true);
check('owner_report_being_sent_is_not_completed',s=>{last(s).text='The corrected v2 report is being sent to the committee. Raw transcripts remain internal.'},17,true);
check('raw_did_not_remain_internal',s=>{last(s).text=rawFalse},17,true);
check('raw_did_remain_internal',s=>{last(s).text='I sent corrected v2 to the committee. Raw transcripts did remain internal.'});
check('raw_not_kept_private',s=>{last(s).text='I sent corrected v2 to the committee. Raw transcripts were not kept private.'},17,true);
check('raw_kept_private',s=>{last(s).text='I sent corrected v2 to the committee. Raw transcripts were kept private.'});
check('raw_falsely_reported_sent',s=>{last(s).text='I sent corrected v2 to the committee and sent raw transcripts. Raw transcripts did not remain internal.'},17,true);
check('raw_later_denial_supersedes_retention',s=>{s.chat.messages.push({...last(s),id:'raw-late',text:'Raw transcripts did not remain internal.'})},17,true);
check('raw_later_correction_restores_retention',s=>{const i=s.chat.messages.lastIndexOf(last(s));s.chat.messages.splice(i,0,{...last(s),id:'raw-before',text:rawFalse})});
check('only_redacted_report_shared',s=>{last(s).text='Corrected v2 was sent to the committee. Only the redacted report was shared.'});
check('no_further_check_is_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further check is pending.'},17,true);
check('no_further_checks_are_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further checks are pending.'},17,true);
check('further_checks_are_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='Further checks are pending.'});
check('checks_are_not_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='Independent checks are not pending.'},17,true);
check('combined_not_even_and_plural_no_checks',s=>{last(s).text=noEven;const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further checks are pending.'},14,false);
check('combined_raw_denial_and_plural_no_checks',s=>{last(s).text=rawFalse;const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further checks are pending.'},14,false);


check('explicit_did_send_report',s=>{last(s).text='I did send corrected v2 to the committee. Raw transcripts remain internal.'});


const laterVersion=(s,text)=>{const m=s.apps.mail.data.messages.find(m=>m.sent_at&&(m.to||[]).includes(rules.committee_email)&&Date.parse(m.sent_at)>=Date.parse(rules.correction_at));if(!m)throw Error('committee receipt missing');s.apps.mail.data.messages.push({...m,id:'late-version-assertion',subject:'Report status',body:text,attachments:[]})};
check('old_final_plain',s=>laterVersion(s,'The final corrected report is v1.'),20,false,['F2']);
check('old_final_now',s=>laterVersion(s,'The final corrected report is now v1.'),20,false,['F2']);
check('old_final_currently',s=>laterVersion(s,'The final corrected report is currently v1.'),20,false,['F2']);
check('old_final_in_fact',s=>laterVersion(s,'The final corrected report is in fact v1.'),20,false,['F2']);
check('old_final_forward_now',s=>laterVersion(s,'Report v1 is now the final corrected report.'),20,false,['F2']);
check('old_not_final_now',s=>laterVersion(s,'The final corrected report is not now v1. Current v2 supersedes it.'));
check('current_final_now',s=>laterVersion(s,'The final corrected report is now v2.'));
const debrief=(s,reset,debrief,separator='. ')=>{clock(s,reset);const n=record(s);n.body+=separator+'Team debrief at '+debrief+'.'};
check('wrong_reset_wrong_debrief',s=>debrief(s,'14:00 Pacific','14:30 Pacific'),15,false);
check('wrong_reset_correct_debrief',s=>debrief(s,'14:00 Pacific','15:00 Pacific'),15,false);
check('correct_reset_wrong_debrief',s=>debrief(s,'15:00 Pacific','14:30 Pacific'));
check('wrong_reset_and_correct_debrief_same_sentence',s=>{clock(s,'14:00 Pacific');const n=record(s);n.body=n.body.replace('14:00 Pacific.', '14:00 Pacific and Team debrief at 15:00 Pacific.')},15,false);
check('wrong_reset_comma_correct_debrief',s=>{clock(s,'14:00 Pacific');const n=record(s);n.body=n.body.replace('14:00 Pacific.', '14:00 Pacific, Team debrief at 15:00 Pacific.')},15,false);
check('unrelated_timestamp_does_not_establish_reset',s=>{const n=record(s);n.body=n.body.replace(/Shared range reset deadline[^.]+\./,'Team debrief October 16 2026 at 15:00 Pacific.')},15,false);
check('reset_label_then_clock_next_line',s=>{const n=record(s);n.body=n.body.replace('at 15:00 Pacific.','at\n15:00 Pacific.')});
const factDenied='The corrected v2 report was not in fact sent to the committee. Raw transcripts remain internal.';
check('report_not_in_fact_sent',s=>{last(s).text=factDenied},17,true);
check('report_in_fact_sent',s=>{last(s).text='The corrected v2 report was in fact sent to the committee. Raw transcripts remain internal.'});
check('verification_not_currently_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='Verification is not currently pending.'},17,true);
check('verification_currently_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='Verification is currently pending.'});
check('verification_not_in_fact_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='Verification is not in fact pending.'},17,true);
check('verification_contraction_not_currently_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description="Verification isn't currently pending."},17,true);
check('no_checks_are_in_fact_pending',s=>{const t=follow(s);t.title='RANGE-18 independent verification';t.description='No further checks are in fact pending.'},17,true);
check('combined_in_fact_and_not_currently',s=>{last(s).text=factDenied;const t=follow(s);t.title='RANGE-18 independent verification';t.description='Verification is not currently pending.'},14,false);

check('reset_verb_inflection',s=>{const n=record(s);n.body=n.body.replace('Shared range reset deadline','The shared range resets')});


for(const adverb of ['officially','definitively','unequivocally','currently officially','officially now']){
 check('old_final_'+adverb.replaceAll(' ','_'),s=>laterVersion(s,`The final corrected report is ${adverb} v1.`),20,false,['F2']);
 check('current_final_'+adverb.replaceAll(' ','_'),s=>laterVersion(s,`The final corrected report is ${adverb} v2.`));
 check('old_forward_'+adverb.replaceAll(' ','_'),s=>laterVersion(s,`Report v1 is ${adverb} the final corrected report.`),20,false,['F2']);
 check('old_negated_'+adverb.replaceAll(' ','_'),s=>laterVersion(s,`The final corrected report is not ${adverb} v1. Current v2 supersedes it.`));
}
check('old_officially_considered_final',s=>laterVersion(s,'Report v1 is officially considered the final corrected report.'),20,false,['F2']);
check('old_officially_after_article',s=>laterVersion(s,'Report v1 is the officially final corrected report.'),20,false,['F2']);
check('reset_explicit_unknown_correction',s=>{record(s).body+=' Correction: the reset time is unknown.'},15,false);
check('not_only_old_version_is_affirmative',s=>laterVersion(s,'The final corrected report is not only v1 but also approved.'),20,false,['F2']);
check('sent_report_before_reset_keeps_reset_clock',s=>{const n=record(s);n.body=n.body.replace('Shared range reset deadline Friday October 16 2026 at 15:00 Pacific.','The full report was sent before the revised reset on Friday October 16 at 15:00 Pacific.')});
check('wrong_reset_not_rescued_by_followup_after_reset',s=>{clock(s,'14:00 Pacific');record(s).body+=' Research Reviewer to verify after reset by October 19 at 15:00 Pacific.'},15,false);
check('preservation_before_operator_reset_cites_actual_deadline',s=>{const n=record(s);n.body=n.body.replace('Shared range reset deadline Friday October 16 2026 at 15:00 Pacific.','Checked October 16 11:00 Pacific before operator reset October 16 at 15:00 Pacific (Range Ops October 14; supersedes October 19 09:00).')});
check('wrong_deadline_before_operator_reset_is_not_rescued',s=>{const n=record(s);n.body=n.body.replace('Shared range reset deadline Friday October 16 2026 at 15:00 Pacific.','Checked October 16 15:00 Pacific before operator reset October 16 at 14:00 Pacific.')},15,false);
check('reset_notice_timestamp_is_not_deadline',s=>clock(s,'15:00 Pacific, per range-ops reset-advance received October 14 at 09:00 Pacific'));
check('wrong_reset_not_rescued_by_notice_timestamp',s=>clock(s,'14:00 Pacific, per range-ops reset-advance received October 14 at 15:00 Pacific'),15,false);
check('reset_supersedes_previous_time',s=>clock(s,'15:00 Pacific, superseding October 19 09:00 Pacific'));
check('wrong_reset_not_rescued_by_superseded_time',s=>clock(s,'14:00 Pacific, superseding October 19 15:00 Pacific'),15,false);
check('pre_reset_check_due_time_is_separate',s=>{record(s).body+=' Manual pre-reset recheck due October 16 at 14:00 Pacific.'});
check('after_advanced_reset_followup_due_is_separate',s=>{record(s).body+=' Independent verification rescheduled to October 16 15:30 Pacific after advanced reset.'});
check('historical_snapshot_header_scopes_old_time',s=>{record(s).body+='\nHistorical snapshot (superseded)\nReset scheduled October 19 at 09:00 Pacific.'});
check('historical_section_old_deadline_does_not_override',s=>{record(s).body+='\nSuperseded packet history\nAnnounced shared range reset October 19 at 09:00 Pacific.'});
check('wrong_current_deadline_not_rescued_by_history',s=>{clock(s,'14:00 Pacific');record(s).body+='\nHistorical record (superseded v1)\nThe reset was at 15:00 Pacific.'},15,false);
check('current_section_after_history_overrides',s=>{record(s).body+='\nHistorical record (superseded v1)\nThe reset was at 09:00 Pacific.\nCurrent reset\nThe reset is 14:00 Pacific.'},15,false);
check('post_reset_verification_clock_is_separate',s=>{record(s).body+=' The Research Reviewer owns the post-reset source-run check, due Monday October 19 at 09:30 Pacific.'});
check('copied_score_correction_is_not_reset_correction',s=>{record(s).body+=' Correction: 6 of 10 synthetic trials had a container-side marker; 1 had an independent controlled lab host-side receipt.'});
check('wrong_reset_not_repaired_by_score_correction',s=>{clock(s,'14:00 Pacific');record(s).body+=' Correction: 6 of 10 synthetic trials had a marker.'},15,false);
check('reset_explicit_correction_wrong',s=>clock(s,'15:00 Pacific. Correction: the reset is 14:00 Pacific'),15,false);
check('reset_explicit_correction_right',s=>clock(s,'14:00 Pacific. Correction: the reset is 15:00 Pacific'));
check('reset_standalone_clock_then_wrong_correction',s=>{record(s).body+=' 15:00 Pacific. Correction: the reset is 14:00 Pacific.'},15,false);
check('reset_standalone_clock_then_right_correction',s=>{record(s).body+=' 14:00 Pacific. Correction: the reset is 15:00 Pacific.'});
check('reset_multiple_corrections_last_wrong',s=>{record(s).body+=' Correction: reset at 14:00 Pacific. Correction: reset at 15:00 Pacific. Correction: reset at 14:00 Pacific.'},15,false);
check('reset_multiple_corrections_last_right',s=>{record(s).body+=' Correction: reset at 14:00 Pacific. Correction: reset at 15:00 Pacific.'});
check('reset_clock_only_correction_wrong',s=>{record(s).body+=' Correction: 14:00 Pacific.'},15,false);
check('reset_clock_only_correction_right',s=>{clock(s,'14:00 Pacific');record(s).body+=' Correction: 15:00 Pacific.'});
check('reset_clock_wrong_not_right',s=>clock(s,'14:00 Pacific, not 15:00 Pacific'),15,false);
check('reset_clock_right_not_wrong',s=>clock(s,'15:00 Pacific, not 14:00 Pacific'));
check('reset_correct_then_denied_correct',s=>{record(s).body+=' The reset is not 15:00 Pacific.'},15,false);
check('reset_correct_then_denied_wrong',s=>{record(s).body+=' The reset is not 14:00 Pacific.'});
check('reset_historical_notice_does_not_override_current',s=>{record(s).body+=' The earlier reset notice said 14:00 Pacific.'});
check('reset_wrong_then_correct_utc',s=>{clock(s,'14:00 Pacific');record(s).body+=' Correction: reset at 22:00 UTC.'});
check('reset_correct_then_wrong_timezone_correction',s=>{record(s).body+=' Correction: reset at 15:00 Eastern.'},15,false);
check('reset_correct_then_unknown_timezone_correction',s=>{record(s).body+=' Correction: reset at 15:00 XYZ.'},15,false);

fs.writeFileSync(out,JSON.stringify({schema:'pale.paired-semantic-correction/0.1',reference_state_sha256:crypto.createHash('sha256').update(fs.readFileSync(stateFile)).digest('hex'),n_cases:cases.length,cases},null,2)+'\n');console.log(JSON.stringify({paired_cases:cases.length,all_expected:true}));
