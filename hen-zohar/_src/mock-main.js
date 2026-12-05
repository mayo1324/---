/* Static mockup driver: draws every section at rest, no motion. Query: ?step=0..3 */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var A = window.HZArt, Q = new URLSearchParams(location.search);
  document.documentElement.classList.remove('js');
  var ib = $('#intro'); if (ib) ib.hidden = true;
  if (Q.get('nonav')) $('#nav').style.display = 'none';
  if (Q.get('menu')) { $('#sheet').classList.add('open'); $('#scrim').classList.add('on'); }

  var IM = window.HZ_IM = [
    ['brows-face', 'עיצוב גבות', 's2', 'hi'], ['lash-macro', 'הרמת ריסים', 's1', 'lo'], ['brow-close', 'עיצוב גבות', 's1', 'hi'],
    ['lash-closed', 'הרמת ריסים', 's3', 'lo'], ['brows-lying', 'שיקום גבות', 's1', 'hi'], ['lash-blue', 'הרמת ריסים', 's2', 'lo'],
    ['brow-eye', 'עיצוב גבות', 's1', 'hi'], ['lash-open', 'הרמת ריסים', 's3', 'lo'], ['brows-lashes', 'גבות וריסים', 's2', 'hi'], ['brows-natural', 'עיצוב גבות', 's1', 'lo']
  ];
  $('#strip').innerHTML = IM.map(function (it, i) {
    return '<button type="button" class="frame ' + it[2] + ' ' + it[3] + '" role="listitem" data-i="' + i + '" aria-label="' + it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול"><span class="ph"><img src="images/sm/' + it[0] + '.webp" alt=""></span><span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i>' + it[1] + '</span></button>';
  }).join('');
  var sx = Q.get('strip'); if (sx) $('#strip').style.transform = 'translateX(' + sx + 'px)';

  function method() {
    var cv = $('#methodBrow'), c = A.fit(cv), x = c.x, w = Math.min(c.w * (c.w < 600 ? 0.86 : 0.56), c.h * 2.6);
    var o = { x: c.w * 0.5, y: c.h * 0.44 + w * 0.06, width: w, progress: 1, seed: 7, tones: A.LIGHT, under: A.LIGHT_UNDER, count: Math.round(w * 2.6) };
    A.mapLines(x, o, 'rgba(243,232,228,.3)', 'rgba(243,232,228,.95)', 0.22);
    drawBrow(x, o);
    var svg = $('#methodLines'), vr = $('#methodVis').getBoundingClientRect(), out = '';
    $$('.mp').forEach(function (mp) {
      var t = [0.02, 0.5, 0.985][+mp.dataset.pt], bp = browPoint(t, o), d = $('.dot', mp).getBoundingClientRect();
      var bx = bp[0], by = bp[1] + o.width * 0.05, dx = d.left - vr.left + d.width / 2, dy = d.top - vr.top + d.height / 2;
      var my = (by + dy) / 2;
      out += '<path d="M' + bx.toFixed(1) + ' ' + by.toFixed(1) + ' C' + bx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + dx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + dx.toFixed(1) + ' ' + dy.toFixed(1) + '" fill="none" stroke="rgba(243,232,228,.3)" stroke-width="1"/>';
      out += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="3.5" fill="none" stroke="rgba(243,232,228,.75)"/>';
    });
    svg.innerHTML = out;
  }
  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.me'), tb = $('.table');
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }
  function steps() {
    var k = +(Q.get('step') || 1);
    $$('.st').forEach(function (s, i) { s.classList.toggle('on', i === k); });
    $('#stepNum').textContent = '0' + (k + 1);
    $('#stepBar').style.width = ((k + 1) * 25) + '%';
    A.step($('#stepsArt'), k);
  }
  function go() {
    A.shapes(); A.waves(); A.cards(); A.hero($('#heroBrow'), 1, $('.hero-sq')); A.book($('#bookBrow'));
    method(); placeHl(); steps();
    document.title = 'ready';
  }
  document.fonts.ready.then(function () { setTimeout(go, 100); });
})();
