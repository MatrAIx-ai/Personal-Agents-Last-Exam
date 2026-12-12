"""Host-only Anthropic Messages transport for one capped #307 model run."""
import fcntl
import json
import os
import socket
import ssl
import urllib.error
import urllib.request
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

MODEL = 'claude-opus-5-5'
ROOT = Path(__file__).resolve().parent.parent
LEDGER = ROOT / 'runmeta' / 'meter.json'
LIMIT = 6_250_000   # USD in fifths of a microdollar: $1.25 total
RATE = {'input_tokens':20,'output_tokens':100,'cache_creation_input_tokens':25,'cache_read_input_tokens':1}
MAX_OUTPUT = 16384

class RequestBlocked(RuntimeError):
    pass

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def timestamp():
    return datetime.now(timezone.utc).isoformat()

def key():
    # A host-only env file holding ANTHROPIC_API_KEY=...; the key never enters the task container.
    source = Path(os.environ['PALE_ANTHROPIC_ENV_FILE'])
    with source.open() as f:
        for line in f:
            name, sep, val = line.strip().removeprefix('export ').partition('=')
            if sep and name.strip() == 'ANTHROPIC_API_KEY':
                val = val.strip()
                if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
                    val = val[1:-1]
                if val and not any(ch.isspace() for ch in val):
                    return val
    raise RequestBlocked('PALE Anthropic API key is unavailable')

def call(endpoint, payload=None):
    if endpoint not in ('/v1/models/'+MODEL, '/v1/messages/count_tokens', '/v1/messages'):
        raise RequestBlocked('Unexpected endpoint')
    req=urllib.request.Request('https://api.anthropic.com'+endpoint,
        data=encode(payload) if payload is not None else None,
        headers={'anthropic-version':'2023-06-01','x-api-key':key(),'Content-Type':'application/json'})
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(req, timeout=550) as response:
            result=json.load(response)
            return result, response.headers.get('request-id')
    except urllib.error.HTTPError as exc:
        try:
            err=json.loads(exc.read()).get('error',{})
        except (ValueError,UnicodeError):
            err={}
        message=str(err.get('message',''))
        reason = 'insufficient provider balance' if any(s in message.lower() for s in ('credit balance','insufficient credit','insufficient balance')) else str(err.get('type','http_error'))
        if reason != 'insufficient provider balance' and exc.code == 400:
            # Whitelist input-validation diagnostics; never log request headers or message bodies.
            reason += ' (invalid request)'
        error = RequestBlocked(f'Anthropic HTTP {exc.code}: {reason}; request_id={exc.headers.get("request-id","unknown")}')
        error.http_status=exc.code
        error.provider_reason=reason
        raise error from None
    except (OSError,socket.timeout,ssl.SSLError,ValueError) as exc:
        raise RequestBlocked(f'Anthropic transport error: {type(exc).__name__}; remote completion unknown') from None

def encode(data):
    return json.dumps(data, ensure_ascii=False,separators=(',',':')).encode('utf8')

def save(state):
    temp=LEDGER.with_suffix('.new')
    with temp.open('w') as f:
        json.dump(state,f,indent=2); f.write('\n'); f.flush(); os.fsync(f.fileno())
    os.replace(temp,LEDGER)

def usd(units):
    return float(Decimal(units)/5_000_000)

def request_message(payload, *, session, turn):
    if payload.get('model') != MODEL or payload.get('output_config') != {'effort':'high'} or payload.get('thinking',{}).get('type') != 'adaptive' or payload.get('max_tokens') != MAX_OUTPUT:
        raise RequestBlocked('Unexpected model, effort or output ceiling')
    if set(payload)-{'model','max_tokens','system','tools','messages','thinking','output_config','cache_control'}:
        raise RequestBlocked('Unexpected transport option')
    if any('type' in tool for tool in payload.get('tools', [])):
        raise RequestBlocked('Unexpected server-side tool')
    payload={**payload, 'cache_control':{'type':'ephemeral'}, 'service_tier':'standard_only','inference_geo':'global'}
    count_fields = ('model','system','messages','tools','thinking')
    count_body={k:payload[k] for k in count_fields if k in payload}
    with LEDGER.with_suffix('.lock').open('a+') as fd:
        fcntl.flock(fd,fcntl.LOCK_EX)
        state=json.loads(LEDGER.read_bytes()) if LEDGER.exists() else {'model':MODEL,'cap_usd':1.25,'spent_units':0,'requests':[]}
        if any(r['status']!='settled' for r in state['requests']):
            raise RequestBlocked('Previous generation stopped or remains unsettled; no repeat')
        if any((r['session'],r['turn'])==(session,turn) for r in state['requests']):
            raise RequestBlocked('Duplicate generation for this session and turn')
        counted,_=call('/v1/messages/count_tokens',count_body)
        tokens=counted['input_tokens']
        if type(tokens) is not int or tokens < 0:
            raise RequestBlocked('Missing provider input estimate')
        upper=max(len(encode(payload))+4096, (tokens*11+9)//10+4096)
        reserve=upper*RATE['cache_creation_input_tokens']+MAX_OUTPUT*RATE['output_tokens']
        if state['spent_units']+reserve>LIMIT:
            raise RequestBlocked(f'Trial budget guard blocked call before generation; settled USD {usd(state["spent_units"]):.6f}')
        item={'session':session,'turn':turn,'started_at':timestamp(),'counted_input':tokens,'admission_input':upper,
              'reserved_usd':usd(reserve),'status':'reserved'}
        state['requests'].append(item);save(state)
        try:
            data,rid=call('/v1/messages',payload)
            usage=data['usage']
            if not all(type(usage.get(k)) is int and usage[k]>=0 for k in RATE):
                raise RequestBlocked('Incomplete provider usage; reservation retained')
            if usage.get('cache_creation',{}).get('ephemeral_1h_input_tokens',0):
                raise RequestBlocked('Unexpected cache retention; reservation retained')
            used=sum(usage[k]*price for k,price in RATE.items())
            item.update(response_model=data.get('model'),message_id=data.get('id'),request_id=rid,
                        usage={k:usage[k] for k in RATE},stop_reason=data.get('stop_reason'),
                        published_price_usd=usd(used),completed_at=timestamp(),status='settled')
            state['spent_units']+=used; state['estimated_usd']=usd(state['spent_units']);save(state)
            if data.get('model')!=MODEL or used>reserve or state['spent_units']>LIMIT:
                item['status']='unexpected model or usage';save(state)
                raise RequestBlocked('Model identity or observed usage differed from the admitted call; run stopped')
            return data, usd(used)
        except Exception as error:
            if item['status']=='reserved':
                if getattr(error,'http_status',None) in (400,401,403,404,413,429):
                    item['status']='rejected';item['provider_reason']=getattr(error,'provider_reason','request rejected')
                else:
                    item['status']='unsettled'
                item['completed_at']=timestamp();save(state)
            raise

if __name__=='__main__':
    card,rid=call('/v1/models/'+MODEL)
    if card.get('id')!=MODEL:
        raise RequestBlocked('Unexpected model catalog response')
    print(json.dumps({'model_id':card['id'],'display_name':card.get('display_name'),'created_at':card.get('created_at'),'request_id':rid,'generation':False}))
