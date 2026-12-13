"""Teste la récupération des photos dans le navigateur avec des réponses imitant Wikidata, Commons et upload.wikimedia.org."""
import json, re, subprocess, sys, time, urllib.parse
from playwright.sync_api import sync_playwright
PORT=8814
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd='docs',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
img=open('tests/fixtures/fake.jpg','rb').read(); calls={'wd':0,'co':0,'img':0}
def wd(route):
    q=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)['query'][0]
    if q.strip()=='ASK{}': return route.fulfill(status=200,content_type='application/sparql-results+json',headers={'access-control-allow-origin':'*'},body='{"head":{},"boolean":true}')
    calls['wd']+=1; codes=re.findall(r'"(\w+)"',q); b=[]
    for k,c in enumerate(codes):
        if k%6==0: continue
        it={'insee':{'value':c},'item':{'value':'http://www.wikidata.org/entity/Q'+c}}
        if k%5!=0: it['image']={'value':'http://commons.wikimedia.org/wiki/Special:FilePath/Vue%20'+c+'.jpg'}
        b.append(it)
    route.fulfill(status=200,content_type='application/sparql-results+json',headers={'access-control-allow-origin':'*'},body=json.dumps({'results':{'bindings':b}}))
def co(route):
    calls['co']+=1; t=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)['titles'][0].split('|'); pages=[]
    for k,x in enumerate(t):
        fn=x[5:].replace(' ','_'); lic='CC BY-NC 2.0' if k%10==3 else 'CC BY-SA 4.0'
        pages.append({'title':x,'imageinfo':[{'mime':'image/jpeg','width':3000,'height':2000,'thumburl':'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/'+fn+'/500px-'+fn,'extmetadata':{'Artist':{'value':'<a href="#">Photographe Test</a>'},'LicenseShortName':{'value':lic},'LicenseUrl':{'value':'https://creativecommons.org/licenses/by-sa/4.0/'}}}]})
    route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps({'query':{'pages':pages}}))
def up(route): calls['img']+=1; route.fulfill(status=200,content_type='image/jpeg',body=img)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1366,'height':860})
    c.route('https://query.wikidata.org/**',wd); c.route('https://commons.wikimedia.org/**',co); c.route('https://upload.wikimedia.org/**',up)
    c.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    U=f'http://127.0.0.1:{PORT}/index.html?test'
    pg.goto(U); pg.wait_for_selector('.home'); pg.wait_for_timeout(5000)
    print('mode', pg.evaluate("c=>__fdx(c)","PN.mode"), 'photos', pg.evaluate("c=>__fdx(c)","PN.found"))
    pg.screenshot(path='shots/ph_home.png')
    pg.goto(U+'#collection'); pg.wait_for_selector('#grid .card'); pg.wait_for_timeout(6000); pg.screenshot(path='shots/ph_collection.png')
    print('imgs in grid', pg.evaluate("document.querySelectorAll('#grid .card img').length"), 'cartes', pg.evaluate("document.querySelectorAll('#grid .card').length"))
    pg.locator('#grid .card img').first.click(); pg.wait_for_timeout(700); pg.screenshot(path='shots/ph_detail.png')
    pg.keyboard.press('Escape')
    pg.goto(U+'#admin'); pg.wait_for_timeout(800)
    t0=time.time(); pg.click('[data-act="phall"]'); pg.wait_for_timeout(9000); pg.screenshot(path='shots/ph_admin.png')
    st=pg.evaluate("c=>__fdx(c)","[PN.found,PN.none,PN.full&&PN.full.done,PN.full&&PN.full.total,PHC.size]"); print('après 9 s de récupération complète', st)
    pg.goto(U); pg.wait_for_selector('.home'); pg.wait_for_timeout(1500)
    print('après rechargement (cache IndexedDB)', pg.evaluate("c=>__fdx(c)","[PHC.size,PN.found]"))
    ex=json.loads(pg.evaluate("c=>__fdx(c)","PN.exportJSON()")); print('export', ex['format'], sum(len(v) for v in ex['deps'].values()))
    b.close()
srv.terminate()
print('appels', calls, 'erreurs', errs)
