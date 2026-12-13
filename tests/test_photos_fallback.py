"""Photos : repli sur l'API Wikidata quand le service SPARQL est indisponible, et nouvel essai d'image."""
import json, re, subprocess, sys, time, urllib.parse
from playwright.sync_api import sync_playwright
PORT=8816
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd='docs',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
img=open('tests/fixtures/fake.jpg','rb').read(); calls={'sparql':0,'search':0,'ents':0,'co':0,'img330':0,'img500':0}
H={'access-control-allow-origin':'*'}
def sparql(route): calls['sparql']+=1; route.fulfill(status=403,body='forbidden')
def wdapi(route):
    q=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)
    if q.get('meta')==['siteinfo']: return route.fulfill(status=200,content_type='application/json',headers=H,body='{"query":{}}')
    if q.get('list')==['search']:
        calls['search']+=1; codes=re.findall(r'P374=(\w+)',q['srsearch'][0])
        return route.fulfill(status=200,content_type='application/json',headers=H,body=json.dumps({'query':{'search':[{'title':'Q'+c} for c in codes]}}))
    if q.get('action')==['wbgetentities']:
        calls['ents']+=1; ents={}
        for qid in q['ids'][0].split('|'):
            c=qid[1:]; cl={'P374':[{'mainsnak':{'datavalue':{'value':c}}}]}
            if int(c[-1:],16)%3: cl['P18']=[{'mainsnak':{'datavalue':{'value':'Vue '+c+'.jpg'}}}]
            ents[qid]={'claims':cl}
        return route.fulfill(status=200,content_type='application/json',headers=H,body=json.dumps({'entities':ents}))
    route.fulfill(status=400,body='?')
def co(route):
    calls['co']+=1; t=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)['titles'][0].split('|')
    pages=[{'title':x,'imageinfo':[{'mime':'image/jpeg','width':3000,'height':2000,'thumburl':'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/'+x[5:].replace(' ','_')+'/500px-'+x[5:].replace(' ','_')+'?utm_source=commons.wikimedia.org&utm_content=thumbnail','extmetadata':{'Artist':{'value':'Auteur Test'},'LicenseShortName':{'value':'CC BY-SA 4.0'}}}]} for x in t]
    route.fulfill(status=200,content_type='application/json',headers=H,body=json.dumps({'query':{'pages':pages}}))
def up(route):
    if '/330px-' in route.request.url: calls['img330']+=1; return route.fulfill(status=404,body='')
    calls['img500']+=1; route.fulfill(status=200,content_type='image/jpeg',body=img)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1366,'height':860})
    c.route('https://query.wikidata.org/**',sparql); c.route('https://www.wikidata.org/**',wdapi); c.route('https://commons.wikimedia.org/**',co); c.route('https://upload.wikimedia.org/**',up)
    c.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    U=f'http://127.0.0.1:{PORT}/index.html?test'
    pg.goto(U); pg.wait_for_selector('.home'); pg.wait_for_timeout(6000)
    print('mode/backend', pg.evaluate("c=>__fdx(c)","[PN.mode,PN.backend,PN.found,PN.err]"))
    print('photos sur l\'accueil', pg.evaluate("document.querySelectorAll('.hpack img, .home .card img').length"))
    pg.goto(U+'#collection'); pg.wait_for_selector('#grid .card'); pg.wait_for_timeout(7000)
    print('images affichées dans la grille', pg.evaluate("[...document.querySelectorAll('#grid .card img')].filter(i=>i.complete&&i.naturalWidth>0).length"))
    pg.screenshot(path='/home/claude/fdx2/shots/fb_grid.png')
    b.close()
srv.terminate()
print('appels', calls, 'erreurs', errs)
