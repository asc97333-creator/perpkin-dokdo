/* Perpkin Spice Season tracker, DOKDO skin. Same rules as perpkin.rise.trade. */
(function () {
  'use strict';

  var COMPETITION_URL = 'https://www.rise.trade/en/competition';
  var LIVE_DATA = 'https://perpkin.rise.trade/data.json';
  var FALLBACK_DATA = 'data/fallback-data.json';
  var REFRESH_MS = 5 * 60 * 1000;
  var SLICE_USD = 50e6;
  var SLICES = 20;
  var FULL_USD = SLICE_USD * SLICES;
  var SEEN_KEY = 'dokdo_perpkin_seen_slices';
  var LOG_SEEN_KEY = 'dokdo_perpkin_seen_log';
  var LOG_SHORT = 6;
  var DEFAULT_START = Date.UTC(2026, 10, 10, 14, 0, 0) / 1000;
  var DEFAULT_END = Date.UTC(2026, 11, 8, 14, 0, 0) / 1000;

  try {
    var q = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search).get('data') : null;
    if (q && /^[\w\-./]+\.json$/.test(q) && q.indexOf('//') === -1) FALLBACK_DATA = q;
  } catch (e) { /* ignore */ }

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };

  function trim(n, dp) { return n.toFixed(dp).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1'); }
  function fmt(v, round) {
    v = Math.max(0, Number(v) || 0);
    if (v >= 1e9) return '$' + trim(round(v / 1e7) / 100, 2) + 'B';
    if (v >= 1e6) return '$' + trim(round(v / 1e5) / 10, 1) + 'M';
    if (v >= 1e3) return '$' + trim(round(v / 1e2) / 10, 1) + 'K';
    return '$' + round(v);
  }
  function money(v) { return fmt(v, Math.floor); }
  function moneyUp(v) { return fmt(v, Math.ceil); }

  function dayLabel(ts) {
    var d = new Date(ts * 1000);
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  }
  function timeLabel(ts) {
    var d = new Date(ts * 1000);
    return dayLabel(ts) + ', ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' UTC';
  }
  function rel(ts) {
    var s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
    if (s < 60) return '방금';
    var m = Math.floor(s / 60);
    if (m < 60) return m + '분 전';
    var h = Math.floor(m / 60);
    if (h < 24) return h + '시간 전';
    var d = Math.floor(h / 24);
    return d + '일 전';
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function normalise(raw) {
    var d = raw || {};
    var vol = Math.max(0, Number(d.total_volume_usd) || 0);
    var baked = Number.isFinite(Number(d.slices_baked)) && d.slices_baked !== null && d.slices_baked !== undefined
      ? Number(d.slices_baked) : Math.floor(vol / SLICE_USD);
    baked = Math.max(0, Math.min(SLICES, Math.floor(baked)));
    var full = d.fully_baked === true || baked >= SLICES;
    if (full) baked = SLICES;
    var next = Number(d.next_threshold_usd);
    if (!Number.isFinite(next) || next <= 0) next = Math.min(FULL_USD, (baked + 1) * SLICE_USD);
    var from = full ? FULL_USD - SLICE_USD : baked * SLICE_USD;
    var progress = full ? 1 : Math.max(0, Math.min(1, (vol - from) / Math.max(1, next - from)));
    var times = {};
    (Array.isArray(d.slices) ? d.slices : []).forEach(function (x) {
      var n = Number(x && x.n), at = Number(x && x.at);
      if (n >= 1 && n <= SLICES && at > 0) times[Math.floor(n)] = at;
    });
    return {
      rawState: d.state, times: times,
      vol: vol, baked: baked, full: full, next: next, from: from, progress: progress,
      start: Number(d.start_at) || DEFAULT_START,
      end: Number(d.end_at) || DEFAULT_END,
      updated: Number(d.updated_at) || null
    };
  }

  function stateNow(d) {
    if (d.rawState === 'served') return 'served';
    var now = Date.now() / 1000;
    if (d.start && now < d.start) return 'before';
    if (d.end && now >= d.end) return 'closed';
    if (d.start || d.end) return 'live';
    return ['before', 'live', 'closed'].indexOf(d.rawState) !== -1 ? d.rawState : 'live';
  }

  function sector(i, gap) {
    var pts = ['50% 50%'];
    var a0 = i * 18 + gap, a1 = (i + 1) * 18 - gap;
    for (var k = 0; k <= 8; k++) {
      var a = (a0 + (a1 - a0) * k / 8) * Math.PI / 180;
      pts.push((50 + 50 * Math.sin(a)).toFixed(2) + '% ' + (50 - 50 * Math.cos(a)).toFixed(2) + '%');
    }
    return 'polygon(' + pts.join(', ') + ')';
  }
  function wedge(i, r) {
    var gap = 0.55 * Math.PI / 180;
    var a0 = i * 18 * Math.PI / 180 + gap;
    var a1 = (i + 1) * 18 * Math.PI / 180 - gap;
    var x = function (a) { return (50 + r * Math.sin(a)).toFixed(2); };
    var y = function (a) { return (50 - r * Math.cos(a)).toFixed(2); };
    return 'M50 50 L' + x(a0) + ' ' + y(a0) + ' A' + r + ' ' + r + ' 0 0 1 ' + x(a1) + ' ' + y(a1) + ' Z';
  }

  function Pie(root) {
    var self = this;
    this.root = root;
    this.baked = 0;
    this.progress = 0;
    this.hover = null;
    this.live = true;
    var art = svg('svg', { class: 'pie-art', viewBox: '0 0 100 100', 'aria-hidden': 'true', focusable: 'false' }, root);
    var defs = svg('defs', {}, art);
    var glowF = svg('filter', { id: 'pk-glow', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
    svg('feGaussianBlur', { stdDeviation: '1.4' }, glowF);
    var crustG = svg('radialGradient', { id: 'pk-crust', cx: '50%', cy: '40%', r: '60%' }, defs);
    svg('stop', { offset: '0', 'stop-color': '#ffe7bf' }, crustG);
    svg('stop', { offset: '1', 'stop-color': '#c4843c' }, crustG);
    var rawG = svg('linearGradient', { id: 'pk-raw', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    svg('stop', { offset: '0', 'stop-color': '#245068' }, rawG);
    svg('stop', { offset: '1', 'stop-color': '#102838' }, rawG);
    var bakeG = svg('linearGradient', { id: 'pk-bake', x1: '0', y1: '0', x2: '1', y2: '1' }, defs);
    svg('stop', { offset: '0', 'stop-color': '#ffe3ad' }, bakeG);
    svg('stop', { offset: '0.55', 'stop-color': '#f09a45' }, bakeG);
    svg('stop', { offset: '1', 'stop-color': '#e07a32' }, bakeG);

    svg('circle', { cx: 50, cy: 50, r: 48.2, fill: 'url(#pk-crust)' }, art);
    this.fx = svg('g', {}, art);
    var gS = svg('g', {}, art);
    this.parts = [];
    for (var i = 0; i < SLICES; i++) {
      var g = svg('g', { class: 'pk-slice' }, gS);
      svg('path', { d: wedge(i, 42.4), fill: 'url(#pk-raw)' }, g);
      var baked = svg('path', { class: 'pk-baked', d: wedge(i, 42.4), fill: 'url(#pk-bake)', opacity: 0 }, g);
      this.parts.push({ g: g, baked: baked });
    }
    svg('circle', { cx: 50, cy: 50, r: 48.2, fill: 'none', stroke: '#8a5a2b', 'stroke-width': '0.6', opacity: '0.7' }, art);
    for (var c = 0; c < 28; c++) {
      var ang = c / 28 * Math.PI * 2;
      svg('circle', {
        cx: (50 + 46.2 * Math.sin(ang)).toFixed(2),
        cy: (50 - 46.2 * Math.cos(ang)).toFixed(2),
        r: 0.7,
        fill: '#f8e7c4'
      }, art);
    }

    this.slices = [];
    this.pinned = null;
    for (var j = 0; j < SLICES; j++) {
      var b = el('button', 'slice', root);
      b.type = 'button';
      b.style.clipPath = sector(j, 0.35);
      (function (idx) {
        b.addEventListener('pointerenter', function () { if (self.pinned === null) self.setHover(idx); });
        b.addEventListener('pointerleave', function () { if (self.pinned === null) self.setHover(null); });
        b.addEventListener('focus', function () { if (self.pinned === null) self.setHover(idx); });
        b.addEventListener('blur', function () { if (self.pinned === null) self.setHover(null); });
        b.addEventListener('click', function () {
          self.pinned = self.pinned === idx ? null : idx;
          self.setHover(self.pinned);
        });
      })(j);
      this.slices.push(b);
    }

    var center = el('div', 'pie-center', root);
    var t = el('div', 'cream-text', center);
    this.num = el('span', 'cream-num', t);
    this.num.textContent = '0';
    el('span', 'cream-cap', t).textContent = '20개 중';
    el('div', 'steam steam-1', root);
    el('div', 'steam steam-2', root);
    el('div', 'steam steam-3', root);
    this.tip = el('div', 'pie-tip', root);
    this.tip.hidden = true;
    this.tipTitle = el('b', '', this.tip);
    this.tipLine = el('span', '', this.tip);
    this.tip.setAttribute('role', 'status');
  }

  Pie.prototype.kindOf = function (i) {
    if (i < this.baked) return 'baked';
    if (i === this.baked && this.live && !this.fullStop) return 'next';
    return 'raw';
  };

  Pie.prototype.set = function (baked, progress, ended) {
    this.baked = baked;
    this.progress = progress;
    this.fullStop = ended || baked >= SLICES;
    for (var i = 0; i < SLICES; i++) {
      var part = this.parts[i];
      var kind = i < baked ? 'baked' : (i === baked && !this.fullStop ? 'next' : 'raw');
      var op = kind === 'baked' ? 1 : (kind === 'next' ? (0.15 + 0.55 * progress) : 0);
      part.baked.setAttribute('opacity', op.toFixed(3));
      var n = i + 1;
      var label = kind === 'baked'
        ? n + '번 조각, ' + money(n * SLICE_USD) + '에 구워짐'
        : (kind === 'next'
          ? n + '번 조각, 굽는 중, ' + Math.round(progress * 100) + '% 완료'
          : n + '번 조각, ' + money(n * SLICE_USD) + '에 구워져요');
      this.slices[i].setAttribute('aria-label', label);
    }
    this.num.textContent = String(baked);
    this.root.setAttribute('data-steam', baked > 0 ? '1' : '0');
    if (this.hover !== null) this.setHover(this.hover);
  };

  Pie.prototype.bake = function (i) {
    var part = this.parts[i];
    if (!part || reduceMotion || !part.baked.animate) return;
    part.baked.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
    part.g.animate([
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.45)', offset: 0.4 },
      { filter: 'brightness(1)' }
    ], { duration: 900, easing: 'ease-in-out' });
    this.root.classList.remove('is-shake');
    void this.root.offsetWidth;
    this.root.classList.add('is-shake');
  };

  Pie.prototype.setHover = function (i) {
    this.hover = i;
    for (var k = 0; k < SLICES; k++) {
      var lifted = k === i;
      var mid = (k * 18 + 9) * Math.PI / 180;
      var dist = lifted ? 1.8 : 0;
      this.parts[k].g.setAttribute('transform', dist
        ? 'translate(' + (dist * Math.sin(mid)).toFixed(2) + ' ' + (-dist * Math.cos(mid)).toFixed(2) + ')'
        : '');
      this.slices[k].classList.toggle('is-hover', lifted);
    }
    if (i === null || i === undefined) { this.tip.hidden = true; return; }
    var n = i + 1;
    var midA = (i * 18 + 9) * Math.PI / 180;
    var kind = i < this.baked ? 'baked' : (i === this.baked && !this.fullStop ? 'next' : 'raw');
    this.tip.hidden = false;
    this.tip.style.left = (50 + 34 * Math.sin(midA)).toFixed(1) + '%';
    this.tip.style.top = (50 - 34 * Math.cos(midA)).toFixed(1) + '%';
    this.tipTitle.textContent = kind === 'next' ? n + '번 조각이 오븐 안에 있어요' : n + '번 조각';
    this.tipLine.textContent = kind === 'baked'
      ? money(n * SLICE_USD) + '에 구워짐'
      : (kind === 'next'
        ? Math.round(this.progress * 100) + '% 구워짐, ' + money(n * SLICE_USD) + '에 완료'
        : money(n * SLICE_USD) + '에 구워져요');
  };

  var pie = new Pie($('pie'));
  pie.set(0, 0, true);

  Array.prototype.forEach.call(document.querySelectorAll('.js-comp-link'), function (a) {
    a.href = COMPETITION_URL;
    a.target = '_blank';
    a.rel = 'noopener';
  });

  var nav = $('site-nav');
  var navToggle = $('nav-toggle');
  if (nav && navToggle) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.querySelector('.sr-only').textContent = open ? '메뉴 닫기' : '메뉴 열기';
      document.body.classList.toggle('menu-lock', open);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.querySelector('.sr-only').textContent = '메뉴 열기';
        document.body.classList.remove('menu-lock');
      }
    });
  }

  var cur = null;
  var shown = 0;

  function renderSchedule(d) {
    d.state = stateNow(d);
    document.body.setAttribute('data-state', d.state);
    if (d.start && d.end) {
      $('season-range').textContent = 'PERPKIN SPICE 시즌, ' + dayLabel(d.start) + ' – ' + dayLabel(d.end - 1);
      var now = Date.now() / 1000;
      var total = Math.max(1, Math.ceil((d.end - d.start) / 86400));
      if (d.state === 'before') $('season-day').textContent = timeLabel(d.start) + ' 시작';
      else if (d.state === 'live') {
        var day = Math.min(total, Math.max(1, Math.floor((now - d.start) / 86400) + 1));
        var left = Math.max(0, total - day);
        $('season-day').textContent = total + '일 중 ' + day + '일차, ' + left + '일 남음';
      } else $('season-day').textContent = d.state === 'served' ? '지급 완료' : '시즌 종료 ' + dayLabel(d.end - 1);
    }

    var msg = $('clock-msg');
    var label = $('clock-label');
    var ctas = document.querySelector('.cta-row');
    if (d.state === 'before') label.textContent = '오븐 켜지기까지';
    else if (d.state === 'live') label.textContent = '오븐 종료까지';
    else if (d.state === 'closed') label.textContent = '오븐 종료';
    else label.textContent = '지급 완료';
    var ended = d.state === 'closed' || d.state === 'served';
    msg.hidden = !ended;
    if (d.state === 'closed') msg.textContent = '오븐이 닫혔어요. 최종 점수를 확인하고 있습니다.';
    if (d.state === 'served') msg.textContent = '지급 완료. 보상이 적립되었어요.';
    label.hidden = ended;
    if (ended) ctas.setAttribute('data-single', '');
    else ctas.removeAttribute('data-single');
    $('cta-secondary').hidden = !ended;
    $('cta-secondary').className = 'btn js-comp-link ' + (ended ? 'btn-primary' : 'btn-secondary');
    document.querySelector('.js-primary-label').textContent = ended ? '거래 시작' : '참가';
    tick();
  }

  function render(d) {
    renderSchedule(d);
    var ended = d.state === 'closed' || d.state === 'served';
    var word = d.baked === 1 ? '조각 1개가 구워졌어요' : '조각 ' + d.baked + '개가 구워졌어요';
    var status;
    if (d.full) status = money(FULL_USD) + '에 완전히 구워졌어요.';
    else if (ended) status = word + '.';
    else if (d.baked === 0) status = '구워진 조각이 없어요. 첫 조각은 ' + money(d.next) + '에 구워져요.';
    else if (d.baked === SLICES - 1) status = word + ' 마지막 조각은 ' + money(d.next) + '에 구워져요.';
    else status = word + ' 다음은 ' + money(d.next) + '에 구워져요.';
    $('status-line').textContent = status;

    $('vol-big').textContent = money(d.vol);
    var track = $('bar');
    if (!track.childElementCount) {
      for (var t = 0; t < SLICES; t++) el('span', 'seg-slice', track).appendChild(el('i'));
    }
    Array.prototype.forEach.call(track.children, function (seg, k) {
      var kind = k < d.baked ? 'baked' : (k === d.baked && !ended && !d.full ? 'next' : 'raw');
      seg.className = 'seg-slice is-' + kind;
      seg.firstChild.style.width = kind === 'baked' ? '100%' : (kind === 'next' ? (d.progress * 100).toFixed(1) + '%' : '0');
    });
    track.setAttribute('aria-valuenow', String(Math.min(100, Math.floor(d.vol / FULL_USD * 100))));
    $('to-next').textContent = d.full
      ? '모든 조각이 들어갔어요. ' + money(FULL_USD) + '에 완전히 구워졌어요.'
      : (ended ? '\u00a0' : moneyUp(Math.max(0, d.next - d.vol)) + ' 남으면 ' + (d.baked + 1) + '번 조각이 오븐에서 나와요');

    $('st-baked').textContent = '20개 중 ' + d.baked + '개';
    $('st-next').textContent = d.full || ended ? '완료' : moneyUp(Math.max(0, d.next - d.vol));
    $('st-pct').textContent = Math.min(100, Math.floor(d.vol / FULL_USD * 100)) + '%';
    updatedLabel();
    renderLog(d, ended);

    var wasDrawn = !!d._drawn;
    var before = shown;
    bakeTo(d.baked, d.progress, ended);
    if (wasDrawn && d.baked > before) pie.bake(d.baked - 1);
  }

  var logOpen = false;
  var logShown = null;
  function stamp(ts) {
    var d = new Date(ts * 1000);
    return { day: dayLabel(ts), time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ' UTC' };
  }
  function renderLog(d, ended) {
    var log = $('slice-log');
    var seen = logShown;
    if (seen === null) {
      try { seen = parseInt(localStorage.getItem(LOG_SEEN_KEY) || '0', 10) || 0; } catch (e) { seen = 0; }
    }
    while (log.firstChild) log.removeChild(log.firstChild);
    var rows = 0;
    var fresh = 0;
    function row(cls, when, title, sub) {
      var li = el('li', cls, log);
      var w = el('span', 'log-when', li);
      if (when) {
        el('b', '', w).textContent = when.day;
        el('span', '', w).textContent = when.time;
      } else el('b', '', w).textContent = '지금';
      el('span', 'log-dot', li);
      var body = el('span', 'log-body', li);
      el('span', 'log-title', body).textContent = title;
      el('span', 'log-sub', body).textContent = sub;
      return li;
    }
    if (!d.full && !ended && d.state !== 'before') {
      row('is-next', null, (d.baked + 1) + '번 조각이 오븐 안에 있어요', moneyUp(Math.max(0, d.next - d.vol)) + ' 남았어요. ' + money(d.next) + '에 구워져요.');
      rows++;
    }
    for (var n = d.baked; n >= 1; n--) {
      var li = row('', d.times[n] ? stamp(d.times[n]) : { day: '', time: '' }, n + '번 조각 구워짐', '총 거래량이 ' + money(n * SLICE_USD) + '을 넘었어요.');
      if (n > seen && !reduceMotion) {
        li.classList.add('is-new');
        li.style.animationDelay = (fresh++ * 70) + 'ms';
      }
      if (!logOpen && rows >= LOG_SHORT) li.hidden = true;
      rows++;
    }
    logShown = d.baked;
    try { localStorage.setItem(LOG_SEEN_KEY, String(d.baked)); } catch (e) { /* ignore */ }
    var more = $('log-more');
    more.hidden = logOpen || rows <= LOG_SHORT;
    more.textContent = '조각 ' + d.baked + '개 모두 보기';
    var empty = $('log-empty');
    empty.hidden = d.baked > 0 || rows > 0;
    empty.textContent = d.state === 'before'
      ? '오븐은 시작과 함께 켜져요. 첫 조각은 ' + money(SLICE_USD) + '에 구워져요.'
      : (ended ? '구워진 조각이 없어요.' : '오븐이 켜져 있어요. 첫 조각은 ' + money(SLICE_USD) + '에 구워져요.');
  }

  $('log-more').addEventListener('click', function () {
    logOpen = true;
    Array.prototype.forEach.call($('slice-log').children, function (li) { li.hidden = false; });
    this.hidden = true;
  });

  function bakeTo(target, progress, ended) {
    var seen = 0;
    try { seen = parseInt(localStorage.getItem(SEEN_KEY) || '0', 10) || 0; } catch (e) { seen = 0; }
    var from = cur && cur._drawn ? shown : Math.min(seen, target);
    try { localStorage.setItem(SEEN_KEY, String(target)); } catch (e) { /* ignore */ }
    if (cur) cur._drawn = true;
    if (reduceMotion || target <= from) {
      shown = target;
      pie.set(target, progress, ended);
      return;
    }
    shown = from;
    pie.set(from, 0, false);
    var step = Math.max(120, Math.min(280, 2800 / Math.max(1, target - from)));
    var i = from;
    (function next() {
      if (!cur || cur.baked !== target) return;
      if (i >= target) {
        shown = target;
        pie.set(target, progress, ended);
        return;
      }
      shown = i + 1;
      pie.set(shown, shown === target ? progress : 0, false);
      pie.bake(i);
      i++;
      setTimeout(next, step);
    })();
  }

  function tick() {
    var d = cur || sched;
    if (!d) return;
    if (stateNow(d) !== d.state) {
      if (cur) render(cur);
      else renderSchedule(d);
      return;
    }
    var target = d.state === 'before' ? d.start : (d.state === 'live' ? d.end : null);
    if (!target) return;
    var s = Math.max(0, Math.floor(target - Date.now() / 1000));
    var map = {
      d: pad(Math.floor(s / 86400)),
      h: pad(Math.floor(s % 86400 / 3600)),
      m: pad(Math.floor(s % 3600 / 60)),
      s: pad(s % 60)
    };
    Array.prototype.forEach.call(document.querySelectorAll('#clock-digits b'), function (b) {
      b.textContent = map[b.getAttribute('data-u')];
    });
  }

  function updatedLabel() {
    if (!cur || !cur.updated) return;
    var text = '업데이트 ' + rel(cur.updated);
    if (cur._fallback) text += ' · 저장된 수치';
    if (cur._stale) text += ' · 다시 시도 중';
    $('updated').textContent = text;
  }

  var sched = normalise({});
  renderSchedule(sched);
  setInterval(tick, 1000);
  setInterval(updatedLabel, 30000);

  function fetchJson(url) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  function load() {
    var live = LIVE_DATA + (LIVE_DATA.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now();
    return fetchJson(live).then(function (raw) {
      return { raw: raw, fallback: false };
    }).catch(function () {
      return fetchJson(FALLBACK_DATA).then(function (raw) {
        return { raw: raw, fallback: true };
      });
    }).then(function (pack) {
      var drawn = cur && cur._drawn;
      cur = normalise(pack.raw);
      cur._drawn = drawn;
      cur._fallback = pack.fallback;
      render(cur);
    }).catch(function (err) {
      if (window.console) console.error('[perpkin] data load failed', err);
      if (cur) { cur._stale = true; updatedLabel(); }
      else $('status-line').textContent = '실시간 수치를 불러오는 중이에요.';
    });
  }

  load();
  setInterval(load, REFRESH_MS);
})();
