import subprocess,os,getpass,ssl,sys,json,urllib.error,urllib.request,time
from pathlib import Path
def get_key():
    p=subprocess.run(['/usr/bin/security','find-generic-password','-s','PALE_OPENAI_API_KEY','-a',getpass.getuser(),'-w'],capture_output=True,timeout=140)
    key=p.stdout.strip()
    if p.returncode or not key.startswith(b'sk-') or any(c in key for c in b' \r\n\t'):
        sys.exit('Keychain access denied or key format unexpected. Return code '+str(p.returncode))
    return key.decode('ascii')
def request(key,endpoint,body=None):
    hdr={'Authorization':'Bearer '+key,'Content-Type':'application/json'}
    req=urllib.request.Request('https://api.openai.com/v1/'+endpoint,headers=hdr,data=None if body is None else json.dumps(body).encode())
    try:
        with urllib.request.urlopen(req,timeout=110) as r:
            return r.status,json.load(r),r.headers.get('x-request-id')
    except urllib.error.HTTPError as e:
        try: d=json.load(e).get('error',{})
        except ValueError: d={}
        return e.code,{k:str(d.get(k,'')).replace(key,'[redacted]')[:110] for k in ['type','code','param']},e.headers.get('x-request-id')
    except Exception as e:
        return 0,{'type':type(e).__name__,'reason':str(getattr(e,'reason',''))[:100].replace(key,'[redacted]')},None
if __name__=='__main__':
    key=get_key()
    for model in ['gpt-6.2-astra','gpt-6-astra']:
        code,o,r=request(key,'models/'+model)
        print(model,code,o.get('id') if code==200 else o,flush=True)
