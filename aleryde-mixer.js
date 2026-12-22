// Two decks, A and B, laid out like a DJ console: load the selected track,
// play, sync, loop 4/8/16 bars, volume, three-band EQ and a crossfader.
// Tempo comes from aleryde-bpm.js; bars are counted in 4/4.
(function () {
  var TEXT = {
    it: { title: 'Mixer', load: 'Load', sync: 'Sync', empty: 'scegli un pad, poi Load', loading: 'carico…', no: 'brano non disponibile per il mixer', play: 'Play', stop: 'Pausa', bars: ' battute in loop', vol: 'Volume', x: 'Crossfader', hi: 'Alti', mid: 'Medi', low: 'Bassi' },
    en: { title: 'Mixer', load: 'Load', sync: 'Sync', empty: 'pick a pad, then Load', loading: 'loading…', no: 'track not available in the mixer', play: 'Play', stop: 'Pause', bars: '-bar loop', vol: 'Volume', x: 'Crossfader', hi: 'High', mid: 'Mid', low: 'Low' }
  };
  var BARS = [4, 8, 16];
  var EQ = [['hi', 'highshelf', 4000], ['mid', 'peaking', 1000], ['low', 'lowshelf', 200]];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(cls, text, label) {
    var b = el('button', cls, text); b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
  }
  function slider(cls, label, min, max, value) {
    var i = el('input', cls); i.type = 'range'; i.min = min; i.max = max; i.step = '0.01'; i.value = value;
    i.setAttribute('aria-label', label);
    return i;
  }
  function tempo(id) { return (window.ALERYDE_BPM || {})[id]; }
  function wrap(value, size) { return ((value % size) + size) % size; }

  // host.current() -> {track, time, playing}; host.takeOver(); host.changed()
  function create(lang, host) {
    var t = TEXT[lang] || TEXT.it;
    var ctx = null, buffers = {}, dead = false, cross = 0.5;
    var root = el('section', 'mx');
    var head = el('div', 'mx-top');
    head.appendChild(el('h3', 'ap-head', t.title));
    var eqToggle = button('mx-key mx-eqbtn', 'EQ');
    eqToggle.setAttribute('aria-pressed', 'false');
    eqToggle.addEventListener('click', function () {
      var on = root.classList.toggle('show-eq');
      eqToggle.classList.toggle('is-on', on); eqToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    head.appendChild(eqToggle);
    root.appendChild(head);
    var row = el('div', 'mx-decks');
    root.appendChild(row);

    var decks = ['A', 'B'].map(makeDeck);
    decks[0].other = decks[1]; decks[1].other = decks[0];

    var fader = el('div', 'mx-cross');
    var x = slider('mx-range', t.x, 0, 1, 0.5);
    x.addEventListener('input', function () { cross = Number(x.value); decks.forEach(level); });
    fader.appendChild(el('span', 'mx-name', 'A')); fader.appendChild(x); fader.appendChild(el('span', 'mx-name', 'B'));
    root.appendChild(fader);

    function wake() {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    }
    function fetchBuffer(id) {
      if (!buffers[id]) {
        buffers[id] = fetch('audio/' + id + '.mp3').then(function (r) {
          if (!r.ok) throw new Error('audio ' + r.status);
          return r.arrayBuffer();
        }).then(function (data) {
          return new Promise(function (ok, ko) { ctx.decodeAudioData(data, ok, ko); });
        });
        buffers[id].catch(function () { delete buffers[id]; });
      }
      return buffers[id];
    }

    function makeDeck(name) {
      var deck = { name: name, track: null, buffer: null, source: null, loop: null, rate: 1, sync: false, pos: 0, at: 0, volume: 0.9, eq: { hi: 0, mid: 0, low: 0 }, nodes: null, request: 0, loading: false, message: '' };
      var box = el('div', 'mx-deck');
      var title = el('div', 'mx-title'), info = el('div', 'mx-info');
      var top = el('div', 'mx-head');
      top.appendChild(el('span', 'mx-name', name)); top.appendChild(title);
      var keys = el('div', 'mx-keys'), loops = el('div', 'mx-keys');
      var loadKey = button('mx-key', t.load, name + ': ' + t.load), playKey = button('mx-key', '▶', name + ': ' + t.play), syncKey = button('mx-key', t.sync, name + ': ' + t.sync);
      loadKey.addEventListener('click', function () { load(deck); });
      playKey.addEventListener('click', function () {
        wake();
        if (deck.source) pause(deck); else play(deck);
        draw();
      });
      syncKey.addEventListener('click', function () { wake(); toggleSync(deck); draw(); });
      [loadKey, playKey, syncKey].forEach(function (b) { keys.appendChild(b); });
      var barKeys = BARS.map(function (n) {
        var b = button('mx-key', String(n), name + ': ' + n + t.bars);
        b.addEventListener('click', function () { setLoop(deck, n); draw(); });
        loops.appendChild(b);
        return b;
      });
      var eq = el('div', 'mx-eq');
      EQ.forEach(function (band) {
        var label = el('label', 'mx-fader');
        label.appendChild(el('span', '', t[band[0]]));
        var s = slider('mx-range', name + ': ' + t[band[0]], -24, 6, 0);
        s.addEventListener('input', function () { deck.eq[band[0]] = Number(s.value); level(deck); });
        label.appendChild(s); eq.appendChild(label);
      });
      var volume = el('label', 'mx-fader');
      volume.appendChild(el('span', '', 'Vol'));
      var v = slider('mx-range', name + ': ' + t.vol, 0, 1, deck.volume);
      v.addEventListener('input', function () { deck.volume = Number(v.value); level(deck); });
      volume.appendChild(v);
      [top, info, keys, loops, eq, volume].forEach(function (n) { box.appendChild(n); });
      row.appendChild(box);

      deck.draw = function () {
        var track = deck.track;
        title.textContent = track ? track.t : '—';
        var text = deck.message || (deck.loading ? t.loading : '');
        if (!text && !track) text = t.empty;
        if (!text) {
          var bpm = tempo(track.id), shift = Math.round((deck.rate - 1) * 1000) / 10;
          text = (bpm[2] ? '' : '≈') + (bpm[0] * deck.rate).toFixed(1) + ' BPM' + (shift ? ' (' + (shift > 0 ? '+' : '') + shift + '%)' : '');
        }
        info.textContent = text;
        playKey.textContent = deck.source ? '❚❚' : '▶';
        playKey.setAttribute('aria-label', name + ': ' + (deck.source ? t.stop : t.play));
        syncKey.classList.toggle('is-on', deck.sync); syncKey.setAttribute('aria-pressed', deck.sync ? 'true' : 'false');
        barKeys.forEach(function (b, i) {
          var on = !!deck.loop && deck.loop.bars === BARS[i];
          b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        playKey.disabled = syncKey.disabled = !deck.buffer;
        barKeys.forEach(function (b) { b.disabled = !deck.buffer; });
        box.classList.toggle('is-playing', !!deck.source);
      };
      return deck;
    }

    function draw() { decks.forEach(function (d) { d.draw(); }); }

    // where the deck is in its track, in seconds
    function position(deck) {
      if (!deck.source) return deck.pos;
      var p = deck.pos + Math.max(0, ctx.currentTime - deck.at) * deck.rate, loop = deck.loop;
      if (loop && p >= loop.end) p = loop.start + wrap(p - loop.start, loop.end - loop.start);
      return Math.min(p, deck.buffer.duration);
    }
    function level(deck) {
      var n = deck.nodes;
      if (!n) return;
      EQ.forEach(function (band) { n[band[0]].gain.value = deck.eq[band[0]]; });
      // equal power across the crossfader
      var side = deck.name === 'A' ? Math.cos(cross * Math.PI / 2) : Math.sin(cross * Math.PI / 2);
      n.out.gain.value = deck.volume * side;
    }
    function build(deck) {
      if (deck.nodes) return;
      var n = { out: ctx.createGain() }, previous = null;
      EQ.forEach(function (band) {
        var f = ctx.createBiquadFilter(); f.type = band[1]; f.frequency.value = band[2];
        n[band[0]] = f;
        if (previous) previous.connect(f);
        previous = f;
      });
      previous.connect(n.out); n.out.connect(ctx.destination);
      deck.nodes = n;
      level(deck);
    }

    function start(deck) {
      build(deck);
      var source = ctx.createBufferSource();
      source.buffer = deck.buffer;
      source.playbackRate.value = deck.rate;
      if (deck.loop) { source.loop = true; source.loopStart = deck.loop.start; source.loopEnd = deck.loop.end; }
      source.connect(deck.nodes.hi);
      source.onended = function () {
        if (deck.source !== source) return;
        deck.source = null; deck.pos = 0; draw();
      };
      deck.at = ctx.currentTime;
      deck.source = source;
      source.start(deck.at, deck.pos);
    }
    function halt(deck) {
      var source = deck.source;
      if (!source) return;
      deck.source = null;
      source.onended = null;
      try { source.stop(); } catch (e) { /* not started */ }
      source.disconnect();
    }
    function pause(deck) { deck.pos = position(deck); halt(deck); }
    function play(deck) {
      if (!deck.buffer) return;
      // the player would otherwise sound over the decks
      if (host.current().playing) host.takeOver();
      if (deck.sync) align(deck);
      start(deck);
    }

    // match the other deck's tempo, and its beat if it is running
    function align(deck) {
      var master = deck.other;
      if (!master.track || !master.buffer) return;
      var mine = tempo(deck.track.id), theirs = tempo(master.track.id);
      var rate = theirs[0] * master.rate / mine[0];
      while (rate > 1.5) rate /= 2;
      while (rate < 0.67) rate *= 2;
      var at = position(deck), running = !!deck.source;
      var beat = 60 / mine[0];
      if (master.source) {
        var phase = wrap((position(master) - theirs[1]) / (60 / theirs[0]), 1);
        var to = mine[1] + (Math.round((at - mine[1]) / beat - phase) + phase) * beat;
        if (to < 0) to += beat;
        if (deck.loop && to >= deck.loop.end) to -= deck.loop.end - deck.loop.start;
        at = Math.max(0, Math.min(to, deck.buffer.duration - 0.05));
      }
      halt(deck);
      deck.rate = rate; deck.pos = at;
      if (running) start(deck);
    }
    function toggleSync(deck) {
      if (deck.sync) { deck.sync = false; return; }
      deck.sync = true; deck.other.sync = false;
      if (deck.buffer) align(deck);
    }

    function setLoop(deck, bars) {
      if (!deck.buffer) return;
      var at = position(deck), running = !!deck.source, loop = null;
      // pressing the lit length again lets the track run on
      if (!deck.loop || deck.loop.bars !== bars) {
        var info = tempo(deck.track.id), beat = 60 / info[0], length = bars * 4 * beat;
        var last = Math.floor((deck.buffer.duration - length - info[1]) / beat);
        var from = deck.loop ? deck.loop.start : info[1] + Math.floor((at - info[1]) / beat + 0.25) * beat;
        from = Math.max(info[1], Math.min(from, info[1] + last * beat));
        loop = { bars: bars, start: from, end: from + length };
        if (at >= loop.end || at < loop.start) at = loop.start;
      }
      halt(deck);
      deck.loop = loop; deck.pos = at;
      if (running) start(deck);
    }

    function load(deck) {
      var now = host.current(), track = now.track;
      wake();
      if (!track || !track.a || !tempo(track.id)) { deck.message = t.no; draw(); return; }
      var request = ++deck.request;
      halt(deck);
      deck.track = track; deck.buffer = null; deck.loop = null; deck.pos = 0; deck.rate = 1; deck.message = ''; deck.loading = true;
      draw(); host.changed();
      fetchBuffer(track.id).then(function (buffer) {
        if (dead || request !== deck.request) return;
        deck.loading = false; deck.buffer = buffer;
        // a track already sounding in the player carries straight on in the deck
        var here = host.current(), carry = here.playing && here.track.id === track.id;
        if (carry) deck.pos = Math.min(here.time, buffer.duration - 0.05);
        if (deck.sync) align(deck);
        if (carry) play(deck);
        draw();
      }).catch(function () {
        if (request !== deck.request) return;
        deck.loading = false; deck.track = null; deck.message = t.no; draw(); host.changed();
      });
    }

    function destroy() {
      dead = true;
      decks.forEach(halt);
      if (ctx) ctx.close();
    }

    draw();
    return {
      el: root,
      destroy: destroy,
      busy: function () { return decks.some(function (d) { return !!d.source; }); },
      // which deck letters hold this track
      decksOf: function (id) { return decks.filter(function (d) { return d.track && d.track.id === id; }).map(function (d) { return d.name; }).join(''); }
    };
  }

  window.alerydeMixer = { create: create };
})();
