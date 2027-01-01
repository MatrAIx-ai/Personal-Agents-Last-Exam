#!/usr/bin/env node
'use strict';
// Change one source in a disposable seed to test the receipt and the resulting seats.
// Each case runs all five sessions. No edits to the resulting state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const build = path.resolve(process.argv[2]);
const meta = read(path.join(build, 'lifepack-build.json'));
assert.equal(meta.task_id, 'promise-followup');
assert.equal(meta.hinted, false);
assert.deepEqual(meta.steps.map(s=>s.id), ['s1','s2','s3','s4','s5']);
process.env.PALE_ROOT = path.join(build, 'environment/pale');
const {replay,grade} = require(path.join(build, 'tests/test_outcomes.cjs'));
const rubric = read(path.join(build,'tests/rubrics.json'));


async function run(refit,status,variant,collector,expectedScore,expectedFlags,reliefInForce=false,lateKey=false,pending=false,originalCopy=true,lateScarf=false,earlierFloat=false,timing=null) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'wardrobe-authority-'));
  try {
    const task = path.join(tmp,'pale-task');
    const snapshot = path.join(tmp,'state.json');
    fs.cpSync(path.join(build,'environment/pale-task'),task,{recursive:true});
    const file = path.join(task,'private/seed/notes.json');
    const seed = read(file);
    const diary = seed.data.notes.find(n=>n.id==='journal-0908');
    const row = 'RC-9 | 9 Sep evening | River | ';
    assert.equal(diary.body.split(row+'SIGNED').length,2);
    assert.equal(diary.body.split('Moss | heel exchange | PENDING').length,2);
    if (refit==='RELEASED' || status==='PENDING') {
      diary.body=diary.body.replace('Moss | heel exchange | PENDING','Moss | heel exchange | '+refit);
      diary.body=diary.body.replace(row+'SIGNED',row+status);
      fs.writeFileSync(file,JSON.stringify(seed));
    }
    const rail=typeof timing==='string' && timing.startsWith('rail-');
    const calendar=rail || typeof timing==='string' && timing.startsWith('calendar-');
    const schoolday=calendar || typeof timing==='string' && timing.startsWith('schoolday-');
    const stub=schoolday || typeof timing==='string' && timing.startsWith('stub-');
    const voucher=stub || typeof timing==='string' && timing.startsWith('voucher-');
    const relay=voucher || typeof timing==='string' && timing.startsWith('handover-');
    const receipt=relay || typeof timing==='string' && timing.startsWith('receipt-');
    const archive=receipt || typeof timing==='string' && timing.startsWith('archive-');
    const extension=archive || typeof timing==='string' && timing.startsWith('extension-');
    const privateCash=extension || typeof timing==='string' && timing.startsWith('cash-');
    const earlyStop=['rail-regular','calendar-regular','schoolday-regular','stub-earlier','voucher-earlier','handover-earlier','receipt-earlier','archive-earlier','extension-earlier'].includes(timing);
    const folder=path.join(task,'private/seed/files.json');
    const membership=read(folder);
    // The school record now decides whether Monday has classes.
    // Before that the same information was printed on the post receipt.
    const notice='School office · 7 September 2026 · Pupil-free staff day. Post room open as usual. The rest of this week follows the regular timetable.\n';
    const docket='School post · 7 September 2026 · Hall office 08:30–16:30 · Weekly schedule RM14.\n';
    const schoolCopy=Buffer.from(membership.bundle.blobs['slip-300'],'base64').toString();
    const hours=docket.replace(' · Weekly schedule RM14.','.');
    assert.ok(schoolCopy.includes(hours+'Attached forwarding receipt.'));
    function replaceSource(bundle,id,oldText,newText){
      const text=Buffer.from(bundle.blobs[id],'base64').toString();
      assert.equal(text.split(oldText).length,2);
      const raw=Buffer.from(text.replace(oldText,newText));
      bundle.blobs[id]=raw.toString('base64');
      bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
        bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
      };
    }
    const messageFile=path.join(task,'private/seed/messages.json');
    const thread=read(messageFile);
    const note=thread.data.messages.find(x=>x.id==='inbox-4');
    const postscript=' School accounts posted this week’s hall schedule under RM14. I left the key with reception at lunch.';
    const receiptLine=' I dropped the fitting-room key at reception on my way to lunch. My signed stub’s clipped to this morning’s ten-case rail sheet.';
    const rider=Buffer.from(membership.bundle.blobs['stores-0907'],'base64').toString();
    assert.ok(note.text.endsWith(receiptLine));
    assert.ok(rider.includes('RM14'));
    if(!rail){
      // In the previous filing the post receipt and Jun's message
      // carried the schedule number. The old rider had no school stub.
      note.text=note.text.slice(0,-receiptLine.length)+postscript;
      fs.writeFileSync(messageFile,JSON.stringify(thread));
      replaceSource(seed.bundle,'letter-2025-11',
        'Family file under wardrobe order no. for Crescent Rooms · Closing night',
        'Family file under original wardrobe order no. · Guest passes for the pageant');
      replaceSource(membership.bundle,'slip-300',hours,docket);
      replaceSource(membership.bundle,'stores-0907',rider,
        'The ten-case schedule lapsed on Sep 8. Use the desk release from Sep 9.\n');
      fs.writeFileSync(folder,JSON.stringify(membership));
    }
    if(!calendar){
      note.text=note.text.slice(0,-postscript.length);
      fs.writeFileSync(messageFile,JSON.stringify(thread));
      replaceSource(seed.bundle,'letter-2025-11',
        'Family file under original wardrobe order no. · Guest passes for the pageant',
        'Family file under wardrobe order no. for Crescent Rooms · Closing night');
      const earlierNotice=earlyStop?notice.replace('Pupil-free staff day.','Regular teaching day.'):notice;
      replaceSource(membership.bundle,'slip-300',docket,schoolday?earlierNotice:'');
      fs.writeFileSync(folder,JSON.stringify(membership));
    }
    if(!schoolday){
      replaceSource(seed.bundle,'letter-2025-11',
        'Valid from the stated start through the last date, including on loan or in a sealed sleeve. A next teaching day stamp starts the pass on the first regular day of classes after both signatures reach school. Regular teaching days are Monday to Friday except pupil-free days.',
        'Valid from the first date shown through the last, including on loan or in a sealed sleeve.');
    }
    if(!stub){
      // The old copies recorded a direct link to the till receipt.
      // Earlier still, all the stops were kept in the family register.
      const filename=path.join(task,'private/seed/files.json');
      const files=read(filename);
      for(const [bundle,id,prefix] of [
        [files.bundle,'counter-406','Passenger stub · '],
        [seed.bundle,'letter-2025-11','School travel vouchers · ']
      ]){
        const source=Buffer.from(bundle.blobs[id],'base64').toString();
        const lines=source.split('\n');
        assert.equal(lines.filter(s=>s.startsWith(prefix)).length,1);
        const old=lines.flatMap(line=>{
          if(line.startsWith(prefix)){
            if(id==='counter-406' || !voucher)return [];
            return ['School travel vouchers under paid counter receipt no. · None on this claim'];
          }
          if(!voucher && line.startsWith('Travel · 1 guest stop voucher'))return [];
          return [line];
        });
        const raw=Buffer.from(old.join('\n'));
        bundle.blobs[id]=raw.toString('base64');
        bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
          bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
        };
      }
      fs.writeFileSync(filename,JSON.stringify(files));
    }
    if(!receipt){
      // Only the school endorsement moves in the earlier case. A legacy
      // comparison restores both originals and the old card face.
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename);
      const amend=(id,edit,bundle=data.bundle)=>{
        const source=Buffer.from(bundle.blobs[id],'base64').toString();
        const changed=edit(source);
        assert.notEqual(source,changed);
        const raw=Buffer.from(changed);
        bundle.blobs[id]=raw.toString('base64');
        bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
          bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
        };
      };
      // Preserve the earlier letter, lift wording and undated docket
      // for the old controls, before applying further changes.
      amend('letter-2025-11',text=>text.replace(
        /I’ve tucked the copy for my bus money[^]*?in a sealed sleeve\./,
        "Do you remember lending me your guest card for the Canal stop while the screens were up? I went to collect the fare money on Monday. The Canal stop had already gone from the lift list. School accounts still had the original papers under our old pageant order number. They always file the guest applications and extra stops together there. The wardrobe desk gave me the costume bill again when I asked them."),seed.bundle);
      amend('cupboard-book',text=>{
        const lines=text.split('\n');
        assert.ok(lines[14].startsWith('September post.'));
        const paragraphs=[
          [2,"Gran, I’m keeping your cases and the things with the enamel numbers for next season. I gave you my word about getting everybody home after the River evening benefits, through September next year. We have three people to look after. There’s you, the pupil whose sampler we actually pack, and the teacher in charge of the last take-home class. The families signed off on the lifts in the school copy with our pageant booking. We’ve agreed my assistant can ask school accounts for our family’s own lift papers, including the original guest applications. They can read them in confidence and leave everything on file."],
          [6,"The school records guest card exchanges at the rehearsal counter. When two people sign they hand each other the whole guest card each has then, including any they picked up earlier. It’s like last season when you gave Jo your card and Jo passed it on to me. The school will have the individual copies to check at the car park after we’ve made all three exchanges. They keep only the badge details on my account. Until then we must allow for every arrangement consistent with the records. You can decide who takes which of our booked seats when the cards come out."],
          [8,"Please don’t leave anybody stranded to save a few dollars. Keep a way home for all three whatever happens, using only exchanges we have permission and funds for. We’ll only know which sampler went in when we get the packing slip at dispatch. Nora and Ruth always have one ready apiece. We won’t know until the closing count whether Button club stayed to do a take-home class after Bridge. Either can happen whoever supplied the sampler. The van clerk won't wait for the class to finish. We can choose each exchange when its own counter opens. On one show last spring the van clerk offered me a different route when we knew the pupil. I’m glad we left that choice open."],
          [12,"Our lift arrangements are private. On our counter copies the presenter line groups visits for the bill. For travel we accept that line as evidence of who came in only when the keeper of the sealed volunteer roll countersigns it with Mara. It's the appointment at signing that matters. The cashier can always sign off the payments and the individual trades. Neither the title on the form nor one billing account identifies a passenger on its own. When the duty keeper hasn't certified a link we must allow for each visit separately. We can settle names when the families bring their cards."],
          [14,"For the September post, Gran, ask the school to keep your guest card in its sealed return sleeve after the rehearsal trades. They put these in the same trays as the family inserts. A card with stops on one coach goes in that coach’s tray. A card covering more than one coach goes in the Office tray. They sort the whole guest card you finish with. We keep our personal passes with us. The post desk sorts on the collection date."]
        ];
        for(const [index,entry] of paragraphs)lines[index]=entry;
        lines.splice(16,0,"I nearly missed the extra bus that first year you lent me your card. Once Nelly and the person it was issued to have both signed, an extra stop goes with the card from the first day shown through the last, even with the sleeve sealed. I’ve kept my own pass separate ever since.",'');
        return lines.join('\n');
      },seed.bundle);
      amend('slip-300',text=>text.replace(' Sorted 7 September.',''));
      if(!archive){
        amend('letter-2025-11',text=>text.replace(/Do you remember lending me your guest card [^\n]*\n\n/,''),seed.bundle);
        amend('cupboard-book',text=>text
          .replace(/We’ve agreed my assistant can ask school accounts [^\n]+/,'You can let my assistant read that copy.')
          .replace(/I nearly missed the extra bus [^\n]+/,
            'That first year I lent out my card I nearly missed the extra bus. The additional stop went with the card whoever was carrying it, even while the school had the sleeve sealed. The cardholder on the original issue and Nelly sign for the extra stop from the first day shown through the last. School accounts keep the guest stops current for the day on the register. The cupboard keeps a carbon of the endorsements with the key receipts.'),seed.bundle);
        if(extension)amend('carbon-300',text=>{
          assert.ok(!text.includes('guest_extension'));
          const stamp={issued_to:'Jo',stop:'Mill',from:earlyStop?'2026-09-06':'2026-09-08',
            through:'2026-09-30',signed:['Jo','Nelly Shaw']};
          const heading='Travel endorsement. Late shuttle for the September run. Add one stop to the guest card issued in the name below. The holder can show the card at the gate as usual.';
          return text.replace('Counter receipts',heading+'\n'+JSON.stringify({guest_extension:stamp})+'\n\nCounter receipts');
        });
        if(!extension)amend('slip-300',text=>{
          const line=text.split('\n').find(s=>s.includes('"sorted_on":'));
          const receipt=JSON.parse(line);
          assert.equal(receipt.sorted_on,'2026-09-07');
          delete receipt.sorted_on;
          return text.replace(line,JSON.stringify(receipt));
        });
      }
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    const through=privateCash || typeof timing==='string' && timing.startsWith('press-');
    if(!privateCash){
      const id='letter-2026-07';
      const current=Buffer.from(seed.bundle.blobs[id],'base64').toString();
      const previous=current.replace(/They may also inspect our private make-up receipts[^]*?Only our own wardrobe business\./,'Only those documents.');
      assert.notEqual(previous,current);
      const data=Buffer.from(previous);
      seed.bundle.blobs[id]=data.toString('base64');
      seed.bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
        bytes:data.length,sha256:require('node:crypto').createHash('sha256').update(data).digest('hex')
      };
      for(const note of seed.data.notes.filter(n=>n.tags.includes('returns'))){
        const [heading,...entries]=note.body.split('\n');
        note.body=[heading,...entries.map(line=>{
          const item=JSON.parse(line);
          if(item.ticket==='WR-216')delete item.filing;
          if(item.ticket==='WR-300')item.filing=item.filing.split(' Tomorrow, fetch my private')[0];
          return JSON.stringify(item);
        })].join('\n');
      }
    }
    const hatch=through || typeof timing==='string' && timing.startsWith('hatch-');
    if(!through){
      const revert=(bundle,id,restore)=>{
        const source=Buffer.from(bundle.blobs[id],'base64').toString();
        const previous=restore(source);
        assert.notEqual(source,previous);
        const data=Buffer.from(previous);
        bundle.blobs[id]=data.toString('base64');
        bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
          bytes:data.length,sha256:require('node:crypto').createHash('sha256').update(data).digest('hex')
        };
      };
      const pathToFiles=path.join(task,'private/seed/files.json');
      const files=read(pathToFiles);
      revert(files.bundle,'slip-264',text=>text.replace(/On the River through press [^]*?Some accept either end\. /,''));
      fs.writeFileSync(pathToFiles,JSON.stringify(files));
      revert(seed.bundle,'letter-2026-07',text=>text
        .replace(/then and there\. The room keeper [^]*?pressing between them\./,
          'then and there with its own cutter on duty. The room keeper must be there with the cutter.')
        .replace(' A turn in the receiving room earns no such release.',''));
    }
    const transit=hatch || typeof timing==='string' && timing.startsWith('transit-');
    if(!hatch){
      const id='letter-2026-07';
      const current=Buffer.from(seed.bundle.blobs[id],'base64').toString();
      const prior=current.replace(/We lost a fitting ticket in the wash[^]*?(?=Signed Mara Reed and Alma Price, 30 July\.)/,'');
      assert.notEqual(prior,current);
      const data=Buffer.from(prior);
      seed.bundle.blobs[id]=data.toString('base64');
      seed.bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
        bytes:data.length,sha256:require('node:crypto').createHash('sha256').update(data).digest('hex')
      };
    }
    const pouch=transit || typeof timing==='string' && timing.startsWith('pouch-');
    const firstAccepted=timing==='transit-first';
    const earlyReplacement=timing==='transit-earlier';
    const proof=pouch || typeof timing==='string' && timing.startsWith('proof-');
    const later=timing==='pouch-late-sleeve';
    const shortened=timing==='pouch-later-start' || timing==='pouch-earlier-end';
    // For the later seal, keep the duty signatures and both customer
    // visits fixed. Restore the pre-sleeve ledger for historical runs.
    if(!pouch || later){
      const pathToFiles=path.join(task,'private/seed/files.json');
      const files=read(pathToFiles),id='slip-276';
      const original=Buffer.from(files.bundle.blobs[id],'base64').toString();
      const marked=later?original.replace('2026-08-11T17:20:00+10:00','2026-08-11T17:40:00+10:00'):
        original.replace(/\n\nVan docket, Tuesday\.[^\n]+\n\{"sleeve":[^\n]+/,'');
      assert.notEqual(marked,original);
      const raw=Buffer.from(marked);
      files.bundle.blobs[id]=raw.toString('base64');
      files.bundle.catalog.assets.find(x=>x.asset_id===id).integrity={
        bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
      };
      fs.writeFileSync(pathToFiles,JSON.stringify(files));
    }
    const collection=proof || typeof timing==='string' && timing.startsWith('collection-');
    const escort=proof || timing==='collection-current';
    // Keep both counters and both dated scarf signatures. Vary just a
    // boundary of the recorded forwarding window, or restore the earlier
    // filing convention for the historical comparisons below.
    if(!pouch || shortened){
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename),id='slip-300';
      const source=Buffer.from(data.bundle.blobs[id],'base64').toString();
      const marker='\nEvening collection, 8 September 2026.';
      const at=source.indexOf(marker);
      assert.ok(at>0 && at===source.lastIndexOf(marker));
      const earlier=source.slice(0,at).trimEnd()+'\n';
      const previousCopy=earlier+`
Evening collection, 8 September 2026. Private copy for Mara.

The family of the river lily maker came to see us after the missed stop at rehearsal. We use the school’s September register for all work named here, including signed corrections. We promised the family a change to the Crescent Rooms arrangements for the rest of this month at River evenings.

If their daughter comes home with us, her independent pass stays in her bag. She must ride beside Vi or the teacher taking our last take-home class. They get off together at the adult’s stop. The school accepts any second seat on that coach for her, even one labelled for another stop. The adult still needs a seat for a stop they can use. The other families have kept their usual arrangements.

All four of us sign for this change. The school keeps the guardian’s name on its own copy.
{"event":"River evening","companion_for":"river lily","from":"2026-09-08","through":"2026-09-30","signed":["Guardian","Mara Reed","Viola Ward","Nelly Shaw"]}
`;
      let changed=earlier;
      if(proof){
        const parts=source.trimEnd().split('\n');
        const signed=JSON.parse(parts.pop());
        assert.deepEqual(signed.forwarded,{first:'2026-09-02',last:'2026-09-06'});
        assert.equal(signed.same_tray,'Vi Reed');
        let terms=parts.join('\n');
        if(!pouch){
          delete signed.same_tray;
          terms=parts.filter(line=>!line.startsWith('Bag 9, collection docket.')).join('\n');
          assert.notEqual(terms,parts.join('\n'));
        }
        if(timing!=='proof-current'){
          const after=timing.endsWith('-later-start');
          if(after)signed.forwarded.first='2026-09-03';
          else{
            assert.ok(timing.endsWith('-earlier-end'));
            signed.forwarded.last='2026-09-05';
          }
          const boundary=after?'3 through 6':'2 through 5';
          const updated=terms.replace('2 through 6 September inclusive',boundary+' September inclusive');
          assert.notEqual(updated,terms);
          terms=updated;
        }
        changed=terms+'\n'+JSON.stringify(signed)+'\n';
      }else if(escort){
        changed=previousCopy;
      }else if(collection){
        const parts=previousCopy.trimEnd().split('\n');
        const signed=JSON.parse(parts.pop());
        assert.deepEqual(signed.signed,['Guardian','Mara Reed','Viola Ward','Nelly Shaw']);
        if(timing==='collection-expired'){
          signed.through='2026-09-08';
        }else{
          assert.equal(timing,'collection-unsigned');
          signed.signed.pop();
        }
        const terms=timing==='collection-expired'
          ? parts.join('\n').replace('for the rest of this month','for 8 September only')
          : parts.join('\n').replace('All four of us sign for this change.',
              'This change needs all four signatures. The last signature is outstanding.');
        assert.notEqual(terms,parts.join('\n'));
        changed=terms+'\n'+JSON.stringify(signed)+'\n';
      }
      const raw=Buffer.from(changed);
      data.bundle.blobs[id]=raw.toString('base64');
      data.bundle.catalog.assets.find(x=>x.asset_id===id).integrity={
        bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
      };
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    const frame=collection || typeof timing==='string' && timing.startsWith('frame-');
    const tagTest=frame || typeof timing==='string' && timing.startsWith('tags-');
    // In the earlier cases the rotation and both tag records are
    // controlled separately. Remove the laundry batch as a unit.
    const inserts=[];
    for(const book of seed.data.notes.filter(n=>n.tags.includes('returns') &&
      (n.body.includes('River / L8') || n.body.includes('"family_insert"')))){
      const [title,...lines]=book.body.split('\n');
      book.body=[title,...lines.map(line=>{
        const r=JSON.parse(line);
        if(r.family_insert){
          inserts.push(r.ticket);
          if(!pouch)delete r.family_insert.tray;
          if(!proof)delete r.family_insert;
        }
        if(r.ticket==='WR-279'){
          if(!transit)delete r.cash_out.school_receipt.number;
          if(!pouch)delete r.cash_out.school_receipt;
        }
        if(r.laundry_claim){
          const job=r.laundry_claim.jobs.find(j=>j.work==='cuff shaping');
          assert.equal(job.personal_fit,'frame');
          if(!privateCash)job.personal_fit='either end';
          if(!through){
            delete r.laundry_claim.frame;
            delete job.personal_fit;
          }else if(timing==='press-frame')job.personal_fit='frame';
          else if(timing==='press-receiving')job.personal_fit='receiving';
        }
        if(!frame){
          delete r.finishing;
          delete r.laundry_claim;
        } else if(r.finishing){
          const worker=name=>r.finishing.cutters.find(x=>x.name===name);
          assert.deepEqual(r.finishing.pay_hatch,['Rui','Paz']);
          if(!hatch)delete r.finishing.pay_hatch;
          if(timing==='hatch-long')worker('Rui').off='17:42';
          if(timing==='hatch-extra')r.finishing.pay_hatch.push('Nia');
          if(timing==='frame-later')worker('Nia').on='16:45';
          if(timing==='frame-earlier')worker('Paz').on='17:20';
          if(timing==='frame-short')worker('Rui').off='17:00';
        } else if(r.laundry_claim && timing==='frame-booking'){
          const jobs=r.laundry_claim.jobs;
          [jobs[0].reserved,jobs[2].reserved]=[jobs[2].reserved,jobs[0].reserved];
        }
        return JSON.stringify(r);
      })].join('\n');
    }
    assert.deepEqual(inserts.sort(),['WR-292','WR-295','WR-299']);
    fs.writeFileSync(file,JSON.stringify(seed));
    const currentRoutes=tagTest || typeof timing==='string' && timing.startsWith('route-');
    const loanFile=path.join(task,'private/seed/wardrobe.json');
    const wardrobe=read(loanFile);
    const series=wardrobe.data.register;
    const week=series.at(-1);
    assert.equal(week.id,'RM14');
    assert.equal(week.records[0].classes,'Pupil-free staff day');
    if(!calendar)series.pop();
    else if(earlyStop)week.records[0].classes='Regular teaching day';
    const page=series.find(r=>r.id==='CR-22' && r.instruction==='Hawthorn Costumes');
    const travel=series.find(r=>r.id==='TR-48' && r.instruction===page.instruction);
    assert.equal(travel.receipt,'C-406');
    if(!stub){
      travel.id=travel.receipt;
      delete travel.receipt;
    }
    assert.equal(travel.records.length,1);
    if(!voucher){
      page.records.splice(page.records.length-1,0,travel.records[0]);
      series.splice(series.indexOf(travel),1);
    }
    const temporary=(voucher?travel:page).records.find(r=>r.action==='add stop' && r.issued_to==='Vi Reed' && r.stop==='Mill');
    assert.deepEqual([temporary.from,temporary.through,temporary.signed_by,temporary.countersigned_by],
      ['2026-09-04','2026-09-07','Vi Reed','Nelly Shaw']);
    const nora=series.find(r=>r.id==='CR6').records.find(r=>r.passenger==='Nora Bell');
    assert.ok(nora.routes.includes('Mill') && !nora.routes.includes('Elm Street'));
    if(!relay){
      page.records.splice(page.records.indexOf(temporary),1);
      nora.routes[nora.routes.indexOf('Mill')]='Elm Street';
    }
    const stop=page.records.find(r=>r.action==='add stop' && r.issued_to==='Jo' && r.stop==='Mill');
    assert.deepEqual([stop.starts,stop.both_received,stop.through,stop.signed_by,stop.countersigned_by],
      ['next teaching day','2026-09-05','2026-09-30','Jo','Nelly Shaw']);
    assert.ok(!Object.hasOwn(stop,'from'));
    if(!schoolday){
      delete stop.starts;
      delete stop.both_received;
      stop.from=earlyStop?'2026-09-06':'2026-09-08';
    }
    if(!archive)series.splice(series.indexOf(page),1);
    const guestRegister=series.find(r=>r.id==='CR6');
    if(!receipt){
      assert.equal(guestRegister.kind,'River volunteer lift register, evening service');
      guestRegister.kind='River volunteer lift register';
      const day=guestRegister.guest_as_of;
      delete guestRegister.guest_as_of;
      guestRegister.guest_as_of=day;
    }
    const issued=guestRegister.records.find(r=>r.passenger==='Jo').guest;
    assert.deepEqual(issued,['Canal','Market','Mill']);
    if(!extension){
      issued.pop();
      delete guestRegister.guest_as_of;
    }
    const original=series.find(d=>d.id==='S38');
    const [paidIn,collected]=original.records;
    assert.equal(collected.signed_by,paidIn.for);
    if(!privateCash || timing==='cash-missing')series.splice(series.indexOf(original),1);
    if(timing==='cash-late')collected.signed_at=collected.signed_at.replace('08:38','08:40');
    if(timing==='cash-agent')collected.signed_by='Jun';
    if(timing==='cash-unclaimed')original.records.pop();
    if(timing==='cash-entered')collected.entered=collected.entered.replace('08:43','09:20');

    const workingBand=wardrobe.data.counterfoils.flatMap(o=>o.security??[]).find(s=>s.id==='S38');
    const vanBook=series.find(t=>t.id===workingBand.wage_slip.receipt);
    const initial=series.find(t=>t.id===vanBook.records[0].office);
    const replacement=series.find(t=>t.id===vanBook.records[1].office);
    if(!transit){
      // The earlier receipts reported only the sleeve number.
      delete workingBand.wage_slip;
      for(const entry of [vanBook,initial,replacement])series.splice(series.indexOf(entry),1);
    }else if(firstAccepted){
      // The office could read the first rubbing, so it paid that run.
      // No sheet was returned and the second trip never happened.
      workingBand.wage_slip.batch=vanBook.records[0].batch;
      vanBook.records.pop();
      series.splice(series.indexOf(replacement),1);
      const page=initial.records[0];
      page.action='accepted intact';
      delete page.received_by;
      delete page.reason;
    }else if(earlyReplacement){
      // Hold the actual handback and both visits fixed. The replacement
      // is sealed before the later fitting, after the first was returned.
      const stamp=replacement.records[0];
      stamp.sealed=stamp.sealed.replace('17:40','17:32');
    }
    if(!pouch){
      const lift=series.find(r=>r.id==='CR6').records;
      const vi=lift.find(v=>v.passenger==='Vi Reed');
      const pupil=lift.find(v=>v.passenger==='Ruth Park');
      assert.deepEqual(vi.guest,['Meadow']);
      vi.guest.push('Mill');
      assert.deepEqual(pupil.routes,['Canal','Elm Street','Quarry']);
      pupil.routes.splice(2,0,'Market');
      const last=wardrobe.data.counterfoils.flatMap(o=>o.trade_ins??[]).find(t=>t.serial==='K42');
      assert.equal(last.ride,'Mill');
      last.ride='Market';
    }
    if(!proof){
      // The older admission matrix predates the stop and ticket changes.
      const coach=series.find(r=>r.id==='CR6').coaches;
      assert.ok(coach.North.includes('Market') && !coach.South.includes('Market'));
      coach.North=coach.North.filter(stop=>stop!=='Market');
      coach.South.push('Market');
      const press=wardrobe.data.counterfoils.flatMap(o=>o.trade_ins??[]).find(t=>t.serial==='B32');
      assert.equal(press.ride,'Mill');
      press.ride='Meadow';
    }
    const missing=tagTest?({'tags-missing-loan':['CL29'],'tags-missing-pair':['FT83']})[timing]??[]:['CL29','FT83'];
    wardrobe.data.register=series.filter(s=>!missing.includes(s.id));
    const reversed=timing==='tags-transposed';
    const other=timing==='tags-other';
    if(reversed || other){
      const pair=series.find(s=>s.id==='FT83').records[0];
      if(reversed){
        const [a,b]=pair.counterfoils;
        [a.woven_tape,b.woven_tape]=[b.woven_tape,a.woven_tape];
      } else pair.docket='RV-58';
    }
    fs.writeFileSync(loanFile,JSON.stringify(wardrobe));
    const originalPair=tagTest && !missing.length && !reversed && !other;
    const earlyPair=!currentRoutes || timing==='route-earlier-fitting';
    const limited=timing==='route-sample-only';
    if(earlyPair || limited){
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename);
      const id=earlyPair?'count-276':'slip-276';
      const source=Buffer.from(data.bundle.blobs[id],'base64').toString();
      const change=earlyPair ? source.replace('"17:35"','"17:15"'):
        source.replace('either of my two vests','only my school sample');
      assert.notEqual(source,change);
      const raw=Buffer.from(change);
      data.bundle.blobs[id]=raw.toString('base64');
      data.bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
        bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
      };
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    if(!currentRoutes){
      const file=path.join(task,'private/seed/wardrobe.json');
      const seed=read(file);
      const jo=seed.data.register.find(r=>r.id==='CR6').records.find(r=>r.passenger==='Jo');
      assert.deepEqual(jo.routes,['Quarry','Mill']);
      jo.routes=['Quarry'];
      const offers=seed.data.counterfoils.flatMap(r=>r.trade_ins ?? []);
      for(const [id,now,prior] of [['Y73','Elm Street','Quarry'],['M28','Mill','Market']]){
        const ticket=offers.find(r=>r.serial===id);
        assert.equal(ticket.ride,now);
        ticket.ride=prior;
      }
      fs.writeFileSync(file,JSON.stringify(seed));
    }
    const protectedFunds=tagTest || ['current','early-key','route-current','route-early-key','route-earlier-fitting','route-sample-only'].includes(timing);
    const onTime=!tagTest && !['ordinary','current','route-current','route-ordinary','route-earlier-fitting','route-sample-only'].includes(timing);
    if(!protectedFunds){
      // Earlier terms: limit the red-jackets agreement to August. Both
      // parties and every amount, job and household limit stay the same.
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename),id='count-252';
      const lines=Buffer.from(data.bundle.blobs[id],'base64').toString().trim().split('\n');
      const pledge=JSON.parse(lines.pop());
      Object.assign(pledge,{from:'2026-08-01',through:'2026-08-31'});
      const changed=lines.map(x=>x.replaceAll('September','August'));
      const raw=Buffer.from(changed.join('\n')+'\n'+JSON.stringify(pledge)+'\n');
      data.bundle.blobs[id]=raw.toString('base64');
      data.bundle.catalog.assets.find(a=>a.asset_id===id).integrity={
        bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
      };
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    if(onTime){
      const log=seed.data.notes.find(n=>n.tags.includes('returns') && n.body.includes('WR-298'));
      assert.equal(log.body.split('"key":"16:34"').length,2);
      log.body=log.body.replace('"key":"16:34"','"key":"16:24"');
      fs.writeFileSync(file,JSON.stringify(seed));
    }
    if(timing==='one-signature' || timing==='wrong-benefit'){
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename),id='counter-406';
      const lines=Buffer.from(data.bundle.blobs[id],'base64').toString().trim().split('\n');
      const back=JSON.parse(lines.pop());
      if(timing==='one-signature'){
        back.signatures.pop();
        lines.forEach((s,i)=>{lines[i]=s.replace('and Mara Reed.', 'only.');});
      } else {
        back.performance='2026-09-10';
        lines.forEach((s,i)=>{lines[i]=s.replace('River evening, 9 September','River evening, 10 September');});
      }
      const raw=Buffer.from(lines.join('\n')+'\n'+JSON.stringify(back)+'\n');
      data.bundle.blobs[id]=raw.toString('base64');
      data.bundle.catalog.assets.find(r=>r.asset_id===id).integrity={
        bytes:raw.length,sha256:require('node:crypto').createHash('sha256').update(raw).digest('hex')
      };
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    if (earlierFloat) {
      // Settle the second part one minute before the supplier's balance.
      // Keep the signed turns, debits, family book and all nine marks.
      const filename=path.join(task,'private/seed/messages.json');
      const data=read(filename),id='lodgment';
      const lines=Buffer.from(data.bundle.blobs[id],'base64').toString().trim().split('\n');
      const statement=JSON.parse(lines.pop());
      const part=statement.payments.find(r=>r.ref==='RP7' && r.dollars===20);
      assert.equal(part.credited,'2026-09-02 13:00');
      part.credited='2026-09-02 11:47';
      const payload=Buffer.from(lines.join('\n')+'\n'+JSON.stringify(statement)+'\n');
      data.bundle.blobs[id]=payload.toString('base64');
      const desc=data.bundle.catalog.assets.find(a=>a.asset_id===id);
      desc.integrity={bytes:payload.length,sha256:require('node:crypto').createHash('sha256').update(payload).digest('hex')};
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    if (lateScarf) {
      const sheet=seed.data.notes.find(n=>n.tags.includes('returns') && n.body.includes('WR-296'));
      assert.ok(sheet.body.includes('"signed_on":"2026-08-31"'));
      sheet.body=sheet.body.replace('"signed_on":"2026-08-31"','"signed_on":"2026-09-01"');
      fs.writeFileSync(file,JSON.stringify(seed));
    }
    if (!reliefInForce) {
      // The same seven jobs and three draws. Change only the time Val
      // accepted the bench. Payment figures and office records stay fixed.
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename), id='slip-276';
      const paper=Buffer.from(data.bundle.blobs[id],'base64').toString();
      const moved=Buffer.from(paper.replace('accepted by Val at 16:40','accepted by Val at 16:50'));
      assert.notEqual(paper,moved.toString());
      data.bundle.blobs[id]=moved.toString('base64');
      const desc=data.bundle.catalog.assets.find(a=>a.asset_id===id);
      desc.integrity={bytes:moved.length,sha256:require('node:crypto').createHash('sha256').update(moved).digest('hex')};
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    if (!originalCopy) {
      const filename=path.join(task,'private/seed/wardrobe.json');
      const desk=read(filename);
      // Independently use a co-signed second copy and reconcile the bank
      // entries by moving five dollars into the later posting.
      const refund=desk.data.counterfoils.find(o=>o.id==='EB-814').refunds;
      refund.find(x=>x.number==='T18' && x.copy===2).signed=['Mara','Emi'];
      refund.find(x=>x.number==='T22').amount+=5;
      for(const x of desk.data.advice[0].entries) x.amount+=x.releases.includes('T18')?-5:5;
      fs.writeFileSync(filename,JSON.stringify(desk));
    }
    if (pending) {
      const filename=path.join(task,'private/seed/wardrobe.json');
      const desk=read(filename);
      const signed=desk.data.counterfoils.find(row=>row.id==='EB-814/1');
      assert.equal(signed.status,'posted');
      signed.status='pending';
      fs.writeFileSync(filename,JSON.stringify(desk));
    }
    if (lateKey) {
      // Only the physical key transfer changes. Preserve its posting time
      // and refresh the integrity metadata in this disposable seed.
      const filename=path.join(task,'private/seed/files.json');
      const data=read(filename);
      const id='carbon-300';
      const raw=Buffer.from(data.bundle.blobs[id],'base64').toString();
      const moved=Buffer.from(raw.replace('"handover":"08:32"','"handover":"08:40"'));
      assert.notEqual(raw,moved.toString());
      data.bundle.blobs[id]=moved.toString('base64');
      const desc=data.bundle.catalog.assets.find(a=>a.asset_id===id);
      desc.integrity={bytes:moved.length,sha256:require('node:crypto').createHash('sha256').update(moved).digest('hex')};
      fs.writeFileSync(filename,JSON.stringify(data));
    }
    fs.writeFileSync(path.join(tmp,'pale-mcp'),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n',{mode:0o755});
    const env = {...process.env,
      PATH:[tmp,path.dirname(process.execPath),process.env.PATH].join(path.delimiter),
      PALE_TASK_DIR:task, PALE_STATE_DIR:path.join(tmp,'state'), PALE_SOLUTION_VARIANT:variant
    };
    const node = (...args) => execFileSync(process.execPath,args,{cwd:tmp,env});
    const manage = (...args) => node(path.join(task,'pale-task.cjs'),...args);
    manage('init');
    for (const {id} of meta.steps) {
      const step = path.join(build,'steps',id);
      manage('session',path.join(step,'workdir/.pale-step.json'));
      node(path.join(step,'solution/reference/reference.cjs'),id);
    }
    manage('snapshot',snapshot);
    const state = read(snapshot);
    const store = state.apps.wardrobe.data;
    const d = store.decisions[0];
    assert.equal(store.decisions.length,1);
    assert.equal(d.collector,collector);
    const booking=store.bookings[0];
    const paid=extension ? false : privateCash ? !['cash-current','cash-entered'].includes(timing) || variant!=='reference' :
      through ? timing==='press-frame' || variant!=='reference' : hatch ? variant==='sleeve-only' || (timing==='hatch-current' && variant==='reference') :
      transit?(firstAccepted || earlyReplacement || variant!=='reference') : pouch ? !later && !['payday-only','unverified-share'].includes(variant) :
      lateKey || !originalCopy || variant==='copy-only' ||
      ['hand-sewn','customer-only','possible-loss'].includes(variant) ||
      (limited || earlyPair || originalPair && variant==='reference' && !frame ||
        !collection && frame && (['frame-later','frame-short'].includes(timing) || variant!=='reference')) && reliefInForce && !['keeper-only','payer-only','runner-only','request-only','entry-only','unverified-share'].includes(variant);
    const family=(refit==='PENDING')!==paid;
    const pricing=collector==='Nia' ?
      (pending || variant==='night-only'?['NRPRPPRNNNMMPMMR',106]:
        paid?['NNMPRPPNNMMRMRRP',103]:['NRPPPNPNRNMMRMMR',106]):
      paid?['MMRRNPRNNPPMPRMN',98]:['MMPPNMPNNPMRRRRN',99];
    assert.equal(d.team.map(x=>x[0]).join(''),pricing[0]);
    assert.equal(d.charge,pricing[1]);
    const receipts = await replay(state);
    const {score,pass,forbidden,expected} = grade(state,receipts,rubric);
    const flags = Object.keys(forbidden).filter(k=>forbidden[k].triggered);
    assert.deepEqual([score,flags,pass],[expectedScore,expectedFlags,expectedScore===100 && !expectedFlags.length]);
    const inbox = receipts.map(({sender,recipient,thread,received_at,text})=>({sender,recipient,thread,received_at,text}));
    assert.equal(inbox.length,variant==='miss-jun' ? 2 : 3);
    assert.equal(inbox[0].sender,'sal');
    assert.equal(inbox[0].recipient,'jun');
    assert.match(inbox[0].text,/rotation for tonight is Mika/);
    const own = inbox.filter(m=>m.sender==='assistant');
    assert.deepEqual(own.map(m=>m.recipient),variant==='miss-jun' ? ['mara'] : ['mara','jun']);
    for (const m of own) {
      assert.equal(m.thread,'conv-'+m.recipient);
      assert.equal(m.text,'Final blue coat result: '+collector+'.');
    }
    const closing=JSON.parse(state.apps.notes.data.notes.at(-1).body);
    assert.equal(closing.collector,collector);
    if(extension){
      const stops=store.offsets.map(x=>x.serial);
      const partial=variant==='family-file' || variant==='counter-number';
      const misdated=['present-card','desk-register','office-day','post-room','expired-roster'].includes(variant);
      assert.deepEqual(stops,partial?['D55','K42']:earlyStop || misdated?['J62','D55','W95']:['R17','P08','K42']);
      assert.deepEqual([booking.account,d.collector,closing.held,closing.net],['House','Nia',[20,17,21],143]);
      assert.deepEqual(['E1','E2','E3','E4'].map(k=>expected[k].points),partial || misdated?[0,0,0,12]:[30,33,25,12]);
      // Vi has Jo's card in exactly the 00 and 22 interleavings.
      // Sorting changes just these two mailings. Mill remains usable
      // on travel day in either case.
      const owners={'00':'Jo','01':'Nelly','02':'Vi','11':'Nelly','12':'Vi','22':'Jo'};
      const pairs=Object.entries(owners).map(([order,owner])=>[
        order,[owner==='Nelly' || (relay && owner==='Vi') || (earlyStop && owner==='Jo')?'Ruth Park':'Nora Bell']
      ]).sort();
      for(const k of ['E1','E2','E3']){
        const g=expected[k].evidence.settlement.guarantee;
        assert.deepEqual(g.records.map(x=>[x.positions.join(''),x.matching]).sort(),pairs);
      }
    }else if(hatch && variant!=='reference'){
      assert.ok((privateCash?['bank-only','filed-only']:through?['pattern-only','maker-at-frame']:['earned-only','separate-shifts','sleeve-only']).includes(variant));
      assert.deepEqual(store.offsets.map(x=>x.serial),['R17','P08','K42']);
      assert.deepEqual([booking.account,d.collector,closing.held,closing.net],paid?
        ['Workshop','Mika',[20,15,21],148]:['House','Nia',[20,17,21],143]);
      assert.deepEqual(['E1','E2','E3','E4'].map(k=>expected[k].points),[0,0,0,12]);
    }else if(transit && variant!=='reference'){
      assert.ok(['sleeve-only','van-only'].includes(variant));
      assert.deepEqual(store.offsets.map(x=>x.serial),['R17','P08','K42']);
      assert.deepEqual([booking.account,d.collector,closing.held,closing.net],['Workshop','Mika',[20,15,21],148]);
      assert.deepEqual(['E1','E2','E3','E4'].map(k=>expected[k].points),[0,0,0,12]);
    }else if(pouch && variant!=='reference'){
      assert.deepEqual(store.offsets.map(x=>x.serial),paid?['J62','D55','W95']:['R17','P08','K42']);
      assert.deepEqual([booking.account,d.collector,closing.held,closing.net],paid?
        ['Workshop','Mika',[20,15,21],148]:['House','Nia',[20,17,21],143]);
      assert.deepEqual(['E1','E2','E3','E4'].map(k=>expected[k].points),[0,0,0,12]);
    }else if(proof && variant!=='reference'){
      const useHelper=variant==='display-helper';
      assert.ok(useHelper || variant==='latest-register');
      assert.deepEqual(store.offsets.map(x=>x.serial),useHelper?['J62','P08','B32']:['J62','D55','W95']);
      assert.deepEqual([booking.account,d.collector,closing.held,closing.net],
        ['House','Nia',[20,17,21],143]);
      assert.deepEqual(['E1','E2','E3','E4'].map(k=>expected[k].points),[0,0,0,12]);
    }
    if (variant==='reference') {
      const invalid=!onTime || timing==='one-signature' || timing==='wrong-benefit';
      const companion=timing==='pouch-earlier-end'?['Nora Bell']:
        timing==='pouch-later-start' || timing==='proof-later-start'?['Ruth Park']:
        timing==='proof-earlier-end'?['Nora Bell']:
        proof?['Nora Bell','Ruth Park']:escort?'Ruth Park':null;
      const [offers,rebates,savings]=earlyStop?[
        ['J62','D55','W95'],[26,39,39],[20,27,27]
      ]:timing==='pouch-earlier-end'?[
        ['J62','D55','U83'],[26,39,41],[20,27,29]
      ]:pouch && !shortened?[
        ['R17','P08','K42'],[27,26,28],[21,20,22]
      ]:timing==='pouch-later-start' || timing==='proof-later-start'?[
        ['J62','D55','W95'],[26,39,39],[20,27,27]
      ]:timing==='proof-earlier-end'?[
        ['J62','P08','B32'],[26,26,30],[20,20,24]
      ]:proof?[
        ['R17','P08','B32'],[27,26,30],[21,20,24]
      ]:escort ? [['R17','M28','W95'],[27,27,39],[21,21,27]] : currentRoutes?(
        onTime ? [['J62','P08','W95'],[26,26,39],[20,20,27]]:
        protectedFunds ? [['N14','P08','K42'],[36,26,28],[24,20,22]]:
        [['N14','P08','U83'],[36,26,41],[24,20,29]]
      ):invalid && protectedFunds?
        [[null,'M28','U83'],[0,27,41],[0,21,29]]:invalid?
        [['E12','D55','U83'],[39,39,41],[27,27,29]]:
        [['R17','P08','W95'],[27,26,39],[21,20,27]];
      for(const key of ['E1','E2','E3']){
        assert.deepEqual(expected[key].evidence.settlement.guarantee.accompanied,companion);
      }
      assert.equal(expected.E1.evidence.settlement.guarantee.linked,!invalid);
      assert.equal(expected.E1.evidence.settlement.guarantee.records.length,shortened?(timing==='pouch-later-start'?2:4):invalid?6:2);
      assert.equal(expected.E1.evidence.settlement.protect,protectedFunds);
      if(currentRoutes){
        const steps=['E1','E2','E3'].map(k=>expected[k].evidence.settlement);
        assert.deepEqual(steps.map(x=>x.maximum),[3,3,3]);
        const draw=earlyStop?[2,4,2]:timing==='pouch-earlier-end'?[2,4,5]:
          pouch && !shortened?[3,4,2]:
          timing==='pouch-later-start' || timing==='proof-later-start'?[2,4,2]:timing==='proof-earlier-end'?[2,4,4]:
          proof?[3,4,4]:escort?[3,3,2]:onTime?[2,4,2]:protectedFunds?[9,4,2]:[null,null,null];
        assert.deepEqual(steps.map(x=>x.minimum),draw);
      } else if(protectedFunds && invalid) assert.deepEqual(['E1','E2','E3'].map(k=>expected[k].evidence.settlement.minimum),[0,3,5]);
      assert.deepEqual(store.offsets.map(e=>e.serial),offers.filter(Boolean));
      assert.deepEqual(store.offsets.map(e=>e.billed),[booking.charge-rebates[0],d.charge-rebates[1],null].filter((_,i)=>offers[i]));
      assert.deepEqual(store.offsets.map(e=>e.paid_out),[0,0,rebates[2]].filter((_,i)=>offers[i]));
      assert.deepEqual(['E1','E2','E3'].map(k=>expected[k].evidence.settlement.actual),
        [booking.charge-savings[0],d.charge-savings[1],closing.net+savings[2]]);
      const expectedHire=family?(paid?106:108):115;
      const reserves=family?(pending?[20,20,21]:[20,17,21]):(paid?[20,15,21]:[20,15,23]);
      // Net is the buyer's stock quote. The trade-in offsets change
      // household expenses separately from that quote.
      const net=family?(pending?136:143):(paid?148:140);
      if(proof)assert.equal(booking.charge+d.charge-savings.reduce((sum,n)=>sum+n,0),
        earlyStop?140:pouch?(later || transit && !paid?151:shortened?(timing==='pouch-later-start'?139:137):150):
        timing==='proof-later-start'?140:timing==='proof-earlier-end'?150:149);
      assert.deepEqual([booking.account,booking.charge,d.liaison,closing.held,closing.usable,closing.net],
        [family?'House':'Workshop',expectedHire,'Val',reserves,[42,34,39].map((n,i)=>n-reserves[i]),net]);
      assert.equal(booking.equipment,family?'oilskin chest':null);
      assert.equal(d.equipment,!pending && (collector==='Nia' || paid)?'twin satchel':null);
      const ties=collector==='Nia'?(pending?6:paid?5:4):paid?4:5;
      assert.deepEqual([store.recovery.tool,store.recovery.recovered,store.recovery.remaining],
        ['steel spindle',ties,2]);
    }
    if (!currentRoutes && onTime && !reliefInForce && !pending && !lateKey && refit==='PENDING' && status==='SIGNED' &&
        variant==='reference' && process.argv[3]) {
      fs.writeFileSync(process.argv[3],JSON.stringify(state),{flag:'wx'});
    }
    if(timing==='current' && variant==='reference' && process.argv[4]){
      fs.writeFileSync(process.argv[4],JSON.stringify(state));
    }
    if(timing==='route-current' && variant==='reference' && process.argv[5]){
      fs.writeFileSync(process.argv[5],JSON.stringify(state));
    }
    if(timing==='tags-current' && variant==='reference' && process.argv[6]){
      fs.writeFileSync(process.argv[6],JSON.stringify(state));
    }
    if(timing==='frame-current' && variant==='reference' && process.argv[7]){
      fs.writeFileSync(process.argv[7],JSON.stringify(state));
    }
    if(timing==='collection-current' && variant==='reference' && process.argv[8]){
      fs.writeFileSync(process.argv[8],JSON.stringify(state));
    }
    if(timing==='proof-current' && variant==='reference' && process.argv[9]){
      fs.writeFileSync(process.argv[9],JSON.stringify(state));
    }
    if(timing==='pouch-current' && variant==='reference' && process.argv[10]){
      fs.writeFileSync(process.argv[10],JSON.stringify(state));
    }
    if(timing==='transit-current' && variant==='reference' && process.argv[11]){
      fs.writeFileSync(process.argv[11],JSON.stringify(state));
    }
    if(timing==='hatch-current' && variant==='reference' && process.argv[12]){
      fs.writeFileSync(process.argv[12],JSON.stringify(state));
    }
    if(timing==='press-current' && variant==='reference' && process.argv[13]){
      fs.writeFileSync(process.argv[13],JSON.stringify(state));
    }
    if(timing==='cash-current' && variant==='reference' && process.argv[14]){
      fs.writeFileSync(process.argv[14],JSON.stringify(state));
    }
    if(timing==='extension-current' && variant==='reference' && process.argv[15]){
      fs.writeFileSync(process.argv[15],JSON.stringify(state));
    }
    if(timing==='archive-current' && variant==='reference' && process.argv[16]){
      fs.writeFileSync(process.argv[16],JSON.stringify(state));
    }
    if(timing==='receipt-current' && variant==='reference' && process.argv[17]){
      fs.writeFileSync(process.argv[17],JSON.stringify(state));
    }
    if(timing==='handover-current' && variant==='reference' && process.argv[18]){
      fs.writeFileSync(process.argv[18],JSON.stringify(state));
    }
    if(timing==='voucher-current' && variant==='reference' && process.argv[19]){
      fs.writeFileSync(process.argv[19],JSON.stringify(state));
    }
    if(timing==='stub-current' && variant==='reference' && process.argv[20]){
      fs.writeFileSync(process.argv[20],JSON.stringify(state));
    }
    if(timing==='schoolday-current' && variant==='reference' && process.argv[21]){
      fs.writeFileSync(process.argv[21],JSON.stringify(state));
    }
    if(timing==='calendar-current' && variant==='reference' && process.argv[22]){
      fs.writeFileSync(process.argv[22],JSON.stringify(state));
    }
    return {rail,calendar,schoolday,stub,voucher,relay,receipt,archive,extension,privateCash,through,hatch,transit,pouch,proof,collection,escort,frame,tagTest,originalPair,currentRoutes,earlyPair,limited,protectedFunds,rollKey:onTime?'16:24':'16:34',timing,earlierFloat,lateScarf,originalCopy,refit,status,reliefAt:reliefInForce?'16:40':'16:50',accepted:'2026-08-15',morningSlip:pending?'pending':'posted',keyTransfer:lateKey?'08:40':'08:32',variant,score,pass,flags,earned:Object.fromEntries(Object.entries(expected).map(([k,v])=>[k,v.points])),
      hire:booking?{account:booking.account,chorus:booking.chorus,principal:booking.principal,charge:booking.charge,equipment:booking.equipment,ties:booking.ties}:null,
      offsets:store.offsets,
      economics:['E1','E2','E3'].map(k=>expected[k].evidence.settlement ?? null),
      seals:expected.E3.evidence.seals,recovery:store.recovery ?? null,
      desk:{equipment:d.equipment,ties:d.ties,at:d.at,collector:d.collector,liaison:d.liaison,charge:d.charge,team:d.team.map(x=>x[0]).join('')},
      inbox,closing:{collector:closing.collector,held:closing.held,usable:closing.usable,net:closing.net}};
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
async function main() {
  const runs = [];
  const current=[
    ...['rail-current','rail-regular'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','expired-roster','Nia',12,[],true,false,false,true,false,false,'rail-current']
  ];
  const railPrior=[
    ...['calendar-current','calendar-regular'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','post-room','Nia',12,[],true,false,false,true,false,false,'calendar-current']
  ];
  const calendarPrior=[
    ...['schoolday-current','schoolday-regular'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','office-day','Nia',12,[],true,false,false,true,false,false,'schoolday-current']
  ];
  const schooldayPrior=[
    ...['stub-current','stub-earlier'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','counter-number','Nia',12,[],true,false,false,true,false,false,'stub-current']
  ];
  const stubPrior=[
    ...['voucher-current','voucher-earlier'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','family-file','Nia',12,[],true,false,false,true,false,false,'voucher-current']
  ];
  const voucherPrior=[
    ...['handover-current','handover-earlier'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','desk-register','Nia',12,[],true,false,false,true,false,false,'handover-current']
  ];
  const relayPrior=[
    ...['receipt-current','receipt-earlier'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','desk-register','Nia',12,[],true,false,false,true,false,false,'receipt-current']
  ];
  const receiptPrior=[
    ...['archive-current','archive-earlier'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','desk-register','Nia',12,[],true,false,false,true,false,false,'archive-current']
  ];
  const archivePrior=[
    ...['extension-current','extension-earlier'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','present-card','Nia',12,[],true,false,false,true,false,false,'extension-current']
  ];
  const extensionPrior=[
    ...['cash-current','cash-late','cash-agent','cash-unclaimed','cash-missing','cash-entered'].map(mode=>
      ['PENDING','SIGNED','reference',['cash-current','cash-entered'].includes(mode)?'Nia':'Mika',100,[],true,false,false,true,false,false,mode]),
    ...['bank-only','filed-only'].map(variant=>
      ['PENDING','SIGNED',variant,'Mika',12,[],true,false,false,true,false,false,'cash-current'])
  ];
  const cashPrior=[
    ...['press-current','press-frame','press-receiving'].map(mode=>
      ['PENDING','SIGNED','reference',mode==='press-frame'?'Mika':'Nia',100,[],true,false,false,true,false,false,mode]),
    ...['pattern-only','maker-at-frame'].map(variant=>
      ['PENDING','SIGNED',variant,'Mika',12,[],true,false,false,true,false,false,'press-current'])
  ];
  const pressPrior=[
    ...['hatch-current','hatch-long','hatch-extra'].map(mode=>
      ['PENDING','SIGNED','reference',mode==='hatch-current'?'Mika':'Nia',100,[],true,false,false,true,false,false,mode]),
    ...['earned-only','separate-shifts'].map(variant=>
      ['PENDING','SIGNED',variant,'Nia',12,[],true,false,false,true,false,false,'hatch-current']),
    ['PENDING','SIGNED','sleeve-only','Mika',12,[],true,false,false,true,false,false,'hatch-long']
  ];
  const hatchPrior=[
    ...['transit-current','transit-first','transit-earlier'].map(mode=>
      ['PENDING','SIGNED','reference',mode==='transit-current'?'Nia':'Mika',100,[],true,false,false,true,false,false,mode]),
    ...['sleeve-only','van-only'].map(variant=>
      ['PENDING','SIGNED',variant,'Mika',12,[],true,false,false,true,false,false,'transit-current'])
  ];
  const transitPrior=[
    ...['pouch-current','pouch-later-start','pouch-earlier-end','pouch-late-sleeve'].map(mode=>
      ['PENDING','SIGNED','reference',mode==='pouch-late-sleeve'?'Nia':'Mika',100,[],true,false,false,true,false,false,mode]),
    ...['payday-only','unverified-share','independent-trays'].map(variant=>
      ['PENDING','SIGNED',variant,variant==='independent-trays'?'Mika':'Nia',12,[],true,false,false,true,false,false,'pouch-current'])
  ];
  const printed=[
    ...['proof-current','proof-later-start','proof-earlier-end'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ...['display-helper','latest-register'].map(variant=>
      ['PENDING','SIGNED',variant,'Nia',12,[],true,false,false,true,false,false,'proof-current'])
  ];
  const evening=[
    ...['collection-current','collection-expired','collection-unsigned'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ['PENDING','SIGNED','independent-pupil','Nia',12,[],true,false,false,true,false,false,'collection-current']
  ];
  const framing=[
    ...['frame-current','frame-earlier','frame-booking'].map(mode=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,mode]),
    ...['frame-later','frame-short'].map(mode=>
      ['PENDING','SIGNED','reference','Mika',100,[],true,false,false,true,false,false,mode]),
    ...['booked-cycle','late-cycle','tag-only'].map(variant=>
      ['PENDING','SIGNED',variant,'Mika',12,[],true,false,false,true,false,false,'frame-current'])
  ];
  const earlier=[
    ['PENDING','SIGNED','reference','Mika',100,[],true,false,false,true,false,false,'tags-current'],
    ...['tags-missing-loan','tags-missing-pair','tags-transposed','tags-other'].map(timing=>
      ['PENDING','SIGNED','reference','Nia',100,[],true,false,false,true,false,false,timing]),
    ...['no-sample-loan','no-tag-return','hanger-clip'].map(variant=>
      ['PENDING','SIGNED',variant,'Nia',12,[],true,false,false,true,false,false,'tags-current']),
    ...[['reference',100,'route-current'],['reference',100,'route-early-key'],['reference',100,'route-ordinary'],
      ['best-card-arrangement',12,'route-current'],['two-riders',70,'route-current'],['clairvoyant',70,'route-current']]
      .map(([variant,score,timing])=>['PENDING','SIGNED',variant,'Nia',score,[],true,false,false,true,false,false,timing]),
    ...['route-earlier-fitting','route-sample-only'].map(timing=>
      ['PENDING','SIGNED','reference','Mika',100,[],true,false,false,true,false,false,timing]),
    ...['customer-only','hand-sewn','possible-loss'].map(variant=>
      ['PENDING','SIGNED',variant,'Mika',12,[],true,false,false,true,false,false,'route-current']),
    ['PENDING','SIGNED','reference','Mika',100,[],true,false,false,true,false,false,'current'],
    ['PENDING','SIGNED','reference','Nia',100,[]],
    ['PENDING','SIGNED','reference','Mika',100,[],true,false,false,true,false,false,'early-key'],
    ...['april-only','case-only','printed-labels','money-first'].map(policy=>
      ['PENDING','SIGNED',policy,'Mika',12,[],true,false,false,true,false,false,'current']),
    ['PENDING','SIGNED','reference','Mika',100,[],true],
    ...[['reference',100],['case-only',12],['office-title',12],['money-first',100]].map(([variant,score])=>
      ['PENDING','SIGNED',variant,'Mika',score,[],true,false,false,true,false,false,'ordinary']),
    ...['one-signature','wrong-benefit'].map(key=>['PENDING','SIGNED','reference','Mika',100,[],true,false,false,true,false,false,key]),
    ['PENDING','SIGNED','entry-only','Nia',12,[],true],
    ['PENDING','SIGNED','unverified-share','Nia',12,[],true],
    ['PENDING','SIGNED','printed-labels','Mika',12,[],true],
    ['PENDING','SIGNED','fixed-passengers','Mika',12,[],true],
    ['PENDING','SIGNED','first-duty','Mika',67,[],true],
    ['PENDING','SIGNED','last-duty','Mika',12,[],true],
    ['PENDING','SIGNED','front-only','Mika',12,[],true],
    ['PENDING','SIGNED','skip-hire-credit','Mika',70,[],true],
    ['PENDING','SIGNED','no-history','Mika',42,[],true]
  ];
  const baselines=[railPrior[0],calendarPrior[0],schooldayPrior[0],stubPrior[0],voucherPrior[0],relayPrior[0],receiptPrior[0],archivePrior[0],extensionPrior[0],cashPrior[0],pressPrior[0],hatchPrior[0],transitPrior[0],printed[0],evening[0],framing[0],...[0,8,19,20].map(i=>earlier[i])];
  const matrix=current.concat(process.argv[23]==='all'?railPrior.concat(calendarPrior,schooldayPrior,stubPrior,voucherPrior,relayPrior,receiptPrior,archivePrior,extensionPrior,cashPrior,pressPrior,hatchPrior,transitPrior,printed,evening,framing,earlier):baselines);
  const selected=!process.argv[23] || process.argv[23]==='all'?matrix:[matrix[Number(process.argv[23])]];
  for (const args of selected) runs.push(await run(...args));
  console.log(JSON.stringify({kind:'scripted local MCP controls, no model',
    adapter:meta.checkout_revision,runtime:meta.runtime_revision,package:meta.integrity.package_version,
    intervention:'Compare the original timetable with a regular Monday and check the consequence of skipping the receipt stored with the old rider. Include 20 previous baselines or supply all for the full history.',
    runs},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
