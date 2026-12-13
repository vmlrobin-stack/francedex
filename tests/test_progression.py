"""Progression : XP, niveaux et récompenses, récompense quotidienne et série, garantie Légendaire."""
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
PORT=8841
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1'],cwd='docs',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok=True
def chk(n,v,cond):
    global ok; ok&=bool(cond); print(('OK   ' if cond else 'ÉCHEC'),n,json.dumps(v,ensure_ascii=False))
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(); c.route('https://*.wikidata.org/**',lambda r:r.fulfill(status=403,body='')); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?test'); pg.wait_for_selector('.home')
    E=lambda s: pg.evaluate("c=>__fdx(c)", s)
    r=E("(()=>{const x0=S.xp;const r=Backend.openPacks({type:'nat'},1,'free');return [x0,r.prog.xp,S.xp,r.packs[0].reduce((a,x)=>a+x.xp,0)]})()")
    chk('XP d\'un booster (avant, gagné, après, somme des cartes)',r,r[1]>0 and r[2]==r[0]+r[1] and r[3]==r[1])
    r=E("(()=>{S.xp=lvNeed(1)-1;const b0=S.bonus,f0=S.francs;const r=Backend.openPacks({type:'nat'},1,'free');return [r.prog.lv0.L,r.prog.lv1.L,r.prog.ups.length,S.bonus-b0,S.francs-f0]})()")
    chk('passage de niveau 1 → 2 et récompense (+2 boosters, +100 F)',r,r[0]==1 and r[1]>=2 and r[2]>=1 and r[3]>=2 and r[4]>=100)
    r=E("(()=>{const a=Backend.daily(), b=Backend.daily(); return [!!a.ok, a.n, !!b.err]})()")
    chk('récompense du jour : une fois par jour',r,r[0] and r[1]==1 and r[2])
    r=E("(()=>{const y=new Date(Date.now()-864e5); S.day={d:dayKey(y.getTime()),n:4}; const d=dailyState(); const a=Backend.daily(); return [d.can,d.n,a.n,JSON.stringify(a.r)]})()")
    chk('série : visite la veille → jour suivant (5)',r,r[0] and r[1]==5 and r[2]==5)
    r=E("(()=>{S.day={d:dayKey(Date.now()-3*864e5),n:6}; const d=dailyState(); return [d.can,d.n,d.broke]})()")
    chk('série cassée après un jour manqué → recommence à 1',r,r[0] and r[1]==1 and r[2])
    r=E("(()=>{let ok=0;for(let k=0;k<25;k++){S.pity=CFG.pity-1;S.bonus+=1;const r=Backend.openPacks({type:'nat'},1,'free');if(r.packs[0].some(x=>D.tier[x.i]>=4)&&S.pity===0)ok++;}return ok})()")
    chk('garantie : 25 boosters au seuil contiennent tous une Légendaire ou Mythique',r,r==25)
    r=E("(()=>{S.pity=0;let gap=0,max=0;S.bonus+=600;for(let k=0;k<600;k++){const r=Backend.openPacks({type:'nat'},1,'free');if(r.packs[0].some(x=>D.tier[x.i]>=4))gap=0;else gap++;max=Math.max(max,gap);}return max})()")
    chk('600 boosters : jamais plus de 29 d\'affilée sans Légendaire (écart maximal)',r,r<=29)
    r=E("(()=>{S.pity=CFG.pity-1;S.bonus+=1;const r=Backend.openPacks({type:'dep',dep:'90'},1,'free');return [r.packs[0].every(x=>D.dep[x.i]==='90'||depOf(x.i)==='90'),r.packs[0].map(x=>D.tier[x.i])]})()")
    chk('garantie dans un booster départemental : reste dans le département',r,r[0])
    r=E("(()=>{const L=achList();const a=L.find(x=>x.k==='c10');const b0=S.bonus;const c=Backend.claimAch('c10');const db=S.bonus-b0;const d=Backend.claimAch('c10');const e=Backend.claimAch('t5');return [L.length,a.done,!!c.ok,db,!!d.err,ownedTier(5)>0||!!e.err]})()")
    chk('succès : 10 communes débloqué, récompense une seule fois, Mythique non débloquée refusée',r,r[0]>20 and r[1] and r[2] and r[3]==2 and r[4] and r[5])
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?test#missions'); pg.wait_for_selector('#succes'); chk('page Missions : panneau Succès',pg.locator('#succes .goal').count(),pg.locator('#succes .goal').count()>20)
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?test'); pg.wait_for_selector('.home'); pg.wait_for_timeout(500)
    chk('accueil : tuile du jour, niveau et collection affichés',pg.locator('.dash .tile').count(),pg.locator('.dash .tile').count()==3)
    chk('erreurs JavaScript',errs,not errs)
    b.close()
srv.terminate(); sys.exit(0 if ok else 1)
