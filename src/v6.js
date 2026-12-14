/* ================= v6 : ta commune, événement de la semaine, partage de cartes, statistiques anonymes ================= */

/* ---------- statistiques anonymes : compteurs par jour envoyés au serveur, sans cookie ni identifiant ---------- */
const TRACK_OFF = /[?&]test\b/.test(location.search) || /^(localhost|127\.|\[::1\])/.test(location.hostname) || !!window.FDX_PREVIEW;
function track(ev, n = 1) {
  if (TRACK_OFF || IN_CLAUDE()) return;
  try { fetch(NET.url + '/rest/v1/rpc/track', {method:'POST', keepalive:true, headers:{apikey:NET.key, 'Content-Type':'application/json'}, body:JSON.stringify({p_ev:ev, p_n:n})}).catch(() => {}); } catch (_) {}
}
function trackVisit() {
  const today = dayKey(), first = LS.get('bourgade.first');
  if (!first) { LS.set('bourgade.first', today); track('nouveau'); }
  if (LS.get('bourgade.vu') !== today) { LS.set('bourgade.vu', today); track('visite'); }
  if (first) { const n = dayDiff(first, today);
    if (n === 1 && !LS.get('bourgade.j1')) { LS.set('bourgade.j1', 1); track('retour_j1'); }
    if (n >= 7 && !LS.get('bourgade.j7')) { LS.set('bourgade.j7', 1); track('retour_j7'); } }
}

/* ---------- choisir sa commune ---------- */
const homePickHTML = (id, val = '') => `<div class="hpick"><input class="in" id="${id}" type="search" placeholder="Nom de ta commune…" autocomplete="off" value="${esc(val)}" aria-label="Chercher ta commune"><div class="hres" id="${id}r" role="listbox"></div></div>`;
function homeSearch(q) {
  const s = norm(q.trim()); if (s.length < 2) return [];
  const a = [], b = []; for (let i = 0; i < D.N && a.length < 8; i++) { const k = D.key[i]; if (k.startsWith(s)) a.push(i); else if (b.length < 8 && k.includes(s)) b.push(i); }
  return a.concat(b).slice(0, 8).sort((x, y) => (norm(D.nom[x]) === s ? -1 : 0) - (norm(D.nom[y]) === s ? -1 : 0));
}
function bindHomePick(id, onPick) {
  const inp = $('#' + id), out = $('#' + id + 'r'); if (!inp || !out) return; let t = 0;
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => {
    const L = homeSearch(inp.value);
    out.innerHTML = L.map(i => `<button type="button" class="mini" style="--c:${RAR[D.tier[i]].c}" data-pick="${i}">${esc(D.nom[i])} · ${esc(depOf(i))}</button>`).join('') || (inp.value.trim().length >= 2 ? '<span class="note">Aucune commune ne correspond.</span>' : '');
  }, 120); });
  out.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const i = +b.dataset.pick; inp.value = D.nom[i]; out.innerHTML = ''; onPick(i); });
}
async function chooseHome(i) {
  const r = await Backend.setHome(i);
  if (r.err) { toast(r.err); return false; }
  track('commune'); SND.reveal && SND.reveal(D.tier[i]);
  toast(r.gift ? `${D.nom[i]} est ta commune : sa carte rejoint ton album !` : `${D.nom[i]} est maintenant ta commune.`);
  closeModal(); render(); updHeader(); return true;
}
function homeTileHTML() {
  if (!S.home || !D.byCode.has(S.home)) return `<div class="tile hometile"><h3>Ta commune</h3><p class="note" style="margin:0 0 10px">Choisis la commune où tu vis (ou celle de ton cœur) : tu reçois sa carte en cadeau${Online.on ? ' et tu entres dans le classement de ton département' : ''}.</p>${homePickHTML('hp')}</div>`;
  const i = D.byCode.get(S.home), d = depOf(i);
  return `<div class="tile hometile"><h3>Ta commune</h3><div class="row" style="gap:14px;align-items:center;flex-wrap:nowrap"><div class="cq" style="width:92px;flex:none">${cardHTML(i, {f:Math.max(0, bestFin(i)), size:'sm', missing:!has(i)})}</div>
    <div style="min-width:0"><b style="font-size:18px">${esc(D.nom[i])}</b><p class="note" style="margin:2px 0 10px">${esc(D.depN[d])} · ${fmt(depOwn[d] || 0)}/${fmt(D.depCount[d])} communes du département</p>
    <div class="row">${Online.on ? `<button class="btn dark sm" data-act="godeprank">${ico('trophy')}Classement du ${esc(d)}</button>` : `<a class="btn dark sm" href="#compte">${ico('trophy')}Classement du ${esc(d)}</a>`}<button class="btn dark sm" data-act="openzone" data-dep="${d}">Booster ${esc(D.depN[d])}</button></div></div></div></div>`;
}
function homeChangeBox() {
  modal(`<h2 class="h2" style="font-size:26px;margin-right:40px">Changer de commune</h2><p class="note">Tu peux changer une fois tous les 30 jours. La carte n'est offerte que la première fois.</p>${homePickHTML('hpc')}`, true);
  bindHomePick('hpc', i => confirmBox('Changer de commune ?', `${esc(D.nom[i])} (${esc(D.depN[depOf(i)])}) deviendra ta commune. Prochain changement possible dans 30 jours.`, 'Confirmer', () => chooseHome(i)));
  setTimeout(() => { const x = $('#hpc'); if (x) x.focus(); }, 50);
}

/* ---------- événement de la semaine ---------- */
const evLeft = () => { const ms = Math.max(0, evEnds() - now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return d ? `${d} j ${h} h` : hm(ms); };
function eventHTML(compact) {
  const E = evState(), r = E.reg, rn = D.regN[r] || r, de = (D.regDe && D.regDe[r]) || 'de ' + rn, done = E.missions.filter(m => m.claimed).length;
  const rows = E.missions.map(m => { const t = (EVM.find(x => x.k === m.k) || {t:m.k}).t, rw = [m.b ? `+${m.b} boosters` : '', m.f ? `+${fmt(m.f)} F` : ''].filter(Boolean).join(' · ');
    return `<div class="goal" style="margin:8px 0 0"><div class="gt"><b>${m.claimed ? '✓ ' : ''}${esc(t)}</b><span>${fmt(m.prog)}/${fmt(m.goal)} · ${rw}</span>${m.claimed ? '' : `<div class="bar"><i style="width:${pct(m.prog, m.goal)}%"></i></div>`}</div>${m.prog >= m.goal && !m.claimed ? `<button class="btn gold sm" data-act="evclaim" data-k="${m.k}">Récupérer</button>` : ''}</div>`; }).join('');
  return `<div class="${compact ? 'tile' : 'panel orn'} evtile" style="--ec:${REGCOL[r] || '#4f6bff'}"><div class="evhead"><span class="tag g">Événement de la semaine</span><span class="note">se termine dans ${evLeft()}</span></div>
    <h3>La semaine ${esc(de)}</h3><p class="note" style="margin:4px 0 6px"><b style="color:var(--goldl)">XP ×2</b> sur toutes les communes ${esc(de)} · ${done}/3 défis réussis${done === 3 ? ' · trophée gagné !' : ' · trophée à la clé'}</p>
    ${rows}<button class="btn ghost sm" data-act="evopen" style="margin-top:12px;width:100%">${ico('pack')}Ouvrir un booster ${esc(rn)}</button>
    ${E.trophies && E.trophies.length ? `<p class="note" style="margin:10px 0 0">Trophées : ${E.trophies.map(t => esc(D.regN[t.reg] || t.reg)).join(', ')}</p>` : ''}</div>`;
}

/* ---------- partager une carte en image (1080 × 1350, crédit photo inclus) ---------- */
function loadImg(src, cors) { return new Promise(res => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; setTimeout(() => res(null), 15000); }); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
async function cardImage(i, f, s, noPhoto) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('800 70px Outfit'), document.fonts.load('600 30px Outfit'), document.fonts.load('700 44px Cinzel')]); } catch (_) {}
  const t = D.tier[i], col = RAR[t].c, p = photoOf(i);
  g.fillStyle = '#05060f'; g.fillRect(0, 0, W, H);
  let gr = g.createRadialGradient(W / 2, 560, 60, W / 2, 560, 720); gr.addColorStop(0, col + '88'); gr.addColorStop(1, '#05060f00'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createRadialGradient(W / 2, -200, 50, W / 2, -200, 700); gr.addColorStop(0, 'rgba(58,78,190,.55)'); gr.addColorStop(1, 'rgba(58,78,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // en-tête : emblème et nom du jeu
  const em = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(EMBLEM.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
  g.font = '700 46px Cinzel, Georgia, serif'; g.textBaseline = 'middle'; const tw = g.measureText('BOURGADE').width, hx = (W - tw - 76) / 2;
  if (em) g.drawImage(em, hx, 52, 60, 60); g.fillStyle = '#f2c66d'; g.fillText('BOURGADE', hx + 76, 84);
  // la carte
  const cw = 700, ch = 980, cx = (W - cw) / 2, cy = 150;
  g.save(); g.shadowColor = col; g.shadowBlur = 70; rrect(g, cx, cy, cw, ch, 40); g.fillStyle = '#0b0f24'; g.fill(); g.restore();
  g.save(); rrect(g, cx, cy, cw, ch, 40); g.clip();
  let photo = null, credit = '';
  if (!noPhoto && !PHOTO_BLOCKED.v) {
    const src = artSrc(i, 500); if (src) { photo = await loadImg(src, true); if (!photo) photo = await loadImg(src + (src.includes('?') ? '&' : '?') + 'partage=1', true); }
    credit = p ? `Photo : ${String(p.artist).replace(/\s+/g, ' ').slice(0, 48)} · ${p.license} · Wikimedia Commons` : 'Vue aérienne © IGN · Licence Ouverte';
  }
  if (photo) { const ar = photo.width / photo.height, tr = cw / ch; let sw = photo.width, sh = photo.height, sx = 0, sy = 0;
    if (ar > tr) { sw = sh * tr; sx = (photo.width - sw) / 2; } else { sh = sw / tr; sy = (photo.height - sh) / 2; } g.drawImage(photo, sx, sy, sw, sh, cx, cy, cw, ch); }
  else { gr = g.createLinearGradient(cx, cy, cx + cw, cy + ch); gr.addColorStop(0, col); gr.addColorStop(1, '#141a3a'); g.fillStyle = gr; g.fillRect(cx, cy, cw, ch); credit = ''; }
  gr = g.createLinearGradient(0, cy + ch * .45, 0, cy + ch); gr.addColorStop(0, 'rgba(5,6,15,0)'); gr.addColorStop(1, 'rgba(5,6,15,.92)'); g.fillStyle = gr; g.fillRect(cx, cy, cw, ch);
  g.restore();
  g.lineWidth = 10; g.strokeStyle = col; rrect(g, cx + 5, cy + 5, cw - 10, ch - 10, 36); g.stroke();
  if (f) { g.lineWidth = 3; g.strokeStyle = '#ffe9b0'; rrect(g, cx + 18, cy + 18, cw - 36, ch - 36, 26); g.stroke(); }
  // textes de la carte
  const nm = D.nom[i]; let fs = 78; g.font = `800 ${fs}px Outfit, system-ui, sans-serif`; while (g.measureText(nm).width > cw - 90 && fs > 36) { fs -= 2; g.font = `800 ${fs}px Outfit, system-ui, sans-serif`; }
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(nm, cx + 45, cy + ch - (credit ? 150 : 120));
  g.font = '600 32px Outfit, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.82)'; g.fillText(`${D.depN[depOf(i)]} · ${D.code[i]}`, cx + 45, cy + ch - (credit ? 102 : 72));
  const lab = RAR[t].n + (f ? ' · ' + FIN[f].s + (s ? ' n° ' + serialTxt(f, s) : '') : '');
  g.font = '800 30px Outfit, system-ui, sans-serif'; const lw = g.measureText(lab).width + 44;
  rrect(g, cx + 45, cy + 40, lw, 56, 28); g.fillStyle = col; g.fill(); g.fillStyle = '#0b0f24'; g.textBaseline = 'middle'; g.fillText(lab, cx + 67, cy + 69);
  if (credit) { g.font = '500 21px Outfit, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.7)'; g.textBaseline = 'alphabetic'; let c = credit; while (g.measureText(c).width > cw - 90 && c.length > 10) c = c.slice(0, -2); g.fillText(c === credit ? c : c + '…', cx + 45, cy + ch - 48); }
  // pied
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '600 34px Outfit, system-ui, sans-serif'; g.fillStyle = '#a3a9c6'; g.fillText('Toutes les communes de France en cartes', W / 2, 1218);
  g.font = '800 36px Outfit, system-ui, sans-serif'; g.fillStyle = '#ffe9b0'; g.fillText(SITE.replace(/^https:\/\//, '').replace(/\/$/, ''), W / 2, 1276);
  try { return await new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error('vide')), 'image/jpeg', .9); } catch (e) { rej(e); } }); }
  catch (e) { return noPhoto ? null : cardImage(i, f, s, true); }   // photo refusée par son serveur : image sans photo
}
async function shareCard(i, f = 0, s = 0) {
  if (Online.busy) return; netWait(true);
  let blob = null; try { blob = await cardImage(i, f, s); } catch (_) {} netWait(false);
  if (!blob) { toast('Impossible de préparer l\'image sur cet appareil.'); return; }
  track('partage');
  const url = SITE + (Online.on && Online.me ? '#ami=' + Online.me.friend_code : ''), name = 'bourgade-' + norm(D.nom[i]).replace(/[^a-z0-9]+/g, '-') + '.jpg';
  const text = `J'ai ${has(i) ? 'eu' : 'repéré'} ${D.nom[i]} (${RAR[D.tier[i]].n}) sur Bourgade, toutes les communes de France en cartes ! ${url}`;
  const file = new File([blob], name, {type:'image/jpeg'});
  if (navigator.canShare && navigator.canShare({files:[file]})) { try { await navigator.share({files:[file], text}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(blob);
  modal(`<h2 class="h2" style="font-size:26px;margin-right:40px">Partager ${esc(D.nom[i])}</h2><img src="${u}" alt="Carte ${esc(D.nom[i])}" style="width:100%;max-width:420px;display:block;margin:12px auto;border-radius:18px">
    <div class="row" style="justify-content:center"><a class="btn gold" href="${u}" download="${name}">Télécharger l'image</a><button class="btn dark" data-act="sharecopy" data-t="${esc(text)}">${ico('copy')}Copier le message</button></div>
    <p class="note" style="text-align:center">Publie l'image avec le message : le lien mène au jeu${Online.on ? ' et à ton code ami' : ''}.</p>`, true);
}

/* ---------- statistiques (administrateur) ---------- */
let STATS = null;
function vStats() {
  if (!Online.on || !Online.me || Online.me.role !== 'admin') return `<div class="panel" style="margin:30px auto;max-width:640px"><h2 class="h2">Statistiques</h2><p class="lead">Page réservée à l'administrateur du jeu.</p></div>`;
  if (!STATS) return '<p class="note" style="padding:30px">Chargement des statistiques…</p>';
  const T = STATS.total, days = STATS.days, ev = (d, k) => (d.ev && d.ev[k]) || 0, mx = Math.max(1, ...days.map(d => ev(d, 'visite')));
  return `<div class="sechead"><div><h2 class="h2">Statistiques</h2><p class="lead">Compteurs anonymes par jour : aucune donnée personnelle, aucun cookie. Les visites comptent un appareil une fois par jour.</p></div></div>
   <div class="databar"><div><b>${fmt(T.comptes)}</b><span>comptes</span></div><div><b>${fmt(T.boosters)}</b><span>boosters ouverts en ligne</span></div><div><b>${fmt(T.echanges)}</b><span>échanges</span></div><div><b>${fmt(T.ventes)}</b><span>ventes au marché</span></div><div><b>${fmt(T.amities)}</b><span>amitiés</span></div></div>
   <div class="panel" style="margin-top:16px"><div class="scroll"><table class="stats"><thead><tr><th>Jour</th><th>Visites</th><th class="n">Nouveaux</th><th class="n">Retour J+1</th><th class="n">Retour J+7</th><th class="n">Boosters</th><th class="n">Comptes</th><th class="n">Joueurs en ligne</th><th class="n">Partages</th></tr></thead><tbody>
   ${days.map(d => `<tr><td>${new Date(d.day + 'T12:00:00').toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'})}</td><td><span class="sbar"><i style="width:${Math.round(ev(d, 'visite') / mx * 100)}%"></i></span>${fmt(ev(d, 'visite'))}</td><td class="n">${fmt(ev(d, 'nouveau'))}</td><td class="n">${fmt(ev(d, 'retour_j1'))}</td><td class="n">${fmt(ev(d, 'retour_j7'))}</td><td class="n">${fmt(ev(d, 'booster'))}</td><td class="n">${fmt(d.comptes)}</td><td class="n">${fmt(d.actifs)}</td><td class="n">${fmt(ev(d, 'partage'))}</td></tr>`).join('')}
   </tbody></table></div><p class="note">« Boosters » compte tous les boosters ouverts (invités compris) ; « Joueurs en ligne » ceux qui ont ouvert un booster avec un compte ce jour-là.</p></div>`;
}
async function bindStats() { if (!Online.on || !Online.me || Online.me.role !== 'admin' || STATS) return; try { STATS = await Online.rpc('admin_stats', {p_days:30}); if (cur === 'stats') render(); } catch (e) { toast(e.message); } }

function actV6(a, el, e) {
  switch (a) {
    case 'evclaim': (async () => { const r = await Backend.claimEvent(el.dataset.k); if (r.err) { toast(r.err); return; } SND.coin && SND.coin(); toast(`Défi réussi : +${r.rew.b} boosters et ${fmt(r.rew.f)} F${r.trophy ? ' · trophée de la semaine gagné !' : ''}`); render(); updHeader(); })(); return true;
    case 'evopen': BSEL = Object.assign(BSEL, {type:'reg', reg:evState().reg}); if (cur === 'boosters') render(); else location.hash = '#boosters'; return true;
    case 'godeprank': FRD.tab = 'classement'; FRD.rank = 'dep'; FRD.lb = {}; location.hash = '#amis'; if (cur === 'amis') render(); return true;
    case 'homechg': homeChangeBox(); return true;
    case 'share': shareCard(+el.dataset.i, +el.dataset.f || 0, +el.dataset.s || 0); return true;
    case 'sharecopy': { const t = el.dataset.t; try { navigator.clipboard.writeText(t).then(() => toast('Message copié'), () => toast(t)); } catch (_) { toast(t); } return true; }
  }
  return false;
}
