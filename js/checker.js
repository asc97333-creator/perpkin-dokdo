/* Wallet checker. Paste an address, see the pie-lottery result and estimated USDC.
   Tries the public RISEx file (CORS *), then the bundled copy. */
(function () {
  'use strict';

  var form = document.getElementById('ck-form');
  if (!form) return;
  var input = document.getElementById('ck-addr');
  var out = document.getElementById('ck-out');
  var live = form.getAttribute('data-live');
  var fallback = form.getAttribute('data-src');
  var data = null;

  var PRIZE = {
    'Grand prize': '그랜드 프라이즈',
    'Big prize': '빅 프라이즈',
    'Small prize': '스몰 프라이즈',
    'Mini prize': '미니 프라이즈'
  };

  function fetchJson(url) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  function load() {
    if (data) return Promise.resolve(data);
    var chain = live ? fetchJson(live) : Promise.reject(new Error('no live'));
    return chain.catch(function () { return fetchJson(fallback); }).then(function (j) {
      data = j;
      return j;
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function tickets(n) { return '추첨에 티켓 ' + fmt(n) + '장이 있었어요.'; }

  function show(kind, html) {
    out.className = 'ck-out ck-' + kind;
    out.innerHTML = html;
    out.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var a = (input.value || '').trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(a)) {
      show('err', '<b>지갑 주소 형식이 아니에요.</b><span>0x로 시작하는 전체 주소(42자)를 붙여넣어 주세요.</span>');
      return;
    }
    show('wait', '확인 중…');
    load().then(function (d) {
      var r = d[a];
      if (!r) {
        show('miss', '<b>이 지갑은 Perpkin 리더보드에 없어요.</b><span>주소를 확인하거나, 거래 전에 대회에 참가했는지 봐 주세요.</span>');
        return;
      }
      var parts = [];
      if (r.p) {
        var name = PRIZE[r.p[1]] || r.p[1];
        var code = r.p[0] === 'GRAND' ? '' : ' (' + esc(r.p[0]) + ')';
        parts.push('<div class="ck-block"><span class="ck-tag">파이 추첨 당첨</span><b class="ck-big">' + esc(name) + code + ': ' + fmt(r.p[2]) + ' 포인트</b></div>');
      } else if (r.t) {
        parts.push('<div class="ck-block"><span class="ck-tag">파이 추첨</span><b>이번 추첨에는 뽑히지 않았어요</b><span>' + tickets(r.t) + '</span></div>');
      } else {
        parts.push('<div class="ck-block"><span class="ck-tag">파이 추첨</span><b>드로우 티켓이 없어요</b><span>티켓은 시즌 동안 $1M 이상 거래한 지갑에 돌아갔어요.</span></div>');
      }
      if (r.u >= 10) {
        parts.push('<div class="ck-block"><span class="ck-tag">USDC 보상 (예상)</span><b class="ck-big">$' + Number(r.u).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</b></div>');
      } else {
        parts.push('<div class="ck-block"><span class="ck-tag">USDC 보상</span><b>최소 지급액 $10 미만이에요</b></div>');
      }
      show(r.p || r.u >= 10 ? 'win' : 'miss', parts.join(''));
    }).catch(function () {
      show('err', '<b>결과를 불러오지 못했어요.</b><span>페이지를 새로고침한 뒤 다시 시도해 주세요.</span>');
    });
  });
})();
