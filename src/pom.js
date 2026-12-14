/* ---------- v7 · « Plus ou moins » du jour : laquelle a le plus d'habitants ? ----------
   La même suite de 31 communes pour tout le monde, calculée par le même algorithme que supabase/pom.sql
   (générateur congruentiel mod 2^31 semé par la date de Paris, communes rangées par code INSEE).
   Avec un compte, le serveur garde les réponses, chronomètre et verse les récompenses ; en invité, tout se fait ici.
   L'entraînement est une partie locale au hasard, sans récompense ni classement. */
const POM_MAX = 30, POM_T = 10;
function parisDay(t = Date.now()) {
  const p = {}; new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}`;
}
const pomDays = (d, from) => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))) / 864e5);
const pomNum = d => pomDays(d, '2026-12-13');
const pomSeed = d => (pomDays(d, '2026-01-01') * 7919 + 17) % 2147483648;
function pomNextS() {   // secondes avant minuit à Paris
  const p = {}; new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Paris', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'}).formatToParts(new Date()).forEach(x => { p[x.type] = +x.value || 0; });
  return Math.max(1, 86400 - (p.hour * 3600 + p.minute * 60 + p.second));
}
let POMP = null;
function pomPools() {
  if (POMP) return POMP;
  const by = (a, b) => D.code[a] < D.code[b] ? -1 : D.code[a] > D.code[b] ? 1 : 0, A = [], B = [];
  for (let i = 0; i < D.N; i++) { if (D.pop[i] >= 100) A.push(i); if (D.pop[i] >= 5000) B.push(i); }
  A.sort(by); B.sort(by); return POMP = {A, B};
}
function pomChain(seed) {
  const {A, B} = pomPools(), M = 2147483648n, K = 1103515245n, ch = [], used = new Set();
  let s = BigInt(seed % 2147483648), prev = 0;
  for (let k = 0; k <= POM_MAX; k++) {
    let tries = 0, i;
    for (;;) {
      tries++;
      s = (s * K + 12345n) % M; const big = (s / 65536n) % 2n === 0n;
      s = (s * K + 12345n) % M; const L = big ? B : A; i = L[Number((s / 128n) % BigInt(L.length))];
      if (k === 0) break;
      const p = D.pop[i], r = k <= 3 ? 400 : k <= 8 ? 250 : k <= 15 ? 160 : 125;   // écart minimal en %
      if (!used.has(i) && p !== prev && (Math.max(p, prev) * 100 >= Math.min(p, prev) * r || tries >= 500)) break;
    }
    ch.push(i); used.add(i); prev = D.pop[i];
  }
  return ch;
}
const POMC = {};
const pomDayChain = d => POMC[d] || (POMC[d] = pomChain(pomSeed(d)));

/* partie invitée : même règles que le serveur, enregistrées dans la sauvegarde locale */
const PomLocal = {
  json(d, P, ch) {
    const o = {day:d, num:pomNum(d), max:POM_MAX, played:!!P, step:P ? P.step : 0, score:P ? P.score : 0, done:!!(P && P.done), why:P ? P.why : null,
      res:P ? P.res : '', b:P ? P.b : 0, f:P ? P.f : 0, next_s:pomNextS()};
    if (P && !P.done) Object.assign(o, {left:{code:D.code[ch[P.step]], pop:D.pop[ch[P.step]]}, right:{code:D.code[ch[P.step + 1]]}, left_s:Math.max(0, POM_T - (Date.now() - P.q) / 1000)});
    else if (P) o.seen = ch.slice(0, Math.min(POM_MAX + 1, P.step + 2)).map(i => ({code:D.code[i], pop:D.pop[i]}));
    return o;
  },
  cur() { const d = parisDay(); return S.pom && S.pom.day === d ? S.pom : null; },
  state() {
    const d = parisDay(), P = this.cur(), ch = pomDayChain(d);
    if (P && !P.done && Date.now() - P.q > (POM_T + 3) * 1000) this.finish(P, 'temps');
    return this.json(d, P, ch);
  },
  start() {
    const d = parisDay();
    if (!this.cur()) { S.pom = {day:d, step:0, score:0, done:false, why:null, res:'', b:0, f:0, q:Date.now()}; save(true); }
    return this.state();
  },
  answer(more) {
    const d = parisDay(), P = this.cur(); if (!P || P.done) return {err:'Pas de partie en cours.'};
    const ch = pomDayChain(d), a = D.pop[ch[P.step]], ri = ch[P.step + 1], b = D.pop[ri]; let ok = false;
    if (more == null || Date.now() - P.q > (POM_T + 3) * 1000) this.finish(P, 'temps');
    else {
      ok = more ? b > a : b < a;
      if (ok) { P.score++; P.step++; P.res += 'V'; P.q = Date.now(); if (P.step >= POM_MAX) this.finish(P, 'parfait'); }
      else this.finish(P, 'erreur');
    }
    save(true);
    return Object.assign(this.json(d, P, ch), {ok, rev:{code:D.code[ri], pop:b}});
  },
  finish(P, why) {
    if (P.done) return;
    P.done = true; P.why = why; if (why !== 'parfait') P.res += 'X';
    P.b = Math.min(5, Math.floor(P.score / 4)); P.f = 10 * P.score;
    S.bonus += P.b; S.francs += P.f; S.stats.earned += P.f; track('pom'); save(true);
  }};
const PomBackend = {
  state() { return Online.on ? guard(() => Online.rpc('pom_state')) : Promise.resolve(PomLocal.state()); },
  start() { return Online.on ? guard(() => Online.rpc('pom_start')) : Promise.resolve(PomLocal.start()); },
  answer(more) { return Online.on ? guard(() => Online.rpc('pom_answer', {p_more:more})) : Promise.resolve(PomLocal.answer(more)); }};

/* état de la page */
const POM = {st:null, mode:'day', tr:null, board:null, lock:false, t:0, t0:0, dl:0};
function pomTrainNew() {
  const b = new Uint32Array(1); crypto.getRandomValues(b);
  POM.tr = {ch:pomChain(b[0] % 2147483648), step:0, score:0, done:false, res:'', why:null, q:Date.now()};
}
function pomTrainState() {
  const T = POM.tr, o = {train:true, max:POM_MAX, step:T.step, score:T.score, done:T.done, why:T.why, res:T.res, b:0, f:0};
  if (!T.done) Object.assign(o, {left:{code:D.code[T.ch[T.step]], pop:D.pop[T.ch[T.step]]}, right:{code:D.code[T.ch[T.step + 1]]}, left_s:Math.max(0, POM_T - (Date.now() - T.q) / 1000)});
  else o.seen = T.ch.slice(0, Math.min(POM_MAX + 1, T.step + 2)).map(i => ({code:D.code[i], pop:D.pop[i]}));
  return o;
}
function pomTrainAnswer(more) {
  const T = POM.tr, a = D.pop[T.ch[T.step]], ri = T.ch[T.step + 1], b = D.pop[ri]; let ok = false;
  if (more != null) ok = more ? b > a : b < a;
  if (ok) { T.score++; T.step++; T.res += 'V'; T.q = Date.now(); if (T.step >= POM_MAX) { T.done = true; T.why = 'parfait'; } }
  else { T.done = true; T.why = more == null ? 'temps' : 'erreur'; T.res += 'X'; }
  return Object.assign(pomTrainState(), {ok, rev:{code:D.code[ri], pop:b}});
}

/* tuile d'accueil */
function pomBrief() {
  if (Online.on) return Online.pom || null;
  const P = PomLocal.cur(); return {num:pomNum(parisDay()), played:!!P, done:!!(P && P.done), score:P ? P.score : 0};
}
function pomTileHTML() {
  const b = pomBrief(); if (!b) return '';
  const body = !b.played ? `<h3>Laquelle a le plus d'habitants&nbsp;?</h3><p class="note">Deux communes, une question : plus ou moins ? 30 duels, 10 secondes chacun, la même partie pour toute la France. Jusqu'à <b style="color:var(--goldl)">5 boosters</b> à gagner.</p>
      <button class="btn gold" data-act="pomopen">${ico('spark')}Jouer la partie du jour</button>`
    : !b.done ? `<h3>Partie en cours</h3><p class="note">Le chrono tourne : reprends vite ta série de ${b.score}.</p><button class="btn gold" data-act="pomopen">Reprendre</button>`
    : `<h3>Ta série du jour : ${b.score}<small> / ${POM_MAX}</small></h3><p class="note">Nouvelle partie dans <b class="cd">${hm(pomNextS() * 1000)}</b>. Compare ton score avec tes amis.</p><button class="btn ghost" data-act="pomopen">${ico('trophy')}Voir le résultat</button>`;
  return `<div class="tile pomtile"><div class="evhead"><span class="tag g">Plus ou moins · #${b.num}</span>${b.done ? '<span class="note">joué aujourd\'hui ✓</span>' : '<span class="note">nouveau chaque jour à minuit</span>'}</div>${body}</div>`;
}

/* page #pom */
function vPom() { return `<div id="pombody" class="pom">${pomBodyHTML()}</div>`; }
function pomBodyHTML() {
  const st = POM.mode === 'train' && POM.tr ? pomTrainState() : POM.st;
  if (!st) return `<div class="panel orn"><p class="lead">Chargement de la partie du jour…</p></div>`;
  if (st.played === false && !st.train) return pomIntroHTML(st);
  if (!st.done) return pomPlayHTML(st);
  return pomResultHTML(st);
}
function pomIntroHTML(st) {
  return `<div class="panel orn pomintro"><span class="tag g">Plus ou moins · #${st.num}</span>
    <h2 class="h2">Laquelle a le plus d'habitants&nbsp;?</h2>
    <p class="lead">Tu vois une commune et son nombre d'habitants. La suivante en a-t-elle <b>plus</b> ou <b>moins</b> ? Bonne réponse : elle prend la place de la première et une nouvelle arrive. Une erreur et c'est fini.</p>
    <ul class="pomrules"><li><b>30 duels</b>, de plus en plus serrés</li><li><b>10 secondes</b> par réponse ; le chrono continue si tu quittes la page</li>
      <li><b>Une partie par jour</b>, la même pour toute la France : compare ton score avec tes amis</li>
      <li>Gains : <b>10 F</b> par bonne réponse et <b>1 booster</b> toutes les 4 (5 au plus)</li></ul>
    <div class="row"><button class="btn gold big" data-act="pomgo">${ico('spark')}Commencer</button><button class="btn ghost" data-act="pomtrain">S'entraîner (sans gain)</button></div>
    <p class="note" style="margin-top:14px">Populations légales INSEE en vigueur au 1er janvier 2026.${Online.on ? ' Tes réponses sont vérifiées et chronométrées par le serveur.' : ' En invité, la partie est enregistrée sur cet appareil ; crée un compte pour le classement entre amis.'}</p></div>`;
}
function pomTile(code, pop, right) {
  const i = D.byCode.get(code); if (i === undefined) return '';
  const c = C(i);
  return `<div class="pomc ${right ? 'r' : 'l'}" style="--ec:${REGCOL[c.reg] || '#4f6bff'}"><div class="pomart" data-art="${i}">${artHTML(i, 500)}</div><div class="pomsh"></div>
    <div class="pomtx"><b class="pomname">${esc(c.nom)}</b><span class="pomdep">${esc(c.depN)} (${esc(c.dep)})${has(i) ? ' · <i>dans ta collection</i>' : ''}</span>
      ${right ? `<div class="pomn"><b class="pomv">?</b><span>habitants</span></div><div class="pombtn"><button class="btn gold" data-act="pomans" data-m="1">▲ Plus</button><button class="btn dark" data-act="pomans" data-m="0">▼ Moins</button></div>`
        : `<div class="pomn"><b>${fmt(pop)}</b><span>habitants</span></div>`}</div></div>`;
}
function pomPlayHTML(st) {
  return `<div class="pomtop"><div><span class="tag g">${st.train ? 'Entraînement · sans gain' : `Plus ou moins · #${st.num}`}</span><h2 class="h2">Plus ou moins d'habitants&nbsp;?</h2></div>
      <div class="pomsc"><b>${st.score}</b><span>série</span></div></div>
    <div class="pomclock" aria-hidden="true"><i id="pomclk"></i></div>
    <div class="pomduel" id="pomduel">${pomTile(st.left.code, st.left.pop, false)}<div class="pomvs">ou</div>${pomTile(st.right.code, null, true)}</div>
    <p class="note pomhint">Touche ▲ Plus ou ▼ Moins${TOUCH ? '' : ' (ou les flèches du clavier)'} · question ${st.step + 1} sur ${POM_MAX}</p>`;
}
const pomSquares = res => { const s = [...res].map(x => x === 'V' ? '🟩' : '🟥'), L = []; for (let k = 0; k < s.length; k += 10) L.push(s.slice(k, k + 10).join('')); return L; };
function pomWhy(st) {
  const s = st.seen || [], A = s[s.length - 2], B = s[s.length - 1], nm = x => x && D.byCode.has(x.code) ? D.nom[D.byCode.get(x.code)] : '';
  if (st.why === 'parfait') return 'Parfait : 30 sur 30 !';
  if (st.why === 'temps') return 'Temps écoulé : 10 secondes par réponse.';
  return A && B ? `Raté : ${esc(nm(B))} compte ${fmt(B.pop)} habitants, ${esc(nm(A))} en compte ${fmt(A.pop)}.` : 'Raté !';
}
function pomResultHTML(st) {
  const L = pomSquares(st.res || ''), seen = st.seen || [];
  const board = st.train ? '' : Online.on ? `<div class="grid2 pomboards" id="pomboard">${pomBoardHTML()}</div>`
    : `<div class="invite">${ico('trophy')}<div><b>Compare-toi à tes amis</b><span>Crée un compte gratuit : classement du jour entre amis et dans toute la France.</span></div><a class="btn gold sm" href="#compte">Créer un compte</a></div>`;
  return `<div class="panel orn pomres"><span class="tag g">${st.train ? 'Entraînement · sans gain' : `Plus ou moins · #${st.num}`}</span>
      <div class="pombig">${st.score}<small> / ${POM_MAX}</small></div><p class="lead">${pomWhy(st)}</p>
      <div class="pomgrid" aria-label="${st.score} bonnes réponses">${L.map(l => `<div>${l}</div>`).join('')}</div>
      ${st.train ? '' : `<p class="note">${st.b || st.f ? `Gagné : <b style="color:var(--goldl)">${[st.b ? `${st.b} booster${st.b > 1 ? 's' : ''}` : '', st.f ? `${fmt(st.f)} F` : ''].filter(Boolean).join(' + ')}</b>. ` : 'Pas de gain cette fois : 1 booster toutes les 4 bonnes réponses. '}Nouvelle partie dans <b>${hm((st.next_s || pomNextS()) * 1000)}</b>.</p>`}
      <div class="row">${st.train ? `<button class="btn gold" data-act="pomtrain">Rejouer</button><button class="btn ghost" data-act="pomday">Partie du jour</button>`
        : `<button class="btn gold" data-act="pomshare">${ico('copy')}Partager mon score</button><button class="btn ghost" data-act="pomtrain">S'entraîner</button>`}</div></div>
    ${board}
    <div class="panel pomrecap"><h3 class="h3">Les communes de la partie</h3><ol>${seen.map((x, k) => { const i = D.byCode.get(x.code); if (i === undefined) return '';
      const miss = k === seen.length - 1 && st.why !== 'parfait'; return `<li class="${miss ? 'ko' : ''}"><a href="#" data-act="pomcard" data-i="${i}">${esc(D.nom[i])}</a><span>${esc(D.depN[depOf(i)])}</span><b>${fmt(x.pop)}</b></li>`; }).join('')}</ol>
      <p class="note">Populations légales INSEE en vigueur au 1er janvier 2026. Touche une commune pour voir sa carte.</p></div>`;
}
function pomBoardHTML() {
  const B = POM.board;
  if (!B) return `<div class="panel"><p class="note">Chargement du classement…</p></div>`;
  const row = (p, k) => `<div class="lbr ${p.me ? 'me' : ''}"><span class="rk">${k + 1}</span>${avatar(p.pseudo)}<b>${esc(p.pseudo)}${p.me ? ' (toi)' : ''}</b><span class="note">série</span><span class="nb">${p.score}</span></div>`;
  return `<div class="panel"><h3 class="h3">Entre amis aujourd'hui</h3>${B.friends.length > 1 ? B.friends.map(row).join('') : `${B.friends.map(row).join('')}<p class="note">Aucun ami n'a encore joué aujourd'hui. Envoie-leur ton score !</p>`}</div>
    <div class="panel"><h3 class="h3">Toute la France</h3>${B.top.map(row).join('')}<p class="note">${fmt(B.total)} partie${B.total > 1 ? 's' : ''} terminée${B.total > 1 ? 's' : ''} aujourd'hui${B.rank ? ` · tu es ${B.rank}${B.rank === 1 ? 'er' : 'e'}` : ''}.</p></div>`;
}
async function pomLoadBoard() {
  if (!Online.on || POM.mode === 'train') return;
  try { POM.board = await Online.rpc('pom_board'); } catch (e) { return; }
  const el = $('#pomboard'); if (el && cur === 'pom') el.innerHTML = pomBoardHTML();
}
function pomPaint() {
  const el = $('#pombody'); if (!el || cur !== 'pom') return;
  el.innerHTML = pomBodyHTML(); updHeader(); needShards($$('[data-art]', el).map(x => +x.dataset.art));
  const st = POM.mode === 'train' && POM.tr ? pomTrainState() : POM.st;
  clearTimeout(POM.t);
  if (st && !st.done && st.left) {
    const s = Math.max(0, +st.left_s || 0), k = $('#pomclk');
    if (k) { k.style.transition = 'none'; k.style.width = (s / POM_T * 100) + '%'; void k.offsetWidth; k.style.transition = `width ${s}s linear`; k.style.width = '0%'; }
    POM.lock = false; POM.t = setTimeout(() => { if (cur === 'pom' && !POM.lock) pomAnswer(null); }, s * 1000 + 150);
  }
  if (st && st.done && !st.train && Online.on && !POM.board) pomLoadBoard();
}
async function pomLoad() {
  if (POM.mode === 'train') { pomPaint(); return; }
  const r = await PomBackend.state(); if (r && !r.err) POM.st = r; else if (r && r.err) toast(r.err);
  pomPaint();
}
function bindPom() { pomLoad(); }
async function pomAnswer(more) {
  if (POM.lock) return; POM.lock = true; clearTimeout(POM.t);
  $$('[data-act="pomans"]').forEach(b => { b.disabled = true; });
  const train = POM.mode === 'train';
  const r = train ? pomTrainAnswer(more) : await PomBackend.answer(more);
  if (!r || r.err) { toast(r ? r.err : 'Erreur'); POM.lock = false; return pomLoad(); }
  const k = $('#pomclk'); if (k) { const w = getComputedStyle(k).width; k.style.transition = 'none'; k.style.width = w; }
  const tile = $('.pomc.r'), v = $('.pomc.r .pomv'), n = r.rev.pop, t0 = performance.now(), dur = RM ? 0 : 650;
  const step = t => { const p = dur ? Math.min(1, (t - t0) / dur) : 1; if (v) v.textContent = fmt(Math.round(n * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (tile) tile.classList.add(r.ok ? 'ok' : 'ko');
  if (r.ok) { if (SND.ok()) { SND.bell(880, 0, .12); SND.bell(1320, .08, .1); } }
  else if (SND.ok()) SND.tone(196, .35, 'sawtooth', .08, 0, 98);
  if (!train) { POM.st = r; if (r.done) { if (Online.on) { S.bonus += r.b || 0; S.francs += r.f || 0; Online.pom = {num:r.num, played:true, done:true, score:r.score}; } POM.board = null; } }
  setTimeout(() => {
    if (cur !== 'pom') return;
    if (r.done) { if (!train && r.why === 'parfait' && SND.ok()) SND.fanfare(); pomPaint(); window.scrollTo({top:0, behavior:'smooth'}); return; }
    const duel = $('#pomduel'); if (duel && !RM) { duel.classList.add('slide'); setTimeout(pomPaint, 260); } else pomPaint();
  }, r.ok ? 900 : 1500);
}
function pomShareText(st) {
  return `Bourgade · Plus ou moins #${st.num}\n${st.why === 'parfait' ? 'Parfait : 30/30 🏆' : `Série de ${st.score} 🔥`}\n${pomSquares(st.res || '').join('\n')}\nLaquelle a le plus d'habitants ? À toi : ${SITE}#pom`;
}
async function pomShare() {
  const st = POM.st; if (!st || !st.done) return; const text = pomShareText(st);
  track('partage');
  if (navigator.share) { try { await navigator.share({text}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Résultat copié : colle-le où tu veux.'); }
  catch (_) { modal(`<h2 class="h2" style="font-size:26px;margin-right:40px">Ton résultat</h2><textarea class="in" rows="7" style="width:100%" readonly>${esc(text)}</textarea>`, true); }
}
function actPom(a, el) {
  switch (a) {
    case 'pomopen': POM.mode = 'day'; if (cur === 'pom') pomLoad(); else location.hash = '#pom'; return true;
    case 'pomgo': (async () => { const r = await PomBackend.start(); if (r.err) { toast(r.err); return; } POM.mode = 'day'; POM.st = r; if (Online.on) Online.pom = {num:r.num, played:true, done:r.done, score:r.score}; pomPaint(); })(); return true;
    case 'pomans': pomAnswer(el.dataset.m === '1'); return true;
    case 'pomtrain': POM.mode = 'train'; pomTrainNew(); if (cur === 'pom') pomPaint(); else location.hash = '#pom'; return true;
    case 'pomday': POM.mode = 'day'; pomLoad(); return true;
    case 'pomshare': pomShare(); return true;
    case 'pomcard': openDetail(+el.dataset.i); return true;
  }
  return false;
}
document.addEventListener('keydown', e => {
  if (cur !== 'pom' || POM.lock || $('#modal') || (document.activeElement && document.activeElement.matches('input, textarea, select'))) return;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const b = $(`[data-act="pomans"][data-m="${e.key === 'ArrowUp' ? 1 : 0}"]`); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
});
