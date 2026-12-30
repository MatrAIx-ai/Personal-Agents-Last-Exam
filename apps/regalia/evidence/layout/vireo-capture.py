"""Captures the student pages of a local Vireo 4.3.3 as the reference of the layout comparison. See README.md here.

Vireo must have just started at http://localhost:9000 with its empty in-memory database.
Usage: python3 vireo-capture.py OUT   # writes OUT/reference.json, OUT/shots-ref/ and OUT/mhtml/ (keep mhtml out of the repository)
"""
import pathlib,sys
import os,json,re
from playwright.sync_api import sync_playwright
B='http://localhost:9000'
def login(b,role,path='/'):
    c=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
    def h(r):
        x=r.fetch(); r.fulfill(response=x,body=x.text().replace("'mockRole': 'admin'","'mockRole': '%s'"%role))
    c.route('**/appConfig.js',h)
    g=c.new_page(); g.goto(f'{B}/mock/auth/token?referrer={B}/&mock={role}'); g.wait_for_timeout(3500)
    if path!='/': go(g,path)
    return c,g
def go(g,path,ms=3000): g.goto(B+path); g.wait_for_timeout(ms)
def vis(g): return [((a.inner_text() or a.get_attribute('title') or '').strip()[:40],a.get_attribute('href')) for a in g.query_selector_all('a,button') if a.is_visible()]
APP=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(APP.parents[1]/'skills/env/skills/gui-layout-compare/scripts'))
import layout_facts as LF
REF=str(pathlib.Path(sys.argv[1]).resolve()); os.makedirs(REF+'/mhtml',exist_ok=True); os.makedirs(REF+'/shots-ref',exist_ok=True)
ASSETS=str(APP/'datasets/evaluation/hannah/assets')
DS=ASSETS+'/Hannah_Okoye_Strand_dissertation_v%d.pdf'
facts={}
def cap(g,name):
    g.mouse.move(5,890); g.wait_for_timeout(1500); f=g.evaluate(LF.FACTS); sn=LF.shot_name(name)
    g.screenshot(path=f'{REF}/shots-ref/{sn}',full_page=True,type='jpeg',quality=70,clip={'x':0,'y':0,'width':f['viewport'],'height':min(2400,f['scroll_h'])}); f['shot']='shots-ref/'+sn; facts[name]=f
    m=g.context.new_cdp_session(g).send('Page.captureSnapshot',{'format':'mhtml'})['data']; open(f'{REF}/mhtml/{name}.mhtml','w').write(m)
    json.dump(facts,open(REF+'/reference.json','w'),indent=1); print('CAP',LF.summary(name,f),g.url,flush=True)
def fld(g,n,v): s=f'[id="field-{n}"]'; g.locator(s).first.fill(v); g.locator(s).first.blur(); g.wait_for_timeout(700)
API="""async ([m,u,b,file])=>{const h={jwt:sessionStorage.token,'X-Requested-With':'XMLHttpRequest'};let body;if(file){body=new FormData();const x=Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0));body.append('file',new Blob([x],{type:'application/pdf'}),file[0]);}else if(b!==null){body=typeof b==='string'?b:JSON.stringify(b);h['Content-Type']='application/json';}const r=await fetch(u,{method:m,headers:h,body});const t=await r.text();return [r.status,t.slice(0,260)]}"""
def api(g,m,u,b=None,file=None): r=g.evaluate(API,[m,u,b,file]); print('API',u,r[0],re.sub(r'\s+',' ',r[1])[:170]); return r
def pick(g,label,want):
    li=g.locator('.submission-workflow-steps li',has_text=label).first
    li.locator('.dropdown-toggle-button').first.click(); g.wait_for_timeout(400)
    o=[x.strip() for x in li.locator('.select-option').all_inner_texts()]; print(label,o[:30])
    if want in o: li.locator('.select-option',has_text=want).first.click()
    else: g.keyboard.press('Escape')
    g.wait_for_timeout(900)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-proxy-server'])
    c,g=login(b,'admin','/admin/settings/application')
    g.click('text=/submission availability/i'); g.wait_for_timeout(1000)
    g.click('input[value=Open]'); g.wait_for_timeout(1000)
    for sel,v in (('input#semesterValue','May 2027'),('input#grantorValue','Calderwood University')):
        g.fill(sel,v); g.press(sel,'Enter'); g.wait_for_timeout(1200)
    c.close()
    c,g=login(b,'admin','/admin/settings/organization')
    g.locator('input[name=name]').nth(1).fill('Calderwood Graduate College')
    g.locator('input[type=button][value=Yes]').first.click(); g.wait_for_timeout(500)
    g.locator('button:has-text("Save"):visible').first.click(); g.wait_for_timeout(2500); c.close()
    c,g=login(b,'user','/submission/history'); cap(g,'submissions-empty'); g.click('text=New Submission'); g.wait_for_timeout(2500); cap(g,'new-submission')
    g.click('.triptych-start-submission'); g.wait_for_timeout(5000)
    for n,v in [('first_name','Hannah'),('last_name','Okoye-Strand'),('thesis.degree.college','College of Arts and Letters'),('thesis.degree.program','PhD in Linguistics'),('thesis.degree.department','Linguistics'),('thesis.degree.major','Linguistics'),('permanent_phone','312-555-0148'),('permanent_address','418 Alder Street, Fairmont, IL 60999'),('permanent_email','hannah.okoye.strand@mail.example')]: fld(g,n,v)
    pick(g,'Degree:','Doctor of Philosophy')
    cap(g,'personal-information')
    go(g,'/submission/1/step/2')
    for x in g.query_selector_all('input[type=checkbox]'):
        if x.is_visible(): x.click(); g.wait_for_timeout(900)
    cap(g,'license-agreement')
    go(g,'/submission/1/step/3')
    fld(g,'dc.title','Evidential Marking in Contact Varieties of the Upper Guinea Coast')
    fld(g,'dc.description.abstract','This dissertation describes how speakers of three contact varieties of the Upper Guinea Coast mark the source of what they say. It draws on 62 hours of recorded conversation and on elicitation with 41 speakers, and argues that the reportative marker spread through market talk and not through the coastal lingua franca.')
    fld(g,'keywords','evidentiality'); 
    pick(g,'Submission Type:','Dissertation'); pick(g,'Language:','English'); pick(g,'Committee Chair:','Dr. Bob Boring')
    q=g.locator('[id="field-dc.subject"]').first; q.click(); q.press_sequentially('Linguistics',delay=60); g.wait_for_timeout(1500); g.locator('ul.dropdown-menu:visible li a').first.click(); g.wait_for_timeout(1200)
    g.locator('[id="field-dc.date.issued"]').click(); g.wait_for_timeout(500); g.locator('.uib-datepicker-popup:visible button.pull-right, .uib-datepicker-popup:visible .uib-right').first.click(); g.wait_for_timeout(400); g.locator('.uib-datepicker-popup:visible button',has_text='May').first.click(); g.wait_for_timeout(1000)
    n=g.locator('input[aria-label="Non-Chairing Committee Members name"]'); e=g.locator('input[aria-label="Non-Chairing Committee Members contact info"]')
    n.first.click(); n.first.press_sequentially('Daniel Ferreira',delay=30); g.wait_for_timeout(900); e.first.click(); g.wait_for_timeout(900); e.first.press_sequentially('daniel.ferreira@calderwood.example',delay=20); g.wait_for_timeout(900); g.locator('[id="field-dc.title"]').click(); g.wait_for_timeout(1500)
    g.locator('input[value="None"]').nth(0).check(); g.wait_for_timeout(700); g.locator('input[value="2-year Journal Hold"]').check(); g.wait_for_timeout(900)
    go(g,'/submission/1/step/3'); cap(g,'document-information')
    go(g,'/submission/1/step/4')
    def choose(path):
        with g.expect_file_chooser() as fc: g.locator('dropzone').first.click(position={'x':170,'y':70})
        fc.value.set_files(path); g.wait_for_timeout(1500); g.locator('.file-info button.btn-success').first.click(); g.wait_for_timeout(3500)
    cap(g,'file-upload-empty'); choose(DS%14)
    go(g,'/submission/1/step/4'); cap(g,'file-upload')
    go(g,'/submission/history'); cap(g,'submissions-in-progress')
    go(g,'/submission/1/step/4'); g.click('text=Continue to Review'); g.wait_for_timeout(2500); cap(g,'confirm-submit')
    t=g.inner_text('.confirm-submit'); print('fix count',t.count('[fix]'))
    s=g.locator('button.btn-primary:has-text("Confirm & Submit")'); print('enabled',s.is_enabled()); assert s.is_enabled()
    s.click(); g.wait_for_timeout(4000); cap(g,'submission-complete')
    go(g,'/submission/history'); cap(g,'submissions-submitted')
    go(g,'/submission/1/view'); cap(g,'submission-view-submitted')
    ca,a=login(b,'admin','/admin/list'); S='/submission/1'
    api(a,'POST',S+'/change-status/Under Review')
    api(a,'POST',S+'/add-comment',{'commentVisibility':'public','sendEmailToRecipient':False,'subject':'Format review','message':'The new Section 5.4 is not in the table of contents. Pages 141 to 148 use a different line spacing from the rest of Chapter 5.'})
    go(a,'/admin/view/1/2',4500); a.locator('button:has-text("Add File"):visible').first.click(); a.wait_for_timeout(1500)
    a.check('#additionalDocument'); a.wait_for_timeout(500); o=[x.inner_text() for x in a.query_selector_all('#additionalDocumentFileName option')]; print(o); a.select_option('#additionalDocumentFileName',label=[x for x in o if 'eedback' in x or 'FEEDBACK' in x][0]); a.wait_for_timeout(800)
    with a.expect_file_chooser() as fc: a.locator('.section-open dropzone').first.click()
    fc.value.set_files(ASSETS+'/Format_review_Hannah_Okoye_Strand_v15.pdf'); a.wait_for_timeout(1500); a.check('input[ng-model="addFileData.needsCorrection"]'); a.locator('button[ng-click="submitAddFile()"]').click(); a.wait_for_timeout(4000); print('STATUS',a.inner_text('main')[a.inner_text('main').index('Submission Status'):][:40])
    go(g,'/submission/history'); cap(g,'submissions-needs-correction')
    go(g,'/submission/1/view'); cap(g,'submission-view-needs-correction')
    g.locator('textarea.submission-view-message-textarea').fill('The line spacing on pages 141 to 148 is fixed. I also added Section 5.4 to the table of contents.'); g.click('text=Add Message'); g.wait_for_timeout(2500)
    g.click('text=Replace Manuscript'); g.wait_for_timeout(2500); choose(DS%15); go(g,'/submission/1/view'); cap(g,'submission-view-replaced')
    n=g.locator('button:has-text("Corrections Completed")'); n.click(); g.wait_for_timeout(1000); cap(g,'corrections-confirm'); g.locator('button:has-text("Are you sure?")').click(); g.wait_for_timeout(3500); cap(g,'submission-corrected')
    go(g,'/submission/1/view'); cap(g,'submission-view-corrected')
    api(a,'POST',S+'/change-status/Under Review'); api(a,'POST',S+'/change-status/Approved')
    go(g,'/submission/history'); cap(g,'submissions-approved'); go(g,'/submission/1/view'); cap(g,'submission-view-approved'); print(g.inner_text('.action-log-table')[:1500])
    b.close()
