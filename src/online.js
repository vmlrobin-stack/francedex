/* ================= Bourgade en ligne : comptes, amis, échanges, classements (Supabase, offre gratuite) =================
   En ligne, le serveur est seul juge : chaque action appelle une fonction SQL qui vérifie tout (supabase/online.sql).
   S n'est alors qu'un miroir de l'état serveur, rafraîchi après chaque action ; rien n'est enregistré localement
   à part les préférences d'affichage (favoris, vitrine). La partie invitée reste intacte sur l'appareil. */
const NET = {url:'https://jzksymrhldlrjbyplyli.supabase.co', key:'sb_publishable_rE2UoemFAQi7OWTIWfSSNA_jgVC-EoY'};
const SESS_KEY = 'patelin.session' + PV;
const NET_ERR = [
  [/invalid login credentials|invalid_credentials/i, 'E-mail ou mot de passe incorrect.'],
  [/already registered|already exists|user_already_exists|email_exists/i, 'Un compte existe déjà avec cet e-mail : connecte-toi.'],
  [/weak_password|password should|at least \d+ char/i, 'Mot de passe trop faible : 8 caractères au moins, pas trop simple.'],
  [/email_address_invalid|invalid format|validate email/i, 'Adresse e-mail invalide.'],
  [/rate.?limit|too many|over_request_rate_limit|over_email_send_rate_limit/i, 'Trop de tentatives : réessaie dans quelques minutes.'],
  [/signups? not allowed|signup_disabled/i, 'Les inscriptions sont fermées pour le moment.'],
  [/email not confirmed|email_not_confirmed/i, 'Adresse e-mail non confirmée.'],
  [/refresh.?token|session_not_found|jwt expired|bad_jwt/i, 'Session expirée : reconnecte-toi.'],
  [/permission denied|42501/i, 'Action refusée par le serveur.']];
function netErr(j, status) {
  if (j && j.code === 'P0001' && j.message) return j.message;                 // messages des fonctions de jeu (en français)
  const txt = j ? [j.message, j.msg, j.error_description, j.error, j.error_code, j.code].filter(Boolean).join(' ') : '';
  for (const [re, fr] of NET_ERR) if (re.test(txt)) return fr;
  if (status === 429) return 'Trop de tentatives : réessaie dans quelques minutes.';
  if (status >= 500) return 'Le serveur rencontre un problème : réessaie dans un instant.';
  return 'Le serveur a refusé la demande' + (status ? ' (' + status + ')' : '') + '.';
}
const Online = {
  sess:null, on:false, me:null, need:'', tradesIn:0, skew:0, synced:0, busy:false, err:'',
  init() { try { this.sess = LS.get(SESS_KEY) || null; } catch (_) { this.sess = null; } },
  keep() { if (this.sess) LS.set(SESS_KEY, this.sess); else LS.del(SESS_KEY); },
  async http(path, body, tok) {
    const h = {apikey:NET.key, 'Content-Type':'application/json'}; if (tok) h.Authorization = 'Bearer ' + tok;
    let r; try { r = await fetch(NET.url + path, {method:'POST', headers:h, body:JSON.stringify(body || {})}); }
    catch (_) { const e = new Error('Serveur injoignable : vérifie ta connexion.'); e.net = true; throw e; }
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (_) {}
    if (!r.ok) { const e = new Error(netErr(j, r.status)); e.status = r.status; throw e; }
    return j;
  },
  setSess(j) {
    this.sess = {at:j.access_token, rt:j.refresh_token, exp:j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      uid:j.user ? j.user.id : (this.sess || {}).uid, email:j.user ? j.user.email : (this.sess || {}).email};
    this.keep();
  },
  async token(force) {
    if (!this.sess) return null;
    if (force || this.sess.exp * 1000 - Date.now() < 90e3) {
      try { this.setSess(await this.http('/auth/v1/token?grant_type=refresh_token', {refresh_token:this.sess.rt})); }
      catch (e) { if (e.net) throw e; this.sess = null; this.keep(); this.drop(); throw new Error('Session expirée : reconnecte-toi.'); }
    }
    return this.sess.at;
  },
  async rpc(fn, args) {
    const tok = await this.token(); if (!tok) throw new Error('Connecte-toi pour jouer en ligne.');
    try { return await this.http('/rest/v1/rpc/' + fn, args, tok); }
    catch (e) { if (e.status === 401) return this.http('/rest/v1/rpc/' + fn, args, await this.token(true)); throw e; }
  },
  async signUp(email, pw, pseudo) {
    const free = await this.http('/rest/v1/rpc/pseudo_available', {p_pseudo:pseudo});
    if (!free) throw new Error('Ce pseudo est déjà pris.');
    const j = await this.http('/auth/v1/signup', {email, password:pw});
    if (!j || !j.access_token) throw new Error('Compte créé : confirme ton adresse e-mail, puis connecte-toi.');
    this.setSess(j);
    return this.start(await this.rpc('create_player', {p_pseudo:pseudo}));
  },
  async signIn(email, pw) { this.setSess(await this.http('/auth/v1/token?grant_type=password', {email, password:pw})); return this.start(await this.rpc('get_state')); },
  async choosePseudo(pseudo) { return this.start(await this.rpc('create_player', {p_pseudo:pseudo})); },
  signOut() { const t = this.sess && this.sess.at; this.sess = null; this.keep(); if (t) this.http('/auth/v1/logout', {}, t).catch(() => {}); this.drop(); },
  drop() {                                    // retour à la partie invitée de cet appareil
    const was = this.on; this.on = false; this.me = null; this.need = ''; this.tradesIn = 0; FRD.reset();
    if (was) { S = migrate(LS.get(SAVE_KEY)) || fresh(); recount(); refreshMissions(); tick(); }
  },
  start(st) {
    if (!st || !st.player) { this.need = 'pseudo'; this.on = false; return 'pseudo'; }
    this.need = ''; this.apply(st); return 'ok';
  },
  async boot() {
    this.init(); if (!this.sess) return;
    try { this.start(await Promise.race([this.rpc('get_state'), new Promise((_, rej) => setTimeout(() => rej(new Error('Serveur trop lent : partie invitée en attendant.')), 12000))])); }
    catch (e) { this.err = e.message; setTimeout(() => toast(e.message.startsWith('Session') ? e.message : 'Compte injoignable (' + e.message.replace(/\.$/, '') + ') : tu joues en invité pour l\'instant.'), 1200); }
  },
  async refresh() {
    if (!this.on || this.busy) return;
    try { const st = await this.rpc('get_state'); if (!this.busy) { this.apply(st); if (!$('#op') && !$('#modal') && !(document.activeElement && document.activeElement.matches('input'))) render(); updHeader(); } } catch (_) {}
  },
  soon() { clearTimeout(this.st); this.st = setTimeout(() => this.refresh(), 400); },
  apply(st) {
    const p = st.player, s = fresh();
    this.skew = Date.now() - (st.now || Date.now()); this.synced = Date.now(); this.on = true;
    s.online = p.id; s.created = now(); s.xpv = 1;
    for (const [code, f, q, t] of st.own) { if (!D.byCode.has(code)) continue; const a = s.own[code] || (s.own[code] = [0, 0, 0, 0, 0, 0]); a[f] = q; if (!s.t0[code] || t < s.t0[code]) s.t0[code] = t; }
    s.lim = st.lim.filter(x => D.byCode.has(x[0]));
    s.claimed = {}; st.albums.forEach(k => { s.claimed[k] = 1; });
    s.ach = {}; st.ach.forEach(k => { s.ach[k] = 1; });
    s.hist = st.hist.map(h => { const z = zoneOf(zoneSel(h.zone)); return {t:h.t, name:z.name, sub:z.sub, c:h.cards.filter(c => D.byCode.has(c.code)).map(c => [c.code, c.finish, c.serial || 0, c.new ? 1 : 0])}; });
    const cos = LS.get('patelin.cos.' + p.id) || {}; s.fav = cos.fav || {}; s.seen = cos.seen || {};
    s.vit = (p.showcase || []).filter(v => D.byCode.has(v[0])).map(v => [v[0], v[1], 0]);
    S = s; this.player(p); this.missions(st.missions || []); this.tradesIn = st.trades_in || 0; this.event = st.event || null; this.pom = st.pom || null; recount(); marketNews(st.market_news);
  },
  player(p) {
    this.me = p; S.francs = p.francs; S.free = p.free_packs; S.freeT = p.free_t + this.skew; S.bonus = p.bonus_packs; S.xp = p.xp; S.pity = p.pity;
    S.stats.opened = p.packs_opened; S.day = p.day_last ? {d:p.day_last, n:p.day_streak} : {d:'', n:0};
    S.mis.tokens = p.tokens; S.mis.target = p.target_code ? {code:p.target_code, need:p.target_need, prog:p.target_prog, t:now()} : null;
    S.home = p.home || null; S.homeAt = p.home_set_at || 0;
  },
  missions(L) {
    S.mis.day = dayKey();
    S.mis.list = L.filter(m => !m.claimed).map(m => ({id:['open', 'disc', 'zone'].indexOf(m.k) + 1, k:m.k, t:(MKINDS.find(x => x.k === m.k) || {t:m.k}).t, goal:m.goal, prog:m.prog, rew:{b:m.b, f:m.f}}));
  }};
// Zones : même codage que le serveur (thm:<masque de drapeaux>)
const zoneStr = sel => sel.type === 'reg' ? 'reg:' + sel.reg : sel.type === 'dep' ? 'dep:' + sel.dep : sel.type === 'thm' ? 'thm:' + (THEMES.find(t => t.k === sel.thm) || {f:0}).f : 'nat';
function zoneSel(z) {
  const [t, v] = String(z).split(':');
  if (t === 'reg') return {type:'reg', reg:v}; if (t === 'dep') return {type:'dep', dep:v};
  if (t === 'thm') { const th = THEMES.find(x => String(x.f) === v); if (th) return {type:'thm', thm:th.k}; }
  return {type:'nat'};
}
async function guard(fn) { if (Online.busy) return {err:'Un instant…'}; Online.busy = true; netWait(true); try { return await fn(); } catch (e) { Online.soon(); return {err:e.message}; } finally { Online.busy = false; netWait(false); } }
function netWait(on) {
  clearTimeout(netWait.t); const el = $('#netw');
  if (!on) { if (el) el.remove(); return; }
  netWait.t = setTimeout(() => { if (!$('#netw')) { const d = document.createElement('div'); d.id = 'netw'; d.setAttribute('role', 'status'); d.innerHTML = '<i></i><span>Connexion au serveur…</span>'; document.body.appendChild(d); } }, 250);
}
const BackendOnline = {
  openPacks(sel, n, pay) {
    const z = zoneOf(sel); if (z.pending || !z.idx.length) return {err:'Ce booster attend ses données.'};
    if (pay === 'free' && z.prestige) return {err:`Booster de prestige : il s'achète ${fmt(z.price)} F, les boosters gratuits ne s'y appliquent pas.`};
    if (pay === 'free' && packsAvail() < n) return {err:'Pas assez de boosters disponibles.'};
    if (pay !== 'free' && S.francs < z.price * n) return {err:'Pas assez de Francs.'};
    return guard(async () => {
      const r = await Online.rpc('open_packs', {p_zone:zoneStr(sel), p_paid:pay === 'free' ? 'free' : 'francs', p_n:n}), t = now();
      const lv0 = lvOf(r.xp0); let xp = 0;
      const packs = r.packs.map(cards => cards.filter(c => D.byCode.has(c.code)).map(c => {
        const i = D.byCode.get(c.code); addCard(i, c.finish, c.serial || 0, t); xp += c.xp || 0; return {i, f:c.finish, s:c.serial || 0, isNew:!!c.new, xp:c.xp || 0};
      }));
      packs.forEach(cards => { S.hist.unshift({t, name:z.name, sub:z.sub, c:cards.map(x => [D.code[x.i], x.f, x.s, x.isNew ? 1 : 0])}); }); S.hist.length = Math.min(S.hist.length, 40);
      if (r.target && D.byCode.has(r.target.code)) { const i = D.byCode.get(r.target.code); if (r.target.done) { addCard(i, 0, 0, t); TARGET_DONE = {i}; } else if (r.target.already) TARGET_DONE = {i, already:true}; }
      Online.player(r.player); Online.missions(r.missions || []); if (r.event) Online.event = r.event;
      return {packs, z, prog:{xp, lv0, lv1:lvOf(S.xp), ups:r.ups || []}};
    });
  },
  daily() { return guard(async () => { const r = await Online.rpc('claim_daily'); S.day = {d:dayKey(), n:r.streak}; S.bonus += r.boosters; S.francs += r.francs; return {ok:true, n:r.streak, r:{b:r.boosters, f:r.francs}}; }); },
  craft(i) {
    if (has(i)) return {err:'Déjà possédée.'}; if (S.francs < CFG.craft[D.tier[i]]) return {err:'Pas assez de Francs.'};
    return guard(async () => { const r = await Online.rpc('craft_card', {p_code:D.code[i]}); S.francs = r.francs; addCard(i, 0, 0); return {ok:true}; });
  },
  recycle(list) {
    return guard(async () => {
      let gain = 0, n = 0;
      for (let k = 0; k < list.length; k += 4000) {
        const part = list.slice(k, k + 4000), r = await Online.rpc('recycle_cards', {p_items:part.map(([i, f, q]) => [D.code[i], f, q])});
        gain += r.gain; n += r.recycled; S.francs = r.francs;
        for (const [i, f, q] of part) { const a = S.own[D.code[i]]; if (!a) continue; const m = Math.min(q, a[f] - (f === bestFin(i) ? 1 : 0)); if (m > 0) a[f] -= m; }
      }
      S.stats.recycled += n; recount(); return {gain, n};
    });
  },
  claim(key) { return guard(async () => { const r = await Online.rpc('claim_album', {p_key:key}); S.claimed[key] = now(); S.bonus += r.b; S.francs += r.f; return {ok:true, rew:{b:r.b, f:r.f}}; }); },
  claimAch(k) { return guard(async () => { const r = await Online.rpc('claim_achievement', {p_k:k}); S.ach[k] = now(); S.bonus += r.b; S.francs += r.f; return {ok:true, rew:{b:r.b, f:r.f}}; }); },
  claimMission(id) {
    const m = S.mis.list.find(x => x.id === id); if (!m) return {err:'Mission non terminée.'};
    return guard(async () => { const r = await Online.rpc('claim_mission', {p_k:m.k}); S.mis.list = S.mis.list.filter(x => x !== m); S.bonus += r.b; S.francs += r.f; return {ok:true, rew:{b:r.b, f:r.f}}; });
  },
  setTarget(i) { return guard(async () => { Online.player(await Online.rpc('set_target', {p_code:D.code[i]})); return {ok:true}; }); },
  claimEvent(k) { return guard(async () => { const r = await Online.rpc('claim_event', {p_k:k}), E = Online.event; S.bonus += r.b; S.francs += r.f;
    if (E) { const m = E.missions.find(x => x.k === k); if (m) m.claimed = true; if (r.trophy) E.trophies.push({week:E.week, reg:E.reg}); } return {ok:true, rew:{b:r.b, f:r.f}, trophy:r.trophy}; }); },
  setHome(i) { return guard(async () => { const r = await Online.rpc('set_home', {p_code:D.code[i]}); if (r.gift) addCard(i, 0, 0);
    S.home = D.code[i]; S.homeAt = Date.now(); if (Online.me) { Online.me.home = S.home; Online.me.home_set_at = S.homeAt; } FRD.lb = {}; return {ok:true, gift:r.gift}; }); },
  cancelTarget() { return guard(async () => { Online.player(await Online.rpc('cancel_target')); return {ok:true}; }); }};
const BackendLocal = Object.assign({}, Backend);
Object.keys(BackendOnline).forEach(k => { Backend[k] = (...a) => Online.on ? BackendOnline[k](...a) : BackendLocal[k].apply(Backend, a); });

/* ---------- pages : compte, amis, album d'un ami, échange, classement ---------- */
const FRD = {tab:'amis', rank:'dep', friends:null, trades:null, lb:{}, prof:null, at:{}, give:[], want:[], q:'', gall:false, wall:false, acc:'up', pend:'',
  reset() { this.friends = null; this.trades = null; this.lb = {}; this.prof = null; this.at = {}; this.give = []; this.want = []; }};
const fcode = c => c ? c.slice(0, 4) + '-' + c.slice(4) : '';
const avatar = p => { let h = 0; for (const ch of p) h = (h * 31 + ch.charCodeAt(0)) % 360; return `<span class="av" style="--h:${h}" aria-hidden="true">${esc(p.slice(0, 1).toUpperCase())}</span>`; };
const seenTxt = d => { if (!d) return ''; const n = dayDiff(d, dayKey()); return n <= 0 ? 'actif aujourd\'hui' : n === 1 ? 'actif hier' : `actif il y a ${n} jours`; };
async function frLoad(what, force) {
  if (!Online.on) return; const fresh_ = Date.now() - (FRD.at[what] || 0) < 15000; if (fresh_ && !force) return;
  FRD.at[what] = Date.now();
  try {
    if (what === 'friends') FRD.friends = await Online.rpc('my_friends');
    else if (what === 'trades') { FRD.trades = await Online.rpc('my_trades'); Online.tradesIn = FRD.trades.filter(t => t.dir === 'in' && t.status === 'pending').length; }
    else FRD.lb[what.slice(3)] = await Online.rpc('leaderboard', {p_scope:what.slice(3)});
  } catch (e) { FRD.at[what] = 0; toast(e.message); }
  if (['amis', 'classements', 'echanges'].includes(cur) && !$('#modal')) { const b = $('#fbody'); if (b) { b.innerHTML = frBody(); bindRankPick(); } const s = $('#ftabs'); if (s) s.outerHTML = frTabs(); updHeader(); }
}
const IN_CLAUDE = () => !!window.claude || /claude/.test(location.hostname);
const SITE = 'https://vmlrobin-stack.github.io/francedex/';
const claudeNote = () => `<div class="panel orn pitch"><div class="ic">${ico('user', 1.5)}</div><h2 class="h2">Comptes et amis : sur le site</h2><p class="lead">Dans l'application Claude, le jeu ne peut pas joindre le serveur des comptes. Ouvre Bourgade dans ton navigateur pour créer ton compte, ajouter tes amis et échanger.</p><div class="row" style="justify-content:center;margin-top:16px"><a class="btn gold" href="${SITE}#compte" target="_blank" rel="noopener">Ouvrir Bourgade</a></div></div>`;
function pitchHTML() {
  if (IN_CLAUDE()) return claudeNote();
  return `<div class="panel orn pitch"><div class="ic">${ico('swap', 1.5)}</div><h2 class="h2">Joue avec tes amis</h2>
    <p class="lead">Avec un compte Bourgade (gratuit), ta collection est gardée sur le serveur : tu la retrouves sur tous tes appareils, tu ajoutes tes amis avec un code, tu compares vos albums, vous échangez vos doublons et tu apparais au classement.</p>
    <div class="row" style="justify-content:center;margin-top:16px"><button class="btn gold" data-act="goacc" data-m="up">Créer un compte</button><button class="btn dark" data-act="goacc" data-m="in">Se connecter</button></div>
    <p class="note" style="margin-top:14px">La partie en ligne démarre avec les boosters de bienvenue. Ta partie invitée reste sur cet appareil : tu la retrouves en te déconnectant.</p></div>`;
}
function frTabs() {
  const nIn = Online.tradesIn, tabs = [['amis', 'Amis' + (FRD.friends ? ' · ' + FRD.friends.length : '')], ['echanges', 'Échanges' + (nIn ? ' · ' + nIn + ' reçu' + (nIn > 1 ? 's' : '') : '')], ['classement', 'Classement']];
  return `<div class="seg" id="ftabs" role="tablist" style="margin-top:18px">${tabs.map(([k, n]) => `<button class="chip ${FRD.tab === k ? 'on' : ''}" data-act="ftab" data-v="${k}" role="tab" aria-selected="${FRD.tab === k}">${n}</button>`).join('')}</div>`;
}
function vFriends() {
  if (!Online.on) return `<div class="sechead"><div><h2 class="h2">Amis</h2></div></div>${pitchHTML()}`;
  const me = Online.me;
  return `<div class="sechead"><div><h2 class="h2">Amis</h2><p class="lead">Ajoute tes amis avec leur code, compare vos albums et échangez vos doublons. Chaque échange est vérifié par le serveur.</p></div></div>
   <div class="grid2"><div class="panel orn fcode"><h3 class="h3">Ton code ami</h3><div class="code" aria-label="Code ami">${fcode(me.friend_code)}</div>
     <div class="row"><button class="btn gold sm" data-act="fcopy">${ico('copy')}Copier</button>${navigator.share ? '<button class="btn dark sm" data-act="fshare">Envoyer à un ami</button>' : ''}</div>
     <p class="note">Quand un ami saisit ton code, vous devenez amis tous les deux.</p></div>
    <div class="panel orn"><h3 class="h3">Ajouter un ami</h3><div class="row"><input class="in" id="fadd" placeholder="Code ami, ex. ABCD-EFGH" autocomplete="off" autocapitalize="characters" maxlength="12" style="flex:1;min-width:150px" aria-label="Code ami" value="${esc(FRD.pend)}"><button class="btn gold sm" data-act="faddgo">Ajouter</button></div>
     <p class="note">${FRD.friends ? fmt(FRD.friends.length) + ' ami' + (FRD.friends.length > 1 ? 's' : '') + ' · 200 au plus.' : 'Chargement…'}</p></div></div>
   ${frTabs()}<div id="fbody">${frBody()}</div>`;
}
function frBody() { return FRD.tab === 'echanges' ? tradesHTML() : FRD.tab === 'classement' ? rankHTML() : friendsHTML(); }
function friendsHTML() {
  if (!FRD.friends) return '<p class="note" style="padding:18px 4px">Chargement de tes amis…</p>';
  if (!FRD.friends.length) return `<div class="panel" style="text-align:center;margin-top:14px"><p class="lead" style="margin:0 auto">Pas encore d'amis. Envoie ton code ${fcode(Online.me.friend_code)} ou saisis le leur ci-dessus.</p></div>`;
  return `<div class="flist">${FRD.friends.map(f => `<div class="frow">${avatar(f.pseudo)}<div class="fi"><b>${esc(f.pseudo)}</b><span>${f.home && D.byCode.has(f.home) ? esc(D.nom[D.byCode.get(f.home)]) + ' · ' : ''}Niveau ${f.level} · ${fmt(f.owned)} commune${f.owned > 1 ? 's' : ''} · ${seenTxt(f.seen)}</span></div>
    <div class="fa"><button class="btn dark sm" data-act="falbum" data-id="${f.id}">Album</button><button class="btn gold sm" data-act="ftrade" data-id="${f.id}">${ico('swap')}Échanger</button><button class="ibtn sm" data-act="fdel" data-id="${f.id}" data-p="${esc(f.pseudo)}" aria-label="Retirer ${esc(f.pseudo)} de mes amis">${ico('x')}</button></div></div>`).join('')}</div>`;
}
const chipCard = ([code, f], mine) => { const i = D.byCode.get(code); if (i === undefined) return ''; const nw = mine && !has(i); return `<button class="mini tc" style="--c:${RAR[D.tier[i]].c}" data-act="det" data-i="${i}">${esc(D.nom[i])}${f ? ' · ' + FIN[f].s : ''}${nw ? ' <b class="nw">nouvelle</b>' : ''}</button>`; };
function tradesHTML() {
  if (!FRD.trades) return '<p class="note" style="padding:18px 4px">Chargement des échanges…</p>';
  if (!FRD.trades.length) return `<div class="panel" style="text-align:center;margin-top:14px"><p class="lead" style="margin:0 auto">Aucun échange pour l'instant. Ouvre l'album d'un ami et touche « Échanger » pour proposer tes doublons.</p></div>`;
  const ST = {pending:'En attente', accepted:'Accepté', declined:'Refusé', cancelled:'Annulé', failed:'Échoué : carte plus disponible'};
  return `<div class="flist">${FRD.trades.map(t => { const inc = t.dir === 'in', get = inc ? t.give : t.want, give = inc ? t.want : t.give, P = esc(t.pseudo);
    return `<div class="trade ${t.status}"><div class="th">${avatar(t.pseudo)}<b>${inc ? P + ' te propose' : 'Tu proposes à ' + P}</b><span class="tag ${t.status === 'pending' ? 'g' : ''}">${ST[t.status] || t.status}</span></div>
      <div class="tsides"><div><span class="tl">Tu reçois</span>${get.length ? get.map(x => chipCard(x, true)).join('') : '<span class="note">rien (cadeau)</span>'}</div><div><span class="tl">Tu donnes</span>${give.length ? give.map(x => chipCard(x, false)).join('') : '<span class="note">rien (cadeau)</span>'}</div></div>
      ${t.status === 'pending' ? `<div class="row">${inc ? `<button class="btn gold sm" data-act="tacc" data-id="${t.id}">Accepter</button><button class="btn dark sm" data-act="tdec" data-id="${t.id}">Refuser</button>` : `<button class="btn dark sm" data-act="tcan" data-id="${t.id}">Annuler ma proposition</button>`}</div>` : ''}</div>`; }).join('')}</div>`;
}
function rankHTML() {
  const L = FRD.lb[FRD.rank];
  const seg = `<div class="seg" style="margin:14px 0 4px">${[['dep', 'Mon département'], ['friends', 'Entre amis'], ['global', 'Toute la France']].map(([k, n]) => `<button class="chip ${FRD.rank === k ? 'on' : ''}" data-act="frank" data-v="${k}">${n}</button>`).join('')}</div>`;
  if (!L) return seg + '<p class="note" style="padding:18px 4px">Chargement du classement…</p>';
  if (FRD.rank === 'dep' && !L.dep) return seg + `<div class="panel" style="margin-top:10px"><p class="lead" style="margin:0 0 12px">Choisis ta commune pour entrer dans le classement de ton département.</p>${homePickHTML('hpr')}</div>`;
  const inTop = L.top.some(r => r.me);
  return seg + `<div class="panel lb"><p class="note" style="margin:0 0 8px">Classement au nombre de communes différentes, puis à l'expérience. ${FRD.rank === 'global' ? fmt(L.total) + ' joueurs.' : FRD.rank === 'dep' ? fmt(L.total) + ' joueur' + (L.total > 1 ? 's' : '') + ' ' + esc(D.depDe ? D.depDe[L.dep] || ('du ' + L.dep) : ('du ' + L.dep)) + '.' : ''}</p>
    ${L.top.map(r => `<div class="lbr ${r.me ? 'me' : ''}"><span class="rk">${r.n}</span>${avatar(r.pseudo)}<b>${esc(r.pseudo)}${r.me ? ' (toi)' : ''}${r.home && D.byCode.has(r.home) ? `<small class="hm">${esc(D.nom[D.byCode.get(r.home)])}</small>` : ''}</b><span class="note">Niv. ${r.level}</span><span class="nb">${fmt(r.owned)}</span></div>`).join('')}
    ${inTop ? '' : `<div class="lbr me"><span class="rk">${fmt(L.rank)}</span>${avatar(Online.me.pseudo)}<b>${esc(Online.me.pseudo)} (toi)</b><span class="note">Niv. ${Online.me.level}</span><span class="nb">${fmt(OWNED)}</span></div>`}</div>`;
}
function bindRankPick() { bindHomePick('hpr', h => confirmBox('Choisir ta commune ?', `${esc(D.nom[h])} deviendra ta commune${has(h) ? '' : ' et sa carte rejoindra ton album'}.`, 'C\'est ma commune', async () => { if (await chooseHome(h)) { FRD.lb = {}; frLoad('lb:dep', true); } })); }
function bindFriends() {
  if (!Online.on) return;
  frLoad('friends'); frLoad('trades'); if (FRD.tab === 'classement') frLoad('lb:' + FRD.rank);
  const i = $('#fadd'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') act('faddgo', i, e); });
  bindRankPick();
}
// Album d'un ami
function vFriendAlbum() {
  const P = FRD.prof; if (!Online.on || !P) return `<p class="note" style="padding:30px">Chargement…</p>`;
  const mine = new Set(), theirs = new Map(); for (const [code, f, q] of P.own) { const i = D.byCode.get(code); if (i === undefined) continue; const b = theirs.get(i); if (b === undefined || f > b) theirs.set(i, f); }
  let lack = 0; theirs.forEach((f, i) => { if (!has(i)) lack++; }); for (const code in S.own) { const i = D.byCode.get(code); if (i !== undefined && has(i) && !theirs.has(i)) mine.add(i); }
  return `<div class="sechead"><div><p class="note" style="margin:0"><a href="#amis">← Amis</a></p><h2 class="h2">${avatar(P.pseudo)} Album de ${esc(P.pseudo)}</h2>
     <p class="lead">Niveau ${P.level} · ${fmt(P.owned)} communes · ${fmt(P.packs)} boosters ouverts. ${esc(P.pseudo)} possède <b>${fmt(lack)}</b> communes qui te manquent ; tu en as <b>${fmt(mine.size)}</b> qui lui manquent.</p></div>
     <button class="btn gold" data-act="ftrade" data-id="${P.id}">${ico('swap')}Proposer un échange</button></div>
   ${(P.showcase || []).length ? `<div class="panel orn" style="margin-bottom:16px"><h3 class="h3">Vitrine de ${esc(P.pseudo)}</h3><div class="vit">${P.showcase.filter(v => D.byCode.has(v[0])).map(v => `<div>${cardHTML(D.byCode.get(v[0]), {f:v[1], size:'sm'})}</div>`).join('')}</div></div>` : ''}
   <div class="seg">${[['lack', 'Celles qui me manquent'], ['all', 'Toutes ses communes']].map(([k, n]) => `<button class="chip ${(FRD.alb || 'lack') === k ? 'on' : ''}" data-act="falb" data-v="${k}">${n}</button>`).join('')}</div>
   <div id="fgrid" class="cgrid" style="margin-top:14px"></div>`;
}
function bindFriendAlbum() {
  const P = FRD.prof, host = $('#fgrid'); if (!P || !host) return;
  const best = new Map(); for (const [code, f] of P.own) { const i = D.byCode.get(code); if (i === undefined) continue; if (!best.has(i) || f > best.get(i)) best.set(i, f); }
  let list = [...best.keys()]; if ((FRD.alb || 'lack') === 'lack') list = list.filter(i => !has(i));
  list.sort((a, b) => D.tier[b] - D.tier[a] || D.nom[a].localeCompare(D.nom[b], 'fr'));
  if (!list.length) { host.innerHTML = `<p class="note">${(FRD.alb || 'lack') === 'lack' ? 'Aucune commune de cet album ne te manque.' : 'Album vide.'}</p>`; return; }
  vgrid(host, list, i => `<div class="cslot">${has(i) ? '' : '<span class="cnt">À toi de l\'avoir</span>'}${cardHTML(i, {f:best.get(i), size:'sm'})}</div>`, {min:150});
}
// Composer un échange
function tradeRows(side) {
  const q = norm(FRD.q.trim()), out = [], P = FRD.prof;
  if (side === 'give') {
    for (const code in S.own) { const i = D.byCode.get(code); if (i === undefined) continue; const a = S.own[code], c = copies(i);
      for (let f = 0; f <= 2; f++) if (a[f] > 0 && (FRD.gall || c > 1) && (!q || D.key[i].includes(q))) out.push([i, f, a[f]]); }
  } else if (P) {
    for (const [code, f, n] of P.own) { const i = D.byCode.get(code); if (i === undefined || f > 2) continue; if ((FRD.wall || !has(i)) && (!q || D.key[i].includes(q))) out.push([i, f, n]); }
  }
  out.sort((a, b) => D.tier[b[0]] - D.tier[a[0]] || b[1] - a[1] || D.nom[a[0]].localeCompare(D.nom[b[0]], 'fr'));
  return out;
}
const tsel = (side, i, f) => FRD[side].some(x => x[0] === D.code[i] && x[1] === f);
function tradeList(side) {
  const L = tradeRows(side), shown = L.slice(0, 120);
  return `${shown.map(([i, f, n]) => `<button class="trow ${tsel(side, i, f) ? 'on' : ''}" data-act="tpick" data-side="${side}" data-i="${i}" data-f="${f}"><span class="gm" style="--c:${RAR[D.tier[i]].c}"></span><span class="tx"><b>${esc(D.nom[i])}</b><span>${esc(D.depN[depOf(i)])} · ${RAR[D.tier[i]].n}${f ? ' · ' + FIN[f].s : ''}${side === 'want' && !has(i) ? ' · <em>te manque</em>' : ''}</span></span><span class="q">×${n}</span><span class="ck" aria-hidden="true"></span></button>`).join('')
    || `<p class="note">${side === 'give' ? (FRD.gall ? 'Aucune carte échangeable.' : 'Aucun doublon pour l\'instant : affiche toutes tes cartes pour en proposer quand même.') : (FRD.wall ? 'Aucune carte échangeable.' : 'Ton ami n\'a aucune carte qui te manque' + (q ? ' avec ce nom.' : '.'))}</p>`}
    ${L.length > shown.length ? `<p class="note">${fmt(shown.length)} affichées sur ${fmt(L.length)} : précise la recherche.</p>` : ''}`;
}
function vTrade() {
  const P = FRD.prof; if (!Online.on || !P) return `<p class="note" style="padding:30px">Chargement…</p>`;
  const sum = side => FRD[side].map(([code, f]) => { const i = D.byCode.get(code); return `<button class="mini" style="--c:${RAR[D.tier[i]].c}" data-act="tpick" data-side="${side}" data-i="${i}" data-f="${f}">${esc(D.nom[i])}${f ? ' · ' + FIN[f].s : ''} ✕</button>`; }).join('') || '<span class="note">aucune carte</span>';
  return `<div class="sechead"><div><p class="note" style="margin:0"><a href="#amis">← Amis</a></p><h2 class="h2">Échange avec ${esc(P.pseudo)}</h2>
     <p class="lead">Choisis jusqu'à 5 cartes de chaque côté (Standard, Argent ou Holo ; les cartes numérotées ne s'échangent pas). ${esc(P.pseudo)} accepte ou refuse ; rien ne bouge avant.</p></div></div>
   <input class="in" id="tq" type="search" placeholder="Filtrer par nom de commune…" value="${esc(FRD.q)}" autocomplete="off" aria-label="Filtrer les cartes">
   <div class="grid2 tcols" style="margin-top:14px"><div class="panel"><div class="sechead" style="margin:0 0 8px"><h3 class="h3" style="margin:0">Tu donnes · ${FRD.give.length}/5</h3><button class="chip ${FRD.gall ? 'on' : ''}" data-act="tall" data-side="give">${FRD.gall ? 'Toutes mes cartes' : 'Mes doublons'}</button></div><div class="tl2" id="tlgive">${tradeList('give')}</div></div>
    <div class="panel"><div class="sechead" style="margin:0 0 8px"><h3 class="h3" style="margin:0">Tu reçois · ${FRD.want.length}/5</h3><button class="chip ${FRD.wall ? 'on' : ''}" data-act="tall" data-side="want">${FRD.wall ? 'Toutes ses cartes' : 'Celles qui me manquent'}</button></div><div class="tl2" id="tlwant">${tradeList('want')}</div></div></div>
   <div class="tbar"><div class="tsum"><div><span class="tl">Tu donnes</span>${sum('give')}</div><div><span class="tl">Tu reçois</span>${sum('want')}</div></div><button class="btn gold" data-act="tsend" ${FRD.give.length + FRD.want.length ? '' : 'disabled'}>Envoyer à ${esc(P.pseudo)}</button></div>`;
}
function bindTrade() {
  const q = $('#tq'); if (!q) return; let t = 0;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { FRD.q = q.value; $('#tlgive').innerHTML = tradeList('give'); $('#tlwant').innerHTML = tradeList('want'); }, 150); });
}
// Compte
function vAccount() {
  if (Online.on) {
    const p = Online.me;
    return `<div class="sechead"><div><h2 class="h2">Mon compte</h2><p class="lead">Ta collection est enregistrée sur le serveur de Bourgade : tu la retrouves sur tous tes appareils.</p></div></div>
     <div class="grid2"><div class="panel orn"><div class="row" style="gap:14px">${avatar(p.pseudo)}<div><h3 class="h3" style="margin:0">${esc(p.pseudo)}</h3><p class="note" style="margin:2px 0 0">${esc((Online.sess || {}).email || '')}</p></div></div>
       <div class="kv"><span>Ta commune</span><b>${S.home && D.byCode.has(S.home) ? esc(D.nom[D.byCode.get(S.home)]) + ' · ' + esc(depOf(D.byCode.get(S.home))) : '<span class="note">pas encore choisie</span>'} <button class="linkbtn" data-act="homechg">${S.home ? 'changer' : 'choisir'}</button></b><span>Code ami</span><b>${fcode(p.friend_code)}</b><span>Niveau</span><b>${lvOf(S.xp).L}</b><span>Communes</span><b>${fmt(OWNED)}</b><span>Boosters ouverts</span><b>${fmt(S.stats.opened)}</b></div>
       <div class="row" style="margin-top:14px"><a class="btn gold sm" href="#amis">${ico('swap')}Mes amis</a><button class="btn dark sm" data-act="logout">Se déconnecter</button></div></div>
      <div class="panel"><h3 class="h3">Bon à savoir</h3><ul class="lead" style="margin:0;padding-left:20px;font-size:15px"><li>En te déconnectant, tu retrouves ta partie invitée de cet appareil (elle n'est jamais mélangée à ton compte).</li><li>Garde bien ton mot de passe : la réinitialisation par e-mail n'est pas encore disponible.</li><li>Les Francs restent une monnaie virtuelle : rien ne s'achète ni ne se revend en euros.</li></ul>
       <div class="setrow" style="border:0;margin-top:10px"><div><b>Supprimer mon compte</b><p>Efface définitivement ton compte, ta collection en ligne et tes échanges.</p></div><button class="btn dark sm" data-act="delacc">Supprimer</button></div></div></div>`;
  }
  if (Online.need === 'pseudo') return `<div class="sechead"><div><h2 class="h2">Choisis ton pseudo</h2><p class="lead">Il apparaîtra auprès de tes amis et dans le classement.</p></div></div>
     <div class="panel orn acc"><label>Pseudo<input class="in" id="ap" maxlength="20" autocomplete="nickname" placeholder="3 à 20 caractères"></label><div class="row"><button class="btn gold" data-act="accpseudo">Valider</button><button class="btn dark" data-act="logout">Annuler</button></div><p class="note" id="aerr" role="alert"></p></div>`;
  if (IN_CLAUDE()) return `<div class="sechead"><div><h2 class="h2">Mon compte</h2></div></div>${claudeNote()}`;
  const up = FRD.acc !== 'in';
  return `<div class="sechead"><div><h2 class="h2">${up ? 'Créer un compte' : 'Se connecter'}</h2><p class="lead">Gratuit. Ta collection est gardée sur le serveur, tu joues avec tes amis et sur tous tes appareils.</p></div></div>
   <div class="seg" style="margin-bottom:14px">${[['up', 'Créer un compte'], ['in', 'Se connecter']].map(([k, n]) => `<button class="chip ${(up ? 'up' : 'in') === k ? 'on' : ''}" data-act="accmode" data-v="${k}">${n}</button>`).join('')}</div>
   <div class="grid2"><form class="panel orn acc" onsubmit="return false" autocomplete="on">
     ${up ? '<label>Pseudo<input class="in" id="ap" maxlength="20" autocomplete="nickname" placeholder="3 à 20 caractères" required></label>' : ''}
     ${up ? `<label>Ta commune <small class="note">(facultatif : sa carte t'est offerte)</small></label>${homePickHTML('ah', FRD.home !== undefined && D.code[FRD.home] ? D.nom[FRD.home] : S.home && D.byCode.has(S.home) ? D.nom[D.byCode.get(S.home)] : '')}` : ''}
     <label>Adresse e-mail<input class="in" id="ae" type="email" autocomplete="email" inputmode="email" required></label>
     <label>Mot de passe<input class="in" id="aw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="8" required>${up ? '<small class="note">8 caractères au moins.</small>' : ''}</label>
     <button class="btn gold" data-act="${up ? 'signup' : 'signin'}">${up ? 'Créer mon compte' : 'Me connecter'}</button><p class="note" id="aerr" role="alert"></p></form>
    <div class="panel"><h3 class="h3">Ce que change un compte</h3><ul class="lead" style="margin:0;padding-left:20px;font-size:15px"><li>Ta collection est gardée sur le serveur et protégée : personne ne peut modifier son solde ou ses cartes depuis son navigateur.</li><li>Tu ajoutes tes amis avec un code, tu vois leurs albums et vous échangez vos doublons.</li><li>Tu apparais au classement entre amis et dans toute la France.</li><li>La partie en ligne commence avec les boosters de bienvenue ; ta partie invitée reste sur cet appareil.</li></ul></div></div>`;
}
function bindAccount() { bindHomePick('ah', i => { FRD.home = i; }); const ah = $('#ah'); if (ah) ah.addEventListener('input', () => { if (!ah.value.trim()) FRD.home = -1; });
  $$('.acc input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('.acc .btn.gold'); if (b) b.click(); } })); }
async function accSubmit(kind) {
  const v = id => (($('#' + id) || {}).value || '').trim(), err = m => { const e = $('#aerr'); if (e) e.textContent = m; else toast(m); };
  const pseudo = v('ap'), email = v('ae'), pw = ($('#aw') || {}).value || '';
  if (kind !== 'signin' && !/^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$/.test(pseudo)) return err('Pseudo : 3 à 20 lettres, chiffres, tirets ou points, sans espace.');
  if (kind !== 'pseudo') { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Adresse e-mail invalide.'); if (pw.length < 8) return err('Mot de passe : 8 caractères au moins.'); }
  if (Online.busy) return; Online.busy = true; netWait(true); $$('.acc .btn').forEach(b => { b.disabled = true; });
  try {
    const r = kind === 'signup' ? await Online.signUp(email, pw, pseudo) : kind === 'signin' ? await Online.signIn(email, pw) : await Online.choosePseudo(pseudo);
    Online.busy = false; netWait(false);
    if (r === 'pseudo') { render(); return; }
    if (kind === 'signup') { track('inscription'); const hi = FRD.home !== undefined ? FRD.home : S.home && D.byCode.has(S.home) ? D.byCode.get(S.home) : -1; FRD.home = undefined;
      if (hi >= 0) { try { const h = await Online.rpc('set_home', {p_code:D.code[hi]}); if (h.gift) addCard(hi, 0, 0); S.home = D.code[hi]; S.homeAt = Date.now(); if (Online.me) Online.me.home = S.home; } catch (_) {} } }
    toast(kind === 'signup' ? `Bienvenue ${Online.me.pseudo} ! ${CFG.welcome} boosters de bienvenue t'attendent.` : `Connecté : ${Online.me.pseudo}`);
    location.hash = FRD.pend ? '#amis' : '#accueil'; render(); updHeader();
  } catch (e) { Online.busy = false; netWait(false); $$('.acc .btn').forEach(b => { b.disabled = false; }); err(e.message); }
}
async function call(fn, args, ok) { if (Online.busy) return; Online.busy = true; netWait(true); try { const r = await Online.rpc(fn, args); Online.busy = false; netWait(false); return ok(r); } catch (e) { Online.busy = false; netWait(false); toast(e.message); } }
async function openFriend(id, then) {
  if (FRD.prof && FRD.prof.id === id && Date.now() - FRD.prof.at < 20000) { location.hash = then; return; }
  await call('friend_profile', {p_id:id}, r => { FRD.prof = Object.assign(r, {at:Date.now()}); if (then === '#echange') { FRD.give = []; FRD.want = []; FRD.q = ''; } location.hash = then; if (cur === then.slice(1)) render(); });
}
// Actions des pages en ligne ; renvoie true si l'action a été traitée
function actOnline(a, el, e) {
  if (actMarket(a, el)) return true;
  switch (a) {
    case 'goacc': FRD.acc = el.dataset.m || 'up'; location.hash = '#compte'; if (cur === 'compte') render(); return true;
    case 'accmode': FRD.acc = el.dataset.v; render(); return true;
    case 'signup': case 'signin': accSubmit(a); return true;
    case 'accpseudo': accSubmit('pseudo'); return true;
    case 'logout': Online.signOut(); toast('Déconnecté : retour à ta partie invitée.'); location.hash = '#accueil'; render(); updHeader(); return true;
    case 'delacc': confirmBox('Supprimer ton compte ?', 'Ton compte, ta collection en ligne, tes amis et tes échanges seront effacés définitivement. Ta partie invitée sur cet appareil n\'est pas touchée.', 'Supprimer définitivement',
      () => call('delete_my_account', {}, () => { const id = S.online; Online.signOut(); LS.del('patelin.cos.' + id); toast('Compte supprimé.'); location.hash = '#accueil'; render(); updHeader(); })); return true;
    case 'ftab': FRD.tab = el.dataset.v; if (cur !== 'amis') location.hash = '#amis'; else { $('#ftabs').outerHTML = frTabs(); $('#fbody').innerHTML = frBody(); if (FRD.tab === 'classement') frLoad('lb:' + FRD.rank); if (FRD.tab === 'echanges') frLoad('trades'); } return true;
    case 'frank': FRD.rank = el.dataset.v; $('#fbody').innerHTML = frBody(); bindRankPick(); frLoad('lb:' + FRD.rank); return true;
    case 'fcopy': { const c = fcode(Online.me.friend_code); try { navigator.clipboard.writeText(c).then(() => toast('Code ami copié : ' + c), () => toast('Ton code ami : ' + c)); } catch (_) { toast('Ton code ami : ' + c); } return true; }
    case 'fshare': navigator.share({title:'Bourgade', text:`Ajoute-moi sur Bourgade, le jeu des communes de France en cartes ! Mon code ami : ${fcode(Online.me.friend_code)}`, url:location.origin + location.pathname + '#ami=' + Online.me.friend_code}).catch(() => {}); return true;
    case 'faddgo': { const c = (($('#fadd') || {}).value || '').trim(); if (!c) { toast('Saisis le code ami de ton ami.'); return true; }
      call('add_friend', {p_code:c}, r => { FRD.pend = ''; toast(`${r.pseudo} fait maintenant partie de tes amis !`); SND.coin && SND.coin(); FRD.at = {}; FRD.tab = 'amis'; render(); }); return true; }
    case 'fdel': confirmBox('Retirer cet ami ?', `${esc(el.dataset.p)} ne fera plus partie de tes amis ; vos propositions d'échange en attente seront annulées.`, 'Retirer', () => call('remove_friend', {p_id:el.dataset.id}, () => { FRD.at = {}; toast('Ami retiré.'); render(); })); return true;
    case 'falbum': openFriend(el.dataset.id, '#album-ami'); return true;
    case 'ftrade': openFriend(el.dataset.id, '#echange'); return true;
    case 'falb': FRD.alb = el.dataset.v; render(); return true;
    case 'tall': { const k = el.dataset.side === 'give' ? 'gall' : 'wall'; FRD[k] = !FRD[k]; render(); return true; }
    case 'tpick': {
      const side = el.dataset.side, i = +el.dataset.i, f = +el.dataset.f, L = FRD[side], k = L.findIndex(x => x[0] === D.code[i] && x[1] === f);
      if (k >= 0) L.splice(k, 1); else { if (L.length >= 5) { toast('5 cartes au plus de chaque côté.'); return true; } L.push([D.code[i], f]); }
      SND.click && SND.click(); const y = scrollY; render(); scrollTo(0, y); return true;
    }
    case 'tsend': { const P = FRD.prof; call('propose_trade', {p_to:P.id, p_give:FRD.give, p_want:FRD.want}, () => { toast(`Proposition envoyée à ${P.pseudo}.`); FRD.give = []; FRD.want = []; FRD.tab = 'echanges'; FRD.at.trades = 0; location.hash = '#amis'; }); return true; }
    case 'tacc': call('respond_trade', {p_id:+el.dataset.id, p_accept:true}, r => {
      if (r.status === 'failed') { toast(r.error); FRD.at.trades = 0; frLoad('trades', true); return; }
      toast(r.new && r.new.length ? `Échange accepté : ${r.new.length} nouvelle${r.new.length > 1 ? 's' : ''} commune${r.new.length > 1 ? 's' : ''} !` : 'Échange accepté.'); SND.reveal && SND.reveal(3);
      FRD.at = {}; Online.refresh().then(() => frLoad('trades', true)); }); return true;
    case 'tdec': call('respond_trade', {p_id:+el.dataset.id, p_accept:false}, () => { toast('Proposition refusée.'); frLoad('trades', true); }); return true;
    case 'tcan': call('cancel_trade', {p_id:+el.dataset.id}, () => { toast('Proposition annulée.'); frLoad('trades', true); }); return true;
  }
  return false;
}
function syncShowcase() { if (!Online.on) return; Online.rpc('set_showcase', {p_items:S.vit.map(v => [v[0], v[1]])}).catch(e => toast(e.message)); }
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Online.on && Date.now() - Online.synced > 60000) Online.refresh(); });

/* ---------- Marché entre joueurs (Francs virtuels uniquement) ---------- */
const MK = {tab:'buy', q:'', tier:0, missing:false, sort:'recent', res:null, off:0, mine:null, key:'', loading:false};
const mkName = (code, f, s) => { const i = D.byCode.get(code); return i === undefined ? code : D.nom[i] + (f ? ' · ' + FIN[f].s + (s ? ' n° ' + serialTxt(f, s) : '') : ''); };
function mkCodes() {
  const q = norm(MK.q.trim()); if (q.length < 2) return null;
  const out = []; for (let i = 0; i < D.N && out.length < 500; i++) if (D.key[i].includes(q)) out.push(D.code[i]);
  return out;
}
async function mkLoad(more) {
  if (!Online.on || MK.loading) return;
  const codes = mkCodes(), key = JSON.stringify([codes, MK.tier, MK.missing, MK.sort]);
  if (!more) { MK.off = 0; MK.key = key; }
  if (codes && !codes.length) { MK.res = {total:0, items:[]}; mkPaint(); return; }
  MK.loading = true;
  try {
    const r = await Online.rpc('market_search', {p_codes:codes, p_tier:MK.tier, p_finish:null, p_missing:MK.missing, p_sort:MK.sort, p_offset:MK.off});
    if (key !== MK.key) return;
    MK.res = more && MK.res ? {total:r.total, items:MK.res.items.concat(r.items)} : r;
  } catch (e) { toast(e.message); } finally { MK.loading = false; }
  mkPaint();
}
async function mkLoadMine() { if (!Online.on) return; try { MK.mine = await Online.rpc('market_mine'); } catch (e) { toast(e.message); } mkPaint(); }
function mkPaint() { if (cur !== 'marche' || $('#modal')) return; const b = $('#mbody'); if (b) b.innerHTML = MK.tab === 'buy' ? mkBuyHTML() : mkMineHTML(); const t = $('#mtabs'); if (t) t.outerHTML = mkTabs(); updHeader(); }
const mkTabs = () => `<div class="seg" id="mtabs" role="tablist" style="margin-top:16px">${[['buy', 'Acheter'], ['mine', 'Mes ventes' + (MK.mine && MK.mine.active.length ? ' · ' + MK.mine.active.length : '')]].map(([k, n]) => `<button class="chip ${MK.tab === k ? 'on' : ''}" data-act="mtab" data-v="${k}" role="tab" aria-selected="${MK.tab === k}">${n}</button>`).join('')}</div>`;
function vMarket() {
  if (!Online.on) return `<div class="sechead"><div><h2 class="h2">Marché</h2></div></div>${IN_CLAUDE() ? claudeNote() : `<div class="panel orn pitch"><div class="ic">${ico('market', 1.5)}</div><h2 class="h2">Achète et vends tes cartes</h2>
    <p class="lead">Le marché met en relation tous les joueurs : tu vends tes doublons, tu achètes les communes qui te manquent, uniquement en Francs (la monnaie du jeu, jamais convertible en euros). Il faut un compte, gratuit, pour que chaque vente soit vérifiée par le serveur.</p>
    <div class="row" style="justify-content:center;margin-top:16px"><button class="btn gold" data-act="goacc" data-m="up">Créer un compte</button><button class="btn dark" data-act="goacc" data-m="in">Se connecter</button></div></div>`}`;
  return `<div class="sechead"><div><h2 class="h2">Marché</h2><p class="lead">Vends tes doublons, achète les communes qui te manquent. Tout se paie en Francs, la monnaie du jeu : rien ne s'achète ni ne se revend en euros. 5 % de chaque vente partent en taxe.</p></div>
     <div class="mbal">${COIN}<b>${fmt(S.francs)} F</b></div></div>
   ${mkTabs()}<div id="mbody">${MK.tab === 'buy' ? mkBuyHTML() : mkMineHTML()}</div>`;
}
function mkBuyHTML() {
  const chip = (act, v, on, txt) => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" data-v="${v}">${txt}</button>`;
  const R = MK.res, items = R ? R.items : [];
  return `<div class="mfilters"><input class="in" id="mq" type="search" placeholder="Chercher une commune…" value="${esc(MK.q)}" autocomplete="off" aria-label="Chercher une commune sur le marché">
    <div class="seg">${chip('mtier', 0, MK.tier === 0, 'Toutes')}${chip('mtier', 2, MK.tier === 2, 'Rares et +')}${chip('mtier', 3, MK.tier === 3, 'Épiques et +')}${chip('mtier', 4, MK.tier === 4, 'Légendaires et +')}${chip('mmiss', 1, MK.missing, 'Qui me manquent')}</div>
    <div class="seg">${chip('msort', 'recent', MK.sort === 'recent', 'Récentes')}${chip('msort', 'price', MK.sort === 'price', 'Moins chères')}${chip('msort', 'rare', MK.sort === 'rare', 'Plus rares')}</div></div>
   ${!R ? '<p class="note" style="padding:18px 4px">Chargement du marché…</p>' : !items.length ? `<div class="panel" style="text-align:center;margin-top:14px"><p class="lead" style="margin:0 auto">${MK.q || MK.tier || MK.missing ? 'Aucune carte en vente avec ces critères.' : 'Aucune carte en vente pour l\'instant. Sois le premier : ouvre une carte de ta collection et touche « Vendre ».'}</p></div>`
     : `<p class="note" style="margin:12px 2px">${fmt(R.total)} carte${R.total > 1 ? 's' : ''} en vente</p><div class="mgrid">${items.map(m => { const i = D.byCode.get(m.code); if (i === undefined) return '';
         return `<div class="mitem">${has(i) ? '' : '<span class="cnt">Te manque</span>'}${cardHTML(i, {f:m.finish, serial:m.serial, size:'sm'})}<div class="mrow"><b class="mp">${fmt(m.price)} F</b><span class="note">${esc(m.seller)}</span></div>
           ${m.mine ? '<span class="tag">Ton annonce</span>' : `<button class="btn gold sm" data-act="mbuy" data-id="${m.id}" data-p="${m.price}" data-c="${m.code}" data-f="${m.finish}" data-s="${m.serial || ''}" ${S.francs >= m.price ? '' : 'disabled'}>Acheter</button>`}</div>`; }).join('')}</div>
       ${R.total > items.length ? '<div class="row" style="justify-content:center;margin-top:16px"><button class="btn dark" data-act="mmore">Voir plus</button></div>' : ''}`}`;
}
function mkMineHTML() {
  const M = MK.mine; if (!M) return '<p class="note" style="padding:18px 4px">Chargement de tes ventes…</p>';
  const dupes = []; for (const code in S.own) { const i = D.byCode.get(code); if (i === undefined) continue; const a = S.own[code], b = bestFin(i); for (let f = 0; f <= 2; f++) if (a[f] - (f === b ? 1 : 0) > 0) dupes.push([i, f]); }
  dupes.sort((x, y) => val(y[0], y[1]) - val(x[0], x[1]));
  const days = t => Math.max(0, Math.ceil((t - Date.now()) / 864e5));
  return `<div class="grid2" style="margin-top:14px"><div class="panel orn"><h3 class="h3">En vente · ${M.active.length}/30</h3>
      ${M.active.length ? M.active.map(m => `<div class="mline"><span>${esc(mkName(m.code, m.finish, m.serial))}</span><b>${fmt(m.price)} F</b><span class="note">${days(m.exp)} j</span><button class="btn dark sm" data-act="mcancel" data-id="${m.id}">Retirer</button></div>`).join('')
        : '<p class="note" style="margin:0">Rien en vente. Ouvre une carte de ta collection et touche « Vendre », ou choisis un doublon ci-contre.</p>'}
      <p class="note">Une annonce reste 7 jours, puis la carte revient dans ton album.</p></div>
    <div class="panel"><h3 class="h3">Mes doublons les mieux cotés</h3>${dupes.length ? dupes.slice(0, 12).map(([i, f]) => `<div class="mline"><span>${esc(D.nom[i])}${f ? ' · ' + FIN[f].s : ''}</span><span class="note">cote ${fmt(val(i, f))} F</span><button class="btn gold sm" data-act="msell" data-i="${i}" data-f="${f}">Vendre</button></div>`).join('') : '<p class="note" style="margin:0">Aucun doublon pour l\'instant.</p>'}</div></div>
   <div class="panel" style="margin-top:16px"><h3 class="h3">Historique (30 jours)</h3>${M.done.length ? M.done.map(m => `<div class="mline"><span>${m.dir === 'achat' ? 'Acheté' : m.status === 'sold' ? 'Vendu' : m.status === 'expired' ? 'Expiré' : 'Retiré'} · ${esc(mkName(m.code, m.finish, m.serial))}</span>
      <b>${m.status === 'sold' ? (m.dir === 'achat' ? '−' + fmt(m.price) : '+' + fmt(m.price - m.fee)) + ' F' : ''}</b><span class="note">${m.who && m.status === 'sold' ? (m.dir === 'achat' ? 'à ' : 'par ') + esc(m.who) : ''}</span></div>`).join('') : '<p class="note" style="margin:0">Aucune vente ni aucun achat pour l\'instant.</p>'}</div>`;
}
function bindMarket() {
  if (!Online.on) return;
  if (MK.tab === 'buy') { if (!MK.res) mkLoad(); } else mkLoadMine();
  if (!MK.mine) mkLoadMine();
  const q = $('#mq'); if (q) { let t = 0; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { MK.q = q.value; mkLoad(); }, 300); }); }
}
// Fenêtre de mise en vente
async function sellBox(i, f) {
  if (!Online.on) { location.hash = '#compte'; return; }
  const code = D.code[i], a = S.own[code] || [], serials = S.lim.filter(x => x[0] === code && x[1] === f).map(x => x[2]);
  if (!a[f]) { toast('Tu ne possèdes pas cette carte.'); return; }
  const last = copies(i) === 1, mn = Math.max(1, Math.round(CFG.recycle[D.tier[i]] * CFG.finishMult[f]));
  modal(`<h2 class="h2" style="font-size:26px;margin-right:40px">Vendre ${esc(D.nom[i])}${f ? ' · ' + FIN[f].s : ''}</h2>
    <div class="sellbox"><div class="cq" style="width:150px">${cardHTML(i, {f, size:'sm'})}</div><div class="acc" style="flex:1;min-width:200px">
      ${f >= 3 ? `<label>Exemplaire<select class="in" id="msr">${serials.map(s => `<option value="${s}">n° ${serialTxt(f, s)}</option>`).join('')}</select></label>` : ''}
      <label>Prix en Francs<input class="in" id="mpx" type="number" inputmode="numeric" min="${mn}" max="1000000" step="1" value="${Math.max(mn, val(i, f))}"></label>
      <p class="note" id="mhint">Cote indicative : ${fmt(val(i, f))} F · prix minimum : ${fmt(mn)} F</p>
      <p class="note" id="mnet"></p>
      ${last ? '<p class="note" style="color:#ffb547">C\'est ton seul exemplaire : la commune quittera ton album pendant la vente.</p>' : ''}
      <button class="btn gold" id="mgo">Mettre en vente</button></div></div>`, true);
  const px = $('#mpx'), net = () => { const p = Math.floor(+px.value || 0); $('#mnet').textContent = p >= mn ? `Tu recevras ${fmt(p - Math.ceil(p * .05))} F si elle se vend (taxe 5 %).` : `Le prix doit être d'au moins ${fmt(mn)} F.`; };
  px.addEventListener('input', net); net();
  $('#mgo').addEventListener('click', () => {
    const p = Math.floor(+px.value || 0), s = f >= 3 ? +($('#msr') || {}).value || null : null;
    if (p < mn) { toast(`Le prix doit être d'au moins ${fmt(mn)} F.`); return; }
    call('market_list', {p_code:code, p_finish:f, p_serial:s, p_price:p}, () => {
      a[f]--; if (s) S.lim = S.lim.filter(x => !(x[0] === code && x[1] === f && x[2] === s)); recount();
      closeModal(); toast(`${D.nom[i]} est en vente à ${fmt(p)} F.`); SND.coin && SND.coin(); MK.mine = null; MK.res = null; if (cur === 'marche') render(); updHeader();
    });
  });
  try { const r = await Online.rpc('market_prices', {p_code:code, p_finish:f}); const h = $('#mhint');
    if (h) h.textContent = `Cote indicative : ${fmt(val(i, f))} F · minimum : ${fmt(r.min)} F${r.cheapest ? ' · moins chère en vente : ' + fmt(r.cheapest) + ' F' : ''}${r.sales.length ? ' · dernières ventes : ' + r.sales.map(fmt).join(', ') + ' F' : ''}`; } catch (_) {}
}
function actMarket(a, el) {
  switch (a) {
    case 'mtab': MK.tab = el.dataset.v; mkPaint(); if (MK.tab === 'buy') { if (!MK.res) mkLoad(); } else mkLoadMine(); bindMarket(); return true;
    case 'mtier': MK.tier = +el.dataset.v; mkPaint(); mkLoad(); return true;
    case 'mmiss': MK.missing = !MK.missing; mkPaint(); mkLoad(); return true;
    case 'msort': MK.sort = el.dataset.v; mkPaint(); mkLoad(); return true;
    case 'mmore': MK.off = MK.res.items.length; mkLoad(true); return true;
    case 'msell': closeModal(); sellBox(+el.dataset.i, +el.dataset.f); return true;
    case 'mcancel': call('market_cancel', {p_id:+el.dataset.id}, r => {
      const i = D.byCode.get(r.code); if (i !== undefined) { const a = S.own[r.code] || (S.own[r.code] = [0, 0, 0, 0, 0, 0]); a[r.finish]++; if (r.serial) S.lim.push([r.code, r.finish, r.serial, now()]); recount(); }
      toast('Annonce retirée : la carte est revenue dans ton album.'); MK.res = null; mkLoadMine(); }); return true;
    case 'mbuy': { const code = el.dataset.c, f = +el.dataset.f, s = +el.dataset.s || 0, p = +el.dataset.p, i = D.byCode.get(code);
      confirmBox('Acheter cette carte ?', `${esc(mkName(code, f, s))} pour <b>${fmt(p)} F</b>. Il te restera ${fmt(S.francs - p)} F.`, `Acheter · ${fmt(p)} F`, () =>
        call('market_buy', {p_id:+el.dataset.id}, r => { S.francs = r.francs; const nw = addCard(i, r.finish, r.serial || 0); SND.reveal && SND.reveal(D.tier[i]);
          toast(nw ? `${D.nom[i]} rejoint ton album !` : `${D.nom[i]} ajoutée à ta collection.`); MK.mine = null; mkLoad(); updHeader(); })); return true; }
  }
  return false;
}
function marketNews(L) {
  if (!L || !L.length) return;
  const sold = L.filter(x => x.status === 'sold'), exp = L.filter(x => x.status === 'expired');
  if (sold.length) setTimeout(() => toast(sold.length === 1 ? `Vendu : ${mkName(sold[0].code, sold[0].finish)} pour ${fmt(sold[0].price)} F (+${fmt(sold[0].net)} F)` : `${sold.length} cartes vendues au marché : +${fmt(sold.reduce((s, x) => s + x.net, 0))} F`), 1600);
  if (exp.length) setTimeout(() => toast(`${exp.length} annonce${exp.length > 1 ? 's' : ''} expirée${exp.length > 1 ? 's' : ''} : carte${exp.length > 1 ? 's' : ''} revenue${exp.length > 1 ? 's' : ''} dans ton album.`), 3200);
}
