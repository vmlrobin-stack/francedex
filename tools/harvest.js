/* FranceDex — collecte des photos et contours de toutes les communes, à lancer dans un navigateur
   ouvert sur https://vmlrobin-stack.github.io/francedex/ (Wikidata, Commons, Wikipédia et geo.api.gouv.fr
   acceptent les requêtes des navigateurs). Reprise automatique : tout est gardé dans IndexedDB « fdx-harvest ».
   Ordre de recherche d'une photo, toujours de LA commune (jamais d'une autre) :
     1. Wikidata : image (P18), vue aérienne (P8592), vue panoramique (P4291), vue de nuit (P3451)
     2. image principale de l'article Wikipédia en français de la commune
     3. photo placée directement dans la catégorie Wikimedia Commons de la commune
   Chaque photo garde fichier, auteur, licence, lien de licence et source ; licences NC/ND exclues.
   Une requête à la fois, en série, avec en-tête Api-User-Agent ; attente et reprise sur 429/503/maxlag.
   Fin : window.HV.download() enregistre francedex-harvest.json. */
(() => {
if (window.HV && window.HV.running) return;
const BASE = 'https://vmlrobin-stack.github.io/francedex/';
const UA = 'FranceDex/2.2 (jeu de cartes non commercial ; https://github.com/vmlrobin-stack/francedex)';
const OK_LIC = /^(cc0|cc[ -]?by(-sa)?([ -]\d(\.\d)?)?( [a-z-]+)?|public domain|domaine public|pd([ -].*)?|gfdl.*|attribution|fal|licence art libre|free art license)$/i;
const BAD_LIC = /\b(nc|nd)\b|non[- ]commercial|no deriv/i;
const BAD_NAME = /(blason|armoiries|coat[ _]of[ _]arms|logo|flag|drapeau|locator|location[ _]map|carte|map|plan[ _]|svg$|\.pdf$|signature)/i;
const BAD_CAT = /(coats? of arms|blasons|logos|flags of|locator maps|maps of|location maps|cartes de)/i;
const BAD_NAME2 = /(blason|armoiries|logo|flag|drapeau|carte|map|plan|signature|portrait|graph|diagram|population|cadastre|[ée]cusson|seal|sceau|timbre|stamp|affiche|poster|document|scan|tableau|painting|peinture|dessin|drawing|gravure|engraving|lithograph)/i;
const BAD_CAT2 = /(coats? of arms|heraldry|blasons|logos|flags|maps|cartes|diagrams|charts|signatures|portraits|people|documents|seals|stamps|paintings|drawings|engravings|lithographs|posters|text|graphs|population)/i;
const OK_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/tiff']);
const S = window.HV = {running:true, stage:'démarrage', i:0, n:0, err:'', t0:Date.now(), req:0, log:[]};
const log = m => { S.log.push(new Date().toLocaleTimeString() + ' ' + m); if (S.log.length > 60) S.log.shift(); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ta = document.createElement('textarea');
const strip = s => { ta.innerHTML = String(s || '').replace(/<[^>]*>/g, ' '); return ta.value.replace(/\s+/g, ' ').trim(); };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const fileOf = u => decodeURIComponent(String(u).split('/').pop()).replace(/_/g, ' ');

/* ---------- stockage ---------- */
let db;
const openDB = () => new Promise((res, rej) => { const r = indexedDB.open(window.HV_DB || 'fdx-harvest', 1); r.onupgradeneeded = () => { for (const s of ['wd', 'fi', 'ph', 'tried', 'geo']) r.result.createObjectStore(s); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const all = s => new Promise(res => { const out = new Map(), r = db.transaction(s).objectStore(s).openCursor(); r.onsuccess = () => { const c = r.result; if (c) { out.set(c.key, c.value); c.continue(); } else res(out); }; r.onerror = () => res(out); });
const put = (s, entries) => new Promise(res => { if (!entries.length) return res(); const t = db.transaction(s, 'readwrite'), st = t.objectStore(s); for (const [k, v] of entries) st.put(v, k); t.oncomplete = res; t.onerror = res; t.onabort = res; });

/* ---------- réseau : une requête à la fois ---------- */
async function get(url, opt) {
  for (let k = 0; k < 8; k++) {
    try {
      S.req++;
      const r = await fetch(url, opt);
      if (r.status === 429 || r.status >= 500) { S.err = 'HTTP ' + r.status + ' (pause)'; await sleep(Math.min(120000, 5000 * 2 ** k)); continue; }
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j && j.error && j.error.code === 'maxlag') { S.err = 'serveur chargé (pause)'; await sleep(6000); continue; }
      S.err = '';
      return j;
    } catch (e) { S.err = String(e.message || e); await sleep(Math.min(120000, 3000 * 2 ** k)); }
  }
  throw new Error('échec répété : ' + url.slice(0, 90));
}
const mw = (host, params) => get('https://' + host + '/w/api.php?origin=*', {method:'POST', headers:{'Api-User-Agent':UA}, body:new URLSearchParams(Object.assign({format:'json', formatversion:'2', maxlag:'5'}, params))});
const IIPROPS = {action:'query', prop:'imageinfo', iiprop:'url|extmetadata|size|mime', iiurlwidth:'500', iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Categories'};

function judge(name, p, strict) {
  if (!p || p.missing || !p.imageinfo || !p.imageinfo[0]) return {why:'fichier absent'};
  const ii = p.imageinfo[0], m = ii.extmetadata || {}, lic = strip(m.LicenseShortName && m.LicenseShortName.value), cats = (m.Categories && m.Categories.value) || '';
  if (!OK_MIME.has(ii.mime)) return {why:'format'};
  if (BAD_NAME.test(name) || (strict && BAD_NAME2.test(name))) return {why:'pas une photographie'};
  if (!lic || BAD_LIC.test(lic) || !OK_LIC.test(lic)) return {why:'licence ' + (lic || 'inconnue')};
  if (BAD_CAT.test(cats) || (strict && BAD_CAT2.test(cats))) return {why:'pas une photographie'};
  if (Math.min(ii.width || 0, ii.height || 0) < 300) return {why:'trop petite'};
  const th = (ii.thumburl || '').split('?')[0].match(/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/thumb\/(.+)$/),
        og = (ii.url || '').split('?')[0].match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2}\/[^/]+)$/);
  const path = th ? th[1] : og ? 'o:' + og[1] : '';
  if (!path) return {why:'miniature absente'};
  return {ok:1, path, w:ii.width, h:ii.height, a:strip(m.Artist && m.Artist.value).slice(0, 120) || 'Auteur non indiqué', l:lic,
    u:(m.LicenseUrl && /^https?:\/\//.test(m.LicenseUrl.value)) ? m.LicenseUrl.value.replace(/^http:/, 'https:') : '', mime:ii.mime};
}
async function fileInfo(files, FI) {   // métadonnées Commons, 50 fichiers par requête
  const todo = [...new Set(files)].filter(f => !FI.has(f));
  for (let k = 0; k < todo.length; k += 50) {
    const part = todo.slice(k, k + 50);
    const j = await mw('commons.wikimedia.org', Object.assign({titles:part.map(f => 'File:' + f).join('|')}, IIPROPS));
    const q = (j && j.query) || {}, nm = {}, rec = [];
    (q.normalized || []).forEach(n => { nm[n.to] = n.from; });
    for (const p of q.pages || []) { const name = (nm[p.title] || p.title).replace(/^File:/, '').replace(/_/g, ' '); const v = judge(name, p, false); FI.set(name, v); rec.push([name, v]); }
    for (const f of part) if (!FI.has(f)) { FI.set(f, {why:'fichier absent'}); rec.push([f, {why:'fichier absent'}]); }
    await put('fi', rec); S.i += part.length;
  }
}

/* ---------- contours (portage de scripts/import_geo.py) ---------- */
function dp(pts, eps) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i, j] = st.pop(), [x1, y1] = pts[i], [x2, y2] = pts[j], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12;
    let best = -1, bi = -1;
    for (let k = i + 1; k < j; k++) { const d = Math.abs(dy * (pts[k][0] - x1) - dx * (pts[k][1] - y1)) / L; if (d > best) { best = d; bi = k; } }
    if (best > eps) { keep[bi] = 1; st.push([i, bi], [bi, j]); }
  }
  return pts.filter((p, k) => keep[k]);
}
function dpRing(pts, eps) {
  if (pts.length && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts = pts.slice(0, -1);
  if (pts.length < 4) return pts.concat(pts.slice(0, 1));
  let m = 0, md = -1; for (let k = 0; k < pts.length; k++) { const d = (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2; if (d > md) { md = d; m = k; } }
  const a = dp(pts.slice(0, m + 1), eps), b = dp(pts.slice(m).concat([pts[0]]), eps);
  return a.slice(0, -1).concat(b);
}
const ringArea = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s) / 2; };
function toPath(g) {
  const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates], rings = polys.map(p => p[0]);
  let sy = 0, n = 0; rings.forEach(r => r.forEach(p => { sy += p[1]; n++; }));
  const k = Math.cos(sy / n * Math.PI / 180), proj = rings.map(r => r.map(([x, y]) => [x * k, -y]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  proj.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
  const w = x1 - x0, h = y1 - y0, s = 1000 / Math.max(w, h, 1e-9), big = Math.max(...proj.map(ringArea)), out = [];
  for (const r of proj.slice().sort((a, b) => ringArea(b) - ringArea(a)).slice(0, 12)) {
    if (ringArea(r) < big * 0.002) continue;
    const pts = dpRing(r.map(([x, y]) => [(x - x0) * s, (y - y0) * s]), 3.5);
    if (pts.length < 4) continue;
    out.push('M' + pts.slice(0, -1).map(([x, y]) => Math.round(x) + ',' + Math.round(y)).join(' ') + 'Z');
  }
  return [out.join(''), Math.round(w * s), Math.round(h * s)];
}
const geoGet = path => get('https://geo.api.gouv.fr' + path, {headers:{Accept:'application/json'}});

/* ---------- déroulé ---------- */
async function run() {
  db = await openDB();
  const rows = (await (await fetch(BASE + 'data/communes.tsv', {cache:'no-store'})).text()).trim().split('\n').slice(1).map(l => l.split('\t'));
  const NAME = new Map(rows.map(r => [r[0], r[1]])), DEP = new Map(rows.map(r => [r[0], r[2]])), codes = rows.map(r => r[0]).filter(c => !window.HV_CODES || window.HV_CODES.includes(c));
  S.total = codes.length; log(codes.length + ' communes à traiter');

  // 1. Wikidata
  const WD = await all('wd');
  let todo = codes.filter(c => !WD.has(c));
  S.stage = '1/5 Wikidata'; S.i = codes.length - todo.length; S.n = codes.length;
  for (let k = 0; k < todo.length; k += 150) {
    const lot = todo.slice(k, k + 150);
    const q = `SELECT ?insee ?item ?lab ?isc ?p18 ?aer ?pan ?nig ?cat ?fr ?cw WHERE {
VALUES ?insee { ${lot.map(c => '"' + c + '"').join(' ')} }
?item p:P374 ?st . ?st ps:P374 ?insee . ?st wikibase:rank ?rk . FILTER(?rk != wikibase:DeprecatedRank)
FILTER NOT EXISTS { ?st pq:P582 ?fin } FILTER NOT EXISTS { ?item wdt:P576 ?dis }
OPTIONAL { ?item rdfs:label ?lab FILTER(lang(?lab) = "fr") }
OPTIONAL { ?item wdt:P31 wd:Q484170 . BIND(1 AS ?isc) }
OPTIONAL { ?item wdt:P18 ?p18 } OPTIONAL { ?item wdt:P8592 ?aer } OPTIONAL { ?item wdt:P4291 ?pan } OPTIONAL { ?item wdt:P3451 ?nig }
OPTIONAL { ?item wdt:P373 ?cat }
OPTIONAL { ?fr schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> }
OPTIONAL { ?cw schema:about ?item ; schema:isPartOf <https://commons.wikimedia.org/> }
}`;
    const j = await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {headers:{Accept:'application/sparql-results+json'}});
    const by = {};
    for (const b of (j && j.results && j.results.bindings) || []) {
      const c = b.insee.value, qid = b.item.value.split('/').pop(), m = by[c] || (by[c] = {});
      const it = m[qid] || (m[qid] = {q:qid, lab:'', isc:0, img:[], cat:'', fr:'', cw:''});
      if (b.lab) it.lab = b.lab.value; if (b.isc) it.isc = 1;
      [['p18', 0], ['aer', 1], ['pan', 2], ['nig', 3]].forEach(([key, pri]) => { if (b[key]) { const f = fileOf(b[key].value); if (!it.img.some(x => x[0] === f)) it.img.push([f, pri]); } });
      if (b.cat) it.cat = b.cat.value;
      if (b.fr) it.fr = decodeURIComponent(b.fr.value.split('/wiki/')[1] || '').replace(/_/g, ' ');
      if (b.cw) it.cw = decodeURIComponent(b.cw.value.split('/wiki/')[1] || '').replace(/_/g, ' ');
    }
    const rec = [];
    for (const c of lot) {
      const items = Object.values(by[c] || {});
      if (!items.length) { rec.push([c, {none:1}]); continue; }
      const nm = norm(NAME.get(c));
      items.sort((a, b) => ((b.isc ? 4 : 0) + (norm(b.lab) === nm ? 2 : 0) + (b.fr ? 1 : 0)) - ((a.isc ? 4 : 0) + (norm(a.lab) === nm ? 2 : 0) + (a.fr ? 1 : 0)));
      const it = items[0]; it.img.sort((a, b) => a[1] - b[1]);
      rec.push([c, {q:it.q, img:it.img, cat:it.cw && /^Category:/.test(it.cw) ? it.cw : it.cat ? 'Category:' + it.cat : '', fr:it.fr, n:items.length}]);
    }
    rec.forEach(([c, v]) => WD.set(c, v)); await put('wd', rec); S.i += lot.length;
  }
  log('Wikidata terminé');

  // 2. Commons : métadonnées des images Wikidata
  const FI = await all('fi');
  const wdFiles = []; for (const c of codes) { const w = WD.get(c); if (w && w.img) w.img.forEach(x => wdFiles.push(x[0])); }
  S.stage = '2/5 Commons (images Wikidata)'; S.i = 0; S.n = new Set(wdFiles.filter(f => !FI.has(f))).size;
  await fileInfo(wdFiles, FI);
  const PH = await all('ph'), TR = await all('tried'), SRC = ['p18', 'aer', 'pan', 'nig'];
  const newPh = [];
  for (const c of codes) {
    if (PH.has(c)) continue; const w = WD.get(c); if (!w || !w.img) continue;
    for (const [f, pri] of w.img) { const v = FI.get(f); if (v && v.ok) { const r = [f, v.path, v.w, v.h, v.a, v.l, v.u, w.q, SRC[pri]]; PH.set(c, r); newPh.push([c, r]); break; } }
  }
  await put('ph', newPh); log('photos Wikidata : ' + PH.size);

  // 3. Image principale de l'article Wikipédia
  todo = codes.filter(c => !PH.has(c) && WD.get(c) && WD.get(c).fr && !(TR.get(c) || {}).wp);
  S.stage = '3/5 Wikipédia'; S.i = 0; S.n = todo.length;
  for (let k = 0; k < todo.length; k += 50) {
    const lot = todo.slice(k, k + 50), t2c = {};
    lot.forEach(c => { t2c[WD.get(c).fr] = c; });
    const j = await mw('fr.wikipedia.org', {action:'query', prop:'pageimages', piprop:'name', redirects:'1', titles:lot.map(c => WD.get(c).fr).join('|')});
    const q = (j && j.query) || {}, map = {};
    (q.normalized || []).forEach(n => { map[n.to] = n.from; }); (q.redirects || []).forEach(n => { map[n.to] = map[n.from] || n.from; });
    const pick = {};
    for (const p of q.pages || []) { const orig = map[p.title] || p.title, c = t2c[orig] || t2c[p.title]; if (c && p.pageimage) pick[c] = p.pageimage.replace(/_/g, ' '); }
    await fileInfo(Object.values(pick), FI);
    const rec = [], tr = [];
    for (const c of lot) {
      const f = pick[c], v = f && FI.get(f);
      if (v && v.ok) { const r = [f, v.path, v.w, v.h, v.a, v.l, v.u, WD.get(c).q, 'wp']; PH.set(c, r); rec.push([c, r]); }
      const t = Object.assign({}, TR.get(c), {wp:1}); TR.set(c, t); tr.push([c, t]);
    }
    await put('ph', rec); await put('tried', tr); S.i += lot.length;
  }
  log('après Wikipédia : ' + PH.size);

  // 4. Catégorie Commons de la commune
  todo = codes.filter(c => !PH.has(c) && WD.get(c) && WD.get(c).cat && !(TR.get(c) || {}).cat);
  S.stage = '4/5 catégories Commons'; S.i = 0; S.n = todo.length;
  for (const c of todo) {
    const w = WD.get(c), nm = norm(NAME.get(c));
    const j = await mw('commons.wikimedia.org', Object.assign({action:'query', generator:'categorymembers', gcmtitle:w.cat, gcmtype:'file', gcmlimit:'40'}, IIPROPS));
    let best = null, bs = -1;
    for (const p of (j && j.query && j.query.pages) || []) {
      const name = p.title.replace(/^File:/, ''), v = judge(name, p, true);
      if (!v.ok) continue;
      const sc = (norm(name).includes(nm) && nm.length > 2 ? 4 : 0) + (v.w >= v.h ? 2 : 0) + (v.mime === 'image/jpeg' ? 1 : 0) + Math.min(1, v.w * v.h / 8e6);
      if (sc > bs) { bs = sc; best = [name, v]; }
    }
    if (best) { const [f, v] = best, r = [f, v.path, v.w, v.h, v.a, v.l, v.u, w.q, 'cat']; PH.set(c, r); await put('ph', [[c, r]]); }
    const t = Object.assign({}, TR.get(c), {cat:1}); TR.set(c, t); await put('tried', [[c, t]]); S.i++;
  }
  log('après catégories : ' + PH.size);

  // 5. Contours et centres (geo.api.gouv.fr)
  const GEO = await all('geo'), byDep = {};
  codes.forEach(c => { (byDep[DEP.get(c)] || (byDep[DEP.get(c)] = [])).push(c); });
  const deps = Object.keys(byDep).sort().filter(d => !GEO.has(d) && (!window.HV_DEPS || window.HV_DEPS.includes(d)));
  S.stage = '5/5 contours'; S.i = 0; S.n = deps.length;
  for (const d of deps) {
    const out = {};
    try {
      if (['975', '987', '988'].includes(d)) {
        for (const c of byDep[d]) {
          const j = await geoGet('/communes?code=' + c + '&fields=code,surface,centre,contour'), x = j && j[0];
          if (!x) continue; const ce = x.centre && x.centre.coordinates;
          out[c] = [ce ? +ce[0].toFixed(5) : null, ce ? +ce[1].toFixed(5) : null, x.surface || null];
          if (x.contour) out[c].push(...toPath(x.contour));
        }
      } else {
        const j = await geoGet('/departements/' + d + '/communes?fields=code,surface,centre') || [];
        for (const x of j) { const ce = x.centre && x.centre.coordinates; if (ce) out[x.code] = [+ce[0].toFixed(5), +ce[1].toFixed(5), x.surface || null]; }
        const g = await geoGet('/departements/' + d + '/communes?fields=code&format=geojson&geometry=contour') || {};
        for (const f of g.features || []) { const c = f.properties && f.properties.code; if (c && out[c] && f.geometry) out[c].push(...toPath(f.geometry)); }
      }
    } catch (e) { log('contours ' + d + ' : ' + e.message); continue; }
    GEO.set(d, out); await put('geo', [[d, out]]); S.i++;
  }
  S.stage = 'fini'; S.running = false; S.t1 = Date.now();
  log('fini : ' + PH.size + ' photos, ' + GEO.size + ' départements de contours');
}

S.counts = async () => {
  db = db || await openDB();
  const [WD, PH, GEO] = await Promise.all([all('wd'), all('ph'), all('geo')]), src = {};
  PH.forEach(r => { src[r[8]] = (src[r[8]] || 0) + 1; });
  let geoN = 0, cont = 0; GEO.forEach(m => { for (const k in m) { geoN++; if (m[k].length > 3) cont++; } });
  return {stage:S.stage, i:S.i, n:S.n, err:S.err, req:S.req, min:Math.round((Date.now() - S.t0) / 60000), wikidata:WD.size, photos:PH.size, src, geo:geoN, contours:cont};
};
S.download = async () => {
  db = db || await openDB();
  const [WD, PH, GEO, TR] = await Promise.all([all('wd'), all('ph'), all('geo'), all('tried')]);
  const photos = {}, none = {}, geo = {};
  PH.forEach((r, c) => { photos[c] = r; });
  WD.forEach((w, c) => { if (!photos[c]) none[c] = w.none ? 'aucun élément Wikidata actif' : (w.img && w.img.length) || w.fr || w.cat ? 'aucune photo exploitable' : 'pas d\'image'; });
  GEO.forEach((m, d) => { geo[d] = m; });
  const blob = new Blob([JSON.stringify({format:'fdx-harvest-1', exported:new Date().toISOString(), photos, none, geo})], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'francedex-harvest.json'; document.body.appendChild(a); a.click(); a.remove();
  return {photos:Object.keys(photos).length, none:Object.keys(none).length, bytes:blob.size};
};
run().catch(e => { S.err = 'arrêt : ' + (e.message || e); S.running = false; log(S.err); });
})();
