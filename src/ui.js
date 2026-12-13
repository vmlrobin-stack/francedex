/* ================= rendu des cartes ================= */
const ARTC = new Map();
const initial = n => { const s = n.replace(/^(L'|L’|Le |La |Les )/, ''); return (s[0] || n[0]).toUpperCase(); };
function artSVG(i) {
  const g = geoOf(i), key = D.code[i] + (g ? 'g' : '');
  if (ARTC.has(key)) return ARTC.get(key);
  const c = C(i), col = RAR[c.tier].c, rc = REGCOL[c.reg] || '#2a48c9', id = 'a' + c.code + (g ? 'g' : ''), R = seeded(c.code);
  let ct = ''; const cx = 70 + R() * 160, cy = 50 + R() * 100;
  for (let k = 1; k <= 12; k++) {
    const rr = k * 15, ph = R() * 6.28, a1 = R() * .16 + .05, a2 = R() * .1; let d = '';
    for (let s = 0; s <= 48; s++) { const t = s / 48 * 6.2832, r = rr * (1 + a1 * Math.sin(3 * t + ph) + a2 * Math.sin(5 * t + ph * 1.7)); d += (s ? 'L' : 'M') + (cx + r * Math.cos(t) * 1.3).toFixed(1) + ',' + (cy + r * Math.sin(t)).toFixed(1); }
    ct += `<path d="${d}Z" stroke-width="${k % 3 === 0 ? 1.1 : .55}"/>`;
  }
  let center, label;
  if (g && g[3]) {
    const w = g[4], h = g[5], sc = Math.min(240 / w, 140 / h), tx = 150 - w * sc / 2, ty = 98 - h * sc / 2;
    center = `<g filter="url(#${id}sh)"><g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${sc.toFixed(4)})"><path d="${g[3]}" fill="url(#${id}f)" stroke="#f3d892" stroke-width="${(1.8 / sc).toFixed(2)}" stroke-linejoin="round"/></g></g>`;
    label = 'Contour IGN · ADMIN EXPRESS';
  } else {
    const rr = [5, 6, 7, 9, 11, 13][Math.floor(R() * 6)], dd = 18 + R() * 22, RR = 64; let ro = '';
    for (let s = 0; s <= 420; s++) { const t = s / 420 * 6.2832 * rr, x = (RR - rr) * Math.cos(t) + dd * Math.cos((RR - rr) / rr * t), y = (RR - rr) * Math.sin(t) - dd * Math.sin((RR - rr) / rr * t); ro += (s ? 'L' : 'M') + (150 + x * .95).toFixed(1) + ',' + (98 + y * .95).toFixed(1); }
    center = `<path d="${ro}" fill="none" stroke="${col}" stroke-opacity=".38" stroke-width=".6"/><g transform="translate(150 98)" filter="url(#${id}sh)"><polygon points="0,-60 52,-30 52,30 0,60 -52,30 -52,-30" fill="url(#${id}f)" stroke="#e8c46a" stroke-width="1.8"/><polygon points="0,-49 42.4,-24.5 42.4,24.5 0,49 -42.4,24.5 -42.4,-24.5" fill="none" stroke="#fff3c8" stroke-opacity=".35"/><text y="21" text-anchor="middle" font-family="Marcellus,Georgia,serif" font-size="60" fill="#fff6dc">${esc(initial(c.nom))}</text></g>`;
    label = 'Illustration générée · contour à importer';
  }
  let mini = '';
  const xy = g && g[0] != null && !OVERSEA[c.dep] ? [g[0], g[1]] : DEPXY[c.dep];
  if (xy && !OVERSEA[c.dep]) { const [x, y] = pF(xy[0], xy[1]); mini = `<g transform="translate(236 12) scale(.058)" opacity=".95"><path d="${FRPATH}" fill="rgba(255,255,255,.1)" stroke="#e8c46a" stroke-width="16" stroke-linejoin="round"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="110" fill="${col}" opacity=".35"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="48" fill="#fff"/></g>`; }
  else mini = `<text x="288" y="22" text-anchor="end" font-family="Manrope,sans-serif" font-size="9" font-weight="800" fill="#f3dc9a">${esc(OVERSEA[c.dep] || 'Outre-mer')}</text>`;
  const svg = `<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${g ? 'Contour' : 'Illustration'} de ${esc(c.nom)}"><defs><linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${rc}" stop-opacity=".55"/><stop offset=".55" stop-color="#0b1538"/><stop offset="1" stop-color="#040818"/></linearGradient><linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".95"/><stop offset=".6" stop-color="${rc}" stop-opacity=".85"/><stop offset="1" stop-color="#0d1840"/></linearGradient><pattern id="${id}h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V5" stroke="#ffffff" stroke-opacity=".06" stroke-width=".7"/></pattern><radialGradient id="${id}v" cx=".5" cy=".5" r=".75"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></radialGradient><filter id="${id}sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#000" flood-opacity=".6"/></filter></defs><rect width="300" height="200" fill="url(#${id}s)"/><rect width="300" height="200" fill="url(#${id}h)"/><g fill="none" stroke="${col}" stroke-opacity=".28">${ct}</g><text x="292" y="190" text-anchor="end" font-family="Marcellus,serif" font-size="64" fill="#fff" opacity=".06">${esc(c.dep)}</text>${center}${mini}<text x="12" y="20" font-family="Marcellus,serif" font-size="11.5" fill="#f3dc9a">${esc(c.dep)} · ${esc(c.depN)}</text><rect width="300" height="200" fill="url(#${id}v)"/><text x="12" y="191" font-size="7.5" font-family="Manrope,sans-serif" font-weight="700" fill="#cdd7ff" opacity=".7">INSEE ${c.code}</text><text x="290" y="191" text-anchor="end" font-size="7" font-family="Manrope,sans-serif" font-weight="700" fill="#cdd7ff" opacity=".6">${label}</text></svg>`;
  if (ARTC.size > 600) ARTC.delete(ARTC.keys().next().value);
  ARTC.set(key, svg); return svg;
}
function artHTML(i, w = 500) {
  const p = photoOf(i);
  if (p && !PHOTO_BLOCKED.v) return `<img src="${esc(thumbUrl(p, w))}" alt="Photographie de ${esc(D.nom[i])}" loading="lazy" decoding="async"><div class="cred">© ${esc(p.artist)} · ${esc(p.license)} · Wikimedia Commons</div>`;
  return artSVG(i);
}
function backHTML() { return `<div class="face back">${EMBLEM}<div class="bw">FRANCEDEX</div></div>`; }
function infoHTML(i) {
  const c = C(i), ix = D.ix[i].split(',').map(Number), p = photoOf(i), g = geoOf(i);
  const row = (l, v) => `<span>${l}</span><div class="bar"><i style="width:${Math.min(100, v * 100)}%"></i></div><b>${Math.round(v * 100)}</b>`;
  return `<div class="info"><h4>${esc(c.nom)}</h4><dl class="k"><dt>Code INSEE</dt><dd>${c.code}</dd><dt>Département</dt><dd>${esc(c.dep)} · ${esc(c.depN)}</dd><dt>Région</dt><dd>${esc(c.regN)}</dd><dt>Population</dt><dd>${c.pop >= 0 ? fmt(c.pop) + ' hab.' : 'non publiée'}</dd>${g ? `<dt>Superficie</dt><dd>${(g[2] / 100).toLocaleString('fr-FR', {maximumFractionDigits:2})} km²</dd>` : ''}<dt>Rang</dt><dd>${ord(c.rank)} sur ${fmt(c.depCount)} dans le département</dd></dl><b style="color:var(--goldl)">Indice de rareté</b><div class="ix">${row('Patrimoine', ix[0])}${row('Population', ix[1])}${row('Statut', ix[2])}${row('Insularité', ix[3])}${row('Série', ix[4])}</div><p>${p ? `Photo : ${esc(p.artist)} · ${esc(p.license)} · Wikimedia Commons` : g ? 'Illustration : contour officiel de la commune (IGN).' : 'Illustration générée en attendant la photographie ou le contour.'}</p><p style="color:var(--dim)">COG 2026 et populations légales : INSEE.</p></div>`;
}
function cardHTML(i, o = {}) {
  const c = C(i), f = o.f || 0, g = geoOf(i);
  const fin = FIN[f].s + (o.serial ? ' · ' + serialTxt(f, o.serial) : '');
  const nm = c.nom.length > 22 ? 'nm xl' : c.nom.length > 16 ? 'nm lg' : 'nm';
  const facts = factsOf(i);
  const s2 = g ? [`${(g[2] / 100).toLocaleString('fr-FR', {maximumFractionDigits:g[2] < 1000 ? 2 : 1})} km²`, 'superficie'] : [`${ord(c.rank)}`, `sur ${fmt(c.depCount)}`];
  const s3 = g && g[2] > 0 && c.pop >= 0 ? [fmt(c.pop / (g[2] / 100)), 'hab./km²'] : [statusOf(i), 'statut'];
  return `<div class="card r${c.tier} f${f} ${o.size || ''} ${o.cls || ''} ${o.missing ? 'missing' : ''} ${o.flip ? 'flip' : ''}" data-i="${i}" ${o.f != null ? `data-f="${f}"` : ''} tabindex="0" role="button" aria-label="${esc(c.nom)}, ${RAR[c.tier].n}${o.missing ? ', manquante' : ''}"><div class="cin"><div class="face front"><div class="fr"><div class="ch"><span class="${nm}">${esc(c.nom)}</span><span class="no">№ ${c.code}</span></div><div class="art" data-art="${i}">${artHTML(i, o.size ? 330 : 500)}</div><div class="plate"><span>${esc(c.dep)} · ${esc(c.depN)}</span><span>${esc(REGSHORT[c.reg] || c.regN)}</span></div><div class="st"><div><b>${c.pop >= 0 ? fmt(c.pop) : '—'}</b><i>habitants</i></div><div><b>${s2[0]}</b><i>${s2[1]}</i></div><div><b>${s3[0]}</b><i>${s3[1]}</i></div></div><p class="fact">${esc(facts[0] || '')}</p><div class="cf"><span class="gems">${gems(c.tier)}<span>${RAR[c.tier].n}</span></span><span class="fin">${esc(fin)}</span><span class="val">${fmt(val(i, f))} F</span></div></div>${f === 5 ? '<div class="stamp">1/1</div>' : ''}<div class="shine"></div><div class="sparkle"></div><div class="glare"></div></div>${o.back === 'info' ? infoHTML(i) : backHTML()}</div></div>`;
}
const REGSHORT = {'93':'PACA', '27':'Bourgogne-F.-C.', '84':'Auvergne-R.-A.', 'COM':'Outre-mer'};
function swapDep(dep) { $$('[data-art]').forEach(el => { const i = +el.dataset.art; if (depOf(i) === dep) el.innerHTML = artHTML(i, el.closest('.card.sm') ? 330 : 500); }); }
document.addEventListener('fdx-shard', e => swapDep(e.detail));
document.addEventListener('error', e => {
  const t = e.target; if (!t || t.tagName !== 'IMG') return; const box = t.closest('[data-art]'); if (!box) return;
  const i = +box.dataset.art;
  if (!t.dataset.retry && /\/330px-/.test(t.src)) { t.dataset.retry = 1; t.src = t.src.replace('/330px-', '/500px-'); return; }
  PN.markBad(D.code[i]); box.innerHTML = artSVG(i);
}, true);
function needShards(list) { const seen = new Set(), want = []; for (const i of list) { const d = depOf(i); if (!seen.has(d)) { seen.add(d); ensureShards(d); } if (!photoOf(i)) want.push(D.code[i]); } if (want.length) PN.want(want); }
function swapCodes(codes) { const set = new Set(codes); $$('[data-art]').forEach(el => { const i = +el.dataset.art; if (set.has(D.code[i])) el.innerHTML = artHTML(i, el.closest('.card.sm') ? 330 : 500); }); }

/* ================= grille et liste virtualisées ================= */
let VIEWS = [];
function vgrid(host, list, render, {min = 160, gap = 14, cap = 26} = {}) {
  host.innerHTML = '<div class="vg"></div>'; const box = host.firstChild;
  let cols = 1, cw = min, rh = 1, last = '';
  const layout = () => { const W = box.clientWidth || host.clientWidth; cols = Math.max(2, Math.floor((W + gap) / (min + gap))); cw = (W - gap * (cols - 1)) / cols; rh = cw * 88 / 63 + cap + gap; box.style.height = Math.ceil(list.length / cols) * rh + 'px'; draw(true); };
  const draw = force => {
    const r = box.getBoundingClientRect(), top = Math.max(0, -r.top), r0 = Math.max(0, Math.floor(top / rh) - 2), r1 = Math.min(Math.ceil(list.length / cols), Math.ceil((top + innerHeight) / rh) + 2), key = r0 + ':' + r1 + ':' + cols + ':' + list.length;
    if (!force && key === last) return; last = key; let h = ''; const vis = [];
    for (let row = r0; row < r1; row++) for (let c = 0; c < cols; c++) { const k = row * cols + c; if (k >= list.length) break; vis.push(list[k]); h += `<div class="vgc" style="transform:translate(${(c * (cw + gap)).toFixed(1)}px,${(row * rh).toFixed(1)}px);width:${cw.toFixed(1)}px">${render(list[k], k)}</div>`; }
    box.innerHTML = h; needShards(vis);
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
const NAV = [{k:'accueil', n:'Accueil', i:'home'}, {k:'boosters', n:'Boosters', i:'pack'}, {k:'collection', n:'Collection', i:'album'}, {k:'missions', n:'Missions', i:'target'}, {k:'carte', n:'Carte', i:'map'}];
const MORE = [{k:'dex', n:'FranceDex des communes', i:'dex'}, {k:'probabilites', n:'Probabilités', i:'odds'}, {k:'marche', n:'Marché', i:'market', ph:3}, {k:'echanges', n:'Échanges', i:'swap', ph:3}, {k:'classements', n:'Classements', i:'trophy', ph:4}, {k:'evenements', n:'Événements', i:'spark', ph:4}, {k:'boutique', n:'Boutique', i:'bag', ph:'∞'}, {k:'profil', n:'Profil', i:'user', ph:2}, {k:'parametres', n:'Paramètres', i:'gear'}, {k:'admin', n:'Administration', i:'shield', t:'Aperçu local'}];
function shell() {
  $('#app').innerHTML = `<header class="top"><div class="topin">
    <a class="logo" href="#accueil" aria-label="FranceDex, accueil">${EMBLEM.replace('class="em"', '')}<span class="word">FRANCE<b>DEX</b></span></a>
    <nav class="main" aria-label="Navigation principale">${NAV.map(n => `<a href="#${n.k}" data-nav="${n.k}">${n.n}</a>`).join('')}<a href="#dex" data-nav="dex">FranceDex</a><button class="morebtn d" data-act="more" aria-haspopup="true">Plus ${ico('more')}</button></nav>
    <span class="sp"></span>
    <button class="pill boost" data-act="goboost" title="Boosters disponibles">${ico('pack')}<span id="hb">0</span><small id="hbt"></small></button>
    <button class="pill" data-act="gomis" title="Francs (monnaie virtuelle)">${COIN}<span id="hf">0</span></button>
    <button class="ibtn" data-act="snd" aria-label="Activer ou couper le son" id="hs"></button>
  </div></header><div id="moreslot"></div>
  <main id="view"></main>
  <footer class="foot"><p><b style="color:var(--mut)">FranceDex · catalogue intégral du Code officiel géographique 2026.</b> ${fmt(D.N)} communes : ${fmt(D.meta.cog_communes || 0)} de métropole et des DROM, ${fmt(D.meta.com_communes || 0)} des collectivités d'outre-mer. Populations légales : INSEE. Photographies : Wikimedia Commons, auteur et licence sur chaque carte.</p><p>Les Francs sont une monnaie virtuelle sans valeur réelle : ni achat, ni retrait, ni conversion en euros, ni cryptomonnaie, ni NFT.</p></footer>
  <nav class="tabs" aria-label="Navigation">${NAV.map(n => `<a href="#${n.k}" data-nav="${n.k}">${ico(n.i)}${n.n}</a>`).join('')}<button data-act="more">${ico('more')}Plus</button></nav>`;
}
function moreMenu(show) {
  const slot = $('#moreslot'); if (!slot) return;
  if (!show || slot.innerHTML) { slot.innerHTML = ''; return; }
  slot.innerHTML = `<div class="moremenu" role="menu">${MORE.map(m => `<a href="#${m.k}" role="menuitem"><span class="row" style="gap:10px">${ico(m.i)}${m.n}</span>${m.ph ? `<span class="tag">${m.ph === '∞' ? 'À venir' : 'Phase ' + m.ph}</span>` : m.t ? `<span class="tag g">${m.t}</span>` : ''}</a>`).join('')}</div>`;
}
function updHeader() {
  tick(); const hb = $('#hb'); if (!hb) return;
  hb.textContent = fmt(packsAvail()); $('#hf').textContent = fmt(S.francs);
  $('#hbt').textContent = S.free < CFG.freeMax ? '· +1 dans ' + hm(nextIn()) : '';
  $('#hs').innerHTML = ico(PREF.sound ? 'sndon' : 'sndoff');
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === cur));
}
function toast(msg) {
  const box = $('#toasts'), t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; box.appendChild(t);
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
  const h = (location.hash || '').slice(1); cur = ROUTES[h] ? h : 'accueil';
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
  const p = pct(OWNED, D.N), show = ['75056', '50353', '55189'].map(c => D.byCode.get(c)).filter(x => x !== undefined);
  const last = []; for (const h of S.hist) { for (const c of h.c) { const i = D.byCode.get(c[0]); if (i !== undefined) last.push([i, c[1], c[2]]); if (last.length >= 14) break; } if (last.length >= 14) break; }
  return `<div class="hero"><div>
      <span class="tag g">Code officiel géographique 2026 · ${fmt(D.N)} communes</span>
      <h1 style="margin-top:14px">Collectionne la France, commune par commune.</h1>
      <p class="lead">Toutes les communes françaises, de Paris aux villages morts pour la France, de Bonifacio aux atolls de Polynésie. Ouvre des boosters, complète tes départements et illumine la carte.</p>
      <div class="row" style="margin-bottom:20px"><button class="btn gold" data-act="quick">${ico('pack')}Ouvrir un booster${packsAvail() ? ` · ${fmt(packsAvail())} dispo` : ''}</button><a class="btn ghost" href="#missions">Missions</a></div>
      ${freeBar()}
    </div>
    <div class="fan"><div class="halo"></div>${show.map((i, k) => cardHTML(i, {f:[2, 5, 3][k], cls:'c' + (k + 1)})).join('')}<span class="ex">Exemples de cartes : Paris, Le Mont-Saint-Michel, Fleury-devant-Douaumont</span></div>
  </div>
  ${S.migrated && !S.migratedSeen ? `<div class="banner" style="margin-bottom:12px">${ico('info')}<span>Ta collection de la Phase 1 a été conservée : ${fmt(S.migrated.cards)} cartes ont rejoint le nouveau catalogue avec leurs finitions et numéros.</span></div>` : ''}
  ${photoNote()}
  ${dataBar()}
  <div class="sec panel orn"><div class="row" style="gap:22px;align-items:center">
    <div class="ring" style="--p:${Math.max(p, OWNED ? .6 : 0)}"><b>${pcts(p)}</b></div>
    <div class="stats4" style="flex:1">
      <div class="stat"><b>${fmt(OWNED)}</b><span>communes sur ${fmt(D.N)}</span></div>
      <div class="stat"><b>${fmt(Object.keys(depOwn).filter(d => depOwn[d] >= D.depCount[d]).length)}<small style="font-size:16px;color:var(--mut)">/${D.deps.length}</small></b><span>départements complets</span></div>
      <div class="stat"><b>${fmt(totalValue())}</b><span>cote de la collection (F)</span></div>
      <div class="stat"><b>${fmt(S.stats.opened)}</b><span>boosters ouverts</span></div>
    </div></div></div>
  <div class="sec"><div class="sechead"><h2 class="h2">Dernières obtentions</h2>${last.length ? '<a class="btn dark sm" href="#collection">Ma collection</a>' : ''}</div>
   ${last.length ? `<div class="hscroll">${last.map(([i, f, s]) => `<div class="cslot" style="width:170px;flex:none">${cardHTML(i, {f, serial:s, size:'sm'})}<span class="cap">${esc(D.depN[depOf(i)])}</span></div>`).join('')}</div>` : `<div class="panel" style="text-align:center;padding:34px"><p class="lead" style="margin:0 auto 16px">Ton album est vide. ${fmt(packsAvail())} boosters t'attendent.</p><button class="btn gold" data-act="quick">Ouvrir mon premier booster</button></div>`}</div>
  <div class="sec"><div class="sechead"><div><h2 class="h2">Six raretés sur ${fmt(D.N)} communes</h2><p class="lead">Une petite commune peut être Mythique et une grande ville Rare : la rareté mêle patrimoine, population exceptionnelle, statut, insularité et un tirage de série fixe.</p></div><a class="btn dark sm" href="#probabilites">${ico('odds')}Probabilités</a></div>
    <div class="rarrow">${RAR.map((r, t) => `<div class="rr" style="--c:${r.c}"><b>${r.n}</b><span>${pcts(CFG.rarity[t])}</span><small>${fmt(D.meta.tiers ? D.meta.tiers[t] : 0)} communes</small></div>`).join('')}</div></div>`;
}
function photoNote() {
  const cat = D.photoSum ? D.photoSum.avec_photo : 0, inClaude = !!window.claude || /claude/.test(location.hostname);
  if (PN.mode === 'blocked' && inClaude) return `<div class="banner warn" style="margin:6px 0 12px">${ico('info')}<span><b>Pas de photos dans l'app Claude :</b> les pages Claude ne peuvent ni joindre Wikimedia ni afficher une image d'un autre site. Ouvre le jeu sur <a href="https://vmlrobin-stack.github.io/francedex/" target="_blank" rel="noopener">vmlrobin-stack.github.io/francedex</a> pour voir les vraies photos.</span></div>`;
  if (PN.mode === 'blocked') return `<div class="banner warn" style="margin:6px 0 12px">${ico('info')}<span><b>Photos indisponibles :</b> ce navigateur n'arrive pas à joindre Wikidata (${esc(PN.err)}). Vérifie ta connexion puis recharge la page.</span></div>`;
  if (PN.mode === 'init') return `<div class="banner" style="margin:6px 0 12px">${ico('info')}<span>Connexion à Wikimedia pour les photos…</span></div>`;
  return `<div class="banner" style="margin:6px 0 12px">${ico('info')}<span><b>Photos Wikimedia actives</b> (${PN.backend === 'sparql' ? 'service SPARQL' : 'API Wikidata'}). ${fmt(PN.found + cat)} communes ont leur photographie sur cet appareil ; les autres arrivent quand tu les affiches.${PN.busy ? ' Recherche en cours…' : ''}${PN.err ? ` Dernier incident : ${esc(PN.err)}, nouvel essai automatique.` : ''}</span></div>`;
}
/* ---------- boosters ---------- */
let BSEL = {type:'nat', reg:'84', dep:'17', thm:'patrimoine'};
function packArt(z) {
  const dots = D.deps.filter(d => DEPXY[d]).map(d => { const [x, y] = pF(...DEPXY[d]); let on = false; if (z.type === 'nat') on = true; else if (z.type === 'dep') on = d === z.sel.dep; else if (z.type === 'reg') on = D.depReg[d] === z.sel.reg; else on = !z.pending && D.depList[d].some(i => z.has(i)); return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${on ? 22 : 10}" fill="${on ? '#fff3c8' : 'rgba(255,255,255,.3)'}"${on ? ' filter="url(#glow)"' : ''}/>`; }).join('');
  return `<svg class="pmap" viewBox="-20 -20 ${MAPW + 40} ${MAPH + 40}" aria-hidden="true"><path d="${FRPATH}" fill="rgba(255,255,255,.13)" stroke="rgba(255,240,200,.9)" stroke-width="9" stroke-linejoin="round"/>${dots}</svg>`;
}
function packHTML(z, open) {
  return `<div class="pack ${open ? '' : 'idle'}" style="--pc:${z.pc};--pc2:#070d2a" role="button" tabindex="0" aria-label="Booster ${esc(z.name)}"><div class="ptop"><span>DÉCHIRER ICI</span></div><div class="tearline"></div><div class="pbody"><div class="plogo">${EMBLEM}FRANCEDEX</div>${packArt(z)}<h3>${esc(z.name)}</h3><small>${esc(z.sub)} · ${CFG.perPack} cartes</small></div></div>`;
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
        <button class="btn gold" data-act="open" data-n="1" ${n && !z.pending ? '' : 'disabled'}>${ico('pack')}Ouvrir</button>
        <button class="btn ghost" data-act="open" data-n="10" ${n >= 10 && !z.pending ? '' : 'disabled'}>Ouvrir ×10</button>
        <button class="btn dark" data-act="buy" ${S.francs >= CFG.packPrice && !z.pending ? '' : 'disabled'}>${COIN}${fmt(CFG.packPrice)} F</button>
      </div>
      <p class="note" style="margin:10px 0 0">Tu as ${fmt(S.francs)} F. Les Francs se gagnent en recyclant des doublons, avec les missions et les albums complétés.</p></div>
    <div class="panel" style="margin-top:14px"><div class="row" style="justify-content:space-between"><b>${esc(z.name)} · ${fmt(z.idx.length)} communes${z.pending ? '' : ` · ${fmt(miss)} manquantes`}</b><a href="#probabilites" class="note">Toutes les probabilités</a></div>
      <div class="odds" style="margin-top:10px">${RAR.map((r, t) => `<div class="o" style="--c:${r.c}"><b>${r.n}</b><div class="bar"><i style="width:${Math.max(1, z.oddsPct[t] / Math.max(...z.oddsPct, 1) * 100)}%"></i></div><span>${z.oddsPct[t].toLocaleString('fr-FR', {maximumFractionDigits:z.oddsPct[t] < 1 ? 2 : 1})} %</span></div>`).join('')}</div>
      <p class="note" style="margin:12px 0 0">${z.byTier.map((L, t) => L.length ? `${fmt(L.length)} ${RAR[t].n.toLowerCase()}` : '').filter(Boolean).join(' · ')}. ${z.type === 'dep' ? 'Un booster départemental ne contient que des communes de ce département. ' : ''}${z.oddsPct.some((p, t) => !z.byTier[t].length) ? 'Les raretés absentes de la zone sont retirées et les autres chances recalculées.' : ''}</p></div>
    <p class="note">Mode solo local : tirages faits dans ton navigateur (générateur cryptographique) et enregistrés avant l'animation. La table « open_pack » du schéma Supabase fournie reproduit ces règles côté serveur pour le multijoueur.</p>
   </div></div>`;
}
const countOwned = idx => { let h = 0; for (const i of idx) if (has(i)) h++; return h; };
function bindBoosters() {
  const r = $('#bsreg'); if (r) r.addEventListener('change', () => { BSEL.reg = r.value; render(); });
  const d = $('#bsdep'); if (d) d.addEventListener('change', () => { BSEL.dep = d.value; render(); });
  const p = $('.packstage .pack'); if (p) p.addEventListener('click', () => doOpen(1, 'free'));
}
function doOpen(n, pay) {
  if (PREF.sound) SND.ok();
  const res = Backend.openPacks(BSEL, n, pay);
  if (res.err) { toast(res.err); return; }
  updHeader(); showOpening(res.packs, res.z);
}

/* ---------- ouverture ---------- */
function showOpening(packs, z) {
  closeModal();
  const items = packs.flat(), multi = packs.length > 1;
  const order = items.slice().sort((a, b) => (D.tier[a.i] * 10 + a.f) - (D.tier[b.i] * 10 + b.f));
  needShards(items.map(x => x.i));
  const op = document.createElement('div'); op.id = 'op'; op.style.setProperty('--fx', '#e8c46a');
  op.innerHTML = `<div class="rays dim"></div><div class="dark0"></div><div class="flash"></div><canvas></canvas>
    <div class="opbar"><span class="optitle">${esc(z.name)} · ${multi ? packs.length + ' boosters' : esc(z.sub)}</span><div class="row"><button class="ibtn" data-op="mute" aria-label="Son">${ico(PREF.sound ? 'sndon' : 'sndoff')}</button><button class="btn dark sm" data-op="skip">Tout révéler</button></div></div>
    <div class="stage">${packHTML(z, true)}<div class="beam"></div><div class="deck"></div><div class="reveal-info"></div></div>
    <div class="hint">Glisse le long du haut du paquet pour le déchirer, ou touche-le</div>`;
  document.body.appendChild(op); document.body.style.overflow = 'hidden';
  FX.attach(op.querySelector('canvas'));
  const pack = $('.pack', op), top = $('.ptop', op), line = $('.tearline', op), beam = $('.beam', op), deck = $('.deck', op), info = $('.reveal-info', op), hint = $('.hint', op), rays = $('.rays', op), flash = $('.flash', op), dark = $('.dark0', op);
  let phase = 'pack', idx = 0, els = [], lockT = 0, timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, PREF.fast ? ms * .45 : ms); timers.push(t); return t; };
  const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const doFlash = col => { flash.style.setProperty('--fx', col); flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); };
  let drag = null;
  pack.addEventListener('pointerdown', e => { if (phase !== 'pack') return; drag = {x:e.clientX}; try { pack.setPointerCapture(e.pointerId); } catch (_) {} SND.init(); });
  pack.addEventListener('pointermove', e => {
    if (phase !== 'pack') return; const r = pack.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    pack.style.setProperty('--ry', ((px - .5) * 22) + 'deg'); pack.style.setProperty('--rx', ((.5 - py) * 14) + 'deg');
    if (!drag) return; const dx = e.clientX - drag.x, p = Math.min(1, Math.abs(dx) / (r.width * .8));
    line.style.left = dx < 0 ? 'auto' : '0'; line.style.right = dx < 0 ? '0' : 'auto'; line.style.width = (p * 100) + '%';
    if (p >= 1) tear();
  });
  pack.addEventListener('pointerup', () => { if (phase !== 'pack' || !drag) return; drag = null; autoTear(); });
  function autoTear() { if (phase !== 'pack') return; line.style.transition = 'width .3s ease-in'; line.style.width = '100%'; setTimeout(tear, 300); }
  function tear() {
    if (phase !== 'pack') return; phase = 'tearing'; SND.rip(); hint.textContent = '';
    top.classList.add('fly'); beam.classList.add('on'); line.style.opacity = '0'; rays.classList.remove('dim'); rays.classList.add('on'); later(() => rays.classList.remove('on'), 900);
    const r = pack.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height * .14, ['#fff3c8', '#e8c46a', '#ffffff'], 70, {up:true, sp:9});
    later(() => { pack.classList.add('out'); SND.whoosh(); if (multi) summary(true); else buildDeck(); }, 650);
  }
  function buildDeck() {
    deck.innerHTML = order.map(it => cardHTML(it.i, {f:it.f, serial:it.s, flip:true})).reverse().join('');
    els = [...deck.children].reverse();
    els.forEach((el, k) => { el.style.transform = 'translateY(70vh) scale(.55)'; el.style.opacity = '0'; el.dataset.st = `translate(${k * 3}px,${-k * 3}px) rotate(${(k % 2 ? 1 : -1) * k * 1.3}deg)`; });
    requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((el, k) => later(() => { el.style.opacity = '1'; el.style.transform = el.dataset.st; }, (els.length - k) * 70))));
    later(() => { phase = 'reveal'; arm(0); }, 700);
  }
  function arm(k) {
    idx = k; const it = order[k], el = els[k], r = D.tier[it.i];
    el.style.transform = 'none'; op.style.setProperty('--fx', RAR[r].c);
    if (r >= 2) el.classList.add('glowpre'); if (r >= 4) el.classList.add('shake');
    hint.textContent = k === 0 ? 'Touche la carte pour la révéler' : (r >= 3 ? 'Quelque chose brille…' : 'Touche pour révéler');
    lockT = now() + 250;
    if (r === 5) { dark.classList.add('on'); SND.heart(); lockT = now() + 1300; later(() => SND.heart(), 650); } else if (r === 4) { SND.heart(); lockT = now() + 600; }
  }
  function fxFor(it, el) {
    const [x, y] = center(el), r = D.tier[it.i], col = RAR[r].c; SND.reveal(r);
    FX.burst(x, y, [col, '#ffffff', col], [12, 26, 44, 80, 130, 160][r], {sp:6 + r * 1.6, size:2.4 + r * .5});
    if (r >= 2) rays.classList.add('on');
    if (r >= 3) { FX.ring(x, y, col); doFlash(col); }
    if (r >= 4) { FX.ring(x, y, '#fff3c8', 16); later(() => FX.burst(x, y, ['#fff3c8', '#e8c46a'], 90, {sp:11, g:.05}), 180); }
    if (r === 5) {
      dark.classList.remove('on'); doFlash('#ffffff');
      const b = document.createElement('div'); b.className = 'bigword'; b.textContent = 'MYTHIQUE'; $('.stage', op).appendChild(b); later(() => b.remove(), 2300);
      const rb = ['#ff5c93', '#ffb547', '#fff27a', '#5cffc8', '#5cb6ff', '#b46cff'];
      FX.burst(x, y, rb, 220, {type:'confetti', sp:13, size:5, g:.12}); later(() => FX.burst(innerWidth / 2, -20, rb, 160, {type:'confetti', sp:4, size:5, g:.1}), 400); FX.ring(x, y, '#ffffff', 20);
    }
    if (it.f >= 2) later(() => FX.burst(x, y, ['#ffffff', '#cfe8ff', '#ffe6fa'], 30 + it.f * 12, {sp:4, size:1.8, g:0}), 250);
  }
  function reveal() {
    const it = order[idx], el = els[idx], c = C(it.i);
    phase = 'shown'; lockT = now() + 380;
    el.classList.remove('flip', 'glowpre', 'shake'); SND.flip(); hint.textContent = '';
    later(() => {
      fxFor(it, el);
      info.innerHTML = `<div class="rn">${esc(c.nom)}</div><div class="rl">${RAR[c.tier].n} · ${FIN[it.f].n}${it.s ? ' · n° ' + serialTxt(it.f, it.s) : ''} · ${esc(c.depN)}</div>${it.isNew ? '<span class="badge new">Nouvelle commune !</span>' : `<span class="badge dup">Doublon · ${copies(it.i)} exemplaires</span>`}`;
      hint.textContent = idx < order.length - 1 ? `Touche pour continuer · ${idx + 1}/${order.length}` : 'Touche pour voir le récapitulatif';
    }, 260);
  }
  function next() {
    els[idx].classList.add('away'); SND.whoosh(); info.innerHTML = ''; rays.classList.remove('on');
    if (idx + 1 < order.length) { phase = 'reveal'; later(() => arm(idx + 1), 120); } else { phase = 'sum'; later(() => summary(false), 350); }
  }
  function summary(animated) {
    timers.forEach(clearTimeout); timers = []; phase = 'sum';
    $$('.bigword', op).forEach(x => x.remove()); pack.remove(); deck.remove(); info.remove(); hint.remove(); beam.remove(); rays.classList.remove('on'); dark.classList.remove('on');
    const nNew = items.filter(x => x.isNew).length, tv = items.reduce((a, x) => a + val(x.i, x.f), 0), best = order[order.length - 1];
    op.style.setProperty('--fx', RAR[D.tier[best.i]].c);
    const show = multi ? items.slice().sort((a, b) => (b.isNew - a.isNew) || (D.tier[b.i] - D.tier[a.i]) || (b.f - a.f)) : items;
    const box = document.createElement('div'); box.className = 'sumgrid' + (multi ? ' multi' : '');
    box.innerHTML = `<h2 class="h2" style="text-align:center">${nNew ? `${nNew} nouvelle${nNew > 1 ? 's' : ''} commune${nNew > 1 ? 's' : ''} !` : 'Boosters ouverts'}</h2>
      <p class="lead" style="text-align:center;margin:0">${esc(z.name)} · ${items.length} cartes · cote ${fmt(tv)} F · album ${fmt(OWNED)}/${fmt(D.N)}</p>
      <div class="cgrid">${show.map(x => `<div class="cslot">${x.isNew ? '<span class="cnt">NEW</span>' : ''}${cardHTML(x.i, {f:x.f, serial:x.s, size:'sm', flip:animated})}<span class="cap"><span style="color:${RAR[D.tier[x.i]].c}">${RAR[D.tier[x.i]].n}</span>· ${FIN[x.f].s}</span></div>`).join('')}</div>
      <div class="row" style="justify-content:center"><button class="btn gold" data-op="again" ${packsAvail() >= packs.length ? '' : 'disabled'}>${ico('pack')}Recommencer · ${fmt(packsAvail())} dispo</button><button class="btn ghost" data-op="close">Terminer</button></div>`;
    $('.stage', op).appendChild(box);
    if (animated) {
      const cards = $$('.card', box);
      cards.forEach((el, k) => setTimeout(() => { el.classList.remove('flip'); if (k % 3 === 0) SND.flip(); const it = show[k]; if (D.tier[it.i] >= 3 || it.f >= 3) { const r = el.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, [RAR[D.tier[it.i]].c, '#fff'], 30 + D.tier[it.i] * 12, {sp:5}); if (D.tier[it.i] >= 4) SND.reveal(D.tier[it.i]); } }, (PREF.fast ? 25 : 55) * k + 150));
      if (show.some(x => D.tier[x.i] === 5)) setTimeout(() => { doFlash('#ffffff'); const b = document.createElement('div'); b.className = 'bigword'; b.textContent = 'MYTHIQUE'; $('.stage', op).appendChild(b); setTimeout(() => b.remove(), 2300); }, (PREF.fast ? 25 : 55) * show.length + 300);
    }
    if (TARGET_DONE) { const t = TARGET_DONE; TARGET_DONE = null; setTimeout(() => toast(t.already ? `Mission ciblée : tu as obtenu ${D.nom[t.i]} dans un booster, ta mission t'est rendue.` : `Mission ciblée réussie : ${D.nom[t.i]} rejoint ton album !`), 600); }
  }
  function close() { timers.forEach(clearTimeout); FX.detach(); op.remove(); document.body.style.overflow = ''; window.removeEventListener('keydown', key); render(); BG.start(); }
  function advance() { if (now() < lockT) return; if (phase === 'reveal') reveal(); else if (phase === 'shown') next(); }
  op.addEventListener('click', e => {
    const b = e.target.closest('[data-op]');
    if (b) { const a = b.dataset.op;
      if (a === 'skip') summary(false); else if (a === 'close') close(); else if (a === 'again') { const n = packs.length; close(); doOpen(n, 'free'); }
      else if (a === 'mute') { PREF.sound = !PREF.sound; savePref(); b.innerHTML = ico(PREF.sound ? 'sndon' : 'sndoff'); updHeader(); }
      return; }
    if (phase === 'sum') { const c = e.target.closest('.card[data-i]'); if (c) openDetail(+c.dataset.i, +c.dataset.f); return; }
    if (phase === 'reveal' || phase === 'shown') advance();
  });
  function key(e) { if ($('#modal')) return; if (e.key === 'Escape') { if (phase === 'sum') close(); else summary(false); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (phase === 'pack') autoTear(); else advance(); } }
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
        ${dupes > 0 ? `<button class="btn dark sm" data-act="rec1" data-i="${i}">${ico('recycle')}Recycler ${dupes} doublon${dupes > 1 ? 's' : ''} · +${fmt(recG)} F</button>` : ''}
      </div>`
    : `<p class="note" style="margin:0 0 12px">Tu ne possèdes pas encore cette commune.</p>
       <div class="row"><button class="btn gold sm" data-act="craft" data-i="${i}" ${S.francs >= cost ? '' : 'disabled'}>${ico('hammer')}Fabriquer · ${fmt(cost)} F</button>
       ${T && T.code === c.code ? `<span class="tag g">Mission ciblée en cours : ${T.prog}/${T.need}</span>` : `<button class="btn ghost sm" data-act="target" data-i="${i}" ${!T && S.mis.tokens > 0 ? '' : 'disabled'}>${ico('target')}Cibler · ${CFG.targetK[c.tier]} boosters du département</button>`}
       <button class="btn dark sm" data-act="openzone" data-dep="${c.dep}">Booster ${esc(c.depN)}</button></div>
       <p class="note">Tu as ${fmt(S.francs)} F · ${S.mis.tokens} mission${S.mis.tokens > 1 ? 's' : ''} ciblée${S.mis.tokens > 1 ? 's' : ''} disponible${S.mis.tokens > 1 ? 's' : ''}.</p>`}
    <p class="note" style="margin-top:18px">${p ? `Photo : ${esc(p.artist)} · ${esc(p.license)}${/^https:\/\//.test(p.page || '') ? '' : ''} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file.replace(/ /g, '_'))}" target="_blank" rel="noopener">source Wikimedia Commons</a>${/^https:\/\//.test(p.licenseUrl || '') ? ` · <a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener">licence</a>` : ''}.` : 'Illustration générée à partir des données de la commune ; ce n\'est pas une photographie.'} Données : INSEE, COG 2026 et populations légales.</p>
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
    body = `<div class="panel orn" style="margin:22px 0"><h3 class="h3">Ma vitrine</h3><p class="note" style="margin:0 0 16px">Tes 5 plus belles cartes, visibles des autres joueurs avec les profils publics (Phase 2).</p><div class="vit">${Array.from({length:5}, (_, k) => { const v = S.vit[k], i = v && D.byCode.get(v[0]); return i !== undefined && v ? `<div>${cardHTML(i, {f:v[1], serial:v[2], size:'sm'})}</div>` : '<div class="slot">Emplacement libre</div>'; }).join('')}</div></div>`;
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
    const g = vgrid($('#grid'), list, i => slotHTML(i), {min:innerWidth < 600 ? 140 : 168});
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

/* ---------- FranceDex ---------- */
const DX = {q:'', reg:'', sort:'no'};
function dexList() {
  const q = norm(DX.q.trim()), out = [];
  for (let i = 0; i < D.N; i++) { if (DX.reg && D.depReg[depOf(i)] !== DX.reg) continue; if (q && !D.key[i].includes(q)) continue; out.push(i); }
  const coll = new Intl.Collator('fr');
  if (DX.sort === 'nom') out.sort((a, b) => coll.compare(D.nom[a], D.nom[b])); else if (DX.sort === 'pop') out.sort((a, b) => D.pop[b] - D.pop[a]); else if (DX.sort === 'rar') out.sort((a, b) => D.tier[b] - D.tier[a] || a - b);
  return out;
}
function vDex() {
  return `<div class="sechead"><div><h2 class="h2">FranceDex des communes</h2><p class="lead">L'encyclopédie complète : ${fmt(D.N)} communes du Code officiel géographique 2026, ${fmt(OWNED)} découvertes.</p></div></div>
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
   <div class="mapwrap"><div class="panel" style="position:relative;padding:10px"><svg class="fmap" viewBox="-30 -30 ${MAPW + 60} ${MAPH + 60}" role="img" aria-label="Carte de progression par département"><defs><radialGradient id="mpool"><stop offset="0" stop-color="#ffd98a" stop-opacity=".8"/><stop offset=".4" stop-color="#e8a94a" stop-opacity=".25"/><stop offset="1" stop-color="#e8a94a" stop-opacity="0"/></radialGradient><pattern id="mh" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V14" stroke="#1b2b66" stroke-width="1.5"/></pattern></defs><rect x="-30" y="-30" width="${MAPW + 60}" height="${MAPH + 60}" fill="url(#mh)" opacity=".5"/><path d="${FRPATH}" fill="#0e1a48" stroke="#e8c46a" stroke-width="3" stroke-linejoin="round" opacity=".9"/>${dots}</svg>
     <div class="overseas">${over.map(d => { const b = bub(d); return `<button class="ov" data-act="godep" data-dep="${d}" style="--c:${REGCOL[D.depReg[d]]};--p:${b.p}"><b>${esc(D.depN[d])}</b><span>${b.h}/${b.n}</span></button>`; }).join('')}</div>
     <p class="note" style="margin:8px">Bulles placées sur les préfectures, sur un tracé simplifié de la France. Les contours réels des départements arriveront avec l'import géographique.</p></div>
    <div class="panel orn"><h3 class="h3">Progression par région</h3><div style="display:grid;gap:12px">${D.regs.map(r => { const h = regOwn[r] || 0, t = D.regList[r].length; return `<div><div class="row" style="justify-content:space-between;font-weight:700;font-size:14px"><span>${esc(D.regN[r])}</span><span class="note">${fmt(h)}/${fmt(t)}</span></div><div class="bar" style="margin-top:5px"><i style="width:${Math.max(pct(h, t), h ? .8 : 0)}%;background:${REGCOL[r]};box-shadow:0 0 10px ${REGCOL[r]}"></i></div></div>`; }).join('')}</div></div></div>`;
}

/* ---------- missions ---------- */
function vMissions() {
  refreshMissions();
  const T = S.mis.target, ti = T ? D.byCode.get(T.code) : -1;
  const sug = suggestTargets();
  return `<div class="sechead"><div><h2 class="h2">Missions</h2><p class="lead">Trois missions par jour, cumulables sur trois jours : aucune obligation de connexion. Les missions ciblées te permettent de viser une commune précise.</p></div></div>
   <div class="grid2"><div class="panel orn"><h3 class="h3">Missions du jour</h3>${S.mis.list.length ? S.mis.list.map(m => `<div class="mis"><div><b>${esc(m.t)}</b><div class="bar" style="margin-top:6px"><i style="width:${pct(m.prog, m.goal)}%"></i></div></div><span class="note">${m.prog}/${m.goal}</span>${m.prog >= m.goal ? `<button class="btn gold sm" data-act="mclaim" data-id="${m.id}">${m.rew.b ? '+' + m.rew.b + ' booster' : '+' + m.rew.f + ' F'}</button>` : `<span class="tag">${m.rew.b ? '+' + m.rew.b + ' booster' : '+' + m.rew.f + ' F'}</span>`}</div>`).join('') : '<p class="note">Toutes les missions sont faites. De nouvelles arrivent demain.</p>'}</div>
    <div class="panel orn"><h3 class="h3">Mission ciblée</h3><p class="note" style="margin:0 0 12px">${S.mis.tokens} mission${S.mis.tokens > 1 ? 's' : ''} ciblée${S.mis.tokens > 1 ? 's' : ''} disponible${S.mis.tokens > 1 ? 's' : ''} (une de plus chaque jour, trois au maximum). Choisis une commune manquante, puis ouvre des boosters de son département ou de sa région : elle est à toi au bout de ${CFG.targetK.join(', ').replace(/, (\d+)$/, ' ou $1')} boosters selon sa rareté.</p>
     ${T ? `<div class="row" style="align-items:flex-start;gap:16px"><div class="cq" style="width:150px">${cardHTML(ti, {size:'sm', missing:true})}</div><div style="flex:1;min-width:180px"><b>${esc(D.nom[ti])}</b><p class="note">${esc(D.depN[depOf(ti)])} · ${RAR[D.tier[ti]].n}</p><div class="bar"><i style="width:${pct(T.prog, T.need)}%"></i></div><p class="note">${T.prog}/${T.need} boosters du département ou de la région</p><div class="row"><button class="btn gold sm" data-act="openzone" data-dep="${depOf(ti)}">Ouvrir un booster ${esc(D.depN[depOf(ti)])}</button><button class="btn dark sm" data-act="tcancel">Abandonner</button></div></div></div>`
      : `<input class="in" id="tq" type="search" placeholder="Rechercher une commune manquante…" autocomplete="off" aria-label="Rechercher une commune à cibler"><div id="tres" class="row" style="margin-top:10px"></div>${sug.length ? `<p class="note" style="margin:16px 0 8px">Suggestions : les communes les plus rares qui manquent à ton département le plus avancé.</p><div class="row">${sug.map(i => `<button class="mini" style="--c:${RAR[D.tier[i]].c}" data-act="det" data-i="${i}">${esc(D.nom[i])} · ${RAR[D.tier[i]].n}</button>`).join('')}</div>` : ''}`}
    </div></div>
   <div class="panel" style="margin-top:16px"><h3 class="h3">Récompenses d'album</h3><p class="note" style="margin:0">Département complété : +${CFG.depReward.b} boosters et ${CFG.depReward.f} F · région : +${CFG.regReward.b} boosters et ${fmt(CFG.regReward.f)} F · collection thématique : +${CFG.themeReward.b} boosters et ${CFG.themeReward.f} F. À réclamer dans Collection › Albums et récompenses.</p></div>`;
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
    <div class="panel orn"><h3 class="h3">Garantie de nouveauté</h3><ul class="lead" style="margin:0;padding-left:20px;font-size:15px"><li>Les ${CFG.perPack - CFG.guarantee} premières cartes suivent les chances ci-contre, dans la zone du booster.</li><li>Les ${CFG.guarantee} dernières sont prises parmi les communes qui te manquent dans la zone : leur rareté est tirée avec les mêmes poids, limités aux raretés où il te manque encore des communes.</li><li>Quand la zone est complète, toutes les cartes suivent les chances normales.</li><li>Un booster départemental ne contient que des communes de son département ; une rareté absente du département est retirée et les autres chances sont recalculées (affichées sur la page Boosters).</li></ul></div>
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
   </div><div class="panel orn"><h3 class="h3">Sauvegarde</h3>
    <p class="note">${CANSAVE ? 'Progression enregistrée dans ce navigateur.' : "Ce navigateur refuse l'enregistrement local."} ${Cloud.status === 'cloud' ? 'Elle est aussi synchronisée avec ton compte Claude.' : ''}</p>
    <div class="row" style="margin:12px 0"><button class="btn dark sm" data-act="export">${ico('copy')}Copier ma sauvegarde</button><button class="btn dark sm" data-act="import">Importer</button></div>
    <textarea class="in hid" id="imp" placeholder="Colle ici une sauvegarde FranceDex" aria-label="Sauvegarde à importer"></textarea><div class="row hid" id="impok" style="margin-top:8px"><button class="btn gold sm" data-act="doimport">Valider l'import</button></div>
    <div class="setrow" style="border:0"><div><b>Recommencer</b><p>Efface la collection, les Francs et l'historique de cet appareil.</p></div><button class="btn dark sm" data-act="reset">Réinitialiser</button></div><claude-share></claude-share></div></div>`;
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
  if (PN.mode === 'blocked') return `<p class="note">Wikidata injoignable depuis cette page${PN.err ? ' (' + esc(PN.err) + ')' : ''}. Dans l'app Claude c'est normal : ouvre vmlrobin-stack.github.io/francedex.</p>`;
  if (PN.mode !== 'online') return '<p class="note">Vérification de l\'accès à Wikimedia…</p>';
  const f = PN.full, run = f && !f.end && PN.busy;
  return `<p class="note">Sur cet appareil : <b>${fmt(PN.found)}</b> communes avec photo vérifiée, <b>${fmt(PN.none)}</b> sans photo exploitable, <b>${fmt(Math.max(0, D.N - PN.found - PN.none))}</b> restant à traiter.${PN.err ? ' Dernière erreur : ' + esc(PN.err) + '.' : ''}</p>
   ${run ? `<div class="bar"><i style="width:${pct(f.done, f.total)}%"></i></div><p class="note">${fmt(f.done)} / ${fmt(f.total)} communes interrogées…</p>` : ''}
   <div class="row"><button class="btn gold sm" data-act="phall" ${run ? 'disabled' : ''}>Récupérer toutes les photos (≈ 15 min)</button><button class="btn dark sm" data-act="phexport" ${PN.found ? '' : 'disabled'}>Exporter le catalogue photo</button></div>
   <p class="note">Source : ${PN.backend === 'sparql' ? 'service SPARQL de Wikidata' : 'API de Wikidata'} puis Wikimedia Commons. Une requête à la fois, une par seconde au plus, en respectant les limites de Wikidata et de Commons. Le résultat reste sur cet appareil ; l'export (même format que scripts/fetch_photos.py) permet de l'intégrer au catalogue du site avec scripts/import_photo_export.py.</p>`;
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
const ROUTES = {accueil:vHome, boosters:vBoosters, collection:vCollection, dex:vDex, carte:vMap, missions:vMissions, probabilites:vOdds, parametres:vSettings, admin:vAdmin, marche:vLock, echanges:vLock, classements:vLock, evenements:vLock, boutique:vLock, profil:vLock};
const BINDS = {boosters:bindBoosters, collection:bindCollection, dex:bindDex, missions:bindMissions, admin:bindAdmin, parametres:bindSettings};

/* ================= actions ================= */
function act(a, el, e) {
  const i = el.dataset.i !== undefined ? +el.dataset.i : -1;
  switch (a) {
    case 'more': e.stopPropagation(); moreMenu(true); break;
    case 'snd': PREF.sound = !PREF.sound; savePref(); updHeader(); if (PREF.sound) SND.click(); break;
    case 'goboost': location.hash = '#boosters'; break;
    case 'gomis': location.hash = '#missions'; break;
    case 'quick': BSEL.type = 'nat'; if (packsAvail()) doOpen(1, 'free'); else location.hash = '#boosters'; break;
    case 'btype': BSEL.type = el.dataset.v; SND.click(); render(); break;
    case 'bthm': BSEL.thm = el.dataset.v; render(); break;
    case 'open': doOpen(+el.dataset.n || 1, 'free'); break;
    case 'buy': confirmBox('Acheter un booster', `Dépenser ${fmt(CFG.packPrice)} F (monnaie virtuelle) pour un booster ${esc(zoneOf(BSEL).name)} ?`, 'Acheter et ouvrir', () => doOpen(1, 'francs')); break;
    case 'openzone': closeModal(); BSEL = Object.assign(BSEL, {type:'dep', dep:el.dataset.dep}); location.hash = '#boosters'; if (cur === 'boosters') render(); break;
    case 'close': closeModal(); break;
    case 'det': openDetail(i, el.dataset.f !== undefined ? +el.dataset.f : -1); break;
    case 'showf': openDetail(i, +el.dataset.f); break;
    case 'flipd': { const c = $('#modal .card'); if (c) { c.classList.toggle('flip'); SND.flip(); } break; }
    case 'fav': { const k = D.code[i]; if (S.fav[k]) delete S.fav[k]; else S.fav[k] = 1; save(); openDetail(i); break; }
    case 'vit': { const k = D.code[i], j = S.vit.findIndex(v => v[0] === k); if (j >= 0) S.vit.splice(j, 1); else { if (S.vit.length >= 5) { toast('Vitrine pleine.'); break; } S.vit.push([k, +el.dataset.f || 0, 0]); } save(); openDetail(i); break; }
    case 'rec1': { const L = recycleCandidates().filter(x => x[0] === i); const r = Backend.recycle(L); SND.coin(); toast(`+${fmt(r.gain)} F`); openDetail(i); updHeader(); break; }
    case 'recall': { const L = recycleCandidates(), g = L.reduce((s, [ii, f, k]) => s + k * recv(ii, f), 0), n = L.reduce((s, x) => s + x[2], 0); confirmBox('Recycler les doublons', `${fmt(n)} cartes seront recyclées contre ${fmt(g)} F. Le meilleur exemplaire de chaque commune est conservé.`, `Recycler · +${fmt(g)} F`, () => { Backend.recycle(L); SND.coin(); toast(`+${fmt(g)} F`); render(); }); break; }
    case 'craft': { const r = Backend.craft(i); if (r.err) { toast(r.err); break; } SND.reveal(D.tier[i]); toast(`${D.nom[i]} rejoint ton album !`); openDetail(i); updHeader(); break; }
    case 'target': { const r = Backend.setTarget(i); if (r.err) { toast(r.err); break; } toast(`Mission ciblée : ouvre ${CFG.targetK[D.tier[i]]} boosters de ${D.depN[depOf(i)]}.`); openDetail(i); break; }
    case 'tcancel': Backend.cancelTarget(); render(); break;
    case 'mclaim': { const r = Backend.claimMission(+el.dataset.id); if (r.err) { toast(r.err); break; } SND.coin(); toast(r.rew.b ? `+${r.rew.b} booster` : `+${r.rew.f} F`); render(); break; }
    case 'claim': { const r = Backend.claim(el.dataset.k); if (r.err) { toast(r.err); break; } SND.reveal(4); toast(`Album complété : +${r.rew.b} boosters et ${fmt(r.rew.f)} F`); render(); break; }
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
  recount(); refreshMissions(); tick();
  if (S.migrated && !LS.get(SAVE_KEY)) save(true);
  shell(); addEventListener('hashchange', route); route(); BG.init();
  if (S.migrated) setTimeout(() => { S.migratedSeen = 1; save(); }, 4000);
  setInterval(() => { tick(); updHeader(); $$('.cd').forEach(el => el.textContent = hm(nextIn())); }, 30000);
  if (!S.stats.opened && !OWNED) setTimeout(() => toast(`Bienvenue ! ${CFG.welcome} boosters de bienvenue t'attendent.`), 900);
  setTimeout(() => Cloud.init(() => { render(); updHeader(); toast('Progression synchronisée depuis ton compte'); }), 0);
  let rt = 0;
  PN.onUpdate = codes => { if (codes.length) swapCodes(codes); clearTimeout(rt); rt = setTimeout(() => { if ((cur === 'admin' || cur === 'accueil') && !$('#op') && !$('#modal') && !(document.activeElement && document.activeElement.matches('input'))) { const y = scrollY; render(); scrollTo(0, y); } }, codes.length ? 4000 : 50); };
  PN.init();
}
boot();
