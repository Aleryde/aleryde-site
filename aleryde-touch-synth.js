// An ambient touch synth for the hero screen: dragging a finger across the
// page sings a soft, quantized pad tone that follows the touch. Phones and
// tablets only (pointer: coarse) -- a mouse doesn't need it. Turns off the
// moment a topic (Metasymbol / Human Interface / Audio Elements) is open, so
// it never plays under the real tracks in the player or the mixer, and comes
// back the moment the modal closes.
(function () {
  if (!window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) return;

  // a minor-pentatonic-ish scale across two octaves, low enough to stay a
  // background texture rather than a lead line
  var NOTES = [130.81, 155.56, 174.61, 196.0, 233.08, 261.63, 311.13, 349.23, 392.0, 466.16];

  var ctx = null, master = null, voices = {};
  function context() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.07; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function modalOpen() { return document.body.classList.contains('modal-open'); }

  function noteAt(y) {
    var t = Math.min(1, Math.max(0, 1 - y / (window.innerHeight || 1)));
    return NOTES[Math.min(NOTES.length - 1, Math.floor(t * NOTES.length))];
  }

  function start(id, x, y) {
    if (modalOpen()) return;
    var c = context();
    var osc = c.createOscillator(); osc.type = 'sine';
    var osc2 = c.createOscillator(); osc2.type = 'sine'; osc2.detune.value = 6; // a touch of chorus
    var filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.7;
    var gain = c.createGain(); gain.gain.value = 0;
    osc.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(master);
    var freq = noteAt(y);
    osc.frequency.setValueAtTime(freq, c.currentTime);
    osc2.frequency.setValueAtTime(freq, c.currentTime);
    filt.frequency.setValueAtTime(400 + (x / (window.innerWidth || 1)) * 2600, c.currentTime);
    gain.gain.linearRampToValueAtTime(1, c.currentTime + 0.015); // precise attack, not a slow fade-in
    osc.start(); osc2.start();
    voices[id] = { osc: osc, osc2: osc2, filt: filt, gain: gain };
  }

  function move(id, x, y) {
    var v = voices[id];
    if (!v) return;
    if (modalOpen()) { stop(id); return; }
    var c = context(), freq = noteAt(y);
    v.osc.frequency.setTargetAtTime(freq, c.currentTime, 0.05);
    v.osc2.frequency.setTargetAtTime(freq, c.currentTime, 0.05);
    v.filt.frequency.setTargetAtTime(400 + (x / (window.innerWidth || 1)) * 2600, c.currentTime, 0.08);
  }

  function stop(id) {
    var v = voices[id];
    if (!v) return;
    delete voices[id];
    var c = ctx || context();
    v.gain.gain.cancelScheduledValues(c.currentTime);
    v.gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.02); // snap off on release, like a toggle
    setTimeout(function () { try { v.osc.stop(); v.osc2.stop(); } catch (e) { /* already stopped */ } }, 60);
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch' || modalOpen()) return;
    start(e.pointerId, e.clientX, e.clientY);
  }, { passive: true });
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'touch') return;
    move(e.pointerId, e.clientX, e.clientY);
  }, { passive: true });
  // not 'pointerleave': for a held touch it can fire on its own (capture
  // retargeting) and was cutting the note while the finger was still down
  ['pointerup', 'pointercancel'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (e.pointerType !== 'touch') return;
      stop(e.pointerId);
    }, { passive: true });
  });
  // belt and braces: if a topic opens while a finger is already down, cut it
  document.addEventListener('visibilitychange', function () { if (document.hidden) Object.keys(voices).forEach(stop); });
})();
