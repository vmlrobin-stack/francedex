/* ================= constantes de jeu ================= */
const RAR = [
  {n:'Commune', c:'#a9b7d0'}, {n:'Peu commune', c:'#43d6a4'}, {n:'Rare', c:'#4f93ff'},
  {n:'Épique', c:'#b46cff'}, {n:'Légendaire', c:'#ffb547'}, {n:'Mythique', c:'#ff5c93'}];
const FIN = [
  {n:'Standard', s:'Standard'}, {n:'Argent', s:'Argent'}, {n:'Holographique', s:'Holo'},
  {n:'Or', s:'Or', lim:500}, {n:'Diamant', s:'Diamant', lim:50}, {n:'Édition unique', s:'Unique', lim:1}];
// Valeurs retenues après simulation (voir reports/simulation_c.json et l'administration)
const DEF = {
  rarity:[50, 28, 15, 5, 1.9, 0.1], finish:[86, 8, 4, 1.5, 0.45, 0.05], perPack:5, guarantee:2,
  freeEveryH:1, freeMax:48, welcome:10, packPrice:100, pity:30,
  recycle:[1, 2, 5, 15, 50, 200], finishMult:[1, 2, 4, 10, 40, 250], craft:[15, 30, 80, 250, 800, 3000],
  value:[10, 20, 50, 150, 500, 2500], valueMult:[1, 2.5, 5, 15, 60, 1000],
  targetK:[2, 2, 3, 4, 6, 10], depReward:{b:3, f:60}, regReward:{b:25, f:1500}, themeReward:{b:10, f:500}};
const FL = {pref:1, chefReg:2, sousPref:4, ile:8, drom:16, com:32, grande:64, village:128, patri:256, memoire:512, nouvelle:1024, capitale:2048, littoral:4096, montagne:8192};
const THEMES = [
  {k:'patrimoine', n:'Patrimoine', d:'Sélection de 144 communes au patrimoine remarquable, toutes Épiques ou mieux : booster de prestige', f:FL.patri | FL.memoire, col:'#b8862f'},
  {k:'grandes', n:'Grandes villes', d:'50 000 habitants et plus', f:FL.grande, col:'#4f6bff'},
  {k:'villages', n:'Petits villages', d:'Moins de 200 habitants', f:FL.village, col:'#2f9e6a'},
  {k:'iles', n:'Îles', d:'Corse, îles du littoral, îles d\'outre-mer', f:FL.ile, col:'#1593b0'},
  {k:'outremer', n:'Outre-mer', d:'DROM et collectivités d\'outre-mer', f:FL.drom | FL.com, col:'#d2493c'},
  {k:'littoral', n:'Littoral', d:'Communes de la loi Littoral : mer, estuaires et grands lacs (liste officielle, Observatoire des territoires 2026)', f:FL.littoral, col:'#2a7fd0'},
  {k:'montagne', n:'Montagne', d:'Communes classées en zone de montagne par la loi Montagne (liste officielle, Observatoire des territoires 2026)', f:FL.montagne, col:'#6f8fb0'}];
const REGCOL = {'84':'#1f9d72', '27':'#8c2346', '53':'#1d5fa8', '24':'#3c7fd0', '94':'#0f8a8a', '44':'#b5302f', '32':'#c7881c', '28':'#2f7a3b', '75':'#d06a1f', '76':'#c2185b', '52':'#2c8f9a', '93':'#6a3fc7', '11':'#4256e0', '01':'#d14b8a', '02':'#2fa06b', '03':'#3d8f3a', '04':'#d6762b', '06':'#2a8fbd', 'COM':'#3a6fd8'};
// Position des préfectures (approximative, pour la carte et les illustrations), lon/lat
const DEPXY = {'01':[5.23,46.2],'02':[3.62,49.56],'03':[3.33,46.57],'04':[6.24,44.09],'05':[6.08,44.56],'06':[7.26,43.71],'07':[4.6,44.74],'08':[4.72,49.77],'09':[1.61,42.97],'10':[4.07,48.3],'11':[2.35,43.21],'12':[2.58,44.35],'13':[5.37,43.3],'14':[-0.37,49.18],'15':[2.44,44.93],'16':[0.16,45.65],'17':[-1.15,46.16],'18':[2.4,47.08],'19':[1.77,45.27],'2A':[8.74,41.92],'2B':[9.45,42.7],'21':[5.04,47.32],'22':[-2.77,48.51],'23':[1.87,46.17],'24':[0.72,45.18],'25':[6.02,47.24],'26':[4.89,44.93],'27':[1.15,49.03],'28':[1.49,48.45],'29':[-4.1,48.0],'30':[4.36,43.84],'31':[1.44,43.6],'32':[0.59,43.65],'33':[-0.58,44.84],'34':[3.88,43.61],'35':[-1.68,48.12],'36':[1.69,46.81],'37':[0.68,47.39],'38':[5.72,45.19],'39':[5.55,46.68],'40':[-0.5,43.89],'41':[1.33,47.59],'42':[4.39,45.43],'43':[3.89,45.04],'44':[-1.55,47.22],'45':[1.91,47.9],'46':[1.44,44.45],'47':[0.62,44.2],'48':[3.5,44.52],'49':[-0.55,47.48],'50':[-1.09,49.12],'51':[4.36,48.96],'52':[5.14,48.11],'53':[-0.77,48.07],'54':[6.18,48.69],'55':[5.16,48.77],'56':[-2.76,47.66],'57':[6.18,49.12],'58':[3.16,46.99],'59':[3.06,50.63],'60':[2.08,49.43],'61':[0.09,48.43],'62':[2.78,50.29],'63':[3.09,45.78],'64':[-0.37,43.3],'65':[0.08,43.23],'66':[2.9,42.7],'67':[7.75,48.57],'68':[7.36,48.08],'69':[4.84,45.76],'70':[6.16,47.62],'71':[4.83,46.31],'72':[0.2,48.01],'73':[5.92,45.57],'74':[6.13,45.9],'75':[2.35,48.86],'76':[1.1,49.44],'77':[2.66,48.54],'78':[2.13,48.8],'79':[-0.46,46.32],'80':[2.3,49.89],'81':[2.15,43.93],'82':[1.35,44.02],'83':[5.93,43.12],'84':[4.81,43.95],'85':[-1.43,46.67],'86':[0.34,46.58],'87':[1.26,45.83],'88':[6.45,48.17],'89':[3.57,47.8],'90':[6.86,47.64],'91':[2.45,48.63],'92':[2.16,48.85],'93':[2.49,48.93],'94':[2.48,48.77],'95':[2.08,49.04]};
const OVERSEA = {'971':'Antilles · océan Atlantique', '972':'Antilles · océan Atlantique', '973':'Amérique du Sud', '974':'Océan Indien', '976':'Océan Indien', '975':'Atlantique Nord', '987':'Océan Pacifique', '988':'Océan Pacifique'};

/* ================= utilitaires ================= */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[m]));
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const pcts = v => String(v).replace('.', ',') + ' %';
const rnd = () => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return Math.random(); } };
const pick = w => { const t = w.reduce((a, b) => a + b, 0); let x = rnd() * t; for (let i = 0; i < w.length; i++) { if ((x -= w[i]) < 0) return i; } return w.length - 1; };
const now = () => Date.now();
const dfmt = t => new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'short', year:'numeric'});
const dtfmt = t => new Date(t).toLocaleString('fr-FR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const hm = ms => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
const clone = o => JSON.parse(JSON.stringify(o));
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[-‐]/g, ' ').toLowerCase();
const dayKey = (t = now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const ord = n => n === 1 ? '1re' : n + 'e';
const LS = {
  get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }};
const PV = window.FDX_PREVIEW ? '.preview' : '';
const SAVE_V1 = 'fdx.save.v1' + PV, SAVE_KEY = 'fdx.save.v2' + PV, CFG_KEY = 'fdx.cfg.v2' + PV, PREF_KEY = 'fdx.prefs.v1' + PV;
const CANSAVE = LS.set('fdx.probe', 1);
let CFG = Object.assign(clone(DEF), LS.get(CFG_KEY) || {});
const PREF = Object.assign({sound:true, vol:.7, fx:'full', fast:false, autoskip:false}, LS.get(PREF_KEY) || {});
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const savePref = () => LS.set(PREF_KEY, PREF);

/* ================= catalogue ================= */
const D = {N:0, code:[], nom:[], key:[], dep:null, pop:null, tier:null, flags:null, rank:null, ix:[], byCode:new Map(),
  deps:[], depN:{}, depDe:{}, regDe:{}, depReg:{}, depCount:{}, depIdx:{}, regs:[], regN:{}, depList:{}, regList:{}, hist:{}, cur:{}, meta:{},
  photoSum:null, geoSum:null, photo:{}, geo:{}, ready:false};
async function readText(name, onBytes) {
  const emb = document.getElementById('fd-' + name.replace(/[/.]/g, '-'));
  if (emb) return emb.textContent.replace(/<\\\//g, '</');
  const r = await fetch((window.FDX_BASE || '') + 'data/' + name);
  if (!r.ok) throw new Error(name + ' ' + r.status);
  if (!r.body || !onBytes) return r.text();
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; onBytes(got); }
  return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
}
async function readJSON(name) { try { return JSON.parse(await readText(name)); } catch (e) { return null; } }
async function loadData(onBytes) {
  const [tsv, zones, hist, cur, meta, ps, gs] = await Promise.all([readText('communes.tsv', onBytes), readJSON('zones.json'), readJSON('history.json'), readJSON('curated.json'), readJSON('meta.json'), readJSON('photos/summary.json'), readJSON('geo/summary.json')]);
  const lines = tsv.split('\n'); const N = lines.length - 1 - (lines[lines.length - 1] ? 0 : 1);
  D.N = N; D.dep = new Uint16Array(N); D.pop = new Int32Array(N); D.tier = new Uint8Array(N); D.flags = new Uint16Array(N); D.rank = new Uint16Array(N);
  D.deps = Object.keys(zones.deps).sort((a, b) => a.replace('2A', '20A').replace('2B', '20B').localeCompare(b.replace('2A', '20A').replace('2B', '20B')));
  D.deps.forEach((d, i) => { D.depIdx[d] = i; D.depN[d] = zones.deps[d].n; D.depDe[d] = zones.deps[d].de || 'de ' + zones.deps[d].n; D.depReg[d] = zones.deps[d].reg; D.depCount[d] = zones.deps[d].count; });
  D.regs = Object.keys(zones.regions).sort((a, b) => zones.regions[a].localeCompare(zones.regions[b], 'fr')); D.regN = zones.regions; D.regDe = zones.regde || {};
  const dl = {}, rl = {};
  for (let i = 0; i < N; i++) {
    const f = lines[i + 1].split('\t');
    D.code.push(f[0]); D.nom.push(f[1]); D.key.push(norm(f[1]) + ' ' + f[0]);
    const di = D.depIdx[f[2]]; D.dep[i] = di; D.pop[i] = +f[3]; D.tier[i] = +f[4]; D.flags[i] = +f[5]; D.rank[i] = +f[6]; D.ix.push(f[7]);
    D.byCode.set(f[0], i); (dl[f[2]] || (dl[f[2]] = [])).push(i); const rg = D.depReg[f[2]]; (rl[rg] || (rl[rg] = [])).push(i);
  }
  for (const k in dl) D.depList[k] = Int32Array.from(dl[k]);
  for (const k in rl) D.regList[k] = Int32Array.from(rl[k]);
  D.hist = hist || {}; D.cur = cur || {}; D.meta = meta || {}; D.photoSum = ps; D.geoSum = gs; D.ready = true;
}
const depOf = i => D.deps[D.dep[i]];
function C(i) {
  const d = depOf(i), r = D.depReg[d];
  return {i, code:D.code[i], nom:D.nom[i], dep:d, depN:D.depN[d], reg:r, regN:D.regN[r], pop:D.pop[i], tier:D.tier[i], flags:D.flags[i], rank:D.rank[i], depCount:D.depCount[d]};
}
function factsOf(i) {
  const c = C(i), out = [], cu = D.cur[c.code];
  if (cu && cu.fact) out.push(cu.fact);
  (D.hist[c.code] || []).forEach(x => out.push(x));
  const de = D.depDe[c.dep];
  if (c.flags & FL.capitale) out.push('Capitale de la France et chef-lieu de la région Île-de-France.');
  else if (c.flags & FL.chefReg) out.push(`Chef-lieu de la région ${c.regN} et préfecture ${de}.`);
  else if (c.flags & FL.pref) out.push(`Préfecture ${de}.`);
  else if (c.flags & FL.sousPref) out.push(`Sous-préfecture ${de}.`);
  if (c.flags & FL.com) out.push(`Commune ${de}, collectivité d'outre-mer.`);
  if (c.pop >= 0 && c.depCount > 1 && !(c.flags & FL.memoire)) {
    if (c.rank === 1) out.push(`Commune la plus peuplée ${de} (${fmt(c.depCount)} communes).`);
    else if (c.rank === c.depCount) out.push(`Commune la moins peuplée ${de}, sur ${fmt(c.depCount)}.`);
    else out.push(`${ord(c.rank)} commune la plus peuplée ${de}, sur ${fmt(c.depCount)}.`);
  }
  if ((c.flags & FL.ile) && !(c.flags & (FL.drom | FL.com)) && !['2A', '2B'].includes(c.dep)) out.push('Commune insulaire.');
  return out;
}
function statusOf(i) { const f = D.flags[i]; return f & FL.capitale ? 'Capitale' : f & FL.chefReg ? 'Chef-lieu' : f & FL.pref ? 'Préfecture' : f & FL.sousPref ? 'Sous-préf.' : f & FL.memoire ? 'Mémoire' : 'Commune'; }

/* ---------- photos et contours (catalogues persistants, chargés par département) ---------- */
const hasPhotos = () => D.photoSum && D.photoSum.avec_photo > 0;
const hasGeo = () => D.geoSum && D.geoSum.avec_centre > 0;
const shardWait = {};
function ensureShards(dep) {
  if (shardWait[dep]) return shardWait[dep];
  const jobs = [];
  if (hasPhotos() && D.photo[dep] === undefined) jobs.push(readJSON('photos/' + dep + '.json').then(j => { D.photo[dep] = j || {}; }));
  if (hasGeo() && D.geo[dep] === undefined) jobs.push(readJSON('geo/' + dep + '.json').then(j => { D.geo[dep] = j || {}; }));
  shardWait[dep] = Promise.all(jobs).then(() => { if (jobs.length) document.dispatchEvent(new CustomEvent('fdx-shard', {detail:dep})); });
  return shardWait[dep];
}
const PHOTO_BLOCKED = {v:false};
function photoOf(i) {
  const code = D.code[i], m = D.photo[depOf(i)], p = m && m[code];
  if (p) return {file:p[0], path:p[1], w:p[2], h:p[3], artist:p[4], license:p[5], licenseUrl:p[6], qid:p[7], src:p[8] || ''};
  const r = PHC.get(code);
  return r && r.s === 1 && !PN.bad.has(code) ? {file:r.f, path:r.p, w:r.w, h:r.h, artist:r.a, license:r.l, licenseUrl:r.u, qid:r.q} : null;
}

/* ---------- photos : récupération dans le navigateur (Wikidata P374 -> P18 -> Commons) ----------
   Sert hors de l'aperçu Claude (fichier ouvert dans un navigateur, site hébergé). Résultats gardés dans
   IndexedDB : chaque commune n'est demandée qu'une fois par appareil. Une requête à la fois, au moins
   1,1 s entre deux requêtes, lots de 50 à 200 codes, maxlag sur Commons, pause sur 429/503. */
const PHC = new Map();
const IDB = {db:null,
  open() { return new Promise(res => { const to = setTimeout(() => res(false), 3000); try { const r = indexedDB.open('fdx-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('ph'); r.onsuccess = () => { clearTimeout(to); this.db = r.result; res(true); }; r.onerror = () => { clearTimeout(to); res(false); }; } catch (e) { clearTimeout(to); res(false); } }); },
  all() { return new Promise(res => { const out = []; if (!this.db) return res(out); try { const rq = this.db.transaction('ph').objectStore('ph').openCursor(); rq.onsuccess = () => { const cu = rq.result; if (cu) { out.push([cu.key, cu.value]); cu.continue(); } else res(out); }; rq.onerror = () => res(out); } catch (e) { res(out); } }); },
  put(list) { if (!this.db || !list.length) return; try { const st = this.db.transaction('ph', 'readwrite').objectStore('ph'); for (const [k, v] of list) st.put(v, k); } catch (e) {} },
  clear() { if (this.db) try { this.db.transaction('ph', 'readwrite').objectStore('ph').clear(); } catch (e) {} }};
const OK_LIC = /^(cc0|cc[ -]?by(-sa)?([ -]\d(\.\d)?)?( [a-z-]+)?|public domain|domaine public|pd([ -].*)?|gfdl.*|attribution|fal|licence art libre|free art license)$/i;
const BAD_LIC = /\b(nc|nd)\b|non[- ]commercial|no deriv/i;
const BAD_NAME = /(blason|armoiries|coat[ _]of[ _]arms|logo|flag|drapeau|locator|location[ _]map|carte|map|plan[ _]|svg$|\.pdf$|signature)/i;
const BAD_CAT = /(coats? of arms|blasons|logos|flags of|locator maps|maps of|location maps|cartes de)/i;
const stripTags = h => { try { const d = new DOMParser().parseFromString(h || '', 'text/html'); d.querySelectorAll('script,style').forEach(x => x.remove()); return (d.body.textContent || '').replace(/\s+/g, ' ').trim(); } catch (e) { return ''; } };
const PN = {mode:'init', backend:'sparql', q:[], pend:new Set(), busy:false, last:0, found:0, none:0, full:null, onUpdate:null, err:'', retryIn:0, bad:new Set(),
  async init() {
    await IDB.open();
    for (const [k, v] of await IDB.all()) { if (v.s === 0 && /image injoignable|miniature absente/.test(v.why || '')) continue; PHC.set(k, v); }
    this.recount();
    const probe = async url => { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000); try { const r = await fetch(url, {signal:ctl.signal}); clearTimeout(t); return r.ok ? '' : 'HTTP ' + r.status; } catch (e) { clearTimeout(t); return e.name === 'AbortError' ? 'délai dépassé' : 'connexion refusée'; } };
    const e1 = await probe('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent('ASK{}'));
    if (!e1) { this.mode = 'online'; this.backend = 'sparql'; }
    else {
      const e2 = await probe('https://www.wikidata.org/w/api.php?action=query&meta=siteinfo&format=json&origin=*');
      if (!e2) { this.mode = 'online'; this.backend = 'api'; } else { this.mode = 'blocked'; this.err = 'Wikidata injoignable (' + e1 + ' / ' + e2 + ')'; }
    }
    PHOTO_BLOCKED.v = this.mode !== 'online';
    if (this.onUpdate) this.onUpdate([]);
    this.pump();
  },
  recount() { let f = 0, n = 0; for (const [k, v] of PHC) { if (v.s === 1 && !this.bad.has(k)) f++; else n++; } this.found = f; this.none = n; },
  want(codes) {
    if (this.mode === 'blocked') return;
    for (const c of codes) if (!PHC.has(c) && !this.pend.has(c)) { this.pend.add(c); this.q.push(c); }
    if (this.q.length > 600 && !this.full) { const drop = this.q.splice(0, this.q.length - 600); drop.forEach(c => this.pend.delete(c)); }
    this.pump();
  },
  async wait() { const d = 1100 - (Date.now() - this.last); if (d > 0) await new Promise(r => setTimeout(r, d)); this.last = Date.now(); },
  async get(url) {
    for (let k = 0; k < 4; k++) {
      await this.wait();
      const r = await fetch(url, {headers:/commons\.wikimedia|www\.wikidata/.test(url) ? {'Api-User-Agent':'Bourgade/2.2 (jeu de cartes non commercial ; github.com/vmlrobin-stack/francedex)'} : {}});
      if (r.status === 429 || r.status === 503) { const ra = +(r.headers.get('Retry-After') || 0); await new Promise(res => setTimeout(res, Math.max(ra * 1000, 15000 * (k + 1)))); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.error && j.error.code === 'maxlag') { await new Promise(res => setTimeout(res, 5000)); continue; }
      return j;
    }
    throw new Error('serveur saturé');
  },
  // code INSEE -> [{qid, file, end}] via le service SPARQL
  async viaSparql(lot) {
    const q = 'SELECT ?insee ?item ?image ?end WHERE { VALUES ?insee { ' + lot.map(c => '"' + c + '"').join(' ') + ' } ?item wdt:P374 ?insee . OPTIONAL { ?item wdt:P18 ?image } OPTIONAL { ?item wdt:P576 ?end } }';
    const j = await this.get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q)), by = {};
    for (const b of (j.results && j.results.bindings) || []) { const img = b.image && b.image.value; (by[b.insee.value] || (by[b.insee.value] = [])).push({qid:b.item.value.split('/').pop(), file:img ? decodeURIComponent(img.split('/').pop()).replace(/_/g, ' ') : null, end:!!b.end}); }
    return by;
  },
  // même résultat via l'API de Wikidata (recherche haswbstatement puis wbgetentities), si le service SPARQL est indisponible
  async viaApi(lot) {
    const by = {};
    for (let k = 0; k < lot.length; k += 25) {
      const part = lot.slice(k, k + 25);
      const s = await this.get('https://www.wikidata.org/w/api.php?action=query&format=json&formatversion=2&origin=*&list=search&srlimit=100&srprop=&srsearch=' + encodeURIComponent('haswbstatement:' + part.map(c => 'P374=' + c).join('|')));
      const ids = ((s.query && s.query.search) || []).map(x => x.title).filter(t => /^Q\d+$/.test(t));
      for (let m = 0; m < ids.length; m += 50) {
        const e = await this.get('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=claims&ids=' + ids.slice(m, m + 50).join('|'));
        for (const id in e.entities || {}) {
          const cl = e.entities[id].claims || {}, val = p => cl[p] && cl[p][0] && cl[p][0].mainsnak && cl[p][0].mainsnak.datavalue ? cl[p][0].mainsnak.datavalue.value : null;
          for (const st of cl.P374 || []) { const code = st.mainsnak && st.mainsnak.datavalue && st.mainsnak.datavalue.value; if (part.includes(code)) (by[code] || (by[code] = [])).push({qid:id, file:val('P18'), end:!!cl.P576}); }
        }
      }
    }
    return by;
  },
  async pump() {
    if (this.busy || this.mode !== 'online' || !this.q.length) return;
    this.busy = true; let lot = [];
    try {
      while (this.q.length) {
        lot = this.full ? this.q.splice(0, this.backend === 'sparql' ? 200 : 50) : this.q.splice(-50);
        let by;
        try { by = this.backend === 'sparql' ? await this.viaSparql(lot) : await this.viaApi(lot); }
        catch (e) { if (this.backend !== 'sparql') throw e; this.backend = 'api'; by = await this.viaApi(lot); }
        const pickF = {}, recs = [];
        for (const c of lot) {
          const act = (by[c] || []).filter(x => !x.end), w = act.filter(x => x.file);
          if (!act.length) recs.push([c, {s:0, why:'aucun élément Wikidata actif', t:Date.now()}]);
          else if (!w.length) recs.push([c, {s:0, why:'pas d\'image', q:act[0].qid, t:Date.now()}]);
          else pickF[c] = w[0];
        }
        const files = [...new Set(Object.values(pickF).map(x => x.file))].filter(f => !BAD_NAME.test(f));
        const info = {};
        for (let k = 0; k < files.length; k += 50) {
          const part = files.slice(k, k + 50);
          const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&maxlag=5&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=500&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|Categories&titles=' + encodeURIComponent(part.map(f => 'File:' + f).join('|'));
          const cj = await this.get(u), qq = cj.query || {}, nm = {};
          (qq.normalized || []).forEach(n => { nm[n.to] = n.from; });
          for (const p of qq.pages || []) {
            const name = (nm[p.title] || p.title).replace(/^File:/, '').replace(/_/g, ' ');
            if (p.missing || !p.imageinfo || !p.imageinfo[0]) { info[name] = {why:'fichier absent'}; continue; }
            const ii = p.imageinfo[0], m = ii.extmetadata || {}, lic = stripTags(m.LicenseShortName && m.LicenseShortName.value), cats = (m.Categories && m.Categories.value) || '';
            let why = '';
            if (!['image/jpeg', 'image/png', 'image/webp', 'image/tiff'].includes(ii.mime)) why = 'format';
            else if (!lic || BAD_LIC.test(lic) || !OK_LIC.test(lic)) why = 'licence ' + (lic || 'inconnue');
            else if (BAD_CAT.test(cats)) why = 'pas une photographie';
            else if (Math.min(ii.width || 0, ii.height || 0) < 300) why = 'trop petite';
            // Wikimedia sert les miniatures depuis upload.wikimedia.org ou thumb.wikimedia.org (avec paramètres utm_) ;
            // pour une image d'origine plus petite que 500 px, la « miniature » est l'original lui-même.
            const th = (ii.thumburl || '').split('?')[0].match(/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/thumb\/(.+)$/),
                  og = (ii.url || '').split('?')[0].match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2}\/[^/]+)$/);
            const path = th ? th[1] : og ? 'o:' + og[1] : '';
            if (!why && !path) why = 'miniature absente';
            info[name] = why ? {why} : {ok:1, p:path, w:ii.width, h:ii.height, a:stripTags(m.Artist && m.Artist.value).slice(0, 120) || 'Auteur non indiqué', l:lic, u:(m.LicenseUrl && /^https?:\/\//.test(m.LicenseUrl.value)) ? m.LicenseUrl.value.replace(/^http:/, 'https:') : ''};
          }
        }
        for (const c in pickF) {
          const x = pickF[c], r = info[x.file];
          recs.push([c, r && r.ok ? {s:1, f:x.file, p:r.p, w:r.w, h:r.h, a:r.a, l:r.l, u:r.u, q:x.qid, t:Date.now()} : {s:0, why:r ? r.why : 'nom de fichier exclu', f:x.file, q:x.qid, t:Date.now()}]);
        }
        for (const [c, v] of recs) { PHC.set(c, v); this.pend.delete(c); }
        IDB.put(recs); this.recount(); lot = [];
        if (this.full) this.full.done += recs.length;
        this.err = ''; this.retryIn = 0;
        if (this.onUpdate) this.onUpdate(recs.filter(r => r[1].s === 1).map(r => r[0]));
      }
    } catch (e) {
      // on garde la file et on réessaie plus tard (30 s, puis 1 min, 2 min…)
      this.err = String(e.message || e) === 'Failed to fetch' ? 'connexion interrompue' : String(e.message || e);
      if (lot.length) this.q = this.full ? lot.concat(this.q) : this.q.concat(lot);
      this.retryIn = Math.min(240000, (this.retryIn || 15000) * 2);
      setTimeout(() => this.pump(), this.retryIn);
      if (this.onUpdate) this.onUpdate([]);
    }
    this.busy = false;
    if (this.full && !this.q.length) { this.full.end = Date.now(); if (this.onUpdate) this.onUpdate([]); }
  },
  fetchAll() {
    if (this.mode !== 'online') return false;
    const todo = []; for (let i = 0; i < D.N; i++) if (!PHC.has(D.code[i])) todo.push(D.code[i]);
    this.full = {total:todo.length, done:0, start:Date.now()};
    const set = new Set(todo); todo.forEach(c => this.pend.add(c)); this.q = todo.concat(this.q.filter(c => !set.has(c)));
    this.pump(); return true;
  },
  markBad(code) { this.bad.add(code); this.recount(); },   // en mémoire seulement : on réessaiera à la prochaine visite
  exportJSON() {   // même format que data/photos/<dep>.json produit par scripts/fetch_photos.py
    const by = {}; for (const [c, r] of PHC) { if (r.s !== 1) continue; const i = D.byCode.get(c); if (i === undefined) continue; (by[depOf(i)] || (by[depOf(i)] = {}))[c] = [r.f, r.p, r.w, r.h, r.a, r.l, r.u, r.q]; }
    return JSON.stringify({format:'fdx-photos-1', exported:new Date().toISOString(), deps:by});
  }};
// Miniatures Wikimedia aux largeurs standard. Une carte est au format 5:7 et la photo la remplit (object-fit: cover) :
// une photo en paysage 3:2 doit donc être environ 2,1 fois plus large que la carte, multiplié par la densité de l'écran.
const WM_STEPS = [330, 500, 960, 1280];
const DPR = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));
function photoW(p, cssW, cap) {
  const ar = p.w && p.h ? p.w / p.h : 1.5, need = cssW * Math.max(1, ar * 1.4) * DPR();
  return WM_STEPS.find(s => s >= need && s <= cap) || cap;
}
const thumbUrl = (p, w) => {
  const base = 'https://upload.wikimedia.org/wikipedia/commons/';
  if (p.path.startsWith('o:')) return base + p.path.slice(2);
  if (p.w && w >= p.w) {                       // pas de miniature plus large que l'original
    const orig = p.path.split('/').slice(0, 3).join('/');
    if (/\.(jpe?g|png|gif|webp)$/i.test(orig)) return base + orig;
    w = WM_STEPS.filter(s => s < p.w).pop() || 330;
  }
  return base + 'thumb/' + p.path.replace(/\/\d+px-/, '/' + w + 'px-');
};
function geoOf(i) { const m = D.geo[depOf(i)]; return m ? m[D.code[i]] || null : null; }

/* ================= sauvegarde du joueur ================= */
function fresh() {
  return {v:2, created:now(), u:now(), francs:0, free:CFG.freeMax, freeT:now(), bonus:CFG.welcome, own:{}, lim:[], t0:{}, fav:{}, vit:[], claimed:{},
    serial:{}, hist:[], mis:{day:'', list:[], tokens:1, target:null, seq:1}, stats:{opened:0, recycled:0, crafted:0, earned:0, spent:0, discovered:0},
    xp:0, pity:0, day:{d:'', n:0}, seen:{}, ach:{}};
}
function migrate(s) {
  if (!s) return null;
  if (s.v === 2 && s.own) { const f = fresh(); const o = Object.assign(f, s); o.stats = Object.assign(f.stats, s.stats || {}); o.mis = Object.assign(f.mis, s.mis || {}); return o; }
  if (s.v === 1 && Array.isArray(s.cards)) {   // Phase 1 -> Phase 2 : rien n'est perdu
    const o = fresh(); o.created = s.created || now(); o.francs = s.francs || 0; o.bonus = (s.bonus || 0) + (s.charges || 0); o.free = CFG.freeMax;
    o.fav = s.fav || {}; o.serial = s.serial || {}; o.stats = Object.assign(o.stats, s.stats || {});
    s.cards.forEach(k => {
      const a = o.own[k.id] || (o.own[k.id] = [0, 0, 0, 0, 0, 0]); a[k.f]++;
      if (k.s) o.lim.push([k.id, k.f, k.s, k.t]);
      if (!o.t0[k.id] || k.t < o.t0[k.id]) o.t0[k.id] = k.t;
    });
    o.vit = (s.vit || []).map(u => s.cards.find(k => k.u === u)).filter(Boolean).map(k => [k.id, k.f, k.s || 0]);
    o.hist = (s.hist || []).slice(0, 30).map(h => ({t:h.t, name:h.name, sub:h.sub, c:h.u.map(u => { const k = s.cards.find(x => x.u === u); return k ? [k.id, k.f, k.s || 0, 0] : null; }).filter(Boolean)}));
    o.migrated = {from:1, at:now(), cards:s.cards.length};
    return o;
  }
  return null;
}
let S = migrate(LS.get(SAVE_KEY)) || migrate(LS.get(SAVE_V1)) || fresh();
let OWNED = 0, depOwn = {}, regOwn = {};
function recount() {
  OWNED = 0; depOwn = {}; regOwn = {};
  for (const code in S.own) { const i = D.byCode.get(code); if (i === undefined) continue; if (!S.own[code].some(Boolean)) continue; OWNED++; const d = depOf(i), r = D.depReg[d]; depOwn[d] = (depOwn[d] || 0) + 1; regOwn[r] = (regOwn[r] || 0) + 1; }
}
const has = i => { const a = S.own[D.code[i]]; return !!a && a.some(Boolean); };
const copies = i => { const a = S.own[D.code[i]]; return a ? a.reduce((x, y) => x + y, 0) : 0; };
const bestFin = i => { const a = S.own[D.code[i]]; if (!a) return -1; for (let f = 5; f >= 0; f--) if (a[f]) return f; return -1; };
function addCard(i, f, s, t = now()) {
  const code = D.code[i], a = S.own[code] || (S.own[code] = [0, 0, 0, 0, 0, 0]), isNew = !a.some(Boolean);
  a[f]++; if (s) S.lim.push([code, f, s, t]);
  if (isNew) { S.t0[code] = t; OWNED++; const d = depOf(i), r = D.depReg[d]; depOwn[d] = (depOwn[d] || 0) + 1; regOwn[r] = (regOwn[r] || 0) + 1; S.stats.discovered++; }
  return isNew;
}
let saveT = 0;
function save(now_ = false) {
  if (S.online) { LS.set('patelin.cos.' + S.online, {fav:S.fav, vit:S.vit, seen:S.seen}); return; }   // en ligne : seul le serveur fait foi
  S.u = now(); clearTimeout(saveT);
  const doit = () => { LS.set(SAVE_KEY, S); Cloud.push(); };
  if (now_) doit(); else saveT = setTimeout(doit, 120);
}
const val = (i, f) => Math.round(CFG.value[D.tier[i]] * CFG.valueMult[f]);
const recv = (i, f) => Math.round(CFG.recycle[D.tier[i]] * CFG.finishMult[f]);
function totalValue() { let v = 0; for (const code in S.own) { const i = D.byCode.get(code); if (i === undefined) continue; S.own[code].forEach((n, f) => { v += n * val(i, f); }); } return v; }
const serialTxt = (f, s) => s ? `${String(s).padStart(String(FIN[f].lim).length, '0')}/${FIN[f].lim}` : '';

/* ---------- boosters gratuits ---------- */
function tick() {
  const cd = CFG.freeEveryH * 3600e3;
  if (S.free >= CFG.freeMax) { S.freeT = now(); return; }
  let got = 0; while (S.free < CFG.freeMax && now() - S.freeT >= cd) { S.free++; S.freeT += cd; got++; }
  if (S.free >= CFG.freeMax) S.freeT = now();
  if (got) save();
}
const nextIn = () => S.free >= CFG.freeMax ? 0 : Math.max(0, CFG.freeEveryH * 3600e3 - (now() - S.freeT));
const packsAvail = () => S.free + S.bonus;

/* ================= progression : niveaux, série quotidienne ================= */
// XP gagnée par carte : rareté, bonus « nouvelle commune » et finition. Tout est gratuit et virtuel.
const XPT = [4, 7, 14, 30, 70, 200], XPF = [0, 4, 8, 20, 50, 150];
const xpOf = (i, f, isNew) => XPT[D.tier[i]] * (isNew ? 2 : 1) + XPF[f];
const lvNeed = L => 80 + 40 * (L - 1);                      // XP pour passer du niveau L au niveau L+1
function lvOf(xp) { let L = 1, x = xp; while (x >= lvNeed(L)) { x -= lvNeed(L); L++; } return {L, x, need:lvNeed(L), p:x / lvNeed(L)}; }
const lvReward = L => L % 10 === 0 ? {b:10, f:1000} : L % 5 === 0 ? {b:5, f:400} : {b:2, f:100};   // récompense en atteignant le niveau L
function gainXP(n) {
  const L0 = lvOf(S.xp).L; S.xp += n; const L1 = lvOf(S.xp).L, ups = [];
  for (let L = L0 + 1; L <= L1; L++) { const r = lvReward(L); S.bonus += r.b; S.francs += r.f; S.stats.earned += r.f; ups.push(Object.assign({L}, r)); }
  return ups;
}
// Succès : objectifs permanents, chacun récompensé une seule fois.
const ownedTier = t => { let n = 0; for (const code in S.own) { const i = D.byCode.get(code); if (i !== undefined && D.tier[i] === t && S.own[code].some(Boolean)) n++; } return n; };
const ownedFin = f => { let n = 0; for (const code in S.own) if (S.own[code][f]) n++; return n; };
const depsDone = () => Object.keys(depOwn).filter(d => depOwn[d] >= D.depCount[d]).length;
const ACH = [
  ...[[10, 2, 0], [50, 3, 0], [100, 5, 200], [250, 6, 300], [500, 8, 500], [1000, 10, 800], [2500, 15, 1500], [5000, 20, 2500], [10000, 30, 5000], [20000, 40, 8000], [34958, 100, 20000]]
    .map(([g, b, f]) => ({k:'c' + g, n:g === 34958 ? 'Toute la France' : `${fmt(g)} communes`, d:g === 34958 ? 'Toutes les communes de France dans ton album' : `Avoir ${fmt(g)} communes dans ton album`, p:() => [OWNED, g], rew:{b, f}})),
  {k:'t3', n:'Première Épique', d:'Obtenir une commune Épique', p:() => [Math.min(1, ownedTier(3)), 1], rew:{b:1, f:50}},
  {k:'t4', n:'Première Légendaire', d:'Obtenir une commune Légendaire', p:() => [Math.min(1, ownedTier(4)), 1], rew:{b:3, f:150}},
  {k:'t5', n:'Première Mythique', d:'Obtenir une commune Mythique', p:() => [Math.min(1, ownedTier(5)), 1], rew:{b:10, f:500}},
  {k:'t4x10', n:'Collection d\'or', d:'Avoir 10 communes Légendaires', p:() => [Math.min(10, ownedTier(4)), 10], rew:{b:8, f:400}},
  {k:'f2', n:'Reflets', d:'Obtenir une carte Holo', p:() => [Math.min(1, ownedFin(2)), 1], rew:{b:1, f:50}},
  {k:'f3', n:'Or fin', d:'Obtenir une carte Or numérotée', p:() => [Math.min(1, ownedFin(3)), 1], rew:{b:2, f:150}},
  {k:'f4', n:'Éclat de diamant', d:'Obtenir une carte Diamant', p:() => [Math.min(1, ownedFin(4)), 1], rew:{b:5, f:400}},
  {k:'d1', n:'Premier département', d:'Compléter un département entier', p:() => [Math.min(1, depsDone()), 1], rew:{b:5, f:300}},
  {k:'d10', n:'Dix départements', d:'Compléter 10 départements', p:() => [Math.min(10, depsDone()), 10], rew:{b:15, f:1500}},
  {k:'reg', n:'Tour de France', d:'Avoir au moins une commune dans chaque région', p:() => [D.regs.filter(r => regOwn[r]).length, D.regs.length], rew:{b:5, f:300}},
  {k:'om', n:'Outre-mer', d:'Obtenir une commune d\'outre-mer', p:() => [Math.min(1, Object.keys(depOwn).filter(d => d.length === 3).length), 1], rew:{b:2, f:100}},
  ...[[10, 1], [50, 3], [200, 6], [1000, 15]].map(([g, b]) => ({k:'o' + g, n:`${fmt(g)} boosters ouverts`, d:`Ouvrir ${fmt(g)} boosters`, p:() => [Math.min(g, S.stats.opened), g], rew:{b, f:g * 5}})),
  {k:'s7', n:'Une semaine de suite', d:'Venir 7 jours d\'affilée', p:() => [Math.min(7, (S.day || {}).n || 0), 7], rew:{b:5, f:300}},
  {k:'s30', n:'Un mois de suite', d:'Venir 30 jours d\'affilée', p:() => [Math.min(30, (S.day || {}).n || 0), 30], rew:{b:20, f:2000}}];
function achList() { return ACH.map(a => { const [h, t] = a.p(); return Object.assign({}, a, {h, t, done:h >= t, got:!!(S.ach || {})[a.k]}); }); }
const achReady = () => achList().filter(a => a.done && !a.got).length;
// Récompense quotidienne : la série augmente chaque jour de visite consécutif (cycle de 7 jours).
const DAILY = [{b:2}, {f:150}, {b:3}, {f:300}, {b:4}, {f:500}, {b:6, f:800}];
function dailyState() {
  const t = dayKey(), d = S.day || {d:'', n:0};
  if (d.d === t) return {can:false, n:d.n, next:DAILY[d.n % 7], today:DAILY[(d.n - 1) % 7]};
  const n = d.d && dayDiff(d.d, t) === 1 ? d.n + 1 : 1;
  return {can:true, n, reward:DAILY[(n - 1) % 7], broke:!!d.d && n === 1 && d.n > 1};
}

/* ================= zones et tirages ================= */
const ZC = new Map();
const EV_NAT = () => CFG.rarity.reduce((a, p, t) => a + p * CFG.value[t], 0) / CFG.rarity.reduce((a, b) => a + b, 0);
function zoneOf(sel) {
  const key = sel.type + ':' + (sel.type === 'reg' ? sel.reg : sel.type === 'dep' ? sel.dep : sel.type === 'thm' ? sel.thm : '');
  if (ZC.has(key)) return ZC.get(key);
  let z;
  if (sel.type === 'reg') z = {name:D.regN[sel.reg], sub:'Booster régional', pc:REGCOL[sel.reg] || '#2a48c9', idx:D.regList[sel.reg], has:i => D.depReg[depOf(i)] === sel.reg};
  else if (sel.type === 'dep') z = {name:D.depN[sel.dep], sub:'Booster départemental · ' + sel.dep, pc:REGCOL[D.depReg[sel.dep]] || '#178a8f', idx:D.depList[sel.dep], has:i => depOf(i) === sel.dep};
  else if (sel.type === 'thm') { const t = THEMES.find(x => x.k === sel.thm); const idx = []; if (t.f) for (let i = 0; i < D.N; i++) if (D.flags[i] & t.f) idx.push(i); z = {name:t.n, sub:'Booster thématique', pc:t.col, idx:Int32Array.from(idx), has:i => !!(D.flags[i] & t.f), pending:t.pending}; }
  else { const idx = new Int32Array(D.N); for (let i = 0; i < D.N; i++) idx[i] = i; z = {name:'Hexagone', sub:'Booster national', pc:'#2a44c4', idx, has:() => true}; }
  z.key = key; z.type = sel.type; z.sel = Object.assign({}, sel);
  z.byTier = [0, 1, 2, 3, 4, 5].map(t => { const a = []; for (const i of z.idx) if (D.tier[i] === t) a.push(i); return Int32Array.from(a); });
  z.odds = CFG.rarity.map((p, t) => z.byTier[t].length ? p : 0);
  const tot = z.odds.reduce((a, b) => a + b, 0); z.oddsPct = z.odds.map(p => tot ? p / tot * 100 : 0);
  // Booster de prestige : zone sans communes courantes (Patrimoine, Paris) où chaque carte vaudrait en moyenne
  // plus de 1,5 fois une carte normale. Il ne s'ouvre pas avec les boosters gratuits et s'achète au prix de son contenu.
  z.ev = tot ? z.odds.reduce((a, p, t) => a + p * CFG.value[t], 0) / tot : 0;
  z.prestige = z.ev > 1.5 * EV_NAT();
  z.price = z.prestige ? Math.ceil(CFG.perPack * z.ev / 100) * 100 : CFG.packPrice;
  ZC.set(key, z); return z;
}
function missingByTier(z) {
  const m = [[], [], [], [], [], []];
  for (let t = 0; t < 6; t++) for (const i of z.byTier[t]) if (!has(i)) m[t].push(i);
  return m;
}
function drawPack(z, taken) {
  const out = []; let miss = null;
  for (let k = 0; k < CFG.perPack; k++) {
    let i = -1;
    if (k >= CFG.perPack - CFG.guarantee) {
      miss = miss || missingByTier(z);
      const w = CFG.rarity.map((p, t) => miss[t].some(x => !taken.has(x)) ? p : 0);
      if (w.some(Boolean)) { const t = pick(w); const cand = miss[t].filter(x => !taken.has(x)); i = cand[Math.floor(rnd() * cand.length)]; }
    }
    if (i < 0) { const t = pick(z.odds); const L = z.byTier[t]; i = L[Math.floor(rnd() * L.length)]; }
    let f = pick(CFG.finish), s = 0;
    if (FIN[f].lim) { const key = D.code[i] + ':' + f, used = S.serial[key] || 0; if (used >= FIN[f].lim) f = 2; else { s = used + 1; S.serial[key] = s; } }
    taken.add(i); out.push({i, f, s});
  }
  // Garantie : au plus CFG.pity boosters d'affilée sans Légendaire ni Mythique (si la zone en contient).
  if (CFG.pity && !out.some(x => D.tier[x.i] >= 4)) {
    if ((S.pity || 0) + 1 >= CFG.pity && (z.byTier[4].length || z.byTier[5].length)) {
      const t = z.byTier[5].length && (!z.byTier[4].length || rnd() < CFG.rarity[5] / (CFG.rarity[4] + CFG.rarity[5])) ? 5 : 4;
      miss = miss || missingByTier(z);
      const pool = miss[t].filter(x => !taken.has(x)).length ? miss[t].filter(x => !taken.has(x)) : z.byTier[t].filter(x => !taken.has(x));
      if (pool.length) { const last = out[out.length - 1]; last.i = pool[Math.floor(rnd() * pool.length)]; last.pity = true; }
    }
  }
  S.pity = out.some(x => D.tier[x.i] >= 4) ? 0 : (S.pity || 0) + 1;
  return out;
}

/* ================= couche « serveur » (locale en Phase 2, Supabase ensuite) ================= */
// Toutes les mutations passent par Backend : c'est l'interface que remplacera l'appel RPC Supabase
// (open_pack, craft_card, recycle_duplicates, claim_album, complete_mission) sans toucher à l'interface.
const Backend = {
  mode:'local',
  openPacks(sel, n, pay) {
    tick(); refreshMissions();
    const z = zoneOf(sel); if (z.pending || !z.idx.length) return {err:'Ce booster attend ses données.'};
    if (pay === 'free') { if (z.prestige) return {err:`Booster de prestige : il s'achète ${fmt(z.price)} F, les boosters gratuits ne s'y appliquent pas.`}; if (packsAvail() < n) return {err:'Pas assez de boosters disponibles.'}; }
    else if (S.francs < z.price * n) return {err:'Pas assez de Francs.'};
    const packs = [], lv0 = lvOf(S.xp); let xp = 0;
    for (let p = 0; p < n; p++) {
      if (pay === 'free') { if (S.free > 0) { if (S.free >= CFG.freeMax) S.freeT = now(); S.free--; } else S.bonus--; }
      else { S.francs -= z.price; S.stats.spent += z.price; }
      const cards = drawPack(z, new Set()), t = now();
      const er = evReg();
      cards.forEach(x => { x.isNew = addCard(x.i, x.f, x.s, t); x.ev = D.depReg[depOf(x.i)] === er; x.xp = xpOf(x.i, x.f, x.isNew) * (x.ev ? 2 : 1); xp += x.xp; });
      evLocal(z, cards);
      S.stats.opened++;
      S.hist.unshift({t, name:z.name, sub:z.sub, c:cards.map(x => [D.code[x.i], x.f, x.s, x.isNew ? 1 : 0])}); S.hist.length = Math.min(S.hist.length, 40);
      missionEvent('open', 1, z); missionEvent('disc', cards.filter(x => x.isNew).length, z);
      if (z.type !== 'nat') missionEvent('zone', 1, z);
      targetEvent(z);
      packs.push(cards);
    }
    const ups = gainXP(xp);
    save(true);
    return {packs, z, prog:{xp, lv0, lv1:lvOf(S.xp), ups}};
  },
  daily() {
    const d = dailyState(); if (!d.can) return {err:'Déjà récupérée aujourd\'hui.'};
    const r = d.reward; S.bonus += r.b || 0; S.francs += r.f || 0; S.stats.earned += r.f || 0;
    S.day = {d:dayKey(), n:d.n}; save(true); return {ok:true, n:d.n, r};
  },
  craft(i) {
    const cost = CFG.craft[D.tier[i]]; if (has(i)) return {err:'Déjà possédée.'}; if (S.francs < cost) return {err:'Pas assez de Francs.'};
    S.francs -= cost; S.stats.spent += cost; S.stats.crafted++; addCard(i, 0, 0); save(true); return {ok:true};
  },
  recycle(list) {   // list : [[i, f, n]]
    let g = 0, n = 0;
    for (const [i, f, k] of list) { const a = S.own[D.code[i]]; if (!a) continue; const q = Math.min(k, a[f] - (f === bestFin(i) ? 1 : 0)); if (q <= 0) continue; a[f] -= q; g += q * recv(i, f); n += q; }
    S.francs += g; S.stats.earned += g; S.stats.recycled += n; save(true); return {gain:g, n};
  },
  claim(key) {
    const al = albumOf(key); if (!al || S.claimed[key]) return {err:'Indisponible.'};
    const [h, t] = albumProgress(al); if (h < t) return {err:'Album incomplet.'};
    S.claimed[key] = now(); S.bonus += al.rew.b; S.francs += al.rew.f; S.stats.earned += al.rew.f; save(true); return {ok:true, rew:al.rew};
  },
  claimAch(k) {
    const a = achList().find(x => x.k === k); if (!a || !a.done || a.got) return {err:'Succès non débloqué.'};
    S.ach = S.ach || {}; S.ach[k] = now(); S.bonus += a.rew.b || 0; S.francs += a.rew.f || 0; S.stats.earned += a.rew.f || 0; save(true); return {ok:true, rew:a.rew};
  },
  claimMission(id) {
    const m = S.mis.list.find(x => x.id === id); if (!m || m.prog < m.goal || m.claimed) return {err:'Mission non terminée.'};
    m.claimed = true; if (m.rew.b) S.bonus += m.rew.b; if (m.rew.f) { S.francs += m.rew.f; S.stats.earned += m.rew.f; }
    S.mis.list = S.mis.list.filter(x => !x.claimed); save(true); return {ok:true, rew:m.rew};
  },
  setTarget(i) {
    refreshMissions(); if (S.mis.target) return {err:'Une mission ciblée est déjà en cours.'}; if (S.mis.tokens < 1) return {err:'Aucune mission ciblée disponible aujourd\'hui.'};
    if (has(i)) return {err:'Tu possèdes déjà cette commune.'};
    S.mis.tokens--; S.mis.target = {code:D.code[i], need:CFG.targetK[D.tier[i]], prog:0, t:now()}; save(true); return {ok:true};
  },
  cancelTarget() { if (!S.mis.target) return {}; S.mis.target = null; S.mis.tokens = Math.min(3, S.mis.tokens + 1); save(true); return {ok:true}; }};

/* ---------- missions ---------- */
/* ---------- événement de la semaine (même rotation que le serveur : supabase/v6.sql) ---------- */
const EVREGS = ['53', '93', '44', '84', '11', '28', '76', '27', '52', '32', '75', '94', '24'];
const EVM = [{k:'e1', goal:10, b:3, f:200, t:'Ouvre 10 boosters de la région ou de ses départements'}, {k:'e2', goal:20, b:5, f:400, t:'Découvre 20 nouvelles communes de la région'}, {k:'e3', goal:1, b:5, f:500, t:'Obtiens une carte Épique ou mieux de la région'}];
function evWeek(t = now()) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d.getTime()); }
function evReg(w = evWeek()) { const n = Math.round((Date.parse(w + 'T12:00:00') - Date.parse('2026-01-05T12:00:00')) / 6048e5); return EVREGS[((n % 13) + 13) % 13]; }
const evEnds = () => { const d = new Date(evWeek() + 'T00:00:00'); d.setDate(d.getDate() + 7); return d.getTime(); };
function evLocalState() { const w = evWeek(); if (!S.ev || S.ev.w !== w) S.ev = {w, o:0, d:0, e:0, c:{}, tr:(S.ev && S.ev.tr) || []}; return S.ev; }
function evLocal(z, cards) {
  if (S.online) return; const E = evLocalState(), r = evReg();
  if ((z.type === 'reg' && z.sel.reg === r) || (z.type === 'dep' && D.depReg[z.sel.dep] === r)) E.o++;
  for (const x of cards) if (D.depReg[depOf(x.i)] === r) { if (x.isNew) E.d++; if (D.tier[x.i] >= 3) E.e++; }
}
// État de l'événement, identique en ligne (serveur) et en invité (local)
function evState() {
  if (S.online && Online.event) return Online.event;
  const E = evLocalState(), pr = {e1:E.o, e2:E.d, e3:E.e};
  return {week:E.w, reg:evReg(), missions:EVM.map(m => ({k:m.k, goal:m.goal, b:m.b, f:m.f, prog:Math.min(m.goal, pr[m.k]), claimed:!!E.c[m.k]})), trophies:E.tr.map(w => ({week:w, reg:evReg(w)}))};
}
Backend.claimEvent = function (k) {
  const E = evLocalState(), m = evState().missions.find(x => x.k === k);
  if (!m || m.prog < m.goal) return {err:'Défi de l\'événement non terminé.'}; if (m.claimed) return {err:'Récompense déjà récupérée.'};
  E.c[k] = now(); S.bonus += m.b; S.francs += m.f; S.stats.earned += m.f;
  const trophy = EVM.every(x => E.c[x.k]); if (trophy && !E.tr.includes(E.w)) E.tr.push(E.w);
  save(true); return {ok:true, rew:{b:m.b, f:m.f}, trophy};
};
// Ta commune (partie invitée) : carte offerte une fois, changement tous les 30 jours
Backend.setHome = function (i) {
  const code = D.code[i]; if (S.home === code) return {ok:true, gift:false};
  if (S.homeAt && now() - S.homeAt < 30 * 864e5) return {err:`Tu pourras changer de commune à partir du ${new Date(S.homeAt + 30 * 864e5).toLocaleDateString('fr-FR')}.`};
  let gift = false; if (!S.homeGift && !has(i)) { addCard(i, 0, 0); gift = true; }
  S.home = code; S.homeAt = now(); S.homeGift = true; save(true); return {ok:true, gift};
};

const MKINDS = [
  {k:'open', t:'Ouvre 3 boosters', goal:3, rew:{b:1}},
  {k:'disc', t:'Découvre 8 nouvelles communes', goal:8, rew:{f:40}},
  {k:'zone', t:'Ouvre un booster régional, départemental ou thématique', goal:1, rew:{b:1}}];
function refreshMissions() {
  if (S.online) return;                    // en ligne : missions tenues par le serveur
  const today = dayKey();
  if (S.mis.day === today) return;
  const gap = S.mis.day ? Math.min(3, Math.max(1, dayDiff(S.mis.day, today))) : 1;
  for (let g = 0; g < gap; g++) MKINDS.forEach(m => S.mis.list.push({id:S.mis.seq++, k:m.k, t:m.t, goal:m.goal, prog:0, rew:m.rew}));
  S.mis.list = S.mis.list.slice(-9);
  S.mis.tokens = Math.min(3, (S.mis.tokens || 0) + gap);
  S.mis.day = today; save();
}
function missionEvent(k, n) { if (!n) return; for (const m of S.mis.list) if (m.k === k && m.prog < m.goal) { m.prog = Math.min(m.goal, m.prog + n); break; } }
let TARGET_DONE = null;
function targetEvent(z) {
  const T = S.mis.target; if (!T) return;
  const i = D.byCode.get(T.code);
  if (has(i)) { S.mis.target = null; S.mis.tokens = Math.min(3, S.mis.tokens + 1); TARGET_DONE = {i, already:true}; return; }
  if ((z.type === 'dep' || z.type === 'reg') && z.has(i)) {
    T.prog++;
    if (T.prog >= T.need) { addCard(i, 0, 0); S.mis.target = null; TARGET_DONE = {i}; }
  }
}

/* ---------- albums ---------- */
function albumOf(key) {
  const [k, v] = key.split(':');
  if (k === 'd' && D.depList[v]) return {key, kind:'dep', name:D.depN[v], idx:D.depList[v], rew:CFG.depReward, sel:{type:'dep', dep:v}};
  if (k === 'r' && D.regList[v]) return {key, kind:'reg', name:D.regN[v], idx:D.regList[v], rew:CFG.regReward, sel:{type:'reg', reg:v}};
  if (k === 't') { const t = THEMES.find(x => x.k === v); if (!t || t.pending) return null; const z = zoneOf({type:'thm', thm:v}); return {key, kind:'thm', name:t.n, idx:z.idx, rew:CFG.themeReward, sel:{type:'thm', thm:v}}; }
  return null;
}
function albumProgress(al) {
  if (al.kind === 'dep') return [depOwn[al.key.slice(2)] || 0, al.idx.length];
  if (al.kind === 'reg') return [regOwn[al.key.slice(2)] || 0, al.idx.length];
  let h = 0; for (const i of al.idx) if (has(i)) h++; return [h, al.idx.length];
}

/* ---------- synchronisation facultative (hébergement Claude) ---------- */
const Cloud = {ref:null, ready:false, busy:false, again:false, status:'local',
  async pack(str) {
    if (typeof CompressionStream === 'undefined') return {z:0, s:str};
    const cs = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
    return {z:1, s:btoa(bin)};
  },
  async unpack(d) {
    if (!d.z) return d.s;
    const bin = atob(d.s), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  },
  async init(onRemote) {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const ref = db.doc('data/users/' + id + '/save');
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
      if (snap.exists) {
        let remote = null; try { remote = migrate(JSON.parse(await this.unpack(snap.data()))); } catch (e) {}
        const pristine = !OWNED && !S.stats.opened && !S.francs;
        if (remote && !S.online && (pristine || remote.u > S.u)) { S = remote; LS.set(SAVE_KEY, S); recount(); onRemote && onRemote(); }
      } else if (snap.metadata && snap.metadata.fromCache) return;
      this.ref = ref; this.ready = true; this.status = 'cloud'; this.push();
    } catch (e) { this.status = 'local'; }
  },
  async push() {
    if (!this.ready) return; if (this.busy) { this.again = true; return; }
    this.busy = true;
    try { const p = await this.pack(JSON.stringify(S)); if (p.s.length < 900000) await this.ref.set(Object.assign(p, {u:S.u})); } catch (e) {}
    this.busy = false; if (this.again) { this.again = false; this.push(); }
  }};
