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
  var NOTES = [261.63, 311.13, 349.23, 392.0, 466.16, 523.25, 622.25, 698.46, 784.0, 932.33]; // one octave (12 semitones) up

  var ctx = null, master = null, reverbSend = null, noiseBuffer = null, voices = {};
  function context() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.07; master.connect(ctx.destination);
      reverbSend = buildReverb(ctx, master);
      noiseBuffer = buildNoise(ctx);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Shared white-noise source material (one 2s buffer, looped per voice --
  // cheap, and avoids generating fresh random data on every touch).
  function buildNoise(c) {
    var len = c.sampleRate * 2;
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // A small, cheap diffuse tail (no impulse-response file to load): a few
  // parallel delay taps, each with its own feedback loop through a lowpass
  // (so the tail darkens as it decays, instead of ringing metallically).
  // The length comes from the delay times, not the feedback: feedback stays
  // low (0.3, subtle, no audible repeats/ringing) while the taps themselves
  // are long and spread apart (not simple multiples of one another, so they
  // don't comb-filter into a metallic resonance) -- a soft, diffuse wash
  // that lasts over a second, Valhalla-style, instead of a tight flutter.
  function buildReverb(c, out) {
    var input = c.createGain(); input.gain.value = 1;
    var wet = c.createGain(); wet.gain.value = 0.7;
    [0.19, 0.233, 0.271, 0.314].forEach(function (time, i) {
      var delay = c.createDelay(1); delay.delayTime.value = time;
      var feedback = c.createGain(); feedback.gain.value = 0.3; // subtle, non-resonant tail
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200 - i * 250;
      input.connect(delay); delay.connect(lp); lp.connect(feedback); feedback.connect(delay);
      lp.connect(wet);
    });
    wet.connect(out);
    return input;
  }

  function modalOpen() { return document.body.classList.contains('modal-open'); }

  function noteAt(y) {
    var t = Math.min(1, Math.max(0, 1 - y / (window.innerHeight || 1)));
    return NOTES[Math.min(NOTES.length - 1, Math.floor(t * NOTES.length))];
  }

  function start(id, x, y) {
    if (modalOpen()) return;
    // A gesture engine can re-fire pointerdown mid-touch (deciding "that's a
    // tap, not a pan") -- sometimes reusing the same pointerId, sometimes
    // handing it a NEW one and just dropping the old touch with no matching
    // pointerup/pointercancel at all. Either way the old voice is orphaned:
    // never stopped, still feeding the shared reverb bus forever (the
    // "stuck/resonant" drone reported after lifting the finger). Stopping
    // every tracked voice on any new touch closes that gap regardless of
    // which id it happened under; this is a single-finger ambient effect,
    // so there's nothing worth preserving from an older touch anyway.
    Object.keys(voices).forEach(stop);
    // claim the gesture before the browser decides it's a scroll: touch-action
    // is read at gesture start, not mid-drag, so this has to happen now, in
    // the same pointerdown, or a vertical drag can get handed to native
    // panning partway through and the note cuts out instead of following it
    document.documentElement.style.touchAction = 'none';
    var c = context();
    var osc = c.createOscillator(); osc.type = 'sine';
    var osc2 = c.createOscillator(); osc2.type = 'sine'; osc2.detune.value = 6; // a touch of chorus
    var filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.7;
    var gain = c.createGain(); gain.gain.value = 0;
    osc.connect(filt); osc2.connect(filt); filt.connect(gain);
    // a second voice, under the tone: filtered white noise, mixed in quiet
    // and sharing the tone's own envelope/filter-send/reverb-send, for a
    // thin breath-of-wind texture that rises and falls exactly with the note
    var noise = c.createBufferSource(); noise.buffer = noiseBuffer; noise.loop = true;
    var noiseFilt = c.createBiquadFilter(); noiseFilt.type = 'bandpass'; noiseFilt.Q.value = 0.6;
    var noiseLevel = c.createGain(); noiseLevel.gain.value = 0.12; // subtle -- a thread, not a layer
    noise.connect(noiseFilt); noiseFilt.connect(noiseLevel); noiseLevel.connect(gain);
    gain.connect(master);
    gain.connect(reverbSend); // feeds the tail; keeps ringing after the dry note cuts off
    var freq = noteAt(y);
    osc.frequency.setValueAtTime(freq, c.currentTime);
    osc2.frequency.setValueAtTime(freq, c.currentTime);
    filt.frequency.setValueAtTime(400 + (x / (window.innerWidth || 1)) * 2600, c.currentTime);
    noiseFilt.frequency.setValueAtTime(400 + (x / (window.innerWidth || 1)) * 2600, c.currentTime);
    // setTargetAtTime (an asymptotic curve) instead of a linear ramp: a
    // linear ramp has a sharp corner where it meets the held value, which
    // clicked on some phones, especially when a new touch retriggers this
    // while the previous voice's own ramp was still underway
    gain.gain.setTargetAtTime(1, c.currentTime, 0.008); // precise attack, not a slow fade-in, no corner
    osc.start(); osc2.start(); noise.start();
    voices[id] = { osc: osc, osc2: osc2, noise: noise, filt: filt, noiseFilt: noiseFilt, gain: gain };
    // hard backstop: if a pointerup/pointercancel never arrives at all for
    // this id (the dropped-touch case above), this guarantees the voice
    // still dies on its own instead of resonating until the next touch
    voices[id].panic = setTimeout(function () { stop(id); }, 4000);
  }

  function move(id, x, y) {
    var v = voices[id];
    if (!v) return;
    if (modalOpen()) { stop(id); return; }
    var c = context(), freq = noteAt(y);
    v.osc.frequency.setTargetAtTime(freq, c.currentTime, 0.05);
    v.osc2.frequency.setTargetAtTime(freq, c.currentTime, 0.05);
    v.filt.frequency.setTargetAtTime(400 + (x / (window.innerWidth || 1)) * 2600, c.currentTime, 0.08);
    v.noiseFilt.frequency.setTargetAtTime(400 + (x / (window.innerWidth || 1)) * 2600, c.currentTime, 0.08);
  }

  function stop(id) {
    var v = voices[id];
    if (!v) return;
    delete voices[id];
    clearTimeout(v.panic);
    if (!Object.keys(voices).length) document.documentElement.style.touchAction = ''; // hand panning back
    var c = ctx || context();
    v.gain.gain.cancelScheduledValues(c.currentTime);
    v.gain.gain.setTargetAtTime(0, c.currentTime, 0.025); // same asymptotic curve, no corner on the way down either
    setTimeout(function () {
      try { v.osc.stop(); v.osc2.stop(); v.noise.stop(); } catch (e) { /* already stopped */ }
    }, 160);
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
  // Playing downwards must not reload the page: with nothing above to scroll
  // to, the browser reads a downward drag as pull-to-refresh. The CSS
  // overscroll-behavior covers most browsers; cancelling the touchmove covers
  // the rest (older iOS), and needs a non-passive listener. Real scrolling
  // (landscape, topic modals) and two-finger zoom are left alone.
  var startY = null;
  document.addEventListener('touchstart', function (e) {
    startY = e.touches.length === 1 ? e.touches[0].clientY : null;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (startY === null || e.touches.length !== 1 || !e.cancelable || modalOpen()) return;
    var page = document.scrollingElement || document.documentElement;
    var scrollable = page.scrollHeight - page.clientHeight > 1;
    var pullingDown = e.touches[0].clientY > startY && page.scrollTop <= 0;
    if (!scrollable || pullingDown) e.preventDefault();
  }, { passive: false });
  // belt and braces: if a topic opens while a finger is already down, cut it
  document.addEventListener('visibilitychange', function () { if (document.hidden) Object.keys(voices).forEach(stop); });
})();
