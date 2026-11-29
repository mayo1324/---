// Builds the embeddable "קביעת תור" script for a business website.
// One line on the site: <script src=".../w/CODE.js" async></script>
// - Floating button by default; inline block where <div data-tor-bot></div> exists.
// - Reads the site's font and accent color so it looks native.
// - Click opens WhatsApp with a prefilled message (one booking system, not two).

export function widgetScript({ link, name, color }) {
  const cfg = JSON.stringify({ link, name, color });
  return `(function(){
"use strict";
if (window.__torBotLoaded) return; window.__torBotLoaded = true;
var CFG = ${cfg};
var script = document.currentScript;
var position = (script && script.getAttribute('data-position')) || 'left';
var label = (script && script.getAttribute('data-label')) || 'קביעת תור';

function parse(c){ var m = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/.exec(c||''); return m ? {r:+m[1],g:+m[2],b:+m[3],a:m[4]==null?1:+m[4]} : null; }
function lum(c){ return (0.2126*c.r + 0.7152*c.g + 0.0722*c.b)/255; }
function sat(c){ var mx=Math.max(c.r,c.g,c.b), mn=Math.min(c.r,c.g,c.b); return mx===0?0:(mx-mn)/mx; }
function hex(c){ return '#'+[c.r,c.g,c.b].map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }

function detectAccent(){
  if (CFG.color) return CFG.color;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta && /^#/.test(meta.content)) return meta.content;
  var nodes = document.querySelectorAll('button, a[class*="btn"], a[class*="button"], .button, [role="button"], header a, nav a');
  var best = null, bestScore = 0;
  for (var i = 0; i < nodes.length && i < 80; i++) {
    var st = getComputedStyle(nodes[i]);
    [st.backgroundColor, st.color].forEach(function(v){
      var c = parse(v); if (!c || c.a < 0.6) return;
      var s = sat(c), l = lum(c);
      if (l > 0.92 || l < 0.06) return;
      var score = s * (1 - Math.abs(l - 0.45));
      if (score > bestScore) { bestScore = score; best = c; }
    });
  }
  return best && bestScore > 0.12 ? hex(best) : '#25D366';
}

function textOn(bgHex){
  var c = parse('rgb(' + parseInt(bgHex.slice(1,3),16) + ',' + parseInt(bgHex.slice(3,5),16) + ',' + parseInt(bgHex.slice(5,7),16) + ')');
  return lum(c) > 0.6 ? '#111' : '#fff';
}

function font(){
  var h = document.querySelector('h1, h2, button, body');
  return getComputedStyle(h || document.body).fontFamily || 'system-ui, sans-serif';
}

var ICON = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1zm13 8H4v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9zM8 13a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/></svg>';

function build(){
  var accent = detectAccent(), fg = textOn(accent), ff = font();
  var css = ':host{all:initial}' +
    '.b{display:inline-flex;align-items:center;gap:8px;direction:rtl;font-family:' + ff + ';font-size:16px;font-weight:600;' +
    'background:' + accent + ';color:' + fg + ';border:0;border-radius:999px;padding:14px 22px;cursor:pointer;text-decoration:none;' +
    'box-shadow:0 6px 20px rgba(0,0,0,.18);transition:transform .15s ease, box-shadow .15s ease;line-height:1}' +
    '.b:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.22)}' +
    '.b:focus-visible{outline:3px solid ' + accent + ';outline-offset:3px}' +
    '.f{position:fixed;bottom:20px;z-index:2147483000}' +
    '.card{direction:rtl;font-family:' + ff + ';border:1px solid rgba(0,0,0,.08);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:12px;align-items:flex-start;background:transparent;max-width:420px}' +
    '.card p{margin:0;font-size:15px;opacity:.8;color:inherit}' +
    '@media (prefers-reduced-motion: reduce){.b{transition:none}}';

  function button(){
    var a = document.createElement('a');
    a.className = 'b'; a.href = CFG.link; a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = ICON + '<span></span>'; a.querySelector('span').textContent = label;
    a.setAttribute('aria-label', label + (CFG.name ? ' ב' + CFG.name : '') + ' בוואטסאפ');
    return a;
  }

  var inline = document.querySelectorAll('[data-tor-bot]');
  if (inline.length) {
    for (var i = 0; i < inline.length; i++) {
      var root = inline[i].attachShadow ? inline[i].attachShadow({mode:'open'}) : inline[i];
      var st = document.createElement('style'); st.textContent = css; root.appendChild(st);
      var card = document.createElement('div'); card.className = 'card';
      var p = document.createElement('p'); p.textContent = 'קובעים תור בוואטסאפ, בלי להוריד כלום.';
      card.appendChild(p); card.appendChild(button()); root.appendChild(card);
    }
    return;
  }
  var host = document.createElement('div');
  host.style.cssText = 'position:static';
  var sh = host.attachShadow ? host.attachShadow({mode:'open'}) : host;
  var style = document.createElement('style'); style.textContent = css; sh.appendChild(style);
  var wrap = document.createElement('div'); wrap.className = 'f';
  wrap.style[position === 'right' ? 'right' : 'left'] = '20px';
  wrap.appendChild(button()); sh.appendChild(wrap);
  document.body.appendChild(host);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();`;
}
