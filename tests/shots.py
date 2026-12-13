import subprocess, sys, time
from playwright.sync_api import sync_playwright
PORT=8812
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd='docs',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U=f'http://127.0.0.1:{PORT}/index.html?test'
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,vp,dsf in [('d',{'width':1366,'height':860},1),('m',{'width':390,'height':844},2)]:
        c=b.new_context(viewport=vp,device_scale_factor=dsf); c.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
        pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(U); pg.wait_for_selector('.hero'); pg.evaluate("c=>__fdx(c)","S.bonus+=60;Backend.openPacks({type:'dep',dep:'17'},30,'free');Backend.openPacks({type:'nat'},10,'free');render()"); pg.wait_for_timeout(1200)
        pg.screenshot(path=f'shots/s_{name}_home.png')
        for v in ['boosters','collection','missions']:
            pg.goto(U+'#'+v); pg.wait_for_timeout(1200); pg.screenshot(path=f'shots/s_{name}_{v}.png')
        pg.goto(U+'#collection'); pg.wait_for_timeout(600); pg.select_option('#fshow','own'); pg.wait_for_timeout(800); pg.screenshot(path=f'shots/s_{name}_owned.png')
        pg.locator('#grid .card').first.click(); pg.wait_for_timeout(900); pg.screenshot(path=f'shots/s_{name}_detail.png')
        print(name, errs)
    b.close()
srv.terminate()
