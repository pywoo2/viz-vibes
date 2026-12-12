/* bond.js — bond progression + "Moments" journal. Defines window.Bond. */
(function (root) {
  'use strict';
  var LEVELS = [[0, 'Shy stranger'], [15, 'Curious'], [45, 'Friendly'], [100, 'Buddy'], [180, 'Best friend'], [300, 'Inseparable']];
  var DAILY_FULL = 40, OVER_MULT = 0.25, WELCOME = 5;
  var DAY_MILESTONES = {
    2: 'Second day together.', 3: 'Three days in. {n} is starting to expect you.',
    7: 'A whole week together.', 14: 'Two weeks of walks, naps and treats.',
    30: 'A month together. {n} knows your footsteps now.', 100: 'One hundred days. Hard to remember life before {n}.'
  };
  var S = null, opts = {}, ui = null, card = null, btn = null, flashT = 0;

  // ---------- pure helpers ----------
  function now() { return Bond._now ? Bond._now() : new Date(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayDiff(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 864e5); } // DST-safe via round
  function levelFor(b) { var i = 0; while (i + 1 < LEVELS.length && b >= LEVELS[i + 1][0]) i++; return i; }
  function dogName() { return (S && S.name) ? String(S.name) : 'your pup'; }
  function fill(t) { return t.replace(/\{n\}/g, dogName()); }
  function fmtDate(s) {
    try { return parseYmd(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch (e) { return s; }
  }

  function ensure() {
    var t = ymd(now());
    if (typeof S.bond !== 'number' || !isFinite(S.bond)) S.bond = 0;
    if (!S.lastDay) S.lastDay = t;
    if (typeof S.days !== 'number' || S.days < 1) S.days = 1;
    if (!S.bondDay || typeof S.bondDay !== 'object') S.bondDay = { date: t, gained: 0 };
    if (!Array.isArray(S.moments)) S.moments = [];
    if (typeof S.lvShown !== 'number') S.lvShown = levelFor(S.bond); // old saves: don't replay past level-ups
  }

  function checkLevel() {
    var lv = levelFor(S.bond);
    while (S.lvShown < lv) {
      S.lvShown++;
      var name = LEVELS[S.lvShown][1];
      moment('level-' + S.lvShown, dogName() + ' trusts you a little more. You\'re ' + name + ' now.');
      if (opts.onLevelUp) opts.onLevelUp(S.lvShown, name);
      else if (opts.toast) opts.toast(dogName() + ' and you: ' + name + '!');
    }
  }

  function gain(n, reason) {
    n = +n || 0; if (!S || n <= 0) return 0;
    var t = ymd(now());
    if (S.bondDay.date !== t) S.bondDay = { date: t, gained: 0 };
    var full = Math.max(0, Math.min(n, DAILY_FULL - S.bondDay.gained));
    var amt = full + (n - full) * OVER_MULT;
    S.bondDay.gained += n;
    S.bond = Math.round((S.bond + amt) * 1000) / 1000;
    checkLevel();
    return amt;
  }

  function dayTick() {
    if (!S) return { newDay: false, daysAway: 0 };
    var t = ymd(now());
    if (S.lastDay === t) return { newDay: false, daysAway: 0 };
    var away = Math.max(1, dayDiff(S.lastDay, t)); // clock moved backwards still counts as one new day
    S.days++; S.lastDay = t; S.bondDay = { date: t, gained: 0 };
    if (DAY_MILESTONES[S.days]) moment('day-' + S.days, fill(DAY_MILESTONES[S.days]));
    gain(WELCOME, 'welcome-back');
    return { newDay: true, daysAway: away };
  }

  function moment(key, text) {
    if (!S || !key) return false;
    for (var i = 0; i < S.moments.length; i++) if (S.moments[i].key === key) return false;
    S.moments.push({ key: String(key), date: ymd(now()), text: String(text) });
    if (btn) {
      btn.classList.add('bond-flash'); clearTimeout(flashT);
      flashT = setTimeout(function () { btn.classList.remove('bond-flash'); }, 3000);
    }
    if (ui && isOpen()) renderJournal();
    return true;
  }

  function level() { return S ? levelFor(S.bond) : 0; }
  function levelName() { return LEVELS[level()][1]; }
  function progress() {
    var i = level(); if (i >= LEVELS.length - 1) return 1;
    var a = LEVELS[i][0], b = LEVELS[i + 1][0];
    return Math.max(0, Math.min(1, (S.bond - a) / (b - a)));
  }

  // ---------- DOM ----------
  var CSS = [
    '.bond-card{display:flex;flex-direction:column;gap:3px;font:700 12px Nunito,sans-serif;color:var(--soft,#7a6e74);margin-top:4px}',
    '.bond-row{display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
    '.bond-lv{font:600 19px/1 Caveat,cursive;color:var(--ink,#3a3140)}',
    '.bond-bar{display:flex;align-items:center;gap:5px}',
    '.bond-bar svg{flex:none;width:15px;height:14px;fill:var(--coral,#d8634f)}',
    '.bond-track{flex:1;height:8px;border-radius:99px;background:rgba(216,99,79,.16);overflow:hidden;box-shadow:inset 0 1px 2px rgba(60,40,30,.12)}',
    '.bond-fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#e98a6f,var(--coral,#d8634f));transition:width .6s ease}',
    '.bond-jbtn{appearance:none;width:44px;height:44px;border-radius:999px;border:1px solid rgba(70,55,50,.14);background:rgba(250,245,236,.92);color:var(--ink,#3a3140);display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 6px 20px rgba(60,40,30,.12);padding:0}',
    '.bond-jbtn:hover{background:#fff}.bond-jbtn svg{width:22px;height:22px}',
    '.bond-jbtn.bond-flash{animation:bondPulse 1s ease-in-out 3;border-color:var(--coral,#d8634f)}',
    '@keyframes bondPulse{0%,100%{transform:scale(1);box-shadow:0 6px 20px rgba(60,40,30,.12)}50%{transform:scale(1.12);box-shadow:0 0 0 6px rgba(216,99,79,.22)}}',
    '.bond-ov{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(58,49,64,.34);touch-action:none}',
    '.bond-ov[hidden]{display:none}',
    '.bond-page{position:relative;width:min(460px,100%);max-height:min(640px,calc(100vh - 32px));display:flex;flex-direction:column;border-radius:18px;color:var(--ink,#3a3140);font:15px/1.4 Nunito,sans-serif;box-shadow:0 14px 40px rgba(60,40,30,.25);touch-action:auto;',
    'background:radial-gradient(120% 60% at 20% 0%,rgba(63,126,138,.16),transparent 60%),radial-gradient(90% 50% at 90% 0%,rgba(216,99,79,.13),transparent 55%),var(--paper,#f8f2e7);animation:bondIn .25s ease-out}',
    '@keyframes bondIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}',
    '.bond-head{padding:18px 60px 10px 20px}',
    '.bond-head h2{margin:0;font:700 32px/1.05 Caveat,cursive;overflow-wrap:anywhere}',
    '.bond-sum{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;color:var(--soft,#7a6e74);font-weight:700;font-size:13px}',
    '.bond-head .bond-bar{margin-top:8px}',
    '.bond-x{position:absolute;top:10px;right:10px;width:44px;height:44px;border-radius:999px;border:1px solid rgba(70,55,50,.14);background:rgba(255,255,255,.6);color:var(--ink,#3a3140);font:700 22px/1 Nunito,sans-serif;cursor:pointer}',
    '.bond-x:hover{background:#fff}',
    '.bond-x:focus-visible,.bond-jbtn:focus-visible{outline:2px solid var(--teal,#3f7e8a);outline-offset:2px}',
    '.bond-list{list-style:none;margin:0;padding:4px 20px 20px;overflow-y:auto;overscroll-behavior:contain;',
    'background-image:repeating-linear-gradient(to bottom,transparent 0 41px,rgba(63,126,138,.14) 41px 42px);background-attachment:local}',
    '.bond-list li{display:flex;gap:12px;align-items:baseline;min-height:42px;padding:6px 0}',
    '.bond-date{flex:none;width:48px;font:800 11px Nunito,sans-serif;color:var(--coral,#d8634f);text-transform:uppercase;letter-spacing:.04em}',
    '.bond-txt{font:500 22px/1.15 Caveat,cursive;overflow-wrap:anywhere}',
    '.bond-empty{color:var(--soft,#7a6e74);font:500 21px Caveat,cursive;padding:14px 0}',
    '@media (prefers-reduced-motion:reduce){.bond-page,.bond-jbtn.bond-flash{animation:none}.bond-fill{transition:none}.bond-jbtn.bond-flash{box-shadow:0 0 0 4px rgba(216,99,79,.3)}}'
  ].join('\n');
  var NS = 'http://www.w3.org/2000/svg';
  var HEART = 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(d, vb, stroke) {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', vb || '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    d.forEach(function (p) {
      var path = document.createElementNS(NS, 'path'); path.setAttribute('d', p);
      if (stroke) { path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '1.8'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round'); }
      s.appendChild(path);
    });
    return s;
  }
  function heartBar() {
    var w = el('div', 'bond-bar'), tr = el('div', 'bond-track'), f = el('div', 'bond-fill');
    w.appendChild(svg([HEART])); tr.appendChild(f); w.appendChild(tr);
    w.setAttribute('role', 'progressbar'); w.setAttribute('aria-valuemin', '0'); w.setAttribute('aria-valuemax', '100');
    return { wrap: w, fill: f };
  }
  function setBar(bar, p) {
    var pct = Math.round(p * 100);
    bar.fill.style.width = pct + '%'; bar.wrap.setAttribute('aria-valuenow', String(pct));
    bar.wrap.setAttribute('aria-label', level() >= LEVELS.length - 1 ? 'Bond at maximum' : 'Bond toward ' + LEVELS[level() + 1][1]);
  }

  function buildJournal() {
    var ov = el('div', 'bond-ov'); ov.hidden = true;
    var page = el('div', 'bond-page'); page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-labelledby', 'bond-title');
    var head = el('div', 'bond-head'), h = el('h2'); h.id = 'bond-title';
    var sum = el('div', 'bond-sum'), sDays = el('span'), sLv = el('span'), sCount = el('span');
    sum.appendChild(sDays); sum.appendChild(sLv); sum.appendChild(sCount);
    var bar = heartBar();
    head.appendChild(h); head.appendChild(sum); head.appendChild(bar.wrap);
    var x = el('button', 'bond-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close Moments');
    var list = el('ul', 'bond-list');
    page.appendChild(head); page.appendChild(x); page.appendChild(list); ov.appendChild(page);
    x.addEventListener('click', closeJournal);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeJournal(); });
    ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel', 'mousedown'].forEach(function (t) {
      ov.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
    document.addEventListener('keydown', function (e) { if ((e.key === 'Escape' || e.key === 'Esc') && isOpen()) { e.preventDefault(); closeJournal(); } });
    document.body.appendChild(ov);
    return { ov: ov, h: h, sDays: sDays, sLv: sLv, sCount: sCount, bar: bar, list: list, x: x, ret: null };
  }

  function renderJournal() {
    ui.h.textContent = 'Moments with ' + dogName();
    ui.sDays.textContent = 'Day ' + S.days + ' together';
    ui.sLv.textContent = levelName();
    ui.sCount.textContent = S.moments.length + (S.moments.length === 1 ? ' moment' : ' moments');
    setBar(ui.bar, progress());
    ui.list.textContent = '';
    if (!S.moments.length) { ui.list.appendChild(el('li', 'bond-empty', 'No moments yet. Spend some time with ' + dogName() + ' and they’ll find their way here.')); return; }
    for (var i = S.moments.length - 1; i >= 0; i--) {
      var m = S.moments[i], li = el('li');
      li.appendChild(el('span', 'bond-date', fmtDate(m.date))); li.appendChild(el('span', 'bond-txt', m.text));
      ui.list.appendChild(li);
    }
  }

  function isOpen() { return !!(ui && !ui.ov.hidden); }
  function openJournal() {
    if (!ui) return; renderJournal(); ui.ret = document.activeElement; ui.ov.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true'); ui.x.focus();
  }
  function closeJournal() {
    if (!ui || ui.ov.hidden) return; ui.ov.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (ui.ret && ui.ret.focus) ui.ret.focus();
  }

  function journalButton() {
    if (btn) return btn;
    btn = el('button', 'bond-jbtn'); btn.type = 'button';
    btn.setAttribute('aria-label', 'Moments'); btn.title = 'Moments'; btn.setAttribute('aria-expanded', 'false');
    btn.appendChild(svg(['M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5C4.7 20 4 19.3 4 18.5z', 'M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z', 'M6.5 8h2.5M6.5 11h2.5M15 8h2.5'], '0 0 24 24', true));
    btn.addEventListener('click', function () { isOpen() ? closeJournal() : openJournal(); });
    return btn;
  }

  function renderCard(host) {
    if (!host || !S) return;
    if (!card || card.host !== host) {
      host.textContent = '';
      var w = el('div', 'bond-card'), row = el('div', 'bond-row'), lv = el('span', 'bond-lv'), dy = el('span');
      row.appendChild(lv); row.appendChild(dy); var bar = heartBar();
      w.appendChild(row); w.appendChild(bar.wrap); host.appendChild(w);
      card = { host: host, lv: lv, dy: dy, bar: bar, k: '' };
    }
    var k = level() + '|' + S.days + '|' + Math.round(progress() * 100);
    if (k === card.k) return; card.k = k;
    card.lv.textContent = levelName(); card.dy.textContent = 'Day ' + S.days + ' together';
    setBar(card.bar, progress());
  }

  function init(save, o) {
    S = save; opts = o || {}; ensure();
    if (typeof document !== 'undefined' && document.body && !ui) {
      var st = document.createElement('style'); st.id = 'bond-css'; st.textContent = CSS; document.head.appendChild(st);
      ui = buildJournal();
    }
    return Bond;
  }

  var Bond = {
    init: init, dayTick: dayTick, gain: gain, level: level, levelName: levelName, progress: progress,
    moment: moment, renderCard: renderCard, journalButton: journalButton,
    openJournal: openJournal, closeJournal: closeJournal, isOpen: isOpen,
    trickMult: function () { return 1 + level() * 0.15; },
    LEVELS: LEVELS, _ymd: ymd, _now: null
  };
  root.Bond = Bond;
})(typeof window !== 'undefined' ? window : globalThis);
