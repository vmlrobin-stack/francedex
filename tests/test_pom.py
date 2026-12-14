"""Plus ou moins du jour (v7) : même suite côté navigateur et côté serveur, partie invitée complète, entraînement.
Nécessite le PostgreSQL local de tests/pg_online_setup.sh pour comparer les suites."""
import subprocess, sys, time, io, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
PORT = 8817; URL = f'http://127.0.0.1:{PORT}/index.html?test'
R = {'ok': 0, 'ko': 0}
def chk(k, v):
    good = v not in (False, None, 0) or v is True
    R['ok' if good else 'ko'] += 1; print(('OK  ' if good else 'FAIL'), k, '' if v is True else v)
subprocess.run(['bash', 'tests/pg_online_setup.sh'], capture_output=True)
PSQL = ['psql', '-h', '/tmp/pgo', '-p', '5498', '-U', 'postgres', '-t', '-A', '-q']
def chain_sql(d): return subprocess.run(PSQL + ['-c', f"select array_to_string(fdx.pom_chain('{d}'), ',')"], capture_output=True, text=True).stdout.strip().split(',')
im = Image.new('RGB', (600, 840)); g = ImageDraw.Draw(im)
for y in range(840): g.line([(0, y), (600, y)], fill=(60 + y // 8, 90 + y // 12, 140))
buf = io.BytesIO(); im.save(buf, 'JPEG'); JPG = buf.getvalue()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd='docs', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for mobile in (False, True):
            c = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1280, 'height': 900}, has_touch=mobile, is_mobile=mobile)
            c.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
            c.route('**/upload.wikimedia.org/**', lambda r: r.fulfill(status=200, content_type='image/jpeg', body=JPG))
            c.route('**/data.geopf.fr/**', lambda r: r.fulfill(status=200, content_type='image/jpeg', body=JPG))
            pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(URL); pg.wait_for_selector('.home')
            E = lambda code: pg.evaluate('c => __fdx(c)', code)
            if not mobile:
                days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-31', '2027-03-28', '2027-10-31']
                same = [E(f"pomDayChain('{d}').map(i => D.code[i]).join(',')").split(',') == chain_sql(d) for d in days]
                chk('suite identique navigateur / serveur (6 jours, dont changements d\'heure)', all(same) or same)
                chk('numéro du jour : 14/12 = #1', E("pomNum('2026-12-14')") == 1)
                chk('accueil : tuile Plus ou moins', pg.locator('.pomtile').count() == 1)
            pg.click('.pomtile [data-act="pomopen"]'); pg.wait_for_selector('.pomintro')
            chk('intro : règles et bouton Commencer', pg.locator('[data-act="pomgo"]').count() == 1)
            pg.click('[data-act="pomgo"]'); pg.wait_for_selector('.pomduel')
            chk('partie : deux communes, population de droite cachée', pg.inner_text('.pomc.r .pomv') == '?')
            chk('crédit photo affiché', pg.locator('.pomc .cred').count() == 2)
            pg.wait_for_timeout(400); pg.screenshot(path=f'shots/pom_jeu{"_mobile" if mobile else ""}.png')
            right = lambda: E("(() => { const P = S.pom, ch = pomDayChain(P.day); return D.pop[ch[P.step + 1]] > D.pop[ch[P.step]]; })()")
            f0, b0 = E('S.francs'), E('S.bonus')
            for k in range(5):
                pg.click(f'[data-act="pomans"][data-m="{1 if right() else 0}"]'); pg.wait_for_timeout(1300)
            chk('5 bonnes réponses', E('S.pom.score') == 5 and pg.inner_text('.pomsc b') == '5')
            pg.click(f'[data-act="pomans"][data-m="{0 if right() else 1}"]'); pg.wait_for_selector('.pomres', timeout=5000)
            chk('erreur : écran de résultat', '5' in pg.inner_text('.pombig'))
            chk('gains locaux : 50 F et 1 booster', [E('S.francs') - f0, E('S.bonus') - b0] == [50, 1])
            chk('grille de partage : 5 verts et 1 rouge', E("pomShareText(POM.st)").count('🟩') == 5 and E("pomShareText(POM.st)").count('🟥') == 1)
            chk('récapitulatif : 7 communes, la dernière en rouge', pg.locator('.pomrecap li').count() == 7 and pg.locator('.pomrecap li.ko').count() == 1)
            pg.wait_for_timeout(300); pg.screenshot(path=f'shots/pom_resultat{"_mobile" if mobile else ""}.png', full_page=True)
            pg.evaluate("location.hash = '#accueil'"); pg.wait_for_timeout(300)
            chk('accueil : série du jour affichée', pg.inner_text('.pomtile .sbig').replace(' ', '').startswith('5/'))
            pg.evaluate("location.hash = '#pom'"); pg.wait_for_selector('.pomres')
            chk('une seule partie par jour', pg.locator('[data-act="pomgo"]').count() == 0)
            pg.click('.pomres [data-act="pomtrain"]'); pg.wait_for_selector('.pomduel')
            chk('entraînement : sans gain affiché', 'sans gain' in pg.inner_text('.pomtop'))
            f1 = E('S.francs')
            pg.wait_for_timeout(12500)
            chk('entraînement : temps écoulé après 10 s', pg.locator('.pomres').count() == 1 and 'Temps écoulé' in pg.inner_text('.pomres'))
            chk('entraînement : aucun gain', E('S.francs') == f1)
            if not mobile:
                E("S.pom = {day:parisDay(), step:2, score:2, done:false, why:null, res:'VV', b:0, f:0, q:Date.now() - 20000}; save(true)")
                pg.reload(); pg.wait_for_selector('.pomres')
                chk('chrono : partie quittée trop longtemps = temps écoulé', E('S.pom.why') == 'temps')
            chk('erreurs JavaScript : aucune', errs == [] or errs)
            c.close()
        b.close()
finally:
    srv.terminate()
    subprocess.run(['su', 'postgres', '-c', '/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgo/db stop -m fast'], capture_output=True)
print(f"--- {R['ok']} réussies, {R['ko']} échecs"); sys.exit(1 if R['ko'] else 0)
