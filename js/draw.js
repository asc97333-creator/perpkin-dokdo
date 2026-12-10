/* Mystery prize draw. Opens on load. SPIN plays an original draw sequence
   (the RISEx pixel video is not reused). Skip or the ending scrolls to winners.
   Close and Escape dismiss without scrolling. */
(function () {
  'use strict';

  var ov = document.getElementById('draw-ov');
  if (!ov) return;
  var spin = document.getElementById('draw-spin');
  var skip = document.getElementById('draw-skip');
  var closeBtn = document.getElementById('draw-close');
  var stage = document.getElementById('draw-stage');
  var phaseEl = document.getElementById('draw-phase');
  var nameEl = document.getElementById('draw-name');
  var prizeEl = document.getElementById('draw-prize');
  var barEl = document.getElementById('draw-bar');
  var winnersSel = ov.getAttribute('data-winners') || '#winners';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lastFocus = null;
  var raf = 0;
  var holdTimer = 0;
  var DURATION = 8400;

  function names() {
    var all = Array.prototype.map.call(document.querySelectorAll('#winners .w-name'), function (n) {
      return n.textContent.trim();
    });
    if (!all.length) return ['yeff'];
    var grand = all[0];
    return all.slice(1).concat(grand);
  }

  function clearTimers() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = 0;
  }

  function open() {
    lastFocus = document.activeElement;
    clearTimers();
    ov.hidden = false;
    ov.classList.remove('is-playing', 'is-done');
    stage.hidden = true;
    skip.hidden = true;
    document.documentElement.classList.add('draw-lock');
    spin.focus();
  }

  function shut() {
    clearTimers();
    ov.hidden = true;
    document.documentElement.classList.remove('draw-lock');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function done() {
    shut();
    var w = document.querySelector(winnersSel);
    if (!w) return;
    w.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (w.focus) w.focus({ preventScroll: true });
  }

  function showResult() {
    ov.classList.add('is-done');
    phaseEl.textContent = '당첨';
    nameEl.textContent = 'yeff';
    prizeEl.textContent = '그랜드 프라이즈 · 20,000 포인트';
    barEl.style.width = '100%';
  }

  function play() {
    ov.classList.add('is-playing');
    ov.classList.remove('is-done');
    stage.hidden = false;
    skip.hidden = false;
    skip.focus();
    var reel = names();
    var start = performance.now();

    if (reduce) {
      showResult();
      holdTimer = setTimeout(done, 1600);
      return;
    }

    function frame(now) {
      var t = Math.min(1, (now - start) / DURATION);
      var eased = 1 - Math.pow(1 - t, 3);
      var idx = Math.min(reel.length - 1, Math.floor(eased * reel.length));
      phaseEl.textContent = t < 1 ? '추첨 중' : '당첨';
      nameEl.textContent = reel[idx];
      prizeEl.textContent = t < 0.92 ? '후보 지갑을 돌리는 중' : '';
      barEl.style.width = (t * 100).toFixed(1) + '%';
      if (t < 1) {
        raf = requestAnimationFrame(frame);
      } else {
        showResult();
        holdTimer = setTimeout(done, 1100);
      }
    }
    raf = requestAnimationFrame(frame);
  }

  spin.addEventListener('click', play);
  skip.addEventListener('click', done);
  closeBtn.addEventListener('click', shut);
  document.addEventListener('keydown', function (e) {
    if (ov.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); shut(); return; }
    if (e.key !== 'Tab') return;
    var nodes = ov.querySelectorAll('button, a, input');
    var list = Array.prototype.filter.call(nodes, function (el) {
      return !el.hidden && el.getClientRects().length > 0;
    });
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  Array.prototype.forEach.call(document.querySelectorAll('.js-draw-open'), function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); open(); });
  });

  open();
})();
