// A short "drop" blip when a menu/topic node (The Metasymbol, The Human
// Interface, The Audio Elements) is activated -- any pointer type, not
// gated to touch like the ambient hero synth in aleryde-touch-synth.js.
// Self-contained: its own tiny AudioContext, no shared state with that
// module, so it works the same whether or not the ambient synth is active.
(function () {
  var ctx = null;

  function play() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    var now = ctx.currentTime;
    var osc = ctx.createOscillator(); osc.type = 'sine';
    var gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    // a falling pitch sweep plus a fast pluck/decay envelope -- the classic
    // "water drop" shape: quick to arrive, quick to fade, nothing sustained
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  document.querySelectorAll('.figure-node').forEach(function (btn) {
    btn.addEventListener('click', play);
  });
})();
