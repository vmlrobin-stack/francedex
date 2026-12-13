exec(open(__file__.replace('perf_mobile.py', 'shots_lib.py')).read())
import json as J, sys as SY
label = SY.argv[1] if len(SY.argv) > 1 else 'mesure'
FPS = """() => new Promise(res => { const t = []; let last = performance.now(); const end = last + %d; function f(now) { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.shift(); const s = t.slice().sort((a,b)=>a-b); res({fps: Math.round(1000 * t.length / t.reduce((a,b)=>a+b,0)), p95: Math.round(s[Math.floor(s.length*.95)]), lents: t.filter(x => x > 34).length, n: t.length}); } } requestAnimationFrame(f); })"""
out = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    c = ctx(b, 390, 844, True); pg = c.new_page()
    pg.route('https://data.geopf.fr/**', lambda r: r.fulfill(status=200, content_type='image/jpeg', body=IM[3]))
    cdp = c.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 6})
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?test'); pg.wait_for_selector('.home'); pg.wait_for_timeout(2500)
    out['accueil (immobile)'] = pg.evaluate(FPS % 2500)
    pg.evaluate("__fdx(\"S.bonus+=200;Backend.openPacks({type:'nat'},40,'free');recount();save(true)\")")
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?test#collection'); pg.wait_for_timeout(2500)
    pg.evaluate("window.__s = setInterval(() => scrollBy(0, 40), 16)"); out['collection (défilement)'] = pg.evaluate(FPS % 2500); pg.evaluate("clearInterval(window.__s)")
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?test#boosters'); pg.wait_for_timeout(1200)
    pg.click('[data-act="open"][data-n="1"]'); pg.wait_for_timeout(300)
    out['ouverture : booster'] = pg.evaluate(FPS % 1500)
    pg.locator('#op .pack').click(); out['ouverture : déchirure + pile'] = pg.evaluate(FPS % 2200)
    pg.mouse.click(195, 420); out['ouverture : révélation'] = pg.evaluate(FPS % 1500)
    c.close(); b.close()
srv.terminate()
print(label, J.dumps(out, ensure_ascii=False))
J.dump(out, open(f'reports/fluidite_{label}.json', 'w'), ensure_ascii=False)
