"""v6 en partie invitée : ta commune, événement de la semaine, image de partage, statistiques coupées en test."""
import base64, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
PORT = 8821
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd='docs', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORT}/index.html?test'
os.makedirs('shots', exist_ok=True)
R = {'ok': 0, 'ko': 0, 'errors': []}
def chk(k, v):
    good = v not in (False, None, 0) or v is True
    R['ok' if good else 'ko'] += 1; print(('OK  ' if good else 'FAIL'), k, '' if v is True else v)
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, kw in [('bureau', dict(viewport={'width': 1366, 'height': 900})), ('mobile', dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2))]:
        c = b.new_context(**kw)
        c.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
        c.route('https://upload.wikimedia.org/**', lambda r: r.fulfill(status=404, body=''))
        c.route('https://data.geopf.fr/**', lambda r: r.fulfill(status=404, body=''))
        calls = []
        c.route('https://jzksymrhldlrjbyplyli.supabase.co/**', lambda r: (calls.append(r.request.url), r.fulfill(status=204, body='')))
        pg = c.new_page(); E = lambda code: pg.evaluate('c => __fdx(c)', code)
        pg.on('pageerror', lambda e: R['errors'].append(str(e)))
        pg.goto(URL); pg.wait_for_selector('.home', timeout=30000); pg.wait_for_timeout(600)
        if name == 'bureau':
            chk('accueil : tuile « Ta commune »', pg.locator('.hometile #hp').count() == 1)
            chk('accueil : tuile de l\'événement', pg.locator('.evtile').count() == 1)
            pg.screenshot(path='shots/v6_accueil_bureau.png', full_page=False)
            pg.fill('#hp', 'esnandes'); pg.wait_for_selector('#hpr [data-pick]'); pg.locator('#hpr [data-pick]').first.click(); pg.click('#cok'); pg.wait_for_timeout(500)
            chk('ta commune : Esnandes choisie', E("S.home") == '17153' and E("D.nom[D.byCode.get(S.home)]") == 'Esnandes')
            chk('ta commune : carte offerte', E("has(D.byCode.get('17153'))"))
            chk('ta commune : changement bloqué 30 jours', 'changer' in (E("Backend.setHome(D.byCode.get('17300')).err") or ''))
            chk('ta commune : tuile mise à jour', 'Esnandes' in pg.inner_text('.hometile'))
            er = E("evState().reg"); chk('événement : région de la semaine (' + er + ')', er in ['53', '93', '44', '84', '11', '28', '76', '27', '52', '32', '75', '94', '24'])
            chk('événement : fin dans moins de 7 jours', 0 < E("evEnds() - now()") <= 7 * 864e5)
            res = E(f"(() => {{ S.bonus += 40; const r = Backend.openPacks({{type:'reg', reg:'{er}'}}, 10, 'free'); return [r.packs.flat().every(x => x.ev), r.packs.flat().every(x => x.xp === xpOf(x.i, x.f, x.isNew) * 2)]; }})()")
            chk('événement : XP doublée sur la région', res == [True, True])
            chk('événement : 10 boosters comptés', E("evState().missions[0].prog") == 10)
            pg.goto(URL + '#missions'); pg.wait_for_selector('.evtile [data-act="evclaim"]'); b0 = E('S.bonus'); pg.locator('.evtile [data-act="evclaim"]').first.click(); pg.wait_for_timeout(400)
            chk('événement : défi récupéré (+3 boosters)', E('S.bonus') == b0 + 3 and E("evState().missions[0].claimed"))
            pg.screenshot(path='shots/v6_missions_evenement.png')
            size = E("cardImage(D.byCode.get('17300'), 3, 7).then(b => b ? b.size : 0)")
            chk('partage : image de la carte générée', size > 30000)
            data = E("cardImage(D.byCode.get('75056'), 0, 0).then(b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }))")
            open('shots/v6_partage.jpg', 'wb').write(base64.b64decode(data))
            E("openDetail(D.byCode.get('17153'), 0)"); pg.wait_for_selector('#modal [data-act="share"]'); pg.click('#modal [data-act="share"]')
            pg.wait_for_selector('#modal a[download]', timeout=15000); chk('partage : fenêtre avec téléchargement et message', pg.locator('#modal [data-act="sharecopy"]').count() == 1)
            pg.keyboard.press('Escape')
            chk('statistiques : aucun envoi en mode test', not any('/rpc/track' in u for u in calls))
            E("Online.on = false"); pg.goto(URL + '#stats'); pg.wait_for_timeout(500)
            chk('statistiques : page réservée à l\'administrateur', 'réservée' in pg.inner_text('#view'))
        else:
            pg.screenshot(path='shots/v6_accueil_mobile.png', full_page=True)
            chk('mobile : tuiles affichées', pg.locator('.evtile').count() == 1 and pg.locator('.hometile').count() == 1)
        c.close()
    b.close()
srv.terminate()
print('erreurs JavaScript :', R['errors'][:5]); print(f"--- {R['ok']} réussies, {R['ko']} échecs")
sys.exit(1 if R['ko'] or R['errors'] else 0)
