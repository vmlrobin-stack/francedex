import json, re, subprocess, sys, time, urllib.parse, hashlib
from playwright.sync_api import sync_playwright
PORT=8831; ROOT='docs'
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
IM=[open('tests/fixtures/fake.jpg','rb').read() for k in range(6)]
H={'access-control-allow-origin':'*'}
def wdapi(route):
    q=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)
    if q.get('meta')==['siteinfo']: return route.fulfill(status=200,content_type='application/json',headers=H,body='{"query":{}}')
    if q.get('list')==['search']:
        codes=re.findall(r'P374=(\w+)',q['srsearch'][0]); return route.fulfill(status=200,content_type='application/json',headers=H,body=json.dumps({'query':{'search':[{'title':'Q'+c} for c in codes]}}))
    if q.get('action')==['wbgetentities']:
        ents={}
        for qid in q['ids'][0].split('|'):
            c=qid[1:]; cl={'P374':[{'mainsnak':{'datavalue':{'value':c}}}]}
            if sum(map(ord,c))%5: cl['P18']=[{'mainsnak':{'datavalue':{'value':'Vue '+c+'.jpg'}}}]
            ents[qid]={'claims':cl}
        return route.fulfill(status=200,content_type='application/json',headers=H,body=json.dumps({'entities':ents}))
    route.fulfill(status=400,body='?')
def co(route):
    t=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)['titles'][0].split('|')
    pages=[{'title':x,'imageinfo':[{'mime':'image/jpeg','width':3000,'height':2000,'thumburl':'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/'+x[5:].replace(' ','_')+'/500px-'+x[5:].replace(' ','_')+'?utm_source=x','extmetadata':{'Artist':{'value':'Jeanne Photographe'},'LicenseShortName':{'value':'CC BY-SA 4.0'}}}]} for x in t]
    route.fulfill(status=200,content_type='application/json',headers=H,body=json.dumps({'query':{'pages':pages}}))
def up(route):
    k=int(hashlib.md5(route.request.url.split('/')[-1].encode()).hexdigest(),16)%6
    route.fulfill(status=200,content_type='image/jpeg',body=IM[k])
def ctx(b, w, h, mobile=False):
    c=b.new_context(viewport={'width':w,'height':h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    c.route('https://query.wikidata.org/**',lambda r:r.fulfill(status=403,body='no')); c.route('https://www.wikidata.org/**',wdapi)
    c.route('https://commons.wikimedia.org/**',co); c.route('https://upload.wikimedia.org/**',up)
    return c
