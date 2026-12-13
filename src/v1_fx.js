/* ================= sons (synthèse originale) ================= */
const SND = {ctx:null, master:null, noise:null,
  init() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = PREF.vol; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b; return true;
    } catch (e) { this.ctx = null; return false; }
  },
  ok() { if (!PREF.sound) return false; if (!this.init()) return false; if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return true; },
  env(g, t, a, d, p) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); },
  tone(fq, dur, type = 'sine', p = .2, when = 0, to) {
    if (!this.ok()) return; const t = this.ctx.currentTime + when, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(fq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    this.env(g, t, .008, dur, p); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
  },
  noiz(dur, f0, f1, q = 1, p = .3, when = 0, type = 'bandpass') {
    if (!this.ok()) return; const t = this.ctx.currentTime + when, s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, .01, dur, p); s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  bell(f, when = 0, p = .16) { [1, 2.76, 5.4].forEach((m, i) => this.tone(f * m, 1.5 / (i + 1), 'sine', p / (i + 1.4), when)); },
  click() { this.tone(1500, .04, 'triangle', .06, 0, 700); },
  rip() { this.noiz(.34, 1500, 5600, .7, .5); this.noiz(.22, 700, 2600, 1.4, .28, .06); this.noiz(.12, 3000, 7000, 1, .2, .2); },
  whoosh() { this.noiz(.5, 280, 2800, .6, .2); },
  flip() { this.noiz(.07, 2600, 1300, 2, .22); this.tone(480, .07, 'triangle', .05); },
  reveal(r) {
    const b = [392, 440, 523.25, 587.33, 659.25, 783.99][r]; this.bell(b);
    if (r >= 2) this.bell(b * 1.5, .09, .12); if (r >= 3) this.bell(b * 2, .18, .1);
    if (r === 4) this.fanfare(); if (r === 5) this.mythic();
  },
  fanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { this.tone(f, .9, 'sawtooth', .025, .1 + i * .08); this.tone(f, 1.1, 'sine', .07, .1 + i * .08); }); },
  mythic() {
    this.tone(120, 1.6, 'sine', .4, 0, 38);
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.bell(f, .12 + i * .07, .1));
    for (let i = 0; i < 16; i++) this.tone(2200 + Math.random() * 3200, .22, 'sine', .025, .6 + i * .06);
  },
  heart() { this.tone(72, .2, 'sine', .55, 0, 42); this.tone(64, .22, 'sine', .45, .24, 38); },
  coin() { this.tone(988, .07, 'square', .04); this.tone(1319, .25, 'square', .04, .07); },
  setVol(v) { if (this.master) this.master.gain.value = v; }};

/* ================= particules ================= */
const TOUCH = matchMedia('(hover: none), (pointer: coarse)').matches;
const FX = {cv:null, ctx:null, ps:[], run:false, dpr:1,
  attach(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.resize(); },
  detach() { this.cv = null; this.ctx = null; this.ps = []; },
  resize() { if (!this.cv) return; this.dpr = Math.min(TOUCH ? 1.25 : 1.5, window.devicePixelRatio || 1); this.cv.width = innerWidth * this.dpr; this.cv.height = innerHeight * this.dpr; },
  burst(x, y, cols, n, o = {}) {
    if (!this.ctx || RM) return; if (PREF.fx === 'reduced') n = Math.ceil(n / 4); else if (TOUCH) n = Math.ceil(n * .55);
    cols = [].concat(cols);
    for (let i = 0; i < n; i++) {
      const a = o.up ? -Math.PI / 2 + (rnd() - .5) * 2.2 : rnd() * 6.283, sp = (o.sp || 7) * (.25 + rnd());
      this.ps.push({x, y, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp, l:1, d:.008 + rnd() * .018, s:(o.size || 3) * (.5 + rnd()), c:cols[i % cols.length], g:o.g ?? .08, t:o.type || 'spark', rot:rnd() * 6, vr:(rnd() - .5) * .3});
    }
    this.loop();
  },
  ring(x, y, col, sp = 12) { if (!this.ctx || RM) return; this.ps.push({x, y, r:20, vr:sp, l:1, d:.02, c:col, t:'ring'}); this.loop(); },
  loop() {
    if (this.run) return; this.run = true;
    const step = () => {
      const g = this.ctx; if (!g) { this.run = false; return; }
      try { this.frame(g); } catch (e) { this.ps = []; }
      if (this.ps.length && this.ctx) requestAnimationFrame(step); else { if (this.ctx) this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); this.run = false; }
    };
    requestAnimationFrame(step);
  },
  frame(g) {
      const W = this.cv.width, H = this.cv.height, dp = this.dpr;
      g.clearRect(0, 0, W, H);
      this.ps = this.ps.filter(p => p.l > 0);
      for (const p of this.ps) {
        p.l -= p.d; if (p.l <= 0) continue;
        if (p.t === 'ring') { p.r += p.vr; g.globalCompositeOperation = 'lighter'; g.strokeStyle = p.c; g.globalAlpha = Math.max(0, p.l) * .8; g.lineWidth = 6 * p.l * dp; g.beginPath(); g.arc(p.x * dp, p.y * dp, p.r * dp, 0, 6.283); g.stroke(); continue; }
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .985; p.vy *= .985; p.rot += p.vr;
        g.globalAlpha = Math.max(0, Math.min(1, p.l * 1.4));
        if (p.t === 'confetti') { g.globalCompositeOperation = 'source-over'; g.fillStyle = p.c; g.save(); g.translate(p.x * dp, p.y * dp); g.rotate(p.rot); g.fillRect(-p.s * dp, -p.s * .45 * dp, p.s * 2 * dp, p.s * .9 * dp * Math.abs(Math.cos(p.rot * 2))); g.restore(); }
        else { g.globalCompositeOperation = 'lighter'; g.fillStyle = p.c; g.beginPath(); g.arc(p.x * dp, p.y * dp, p.s * 2.6 * dp * p.l, 0, 6.283); g.globalAlpha *= .25; g.fill(); g.globalAlpha = Math.max(0, Math.min(1, p.l * 1.4)); g.beginPath(); g.arc(p.x * dp, p.y * dp, p.s * .8 * dp, 0, 6.283); g.fillStyle = '#fff'; g.fill(); }
      }
      g.globalAlpha = 1;
  }};
addEventListener('resize', () => FX.resize());

/* fond étoilé doré */
const BG = {cv:null, g:null, ps:[], on:false,
  init() {
    this.cv = $('#bgfx'); if (!this.cv || RM) return; this.g = this.cv.getContext('2d'); this.size();
    addEventListener('resize', () => this.size());
    for (let i = 0; i < (TOUCH ? 38 : 60); i++) this.ps.push(this.mk(true));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.start(); });
    this.start();
  },
  mk(any) { return {x:rnd(), y:any ? rnd() : 1.05, v:.00012 + rnd() * .0004, s:.6 + rnd() * 1.6, p:rnd() * 6.28, w:.01 + rnd() * .03}; },
  size() { if (!this.cv) return; const d = 1; this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; this.d = d; if (TOUCH) this.draw(); },
  start() { if (this.on || !this.g || PREF.fx === 'reduced') return; if (TOUCH) { this.on = false; this.draw(); return; } this.on = true; this.last = 0; requestAnimationFrame(t => this.step(t)); },
  step(t) {
    if (document.hidden || $('#op') || PREF.fx === 'reduced') { this.on = false; if (PREF.fx === 'reduced' && this.g) this.g.clearRect(0, 0, this.cv.width, this.cv.height); return; }
    if (t - this.last < 32) { requestAnimationFrame(x => this.step(x)); return; }   // 30 images par seconde suffisent
    this.last = t; this.draw(); requestAnimationFrame(x => this.step(x));
  },
  draw() {
    if (!this.g) return;
    const g = this.g, W = this.cv.width, H = this.cv.height; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (const p of this.ps) {
      p.y -= p.v; p.p += p.w; if (p.y < -.05) Object.assign(p, this.mk(false));
      const a = .25 + .35 * (1 + Math.sin(p.p)) / 2;
      g.fillStyle = `rgba(255,220,140,${a * .25})`; g.beginPath(); g.arc(p.x * W, p.y * H, p.s * 2.4 * Math.min(this.d, 1.5), 0, 6.283); g.fill();
      g.fillStyle = `rgba(255,240,200,${a})`; g.beginPath(); g.arc(p.x * W, p.y * H, p.s * .7 * this.d, 0, 6.283); g.fill();
    }
  }};

/* ================= inclinaison 3D & holo ================= */
let tiltEl = null, tiltRaf = 0, tiltEv = null;
function resetTilt(el) { if (!el) return; el.classList.remove('live'); ['--rx', '--ry', '--mx', '--my', '--o'].forEach(p => el.style.removeProperty(p)); }
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' && !(e.target.closest && e.target.closest('.detail, #op'))) return;
  tiltEv = e; if (tiltRaf) return;
  tiltRaf = requestAnimationFrame(() => {
    tiltRaf = 0; const ev = tiltEv; const el = ev.target && ev.target.closest ? ev.target.closest('.card') : null;
    if (el !== tiltEl) { resetTilt(tiltEl); tiltEl = el; }
    if (!el || RM) return;
    const r = el.getBoundingClientRect(), px = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), py = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
    el.classList.add('live');
    el.style.setProperty('--ry', ((px - .5) * 26).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((.5 - py) * 22).toFixed(2) + 'deg');
    el.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    el.style.setProperty('--o', Math.min(1, Math.hypot(px - .5, py - .5) * 2).toFixed(2));
  });
}, {passive:true});
document.addEventListener('pointerleave', () => { resetTilt(tiltEl); tiltEl = null; });
document.addEventListener('pointercancel', () => { resetTilt(tiltEl); tiltEl = null; });

