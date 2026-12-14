/* ================= rendu des cartes ================= */
const ARTC = new Map();
const initial = n => { const s = n.replace(/^(L'|L’|Le |La |Les )/, ''); return (s[0] || n[0]).toUpperCase(); };
function artSVG(i) {
  const g = geoOf(i), key = D.code[i] + (g && g[3] ? 'g' : '');
  if (ARTC.has(key)) return ARTC.get(key);
  const c = C(i), col = RAR[c.tier].c, rc = REGCOL[c.reg] || '#2a48c9', id = 'a' + c.code + (g && g[3] ? 'g' : ''), R = seeded(c.code);
  // illustration verticale (5:7) : pas de texte, les informations sont portées par la carte
  let ct = ''; const cx = 150, cy = 165;
  for (let k = 1; k <= 14; k++) {
    const rr = k * 17, ph = R() * 6.28, a1 = R() * .16 + .05, a2 = R() * .1; let d = '';
    for (let s = 0; s <= 56; s++) { const t = s / 56 * 6.2832, r = rr * (1 + a1 * Math.sin(3 * t + ph) + a2 * Math.sin(5 * t + ph * 1.7)); d += (s ? 'L' : 'M') + (cx + r * Math.cos(t)).toFixed(1) + ',' + (cy + r * Math.sin(t) * 1.15).toFixed(1); }
    ct += `<path d="${d}Z" stroke-width="${k % 3 === 0 ? 1.2 : .6}"/>`;
  }
  let center, label;
  if (g && g[3]) {
    const w = g[4], h = g[5], sc = Math.min(230 / w, 210 / h), tx = 150 - w * sc / 2, ty = 165 - h * sc / 2;
    center = `<g filter="url(#${id}sh)"><g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${sc.toFixed(4)})"><path d="${g[3]}" fill="url(#${id}f)" stroke="#f6d98e" stroke-width="${(2.2 / sc).toFixed(2)}" stroke-linejoin="round"/></g></g>`;
    label = 'Contour officiel (IGN) · photo à venir';
  } else {
    center = `<g transform="translate(150 165)" filter="url(#${id}sh)"><polygon points="0,-70 61,-35 61,35 0,70 -61,35 -61,-35" fill="url(#${id}f)" stroke="#f2c66d" stroke-width="2.2"/><polygon points="0,-57 49.4,-28.5 49.4,28.5 0,57 -49.4,28.5 -49.4,-28.5" fill="none" stroke="#fff3c8" stroke-opacity=".35"/><text y="24" text-anchor="middle" font-family="Cinzel,Marcellus,Georgia,serif" font-weight="700" font-size="66" fill="#fff6dc">${esc(initial(c.nom))}</text></g>`;
    label = 'Illustration · photo à venir';
  }
  let mini = '';
  const xy = g && g[0] != null && !OVERSEA[c.dep] ? [g[0], g[1]] : DEPXY[c.dep];
  if (xy && !OVERSEA[c.dep]) { const [x, y] = pF(xy[0], xy[1]); mini = `<g transform="translate(206 250) scale(.075)" opacity=".9"><path d="${FRPATH}" fill="rgba(255,255,255,.08)" stroke="#f2c66d" stroke-width="14" stroke-linejoin="round"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="120" fill="${col}" opacity=".35"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="52" fill="#fff"/></g>`; }
  const svg = `<svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${g && g[3] ? 'Contour' : 'Illustration'} de ${esc(c.nom)}"><defs><radialGradient id="${id}s" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="${rc}" stop-opacity=".75"/><stop offset=".55" stop-color="#0c1440"/><stop offset="1" stop-color="#03050f"/></radialGradient><linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".95"/><stop offset=".6" stop-color="${rc}" stop-opacity=".85"/><stop offset="1" stop-color="#0d1840"/></linearGradient><filter id="${id}sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000" flood-opacity=".6"/></filter></defs><rect width="300" height="420" fill="url(#${id}s)"/><g fill="none" stroke="${col}" stroke-opacity=".26">${ct}</g>${center}${mini}</svg>`;
  const html = svg + `<div class="cred">${label}</div>`;
  if (ARTC.size > 600) ARTC.delete(ARTC.keys().next().value);
  ARTC.set(key, html); return html;
}
// Image d'une carte : grande (ouverture, fiche) ou petite (grilles), à la bonne résolution pour l'écran.
function artSrc(i, w = 500) {
  if (PHOTO_BLOCKED.v) return '';
  const big = w >= 400, p = photoOf(i);              // 500 : grande carte · 400 : grande carte d'une ouverture ×10 (plus légère) · 330 : grille
  return p ? thumbUrl(p, photoW(p, big ? 340 : 180, w >= 500 ? 1280 : 960)) : aerialURL(i, w);
}
function artHTML(i, w = 500) {
  const p = photoOf(i);
  if (p && !PHOTO_BLOCKED.v) return `<img src="${esc(artSrc(i, w))}" alt="Photographie de ${esc(D.nom[i])}" loading="lazy" decoding="async" draggable="false"><div class="cred">© ${esc(p.artist)} · ${esc(p.license)}</div>`;
  const a = PHOTO_BLOCKED.v ? '' : aerialURL(i, w);
  if (a) return `<img class="aer" src="${esc(a)}" alt="Vue aérienne de ${esc(D.nom[i])}" loading="lazy" decoding="async" draggable="false"><div class="cred">Vue aérienne · © IGN</div>`;
  return artSVG(i);
}
// Vue aérienne réelle de la commune (orthophotographie IGN, Licence Ouverte 2.0), centrée sur le centre de la commune
// et cadrée selon sa superficie. Absente en Polynésie française (pas de couverture IGN).
function aerialURL(i, w) {
  const g = geoOf(i); if (!g || g[0] == null || depOf(i) === '987') return '';
  const lon = g[0], lat = g[1], side = Math.sqrt((g[2] || 100) * 1e4), k = 1 / Math.cos(lat * Math.PI / 180);
  const half = Math.min(4200, Math.max(420, side * .42)) * k, x = lon * 20037508.34 / 180, y = Math.log(Math.tan((90 + lat) * Math.PI / 360)) * 20037508.34 / Math.PI;
  const W = Math.min(w >= 500 ? 1280 : 960, Math.ceil((w >= 400 ? 340 : 180) * DPR() / 20) * 20), H = Math.round(W * 1.4);
  return `https://data.geopf.fr/wms-r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ORTHOIMAGERY.ORTHOPHOTOS&STYLES=&CRS=EPSG:3857&BBOX=${Math.round(x - half)},${Math.round(y - half * 1.4)},${Math.round(x + half)},${Math.round(y + half * 1.4)}&WIDTH=${W}&HEIGHT=${H}&FORMAT=image/jpeg`;
}
function backHTML() { return `<div class="face back">${EMBLEM}<div class="bw">BOURGADE</div><div class="bsh"></div></div>`; }
const GEM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 3.5 9 12 21.5 20.5 9z" style="fill:var(--rc)"/><path d="M3.5 9h17M12 2.5 8 9l4 12.5L16 9z" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1"/></svg>';
const kfmt = n => n >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', {maximumFractionDigits:1}) + ' M' : n >= 1e4 ? Math.round(n / 1e3).toLocaleString('fr-FR') + ' k' : fmt(n);
function infoHTML(i) {
  const c = C(i), ix = D.ix[i].split(',').map(Number), p = photoOf(i), g = geoOf(i);
  const row = (l, v) => `<span>${l}</span><div class="bar"><i style="width:${Math.min(100, v * 100)}%"></i></div><b>${Math.round(v * 100)}</b>`;
  return `<div class="info"><h4>${esc(c.nom)}</h4><dl class="k"><dt>Code INSEE</dt><dd>${c.code}</dd><dt>Département</dt><dd>${esc(c.dep)} · ${esc(c.depN)}</dd><dt>Région</dt><dd>${esc(c.regN)}</dd><dt>Population</dt><dd>${c.pop >= 0 ? fmt(c.pop) + ' hab.' : 'non publiée'}</dd>${g ? `<dt>Superficie</dt><dd>${(g[2] / 100).toLocaleString('fr-FR', {maximumFractionDigits:2})} km²</dd>` : ''}<dt>Rang</dt><dd>${ord(c.rank)} sur ${fmt(c.depCount)} dans le département</dd></dl><b style="color:var(--goldl)">Indice de rareté</b><div class="ix">${row('Patrimoine', ix[0])}${row('Population', ix[1])}${row('Statut', ix[2])}${row('Insularité', ix[3])}${row('Série', ix[4])}</div><p>${p ? `Photo${p.src ? ' (' + ({p18:'image Wikidata', aer:'vue aérienne', pan:'vue panoramique', nig:'vue de nuit', wp:'article Wikipédia', cat:'catégorie Commons de la commune'}[p.src] || p.src) + ')' : ''} : ${esc(p.artist)} · ${esc(p.license)} · Wikimedia Commons` : g ? 'Illustration : contour officiel de la commune (IGN).' : 'Illustration générée en attendant la photographie ou le contour.'}</p><p style="color:var(--dim)">COG 2026 et populations légales : INSEE.</p></div>`;
}
function cardHTML(i, o = {}) {
  const c = C(i), f = o.f || 0, g = geoOf(i), L = c.nom.length;
  const nm = L > 26 ? 'nm xxl' : L > 18 ? 'nm xl' : L > 12 ? 'nm lg' : 'nm';
  const fin = FIN[f].s + (o.serial ? ' · ' + serialTxt(f, o.serial) : '');
  const km2 = g && g[2] > 0 ? g[2] / 100 : 0;
  const st = [[c.pop >= 0 ? kfmt(c.pop) : '—', 'habitants'],
    km2 ? [km2.toLocaleString('fr-FR', {maximumFractionDigits:km2 < 10 ? 1 : 0}), 'km²'] : [ord(c.rank), 'rang dép.'],
    km2 && c.pop >= 0 ? [kfmt(c.pop / km2), 'hab./km²'] : [`${fmt(c.depCount)}`, 'communes dép.']];
  return `<div class="card r${c.tier} f${f} ${o.size || ''} ${o.cls || ''} ${o.missing ? 'missing' : ''} ${o.flip ? 'flip' : ''}" data-i="${i}" ${o.f != null ? `data-f="${f}"` : ''} tabindex="0" role="button" aria-label="${esc(c.nom)}, ${RAR[c.tier].n}${o.missing ? ', manquante' : ''}"><div class="cin">`
    + `<div class="face front"><div class="art" data-art="${i}">${artHTML(i, o.size ? 330 : o.mid ? 400 : 500)}</div><div class="scrim"></div>`
    + `<div class="top"><span class="rb">${GEM}<span>${RAR[c.tier].n}</span></span><span class="sp2"></span><span class="dp">${esc(c.dep)}</span></div>`
    + `<div class="bot" data-sub="${esc(c.depN)}"><h3 class="${nm}">${esc(c.nom)}</h3><div class="sub">${esc(c.depN)} · ${esc(REGSHORT[c.reg] || c.regN)}</div>`
    + `<div class="stats">${st.map(([b, t]) => `<div><b>${b}</b><i>${t}</i></div>`).join('')}</div>`
    + `<div class="ft"><span>№ ${c.code}</span><span class="fn">${esc(fin)}</span><span>${fmt(val(i, f))} F</span></div></div>`
    + `<div class="frame"></div>${f ? '<div class="foil"></div>' : ''}${f && !o.size ? '<div class="spark"></div>' : ''}${o.size || TOUCH ? '' : '<div class="glare"></div>'}${f === 5 ? '<div class="stamp">1/1</div>' : ''}</div>`
    + (o.back === 'info' ? `<div class="face back info">${infoHTML(i)}</div>` : backHTML()) + `</div></div>`;
}
const REGSHORT = {'93':'PACA', '27':'Bourgogne-F.-C.', '84':'Auvergne-R.-A.', 'COM':'Outre-mer'};
function swapDep(dep) { $$('[data-art]').forEach(el => { const i = +el.dataset.art; if (depOf(i) === dep) el.innerHTML = artHTML(i, el.closest('.card.sm') ? 330 : 500); }); }
document.addEventListener('fdx-shard', e => swapDep(e.detail));
document.addEventListener('error', e => {
  const t = e.target; if (!t || t.tagName !== 'IMG') return; const box = t.closest('[data-art]'); if (!box) return;
  const i = +box.dataset.art;
  if (t.classList.contains('aer')) { box.innerHTML = artSVG(i); return; }
  if (!t.dataset.retry && /\/330px-/.test(t.src)) { t.dataset.retry = 1; t.src = t.src.replace('/330px-', '/500px-'); return; }
  PN.markBad(D.code[i]); box.innerHTML = artSVG(i);
}, true);
// Si le catalogue photo est publié avec le site, il fait foi : pas de recherche Wikidata depuis le navigateur.
const CATALOGUE = () => !!(D.photoSum && D.photoSum.avec_photo > 1000);
function needShards(list) { const seen = new Set(), want = []; for (const i of list) { const d = depOf(i); if (!seen.has(d)) { seen.add(d); ensureShards(d); } if (!CATALOGUE() && !photoOf(i)) want.push(D.code[i]); } if (want.length) PN.want(want); }
function swapCodes(codes) { const set = new Set(codes); $$('[data-art]').forEach(el => { const i = +el.dataset.art; if (set.has(D.code[i])) el.innerHTML = artHTML(i, el.closest('.card.sm') ? 330 : 500); }); }

/* ================= grille et liste virtualisées ================= */
let VIEWS = [];
function vgrid(host, list, render, {min = 160, gap = 14, cap = 26} = {}) {
  host.innerHTML = '<div class="vg"></div>'; const box = host.firstChild;
  let cols = 1, cw = min, rh = 1, last = '', live = new Map();   // cellules gardées entre deux dessins : pas de re-création au défilement
  const layout = () => { const W = box.clientWidth || host.clientWidth; cols = Math.max(2, Math.floor((W + gap) / (min + gap))); cw = (W - gap * (cols - 1)) / cols; rh = cw * 88 / 63 + cap + gap; box.style.height = Math.ceil(list.length / cols) * rh + 'px'; draw(true); };
  const draw = force => {
    const r = box.getBoundingClientRect(), top = Math.max(0, -r.top), r0 = Math.max(0, Math.floor(top / rh) - 2), r1 = Math.min(Math.ceil(list.length / cols), Math.ceil((top + innerHeight) / rh) + 2), key = r0 + ':' + r1 + ':' + cols + ':' + list.length;
    if (!force && key === last) return; last = key;
    if (force) { box.textContent = ''; live = new Map(); }
    const want = new Set(), add = [], vis = [];
    for (let row = r0; row < r1; row++) for (let c = 0; c < cols; c++) { const k = row * cols + c; if (k >= list.length) break; want.add(k); if (!live.has(k)) { add.push(k); vis.push(list[k]); } }
    for (const [k, el] of live) if (!want.has(k)) { el.remove(); live.delete(k); }
    if (add.length) {
      const tmp = document.createElement('div');
      tmp.innerHTML = add.map(k => `<div class="vgc" style="transform:translate(${((k % cols) * (cw + gap)).toFixed(1)}px,${(Math.floor(k / cols) * rh).toFixed(1)}px);width:${cw.toFixed(1)}px">${render(list[k], k)}</div>`).join('');
      [...tmp.children].forEach((el, j) => { live.set(add[j], el); box.appendChild(el); });
      needShards(vis);
    }
  };
  let raf = 0; const onS = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(false); }); };
  addEventListener('scroll', onS, {passive:true}); const ro = new ResizeObserver(layout); ro.observe(host);
  const v = {destroy() { removeEventListener('scroll', onS); ro.disconnect(); }, set(l) { list = l; last = ''; layout(); }};
  VIEWS.push(v); layout(); return v;
}
function vlist(host, list, render, rh = 58) {
  host.innerHTML = '<div class="vl"></div>'; const box = host.firstChild; let last = '';
  const draw = force => {
    box.style.height = list.length * rh + 'px';
    const r = box.getBoundingClientRect(), top = Math.max(0, -r.top), a = Math.max(0, Math.floor(top / rh) - 6), b = Math.min(list.length, Math.ceil((top + innerHeight) / rh) + 6), key = a + ':' + b + ':' + list.length;
    if (!force && key === last) return; last = key; let h = ''; const vis = [];
    for (let k = a; k < b; k++) { vis.push(list[k]); h += `<div class="vlr" style="transform:translateY(${k * rh}px);height:${rh}px">${render(list[k], k)}</div>`; }
    box.innerHTML = h; needShards(vis);
  };
  let raf = 0; const onS = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(false); }); };
  addEventListener('scroll', onS, {passive:true});
  const v = {destroy() { removeEventListener('scroll', onS); }, set(l) { list = l; last = ''; draw(true); }};
  VIEWS.push(v); draw(true); return v;
}

/* ================= interface générale ================= */
let cur = 'accueil';
const NAV = [{k:'accueil', n:'Accueil', i:'home'}, {k:'boosters', n:'Boosters', i:'pack'}, {k:'collection', n:'Collection', i:'album'}, {k:'missions', n:'Missions', i:'target'}, {k:'amis', n:'Amis', i:'swap'}];
const ADMIN = /[?&](admin|test)\b/.test(location.search);
const MORE = [{k:'pom', n:'Plus ou moins du jour', i:'spark'}, {k:'compte', n:'Mon compte', i:'user'}, {k:'classements', n:'Classements', i:'trophy'}, {k:'carte', n:'Carte de France', i:'map'}, {k:'dex', n:'Répertoire des communes', i:'dex'}, {k:'probabilites', n:'Probabilités', i:'odds'}, {k:'marche', n:'Marché', i:'market'}, {k:'evenements', n:'Événements', i:'spark', ph:4}, {k:'boutique', n:'Boutique', i:'bag', ph:'∞'}, {k:'parametres', n:'Paramètres', i:'gear'}, {k:'admin', n:'Administration', i:'shield', t:'Aperçu local'}].filter(m => m.k !== 'admin' || ADMIN);
function shell() {
  $('#app').innerHTML = `<header class="top"><div class="topin">
    <a class="logo" href="#accueil" aria-label="Bourgade, accueil">${EMBLEM.replace('class="em"', '')}<span class="word">BOURGADE</span></a>
    <nav class="main" aria-label="Navigation principale">${NAV.map(n => `<a href="#${n.k}" data-nav="${n.k}">${n.n}</a>`).join('')}<a href="#dex" data-nav="dex">Répertoire</a><button class="morebtn d" data-act="more" aria-haspopup="true">Plus ${ico('more')}</button></nav>
    <span class="sp"></span>
    <button class="lvchip" data-act="golv" title="Niveau et expérience"><span class="lv" id="hlv">1</span><span class="xb"><i id="hxp"></i></span></button>
    <button class="pill boost" data-act="goboost" title="Boosters disponibles">${ico('pack')}<span id="hb">0</span><small id="hbt"></small></button>
    <button class="pill" data-act="gomis" title="Francs (monnaie virtuelle)">${COIN}<span id="hf">0</span></button>
    <a class="ibtn acct" href="#compte" id="hacct" aria-label="Mon compte">${ico('user')}</a>
    <button class="ibtn" data-act="snd" aria-label="Activer ou couper le son" id="hs"></button>
  </div></header><div id="moreslot"></div>
  <main id="view"></main>
  <footer class="foot"><p><b style="color:var(--mut)">Bourgade · toutes les communes de France en cartes · catalogue intégral du Code officiel géographique 2026.</b> ${fmt(D.N)} communes : ${fmt(D.meta.cog_communes || 0)} de métropole et des DROM, ${fmt(D.meta.com_communes || 0)} des collectivités d'outre-mer. Populations légales : INSEE. Photographies : Wikimedia Commons, auteur et licence sur chaque carte.</p><p>Les Francs sont une monnaie virtuelle sans valeur réelle : ni achat, ni retrait, ni conversion en euros, ni cryptomonnaie, ni NFT.</p></footer>
  <nav class="tabs" aria-label="Navigation">${NAV.map(n => `<a href="#${n.k}" data-nav="${n.k}" class="main">${ico(n.i)}${n.n}<span class="dotn hid" data-dot="${n.k}"></span></a>`).join('')}<button data-act="more">${ico('more')}Plus</button></nav>`;
}
function moreMenu(show) {
  const slot = $('#moreslot'); if (!slot) return;
  if (!show || slot.innerHTML) { slot.innerHTML = ''; return; }
  const L = MORE.concat(Online.on && Online.me && Online.me.role === 'admin' ? [{k:'stats', n:'Statistiques', i:'odds'}] : []);
  slot.innerHTML = `<div class="moremenu" role="menu">${L.map(m => `<a href="#${m.k}" role="menuitem"><span class="row" style="gap:10px">${ico(m.i)}${m.n}</span>${m.ph ? `<span class="tag">${m.ph === '∞' ? 'À venir' : 'Phase ' + m.ph}</span>` : m.t ? `<span class="tag g">${m.t}</span>` : ''}</a>`).join('')}</div>`;
}
function updHeader() {
  tick(); const hb = $('#hb'); if (!hb) return;
  const n = packsAvail(), lv = lvOf(S.xp);
  hb.textContent = fmt(n); $('#hf').textContent = fmt(S.francs);
  $('#hbt').textContent = S.free < CFG.freeMax ? '· +1 dans ' + hm(nextIn()) : '';
  hb.closest('.pill').classList.toggle('has', n > 0);
  $('#hlv').textContent = lv.L; $('#hxp').style.width = Math.round(lv.p * 100) + '%';
  $('#hs').innerHTML = ico(PREF.sound ? 'sndon' : 'sndoff');
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === cur));
  const dots = {accueil:dailyState().can ? '1' : '', missions:String((S.mis.list.filter(m => m.prog >= m.goal).length + achReady()) || ''), amis:Online.on && Online.tradesIn ? String(Online.tradesIn) : ''};
  const ac = $('#hacct'); if (ac) { ac.classList.toggle('on', Online.on); ac.setAttribute('aria-label', Online.on ? 'Mon compte : ' + Online.me.pseudo : 'Partie invitée : créer un compte ou se connecter'); ac.title = Online.on ? Online.me.pseudo : 'Partie invitée'; }
  $$('[data-dot]').forEach(el => { const v = dots[el.dataset.dot] || ''; el.textContent = v === '1' && el.dataset.dot === 'accueil' ? '!' : v; el.classList.toggle('hid', !v); });
}
function toast(msg) {
  const box = $('#toasts'), t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; box.appendChild(t);
  while (box.children.length > 2) box.firstChild.remove();   // deux messages à la fois au plus
  setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, 3000);
}
function modal(html, narrow) {
  closeModal(); const m = document.createElement('div'); m.id = 'modal';
  m.innerHTML = `<div class="mbox ${narrow ? 'narrow' : ''}" role="dialog" aria-modal="true"><button class="ibtn mclose" data-act="close" aria-label="Fermer">${ico('x')}</button>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m); const b = m.querySelector('.mbox'); b.tabIndex = -1; b.focus(); return m;
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
function confirmBox(title, text, okLabel, fn) {
  const m = modal(`<h2 class="h2" style="font-size:28px;margin-right:40px">${esc(title)}</h2><p class="lead">${text}</p><div class="row" style="margin-top:18px"><button class="btn gold" id="cok">${esc(okLabel)}</button><button class="btn dark" data-act="close">Annuler</button></div>`, true);
  m.querySelector('#cok').addEventListener('click', () => { closeModal(); fn(); });
}
function render() {
  const v = $('#view'); if (!v) return;
  VIEWS.forEach(x => x.destroy()); VIEWS = [];
  v.innerHTML = `<section class="view">${(ROUTES[cur] || vHome)()}</section>`;
  needShards($$('[data-art]', v).map(el => +el.dataset.art));
  const b = BINDS[cur]; if (b) b();
  updHeader();
}
function route() {
  let h = (location.hash || '').slice(1);
  if (/^ami=/i.test(h)) { FRD.pend = decodeURIComponent(h.slice(4)).toUpperCase().slice(0, 12); FRD.tab = 'amis'; history.replaceState(null, '', '#amis'); h = 'amis'; if (!Online.on) { FRD.acc = 'up'; h = 'compte'; history.replaceState(null, '', '#compte'); toast('Crée ton compte (ou connecte-toi) pour ajouter cet ami.'); } } cur = ROUTES[h] && (h !== 'admin' || ADMIN) ? h : 'accueil';
  moreMenu(false); closeModal(); render(); window.scrollTo({top:0, behavior:'instant'});
}
const freeBar = () => {
  const pk = Math.min(12, CFG.freeMax), on = Math.round(S.free / CFG.freeMax * pk);
  return `<div class="freebar"><div class="pk" aria-hidden="true">${Array.from({length:pk}, (_, k) => `<i class="${k < on ? '' : 'off'}"></i>`).join('')}</div><div><b>${fmt(S.free)}/${fmt(CFG.freeMax)} boosters gratuits</b>${S.bonus ? ` <span class="tag g">+${fmt(S.bonus)} en réserve</span>` : ''}<div class="note">${S.free < CFG.freeMax ? `Un booster gratuit toutes les ${CFG.freeEveryH} h · prochain dans <span class="cd">${hm(nextIn())}</span>. Le stock couvre ${Math.round(CFG.freeMax * CFG.freeEveryH / 24)} jours : rien n'est perdu si tu ne viens pas.` : `Stock plein. Il se recharge d'un booster toutes les ${CFG.freeEveryH} h après utilisation.`}</div></div></div>`;
};
const dataBar = () => {
  const ph = (D.photoSum ? D.photoSum.avec_photo : 0) + PN.found, rest = Math.max(0, D.N - ph - PN.none), ge = D.geoSum ? D.geoSum.avec_contour : 0;
  return `<div class="databar"><div><b>${fmt(D.N)}</b><span>communes jouables</span></div><div><b>${fmt(ph)}</b><span>photographies trouvées${PN.mode === 'online' ? ' sur cet appareil' : ''}</span></div><div><b>${fmt(rest)}</b><span>communes restant à traiter</span></div><div><b>${fmt(ge)}</b><span>contours importés</span></div></div>`;
};

/* ---------- accueil ---------- */
function vHome() {
  const n = packsAvail(), z = zoneOf(zoneOf(BSEL).pending || zoneOf(BSEL).prestige ? {type:'nat'} : BSEL), d = dailyState(), lv = lvOf(S.xp), p = pct(OWNED, D.N);
  const first = !S.stats.opened && !OWNED;
  const last = []; for (const h of S.hist) { for (const c of h.c) { const i = D.byCode.get(c[0]); if (i !== undefined) last.push([i, c[1], c[2], c[3]]); if (last.length >= 12) break; } if (last.length >= 12) break; }
  // département le plus proche d'être complet
  let bestD = null; for (const dd in depOwn) { const left = D.depCount[dd] - depOwn[dd]; if (left > 0 && (!bestD || left / D.depCount[dd] < bestD.r)) bestD = {d:dd, left, r:left / D.depCount[dd]}; }
  const mis = S.mis.list.slice(0, 3);
  const rare = ['75056', '50353', '55189', '01290', '2A041', '98735', '13004', '84007', '06088', '64024', '29134', '17306'].map(c => D.byCode.get(c)).filter(x => x !== undefined && D.tier[x] >= 3).slice(0, 6);
  const DL = DAILY.map((r, k) => `<i class="${d.can ? (k < (d.n - 1) % 7 ? 'done' : k === (d.n - 1) % 7 ? 'today' : '') : (k < ((d.n - 1) % 7) + 1 ? 'done' : '')}"><b>J${k + 1}</b>${r.b ? ico('pack') + r.b : ''}${r.b && r.f ? '<br>' : ''}${r.f ? kfmt(r.f) + ' F' : ''}</i>`).join('');
  const rtxt = r => [r.b ? `${r.b} booster${r.b > 1 ? 's' : ''}` : '', r.f ? `${fmt(r.f)} F` : ''].filter(Boolean).join(' + ');
  return `<div class="home">
    <div class="htxt"><span class="tag g">Bourgade · toutes les communes de France en cartes</span>
      <h1>${first ? 'Ton premier booster t\'attend.' : 'Collectionne la France.'}</h1>
      <p class="lead">${first ? `Tu as <b style="color:var(--goldl)">${fmt(n)} boosters</b> offerts. Touche le booster, déchire-le, et découvre tes premières communes en vraies photos.` : 'Villages perchés, grandes villes, îles, outre-mer : chaque commune est une carte. Ouvre, découvre, complète tes départements.'}</p>
      <div class="row"><a class="btn ghost" href="#boosters">${ico('pack')}Choisir un booster</a><a class="btn ghost" href="#collection">${ico('album')}Ma collection</a></div>
    </div>
    <div class="hpack"><div class="packstage" style="--pc:${z.pc}">${packHTML(z)}</div>
      <button class="btn gold big" data-act="quick" ${n ? '' : 'disabled'}>${ico('pack')}${first ? 'Ouvrir mon premier booster' : 'Ouvrir un booster'}</button>
      <div class="meta" style="margin-top:10px"><b>${fmt(n)}</b> disponible${n > 1 ? 's' : ''}${S.free < CFG.freeMax ? ` · +1 dans <span class="cd">${hm(nextIn())}</span>` : ''}</div>
    </div>
  </div>
  ${pomTileHTML()}
  ${photoNote()}
  ${Online.on ? '' : `<div class="invite">${ico('swap')}<div><b>Joue avec tes amis</b><span>Crée un compte gratuit : collection gardée sur tous tes appareils, échanges et classement.</span></div><a class="btn gold sm" href="#compte">Créer un compte</a></div>`}
  <div class="dash">
    <div class="tile daily ${d.can ? 'can' : ''}"><h3>Récompense du jour</h3>
      ${d.can ? `<div class="big">Jour ${((d.n - 1) % 7) + 1}<small> · série de ${d.n} jour${d.n > 1 ? 's' : ''}</small></div><div class="days">${DL}</div><button class="btn gold" data-act="daily" style="width:100%">Récupérer ${rtxt(d.reward)}</button>${d.broke ? '<p class="note" style="margin-top:8px">Ta série a recommencé : reviens chaque jour pour la faire grimper.</p>' : ''}`
        : `<div class="big">${d.n} jour${d.n > 1 ? 's' : ''} 🔥<small> de série</small></div><div class="days">${DL}</div><p class="note">Reviens demain pour ${rtxt(d.next)}.</p>`}
    </div>
    <div class="tile"><h3>Niveau</h3><div class="big">Niveau ${lv.L}</div><div class="xpline"><i style="width:${Math.round(lv.p * 100)}%"></i></div>
      <p class="note">${fmt(lv.need - lv.x)} XP avant le niveau ${lv.L + 1} : <b style="color:var(--goldl)">${rtxt(lvReward(lv.L + 1))}</b>. Chaque carte rapporte de l'XP, deux fois plus si elle est nouvelle.</p></div>
    <div class="tile"><h3>Collection</h3><div class="prog"><div class="ring2" style="--p:${Math.max(p, OWNED ? 1 : 0)}"><b>${pcts(p)}</b></div><div><div class="big">${fmt(OWNED)}<small> / ${fmt(D.N)}</small></div><p class="note" style="margin-top:6px">${fmt(Object.keys(depOwn).filter(x => depOwn[x] >= D.depCount[x]).length)} département(s) complet(s) · ${fmt(S.stats.opened)} boosters ouverts</p></div></div>
      ${bestD ? `<div class="goal"><div class="gt"><b>${esc(D.depN[bestD.d])}</b><span>plus que ${fmt(bestD.left)} commune${bestD.left > 1 ? 's' : ''} pour le compléter</span><div class="bar"><i style="width:${pct(depOwn[bestD.d], D.depCount[bestD.d])}%"></i></div></div><button class="btn dark sm" data-act="openzone" data-dep="${bestD.d}">Booster</button></div>` : ''}</div>
  </div>
  <div class="dash2">${eventHTML(true)}${homeTileHTML()}</div>
  ${mis.length ? `<div class="sec"><div class="sechead"><h2 class="h2">Objectifs du jour</h2><a class="btn dark sm" href="#missions">Toutes les missions</a></div>
    <div class="grid2">${mis.map(m => `<div class="goal" style="margin:0"><div class="gt"><b>${esc(m.t)}</b><span>${m.prog}/${m.goal}</span><div class="bar"><i style="width:${pct(m.prog, m.goal)}%"></i></div></div>${m.prog >= m.goal ? `<button class="btn gold sm" data-act="mclaim" data-id="${m.id}">Récupérer</button>` : `<span class="rw">${m.rew.b ? '+' + m.rew.b + ' booster' : '+' + m.rew.f + ' F'}</span>`}</div>`).join('')}</div></div>` : ''}
  ${last.length ? `<div class="sec"><div class="sechead"><h2 class="h2">Mes dernières cartes</h2><a class="btn dark sm" href="#collection">Ma collection</a></div>
    <div class="hscroll">${last.map(([i, f, s, nw]) => `<div class="cslot" style="width:168px;flex:none">${nw ? '<span class="cnt">NEW</span>' : ''}${cardHTML(i, {f, serial:s, size:'sm'})}<span class="cap">${esc(D.depN[depOf(i)])}</span></div>`).join('')}</div></div>` : ''}
  ${rare.length ? `<div class="sec"><div class="sechead"><div><h2 class="h2">Les plus convoitées</h2><p class="lead" style="margin:6px 0 0">Légendaires et Mythiques : ${pcts(CFG.rarity[4])} et ${pcts(CFG.rarity[5])} par carte. Une Légendaire au moins tous les ${CFG.pity} boosters.</p></div><a class="btn dark sm" href="#probabilites">${ico('odds')}Probabilités</a></div>
    <div class="showcase">${rare.map(i => `<div class="cslot">${cardHTML(i, {f:has(i) ? Math.max(0, bestFin(i)) : 0, size:'sm', missing:!has(i)})}<span class="cap">${has(i) ? 'Dans ta collection' : 'À trouver'}</span></div>`).join('')}</div></div>` : ''}`;
}
function photoNote() {
  const inClaude = !!window.claude || /claude/.test(location.hostname);
  if (PN.mode === 'blocked' && inClaude) return `<div class="banner warn" style="margin:14px 0 0">${ico('info')}<span><b>Pas de photos dans l'app Claude :</b> elle bloque les images des autres sites. Ouvre le jeu sur <a href="https://vmlrobin-stack.github.io/francedex/" target="_blank" rel="noopener">vmlrobin-stack.github.io/francedex</a> pour voir les vraies photos.</span></div>`;
  if (PN.mode === 'blocked' && !(D.photoSum && D.photoSum.avec_photo)) return `<div class="banner warn" style="margin:14px 0 0">${ico('info')}<span><b>Photos indisponibles :</b> ce navigateur n'arrive pas à joindre Wikimedia (${esc(PN.err)}). Vérifie ta connexion puis recharge la page.</span></div>`;
  return '';
}
/* ---------- boosters ---------- */
let BSEL = {type:'nat', reg:'84', dep:'17', thm:'patrimoine'};
function packArt(z) {
  const dots = D.deps.filter(d => DEPXY[d]).map(d => { const [x, y] = pF(...DEPXY[d]); let on = false; if (z.type === 'nat') on = true; else if (z.type === 'dep') on = d === z.sel.dep; else if (z.type === 'reg') on = D.depReg[d] === z.sel.reg; else on = !z.pending && D.depList[d].some(i => z.has(i)); return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${on ? 22 : 10}" fill="${on ? '#fff3c8' : 'rgba(255,255,255,.3)'}"${on ? ' filter="url(#glow)"' : ''}/>`; }).join('');
  return `<svg class="pmap" viewBox="-20 -20 ${MAPW + 40} ${MAPH + 40}" aria-hidden="true"><path d="${FRPATH}" fill="rgba(255,255,255,.13)" stroke="rgba(255,240,200,.9)" stroke-width="9" stroke-linejoin="round"/>${dots}</svg>`;
}
function packHTML(z, open) {
  return `<div class="pack ${open ? '' : 'idle'}" style="--pc:${z.pc}" role="button" tabindex="0" aria-label="Booster ${esc(z.name)}, ${CFG.perPack} cartes">`
    + `<div class="pb"><div class="pin"><div class="plogo">${EMBLEM}BOURGADE</div>${packArt(z)}<h3>${esc(z.name)}</h3><small>${esc(z.sub)}</small></div><div class="crimp"></div><div class="holo"></div><div class="gloss"></div></div>`
    + `<div class="pt"><span>DÉCHIRER</span></div><div class="p5"><div><b>${CFG.perPack}</b>cartes</div></div>${open ? '<div class="tear"></div><div class="gl"></div><div class="finger"></div>' : ''}</div>`;
}
function vBoosters() {
  const z = zoneOf(BSEL), miss = z.pending ? 0 : z.idx.length - countOwned(z.idx);
  const types = [['nat', 'National'], ['reg', 'Régional'], ['dep', 'Départemental'], ['thm', 'Thématique']];
  const n = packsAvail();
  return `<div class="bwrap"><div class="packstage" style="--pc:${z.pc}">${packHTML(z)}</div>
   <div><h2 class="h2">Boosters</h2><p class="lead">${CFG.perPack} cartes par booster, tirées dans tout le catalogue de la zone. Les ${CFG.guarantee} dernières sont garanties nouvelles tant qu'il te manque des communes de la zone.</p>
    <div class="seg" style="margin:16px 0 12px" role="tablist">${types.map(([k, nm]) => `<button class="chip ${BSEL.type === k ? 'on' : ''}" data-act="btype" data-v="${k}" role="tab" aria-selected="${BSEL.type === k}">${nm}</button>`).join('')}</div>
    ${BSEL.type === 'reg' ? `<select class="in" id="bsreg" aria-label="Région">${D.regs.map(r => `<option value="${r}" ${r === BSEL.reg ? 'selected' : ''}>${esc(D.regN[r])} (${fmt(D.regList[r].length)})</option>`).join('')}</select>` : ''}
    ${BSEL.type === 'dep' ? `<select class="in" id="bsdep" aria-label="Département">${D.deps.map(d => `<option value="${d}" ${d === BSEL.dep ? 'selected' : ''}>${d} · ${esc(D.depN[d])} (${fmt(D.depCount[d])})</option>`).join('')}</select>` : ''}
    ${BSEL.type === 'thm' ? `<div class="seg">${THEMES.map(t => `<button class="chip ${BSEL.thm === t.k ? 'on' : ''}" style="--c:${t.col}" data-act="bthm" data-v="${t.k}">${t.n}${t.pending ? ' · bientôt' : ''}</button>`).join('')}</div>` : ''}
    ${z.pending ? `<div class="banner warn" style="margin-top:12px">${ico('info')}<span>${esc(THEMES.find(t => t.k === BSEL.thm).d)}. Ce booster s'activera dès que la liste officielle sera importée ; il n'est pas encore ouvrable.</span></div>` : ''}
    <div class="panel orn" style="margin-top:14px">${freeBar()}
      <div class="row" style="margin-top:16px">
        ${z.prestige ? `<button class="btn gold" data-act="buy" ${S.francs >= z.price ? '' : 'disabled'}>${COIN}Acheter et ouvrir · ${fmt(z.price)} F</button>` : `<button class="btn gold" data-act="open" data-n="1" ${n && !z.pending ? '' : 'disabled'}>${ico('pack')}Ouvrir</button>
        <button class="btn ghost" data-act="open" data-n="10" ${n >= 10 && !z.pending ? '' : 'disabled'}>Ouvrir ×10</button>
        <button class="btn dark" data-act="buy" ${S.francs >= z.price && !z.pending ? '' : 'disabled'}>${COIN}${fmt(z.price)} F</button>`}
      </div>
      ${z.prestige ? `<div class="banner" style="margin-top:12px">${ico('star')}<span><b>Booster de prestige.</b> ${esc(z.name)} ne compte que des communes Épiques ou mieux : chaque carte vaut en moyenne ${fmt(z.ev)} F, contre ${fmt(EV_NAT())} F dans un booster normal. Il s'achète donc au prix de son contenu et les boosters gratuits ne s'y appliquent pas.</span></div>` : ''}
      <p class="note" style="margin:10px 0 0">Tu as ${fmt(S.francs)} F. Les Francs se gagnent en recyclant des doublons, avec les missions et les albums complétés.</p></div>
    <div class="panel" style="margin-top:14px"><div class="row" style="justify-content:space-between"><b>${esc(z.name)} · ${fmt(z.idx.length)} communes${z.pending ? '' : ` · ${fmt(miss)} manquantes`}</b><a href="#probabilites" class="note">Toutes les probabilités</a></div>
      <p class="note" style="margin:6px 0 0">Légendaire ou Mythique garantie au plus tard dans <b style="color:var(--goldl)">${fmt(Math.max(1, CFG.pity - (S.pity || 0)))} booster${CFG.pity - (S.pity || 0) > 1 ? 's' : ''}</b> (compteur : ${fmt(S.pity || 0)}/${CFG.pity}).</p>
      <div class="odds" style="margin-top:10px">${RAR.map((r, t) => `<div class="o" style="--c:${r.c}"><b>${r.n}</b><div class="bar"><i style="width:${Math.max(1, z.oddsPct[t] / Math.max(...z.oddsPct, 1) * 100)}%"></i></div><span>${z.oddsPct[t].toLocaleString('fr-FR', {maximumFractionDigits:z.oddsPct[t] < 1 ? 2 : 1})} %</span></div>`).join('')}</div>
      <p class="note" style="margin:12px 0 0">${z.byTier.map((L, t) => L.length ? `${fmt(L.length)} ${RAR[t].n.toLowerCase()}` : '').filter(Boolean).join(' · ')}. ${z.type === 'dep' ? 'Un booster départemental ne contient que des communes de ce département. ' : ''}${z.oddsPct.some((p, t) => !z.byTier[t].length) ? 'Les raretés absentes de la zone sont retirées et les autres chances recalculées.' : ''}</p></div>
    <p class="note">${S.online ? 'Partie en ligne : chaque tirage est fait et enregistré par le serveur avant l\'animation.' : 'Partie invitée : tirages faits dans ton navigateur (générateur cryptographique) et enregistrés avant l\'animation. Avec un compte, ils sont faits par le serveur.'}</p>
   </div></div>`;
}
const countOwned = idx => { let h = 0; for (const i of idx) if (has(i)) h++; return h; };
function levelBox() {
  const lv = lvOf(S.xp), rt = r => [r.b ? `${r.b} booster${r.b > 1 ? 's' : ''}` : '', r.f ? `${fmt(r.f)} F` : ''].filter(Boolean).join(' + ');
  const next = [1, 2, 3, 4, 5].map(k => lv.L + k);
  modal(`<h2 class="h2" style="margin-right:40px">Niveau ${lv.L}</h2><div class="xpline" style="margin:14px 0 6px"><i style="width:${Math.round(lv.p * 100)}%"></i></div><p class="note" style="margin:0 0 14px">${fmt(lv.x)} / ${fmt(lv.need)} XP · encore ${fmt(lv.need - lv.x)} XP</p>
    <h3 class="h3" style="margin:6px 0 8px">Prochains niveaux</h3>${next.map(L => `<div class="goal" style="margin-top:8px"><div class="gt"><b>Niveau ${L}</b><span>${fmt(lvNeed(L - 1))} XP depuis le précédent</span></div><span class="rw">${rt(lvReward(L))}</span></div>`).join('')}
    <h3 class="h3" style="margin:18px 0 8px">Gagner de l'XP</h3><p class="note" style="margin:0">Chaque carte rapporte ${XPT.map((x, t) => `${x} XP en ${RAR[t].n}`).join(', ')} ; le double si la commune est nouvelle, plus un bonus de finition (${XPF.slice(1).map((x, f) => `${FIN[f + 1].n} +${x}`).join(', ')}).</p>`, true);
}
function claudeLauncher() {
  if (!(window.claude || /claude/.test(location.hostname))) return;
  try { if (sessionStorage.getItem('fdx.ici')) return; } catch (e) {}
  const d = document.createElement('div'); d.id = 'launch';
  d.innerHTML = `<div class="lin">${EMBLEM}<h1>Bourgade</h1><p style="color:var(--goldl);font-weight:700">Toutes les communes de France en cartes</p><p>Le jeu complet, avec les vraies photos des ${fmt(D.N)} communes, se joue sur le site. Dans l'app Claude, les photos sont bloquées.</p>
    <a class="btn gold big" href="https://vmlrobin-stack.github.io/francedex/" target="_blank" rel="noopener">Ouvrir le jeu avec les photos</a>
    <button class="btn ghost" data-l="ici">Jouer ici, sans photos</button>
    <p class="note">Sur iPhone : une fois sur le site, touche Partager puis « Sur l'écran d'accueil » pour l'avoir comme une appli. La progression du site et celle de l'app Claude sont séparées.</p></div>`;
  document.body.appendChild(d);
  d.querySelector('[data-l="ici"]').onclick = () => { try { sessionStorage.setItem('fdx.ici', '1'); } catch (e) {} d.remove(); };
}
function bindHome() { if (zoneOf(BSEL).prestige) BSEL.type = 'nat'; bindHomePick('hp', i => confirmBox('Choisir ta commune ?', `${esc(D.nom[i])} (${esc(D.depN[depOf(i)])}) deviendra ta commune${has(i) ? '' : ' et sa carte rejoindra ton album'}. Tu pourras en changer dans 30 jours.`, 'C\'est ma commune', () => chooseHome(i)));
  const p = $('.hpack .pack'); if (p) p.addEventListener('click', () => { if (zoneOf(BSEL).pending) BSEL.type = 'nat'; if (packsAvail()) doOpen(1, 'free'); else toast('Plus de booster pour l\'instant : prochain dans ' + hm(nextIn())); }); }
function bindBoosters() {
  const r = $('#bsreg'); if (r) r.addEventListener('change', () => { BSEL.reg = r.value; render(); });
  const d = $('#bsdep'); if (d) d.addEventListener('change', () => { BSEL.dep = d.value; render(); });
  const p = $('.packstage .pack'); if (p) p.addEventListener('click', () => { if (!zoneOf(BSEL).prestige) return doOpen(1, 'free'); const b = $('[data-act="buy"]'); if (b && !b.disabled) b.click(); else toast(`Booster de prestige : il s'achète ${fmt(zoneOf(BSEL).price)} F.`); });
}
async function doOpen(n, pay) {
  if (Online.busy) return;
  if (PREF.sound) SND.ok();
  const a0 = achReady(), res = await Backend.openPacks(BSEL, n, pay);
  if (res.err) { toast(res.err); return; }
  track('booster', n); updHeader(); res.prog.ach = achReady() - a0; showOpening(res.packs, res.z, res.prog);
}

/* ---------- ouverture ---------- */
function showOpening(packs, z, prog) {
  closeModal(); moreMenu(false);
  const items = packs.flat(), multi = packs.length > 1, SP = PREF.fast ? .5 : 1;
  const order = items.slice().sort((a, b) => (D.tier[a.i] * 10 + a.f) - (D.tier[b.i] * 10 + b.f));
  needShards(items.map(x => x.i));
  items.forEach(x => { if (PHOTO_BLOCKED.v) return; const src = artSrc(x.i, multi ? 400 : 500); if (src) { const im = new Image(); im.src = src; } });
  const op = document.createElement('div'); op.id = 'op'; op.style.setProperty('--zc', z.pc); op.style.setProperty('--fx', '#fff3c8');
  op.innerHTML = `<div class="rays"></div><div class="vig"></div><div class="dim"></div><canvas></canvas><div class="flash"></div>
    <div class="opbar"><span class="optitle">${esc(z.name)} · ${multi ? packs.length + ' boosters · ' + items.length + ' cartes' : esc(z.sub)}</span><button class="ibtn" data-op="mute" aria-label="Son">${ico(PREF.sound ? 'sndon' : 'sndoff')}</button><button class="btn dark sm" data-op="skip">Tout révéler</button></div>
    <div class="stage"><div class="packwrap">${packHTML(z, true)}</div></div>
    <div class="hint pulse">Glisse le long du haut pour <b>déchirer</b> · ou touche le booster</div>`;
  document.body.appendChild(op); document.body.style.overflow = 'hidden'; BG.stop && BG.stop();
  FX.attach($('canvas', op));
  const stage = $('.stage', op), wrap = $('.packwrap', op), pack = $('.pack', op), top = $('.pt', pack), line = $('.tear', pack), hint = $('.hint', op),
        rays = $('.rays', op), flash = $('.flash', op), dim = $('.dim', op);
  let phase = 'pack', idx = 0, els = [], lockT = 0, timers = [], deck = null, info = null, tray = null, drag = null;
  const later = (fn, ms) => { const t = setTimeout(fn, ms * SP); timers.push(t); return t; };
  const buzz = p => { try { if (PREF.sound && navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const ctr = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const doFlash = col => { flash.style.setProperty('--fx', col); flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); };
  const setHint = (t, pulse) => { hint.innerHTML = t; hint.classList.toggle('pulse', !!pulse); };
  SND.init && SND.init();

  /* --- 1. le booster : glisser pour déchirer, ou toucher --- */
  pack.addEventListener('pointerdown', e => { if (phase !== 'pack') return; e.preventDefault(); drag = {x:e.clientX, y:e.clientY, t:now(), max:0}; try { pack.setPointerCapture(e.pointerId); } catch (_) {} $('.finger', pack) && $('.finger', pack).remove(); });
  pack.addEventListener('pointermove', e => {
    if (phase !== 'pack') return; const r = pack.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    pack.style.setProperty('--ry', ((px - .5) * 20).toFixed(1) + 'deg'); pack.style.setProperty('--rx', ((.5 - py) * 12).toFixed(1) + 'deg'); pack.style.setProperty('--mx', (px * 100).toFixed(0) + '%'); pack.style.setProperty('--my', (py * 100).toFixed(0) + '%');
    if (!drag) return; const dx = e.clientX - drag.x, p = Math.min(1, Math.abs(dx) / (r.width * .7)); drag.max = Math.max(drag.max, p);
    line.classList.toggle('r', dx < 0); line.style.width = (p * 100) + '%'; top.style.transform = `translateY(${-p * 5}px) rotate(${(dx < 0 ? 1 : -1) * p * 4}deg)`;
    if (p > .15 && Math.random() < .3) { const [x] = ctr(pack); FX.burst(x + (dx < 0 ? .5 - p : p - .5) * r.width, r.top + r.height * .14, ['#fff3c8', '#ffffff'], 3, {sp:3, size:2}); }
    if (p >= 1) tear();
  });
  pack.addEventListener('pointerup', () => { if (phase !== 'pack' || !drag) return; drag = null; autoTear(); });
  pack.addEventListener('pointercancel', () => { drag = null; });
  function autoTear() { if (phase !== 'pack') return; phase = 'auto'; line.style.transition = 'width .32s ease-in'; line.style.width = '100%'; SND.whoosh && SND.whoosh(); setTimeout(() => { phase = 'pack'; tear(); }, 320); }
  function tear() {
    if (phase !== 'pack') return; phase = 'torn'; setHint('');
    SND.rip(); buzz(35); top.style.transform = ''; pack.classList.add('torn'); line.style.opacity = '0';
    op.style.setProperty('--fx', '#fff3c8'); rays.classList.add('on');
    const r = pack.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height * .13, ['#fff3c8', '#f2c66d', '#ffffff'], 90, {up:true, sp:10, size:3});
    later(() => { pack.classList.add('shk'); buzz(20); }, 200);
    later(() => { if (multi) { pack.classList.add('gone'); later(() => summary(true), 380); } else buildDeck(); }, 480);
  }
  /* --- 2. la pile de cartes sort du booster --- */
  function buildDeck() {
    deck = document.createElement('div'); deck.className = 'deck';
    deck.innerHTML = order.map((it, k) => cardHTML(it.i, {f:it.f, serial:it.s, flip:true, cls:'rise', mid:multi})).join('');
    stage.appendChild(deck); els = [...deck.children];
    els.forEach((el, k) => { el.style.zIndex = String(20 - k); el.style.animationDelay = (k * 50 * SP) + 'ms'; el.style.transform = `translate(${k * 3}px,${k * -3}px) rotate(${(k % 2 ? 1.2 : -1.2) * k}deg)`; });
    info = document.createElement('div'); info.className = 'reveal'; op.appendChild(info);
    tray = document.createElement('div'); tray.className = 'tray'; tray.innerHTML = order.map(() => '<i></i>').join(''); op.appendChild(tray);
    pack.classList.add('gone'); SND.whoosh && SND.whoosh(); rays.classList.remove('on');
    later(() => { phase = 'reveal'; arm(0); }, 560);
  }
  function arm(k) {
    idx = k; const it = order[k], el = els[k], t = D.tier[it.i], col = RAR[t].c;
    el.style.transform = 'none'; el.classList.remove('rise'); op.style.setProperty('--fx', col);
    lockT = now() + 200;
    if (t >= 2) el.classList.add('pre');
    if (t === 3) el.classList.add('shake');
    if (t >= 4) { el.classList.add('shake2'); dim.classList.add('on'); rays.classList.add('on', 'big'); SND.heart && SND.heart(); buzz([30, 80, 30]); lockT = now() + 700; later(() => SND.heart && SND.heart(), 480); }
    setHint(k === 0 ? 'Touche la carte pour la <b>révéler</b>' : t >= 4 ? '<b>Quelque chose d\'exceptionnel…</b>' : t >= 3 ? 'Ça brille…' : 'Touche pour révéler', true);
  }
  function fxFor(it, el) {
    const [x, y] = ctr(el), t = D.tier[it.i], col = RAR[t].c; SND.reveal(t);
    FX.burst(x, y, [col, '#ffffff', col], [14, 26, 46, 80, 140, 180][t], {sp:5 + t * 1.6, size:2.4 + t * .5});
    if (t >= 2) { rays.classList.add('on'); }
    if (t >= 3) { FX.ring(x, y, col); doFlash(col); buzz(40); }
    if (t >= 4) {
      FX.ring(x, y, '#fff3c8', 16); later(() => FX.burst(x, y, ['#fff3c8', '#f2c66d', col], 110, {sp:12, g:.05}), 160);
      const b = document.createElement('div'); b.className = 'bigword' + (t === 4 ? ' l' : ''); b.textContent = t === 5 ? 'MYTHIQUE' : 'LÉGENDAIRE'; op.appendChild(b); later(() => b.remove(), 2400);
      buzz([60, 40, 120]); SND.fanfare && later(() => SND.fanfare(), 250);
    }
    if (t === 5) {
      doFlash('#ffffff'); SND.mythic && SND.mythic();
      const rb = ['#ff5fa8', '#ffb547', '#fff27a', '#5cffc8', '#5cb6ff', '#b46cff'];
      FX.burst(x, y, rb, 240, {type:'confetti', sp:13, size:5, g:.12}); later(() => FX.burst(innerWidth / 2, -20, rb, 180, {type:'confetti', sp:4, size:5, g:.1}), 380); FX.ring(x, y, '#ffffff', 20);
    }
    if (it.f >= 1) later(() => FX.burst(x, y, ['#ffffff', '#cfe8ff', '#ffe6fa'], 20 + it.f * 14, {sp:4, size:1.8, g:0}), 260);
  }
  function reveal() {
    const it = order[idx], el = els[idx], c = C(it.i), t = c.tier;
    phase = 'shown'; lockT = now() + 320;
    el.classList.remove('flip', 'pre', 'shake', 'shake2'); el.classList.add('shown'); dim.classList.remove('on'); rays.classList.remove('big');
    SND.flip(); setHint('');
    later(() => {
      fxFor(it, el);
      tray.children[idx].style.setProperty('--c', RAR[t].c); tray.children[idx].classList.add('on');
      info.style.setProperty('--rc', RAR[t].c);
      info.innerHTML = `<div class="rl">${GEM.replace('style="fill:var(--rc)"', `style="fill:${RAR[t].c}"`).replace('<svg ', '<svg width="16" height="16" ')}${RAR[t].n}${it.f ? ' · ' + esc(FIN[it.f].n) : ''}${it.s ? ' · n° ' + serialTxt(it.f, it.s) : ''}</div><br>${it.isNew ? '<span class="bdg new">NOUVELLE COMMUNE !</span>' : `<span class="bdg dup">Doublon · ${copies(it.i)} exemplaires</span>`}${it.pity ? '<br><span class="bdg dup">Légendaire garantie</span>' : ''}<span class="xpf">+${it.xp || 0} XP</span>`;
      setHint(idx < order.length - 1 ? `Touche ou glisse pour continuer · ${idx + 1}/${order.length}` : 'Touche pour voir le récapitulatif');
    }, 200);
  }
  function next(dir) {
    const el = els[idx]; const d = dir || (idx % 2 ? 1 : -1);
    el.style.setProperty('--ax', (d * 120) + 'vw'); el.style.setProperty('--ar', (d * 24) + 'deg'); el.classList.remove('shown'); el.classList.add('away');
    SND.whoosh && SND.whoosh(); info.innerHTML = ''; rays.classList.remove('on'); $$('.bigword', op).forEach(x => x.remove());
    if (idx + 1 < order.length) { phase = 'reveal'; later(() => arm(idx + 1), 90); } else { phase = 'sum'; later(() => summary(false), 300); }
  }
  /* --- 3. récapitulatif --- */
  function summary(animated) {
    timers.forEach(clearTimeout); timers = []; phase = 'sum';
    [deck, info, tray, wrap].forEach(x => x && x.remove()); $$('.bigword', op).forEach(x => x.remove()); hint.remove();
    rays.classList.remove('on', 'big'); dim.classList.remove('on');
    const nNew = items.filter(x => x.isNew).length, tv = items.reduce((a, x) => a + val(x.i, x.f), 0), best = order[order.length - 1];
    op.style.setProperty('--fx', RAR[D.tier[best.i]].c);
    const show = multi ? items.slice().sort((a, b) => (b.isNew - a.isNew) || (D.tier[b.i] - D.tier[a.i]) || (b.f - a.f)) : order.slice().reverse();
    const box = document.createElement('div'); box.className = 'sum' + (multi ? ' multi' : '');
    const P = prog || {xp:0, lv0:lvOf(S.xp), lv1:lvOf(S.xp), ups:[]};
    box.innerHTML = `<h2>${nNew ? `${nNew} nouvelle${nNew > 1 ? 's' : ''} commune${nNew > 1 ? 's' : ''} !` : 'Booster ouvert'}</h2>
      <p class="sline">${esc(z.name)} · ${items.length} cartes · cote ${fmt(tv)} F · album ${fmt(OWNED)}/${fmt(D.N)}</p>
      <div class="sgrid">${show.map((x, k) => `<div class="cslot" style="animation-delay:${Math.min(k, 30) * 45}ms">${x.isNew ? '<span class="cnt">NEW</span>' : ''}${cardHTML(x.i, {f:x.f, serial:x.s, size:'sm', flip:animated})}<span class="cap"><span style="color:${RAR[D.tier[x.i]].c}">${RAR[D.tier[x.i]].n}</span>${x.f ? ' · ' + FIN[x.f].s : ''}</span></div>`).join('')}</div>
      <div class="xpbox"><div class="xr">Niveau ${P.lv1.L}<span>+${fmt(P.xp)} XP</span></div><div class="xpbar"><i style="width:${Math.round(P.lv0.p * 100)}%"></i></div><p class="note" style="margin:8px 0 0">${fmt(P.lv1.need - P.lv1.x)} XP avant le niveau ${P.lv1.L + 1}</p></div>
      <div class="lvslot"></div>${P.ach > 0 ? `<div class="lvup" style="animation-delay:.6s"><b>${P.ach > 1 ? P.ach + ' succès débloqués' : 'Succès débloqué'} !</b><a href="#missions" data-op="mis" style="color:var(--goldl)">Récupérer la récompense dans Missions</a></div>` : ''}
      <div class="acts"><button class="btn gold" data-op="again" ${packsAvail() >= packs.length ? '' : 'disabled'}>${ico('pack')}Encore ! · ${fmt(packsAvail())} dispo</button><button class="btn ghost" data-op="col">Ma collection</button>${IN_CLAUDE() ? '' : `<button class="btn ghost" data-op="share">${ico('spark')}Partager ${esc(D.nom[best.i])}</button>`}<button class="btn dark" data-op="close">Terminer</button></div>`;
    op.appendChild(box);
    const bar = $('.xpbar i', box);
    setTimeout(() => { bar.style.width = (P.ups.length ? 100 : Math.round(P.lv1.p * 100)) + '%'; }, 250);
    if (P.ups.length) setTimeout(() => {
      bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = Math.round(P.lv1.p * 100) + '%';
      $('.lvslot', box).innerHTML = P.ups.map(u => `<div class="lvup"><b>Niveau ${u.L} atteint !</b>+${u.b} booster${u.b > 1 ? 's' : ''} et ${fmt(u.f)} F ajoutés</div>`).join('');
      SND.fanfare && SND.fanfare(); buzz([40, 60, 40]);
      const rb = ['#fff3c8', '#f2c66d', '#ffffff', '#ffb547']; FX.burst(innerWidth / 2, innerHeight * .25, rb, 160, {type:'confetti', sp:9, size:5, g:.12});
      updHeader(); $('[data-op="again"]', box).innerHTML = `${ico('pack')}Encore ! · ${fmt(packsAvail())} dispo`; $('[data-op="again"]', box).disabled = packsAvail() < packs.length;
    }, 1400);
    if (animated) {
      const cards = $$('.card', box);
      cards.forEach((el, k) => setTimeout(() => {
        el.classList.remove('flip'); if (k % 3 === 0) SND.flip(); const it = show[k], t = D.tier[it.i];
        if (t >= 3 || it.f >= 3) { const [x, y] = ctr(el); FX.burst(x, y, [RAR[t].c, '#fff'], 24 + t * 12, {sp:5}); if (t >= 4) { SND.reveal(t); doFlash(RAR[t].c); } }
      }, (PREF.fast ? 25 : 60) * k + 250));
      const top5 = show.find(x => D.tier[x.i] >= 4);
      if (top5) setTimeout(() => { const b = document.createElement('div'); b.className = 'bigword' + (D.tier[top5.i] === 4 ? ' l' : ''); b.textContent = D.tier[top5.i] === 5 ? 'MYTHIQUE' : 'LÉGENDAIRE'; op.appendChild(b); setTimeout(() => b.remove(), 2400); }, (PREF.fast ? 25 : 60) * show.length + 400);
    }
    if (TARGET_DONE) { const t = TARGET_DONE; TARGET_DONE = null; setTimeout(() => toast(t.already ? `Mission ciblée : tu as obtenu ${D.nom[t.i]} dans un booster, ta mission t'est rendue.` : `Mission ciblée réussie : ${D.nom[t.i]} rejoint ton album !`), 700); }
    updHeader();
  }
  function close(go) {
    timers.forEach(clearTimeout); window.removeEventListener('keydown', key); op.classList.add('out');
    setTimeout(() => { FX.detach(); op.remove(); document.body.style.overflow = ''; if (go) location.hash = go; render(); BG.start(); }, 260);
  }
  function advance(dir) { if (now() < lockT) return; if (phase === 'reveal') reveal(); else if (phase === 'shown') next(dir); }
  // gestes : toucher, glisser la carte révélée
  let sw = null;
  op.addEventListener('pointerdown', e => { if (phase === 'shown' || phase === 'reveal') sw = {x:e.clientX, y:e.clientY}; });
  op.addEventListener('pointerup', e => {
    if (!sw || $('#modal')) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (e.target.closest('[data-op]')) return;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) advance(dx > 0 ? 1 : -1); else advance();
  });
  op.addEventListener('click', e => {
    const b = e.target.closest('[data-op]');
    if (b) { const a = b.dataset.op;
      if (a === 'skip') { if (phase === 'sum') close(); else summary(true); }
      else if (a === 'close') close(); else if (a === 'col') close('#collection'); else if (a === 'mis') { e.preventDefault(); close('#missions'); }
      else if (a === 'again') { const n = packs.length; timers.forEach(clearTimeout); window.removeEventListener('keydown', key); FX.detach(); op.remove(); document.body.style.overflow = ''; doOpen(n, 'free'); }
      else if (a === 'share') { const B = order[order.length - 1]; shareCard(B.i, B.f, B.s); }
      else if (a === 'mute') { PREF.sound = !PREF.sound; savePref(); b.innerHTML = ico(PREF.sound ? 'sndon' : 'sndoff'); updHeader(); }
      return; }
    if (phase === 'sum') { const c = e.target.closest('.card[data-i]'); if (c) openDetail(+c.dataset.i, +c.dataset.f); }
  });
  function key(e) { if ($('#modal')) return; if (e.key === 'Escape') { if (phase === 'sum') close(); else summary(true); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (phase === 'pack') autoTear(); else if (phase !== 'sum') advance(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (phase !== 'pack' && phase !== 'sum') advance(e.key === 'ArrowRight' ? 1 : -1); } }
  window.addEventListener('keydown', key);
  if (PREF.autoskip || RM) summary(false);
}

/* ---------- détail d'une carte ---------- */
function openDetail(i, fShow) {
  const c = C(i), a = S.own[c.code] || [0, 0, 0, 0, 0, 0], n = copies(i), f = fShow >= 0 && a[fShow] ? fShow : Math.max(0, bestFin(i));
  const lim = S.lim.filter(x => x[0] === c.code), cost = CFG.craft[c.tier], p = photoOf(i), facts = factsOf(i);
  const dupes = a.reduce((s, k, ff) => s + (ff <= 2 ? k : 0), 0) - (bestFin(i) <= 2 && n ? 1 : 0);
  const recG = a.reduce((s, k, ff) => s + (ff <= 2 ? k * recv(i, ff) : 0), 0) - (bestFin(i) <= 2 && n ? recv(i, bestFin(i)) : 0);
  const T = S.mis.target;
  needShards([i]);
  modal(`<div class="detail"><div style="display:grid;gap:12px;justify-items:center">${cardHTML(i, {f, serial:(lim.find(x => x[1] === f) || [])[2], back:'info', missing:!n})}<button class="btn dark sm" data-act="flipd">${ico('flip')}Retourner la carte</button></div>
   <div><span class="mini" style="--c:${RAR[c.tier].c}">${RAR[c.tier].n} · ${esc(statusOf(i))}</span>
    <h2 class="h2" style="margin:8px 40px 6px 0">${esc(c.nom)}</h2>
    <ul class="facts">${facts.slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <dl class="kv"><dt>Code INSEE</dt><dd>${c.code}</dd><dt>Département</dt><dd>${esc(c.dep)} · ${esc(c.depN)}</dd><dt>Région</dt><dd>${esc(c.regN)}</dd><dt>Population</dt><dd>${c.pop >= 0 ? fmt(c.pop) + ' habitants' : 'non publiée'}</dd><dt>Cote</dt><dd>${fmt(val(i, f))} F (${FIN[f].n})</dd>${S.t0[c.code] ? `<dt>Obtenue le</dt><dd>${dfmt(S.t0[c.code])}</dd>` : ''}</dl>
    <h3 style="margin:20px 0 8px;font-size:22px">Mes exemplaires</h3>
    ${n ? `<div class="row">${a.map((k, ff) => k ? `<button class="mini" style="--c:${ff === f ? 'var(--gold)' : RAR[c.tier].c}" data-act="showf" data-i="${i}" data-f="${ff}">${FIN[ff].s} ×${k}</button>` : '').join('')}${lim.map(x => `<span class="mini" style="--c:#e8c46a">${FIN[x[1]].s} n° ${serialTxt(x[1], x[2])}</span>`).join('')}</div>
      <div class="row" style="margin-top:14px">
        <button class="btn dark sm" data-act="fav" data-i="${i}">${ico('star')}${S.fav[c.code] ? 'Retirer des favoris' : 'Favori'}</button>
        <button class="btn dark sm" data-act="vit" data-i="${i}" data-f="${f}">${ico('eye')}${S.vit.some(v => v[0] === c.code) ? 'Retirer de la vitrine' : 'Mettre en vitrine'}</button>
        ${Online.on && a[f] ? `<button class="btn dark sm" data-act="msell" data-i="${i}" data-f="${f}">${ico('market')}Vendre</button>` : ''}
        ${IN_CLAUDE() ? '' : `<button class="btn dark sm" data-act="share" data-i="${i}" data-f="${f}" data-s="${(lim.find(x => x[1] === f) || [])[2] || 0}">${ico('spark')}Partager</button>`}
        ${dupes > 0 ? `<button class="btn dark sm" data-act="rec1" data-i="${i}">${ico('recycle')}Recycler ${dupes} doublon${dupes > 1 ? 's' : ''} · +${fmt(recG)} F</button>` : ''}
      </div>`
    : `<p class="note" style="margin:0 0 12px">Tu ne possèdes pas encore cette commune.</p>
       <div class="row"><button class="btn gold sm" data-act="craft" data-i="${i}" ${S.francs >= cost ? '' : 'disabled'}>${ico('hammer')}Fabriquer · ${fmt(cost)} F</button>
       ${T && T.code === c.code ? `<span class="tag g">Mission ciblée en cours : ${T.prog}/${T.need}</span>` : `<button class="btn ghost sm" data-act="target" data-i="${i}" ${!T && S.mis.tokens > 0 ? '' : 'disabled'}>${ico('target')}Cibler · ${CFG.targetK[c.tier]} boosters du département</button>`}
       <button class="btn dark sm" data-act="openzone" data-dep="${c.dep}">Booster ${esc(c.depN)}</button></div>
       <p class="note">Tu as ${fmt(S.francs)} F · ${S.mis.tokens} mission${S.mis.tokens > 1 ? 's' : ''} ciblée${S.mis.tokens > 1 ? 's' : ''} disponible${S.mis.tokens > 1 ? 's' : ''}.</p>`}
    <p class="note" style="margin-top:18px">${p ? `Photo${p.src ? ' (' + ({p18:'image Wikidata', aer:'vue aérienne', pan:'vue panoramique', nig:'vue de nuit', wp:'article Wikipédia', cat:'catégorie Commons de la commune'}[p.src] || p.src) + ')' : ''} : ${esc(p.artist)} · ${esc(p.license)}${/^https:\/\//.test(p.page || '') ? '' : ''} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file.replace(/ /g, '_'))}" target="_blank" rel="noopener">source Wikimedia Commons</a>${/^https:\/\//.test(p.licenseUrl || '') ? ` · <a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener">licence</a>` : ''}.` : (aerialURL(i, 500) && !PHOTO_BLOCKED.v ? 'Vue aérienne de la commune : orthophotographie IGN (BD ORTHO), Licence Ouverte 2.0, centrée sur le centre de la commune. Aucune photographie libre de la commune n\'a été trouvée sur Wikimedia.' : 'Illustration générée à partir des données de la commune ; ce n\'est pas une photographie.')} Données : INSEE, COG 2026 et populations légales.</p>
   </div></div>`);
}

/* ---------- collection ---------- */
const COL = {tab:'album', q:'', reg:'', dep:'', rar:'', show:'all', sort:'no', thm:''};
function colList() {
  const q = norm(COL.q.trim()), out = [], th = COL.thm ? THEMES.find(t => t.k === COL.thm) : null;
  for (let i = 0; i < D.N; i++) {
    if (COL.rar !== '' && D.tier[i] !== +COL.rar) continue;
    if (th && !(D.flags[i] & th.f)) continue;
    const d = depOf(i);
    if (COL.dep && d !== COL.dep) continue;
    if (COL.reg && D.depReg[d] !== COL.reg) continue;
    if (COL.show !== 'all') { const h = has(i); if (COL.show === 'own' && !h) continue; if (COL.show === 'miss' && h) continue; if (COL.show === 'dup' && copies(i) < 2) continue; if (COL.show === 'fav' && !S.fav[D.code[i]]) continue; }
    if (q && !D.key[i].includes(q)) continue;
    out.push(i);
  }
  const s = COL.sort, coll = new Intl.Collator('fr');
  if (s === 'nom') out.sort((a, b) => coll.compare(D.nom[a], D.nom[b]));
  else if (s === 'pop') out.sort((a, b) => D.pop[b] - D.pop[a]);
  else if (s === 'rar') out.sort((a, b) => D.tier[b] - D.tier[a] || a - b);
  else if (s === 'date') out.sort((a, b) => (S.t0[D.code[b]] || 0) - (S.t0[D.code[a]] || 0));
  else if (s === 'val') out.sort((a, b) => (has(b) ? val(b, bestFin(b)) : -1) - (has(a) ? val(a, bestFin(a)) : -1));
  return out;
}
function vCollection() {
  if (!COL.init) { COL.init = 1; if (OWNED && COL.show === 'all') COL.show = 'own'; }   // un joueur voit d'abord ses cartes, pas 34 000 cases vides
  const p = pct(OWNED, D.N), tabs = [['album', 'Album'], ['albums', 'Albums et récompenses'], ['doublons', 'Doublons'], ['vitrine', 'Vitrine'], ['histo', 'Historique']];
  let body = '';
  if (COL.tab === 'album') {
    body = `<div class="filters f5" style="margin:22px 0 14px">
      <input class="in q" id="fq" type="search" placeholder="Rechercher parmi ${fmt(D.N)} communes (nom ou code INSEE)…" value="${esc(COL.q)}" aria-label="Recherche" autocomplete="off">
      <select class="in" id="freg" aria-label="Région"><option value="">Toutes les régions</option>${D.regs.map(r => `<option value="${r}" ${r === COL.reg ? 'selected' : ''}>${esc(D.regN[r])}</option>`).join('')}</select>
      <select class="in" id="fdep" aria-label="Département"><option value="">Tous les départements</option>${D.deps.filter(d => !COL.reg || D.depReg[d] === COL.reg).map(d => `<option value="${d}" ${d === COL.dep ? 'selected' : ''}>${d} · ${esc(D.depN[d])}</option>`).join('')}</select>
      <select class="in" id="fshow" aria-label="Affichage">${[['all', 'Toutes'], ['own', 'Possédées'], ['miss', 'Manquantes'], ['dup', 'Doublons'], ['fav', 'Favoris']].map(([k, n]) => `<option value="${k}" ${k === COL.show ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select class="in" id="fsort" aria-label="Tri">${[['no', 'Tri : département'], ['nom', 'Tri : nom'], ['pop', 'Tri : population'], ['rar', 'Tri : rareté'], ['val', 'Tri : valeur'], ['date', "Tri : date d'obtention"]].map(([k, n]) => `<option value="${k}" ${k === COL.sort ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
     <div class="seg" style="margin-bottom:14px"><button class="chip ${COL.rar === '' ? 'on' : ''}" data-act="frar" data-v="">Toutes raretés</button>${RAR.map((r, t) => `<button class="chip ${COL.rar === String(t) ? 'on' : ''}" style="--c:${r.c}" data-act="frar" data-v="${t}"><i></i>${r.n}</button>`).join('')}</div>
     ${COL.thm ? `<p style="margin:0 0 10px"><span class="tag g">Collection ${esc(THEMES.find(t => t.k === COL.thm).n)}</span> <button class="btn dark sm" data-act="clrthm">Retirer ce filtre</button></p>` : ''}<p class="note" id="fcount" style="margin:0 0 12px"></p><div id="grid"></div>`;
  } else if (COL.tab === 'albums') {
    const row = al => { const [h, t] = albumProgress(al), done = h >= t, cl = S.claimed[al.key]; return `<div class="alb2"><button class="lnk" data-act="goalbum" data-k="${al.key}">${esc(al.name)}</button><div class="bar"><i style="width:${pct(h, t)}%"></i></div><span class="note">${fmt(h)}/${fmt(t)}</span>${done ? (cl ? '<span class="tag ok">Reçue</span>' : `<button class="btn gold sm" data-act="claim" data-k="${al.key}">+${al.rew.b} boosters · ${fmt(al.rew.f)} F</button>`) : `<span class="note">${al.rew.b} boosters · ${fmt(al.rew.f)} F</span>`}</div>`; };
    body = `<div class="grid2" style="margin-top:22px"><div class="panel orn"><h3 class="h3">Régions</h3>${D.regs.map(r => row(albumOf('r:' + r))).join('')}<h3 class="h3" style="margin-top:20px">Collections thématiques</h3>${THEMES.filter(t => !t.pending).map(t => row(albumOf('t:' + t.k))).join('')}</div>
      <div class="panel orn"><h3 class="h3">Départements</h3>${D.deps.map(d => row(albumOf('d:' + d))).join('')}</div></div>`;
  } else if (COL.tab === 'doublons') {
    const cand = recycleCandidates(), g = cand.reduce((s, [i, f, k]) => s + k * recv(i, f), 0), n = cand.reduce((s, x) => s + x[2], 0);
    body = `<div class="panel orn" style="margin:22px 0 18px"><div class="row" style="justify-content:space-between"><div><b>${fmt(n)} doublon${n > 1 ? 's' : ''} recyclable${n > 1 ? 's' : ''} sur ${fmt(cand.length)} communes</b><p class="note" style="margin:4px 0 0">Le meilleur exemplaire de chaque commune est toujours conservé. Les cartes numérotées (Or, Diamant, Unique) ne sont jamais recyclées automatiquement.</p></div><button class="btn gold sm" data-act="recall" ${n ? '' : 'disabled'}>${ico('recycle')}Tout recycler · +${fmt(g)} F</button></div></div><div id="grid"></div>`;
  } else if (COL.tab === 'vitrine') {
    body = `<div class="panel orn" style="margin:22px 0"><h3 class="h3">Ma vitrine</h3><p class="note" style="margin:0 0 16px">Tes 5 plus belles cartes. ${S.online ? 'Tes amis la voient en ouvrant ton album.' : 'Avec un compte, tes amis la voient en ouvrant ton album.'}</p><div class="vit">${Array.from({length:5}, (_, k) => { const v = S.vit[k], i = v && D.byCode.get(v[0]); return i !== undefined && v ? `<div>${cardHTML(i, {f:v[1], serial:v[2], size:'sm'})}</div>` : '<div class="slot">Emplacement libre</div>'; }).join('')}</div></div>`;
  } else {
    body = S.hist.length ? `<div class="hist" style="margin-top:22px">${S.hist.map(h => `<div class="h"><span class="d">${dtfmt(h.t)}</span><b style="min-width:150px">${esc(h.name)}</b><span class="row" style="gap:6px">${h.c.map(x => { const i = D.byCode.get(x[0]); return i === undefined ? '' : `<button class="mini" style="--c:${RAR[D.tier[i]].c}" data-act="det" data-i="${i}" data-f="${x[1]}">${x[3] ? '★ ' : ''}${esc(D.nom[i])}${x[1] ? ' · ' + FIN[x[1]].s : ''}</button>`; }).join('')}</span></div>`).join('')}</div>` : emptyCol();
  }
  return `<div class="sechead"><div><h2 class="h2">Ma collection</h2><p class="lead">${fmt(OWNED)} communes sur ${fmt(D.N)} · cote ${fmt(totalValue())} F</p></div><div class="ring" style="--p:${Math.max(p, OWNED ? .6 : 0)}"><b>${pcts(p)}</b></div></div>
   <div class="seg" role="tablist">${tabs.map(([k, n]) => `<button class="chip ${COL.tab === k ? 'on' : ''}" data-act="ctab" data-v="${k}" role="tab" aria-selected="${COL.tab === k}">${n}</button>`).join('')}</div>${body}`;
}
const emptyCol = () => `<div class="panel" style="text-align:center;padding:34px;margin-top:22px"><p class="lead" style="margin:0 auto 16px">Rien ici pour l'instant.</p><a class="btn gold" href="#boosters">Ouvrir un booster</a></div>`;
function slotHTML(i) {
  const n = copies(i), f = Math.max(0, bestFin(i));
  return `<div class="cslot">${n > 1 ? `<span class="cnt">×${n}</span>` : ''}${S.fav[D.code[i]] ? `<span class="fav" style="color:var(--gold)">${ico('star', 2.2)}</span>` : ''}${cardHTML(i, {f, size:'sm', missing:!n})}<span class="cap">${esc(D.code[i])} · ${n ? `<span style="color:${RAR[D.tier[i]].c}">${FIN[f].s}</span>` : 'Manquante'}</span></div>`;
}
function bindCollection() {
  if (COL.tab === 'album') {
    let list = colList(); const cnt = $('#fcount');
    const g = vgrid($('#grid'), list, i => slotHTML(i), {min:innerWidth < 600 ? 104 : 168, gap:innerWidth < 600 ? 10 : 14, cap:30});
    const upd = () => { list = colList(); g.set(list); cnt.textContent = `${fmt(list.length)} commune${list.length > 1 ? 's' : ''}`; };
    cnt.textContent = `${fmt(list.length)} commune${list.length > 1 ? 's' : ''}`;
    let t = 0; $('#fq').addEventListener('input', e => { COL.q = e.target.value; clearTimeout(t); t = setTimeout(upd, 120); });
    [['#freg', 'reg'], ['#fdep', 'dep'], ['#fshow', 'show'], ['#fsort', 'sort']].forEach(([s, k]) => $(s).addEventListener('change', e => { COL[k] = e.target.value; if (k === 'reg') { COL.dep = ''; render(); } else upd(); }));
  } else if (COL.tab === 'doublons') {
    const list = recycleCandidates().map(x => x[0]);
    if (list.length) vgrid($('#grid'), list, i => slotHTML(i), {min:innerWidth < 600 ? 140 : 168}); else $('#grid').innerHTML = '';
  }
}
function recycleCandidates() {
  const out = [];
  for (const code in S.own) { const i = D.byCode.get(code); if (i === undefined) continue; const a = S.own[code], b = bestFin(i); for (let f = 0; f <= 2; f++) { const k = a[f] - (f === b ? 1 : 0); if (k > 0) out.push([i, f, k]); } }
  return out;
}

/* ---------- Répertoire ---------- */
const DX = {q:'', reg:'', sort:'no'};
function dexList() {
  const q = norm(DX.q.trim()), out = [];
  for (let i = 0; i < D.N; i++) { if (DX.reg && D.depReg[depOf(i)] !== DX.reg) continue; if (q && !D.key[i].includes(q)) continue; out.push(i); }
  const coll = new Intl.Collator('fr');
  if (DX.sort === 'nom') out.sort((a, b) => coll.compare(D.nom[a], D.nom[b])); else if (DX.sort === 'pop') out.sort((a, b) => D.pop[b] - D.pop[a]); else if (DX.sort === 'rar') out.sort((a, b) => D.tier[b] - D.tier[a] || a - b);
  return out;
}
function vDex() {
  return `<div class="sechead"><div><h2 class="h2">Répertoire des communes</h2><p class="lead">L'encyclopédie complète : ${fmt(D.N)} communes du Code officiel géographique 2026, ${fmt(OWNED)} découvertes.</p></div></div>
   <div class="filters" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr);margin-bottom:12px">
    <input class="in q" id="dq" type="search" placeholder="Nom ou code INSEE…" value="${esc(DX.q)}" aria-label="Recherche" autocomplete="off">
    <select class="in" id="dreg" aria-label="Région"><option value="">Toutes les régions</option>${D.regs.map(r => `<option value="${r}" ${r === DX.reg ? 'selected' : ''}>${esc(D.regN[r])}</option>`).join('')}</select>
    <select class="in" id="dsort" aria-label="Tri">${[['no', 'Département'], ['nom', 'Nom'], ['pop', 'Population'], ['rar', 'Rareté']].map(([k, n]) => `<option value="${k}" ${k === DX.sort ? 'selected' : ''}>Tri : ${n}</option>`).join('')}</select></div>
   <p class="note" id="dcount"></p>
   <div class="panel dexp"><div class="dxh"><span>Code</span><span>Commune</span><span class="hm">Département</span><span class="n">Population</span><span>Rareté</span><span>Album</span></div><div id="dlist"></div></div>`;
}
function dexRow(i) {
  const c = C(i), n = copies(i);
  return `<div class="dxr" data-act="det" data-i="${i}" tabindex="0"><span class="no">${c.code}</span><span><span class="nm">${esc(c.nom)}</span><span class="note dsm">${esc(c.dep)} · ${esc(c.depN)}</span></span><span class="hm">${esc(c.dep)} · ${esc(c.depN)}</span><span class="n">${c.pop >= 0 ? fmt(c.pop) : '—'}</span><span><span class="mini" style="--c:${RAR[c.tier].c}">${RAR[c.tier].n}</span></span><span>${n ? `<span class="own">✓ ×${n}</span>` : '<span class="note">—</span>'}</span></div>`;
}
function bindDex() {
  let list = dexList(); const cnt = $('#dcount'); const v = vlist($('#dlist'), list, dexRow, 58);
  const upd = () => { list = dexList(); v.set(list); cnt.textContent = `${fmt(list.length)} communes`; }; cnt.textContent = `${fmt(list.length)} communes`;
  let t = 0; $('#dq').addEventListener('input', e => { DX.q = e.target.value; clearTimeout(t); t = setTimeout(upd, 120); });
  [['#dreg', 'reg'], ['#dsort', 'sort']].forEach(([s, k]) => $(s).addEventListener('change', e => { DX[k] = e.target.value; upd(); }));
}

/* ---------- carte ---------- */
function vMap() {
  const bub = d => { const n = D.depCount[d], h = depOwn[d] || 0, p = h / n; return {r:10 + Math.sqrt(n) * 1.25, p, h, n}; };
  const dots = D.deps.filter(d => DEPXY[d]).map(d => { const [x, y] = pF(...DEPXY[d]), b = bub(d), col = REGCOL[D.depReg[d]]; return `<g class="dot" data-act="godep" data-dep="${d}" tabindex="0" role="button" aria-label="${esc(D.depN[d])} : ${b.h} sur ${b.n}"><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(b.r * 2.2).toFixed(0)}" fill="url(#mpool)" opacity="${(b.p * .9).toFixed(2)}"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${b.r.toFixed(1)}" fill="${col}" fill-opacity="${(.18 + b.p * .82).toFixed(2)}" stroke="${b.p >= 1 ? '#fff3c8' : '#e8c46a'}" stroke-width="${b.p >= 1 ? 5 : 2}" stroke-opacity="${(.35 + b.p * .65).toFixed(2)}"/><text x="${x.toFixed(0)}" y="${(y + 6).toFixed(0)}" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" style="paint-order:stroke" stroke="#050813" stroke-width="3">${d}</text></g>`; }).join('');
  const over = D.deps.filter(d => !DEPXY[d]);
  return `<div class="sechead"><div><h2 class="h2">La France s'illumine</h2><p class="lead">Chaque département s'allume à mesure que tu le complètes. Touche une bulle pour ouvrir son album.</p></div></div>
   <div class="mapwrap"><div class="panel" style="position:relative;padding:10px"><svg class="fmap" viewBox="-30 -30 ${MAPW + 60} ${MAPH + 60}" role="img" aria-label="Carte de progression par département"><defs><radialGradient id="mpool"><stop offset="0" stop-color="#ffd98a" stop-opacity=".8"/><stop offset=".4" stop-color="#e8a94a" stop-opacity=".25"/><stop offset="1" stop-color="#e8a94a" stop-opacity="0"/></radialGradient><pattern id="mh" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V14" stroke="#1b2b66" stroke-width="1.5"/></pattern></defs><rect x="-30" y="-30" width="${MAPW + 60}" height="${MAPH + 60}" fill="url(#mh)" opacity=".5"/><path d="${FRPATH}" fill="#0e1a48" stroke="#e8c46a" stroke-width="3" stroke-linejoin="round" opacity=".9"/>${dots}</svg><canvas class="fmapc" aria-hidden="true"></canvas>
     <div class="overseas">${over.map(d => { const b = bub(d); return `<button class="ov" data-act="godep" data-dep="${d}" style="--c:${REGCOL[D.depReg[d]]};--p:${b.p}"><b>${esc(D.depN[d])}</b><span>${b.h}/${b.n}</span></button>`; }).join('')}</div>
     <p class="note" style="margin:8px">${D.geoSum ? `Chaque point est une commune, à sa position réelle : <b style="color:var(--goldl)">en or, les ${fmt(OWNED)} de ta collection</b>. Les bulles sont placées sur les préfectures.` : 'Bulles placées sur les préfectures, sur un tracé simplifié de la France.'}</p></div>
    <div class="panel orn"><h3 class="h3">Progression par région</h3><div style="display:grid;gap:12px">${D.regs.map(r => { const h = regOwn[r] || 0, t = D.regList[r].length; return `<div><div class="row" style="justify-content:space-between;font-weight:700;font-size:14px"><span>${esc(D.regN[r])}</span><span class="note">${fmt(h)}/${fmt(t)}</span></div><div class="bar" style="margin-top:5px"><i style="width:${Math.max(pct(h, t), h ? .8 : 0)}%;background:${REGCOL[r]};box-shadow:0 0 10px ${REGCOL[r]}"></i></div></div>`; }).join('')}</div></div></div>`;
}

/* ---------- missions ---------- */
let CENTRES = null;
function bindMap() {
  const cv = $('.fmapc'), svg = $('.fmap'); if (!cv || !svg || !D.geoSum) return;
  const draw = () => {
    if (!CENTRES || !cv.isConnected) return;
    const r = svg.getBoundingClientRect(), host = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    cv.style.left = (r.left - host.left) + 'px'; cv.style.top = (r.top - host.top) + 'px'; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const g = cv.getContext('2d'), s = cv.width / (MAPW + 60), dim = Math.max(1, s * 2.4), big = Math.max(1.6, s * 4);
    const fr = svg.querySelector(':scope > path'); if (fr) fr.style.opacity = '0';   // la forme de la France est donnée par les 35 000 points
    g.fillStyle = 'rgba(150,175,255,.5)';
    for (let i = 0; i < D.N; i++) { const lo = CENTRES[2 * i], la = CENTRES[2 * i + 1]; if (!lo || OVERSEA[depOf(i)] || depOf(i).length === 3) continue; const [x, y] = pF(lo / 1000, la / 1000); g.fillRect((x + 30) * s - dim / 2, (y + 30) * s - dim / 2, dim, dim); }
    g.globalCompositeOperation = 'lighter';
    for (const code in S.own) { const i = D.byCode.get(code); if (i === undefined || !S.own[code].some(Boolean) || depOf(i).length === 3) continue; const lo = CENTRES[2 * i], la = CENTRES[2 * i + 1]; if (!lo) continue; const [x, y] = pF(lo / 1000, la / 1000), X = (x + 30) * s, Y = (y + 30) * s;
      g.fillStyle = 'rgba(255,200,90,.16)'; g.beginPath(); g.arc(X, Y, big * 1.5, 0, 6.2832); g.fill(); g.fillStyle = '#ffe6a6'; g.beginPath(); g.arc(X, Y, big * .55, 0, 6.2832); g.fill(); }
  };
  if (CENTRES) draw(); else fetch((window.FDX_BASE || '') + 'data/centres.json').then(r => r.ok ? r.json() : null).then(j => { CENTRES = j; draw(); }).catch(() => {});
  const ro = new ResizeObserver(draw); ro.observe(svg); VIEWS.push({destroy() { ro.disconnect(); }});
}
function vMissions() {
  refreshMissions();
  const T = S.mis.target, ti = T ? D.byCode.get(T.code) : -1;
  const sug = suggestTargets();
  return `<div class="sechead"><div><h2 class="h2">Missions</h2><p class="lead">${S.online ? 'Trois missions par jour, renouvelées à minuit.' : 'Trois missions par jour, cumulables sur trois jours : aucune obligation de connexion.'} Les missions ciblées te permettent de viser une commune précise.</p></div></div>
   <div style="margin-bottom:16px">${eventHTML(false)}</div>
   <div class="grid2"><div class="panel orn"><h3 class="h3">Missions du jour</h3>${S.mis.list.length ? S.mis.list.map(m => `<div class="mis"><div><b>${esc(m.t)}</b><div class="bar" style="margin-top:6px"><i style="width:${pct(m.prog, m.goal)}%"></i></div></div><span class="note">${m.prog}/${m.goal}</span>${m.prog >= m.goal ? `<button class="btn gold sm" data-act="mclaim" data-id="${m.id}">${m.rew.b ? '+' + m.rew.b + ' booster' : '+' + m.rew.f + ' F'}</button>` : `<span class="tag">${m.rew.b ? '+' + m.rew.b + ' booster' : '+' + m.rew.f + ' F'}</span>`}</div>`).join('') : '<p class="note">Toutes les missions sont faites. De nouvelles arrivent demain.</p>'}</div>
    <div class="panel orn"><h3 class="h3">Mission ciblée</h3><p class="note" style="margin:0 0 12px">${S.mis.tokens} mission${S.mis.tokens > 1 ? 's' : ''} ciblée${S.mis.tokens > 1 ? 's' : ''} disponible${S.mis.tokens > 1 ? 's' : ''} (une de plus chaque jour, trois au maximum). Choisis une commune manquante, puis ouvre des boosters de son département ou de sa région : elle est à toi au bout de ${CFG.targetK.join(', ').replace(/, (\d+)$/, ' ou $1')} boosters selon sa rareté.</p>
     ${T ? `<div class="row" style="align-items:flex-start;gap:16px"><div class="cq" style="width:150px">${cardHTML(ti, {size:'sm', missing:true})}</div><div style="flex:1;min-width:180px"><b>${esc(D.nom[ti])}</b><p class="note">${esc(D.depN[depOf(ti)])} · ${RAR[D.tier[ti]].n}</p><div class="bar"><i style="width:${pct(T.prog, T.need)}%"></i></div><p class="note">${T.prog}/${T.need} boosters du département ou de la région</p><div class="row"><button class="btn gold sm" data-act="openzone" data-dep="${depOf(ti)}">Ouvrir un booster ${esc(D.depN[depOf(ti)])}</button><button class="btn dark sm" data-act="tcancel">Abandonner</button></div></div></div>`
      : `<input class="in" id="tq" type="search" placeholder="Rechercher une commune manquante…" autocomplete="off" aria-label="Rechercher une commune à cibler"><div id="tres" class="row" style="margin-top:10px"></div>${sug.length ? `<p class="note" style="margin:16px 0 8px">Suggestions : les communes les plus rares qui manquent à ton département le plus avancé.</p><div class="row">${sug.map(i => `<button class="mini" style="--c:${RAR[D.tier[i]].c}" data-act="det" data-i="${i}">${esc(D.nom[i])} · ${RAR[D.tier[i]].n}</button>`).join('')}</div>` : ''}`}
    </div></div>
   ${achPanel()}
   <div class="panel" style="margin-top:16px"><h3 class="h3">Récompenses d'album</h3><p class="note" style="margin:0">Département complété : +${CFG.depReward.b} boosters et ${CFG.depReward.f} F · région : +${CFG.regReward.b} boosters et ${fmt(CFG.regReward.f)} F · collection thématique : +${CFG.themeReward.b} boosters et ${CFG.themeReward.f} F. À réclamer dans Collection › Albums et récompenses.</p></div>`;
}
function achPanel() {
  const L = achList(), ready = L.filter(a => a.done && !a.got), todo = L.filter(a => !a.done), got = L.filter(a => a.got);
  const row = a => `<div class="goal ${a.done && !a.got ? 'ready' : ''}"><div class="gt"><b>${a.got ? '✓ ' : ''}${esc(a.n)}</b><span>${esc(a.d)} · ${fmt(Math.min(a.h, a.t))}/${fmt(a.t)}</span>${a.got ? '' : `<div class="bar"><i style="width:${pct(Math.min(a.h, a.t), a.t)}%"></i></div>`}</div>${a.done && !a.got ? `<button class="btn gold sm" data-act="ach" data-k="${a.k}">${[a.rew.b ? '+' + a.rew.b + ' booster' + (a.rew.b > 1 ? 's' : '') : '', a.rew.f ? '+' + fmt(a.rew.f) + ' F' : ''].filter(Boolean).join(' · ')}</button>` : a.got ? '<span class="tag ok">Reçu</span>' : `<span class="rw">${[a.rew.b ? '+' + a.rew.b + ' bst' : '', a.rew.f ? '+' + fmt(a.rew.f) + ' F' : ''].filter(Boolean).join(' · ')}</span>`}</div>`;
  return `<div class="panel" style="margin-top:16px" id="succes"><div class="sechead" style="margin:0 0 6px"><h3 class="h3" style="margin:0">Succès · ${got.length}/${L.length}</h3>${ready.length ? `<span class="tag g">${ready.length} à récupérer</span>` : ''}</div>
    <div class="grid2" style="gap:0 14px">${[...ready, ...todo.sort((a, b) => b.h / b.t - a.h / a.t), ...got].map(row).join('')}</div></div>`;
}
function suggestTargets() {
  let best = null, bv = -1; for (const d in depOwn) { const v = depOwn[d] / D.depCount[d]; if (v < 1 && v > bv) { bv = v; best = d; } }
  if (!best) return [];
  return [...D.depList[best]].filter(i => !has(i)).sort((a, b) => D.tier[b] - D.tier[a]).slice(0, 8);
}
function bindMissions() {
  const q = $('#tq'); if (!q) return; let t = 0;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => {
    const s = norm(q.value.trim()), out = []; if (s.length >= 2) for (let i = 0; i < D.N && out.length < 24; i++) if (!has(i) && D.key[i].includes(s)) out.push(i);
    $('#tres').innerHTML = out.map(i => `<button class="mini" style="--c:${RAR[D.tier[i]].c}" data-act="det" data-i="${i}">${esc(D.nom[i])} · ${esc(depOf(i))}</button>`).join('') || (s.length >= 2 ? '<span class="note">Aucune commune manquante ne correspond.</span>' : '');
  }, 120); });
}

/* ---------- probabilités ---------- */
function vOdds() {
  const r = CFG.rarity, tot = r.reduce((a, b) => a + b, 0), T = D.meta.tiers || {};
  const pr = 1 - Math.pow(1 - (r[2] + r[3] + r[4] + r[5]) / tot, CFG.perPack);
  return `<div class="sechead"><div><h2 class="h2">Probabilités</h2><p class="lead">Les chances affichées sont celles qu'applique le jeu. Elles sont réglables depuis l'administration et toute modification sera annoncée.</p></div></div>
   <div class="grid2">
    <div class="panel orn"><h3 class="h3">Rareté par carte · booster national</h3><div class="scroll"><table><thead><tr><th>Rareté</th><th class="n">Par carte</th><th class="n">Communes</th><th class="n">Une commune précise</th></tr></thead><tbody>${RAR.map((x, t) => { const n = +T[t] || 1, p = r[t] / tot; return `<tr><td><span class="mini" style="--c:${x.c}">${x.n}</span></td><td class="n">${pcts(r[t])}</td><td class="n">${fmt(n)}</td><td class="n">1 sur ${fmt(n / p)}</td></tr>`; }).join('')}</tbody></table></div>
     <p class="note">Sur un booster de ${CFG.perPack} cartes, ${(pr * 100).toLocaleString('fr-FR', {maximumFractionDigits:1})} % de chances d'avoir au moins une Rare ou mieux, hors garantie.</p></div>
    <div class="panel orn"><h3 class="h3">Garantie de nouveauté</h3><ul class="lead" style="margin:0;padding-left:20px;font-size:15px"><li>Les ${CFG.perPack - CFG.guarantee} premières cartes suivent les chances ci-contre, dans la zone du booster.</li><li>Les ${CFG.guarantee} dernières sont prises parmi les communes qui te manquent dans la zone : leur rareté est tirée avec les mêmes poids, limités aux raretés où il te manque encore des communes.</li><li>Quand la zone est complète, toutes les cartes suivent les chances normales.</li><li>Un booster départemental ne contient que des communes de son département ; une rareté absente du département est retirée et les autres chances sont recalculées (affichées sur la page Boosters).</li><li>Légendaire garantie : si tu ouvres ${CFG.pity} boosters d'affilée sans Légendaire ni Mythique, la dernière carte du ${CFG.pity}e est remplacée par une Légendaire (ou une Mythique, selon leurs chances relatives) de la zone. Ton compteur actuel : ${fmt(S.pity || 0)}/${CFG.pity}.</li></ul></div>
    <div class="panel"><h3 class="h3">Finitions</h3><div class="scroll"><table><thead><tr><th>Finition</th><th class="n">Par carte</th><th class="n">Limite</th></tr></thead><tbody>${FIN.map((x, f) => `<tr><td><b>${x.n}</b></td><td class="n">${pcts(CFG.finish[f])}</td><td class="n">${x.lim ? fmt(x.lim) + ' par commune' : 'illimitée'}</td></tr>`).join('')}</tbody></table></div><p class="note">Les finitions limitées n'empêchent jamais de compléter la collection : la version standard est illimitée et toujours fabricable. Numérotation locale dans ce prototype, mondiale avec le serveur.</p></div>
    <div class="panel"><h3 class="h3">Économie</h3><div class="scroll"><table><thead><tr><th>Rareté</th><th class="n">Recyclage</th><th class="n">Atelier</th><th class="n">Mission ciblée</th></tr></thead><tbody>${RAR.map((x, t) => `<tr><td><span class="mini" style="--c:${x.c}">${x.n}</span></td><td class="n">${CFG.recycle[t]} F</td><td class="n">${fmt(CFG.craft[t])} F</td><td class="n">${CFG.targetK[t]} boosters</td></tr>`).join('')}</tbody></table></div><p class="note">Recyclage multiplié selon la finition (Argent ×${CFG.finishMult[1]}, Holo ×${CFG.finishMult[2]}). Boosters gratuits : un toutes les ${CFG.freeEveryH} h, stock de ${CFG.freeMax}. Booster acheté : ${CFG.packPrice} F.</p></div>
   </div>`;
}

/* ---------- paramètres ---------- */
function vSettings() {
  const sw = (k, on, t, d) => `<div class="setrow"><div><b>${t}</b><p>${d}</p></div><button class="sw ${on ? 'on' : ''}" data-act="pref" data-k="${k}" role="switch" aria-checked="${on}" aria-label="${t}"></button></div>`;
  return `<div class="sechead"><div><h2 class="h2">Paramètres</h2><p class="lead">Réglages enregistrés sur cet appareil.</p></div></div>
   <div class="grid2"><div class="panel orn">
    ${sw('sound', PREF.sound, 'Effets sonores', 'Sons originaux synthétisés en direct.')}
    <div class="setrow"><div><b>Volume</b><p>${Math.round(PREF.vol * 100)} %</p></div><input type="range" id="vol" min="0" max="1" step=".05" value="${PREF.vol}" style="width:160px" aria-label="Volume"></div>
    ${sw('fx', PREF.fx === 'full', 'Effets de lumière complets', 'Particules et poussière dorée. Désactive pour économiser la batterie.')}
    ${sw('fast', PREF.fast, 'Animations rapides', "Raccourcit l'ouverture des boosters.")}
    ${sw('autoskip', PREF.autoskip, "Passer l'animation d'ouverture", 'Affiche directement le récapitulatif.')}
    <p class="note" style="margin:14px 0 0">Statistiques anonymes : le jeu compte les visites par jour (un appareil une fois par jour), les boosters ouverts et les partages, sans cookie, sans identifiant et sans publicité.</p>
   </div>${S.online ? `<div class="panel orn"><h3 class="h3">Compte en ligne</h3><p class="note">Connecté en tant que <b>${esc(Online.me.pseudo)}</b> : ta collection est enregistrée sur le serveur. La copie et l'import de sauvegarde concernent la partie invitée.</p><div class="row"><a class="btn gold sm" href="#compte">${ico('user')}Mon compte</a></div></div>` : `<div class="panel orn"><h3 class="h3">Sauvegarde</h3>
    <p class="note">${CANSAVE ? 'Progression enregistrée dans ce navigateur.' : "Ce navigateur refuse l'enregistrement local."} ${Cloud.status === 'cloud' ? 'Elle est aussi synchronisée avec ton compte Claude.' : ''}</p>
    <div class="row" style="margin:12px 0"><button class="btn dark sm" data-act="export">${ico('copy')}Copier ma sauvegarde</button><button class="btn dark sm" data-act="import">Importer</button></div>
    <textarea class="in hid" id="imp" placeholder="Colle ici une sauvegarde Bourgade" aria-label="Sauvegarde à importer"></textarea><div class="row hid" id="impok" style="margin-top:8px"><button class="btn gold sm" data-act="doimport">Valider l'import</button></div>
    <div class="setrow" style="border:0"><div><b>Recommencer</b><p>Efface la collection, les Francs et l'historique de cet appareil.</p></div><button class="btn dark sm" data-act="reset">Réinitialiser</button></div><claude-share></claude-share></div>`}</div>`;
}
function bindSettings() { const v = $('#vol'); if (v) { v.addEventListener('input', () => { PREF.vol = +v.value; savePref(); SND.setVol(PREF.vol); v.closest('.setrow').querySelector('p').textContent = Math.round(PREF.vol * 100) + ' %'; }); v.addEventListener('change', () => SND.click()); } }

/* ---------- administration ---------- */
let SIMRES = null;
function vAdmin() {
  const m = D.meta, ps = D.photoSum || {avec_photo:0, sans_photo_exploitable:0, restant_a_traiter:D.N}, gs = D.geoSum || {avec_centre:0, avec_contour:0};
  const inp = (path, k, v) => `<input class="in" type="number" step="any" min="0" data-cfg="${path}" data-i="${k}" value="${v}">`;
  const grp = (title, path, labels, cols) => `<div class="panel"><h3 class="h3">${title}</h3><div class="cfg">${labels.map((l, k) => `<label style="--c:${cols ? cols[k] : 'var(--ink)'}"><b>${l}</b>${inp(path, k, CFG[path][k])}</label>`).join('')}</div>${/rarity|finish$/.test(path) ? `<p class="note" id="sum-${path}">Total : ${pcts(Math.round(CFG[path].reduce((a, b) => a + b, 0) * 1000) / 1000)}</p>` : ''}</div>`;
  const one = (k, l) => `<label><b>${l}</b>${inp(k, -1, CFG[k])}</label>`;
  return `<div class="sechead"><div><h2 class="h2">Administration</h2><p class="lead">État du catalogue, réglages de jeu et simulation. Aperçu local : les réglages ne s'appliquent qu'à ce navigateur.</p></div><span class="tag g">Aperçu local</span></div>
   <div class="panel orn"><h3 class="h3">Catalogue</h3><div class="stats4">
    <div class="stat"><b>${fmt(D.N)}</b><span>communes intégrées</span></div><div class="stat"><b>${fmt(m.cog_communes || 0)}</b><span>métropole et DROM (COG ${m.cog})</span></div><div class="stat"><b>${fmt(m.com_communes || 0)}</b><span>collectivités d'outre-mer</span></div><div class="stat"><b>${fmt(ps.avec_photo + PN.found)}</b><span>avec photographie${PN.found ? ' (dont cet appareil)' : ''}</span></div><div class="stat"><b>${fmt(Math.max(0, D.N - ps.avec_photo - PN.found - PN.none))}</b><span>photos à traiter</span></div><div class="stat"><b>${fmt(gs.avec_contour || 0)}</b><span>contours importés</span></div></div>
    <p class="note">Non comptés comme communes : ${fmt(m.excluded ? m.excluded.arrondissements_municipaux : 0)} arrondissements municipaux, ${fmt(m.excluded ? m.excluded.communes_deleguees : 0)} communes déléguées, ${fmt(m.excluded ? m.excluded.communes_associees : 0)} communes associées ; Saint-Barthélemy et Saint-Martin (collectivités sans communes), Wallis-et-Futuna, TAAF et Clipperton. Catalogue généré le ${esc(m.generated || '')}.</p></div>
   <div class="panel orn" style="margin-top:16px"><h3 class="h3">Photographies</h3>${photoPanel()}</div>
   <div class="banner warn" style="margin:16px 0">${ico('shield')}<span>Ce panneau n'est pas protégé et ne gère aucun joueur réel. Le vrai panneau (utilisateurs, transactions, signalements, bannissements) sera réservé au rôle administrateur côté serveur.</span></div>
   <div class="grid2">${grp('Rareté par carte (%)', 'rarity', RAR.map(r => r.n), RAR.map(r => r.c))}${grp('Finitions (%)', 'finish', FIN.map(f => f.n))}${grp('Atelier (F)', 'craft', RAR.map(r => r.n), RAR.map(r => r.c))}${grp('Recyclage standard (F)', 'recycle', RAR.map(r => r.n), RAR.map(r => r.c))}
    <div class="panel"><h3 class="h3">Boosters</h3><div class="cfg">${one('freeEveryH', 'Recharge (heures)')}${one('freeMax', 'Stock gratuit max')}${one('guarantee', 'Cartes garanties nouvelles')}${one('packPrice', 'Prix booster (F)')}</div></div></div>
   <div class="row" style="margin:16px 0 30px"><button class="btn gold" data-act="cfgsave">Enregistrer les réglages</button><button class="btn dark" data-act="cfgreset">Valeurs par défaut</button><span class="note" id="cfgmsg"></span></div>
   <div class="panel orn"><div class="sechead" style="margin-bottom:8px"><div><h3 class="h3">Simulation de progression gratuite</h3><p class="note" style="margin:4px 0 0">Trois profils sur le catalogue complet. Occasionnel : une visite tous les 3 jours, boosters nationaux. Régulier : une visite par jour, boosters de son département, missions, atelier. Assidu : trois visites par jour. Aucun achat.</p></div><button class="btn gold sm" data-act="sim">Lancer (≈20 s)</button></div><div id="simout">${SIMRES ? simHTML(SIMRES) : refSim()}</div></div>
   <div class="panel" style="margin-top:16px"><h3 class="h3">Outils de test (local)</h3><div class="row"><button class="btn dark sm" data-act="t10">+50 boosters</button><button class="btn dark sm" data-act="tfr">+5 000 Francs</button><button class="btn dark sm" data-act="tfull">Recharger les boosters gratuits</button></div></div>`;
}
function photoPanel() {
  const s = D.photoSum;
  if (CATALOGUE()) return `<p class="note">Catalogue publié avec le site : <b>${fmt(s.avec_photo)}</b> photos Wikimedia vérifiées${s.par_source ? ' (' + Object.entries(s.par_source).map(([k, v]) => fmt(v) + ' ' + esc(k)).join(', ') + ')' : ''}, <b>${fmt(D.N - s.avec_photo)}</b> communes avec la vue aérienne IGN. Mise à jour : ${esc(s.maj || '')}. Le jeu ne contacte pas Wikidata ; pour actualiser, relancer tools/harvest.js puis scripts/import_harvest.py.</p>`;
  if (PN.mode === 'blocked') return `<p class="note">Wikidata injoignable depuis cette page${PN.err ? ' (' + esc(PN.err) + ')' : ''}. Dans l'app Claude c'est normal : ouvre vmlrobin-stack.github.io/francedex.</p>`;
  if (PN.mode !== 'online') return '<p class="note">Vérification de l\'accès à Wikimedia…</p>';
  const f = PN.full, run = f && !f.end && PN.busy;
  return `<p class="note">Sur cet appareil : <b>${fmt(PN.found)}</b> communes avec photo vérifiée, <b>${fmt(PN.none)}</b> sans photo exploitable, <b>${fmt(Math.max(0, D.N - PN.found - PN.none))}</b> restant à traiter.${PN.err ? ' Dernière erreur : ' + esc(PN.err) + '.' : ''}</p>
   ${run ? `<div class="bar"><i style="width:${pct(f.done, f.total)}%"></i></div><p class="note">${fmt(f.done)} / ${fmt(f.total)} communes interrogées…</p>` : ''}
   <div class="row"><button class="btn gold sm" data-act="phall" ${run ? 'disabled' : ''}>Récupérer toutes les photos (≈ 15 min)</button><button class="btn dark sm" data-act="phexport" ${PN.found ? '' : 'disabled'}>Exporter le catalogue photo</button></div>`;
}
function refSim() {
  const r = window.FDX_SIMREF; if (!r) return '<p class="note">Lance la simulation pour mesurer la progression avec les réglages enregistrés.</p>';
  const row = (k, n) => `<tr><td><b>${n}</b></td><td class="n">${r[k].premier_departement[1]} j</td><td class="n">${r[k].premiere_region[1]} j</td><td class="n">${r[k].p25[1]} j</td><td class="n">${r[k].p50[1]} j</td><td class="n">${r[k].p100[1]} j</td></tr>`;
  return `<p class="note">Référence calculée hors ligne (simulateur C, 60 joueurs par profil, réglages par défaut). Valeurs médianes :</p><div class="scroll"><table><thead><tr><th>Profil</th><th class="n">1er département</th><th class="n">1re région</th><th class="n">25 %</th><th class="n">50 %</th><th class="n">100 %</th></tr></thead><tbody>${row('occasionnel', 'Occasionnel')}${row('regulier', 'Régulier')}${row('assidu', 'Assidu')}</tbody></table></div>`;
}
function simHTML(R) {
  return `<div class="scroll"><table><thead><tr><th>Profil</th><th class="n">1er département</th><th class="n">25 %</th><th class="n">50 %</th><th class="n">100 %</th><th class="n">Francs / jour</th></tr></thead><tbody>${R.map(x => `<tr><td><b>${x.n}</b></td><td class="n">${x.dep} j</td><td class="n">${x.p25} j</td><td class="n">${x.p50} j</td><td class="n">${x.p100 > 1400 ? 'plus de 1 400 j' : x.p100 + ' j'}</td><td class="n">${fmt(x.fpd)}</td></tr>`).join('')}</tbody></table></div><p class="note">Médianes sur 4 joueurs par profil (simulation rapide dans le navigateur, réglages enregistrés).</p>`;
}
function simulate(done) {
  const N = D.N, byDT = {}, odds = CFG.rarity, tot = odds.reduce((a, b) => a + b, 0);
  D.deps.forEach(d => { byDT[d] = [0, 1, 2, 3, 4, 5].map(t => [...D.depList[d]].filter(i => D.tier[i] === t)); });
  const nat = [0, 1, 2, 3, 4, 5].map(t => { const a = []; for (let i = 0; i < N; i++) if (D.tier[i] === t) a.push(i); return a; });
  const pt = w => { const s = w.reduce((a, b) => a + b, 0); let x = Math.random() * s; for (let t = 0; t < 6; t++) { if ((x -= w[t]) < 0) return t; } return 5; };
  const profs = [['Occasionnel', 0], ['Régulier', 1], ['Assidu', 2]], R = []; let pi = 0, rep = 0, acc = [];
  const one = prof => {
    const own = new Uint8Array(N), mis = {}; D.deps.forEach(d => { mis[d] = byDT[d].map(a => a.slice()); });
    let owned = 0, fr = 0, earned = 0, bonus = 5, free = CFG.freeMax, focus = D.deps[Math.floor(Math.random() * D.deps.length)], dep1 = 0, p25 = 0, p50 = 0, day = 1;
    const take = i => { if (own[i]) return false; own[i] = 1; owned++; const d = depOf(i), L = mis[d][D.tier[i]], k = L.indexOf(i); L[k] = L[L.length - 1]; L.pop(); if (!mis[d].some(a => a.length)) { bonus += CFG.depReward.b; fr += CFG.depReward.f; if (!dep1) dep1 = day; } return true; };
    const focusNext = () => { let b = null, bv = -1; for (const d of D.deps) { const left = mis[d].reduce((a, x) => a + x.length, 0); if (!left) continue; const v = 1 - left / D.depCount[d]; if (v > bv) { bv = v; b = d; } } return b; };
    const every = prof === 0 ? 3 : 1, perDay = 24 / CFG.freeEveryH;
    for (day = 1; day <= 1400; day++) {
      if ((day - 1) % every) continue;
      free = Math.min(CFG.freeMax, free + perDay * every);
      let opened = 0, news = 0;
      while (free + bonus > 0) {
        if (free) free--; else bonus--; opened++;
        if (prof && (!focus || !mis[focus].some(a => a.length))) focus = focusNext();
        const z = prof && focus ? focus : null;
        for (let k = 0; k < CFG.perPack; k++) {
          let i = -1;
          if (k >= CFG.perPack - CFG.guarantee) {
            const lists = z ? mis[z] : null;
            if (z) { const w = odds.map((p, t) => lists[t].length ? p : 0); if (w.some(Boolean)) { const t = pt(w); i = lists[t][Math.floor(Math.random() * lists[t].length)]; } }
            else { const w = odds.map((p, t) => D.deps.some(d => mis[d][t].length) ? p : 0); if (w.some(Boolean)) { const t = pt(w); let c = 0; for (const d of D.deps) c += mis[d][t].length; let x = Math.floor(Math.random() * c); for (const d of D.deps) { if (x < mis[d][t].length) { i = mis[d][t][x]; break; } x -= mis[d][t].length; } } }
          }
          if (i < 0) { if (z) { const w = odds.map((p, t) => byDT[z][t].length ? p : 0), t = pt(w); i = byDT[z][t][Math.floor(Math.random() * byDT[z][t].length)]; } else { const t = pt(odds); i = nat[t][Math.floor(Math.random() * nat[t].length)]; } }
          if (take(i)) news++; else { fr += CFG.recycle[D.tier[i]]; earned += CFG.recycle[D.tier[i]]; }
        }
      }
      if (opened >= 3) bonus++; if (news >= 8) { fr += 40; earned += 40; } if (prof && opened) bonus++;
      if (prof && focus) { for (let t = 5; t >= 0; t--) if (mis[focus][t].length) { if (opened >= CFG.targetK[t]) take(mis[focus][t][0]); break; } }
      for (;;) { const d = prof ? focus : D.deps.find(x => mis[x][0].length || mis[x][1].length); if (!d) break; let t = -1; for (let tt = 0; tt < 6; tt++) if (mis[d][tt].length) { t = tt; break; } if (t < 0 || fr < CFG.craft[t] + (prof ? 0 : 100)) break; fr -= CFG.craft[t]; take(mis[d][t][0]); if (prof && !mis[d].some(a => a.length)) focus = focusNext(); }
      if (!p25 && owned >= N / 4) p25 = day; if (!p50 && owned >= N / 2) p50 = day; if (owned >= N) break;
    }
    return {dep:dep1 || 9999, p25:p25 || 9999, p50:p50 || 9999, p100:owned >= N ? day : 9999, fpd:earned / day};
  };
  const step = () => {
    const [n, prof] = profs[pi]; acc.push(one(prof)); rep++;
    if (rep >= 4) { const med = k => acc.map(x => x[k]).sort((a, b) => a - b)[2]; R.push({n, dep:med('dep'), p25:med('p25'), p50:med('p50'), p100:med('p100'), fpd:med('fpd')}); acc = []; rep = 0; pi++; }
    const o = $('#simout'); if (pi < 3) { if (o) o.innerHTML = `<p class="note">Simulation… ${Math.round((pi * 4 + rep) / 12 * 100)} %</p>`; setTimeout(step, 0); } else done(R);
  };
  step();
}
function bindAdmin() {
  $$('[data-cfg]').forEach(el => el.addEventListener('input', () => {
    const k = el.dataset.cfg; if (!/^(rarity|finish)$/.test(k)) return;
    const tot = $$(`[data-cfg="${k}"]`).reduce((a, x) => a + (+x.value || 0), 0), s = $('#sum-' + k);
    if (s) { s.textContent = 'Total : ' + pcts(Math.round(tot * 1000) / 1000); s.style.color = Math.abs(tot - 100) < 1e-6 ? '' : '#ff8a8a'; }
  }));
}
function saveCfg() {
  const n = clone(CFG); let err = '';
  $$('[data-cfg]').forEach(el => { const k = el.dataset.cfg, j = +el.dataset.i, v = +el.value; if (!(v >= 0) || !isFinite(v)) err = 'Valeur invalide.'; if (j < 0) n[k] = v; else n[k][j] = v; });
  ['rarity', 'finish'].forEach(k => { if (Math.abs(n[k].reduce((a, b) => a + b, 0) - 100) > 1e-6) err = 'Chaque tableau de probabilités doit totaliser 100 %.'; });
  if (n.rarity.some(v => v <= 0)) err = 'Chaque rareté doit garder une probabilité positive.';
  if (n.freeEveryH < .25 || n.freeMax < 1 || n.guarantee > n.perPack) err = 'Réglages de boosters incohérents.';
  const msg = $('#cfgmsg'); if (err) { msg.textContent = err; msg.style.color = '#ff8a8a'; return; }
  CFG = n; LS.set(CFG_KEY, CFG); ZC.clear(); SIMRES = null; msg.textContent = 'Réglages enregistrés.'; msg.style.color = '#8ff0cc'; toast('Réglages enregistrés');
}

/* ---------- pages à venir ---------- */
const LOCKS = {
  marche:{t:'Marché communautaire', ph:3, i:'market', d:'Un hôtel des ventes entre joueurs, exclusivement en Francs virtuels.', li:["Achat immédiat, mises en vente, enchères et offres d'achat", 'Cote calculée à partir des ventes réelles, graphiques, volumes, exemplaires en circulation', 'Alertes de disponibilité, cartes les plus recherchées', 'Transactions atomiques côté serveur, détection des ventes circulaires et des prix anormaux']},
  echanges:{t:'Échanges', ph:3, i:'swap', d:'Des échanges directs de cartes entre joueurs.', li:['Proposition, contre-proposition, acceptation', 'Échange atomique côté serveur', 'Historique et signalements']},
  classements:{t:'Classements', ph:4, i:'trophy', d:'Classements nationaux, régionaux et départementaux.', li:['Complétion, cote de collection, premières découvertes', 'Commune de cœur représentée dans les compétitions', 'Panthéon des premiers à terminer chaque collection']},
  evenements:{t:'Événements', ph:4, i:'spark', d:'Événements saisonniers et communautaires.', li:['Boosters thématiques limités dans le temps, probabilités affichées', 'Objectifs collectifs', 'Collections spéciales']},
  boutique:{t:'Boutique', ph:'∞', i:'bag', d:"Une boutique cosmétique facultative, plus tard. Aucun paiement réel n'existe.", li:['Personnalisations de cartes, thèmes, albums premium', 'Abonnement facultatif', 'Toute vente de boosters aléatoires sera validée juridiquement avant activation, avec probabilités publiques et protections des mineurs', 'Jamais de retrait, de conversion en euros, de cryptomonnaie ni de NFT']},
  profil:{t:'Profil', ph:2, i:'user', d:'Ton profil public de collectionneur.', li:['Compte sécurisé', 'Commune de cœur, titres, succès', 'Vitrine publique', 'Synchronisation entre appareils']}};
function vLock() {
  const L = LOCKS[cur];
  return `<div class="panel orn lock"><div class="ic">${ico(L.i, 1.5)}</div><span class="tag g">${L.ph === '∞' ? 'Plus tard · sans paiement réel' : 'Arrive en Phase ' + L.ph}</span><h2 class="h2">${L.t}</h2><p class="lead" style="margin:0 auto">${L.d}</p><ul>${L.li.map(x => `<li>${x}</li>`).join('')}</ul><p class="note" style="max-width:600px">${L.ph === '∞' ? 'La monétisation passera après le lancement et une validation juridique.' : 'Cette fonction met plusieurs joueurs en relation : elle attend les comptes et le serveur (schéma Supabase fourni).'}</p><a class="btn gold" href="#boosters">Ouvrir un booster en attendant</a></div>`;
}
const ROUTES = {pom:vPom, accueil:vHome, boosters:vBoosters, collection:vCollection, dex:vDex, carte:vMap, missions:vMissions, probabilites:vOdds, parametres:vSettings, admin:vAdmin, marche:vMarket, stats:vStats, echanges:() => { FRD.tab = 'echanges'; return vFriends(); }, classements:() => { FRD.tab = 'classement'; return vFriends(); }, amis:vFriends, compte:vAccount, 'album-ami':vFriendAlbum, echange:vTrade, evenements:vLock, boutique:vLock, profil:vAccount};
const BINDS = {pom:bindPom, stats:bindStats, marche:bindMarket, amis:bindFriends, echanges:bindFriends, classements:bindFriends, compte:bindAccount, profil:bindAccount, 'album-ami':bindFriendAlbum, echange:bindTrade, carte:bindMap, accueil:bindHome, boosters:bindBoosters, collection:bindCollection, dex:bindDex, missions:bindMissions, admin:bindAdmin, parametres:bindSettings};

/* ================= actions ================= */
async function act(a, el, e) {
  const i = el.dataset.i !== undefined ? +el.dataset.i : -1;
  if (actV6(a, el, e) || actPom(a, el) || actOnline(a, el, e)) return;
  if (S.online && ['t10', 'tfr', 'tfull', 'reset', 'doimport'].includes(a)) { toast('Indisponible en ligne : ta partie est tenue par le serveur.'); return; }
  switch (a) {
    case 'more': e.stopPropagation(); moreMenu(true); break;
    case 'snd': PREF.sound = !PREF.sound; savePref(); updHeader(); if (PREF.sound) SND.click(); break;
    case 'goboost': location.hash = '#boosters'; break;
    case 'gomis': location.hash = '#missions'; break;
    case 'quick': if (zoneOf(BSEL).pending || zoneOf(BSEL).prestige) BSEL.type = 'nat'; if (packsAvail()) doOpen(1, 'free'); else location.hash = '#boosters'; break;
    case 'daily': { const r = await Backend.daily(); if (r.err) { toast(r.err); break; } SND.coin && SND.coin(); toast(`Jour ${((r.n - 1) % 7) + 1} : ${[r.r.b ? '+' + r.r.b + ' booster' + (r.r.b > 1 ? 's' : '') : '', r.r.f ? '+' + fmt(r.r.f) + ' F' : ''].filter(Boolean).join(' et ')} !`); render(); break; }
    case 'golv': levelBox(); break;
    case 'btype': BSEL.type = el.dataset.v; SND.click(); render(); break;
    case 'bthm': BSEL.thm = el.dataset.v; render(); break;
    case 'open': doOpen(+el.dataset.n || 1, 'free'); break;
    case 'buy': { const zb = zoneOf(BSEL); confirmBox(zb.prestige ? 'Booster de prestige' : 'Acheter un booster', `Dépenser ${fmt(zb.price)} F (monnaie virtuelle) pour un booster ${esc(zb.name)} ? Il te restera ${fmt(S.francs - zb.price)} F.`, 'Acheter et ouvrir', () => doOpen(1, 'francs')); break; }
    case 'openzone': closeModal(); BSEL = Object.assign(BSEL, {type:'dep', dep:el.dataset.dep}); location.hash = '#boosters'; if (cur === 'boosters') render(); break;
    case 'close': closeModal(); break;
    case 'det': openDetail(i, el.dataset.f !== undefined ? +el.dataset.f : -1); break;
    case 'showf': openDetail(i, +el.dataset.f); break;
    case 'flipd': { const c = $('#modal .card'); if (c) { c.classList.toggle('flip'); SND.flip(); } break; }
    case 'fav': { const k = D.code[i]; if (S.fav[k]) delete S.fav[k]; else S.fav[k] = 1; save(); openDetail(i); break; }
    case 'vit': { const k = D.code[i], j = S.vit.findIndex(v => v[0] === k); if (j >= 0) S.vit.splice(j, 1); else { if (S.vit.length >= 5) { toast('Vitrine pleine.'); break; } S.vit.push([k, +el.dataset.f || 0, 0]); } save(); syncShowcase(); openDetail(i); break; }
    case 'rec1': { const L = recycleCandidates().filter(x => x[0] === i); const r = await Backend.recycle(L); if (r.err) { toast(r.err); break; } SND.coin(); toast(`+${fmt(r.gain)} F`); openDetail(i); updHeader(); break; }
    case 'recall': { const L = recycleCandidates(), g = L.reduce((s, [ii, f, k]) => s + k * recv(ii, f), 0), n = L.reduce((s, x) => s + x[2], 0); confirmBox('Recycler les doublons', `${fmt(n)} cartes seront recyclées contre ${fmt(g)} F. Le meilleur exemplaire de chaque commune est conservé.`, `Recycler · +${fmt(g)} F`, async () => { const r = await Backend.recycle(L); if (r.err) { toast(r.err); return; } SND.coin(); toast(`+${fmt(r.gain)} F`); render(); }); break; }
    case 'craft': { const r = await Backend.craft(i); if (r.err) { toast(r.err); break; } SND.reveal(D.tier[i]); toast(`${D.nom[i]} rejoint ton album !`); openDetail(i); updHeader(); break; }
    case 'target': { const r = await Backend.setTarget(i); if (r.err) { toast(r.err); break; } toast(`Mission ciblée : ouvre ${CFG.targetK[D.tier[i]]} boosters de ${D.depN[depOf(i)]}.`); openDetail(i); break; }
    case 'tcancel': await Backend.cancelTarget(); render(); break;
    case 'ach': { const r = await Backend.claimAch(el.dataset.k); if (r.err) { toast(r.err); break; } SND.coin && SND.coin(); toast(`Succès récupéré : ${[r.rew.b ? '+' + r.rew.b + ' booster' + (r.rew.b > 1 ? 's' : '') : '', r.rew.f ? '+' + fmt(r.rew.f) + ' F' : ''].filter(Boolean).join(' et ')}`); render(); break; }
    case 'mclaim': { const r = await Backend.claimMission(+el.dataset.id); if (r.err) { toast(r.err); break; } SND.coin(); toast(r.rew.b ? `+${r.rew.b} booster` : `+${r.rew.f} F`); render(); break; }
    case 'claim': { const r = await Backend.claim(el.dataset.k); if (r.err) { toast(r.err); break; } SND.reveal(4); toast(`Album complété : +${r.rew.b} boosters et ${fmt(r.rew.f)} F`); render(); break; }
    case 'goalbum': case 'godep': { const k = el.dataset.k || 'd:' + el.dataset.dep, [t, v] = k.split(':'); COL.tab = 'album'; COL.q = ''; COL.show = 'all'; COL.rar = ''; COL.thm = ''; if (t === 'd') { COL.dep = v; COL.reg = D.depReg[v]; } else if (t === 'r') { COL.reg = v; COL.dep = ''; } else { COL.dep = ''; COL.reg = ''; COL.thm = v; } if (cur === 'collection') render(); else location.hash = '#collection'; break; }
    case 'ctab': COL.tab = el.dataset.v; render(); break;
    case 'clrthm': COL.thm = ''; render(); break;
    case 'frar': COL.rar = el.dataset.v; render(); break;
    case 'pref': { const k = el.dataset.k; if (k === 'fx') { PREF.fx = PREF.fx === 'full' ? 'reduced' : 'full'; if (PREF.fx === 'full') BG.start(); } else PREF[k] = !PREF[k]; savePref(); render(); if (k === 'sound' && PREF.sound) SND.click(); break; }
    case 'export': { const txt = JSON.stringify(S); try { navigator.clipboard.writeText(txt).then(() => toast('Sauvegarde copiée'), () => showExport(txt)); } catch (_) { showExport(txt); } break; }
    case 'import': $('#imp').classList.toggle('hid'); $('#impok').classList.toggle('hid'); break;
    case 'doimport': { let s = null; try { s = migrate(JSON.parse($('#imp').value)); } catch (_) {} if (!s) { toast('Sauvegarde illisible.'); break; } S = s; recount(); save(true); toast('Sauvegarde importée'); render(); break; }
    case 'reset': confirmBox('Tout recommencer ?', 'Ta collection, tes Francs et ton historique seront effacés de cet appareil.', 'Tout effacer', () => { S = fresh(); recount(); save(true); toast('Nouvelle partie'); render(); }); break;
    case 'cfgsave': saveCfg(); break;
    case 'cfgreset': CFG = clone(DEF); LS.del(CFG_KEY); ZC.clear(); SIMRES = null; render(); toast('Valeurs par défaut rétablies'); break;
    case 'sim': el.disabled = true; simulate(r => { SIMRES = r; const o = $('#simout'); if (o) o.innerHTML = simHTML(r); el.disabled = false; }); break;
    case 'phall': if (PN.fetchAll()) { toast('Récupération lancée : laisse la page ouverte.'); render(); } else toast('Wikimedia est injoignable depuis cette page.'); break;
    case 'phexport': { const txt = PN.exportJSON(); try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], {type:'application/json'})); a.download = 'francedex-photos.json'; document.body.appendChild(a); a.click(); a.remove(); toast('Catalogue photo exporté'); } catch (_) { showExport(txt); } break; }
    case 't10': S.bonus += 50; save(true); updHeader(); toast('+50 boosters (test)'); break;
    case 'tfr': S.francs += 5000; save(true); updHeader(); toast('+5 000 F (test)'); break;
    case 'tfull': S.free = CFG.freeMax; save(true); updHeader(); toast('Boosters gratuits rechargés'); break;
  }
}
function showExport(txt) { modal(`<h2 class="h2" style="font-size:26px;margin-right:40px">Ma sauvegarde</h2><p class="note">Sélectionne et copie ce texte.</p><textarea class="in" readonly style="min-height:220px">${esc(txt)}</textarea>`, true); }
document.addEventListener('click', e => {
  if ($('#op') && !e.target.closest('#modal')) return;
  const mm = $('#moreslot'); if (mm && mm.innerHTML && !e.target.closest('.moremenu') && !e.target.closest('[data-act="more"]')) moreMenu(false);
  const a = e.target.closest('[data-act]'); if (a) { act(a.dataset.act, a, e); return; }
  const card = e.target.closest('.card[data-i]'); if (card && !card.closest('#modal')) { openDetail(+card.dataset.i, card.dataset.f !== undefined ? +card.dataset.f : -1); return; }
  if (e.target.closest('.moremenu a')) moreMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#modal')) closeModal(); moreMenu(false); }
  if ((e.key === 'Enter' || e.key === ' ') && !$('#op')) { const t = document.activeElement; if (!t) return;
    if (t.matches('.card[data-i]') && !t.closest('#modal')) { e.preventDefault(); openDetail(+t.dataset.i, -1); }
    else if (t.matches('[data-act]:not(button):not(a)')) { e.preventDefault(); act(t.dataset.act, t, e); } }
});

/* ================= démarrage ================= */
if (/[?&]test\b/.test(location.search)) window.__fdx = s => eval(s);   // accès réservé aux tests automatiques
async function boot() {
  const v = $('#view'), bar = $('#loadbar');
  try { await loadData(n => { if (bar) bar.textContent = `Chargement du catalogue… ${(n / 1048576).toLocaleString('fr-FR', {maximumFractionDigits:1})} Mo`; }); }
  catch (e) { v.innerHTML = `<div class="panel" style="margin:40px auto;max-width:640px"><h2 class="h2">Catalogue introuvable</h2><p class="lead">Le fichier des communes n'a pas pu être chargé (${esc(e.message)}).</p></div>`; return; }
  if (bar && LS.get(SESS_KEY)) bar.textContent = 'Connexion à ton compte…'; await Online.boot();
  recount(); refreshMissions(); tick();
  if (!S.xpv) { let x = 0; for (const code in S.own) { const i = D.byCode.get(code); if (i !== undefined && S.own[code].some(Boolean)) x += xpOf(i, 0, true); } S.xp = Math.max(S.xp || 0, x); S.xpv = 1; save(); }
  if (S.migrated && !LS.get(SAVE_KEY)) save(true);
  shell(); addEventListener('hashchange', route); route(); BG.init(); trackVisit();
  if (S.migrated) setTimeout(() => { S.migratedSeen = 1; save(); }, 4000);
  setInterval(() => { tick(); updHeader(); $$('.cd').forEach(el => el.textContent = hm(nextIn())); }, 30000);
  if (!S.stats.opened && !OWNED && !Online.err) setTimeout(() => toast(`Bienvenue ! ${CFG.welcome} boosters de bienvenue t'attendent.`), 900);
  if (!S.online) setTimeout(() => Cloud.init(() => { render(); updHeader(); toast('Progression synchronisée depuis ton compte'); }), 0);
  let rt = 0;
  PN.onUpdate = codes => { if (codes.length) swapCodes(codes); clearTimeout(rt); rt = setTimeout(() => { if ((cur === 'admin' || cur === 'accueil') && !$('#op') && !$('#modal') && !(document.activeElement && document.activeElement.matches('input'))) { const y = scrollY; render(); scrollTo(0, y); } }, codes.length ? 4000 : 50); };
  claudeLauncher();
  if (CATALOGUE()) { PN.mode = (window.claude || /claude/.test(location.hostname)) ? 'blocked' : 'catalogue'; PHOTO_BLOCKED.v = PN.mode === 'blocked'; render(); } else PN.init();
}
boot();
if ('serviceWorker' in navigator && /github\.io$/.test(location.hostname) && !window.FDX_PREVIEW) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
