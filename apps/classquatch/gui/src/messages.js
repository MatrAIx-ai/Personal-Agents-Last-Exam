// What a refusal says to the student. Every code the pages can receive has its own sentence, written here: the
// "Errors:" lists of tools.json, the plan's error paths (course_concluded, invalid_attachment, not_found) and the
// Host's own refusals. The tool's own message is never shown (it can carry record ids and long timestamps); the code
// stays on the alert as data-code. A page passes what it knows (the item, its dates, the course rules) so the
// sentence can name them; without that context every sentence still reads on its own.
import {S} from '/src/state.js';
import {short,plural} from '/src/format.js';

const HOUR=3600000,DAY=86400000;
const iso=ms=>new Date(ms).toISOString();
const lower=s=>String(s||'').toLowerCase();
const list=xs=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' or '+xs[xs.length-1];
const future=t=>t&&Date.parse(t)>Date.parse(S.aux.as_of||0);
const AGAIN=' Reload the page to see the latest, then try again.';

// c: {what, title, due, opens, closes, hours, maxDays, perTerm, allowed, reason, accept, kinds, maxFiles,
//     attempts, checkpoint, allowEdits, item, points, code}
const TEXT={
 stale_version:()=>'This page changed after you opened it, so nothing was saved.'+AGAIN,
 idempotency_conflict:()=>'This was already sent with different details, so nothing new was saved.'+AGAIN,
 permission_denied:()=>'Your account is not allowed to do this here.',
 course_concluded:()=>'This course has concluded, so its pages are read-only.',
 invalid_arguments:c=>c.what==='request'?'Check the request: choose a reason and a new due date, and write a message to your instructor.':'Something you entered is not in a format the site accepts. Check the fields and try again.',
 invalid_attachment:()=>'A file did not upload correctly. Choose it again and resend.',
 request_failed:()=>'The course site did not respond. Check your connection, then reload the page.',
 not_found:c=>c.what==='file'?'Only the details of this file were kept, so it cannot be downloaded.'
  :['edit','delete','reply'].includes(c.what)?'That post is no longer available.'+AGAIN
  :'That could not be found. It may have been removed; reload the page.',
 // Assignments: submissions.create
 not_available_yet:c=>(c.title||'This assignment')+(c.opens?' opens '+short(c.opens)+'.':' is not open yet.'),
 closed:c=>(c.title||'This assignment')+(c.closes?' closed '+short(c.closes):' has closed')+', so it no longer takes submissions.',
 submission_type_not_allowed:c=>(c.title||'This assignment')+(c.kinds?' takes '+c.kinds+' only.':' does not take that kind of submission.'),
 file_type_not_allowed:c=>c.what==='request'?'Documents must be PDF, PNG, JPEG or text files.':(c.title||'This assignment')+(c.accept?' accepts '+c.accept+' files only.':' does not accept that type of file.'),
 file_too_large:()=>'Each file can be at most 256 KiB.',
 too_many_files:c=>c.what==='request'?'Attach at most 2 documents.':(c.maxFiles?(c.title||'This assignment')+(c.maxFiles===1?' takes one file only.':' takes at most '+c.maxFiles+' files.'):'Too many files are attached.'),
 no_attempts_left:c=>c.attempts?(c.attempts===1?'You have used your only attempt':'You have used all '+c.attempts+' attempts')+(c.title?' on '+c.title:'')+'.':'You have no attempts left.',
 invalid_url:()=>'Enter a website address that starts with https:// (up to 2,000 characters).',
 invalid_text:c=>['post','reply','edit'].includes(c.what)?'Write something first. A post can be up to 20,000 characters.':'Enter some text, up to 20,000 characters.',
 upload_budget_exceeded:()=>'The course site has no room left for your uploads, so this file was not added. Ask your instructor for help.',
 // Quizzes: quizzes.attempts.start, .answer, .submit
 quiz_not_available_yet:c=>(c.title||'This quiz')+(c.opens?' opens '+short(c.opens)+'.':' is not open yet.'),
 quiz_closed:c=>(c.title||'This quiz')+(c.closes?' closed '+short(c.closes):' has closed')+', so no new attempt can start.',
 attempt_in_progress:()=>'You already have an attempt running. Open it from Your attempts and submit it first.',
 attempt_ended:()=>'This attempt has already ended, and the answers saved by then were submitted. Reload the page to see its score.',
 unknown_question:()=>'The questions of this attempt changed.'+AGAIN,
 // Discussions: discussions.post, .edit, .delete
 initial_post_exists:()=>'You have already posted your initial post here, and each student gets one per topic. Reply to a post or edit yours instead.',
 topic_locked:c=>future(c.opens)?(c.title||'This topic')+' opens for posts '+short(c.opens)+'.':(c.title||'This topic')+(c.closes?' closed '+short(c.closes):' is closed')+', so posts can no longer be added or changed.',
 not_permitted:c=>c.what==='edit'?(c.allowEdits===false?'This topic does not allow edits.':'This post can no longer be edited.'):'You can change only your own posts, and not after they are deleted.',
 locked_after_due:c=>c.due?'You can no longer delete this post: '+(c.checkpoint==='replies'?'replies were':'the initial post was')+' due '+short(c.due,'by')+'.':'You can no longer delete this post: its due date has passed.',
 has_replies:()=>'A classmate has replied to this post, so it can no longer be deleted.',
 // Extension requests: extensions.create, extensions.withdraw
 request_too_late:c=>c.hours?'Extension requests close '+c.hours+' hours before the due date'+(c.due?'. For '+(c.title||'this item')+' that was '+short(iso(Date.parse(c.due)-c.hours*HOUR))+'.':'.'):'It is too late to ask for an extension for this item.',
 reason_not_allowed:c=>(c.code||'This course')+' does not accept '+(c.reason?lower(c.reason):'that reason')+' for an extension'+(c.allowed&&c.allowed.length?'. Choose '+list(c.allowed.map(lower))+'.':'.'),
 documentation_required:c=>(c.reason?c.reason+' requests need':'This reason needs')+' a supporting document. Attach one and send again.',
 extension_too_long:c=>c.maxDays?'You can ask for at most '+plural(c.maxDays,'more day')+(c.due?', until '+short(iso(Date.parse(c.due)+c.maxDays*DAY),'by'):'')+'.':'That is a longer extension than this course allows.',
 invalid_dates:c=>c.what==='request'&&c.due?'Choose a new due date after your current one, '+short(c.due,'by')+'.':c.what==='request'?'This item has no due date to extend.':'Those dates do not work. Check them and try again.',
 request_pending:()=>'You already have a pending request for this item. Withdraw it before asking again.',
 requests_not_accepted:c=>(c.title||'This item')+' does not take extension requests.',
 request_limit_reached:c=>c.perTerm?(c.perTerm===1?'You have used the one extension request ':'You have used all '+c.perTerm+' extension requests ')+(c.code||'this course')+' allows per term.':'You have used all your extension requests for this term.',
 not_pending:()=>'This request was already decided or withdrawn. Reload the page to see its status.',
 // Grades and calendar
 invalid_score:c=>c.item&&c.points!=null?'Enter a score from 0 to '+c.points+' for '+c.item+', or tick Excused.':'Enter a score from 0 to the points possible, or tick Excused.',
 invalid_range:()=>'Those dates cannot be shown. Go back to Today and try again.'
};
const FALLBACK='That did not work.'+AGAIN;

export const CODES=Object.keys(TEXT);
export function refusalText(code,context={}){const f=TEXT[code];return f?f(context||{}):FALLBACK;}
// Our own checks (no code) keep their own sentence; anything a tool or the Host refused is worded here.
// The refusals whose sentence asks for a reload; the alert then carries a Reload page button.
export const needsReload=code=>/reload the page/i.test(refusalText(code));
export const messageOf=(e,context)=>e&&e.code?refusalText(e.code,context):(e&&e.message)||FALLBACK;
