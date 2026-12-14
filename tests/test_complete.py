"""Vérifie que les 34 958 communes peuvent toutes être obtenues avec des boosters gratuits : départementaux,
ou régionaux pour un département de prestige (Paris), dont le booster s'achète en Francs."""
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
PORT=8813
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd='docs',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(); c.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    pg=c.new_page(); pg.goto(f'http://127.0.0.1:{PORT}/index.html?test'); pg.wait_for_selector('.home')
    E=lambda code: pg.evaluate('c => __fdx(c)', code)
    odds_ok=E("D.deps.every(d=>{const z=zoneOf({type:'dep',dep:d});return z.byTier.every((L,t)=>!L.length||z.odds[t]>0)})")
    t=time.time()
    r=E("""(()=>{save=()=>{};S.bonus=1e7;let packs=0;const per={};for(const d of D.deps){const z=zoneOf({type:'dep',dep:d}),sel=z.prestige?{type:'reg',reg:D.depReg[d]}:{type:'dep',dep:d};let k=0;while(z.idx.length-countOwned(z.idx)>0&&k<5000){const n=Math.min(300,Math.ceil((z.idx.length-countOwned(z.idx))/2)+1);if(Backend.openPacks(sel,n,'free').err)break;k+=n;}per[d]=k;packs+=k;}
      let miss=0;for(let i=0;i<D.N;i++)if(!has(i))miss++;return {packs,miss,owned:OWNED,max:Math.max(...Object.values(per)),deps_complete:D.deps.filter(d=>depOwn[d]>=D.depCount[d]).length}})()""")
    r['secondes']=round(time.time()-t,1); r['cotes_non_nulles_par_departement']=odds_ok
    print(json.dumps(r,ensure_ascii=False)); json.dump(r,open('reports/test_completion.json','w'),ensure_ascii=False,indent=1)
    b.close()
srv.terminate()
