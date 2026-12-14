"""Mode en ligne de bout en bout dans Chromium : comptes, partie serveur, amis, échange, classement,
déconnexion, reconnexion, session expirée, suppression de compte. Le serveur Supabase est simulé par
tests/supabase_mock.py, qui exécute les vraies fonctions SQL dans une base PostgreSQL locale."""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from supabase_mock import Mock, sql

subprocess.run(['bash', 'tests/pg_online_setup.sh'], check=True, capture_output=True)
sql("update game_config set max_packs_per_minute = 100000")
PORT = 8813
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd='docs', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORT}/index.html?test'
os.makedirs('shots', exist_ok=True)
R = {'errors': [], 'ok': 0, 'ko': 0}
def chk(k, v):
    good = v not in (False, None, 0) or v is True
    R['ok' if good else 'ko'] += 1; print(('OK  ' if good else 'FAIL'), k, '' if v is True else v)
def q(s): return sql(s)[1]
M = Mock()
with sync_playwright() as p:
    b = p.chromium.launch()
    def ctx_(w, h, mobile=False):
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile)
        c.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
        c.route('https://jzksymrhldlrjbyplyli.supabase.co/**', M)
        c.route('https://upload.wikimedia.org/**', lambda r: r.fulfill(status=404, body=''))
        c.route('https://data.geopf.fr/**', lambda r: r.fulfill(status=404, body=''))
        pg = c.new_page()
        pg.on('pageerror', lambda e: R['errors'].append(str(e)))
        pg.on('console', lambda m: R['errors'].append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        return c, pg
    c1, A = ctx_(1366, 860)
    EA = lambda code: A.evaluate('c => __fdx(c)', code)
    def opening(pg, n=1):
        pg.wait_for_selector('#op .pack', timeout=20000); pg.wait_for_timeout(300); pg.locator('#op .pack').click()
        for _ in range(60):
            if pg.locator('#op .sum').count(): break
            if pg.locator('[data-op="skip"]').count():
                try: pg.click('[data-op="skip"]', timeout=500)
                except Exception: pass
            pg.wait_for_timeout(250)
        ok = pg.locator('#op .sum').count() == 1; pg.click('[data-op="close"]'); pg.wait_for_timeout(300); return ok

    A.goto(URL); A.wait_for_selector('.home', timeout=30000)
    chk('invité : bouton compte inactif', A.locator('#hacct.on').count() == 0)
    chk('invité : accueil épuré (booster + 2 panneaux)', A.locator('.h8side .sign').count() == 2)
    A.click('[data-act="quick"]'); chk('invité : booster ouvert', opening(A))
    guest = EA('OWNED'); chk('invité : cartes locales', guest)
    A.goto(URL + '#amis'); A.wait_for_selector('.pitch'); chk('Amis sans compte : présentation', A.locator('.pitch [data-act="goacc"]').count() == 2)
    A.click('.pitch [data-act="goacc"][data-m="up"]'); A.wait_for_selector('#ap')
    A.fill('#ap', 'Robin'); A.fill('#ae', 'robin@example.com'); A.fill('#aw', 'court'); A.click('[data-act="signup"]'); A.wait_for_timeout(300)
    chk('mot de passe trop court refusé', '8 caractères' in A.inner_text('#aerr'))
    A.fill('#ah', 'esnandes'); A.wait_for_selector('#ahr [data-pick]'); A.locator('#ahr [data-pick]').first.click()
    A.fill('#aw', 'motdepasse-robin'); A.screenshot(path='shots/v4_inscription.png'); A.click('[data-act="signup"]')
    A.wait_for_selector('#hacct.on', timeout=15000); A.wait_for_timeout(400)
    chk('compte créé, partie en ligne', EA("!!S.online && Online.me.pseudo === 'Robin'"))
    chk('partie en ligne : 48 + 10 boosters, seule la carte de sa commune', EA("OWNED === 1 && packsAvail() === 58"))
    chk('partie invitée intacte sur l\'appareil', EA("JSON.parse(localStorage.getItem('fdx.save.v2')).stats.opened") == 1)
    uidA = EA('S.online')
    A.wait_for_timeout(800)
    chk('inscription : commune enregistrée et carte offerte', q(f"select home_commune from players where id = '{uidA}'") == '17153' and q(f"select qty from collection where player = '{uidA}' and code = '17153' and finish = 0") == '1' and EA("has(D.byCode.get('17153'))"))
    chk('événement : même région que le serveur', EA("evState().reg") == q("select fdx.event_reg()"))
    A.click('[data-act="quick"]'); chk('en ligne : ouverture animée', opening(A))
    chk('en ligne : cartes enregistrées sur le serveur', int(q(f"select count(distinct code) from collection where player = '{uidA}' and qty > 0")) == EA('OWNED') > 0)
    EA("BSEL = {type:'dep', dep:'17', reg:'75', thm:'iles'}; doOpen(10, 'free')"); chk('×10 départemental : ouverture', opening(A))
    chk('×10 : toutes les cartes de Charente-Maritime', q(f"select bool_and(c.dep = '17') from (select jsonb_array_elements(cards)->>'code' code from pack_openings where player = '{uidA}' and zone = 'dep:17') x join communes c using (code)") == 't')
    chk('compteurs synchronisés (boosters ouverts)', EA('S.stats.opened') == int(q(f"select packs_opened from players where id = '{uidA}'")) == 11)
    chk('XP identique au serveur', EA('S.xp') == int(q(f"select xp from players where id = '{uidA}'")))
    A.goto(URL + '#accueil'); A.wait_for_selector('[data-act="daily"]'); A.click('[data-act="daily"]'); A.wait_for_timeout(800)
    chk('récompense du jour enregistrée', q(f"select day_streak from players where id = '{uidA}'") == '1')
    A.goto(URL + '#missions'); A.wait_for_selector('.mis'); n0 = A.locator('[data-act="mclaim"]').count()
    A.locator('[data-act="mclaim"]').first.click(); A.wait_for_timeout(800)
    chk('mission récupérée sur le serveur', n0 >= 1 and int(q(f"select count(*) from mission_claims where player = '{uidA}'")) == 1)
    A.locator('[data-act="ach"][data-k="o10"]').click(); A.wait_for_timeout(800)
    chk('succès « 10 boosters » récupéré', q(f"select count(*) from ach_claims where player = '{uidA}' and k = 'o10'") == '1')
    # triche côté navigateur : sans effet
    EA("S.francs = 999999; S.bonus = 999; updHeader()"); EA("doOpen(1, 'free')"); A.wait_for_selector('#op .pack', timeout=15000); opening(A)
    vals = (EA('S.francs'), int(q(f"select francs from players where id = '{uidA}'")), EA('Online.busy'), EA('S.bonus'), int(q(f"select bonus_packs from players where id = '{uidA}'")))
    print('     valeurs (navigateur, serveur, occupé, boosters navigateur, serveur) :', vals)
    chk('solde modifié dans le navigateur : ignoré par le serveur', vals[0] == vals[1] < 999999)
    chk('boosters modifiés dans le navigateur : ignorés', EA('S.bonus') == int(q(f"select bonus_packs from players where id = '{uidA}'")) < 999)
    codeA = EA('Online.me.friend_code')

    # Deuxième joueuse, sur téléphone
    c2, B = ctx_(390, 844, True)
    EB = lambda code: B.evaluate('c => __fdx(c)', code)
    B.goto(URL + f'#ami={codeA}'); B.wait_for_selector('#ap', timeout=30000)
    chk('lien ami sans compte : inscription proposée', EB("cur") == 'compte' and EB("FRD.pend") == codeA)
    B.fill('#ap', 'Camille'); B.fill('#ah', 'la rochelle'); B.wait_for_selector('#ahr [data-pick]'); B.locator('#ahr [data-pick]').first.click(); B.fill('#ae', 'camille@example.com'); B.fill('#aw', 'motdepasse-camille'); B.click('[data-act="signup"]')
    B.wait_for_selector('#hacct.on', timeout=15000); B.wait_for_selector('#fadd')
    chk('après inscription : code ami prérempli', B.input_value('#fadd') == codeA)
    B.click('[data-act="faddgo"]'); B.wait_for_selector('.frow', timeout=10000)
    chk('ami ajouté (réciproque)', 'Robin' in B.inner_text('.flist') and q("select count(*) from friends") == '2')
    B.screenshot(path='shots/v4_amis_mobile.png', full_page=True)
    EB("doOpen(3, 'free')"); opening(B)
    uidB = EB('S.online')
    B.locator('[data-act="falbum"]').first.click(); B.wait_for_selector('#fgrid .card', timeout=10000)
    chk('album de Robin visible', B.locator('#fgrid .card').count() > 0); B.screenshot(path='shots/v4_album_ami.png')
    B.click('.sechead [data-act="ftrade"]'); B.wait_for_selector('#tlgive')
    if B.locator('#tlgive .trow').count() == 0: B.click('[data-act="tall"][data-side="give"]'); B.wait_for_selector('#tlgive .trow')
    B.locator('#tlgive .trow').first.click(); B.locator('#tlwant .trow').first.click(); B.wait_for_timeout(200)
    give = EB("FRD.give[0]"); want = EB("FRD.want[0]")
    chk('composition : 1 carte de chaque côté', give and want)
    B.screenshot(path='shots/v4_echange_mobile.png'); B.click('[data-act="tsend"]'); B.wait_for_timeout(1200)
    chk('proposition enregistrée', q(f"select count(*) from trades where from_p = '{uidB}' and status = 'pending'") == '1')

    # Marché : Camille met une carte en vente, Robin l'achète
    B.goto(URL + '#collection'); B.wait_for_timeout(800)
    mk = EB("(() => { for (const code in S.own) { const i = D.byCode.get(code), a = S.own[code]; for (let f = 0; f <= 2; f++) if (a[f] && D.tier[i] <= 3) return [i, f, code]; } })()")
    EB(f"openDetail({mk[0]}, {mk[1]})"); B.wait_for_selector('#modal [data-act="msell"]'); B.click('#modal [data-act="msell"]')
    B.wait_for_selector('#mpx'); B.fill('#mpx', '120'); B.wait_for_timeout(300); B.screenshot(path='shots/v5_vente_mobile.png'); B.click('#mgo'); B.wait_for_timeout(1200)
    chk('marché : annonce créée', q(f"select count(*) from market where seller = '{uidB}' and status = 'active' and price = 120") == '1')
    chk('marché : carte en dépôt côté Camille', EB(f"S.own['{mk[2]}'][{mk[1]}]") == int(q(f"select qty from collection where player = '{uidB}' and code = '{mk[2]}' and finish = {mk[1]}")))
    # Robin reçoit et accepte
    A.reload(); A.wait_for_selector('#hacct.on', timeout=20000)
    chk('pastille « échange reçu » sur Amis', A.locator('[data-dot="amis"]:not(.hid)').count() >= 1)
    A.goto(URL + '#echanges'); A.wait_for_selector('.trade.pending', timeout=10000); A.screenshot(path='shots/v4_echanges.png')
    A.click('[data-act="tacc"]'); A.wait_for_timeout(1500)
    chk('échange accepté', q("select status from trades order by id desc limit 1") == 'accepted')
    chk('carte reçue dans l\'album de Robin', EA(f"has(D.byCode.get('{give[0]}'))") and int(q(f"select qty from collection where player = '{uidA}' and code = '{give[0]}' and finish = {give[1]}")) >= 1)
    chk('miroir = serveur après échange', EA('OWNED') == int(q(f"select count(distinct code) from collection where player = '{uidA}' and qty > 0")))
    A.click('[data-act="ftab"][data-v="classement"]'); A.wait_for_selector('.lbr', timeout=10000)
    chk('classement entre amis : 2 joueurs', A.locator('.lb .lbr').count() == 2)
    A.click('[data-act="frank"][data-v="dep"]'); A.wait_for_timeout(900)
    chk('classement du département : 2 joueurs de Charente-Maritime', A.locator('.lb .lbr').count() == 2 and 'Esnandes' in A.inner_text('.lb'))
    A.screenshot(path='shots/v6_classement_dep.png')
    A.click('[data-act="frank"][data-v="global"]'); A.wait_for_timeout(800); A.screenshot(path='shots/v4_classement.png')
    chk('classement France', 'Camille' in A.inner_text('.lb') and 'Robin' in A.inner_text('.lb'))

    A.goto(URL + '#marche'); A.wait_for_selector('.mitem', timeout=15000); A.screenshot(path='shots/v5_marche.png')
    fr0 = EA('S.francs'); A.locator('.mitem [data-act="mbuy"]').first.click(); A.click('#cok'); A.wait_for_timeout(1500)
    chk('marché : achat réussi', q(f"select status from market where seller = '{uidB}' order by id desc limit 1") == 'sold')
    chk('marché : Francs débités (miroir = serveur)', EA('S.francs') == int(q(f"select francs from players where id = '{uidA}'")) == fr0 - 120)
    chk('marché : carte dans l\'album de Robin', EA(f"has(D.byCode.get('{mk[2]}'))"))
    A.click('[data-act="mtab"][data-v="mine"]'); A.wait_for_selector('.mline', timeout=10000); A.screenshot(path='shots/v5_mes_ventes.png')
    chk('marché : historique d\'achat affiché', 'Acheté' in A.inner_text('#mbody'))
    B.reload(); B.wait_for_selector('#hacct.on', timeout=20000); B.wait_for_timeout(2500)
    chk('marché : vendeuse prévenue de la vente', q(f"select notified from market where seller = '{uidB}' order by id desc limit 1") == 't')
    sql(f"update players set role = 'admin' where id = '{uidA}'"); A.reload(); A.wait_for_selector('#hacct.on', timeout=20000)
    A.goto(URL + '#stats'); A.wait_for_selector('table.stats', timeout=15000); A.screenshot(path='shots/v6_stats.png')
    chk('statistiques : tableau de l\'administrateur', A.locator('table.stats tbody tr').count() == 30)
    # Plus ou moins du jour, en ligne : réponses vérifiées par le serveur, gains et classement entre amis
    sql(f"update players set role = 'player' where id = '{uidA}'")
    A.goto(URL + '#accueil'); A.wait_for_selector('.pomtile', timeout=15000)
    A.click('.pomtile [data-act="pomopen"]'); A.wait_for_selector('.pomintro', timeout=15000); A.click('[data-act="pomgo"]'); A.wait_for_selector('.pomduel', timeout=15000)
    chk('plus ou moins en ligne : partie créée sur le serveur', q(f"select count(*) from pom_runs where player = '{uidA}'") == '1')
    good = lambda: q(f"select (fdx.pom_pop(ch[r.step + 2]) > fdx.pom_pop(ch[r.step + 1]))::text from pom_runs r, fdx.pom_chain(r.day) ch where r.player = '{uidA}' and r.day = fdx.today()") == 'true'
    fr1, bo1 = EA('S.francs'), EA('S.bonus')
    for k in range(4):
        A.click(f'[data-act="pomans"][data-m="{1 if good() else 0}"]'); A.wait_for_timeout(1500)
    A.click(f'[data-act="pomans"][data-m="{0 if good() else 1}"]'); A.wait_for_selector('.pomres', timeout=10000); A.wait_for_timeout(1200)
    chk('plus ou moins en ligne : score 4 enregistré', q(f"select score || ' ' || why from pom_runs where player = '{uidA}'") == '4 erreur')
    chk('plus ou moins en ligne : gains (miroir = serveur)', [EA('S.francs') - fr1, EA('S.bonus') - bo1] == [40, 1] and EA('S.francs') == int(q(f"select francs from players where id = '{uidA}'")))
    chk('plus ou moins en ligne : classement du jour affiché', 'Robin' in A.inner_text('#pomboard') and 'Toute la France' in A.inner_text('#pomboard'))
    A.screenshot(path='shots/pom_en_ligne.png', full_page=True)
    A.goto(URL + '#accueil'); A.wait_for_selector('.pomtile')
    chk('plus ou moins en ligne : accueil à jour', A.inner_text('.pomtile .sbig').replace(' ', '').startswith('4/'))
    # Session expirée : rafraîchissement automatique
    EA("Online.sess.exp = 0"); EA("Online.refresh()"); A.wait_for_timeout(1000)
    chk('jeton expiré : session renouvelée', ('refresh', 200) in M.calls and EA('Online.on'))
    # Déconnexion, partie invitée, reconnexion
    A.goto(URL + '#compte'); A.wait_for_selector('[data-act="logout"]'); A.screenshot(path='shots/v4_compte.png'); A.click('[data-act="logout"]'); A.wait_for_timeout(400)
    chk('déconnexion : retour à la partie invitée', EA('!S.online && OWNED') == guest)
    A.goto(URL + '#compte'); A.click('[data-act="accmode"][data-v="in"]'); A.fill('#ae', 'robin@example.com'); A.fill('#aw', 'faux-mot-de-passe'); A.click('[data-act="signin"]'); A.wait_for_timeout(800)
    chk('mauvais mot de passe : message clair', 'incorrect' in A.inner_text('#aerr'))
    A.fill('#aw', 'motdepasse-robin'); A.click('[data-act="signin"]'); A.wait_for_selector('#hacct.on', timeout=15000)
    chk('reconnexion : collection du serveur', EA('OWNED') == int(q(f"select count(distinct code) from collection where player = '{uidA}' and qty > 0")))
    A.reload(); A.wait_for_selector('#hacct.on', timeout=20000); chk('session gardée au rechargement', EA("S.online") == uidA)

    # Suppression du compte de Camille
    B.goto(URL + '#compte'); B.wait_for_selector('[data-act="delacc"]'); B.click('[data-act="delacc"]'); B.click('#cok'); B.wait_for_timeout(1200)
    chk('compte supprimé sur le serveur', q(f"select count(*) from players where id = '{uidB}'") == '0' and q(f"select count(*) from auth.users where id = '{uidB}'") == '0')
    chk('après suppression : partie invitée', EB('!S.online'))
    b.close()
srv.terminate()
errs = [e for e in R['errors'] if 'favicon' not in e]
print('erreurs console :', errs[:5]); print(f"--- {R['ok']} réussies, {R['ko']} échecs")
subprocess.run(['bash', '-c', 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgo/db stop -m fast" >/dev/null'])
sys.exit(1 if R['ko'] or errs else 0)
