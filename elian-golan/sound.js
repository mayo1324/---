/* Soft UI sounds, synthesised with Web Audio (no audio files).
   Browsers only allow sound after the first tap or click, so nothing plays before that. */
window.ElianSound = (function () {
  var ctx = null, master = null, on = true, last = 0, unlocked = false;
  try { if (localStorage.getItem('elian-sound') === 'off') on = false; } catch (e) {}

  function ensure() {
    if (!on || !unlocked) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = 0.55;
      var comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function tone(freq, dur, type, gain, when, glide) {
    var c = ensure(); if (!c) return;
    var t = c.currentTime + (when || 0);
    var o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(dur, from, to, gain, when) {
    var c = ensure(); if (!c) return;
    var t = c.currentTime + (when || 0);
    var len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(); src.buffer = buf;
    var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(from, t); bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  function running() { return ctx && ctx.state === 'running'; }

  return {
    isOn: function () { return on; },
    set: function (v) {
      on = !!v; unlocked = true;
      try { localStorage.setItem('elian-sound', on ? 'on' : 'off'); } catch (e) {}
      if (on) this.soft();
    },
    unlock: function () { unlocked = true; ensure(); },
    /* a light glassy tick for buttons */
    tap: function () {
      var n = performance.now(); if (n - last < 40) return; last = n;
      tone(1320, 0.12, 'sine', 0.06, 0, 900);
      tone(2640, 0.05, 'sine', 0.012, 0.005);
    },
    /* a calm two-note bell, for opening things */
    soft: function () { tone(660, 0.45, 'sine', 0.06); tone(990, 0.6, 'sine', 0.03, 0.05); },
    /* barely-there tick on hover, only once sound is already unlocked */
    hover: function () {
      if (!on || !running()) return;
      var n = performance.now(); if (n - last < 120) return; last = n;
      tone(2400, 0.05, 'sine', 0.01);
    },
    /* a soft lift, for each lash sweep and opening things */
    pop: function () { tone(380, 0.22, 'sine', 0.1, 0, 160); noise(0.12, 2400, 900, 0.03); },
    /* the pen drawing a line */
    whoosh: function () { noise(0.9, 300, 2200, 0.05); },
    /* brand reveal */
    chime: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 1.8, 'sine', 0.035, i * 0.1); });
    },
    running: running
  };
})();
