import json, time, subprocess, sys, os
from playwright.sync_api import sync_playwright
PORT=8811
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd='docs',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
URL=f'http://127.0.0.1:{PORT}/index.html?test'
R={'errors':[], 'checks':{}}
def chk(k,v): R['checks'][k]=v; print(('OK  ' if v not in (False,None) else 'FAIL'),k,'' if v is True else v)
v1save=json.dumps({"v":1,"created":1765500000000,"u":1765560000000,"francs":42,"charges":1,"chargeT":1765560000000,"bonus":3,"cards":[{"u":1,"id":"17300","f":0,"s":0,"t":1765550000000},{"u":2,"id":"17300","f":2,"s":0,"t":1765550000001},{"u":3,"id":"50353","f":3,"s":1,"t":1765550000002},{"u":4,"id":"29134","f":0,"s":0,"t":1765550000003}],"next":5,"hist":[],"fav":{"17300":1},"vit":[3],"claimed":{"r:Bretagne":1},"serial":{"50353:3":1},"stats":{"opened":1,"recycled":0,"crafted":0,"earned":0,"spent":0}})
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':1366,'height':860})
    ctx.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    pg=ctx.new_page()
    E=lambda code: pg.evaluate('c => __fdx(c)', code)
    pg.on('pageerror',lambda e:R['errors'].append(str(e)))
    pg.on('console',lambda m:R['errors'].append(m.text) if m.type=='error' else None)
    pg.add_init_script(f"if(!sessionStorage.getItem('x')){{sessionStorage.setItem('x',1);localStorage.setItem('fdx.save.v1',{json.dumps(v1save)})}}")
    t0=time.time(); pg.goto(URL); pg.wait_for_selector('.home',timeout=30000); R['load_s']=round(time.time()-t0,2); chk('chargement (s)',R['load_s'])
    n=E('D.N'); chk('communes chargées = 34958', n==34958)
    chk('migration Phase 1 conservée', E("OWNED===3 && S.own['17300'][0]===1 && S.own['17300'][2]===1 && S.lim.length===1 && S.francs===42 && S.fav['17300']===1"))
    pg.screenshot(path='shots/home.png')
    # recherche
    pg.goto(URL+'#collection'); pg.wait_for_selector('#grid .card')
    t=time.time(); pg.fill('#fq','rochelle'); pg.wait_for_timeout(400)
    cnt=pg.inner_text('#fcount'); chk('recherche « rochelle »',cnt); names=pg.eval_on_selector_all('#grid .card .nm','e=>e.map(x=>x.textContent)'); chk('La Rochelle trouvée','La Rochelle' in names)
    pg.fill('#fq','97411'); pg.wait_for_timeout(400); chk('recherche par code INSEE 97411', pg.eval_on_selector_all('#grid .card .nm','e=>e.map(x=>x.textContent)'))
    pg.fill('#fq',''); pg.wait_for_timeout(300)
    dom=E("document.querySelectorAll('#grid .card').length"); chk('cartes dans le DOM (virtualisation)',dom); chk('virtualisation < 120 cartes rendues', dom<120)
    pg.mouse.wheel(0,60000); pg.wait_for_timeout(500); chk('défilement profond : cartes rendues', E("document.querySelectorAll('#grid .card').length"))
    pg.screenshot(path='shots/collection.png')
    # recherche perf
    ms=E("(()=>{COL.q='saint';const t=performance.now();const l=colList();const d=performance.now()-t;COL.q='';return [l.length,Math.round(d)]})()"); chk('filtre « saint » sur 34 958 (résultats, ms)',ms)
    # dex
    pg.goto(URL+'#dex'); pg.wait_for_selector('.dxr'); pg.fill('#dq','fleury devant'); pg.wait_for_timeout(400); chk('FranceDex recherche', pg.eval_on_selector_all('.dxr .nm','e=>e.map(x=>x.textContent)')[:5])
    pg.screenshot(path='shots/dex.png')
    # boosters départementaux : jamais hors département
    res=E("""(()=>{BSEL={type:'dep',dep:'48',reg:'76',thm:'iles'};S.bonus+=200;const out=Backend.openPacks(BSEL,40,'free');const all=out.packs.flat();return [all.length, all.every(x=>D.deps[D.dep[x.i]]==='48'), new Set(all.map(x=>x.i)).size]})()""")
    chk('40 boosters Lozère : cartes / toutes du 48 / distinctes',res)
    res=E("""(()=>{const z=zoneOf({type:'thm',thm:'outremer'});const out=Backend.openPacks({type:'thm',thm:'outremer'},5,'free');return out.packs.flat().every(x=>z.has(x.i))})()""")
    chk('booster thématique outre-mer : uniquement outre-mer',res)
    res=E("""(()=>{const out=Backend.openPacks({type:'nat'},20,'free');const all=out.packs.flat();const t=[0,0,0,0,0,0];all.forEach(x=>t[D.tier[x.i]]++);return [all.length, all.filter(x=>x.isNew).length, t]})()""")
    chk('20 boosters nationaux : cartes, nouvelles, raretés',res)
    res=E("""(()=>{const z=zoneOf({type:'dep',dep:'90'});let before=z.idx.length-countOwned(z.idx);S.bonus+=100;let packs=0;while(z.idx.length-countOwned(z.idx)>0&&packs<200){Backend.openPacks({type:'dep',dep:'90'},1,'free');packs++;}return [z.idx.length,before,packs,z.idx.length-countOwned(z.idx)]})()""")
    chk('Territoire de Belfort complété (communes, manquantes, boosters, restant)',res)
    res=E("""(()=>{const r=Backend.claim('d:90');return [r.ok===true, S.claimed['d:90']>0]})()"""); chk('récompense départementale', res)
    # atelier + mission ciblée
    res=E("""(()=>{S.francs+=10000;let i=-1;for(let k=0;k<D.N;k++){if(!has(k)&&D.tier[k]===5){i=k;break}};const r=Backend.craft(i);return [D.nom[i], r.ok===true, has(i)]})()"""); chk('fabrication d\'une Mythique',res)
    res=E("""(()=>{S.mis.target=null;S.mis.tokens=1;let i=-1;for(let k=0;k<D.N;k++){if(!has(k)&&D.tier[k]===4&&D.deps[D.dep[k]]==='29'){i=k;break}};const r=Backend.setTarget(i);S.bonus+=20;for(let n=0;n<CFG.targetK[4];n++)Backend.openPacks({type:'dep',dep:'29'},1,'free');return [D.nom[i], r.ok===true, has(i), S.mis.target]})()"""); chk('mission ciblée Légendaire du Finistère',res)
    # interface : ouverture animée simple
    pg.goto(URL+'#boosters'); pg.wait_for_selector('.packstage .pack'); pg.screenshot(path='shots/boosters.png')
    pg.click('[data-act="btype"][data-v="dep"]'); pg.select_option('#bsdep','17'); pg.wait_for_timeout(300)
    pg.click('[data-act="open"][data-n="1"]'); pg.wait_for_selector('#op .pack'); pg.wait_for_timeout(400); pg.locator('#op .pack').click(); pg.wait_for_timeout(1900)
    pg.screenshot(path='shots/op_deck.png')
    for k in range(20):
        if pg.locator('#op .sum').count(): break
        pg.mouse.click(683,430); pg.wait_for_timeout(900)
        if k==1: pg.screenshot(path='shots/op_reveal.png')
    pg.wait_for_timeout(500); pg.screenshot(path='shots/op_sum.png'); chk('ouverture animée jusqu\'au récapitulatif', pg.locator('#op .sum').count()==1)
    pg.click('[data-op="close"]'); pg.wait_for_timeout(300)
    # ouverture x10
    pg.click('[data-act="open"][data-n="10"]'); pg.wait_for_selector('#op .pack'); pg.wait_for_timeout(300); pg.locator('#op .pack').click(); pg.wait_for_timeout(5500)
    pg.screenshot(path='shots/op_x10.png'); chk('ouverture ×10 : 50 cartes', E("document.querySelectorAll('#op .sum .card').length"))
    pg.click('[data-op="close"]'); pg.wait_for_timeout(300)
    for v in ['missions','carte','probabilites','admin','parametres','marche']:
        pg.goto(URL+'#'+v); pg.wait_for_timeout(500); pg.screenshot(path=f'shots/{v}.png')
    pg.goto(URL+'#collection'); pg.wait_for_selector('#grid .card'); pg.click('[data-act="ctab"][data-v="albums"]'); pg.wait_for_timeout(400); pg.screenshot(path='shots/albums.png')
    pg.click('[data-act="ctab"][data-v="album"]'); pg.wait_for_selector('#grid .card'); pg.locator('#grid .card').first.click(); pg.wait_for_timeout(500); pg.screenshot(path='shots/detail.png')
    # sauvegarde
    sz=E("JSON.stringify(S).length"); chk('taille sauvegarde (octets)',sz)
    # mobile
    m=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2); m.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    mp=m.new_page(); mp.on('pageerror',lambda e:R['errors'].append('mobile: '+str(e)))
    mp.goto(URL); mp.wait_for_selector('.home'); mp.screenshot(path='shots/m_home.png')
    mp.goto(URL+'#collection'); mp.wait_for_selector('#grid .card'); mp.screenshot(path='shots/m_collection.png')
    mp.goto(URL+'#dex'); mp.wait_for_selector('.dxr'); mp.screenshot(path='shots/m_dex.png')
    mp.goto(URL+'#missions'); mp.wait_for_timeout(400); mp.screenshot(path='shots/m_missions.png')
    mp.goto(URL+'#carte'); mp.wait_for_timeout(400); mp.screenshot(path='shots/m_carte.png')
    b.close()
srv.terminate()
R['errors']=[e for e in R['errors'] if 'fonts.g' not in e]
print('ERREURS',R['errors'])
json.dump(R,open('reports/test_results.json','w'),ensure_ascii=False,indent=1,default=str)
