/* Laya homepage.
   Everything that moves runs on one motion engine (vendor/anime.umd.min.js, MIT):
   - one paused main timeline holds the 3D engine's moves, with a label per chapter;
   - page scroll is converted to a time on that timeline section by section, with a trailing lag;
   - the dial is HTML (SVG ring, 180 tick divs, a 2D canvas) layered over a three.js scene.
*/
(() => {
'use strict';
const d = document, root = d.documentElement, body = d.body;
const A = window.anime;
if (!A) { root.classList.remove('js'); return; }           // plain readable page
const { animate, createTimeline, createTimer, stagger, eases, utils } = A;

const $ = (s, el = d) => el.querySelector(s);
const $$ = (s, el = d) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mq = q => (window.matchMedia ? window.matchMedia(q).matches : false);
const reduce = mq('(prefers-reduced-motion: reduce)');
let vw = innerWidth, vh = innerHeight;
const narrow = () => vw < 900;

/* ---------- colour: the 18-step hue wheel, one hue per module ---------- */
const HUES = ['#f2bf58','#f3d859','#e7f14b','#c0f037','#a2f039','#70e347','#5ef36b','#5ef390','#4be3f1',
              '#12a4ed','#154ad9','#4b4bf1','#7c59f3','#b15ef3','#e55ef3','#f35ed4','#e56098','#f3805b'];
const BG = '#161827', LIGHT = '#e9e2d2';
const rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
const mixRGB = (a, b, t) => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], t)));
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const shade = (hex, step) => css(mixRGB(rgb(hex), rgb(BG), step / 8));   // 8 steps into the background

/* ---------- small helpers ---------- */
function splitChars(el) {
  const words = el.textContent.split(' ');
  el.textContent = '';
  const chars = [];
  words.forEach((w, wi) => {
    const ws = d.createElement('span'); ws.className = 'w'; ws.style.display = 'inline-block'; ws.style.whiteSpace = 'nowrap';
    [...w].forEach(c => { const s = d.createElement('span'); s.className = 'ch'; s.textContent = c; ws.appendChild(s); chars.push(s); });
    el.appendChild(ws);
    if (wi < words.length - 1) el.appendChild(d.createTextNode(' '));
  });
  return chars;
}
function copyText(btn, text) {
  const done = () => { btn.classList.add('done'); const l = btn.getAttribute('aria-label'); btn.setAttribute('aria-label', 'Copied');
    if (btn.classList.contains('code-copy')) btn.textContent = 'Copied';
    setTimeout(() => { btn.classList.remove('done'); btn.setAttribute('aria-label', l || 'Copy');
      if (btn.classList.contains('code-copy')) btn.textContent = 'Copy'; }, 1400); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
}
const ESC = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function highlight(src) {           // tiny tokenizer, enough for the code cards
  const re = /(\/\/.*$)|('[^']*'|"[^"]*"|`[^`]*`)|\b(import|from|const|let|return|new|export|true|false)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(?=\()|([{}()[\]])/gm;
  let out = '', i = 0, m;
  while ((m = re.exec(src))) {
    out += ESC(src.slice(i, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : m[5] ? 'f' : 'p';
    out += `<span class="${cls}">${ESC(m[0])}</span>`; i = m.index + m[0].length;
  }
  return out + ESC(src.slice(i));
}
function easeFn(name, ...args) {    // anime's eases: some are functions, some return functions
  const e = eases[name]; if (!e) return t => t;
  const probe = e(0.5);
  return typeof probe === 'number' ? e : e(...args);
}

/* ---------- header, menu, search, copy, newsletter ---------- */
const menuBtn = $('.menu-btn'), mnav = $('#mnav');
function setMenu(open) { mnav.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.textContent = open ? 'Close' : 'Menu'; body.classList.toggle('menu-open', open); }
menuBtn.addEventListener('click', () => setMenu(mnav.hidden));
$$('a', mnav).forEach(a => a.addEventListener('click', () => setMenu(false)));

const search = $('.search'), sIn = $('.search-in'), sRes = $('.search-res');
// Search opens on this list; typing filters the full index
const IDX = [['Getting started','engine','Engine'],['Getting started','editor','Studio'],['Animation','engine','Engine'],['Layout','engine','Engine'],
  ['Timeline','engine','Engine'],['onScroll','engine','Engine / Events'],['3D bridge','engine','Engine / Adapters'],['Interface','editor','Studio'],
  ['Editing values','editor','Studio'],['Editing the timeline','editor','Studio'],['Saving','editor','Studio'],['AI coding agents','editor','Studio'],
  ['Timer','engine','Engine'],['Animatable','engine','Engine'],['Draggable','engine','Engine'],['Scope','engine','Engine'],
  ['morph()','engine','Engine / SVG'],['drawable()','engine','Engine / SVG'],['path()','engine','Engine / SVG'],
  ['split()','engine','Engine / Text'],['scramble()','engine','Engine / Text'],['stagger()','engine','Engine / Utilities'],
  ['Easings','engine','Engine'],['Spring','engine','Engine / Easings'],['WAAPI','engine','Engine']];
let sFilter = 'all', sOpener = null;
function renderSearch() {
  const q = sIn.value.trim().toLowerCase();
  const hits = IDX.filter(([t, k, sub]) => (sFilter === 'all' || k === sFilter) && (t + ' ' + sub).toLowerCase().includes(q)).slice(0, 12);
  sRes.innerHTML = hits.length ? hits.map(([t, k, sub]) => `<li><a href="#">${ESC(t)}<small>${ESC(sub)}</small></a></li>`).join('')
    : '<li class="none">No results. Try another word.</li>';
}
function openSearch(from) { sOpener = from || d.activeElement; search.hidden = false; setMenu(false); renderSearch(); sIn.focus(); }
function closeSearch() { search.hidden = true; if (sOpener && sOpener.focus) sOpener.focus(); }
$$('.nav-search').forEach(b => b.addEventListener('click', () => openSearch(b)));
$('.search-close').addEventListener('click', closeSearch);
search.addEventListener('click', e => { if (e.target === search) closeSearch(); });
sIn.addEventListener('input', renderSearch);
$$('.search-filters button').forEach(b => b.addEventListener('click', () => {
  sFilter = b.dataset.f;
  $$('.search-filters button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  renderSearch();
}));
d.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); search.hidden ? openSearch() : closeSearch(); return; }
  if (e.key === 'Escape') { if (!search.hidden) closeSearch(); else if (!mnav.hidden) { setMenu(false); menuBtn.focus(); } }
  if (e.key === 'Tab' && !search.hidden) {         // keep focus inside the search box
    const f = $$('input, button, a[href]', $('.search-box')); const first = f[0], lastEl = f[f.length - 1];
    if (e.shiftKey && d.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && d.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  }
});
$$('.copy[data-copy]').forEach(b => b.addEventListener('click', () => copyText(b, b.dataset.copy)));

const news = $('.news');
news.addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('input', news), msg = $('.news-msg', news);
  if (!inp.value || (inp.checkValidity && !inp.checkValidity())) { msg.textContent = 'Please enter a valid email address.'; inp.focus(); return; }
  msg.textContent = "Thanks, you're on the list. (Demo site: nothing was sent.)"; inp.value = '';
});

/* ---------- sponsors ---------- */
const av = $('.avatars');
for (let i = 0; i < 46; i++) { const s = d.createElement('span'); s.style.background = shade(HUES[(i * 7) % 18], (i % 3) * 1.5); av.appendChild(s); }
const fundObj = { v: 0 }; let fundDone = false;
function runFund() {
  if (fundDone) return; fundDone = true;
  const pct = $('.fund-pct'), bar = $('.fund-bar i');
  if (reduce) { pct.textContent = '68'; bar.style.transform = 'scaleX(.68)'; return; }
  animate(fundObj, { v: 68, duration: 1600, ease: 'outExpo', onUpdate: () => {
    pct.textContent = Math.round(fundObj.v); bar.style.transform = `scaleX(${fundObj.v / 100})`; } });
}

/* ---------- modules list + bundle sizes (illustrative figures; they add up to 49.42 KB) ---------- */
const CORE = { Timer: 2.41, Animation: 4.66, Engine: 1.48, Utils: 1.62, Easings: 1.35 };                  // 11.52
const OPTS = { Timeline: 2.86, Animatable: 1.73, Draggable: 5.12, Layout: 6.04, Scope: 1.37, Scroll: 3.58,
               SVG: 2.71, Text: 3.37, Stagger: 1.09, Spring: 0.96, WAAPI: 2.74, 'Three.js': 6.33 };        // 37.90
const ORDER = ['Timer','Animation','Timeline','Animatable','Draggable','Layout','Scope','Scroll','SVG','Text','Utils','Stagger','Easings','Spring','WAAPI','Engine','Three.js'];
const M = {}; Object.keys(OPTS).forEach(k => (M[k] = { f: 1 }));
const modList = $('.mod-list');
modList.innerHTML = ORDER.map(n => `<li data-m="${n}"><span>${n}</span><b>${(CORE[n] || OPTS[n]).toFixed(2)}</b></li>`).join('');
const modLis = {}; $$('li', modList).forEach(li => (modLis[li.dataset.m] = li));
const kbEl = $('.kb'), kbBar = $('.kb-bar i');
const CORE_KB = Object.values(CORE).reduce((a, b) => a + b, 0), TOTAL_KB = CORE_KB + Object.values(OPTS).reduce((a, b) => a + b, 0);
let lastKb = -1;
function updateKb() {
  let kb = CORE_KB; for (const k in OPTS) kb += OPTS[k] * M[k].f;
  if (Math.abs(kb - lastKb) < .005) return; lastKb = kb;
  kbEl.textContent = kb.toFixed(2); kbBar.style.transform = `scaleX(${kb / TOTAL_KB})`;
  for (const k in OPTS) modLis[k].classList.toggle('off', M[k].f < .5);
}

/* ---------- the dial: rainbow ring, 180 ticks, canvas ---------- */
const dialEl = $('.dial'), dialIn = $('.dial-in'), segsG = $('.segs'), ticksEl = $('.ticks'), arcEl = $('.ring-arc');
const dcv = $('.dial-cv'), dctx = dcv.getContext('2d'), ddom = $('.dial-dom');
const SVGNS = 'http://www.w3.org/2000/svg';
HUES.forEach((c, i) => {
  const a0 = (-90 + i * 20 + 1.4) * Math.PI / 180, a1 = (-90 + i * 20 + 18.6) * Math.PI / 180, r = 88;
  const p = d.createElementNS(SVGNS, 'path');
  p.setAttribute('d', `M ${(Math.cos(a0) * r).toFixed(2)} ${(Math.sin(a0) * r).toFixed(2)} A ${r} ${r} 0 0 1 ${(Math.cos(a1) * r).toFixed(2)} ${(Math.sin(a1) * r).toFixed(2)}`);
  p.style.stroke = c; p.style.color = c; segsG.appendChild(p);
});
const ticks = [];
for (let i = 0; i < 180; i++) {
  const t = d.createElement('i'); t.className = 'tick' + (i % 10 === 0 ? ' major' : '');
  t.style.setProperty('--a', (i * 2) + 'deg'); ticksEl.appendChild(t); ticks.push(t);
}
let R = 200, DPR = 1;
function sizeDial() {
  const r = dialEl.getBoundingClientRect();
  R = (r.width || Math.min(vh * .6, vw * .4)) / 2;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  dcv.width = Math.round(R * 2 * DPR); dcv.height = Math.round(R * 2 * DPR);
  dialEl.style.setProperty('--R', R + 'px');
}

/* persistent 13x13 dot grid; changes colour ring by ring from the centre */
const GRID = [];
for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
  const gx = (x - 6) / 6, gy = (y - 6) / 6, dist = Math.hypot(gx, gy);
  if (dist > 1.02) continue;
  GRID.push({ gx, gy, dist, r: 1, from: rgb(shade('#f2bf58', 5)), to: rgb(shade('#f2bf58', 5)), t0: 0 });
}
let gridAlpha = .9;
function gridColour(hex, now) {
  const to = rgb(shade(hex, 5));
  GRID.forEach(g => { g.from = gridCol(g, now); g.to = to; g.t0 = now + g.dist * 230; });
}
function gridCol(g, now) { return mixRGB(g.from, g.to, clamp((now - g.t0) / 260, 0, 1)); }

/* ---------- dial demos: one per chapter, cross-faded ---------- */
let chapterColor = '#f2bf58', chapterP = 0;
const W = () => R * 1.04;                   // inner drawing square
const DEMOS = {};

// hero: seventy-two lines and thirty-two dots draw the current easing curve
DEMOS.ease = (() => {
  const LIST = [['inOutQuad'],['inOutCubic'],['outBack',2],['inOutExpo'],['outElastic',1,.45],['inOutSine'],['outBounce'],['inOutBack',1.6],['inOutCirc'],['outExpo']];
  const lines = Array.from({ length: 72 }, () => ({ v: 0, t: 0 }));
  const dots = Array.from({ length: 32 }, () => ({ v: 0, t: 0 }));
  let li = 0, timer = null;
  function setEase(i, instant) {
    const f = easeFn(...LIST[i % LIST.length]);
    const samples = Array.from({ length: 201 }, (_, k) => f(k / 200));
    lines.forEach((o, k) => { const u = k / 71; let j = samples.findIndex(s => s >= u); if (j < 0) j = 200; o.t = j / 200; });
    dots.forEach((o, k) => { o.t = f(k / 31); });
    if (instant) { lines.forEach(o => (o.v = o.t)); dots.forEach(o => (o.v = o.t)); return; }
    animate(lines, { v: o => o.t, duration: 420, delay: stagger(3), ease: 'inOutQuad' });
    animate(dots, { v: o => o.t, duration: 420, delay: stagger(6), ease: 'inOutQuad' });
  }
  setEase(0, true);
  return {
    a: { v: 0 },
    start() { if (reduce || timer) return; timer = createTimer({ duration: 520, loop: true, onLoop: () => setEase(++li) }); },
    stop() { if (timer) { timer.pause(); timer = null; } },
    draw(c, now, al) {
      const w = W() * .86, x0 = -w / 2, y0 = w / 2;
      c.globalAlpha = al * .55; c.strokeStyle = chapterColor; c.lineWidth = 1;
      c.beginPath();
      lines.forEach((o, k) => { const y = y0 - (k / 71) * w; c.moveTo(x0, y); c.lineTo(x0 + o.v * w, y); });
      c.stroke();
      c.globalAlpha = al; c.fillStyle = chapterColor;
      dots.forEach((o, k) => { const x = x0 + (k / 31) * w, y = y0 - clamp(o.v, -.3, 1.3) * w; c.beginPath(); c.arc(x, y, 2.4, 0, 6.283); c.fill(); });
    }
  };
})();

// Timeline: a hand turns with scroll and the ticks jump outward as it passes
DEMOS.clock = {
  a: { v: 0 }, handDeg: 0,
  draw(c, now, al) {
    const ang = chapterP * 360 * 1.5; this.handDeg = ang;
    const rad = (ang - 90) * Math.PI / 180, L = R * .6;
    c.globalAlpha = al; c.strokeStyle = chapterColor; c.fillStyle = chapterColor; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-Math.cos(rad) * L * .18, -Math.sin(rad) * L * .18); c.lineTo(Math.cos(rad) * L, Math.sin(rad) * L); c.stroke();
    c.beginPath(); c.arc(0, 0, 6, 0, 6.283); c.fill();
    c.lineWidth = 1.5;
    for (let h = 0; h < 12; h++) { const a = h * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(a) * R * .5, Math.sin(a) * R * .5); c.lineTo(Math.cos(a) * R * .56, Math.sin(a) * R * .56); c.stroke(); }
  }
};

// Stagger: the dot grid grows and shrinks in order of distance from the centre
DEMOS.stagger = (() => {
  const dots = []; for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) dots.push({ x: (x - 6) / 6, y: (y - 6) / 6, s: 1 });
  let tl = null;
  return {
    a: { v: 0 },
    start() { if (reduce) return; if (!tl) tl = createTimeline({ loop: true })
      .add(dots, { s: [{ to: 2.2, duration: 380, ease: 'outQuad' }, { to: .35, duration: 420, ease: 'inOutQuad' }, { to: 1, duration: 380, ease: 'outQuad' }],
                   delay: stagger(55, { grid: [13, 13], from: 'center' }) }); else tl.play(); },
    stop() { if (tl) tl.pause(); },
    draw(c, now, al) {
      const w = W() * .42; c.fillStyle = chapterColor;
      dots.forEach(o => { if (Math.hypot(o.x, o.y) > 1.02) return; c.globalAlpha = al * clamp(.35 + o.s * .3, 0, 1);
        c.beginPath(); c.arc(o.x * w, o.y * w, 2.6 * o.s, 0, 6.283); c.fill(); });
    }
  };
})();

// Scroll Observer: a line draws as the chapter scrolls, between enter and leave thresholds
DEMOS.scroll = {
  a: { v: 0 },
  draw(c, now, al) {
    const w = W() * .8, p = clamp((chapterP - .12) / .7, 0, 1), N = 160;
    c.globalAlpha = al * .5; c.strokeStyle = '#7c7566'; c.lineWidth = 1; c.setLineDash && c.setLineDash([4, 5]);
    [-.36, .36].forEach(f => { c.beginPath(); c.moveTo(-w / 2, f * w); c.lineTo(w / 2, f * w); c.stroke(); });
    c.setLineDash && c.setLineDash([]);
    c.globalAlpha = al; c.fillStyle = '#8f8fa6'; c.font = `500 ${Math.max(9, R * .045)}px "IBM Plex Mono", monospace`;
    c.fillText && (c.fillText('ENTER', -w / 2, -.36 * w - 6), c.fillText('LEAVE', -w / 2, .36 * w + 14));
    c.strokeStyle = chapterColor; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    let px = 0, py = 0;
    for (let i = 0; i <= N * p; i++) { const u = i / N; px = -w / 2 + u * w; py = Math.sin(u * Math.PI * 3) * w * .26 * (1 - u * .35);
      i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke(); c.fillStyle = chapterColor; c.beginPath(); c.arc(px, py, 5, 0, 6.283); c.fill();
  }
};

// Layout: six cards move between grid, row and column (FLIP)
DEMOS.layout = (() => {
  let box = null, cards = [], timer = null, mode = 0;
  const MODES = ['', 'row', 'col', 'hide'];
  function step() {
    if (!box) return;
    const before = cards.map(c => c.getBoundingClientRect());
    mode = (mode + 1) % MODES.length; const m = MODES[mode];
    box.className = 'lay ' + (m === 'hide' ? '' : m);
    cards.forEach((c, i) => c.classList.toggle('gone', m === 'hide' && i % 3 === 1));
    const after = cards.map(c => c.getBoundingClientRect());
    cards.forEach((c, i) => {
      const b = before[i], a = after[i]; if (!a.width) return;
      c.style.transformOrigin = '0 0';
      utils.set(c, { translateX: b.left - a.left, translateY: b.top - a.top, scaleX: b.width ? b.width / a.width : 1, scaleY: b.height ? b.height / a.height : 1 });
    });
    animate(cards, { translateX: 0, translateY: 0, scaleX: 1, scaleY: 1, duration: 520, delay: stagger(40), ease: 'outExpo' });
  }
  return {
    a: { v: 0 },
    start() {
      if (!box) { box = d.createElement('div'); box.className = 'lay'; for (let i = 0; i < 6; i++) box.appendChild(d.createElement('i')); cards = [...box.children]; }
      ddom.appendChild(box); if (!reduce && !timer) timer = createTimer({ duration: 1600, loop: true, onLoop: step });
    },
    stop() { if (timer) { timer.pause(); timer = null; } if (box) box.remove(); },
    draw(c, now, al) { if (box) box.style.opacity = al; }
  };
})();

// Text: a word scrambles into place letter by letter
DEMOS.text = (() => {
  const WORDS = ['RHYTHM', 'SPLIT', 'SCRAMBLE', 'RIPPLE'], GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=<>/';
  let el = null, spans = [], wi = 0, t0 = 0, timer = null;
  function setWord() {
    const w = WORDS[wi++ % WORDS.length]; el.textContent = ''; spans = [...w].map(ch => { const s = d.createElement('span'); s.dataset.c = ch; el.appendChild(s); return s; });
    t0 = performance.now(); if (!reduce) animate(spans, { y: ['-45%', '0%'], opacity: [0, 1], duration: 500, delay: stagger(35), ease: 'outBack(2)' });
  }
  return {
    a: { v: 0 },
    start() { if (!el) { el = d.createElement('div'); el.className = 'scr'; } ddom.appendChild(el); setWord();
      if (!reduce && !timer) timer = createTimer({ duration: 1900, loop: true, onLoop: setWord }); },
    stop() { if (timer) { timer.pause(); timer = null; } if (el) el.remove(); },
    draw(c, now, al) {
      if (!el) return; el.style.opacity = al;
      spans.forEach((s, i) => { const settle = t0 + 140 + i * 70;
        s.textContent = reduce || now > settle ? s.dataset.c : GLYPHS[(Math.random() * GLYPHS.length) | 0]; });
    }
  };
})();

// SVG: shape morphing plus a dot that follows the outline
DEMOS.svg = (() => {
  const N = 72;
  const poly = (fn) => Array.from({ length: N }, (_, i) => fn(i / N * Math.PI * 2));
  const SH = [
    poly(a => [Math.cos(a), Math.sin(a)]),
    poly(a => { const r = .55 + .45 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3); return [Math.cos(a - Math.PI / 2) * r, Math.sin(a - Math.PI / 2) * r]; }),
    poly(a => { const k = Math.PI / 3, r = Math.cos(k / 2) / Math.cos(((a % k) + k) % k - k / 2); return [Math.cos(a) * r, Math.sin(a) * r]; }),
    poly(a => { const r = .78 + .18 * Math.sin(a * 6); return [Math.cos(a) * r, Math.sin(a) * r]; }),
  ];
  const m = { t: 0, a: 0, b: 1 }; let timer = null;
  return {
    a: { v: 0 },
    start() { if (reduce || timer) return; timer = createTimer({ duration: 1500, loop: true, onLoop: () => {
      m.a = m.b; m.b = (m.b + 1) % SH.length; m.t = 0; animate(m, { t: 1, duration: 900, ease: 'inOutQuad' }); } }); },
    stop() { if (timer) { timer.pause(); timer = null; } },
    draw(c, now, al) {
      const s = W() * .34, A0 = SH[m.a], B0 = SH[m.b];
      const pts = A0.map((p, i) => [lerp(p[0], B0[i][0], m.t) * s, lerp(p[1], B0[i][1], m.t) * s]);
      c.globalAlpha = al; c.strokeStyle = chapterColor; c.lineWidth = 2.5; c.lineJoin = 'round';
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.stroke();
      const k = Math.floor(((now / 3000) % 1) * N), q = pts[k];
      c.fillStyle = '#f4f0e8'; c.beginPath(); c.arc(q[0], q[1], 5, 0, 6.283); c.fill();
    }
  };
})();

// Three.js: an instanced 7x7 grid of cubes waving in 3D (projected by hand on the 2D canvas)
DEMOS.three = {
  a: { v: 0 },
  draw(c, now, al) {
    const t = reduce ? 0 : now / 1000, s = W() * .3, ry = t * .35 + .6, rx = .55, f = 3.2, out = [];
    for (let z = 0; z < 7; z++) for (let x = 0; x < 7; x++) {
      const X = (x - 3) / 3, Z = (z - 3) / 3, Y = Math.sin(Math.hypot(X, Z) * 3.2 - t * 2.6) * .28;
      let x1 = X * Math.cos(ry) - Z * Math.sin(ry), z1 = X * Math.sin(ry) + Z * Math.cos(ry);
      const y2 = Y * Math.cos(rx) - z1 * Math.sin(rx), z2 = Y * Math.sin(rx) + z1 * Math.cos(rx);
      const k = f / (f + z2); out.push([x1 * k * s, y2 * k * s, k, z2]);
    }
    out.sort((a, b) => b[3] - a[3]);
    c.fillStyle = chapterColor; c.strokeStyle = '#0f1120'; c.lineWidth = 1;
    out.forEach(([x, y, k]) => { const h = 7 * k; c.globalAlpha = al * clamp(k - .25, .3, 1); c.fillRect(x - h, y - h, h * 2, h * 2); c.strokeRect(x - h, y - h, h * 2, h * 2); });
  }
};

// Scope: the same dots in two layouts, switched by a media query
DEMOS.scope = (() => {
  const dots = Array.from({ length: 24 }, (_, i) => ({ i, x: 0, y: 0 }));
  const lay = wide => dots.map((o, i) => wide ? [((i % 8) - 3.5) / 3.5, (Math.floor(i / 8) - 1) / 3.5] : [((i % 3) - 1) / 3.5, (Math.floor(i / 3) - 3.5) / 3.5]);
  let wide = true, timer = null;
  lay(true).forEach((p, i) => { dots[i].x = p[0]; dots[i].y = p[1]; });
  function flip() { wide = !wide; const L = lay(wide); animate(dots, { x: o => L[o.i][0], y: o => L[o.i][1], duration: 700, delay: stagger(25), ease: 'inOutQuad' }); }
  return {
    a: { v: 0 },
    start() { if (reduce || timer) return; timer = createTimer({ duration: 2200, loop: true, onLoop: flip }); },
    stop() { if (timer) { timer.pause(); timer = null; } },
    draw(c, now, al) {
      const s = W() * .36; c.fillStyle = chapterColor;
      dots.forEach(o => { c.globalAlpha = al; c.beginPath(); c.arc(o.x * s, o.y * s, 5, 0, 6.283); c.fill(); });
      c.font = `500 ${Math.max(9, R * .045)}px "IBM Plex Mono", monospace`;
      [['(MIN-WIDTH: 800PX)', wide], ['(MAX-WIDTH: 799PX)', !wide]].forEach(([t, on], i) => {
        c.globalAlpha = al * (on ? 1 : .35); c.fillStyle = on ? chapterColor : '#8f8fa6';
        c.fillText && c.fillText(t, -s, s * 1.05 + 14 + i * 16); });
    }
  };
})();

let curDemo = null;
function setDemo(name) {
  if (curDemo === name) return;
  const old = DEMOS[curDemo];
  if (old) animate(old.a, { v: 0, duration: 220, ease: 'outQuad', onComplete: () => { if (old.a.v < .02 && old !== DEMOS[curDemo] && old.stop) old.stop(); } });
  curDemo = name;
  const nd = DEMOS[name];
  if (nd) { if (nd.start) nd.start(); animate(nd.a, { v: 1, duration: 320, delay: 60, ease: 'outQuad' }); }
}

/* dial render, every frame */
const introState = { tick: 1, seg: 1, grid: 1 };
let lastTickHand = null;
function drawDial(now) {
  const c = dctx; if (!c) return;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, R * 2, R * 2); c.translate(R, R);
  const gw = W() * .42;
  GRID.forEach(g => { const col = gridCol(g, now); c.globalAlpha = gridAlpha * clamp(introState.grid * 1.6 - g.dist * .6, 0, 1);
    c.fillStyle = css(col); c.beginPath(); c.arc(g.gx * gw, g.gy * gw, 1.6, 0, 6.283); c.fill(); });
  for (const k in DEMOS) { const m = DEMOS[k]; if (m.a.v > .01) { c.save(); m.draw(c, now, m.a.v); c.restore(); } }
  c.globalAlpha = 1;
  // ticks jump outward as the clock hand passes
  const clockOn = DEMOS.clock.a.v > .01;
  if (clockOn || lastTickHand !== null) {
    const hd = DEMOS.clock.handDeg % 360;
    ticks.forEach((t, i) => { let diff = Math.abs(i * 2 - hd); diff = Math.min(diff, 360 - diff);
      const off = clockOn ? Math.max(0, 1 - diff / 16) * R * .06 * DEMOS.clock.a.v : 0;
      t.style.setProperty('--off', off.toFixed(1) + 'px'); });
    lastTickHand = clockOn ? hd : null;
  }
}

/* ---------- three.js engine ---------- */
const PARTS = ['timer','animation','timeline','animatable','draggable','layout','scope','scroll','svg','text','utils','easings','engine','waapi'];
const OPT3D = ['draggable','layout','scope','scroll','svg','text'];
const OPT3D_KEY = { draggable: 'Draggable', layout: 'Layout', scope: 'Scope', scroll: 'Scroll', svg: 'SVG', text: 'Text' };
const G = { rx: 0, ry: 0, rz: 0, y: 0, s: 1, spin: 0 };      // whole engine
const D = { ry: 0, o: 1 };                                    // dial
const SP = { k: 1 }, CL = { k: 1 }, FS = { a: 0 };            // spread, close (length), fin spin
const PS = {}; PARTS.forEach(n => (PS[n] = { x: 0, y: 0, rx: 0, s: 1 }));
const PLATES = Array.from({ length: 8 }, (_, i) => { const q = i % 4, th = (q * 90 + 45) * Math.PI / 180;
  return { q, row: i < 4 ? 0 : 1, dx: Math.sin(th), dy: -Math.cos(th), st: { x: 0, y: 0, z: 0, s: 1 } }; });   // CylinderGeometry theta, after rotateX
const FINS = Array.from({ length: 12 }, () => ({ st: { s: 1 } }));
const idle = { timer: 0, ring: 0 };
const wave = { amp: .08, k: 5, phase: 0 };

let gl = null;
function initGL() {
  const cv = $('#gl'), T = window.THREE;
  if (!cv) return null;
  if (!T) { cv.remove(); return null; }
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { cv.remove(); return null; }
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, vw / vh, .1, 100); camera.position.set(0, 0, 12); camera.updateMatrixWorld();

  // three flat tones by light band, done per material
  const U = { uHi: { value: new T.Color('#ffd98a') }, uMid: { value: new T.Color('#2e3550') }, uLo: { value: new T.Color('#0f1120') },
              uL: { value: new T.Vector3(.45, .75, .5).normalize() }, uMix: { value: 0 }, uVC: { value: 0 } };
  const VS = `varying vec3 vN; varying vec3 vC;
    void main(){ vN = normalize(normalMatrix * normal);
    #ifdef USE_COLOR
      vC = color;
    #else
      vC = vec3(1.0);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FSH = `uniform vec3 uHi; uniform vec3 uMid; uniform vec3 uLo; uniform vec3 uL; uniform float uMix; uniform float uVC;
    varying vec3 vN; varying vec3 vC;
    void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float d = dot(n, uL);
      vec3 base = d > .45 ? uHi : (d > -.15 ? uMid : uLo);
      if (uVC > .5) { vec3 vc = d > .45 ? vC : (d > -.15 ? vC * .62 : vC * .3); base = mix(vc, base, uMix); }
      gl_FragColor = vec4(base, 1.0); }`;
  const mk = vc => new T.ShaderMaterial({ uniforms: vc ? Object.assign({}, U, { uVC: { value: 1 } }) : U, vertexShader: VS, fragmentShader: FSH,
    side: T.DoubleSide, vertexColors: !!vc, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const mat = mk(false), matVC = mk(true);
  const UL = { uLine: { value: new T.Color('#080913') }, uT: { value: .022 } };
  const hullMat = new T.ShaderMaterial({ uniforms: UL, side: T.BackSide,
    vertexShader: 'uniform float uT; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uT, 1.0); }',
    fragmentShader: 'uniform vec3 uLine; void main(){ gl_FragColor = vec4(uLine, 1.0); }' });
  const lineMat = new T.LineBasicMaterial({ color: 0x0f0e0e });

  const outer = new T.Group(), spinG = new T.Group(), eng = new T.Group();
  scene.add(outer); outer.add(spinG); spinG.add(eng); eng.position.z = 1.15;
  const add = (g, geo, o = {}) => {
    const mesh = new T.Mesh(geo, o.vc ? matVC : mat); g.add(mesh);
    if (o.edges !== false) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), lineMat));
    if (o.hull) g.add(new T.Mesh(geo, hullMat));
    return mesh;
  };
  const axisZ = geo => geo.rotateX(Math.PI / 2);
  const cyl = (r, h, seg = 40) => axisZ(new T.CylinderGeometry(r, r, h, seg));
  const parts = {};
  const part = (name, z0) => { const g = new T.Group(); g.position.z = z0; eng.add(g); parts[name] = { g, z0, name }; return g; };

  // front lens and shaft
  const lens = part('lens', 4.05);
  add(lens, new T.TorusGeometry(1.25, .07, 10, 72), { edges: false, hull: true });
  add(lens, new T.RingGeometry(.96, 1.22, 72, 1));
  const shaft = part('shaft', -1.2); add(shaft, cyl(.18, 10.4, 16), { hull: true });

  // modules along the axis, each named after a Laya module
  const zs = [3.35, 2.75, 2.15, 1.55, .95, .35, -.25, -.85, -1.45, -2.05, -2.65, -3.25, -3.85, -4.45];
  const P = {}; PARTS.forEach((n, i) => (P[n] = part(n, zs[i])));
  { // timer: a gear that ticks like an escapement
    const sh = new T.Shape(), teeth = 20;
    for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * Math.PI * 2, r = i % 2 ? .86 : 1.0;
      const a2 = a + Math.PI / (teeth * 2); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); sh.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); }
    const hole = new T.Path(); hole.absarc(0, 0, .3, 0, Math.PI * 2, true); sh.holes.push(hole);
    const geo = new T.ExtrudeGeometry(sh, { depth: .18, bevelEnabled: false, curveSegments: 16 }); geo.translate(0, 0, -.09);
    parts.timer.spinMesh = add(P.timer, geo);
  }
  add(P.animation, cyl(.92, .5, 40), { hull: true });
  [-.18, -.06, .06, .18].forEach(z => { const g = cyl(1.0 - Math.abs(z) * .6, .045, 48); g.translate(0, 0, z); add(P.timeline, g); });
  parts.animatable.spinMesh = add(P.animatable, new T.TorusGeometry(.8, .14, 12, 8), { hull: true });   // octagonal ring, so its quarter turns show
  add(P.draggable, new T.SphereGeometry(.42, 24, 16), { hull: true }); add(P.draggable, new T.TorusGeometry(.6, .035, 8, 48), { edges: false, hull: true });
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const g = new T.BoxGeometry(.36, .36, .3); g.translate(x * .44, y * .44, 0); add(P.layout, g); }
  [-.2, .2].forEach(z => { const g = new T.TorusGeometry(.85, .035, 8, 48); g.translate(0, 0, z); add(P.scope, g, { edges: false, hull: true }); });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, g = cyl(.035, .44, 8); g.translate(Math.cos(a) * .85, Math.sin(a) * .85, 0); add(P.scope, g); }
  { const pts = []; for (let i = 0; i <= 120; i++) { const u = i / 120, a = u * Math.PI * 6; pts.push(new T.Vector3(Math.cos(a) * .7, Math.sin(a) * .7, (u - .5) * .48)); }
    add(P.scroll, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 200, .06, 8, false), { edges: false, hull: true }); }
  { // svg: a colourful cylinder whose outline turns wavy, rewritten in place
    const geo = new T.CylinderGeometry(.85, .85, .46, 96, 1, false), pos = geo.attributes.position, n = pos.count;
    const base = new Float32Array(n * 3); base.set(pos.array);
    const col = new Float32Array(n * 3), cc = new T.Color();
    for (let i = 0; i < n; i++) { const a = Math.atan2(base[i * 3 + 2], base[i * 3]); cc.setHSL(((a / (Math.PI * 2)) + 1) % 1, .85, .62); col.set([cc.r, cc.g, cc.b], i * 3); }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mesh = add(P.svg, geo, { vc: true, edges: false }); mesh.rotation.x = Math.PI / 2;
    const rims = [-.23, .23].map(y => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(97 * 3), 3));
      const l = new T.Line(g, lineMat); l.rotation.x = Math.PI / 2; l.userData.y = y; P.svg.add(l); return l; });
    parts.svg.rewrite = () => {
      for (let i = 0; i < n; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], r0 = Math.hypot(x, z);
        if (r0 < 1e-4) continue; const a = Math.atan2(z, x), r = r0 * (1 + wave.amp * Math.sin(wave.k * a + wave.phase));
        pos.array[i * 3] = Math.cos(a) * r; pos.array[i * 3 + 2] = Math.sin(a) * r; }
      pos.needsUpdate = true; geo.computeVertexNormals();
      rims.forEach(l => { const arr = l.geometry.attributes.position.array;
        for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, r = .85 * (1 + wave.amp * Math.sin(wave.k * a + wave.phase));
          arr[i * 3] = Math.cos(a) * r; arr[i * 3 + 1] = l.userData.y; arr[i * 3 + 2] = Math.sin(a) * r; }
        l.geometry.attributes.position.needsUpdate = true; });
    };
    parts.svg.rewrite();
  }
  [-.17, 0, .17].forEach((y, i) => { const g = new T.BoxGeometry(1.1 - i * .2, .13, .3); g.translate(0, y, 0); add(P.text, g); });
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, g = cyl(.17, .46, 16); g.translate(Math.cos(a) * .55, Math.sin(a) * .55, 0); add(P.utils, g, { hull: true }); }
  add(P.easings, new T.TorusGeometry(.76, .07, 8, 48, Math.PI * 1.45), { edges: false, hull: true });
  add(P.engine, cyl(1.02, .46, 8));
  { const g = new T.ConeGeometry(.9, .55, 40); g.rotateX(-Math.PI / 2); add(P.waapi, g, { hull: true }); }

  // casing: two rows of four curved plates that fly off along the diagonals
  PLATES.forEach(pl => {
    const len = 4.3, zc = pl.row ? -2.5 : 1.85;
    const geo = new T.CylinderGeometry(1.32, 1.32, len, 18, 1, true, (pl.q * 90 + 5) * Math.PI / 180, 80 * Math.PI / 180);
    axisZ(geo);
    const g = new T.Group(); g.position.z = zc; eng.add(g); add(g, geo);
    pl.g = g; pl.z0 = zc;
  });
  // fins at the back
  FINS.forEach((f, k) => { const g = new T.Group(); const z0 = -4.85 - k * .135; g.position.z = z0; eng.add(g); add(g, cyl(1.42, .045, 8)); f.g = g; f.z0 = z0; });

  const L = { hi: U.uHi.value.clone(), mid: U.uMid.value.clone(), lo: U.uLo.value.clone(), line: lineMat.color.clone() };
  const LT = { surf: new T.Color(LIGHT), line: new T.Color('#5e584c') };
  return { T, renderer, scene, camera, outer, spinG, eng, parts, U, UL, lineMat, L, LT, light: 0, baseS: 1, offX: 0, offY: 0, v: new T.Vector3() };
}

/* ---------- main timeline: one label per chapter, seeked by scroll ---------- */
const HALF = Math.PI / 2;
const tl = createTimeline({ autoplay: false, defaults: { ease: 'inOutQuad' } });
tl.label('HEADING', 0)
  .add(D, { ry: [0, 78], o: [1, 0], duration: 700 }, 0)
  .add(G, { rx: [0, .22], ry: [0, -1.2], rz: [0, -.1], duration: 1100 }, 0)
  .label('TOOLBOX', 1100)
  .add(G, { ry: -HALF, rx: .12, rz: 0, duration: 500 }, 1100);
PLATES.forEach((p, i) => tl.add(p.st, { x: p.dx * 3.2, y: p.dy * 3.2, z: (p.row ? -1 : 1) * 2.2, s: .12, duration: 650, ease: 'inQuad' }, 1250 + i * 70));
tl.add(FS, { a: [0, Math.PI], duration: 500 }, 1350);
FINS.slice().reverse().forEach((f, k) => tl.add(f.st, { s: [1, 0], duration: 160 }, 1800 + k * 45));
tl.add(SP, { k: [1, 1.42], duration: 600 }, 2150).add(G, { s: [1, .74], duration: 600 }, 2150)
  .label('TOOLBOX_HOLD', 2750)
  .add(SP, { k: 1, duration: 500 }, 3500).add(G, { s: 1, duration: 500 }, 3500);
PLATES.forEach(p => tl.add(p.st, { x: 0, y: 0, z: 0, s: 1, duration: 500 }, 3500));
FINS.forEach(f => tl.add(f.st, { s: 1, duration: 300 }, 3550));
tl.add(G, { ry: 0, rx: 0, duration: 600 }, 3600).add(D, { ry: 0, o: 1, duration: 300 }, 3900)
  .label('FEATURES', 4200).label('MODULES', 4200)
  .add(D, { ry: 78, o: 0, duration: 300 }, 4200).add(G, { ry: -HALF + .2, rx: .18, duration: 500 }, 4200);
PLATES.forEach((p, i) => tl.add(p.st, { x: p.dx * 3, y: p.dy * 3, z: (p.row ? -1 : 1) * 1.8, s: .12, duration: 450, ease: 'inQuad' }, 4450 + i * 40));
OPT3D.forEach((n, i) => tl.add(PS[n], { y: (i % 2 ? -1 : 1) * 2.1, duration: 450, ease: 'outQuad' }, 4900 + i * 130));
OPT3D.forEach((n, i) => tl.add(PS[n], { rx: Math.PI, s: 0, duration: 500 }, 5800 + i * 90));
Object.keys(OPTS).forEach((k, i) => tl.add(M[k], { f: 0, duration: 420 }, 5750 + i * 50));
tl.add(G, { spin: Math.PI * 4, duration: 800 }, 6300).add(CL, { k: .55, duration: 500 }, 6350);
PLATES.forEach(p => tl.add(p.st, { x: 0, y: 0, z: 0, s: 1, duration: 450 }, 6750));
tl.label('SPONSORS', 7200).label('START', 7200)
  .add(G, { rx: -1.15, y: -7.5, duration: 4350, ease: 'inOutSine' }, 7200)
  .label('END', 11550);
tl.seek(0);

/* scroll position -> main timeline time, section by section */
const SEGS = [['#top', 0, 1100], ['#toolbox', 1100, 4200], ['.features', 4200, 4200], ['#modules', 4200, 7200], ['#sponsors', 7200, 7200], ['#start', 7200, 11550]];
let segs = [], chapters = $$('[data-ch]'), chs = [], maxScroll = 1;
function measure() {
  const y = scrollY;
  maxScroll = Math.max(1, d.documentElement.scrollHeight - vh);
  segs = SEGS.map(([sel, a, b]) => { const el = $(sel), r = el.getBoundingClientRect(); return { top: r.top + y, h: el.offsetHeight || r.height, a, b }; });
  chs = chapters.map(el => { const r = el.getBoundingClientRect(); return { el, top: r.top + y, h: el.offsetHeight || r.height }; });
}
function timeFor(y) {
  let t = 0;
  for (const s of segs) {
    const end = Math.min(s.top + s.h, maxScroll);
    if (y < s.top) break;
    t = end <= s.top ? s.b : lerp(s.a, s.b, clamp((y - s.top) / (end - s.top), 0, 1));
  }
  return t;
}

/* ---------- chapters: background, colour, demos, code card, progress ---------- */
const hud = $('.hud'), codeCard = $('.code-card'), codeEl = $('.code code'), fileEl = $('.card-file');
const notches = $('.notches'), prog = $('.prog'), progCur = $('.prog-cur'), progHover = $('.prog-hover');
chapters.forEach(() => notches.appendChild(d.createElement('i')));
$$('.feat').forEach(f => f.style.setProperty('--fc', f.dataset.color));
let curCh = -1, curFrac = 0, codeSrc = '', light = false;
function swapCode(sec) {
  const src = $('.code-src', sec).textContent;
  if (src === codeSrc) return; const first = !codeSrc; codeSrc = src;
  hud.style.setProperty('--fc', sec.dataset.color);
  const fill = () => { codeEl.innerHTML = highlight(src); fileEl.textContent = sec.dataset.file || 'index.js'; };
  if (first || reduce) { fill(); return; }
  animate(codeCard, { translateY: [0, 18], opacity: [1, 0], duration: 150, ease: 'inQuad', onComplete: () => {
    fill(); animate(codeCard, { translateY: [18, 0], opacity: [0, 1], duration: 240, ease: 'outQuad' }); } });
}
function setChapter(i) {
  const el = chapters[i]; curCh = i;
  $$('.notches i').forEach((n, k) => n.classList.toggle('done', k < i));
  const isFeat = el.classList.contains('feat');
  chapters.forEach(c => c.classList.toggle('on', c === el));
  const col = el.dataset.color || '#f2bf58';
  if (col !== chapterColor) { chapterColor = col; dialEl.style.setProperty('--c', col); root.style.setProperty('--c', col); gridColour(col, performance.now()); }
  if (el.id === 'top') setDemo('ease'); else if (isFeat) setDemo(el.dataset.demo); else setDemo(null);
  hud.classList.toggle('show-code', isFeat); hud.classList.toggle('show-bundle', el.id === 'modules');
  if (isFeat) swapCode(el);
  body.classList.toggle('dim-gl', el.id === 'sponsors');
  if (el.id === 'sponsors') runFund();
}
function updateChapters() {
  const mid = scrollY + vh * .5; let idx = 0, frac = 0;
  chs.forEach((c, i) => { if (c.top <= mid) { idx = i; frac = clamp((mid - c.top) / c.h, 0, 1); } });
  if (idx !== curCh) setChapter(idx);
  curFrac = frac; chapterP = frac;
  const isLight = 'light' in chapters[idx].dataset;
  if (isLight !== light) { light = isLight; body.classList.toggle('is-light', light); }
  body.classList.toggle('past-hero', scrollY > vh * .55);
  const pct = (idx + frac) / chapters.length;
  progCur.style.left = (pct * 100).toFixed(2) + '%';
  prog.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
  prog.setAttribute('aria-valuetext', chapters[idx].dataset.ch);
  // the arc of the outer ring for the current feature fills in as it scrolls
  const fi = $$('.feat').indexOf(chapters[idx]);
  arcEl.style.strokeDasharray = fi < 0 ? '0 100' : `0 ${(fi * 12.5).toFixed(2)} ${(frac * 12.5).toFixed(2)} 100`;
}
// progress bar: click or drag jumps straight there; arrows step chapters
function jumpTo(u) {
  u = clamp(u, 0, .9999) * chapters.length; const i = Math.floor(u), f = u - i, c = chs[i];
  window.scrollTo({ top: clamp(c.top + f * c.h - vh * .5 + 1, 0, maxScroll), behavior: 'instant' });
}
let dragging = false;
const uAt = e => { const r = prog.getBoundingClientRect(); return r.width ? (e.clientX - r.left) / r.width : 0; };
prog.addEventListener('pointerdown', e => { dragging = true; prog.setPointerCapture && prog.setPointerCapture(e.pointerId); jumpTo(uAt(e)); });
prog.addEventListener('pointermove', e => { progHover.style.left = (clamp(uAt(e), 0, 1) * 100) + '%'; if (dragging) jumpTo(uAt(e)); });
['pointerup', 'pointercancel'].forEach(t => prog.addEventListener(t, () => (dragging = false)));
prog.addEventListener('keydown', e => {
  const n = chapters.length;
  const go = i => { i = clamp(i, 0, n - 1); window.scrollTo({ top: clamp(chs[i].top - vh * .5 + chs[i].h * .02 + 2, 0, maxScroll), behavior: 'instant' }); };
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(curCh + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(curFrac > .1 ? curCh : curCh - 1); }
  else if (e.key === 'Home') { e.preventDefault(); go(0); } else if (e.key === 'End') { e.preventDefault(); go(n - 1); }
});

/* ---------- toolbox labels and leader lines; module size labels ---------- */
const leaders = $('.leaders'), labelsEl = $('.labels');
const TR = ['waapi','engine','easings','utils','text','svg','scroll','animation'], BL = ['timer','timeline','animatable','draggable','layout','scope'];
const LBL = {};
[...TR, ...BL].forEach((n, i) => {
  const el = d.createElement('span'); el.className = 'ml'; el.textContent = n; labelsEl.appendChild(el);
  const pl = d.createElementNS(SVGNS, 'polyline'); pl.setAttribute('pathLength', '1'); leaders.appendChild(pl);
  const dot = d.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', '2.5'); leaders.appendChild(dot);
  LBL[n] = { el, pl, dot, side: TR.includes(n) ? 'r' : 'l', i: TR.includes(n) ? TR.indexOf(n) : BL.indexOf(n), order: i };
});
const SIZE = {};
OPT3D.forEach(n => { const el = d.createElement('span'); el.className = 'ml size'; el.innerHTML = `${n}<b></b>`; labelsEl.appendChild(el); SIZE[n] = { el, b: $('b', el) }; });
function placeLabels() {
  const top = narrow() ? 84 : 96, gap = narrow() ? 22 : 26;
  for (const n in LBL) { const L = LBL[n];
    if (L.side === 'r') { L.x = vw - (narrow() ? 20 : 60) - 110; L.y = top + L.i * gap; }
    else { L.x = narrow() ? 20 : 60; L.y = vh - (narrow() ? 150 : 70) - (BL.length - 1 - L.i) * gap; }
    L.el.style.left = L.x + 'px'; L.el.style.top = L.y + 'px'; }
}
function project(obj) {
  const v = gl.v; v.setFromMatrixPosition(obj.matrixWorld); v.project(gl.camera);
  return [(v.x * .5 + .5) * vw, (-v.y * .5 + .5) * vh];
}
function updateLabels() {
  const tb = chs[chapters.indexOf($('#toolbox'))], md = chs[chapters.indexOf($('#modules'))];
  const sy = scrollY;
  const pTb = tb ? (sy - tb.top) / tb.h : -1;
  for (const n in LBL) {
    const L = LBL[n], on = !!gl && pTb > .42 + L.order * .012 && pTb < .8;
    if (on !== L.on) { L.on = on; L.el.classList.toggle('on', on); L.pl.classList.toggle('on', on); L.dot.classList.toggle('on', on); }
    if (on) {
      const [px, py] = project(gl.parts[n].g), ax = L.side === 'r' ? L.x - 8 : L.x + (L.el.offsetWidth || 70) + 8, ay = L.y + 9;
      const ex = L.side === 'r' ? ax - 26 : ax + 26;
      L.pl.setAttribute('points', `${ax},${ay} ${ex},${ay} ${px.toFixed(1)},${py.toFixed(1)}`);
      L.dot.setAttribute('cx', px.toFixed(1)); L.dot.setAttribute('cy', py.toFixed(1));
    }
  }
  const mdOn = !!gl && md && sy > md.top - vh * .2 && sy < md.top + md.h;
  OPT3D.forEach(n => {
    const S = SIZE[n], st = PS[n], show = mdOn && Math.abs(st.y) > .4 && st.s > .06;
    S.el.classList.toggle('on', show);
    if (show) { const [px, py] = project(gl.parts[n].g); S.el.style.left = (px + 14) + 'px'; S.el.style.top = (py - 34) + 'px';
      S.b.textContent = (OPTS[OPT3D_KEY[n]] * M[OPT3D_KEY[n]].f).toFixed(2) + ' KB'; }
  });
}

/* ---------- per-frame engine update ---------- */
let svgDirty = '';
function updateGL() {
  if (!gl) return;
  const { outer, spinG, parts, camera, renderer } = gl;
  // light chapters: every tone goes to the background and only the lines stay
  const tgt = light ? 1 : 0; gl.light += (tgt - gl.light) * (reduce ? 1 : .18);
  const k = gl.light;
  gl.U.uHi.value.copy(gl.L.hi).lerp(gl.LT.surf, k); gl.U.uMid.value.copy(gl.L.mid).lerp(gl.LT.surf, k); gl.U.uLo.value.copy(gl.L.lo).lerp(gl.LT.surf, k);
  gl.U.uMix.value = k; gl.lineMat.color.copy(gl.L.line).lerp(gl.LT.line, k); gl.UL.uLine.value.copy(gl.lineMat.color);

  const side = Math.abs(Math.sin(G.ry));
  const visW = 2 * 12 * Math.tan(15 * Math.PI / 180) * (vw / vh);
  const len = 10.6 * SP.k * CL.k * gl.baseS * G.s;
  const fit = Math.min(1, (visW * (narrow() ? .94 : .84)) / len);
  outer.scale.setScalar(gl.baseS * G.s * lerp(1, fit, side));
  outer.rotation.set(G.rx, G.ry, G.rz);
  outer.position.set(gl.offX * (1 - side) + side * (narrow() ? 0 : .6), gl.offY * (1 - side * .6) - side * (narrow() ? 0 : .25) + G.y * gl.baseS, 0);   // side-on: nudge right and down, clear of the chapter text
  spinG.rotation.z = G.spin;
  const zk = SP.k * CL.k;
  ['lens', 'shaft'].forEach(n => { parts[n].g.position.z = parts[n].z0 * zk; });
  parts.shaft.g.scale.z = zk;
  PARTS.forEach(n => { const p = parts[n], st = PS[n]; p.g.position.set(st.x, st.y, p.z0 * zk); p.g.rotation.x = st.rx; p.g.scale.setScalar(Math.max(st.s, .0001)); p.g.visible = st.s > .002; });
  if (parts.timer.spinMesh) parts.timer.spinMesh.rotation.z = idle.timer;
  if (parts.animatable.spinMesh) parts.animatable.spinMesh.rotation.z = idle.ring;
  const key = wave.amp.toFixed(3) + wave.k + wave.phase.toFixed(2);
  if (key !== svgDirty) { svgDirty = key; parts.svg.rewrite(); }
  PLATES.forEach(p => { p.g.position.set(p.st.x, p.st.y, (p.z0 + p.st.z) * zk); p.g.scale.set(p.st.s, p.st.s, Math.max(p.st.s * CL.k, .0001)); p.g.visible = p.st.s > .13; });
  FINS.forEach((f, i) => { f.g.position.z = f.z0 * zk; f.g.rotation.z = FS.a * (1 + i * .06); f.g.scale.setScalar(Math.max(f.st.s, .0001)); f.g.visible = f.st.s > .01; });
  outer.updateMatrixWorld(true);
  if (G.y > -7) renderer.render(gl.scene, camera);
}
function sizeGL() {
  if (!gl) return;
  gl.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); gl.renderer.setSize(vw, vh, false);
  gl.camera.aspect = vw / vh; gl.camera.updateProjectionMatrix(); gl.camera.updateMatrixWorld();
  // scale so the front lens sits exactly round the HTML dial, and offset it to the dial's centre
  const r = dialEl.getBoundingClientRect(), tan = Math.tan(15 * Math.PI / 180);
  const Rpx = (r.width || vh * .6) / 2, kk = Rpx / (vh / 2) * tan, zF = 4.05 + 1.15;
  gl.baseS = kk * 12 / (1.25 + zF * kk);
  const dist = 12 - zF * gl.baseS, cx = r.width ? r.left + r.width / 2 : vw / 2, cy = r.height ? r.top + r.height / 2 : vh / 2;
  gl.offX = ((cx - vw / 2) / (vh / 2)) * tan * dist; gl.offY = -((cy - vh / 2) / (vh / 2)) * tan * dist;
}

/* idle motion of named parts: each moves the way its name says */
function startIdle() {
  if (reduce || !gl) return;
  createTimer({ duration: 1000, loop: true, onLoop: () => animate(idle, { timer: idle.timer + Math.PI / 10, duration: 380, ease: 'outBack(3)' }) });
  createTimer({ duration: 1700, loop: true, onLoop: () => animate(idle, { ring: idle.ring + HALF, duration: 900, ease: 'outElastic(1,.55)' }) });
  createTimer({ duration: 750, loop: true, onLoop: () => animate(wave, { amp: 0, duration: 160, ease: 'inQuad', onComplete: () => {
    wave.k = utils.randomPick ? utils.randomPick([3, 4, 5, 6, 8]) : 5;
    animate(wave, { amp: .05 + Math.random() * .1, phase: wave.phase + 1, duration: 420, ease: 'outElastic(1,.7)' }); } }) });
}

/* ---------- hero: word cycle at the end of the heading ---------- */
const heroChars = splitChars($('.hero-a'));
const cyc = $('.cyc'), cycDot = $('.cyc-dot');
$('.hero-h').setAttribute('aria-label', 'Rhythm engine for the web.');
$$('.hero-h > span').forEach(s => s.setAttribute('aria-hidden', 'true'));
const WORDS = ['the web', 'HTML', 'SVG', 'CSS', 'WebGL', 'canvas', 'the DOM'];
let wordI = 0, cycChars = splitChars(cyc);
function nextWord() {
  const w = cyc.offsetWidth || 0;
  cycDot.classList.add('dash');
  animate(cycChars, { scaleX: [1, 0], opacity: [1, 0], duration: 220, delay: stagger(28, { from: 'last' }), ease: 'inQuad' });
  animate(cycDot, { scaleX: [1, 3.2], translateX: [0, -w], duration: 420, ease: 'inOutQuad', onComplete: () => {
    wordI = (wordI + 1) % WORDS.length; cyc.textContent = WORDS[wordI]; cycChars = splitChars(cyc);
    utils.set ? utils.set(cycChars, { scaleX: 0 }) : cycChars.forEach(c => (c.style.transform = 'scaleX(0)'));
    const w2 = cyc.offsetWidth || 0;
    animate(cycDot, { translateX: [-w2, 0], scaleX: [3.2, 1], duration: 420, ease: 'inOutQuad', onComplete: () => cycDot.classList.remove('dash') });
    animate(cycChars, { scaleX: [0, 1], opacity: [0, 1], duration: 260, delay: stagger(30), ease: 'outQuad' });
  } });
}

/* ---------- intro: about 2.5 seconds, once per session, skippable ---------- */
const skipBtn = $('.skip-intro');
let introTl = null, introDone = false;
function endIntro() {
  if (introDone) return; introDone = true;
  if (introTl) { introTl.seek(introTl.duration); introTl.pause(); }
  introState.grid = 1; heroChars.forEach(c => { c.style.transform = ''; c.style.opacity = ''; });
  ticks.forEach(t => (t.style.opacity = '')); segsG.style.opacity = '';
  ticksEl.classList.add('lit'); body.classList.remove('intro'); skipBtn.hidden = true;
  try { sessionStorage.setItem('laya-intro', '1'); } catch (e) {}
  if (!reduce) createTimer({ duration: 2600, loop: true, onLoop: nextWord });
}
function runIntro() {
  let seen = false; try { seen = sessionStorage.getItem('laya-intro') === '1'; } catch (e) {}
  if (reduce || seen) { endIntro(); return; }
  body.classList.add('intro'); skipBtn.hidden = false;
  introState.grid = 0; ticks.forEach(t => (t.style.opacity = '0')); segsG.style.opacity = '0';
  heroChars.forEach(c => { c.style.opacity = '0'; });
  introTl = createTimeline({ onComplete: endIntro })
    .add(ticks, { opacity: [0, 1], duration: 160, delay: stagger(4), ease: 'linear' }, 0)
    .add(segsG, { opacity: [0, 1, .15, 1, .35, 1], duration: 650, ease: 'linear' }, 420)
    .add(introState, { grid: [0, 1], duration: 650, ease: 'outQuad' }, 650)
    .add(heroChars, { translateX: ['1.1em', 0], opacity: [0, 1], duration: 650, delay: stagger(32), ease: 'outExpo' }, 1150)
    .call(() => { ticksEl.classList.add('lit'); body.classList.remove('intro'); }, 2100)
    .call(() => {}, 2450);
  skipBtn.addEventListener('click', endIntro);
  setTimeout(endIntro, 3000);                 // never longer than three seconds
}

/* ---------- boot ---------- */
gl = initGL();
function onResize() { vw = innerWidth; vh = innerHeight; sizeDial(); sizeGL(); measure(); placeLabels(); }
addEventListener('resize', onResize);
onResize();
setTimeout(measure, 600); addEventListener('load', measure);
updateChapters(); runIntro(); startIdle(); updateKb();
if (!reduce) setDemo(curDemo || 'ease');

let tCur = 0, tSeek = -1, last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const target = timeFor(scrollY);
  tCur = reduce ? target : tCur + (target - tCur) * (1 - Math.exp(-dt * 6));   // trailing lag, about half a second
  if (Math.abs(target - tCur) < .5) tCur = target;
  if (Math.abs(tCur - tSeek) > .25) { tl.seek(tCur); tSeek = tCur; }
  updateChapters(); updateKb();
  dialIn.style.transform = `rotateY(${D.ry.toFixed(2)}deg) scale(${(1 - D.ry / 780).toFixed(3)})`;
  dialEl.style.opacity = D.o.toFixed(3);
  dialEl.style.visibility = D.o < .01 ? 'hidden' : '';
  drawDial(now); updateGL(); updateLabels();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// expose for testing in the console
window.__laya = { tl, G, D, SP, CL, PS, M, gl: () => gl, timeFor, measure };
})();
