// Two decks, A and B, laid out like a DJ console: load the selected track,
// play, sync to the master tempo, nudge the tempo by hand, jump to the start or
// the end, loop 4/8/16 bars or the whole track, volume,
// three-band EQ, a crossfader and an auto mix of the Club Intruder set.
// Tempo comes from aleryde-bpm.js; bars are counted in 4/4.
(function () {
  var TEXT = {
    it: { slower: 'Rallenta finché tieni premuto', faster: 'Accelera finché tieni premuto', first: 'Torna all’inizio', last: 'Vai alla fine', title: 'Crea la tua sequenza', auto: 'Auto Mix', master: 'Master BPM', down: 'Master più lento', up: 'Master più veloce', all: 'Loop di tutta la traccia', load: 'Load', sync: 'Sync', empty: 'scegli un pad, poi Load', loading: 'carico…', no: 'brano non disponibile per il mixer', play: 'Play', stop: 'Pausa', bars: ' battute in loop', vol: 'Volume', x: 'Crossfader', hi: 'Alti', mid: 'Medi', low: 'Bassi' },
    en: { slower: 'Slow down while held', faster: 'Speed up while held', first: 'Back to the start', last: 'Jump to the end', title: 'Make your sequence', auto: 'Auto Mix', master: 'Master BPM', down: 'Master tempo down', up: 'Master tempo up', all: 'Loop the whole track', load: 'Load', sync: 'Sync', empty: 'pick a pad, then Load', loading: 'loading…', no: 'track not available in the mixer', play: 'Play', stop: 'Pause', bars: '-bar loop', vol: 'Volume', x: 'Crossfader', hi: 'High', mid: 'Mid', low: 'Low' }
  };
  var BARS = [4, 8, 16, 0]; // 0 loops the whole track
  var MIX_BARS = 8;         // length of an auto mix transition
  // tempo nudge, like a finger on the platter: it starts light, grows while the
  // key is held, and lets go of the tempo as soon as the key is released
  var BEND = { from: 0.02, to: 0.06, over: 2 };
  var TAIL_BARS = 8;        // "to the end" leaves this much music still to play
  var ICONS = {
    first: 'M5 5h2.500v14H5zM19 5v14L8.500 12z',
    slower: 'M12 5v14L2.500 12zM21.500 5v14L12 12z',
    faster: 'M12 5v14l9.500-7zM2.500 5v14L12 12z',
    last: 'M16.500 5H19v14h-2.500zM5 5v14l10.500-7z'
  };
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
  function iconKey(name, label) {
    var b = button('mx-key mx-move', '', label);
    b.title = label;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + ICONS[name] + '"/></svg>';
    return b;
  }
  function tempo(id) { return (window.ALERYDE_BPM || {})[id]; }
  function wrap(value, size) { return ((value % size) + size) % size; }

  // host.current() -> {track, time, playing}; host.takeOver(); host.changed(); host.club() -> tracks
  function create(lang, host) {
    var t = TEXT[lang] || TEXT.it;
    var ctx = null, buffers = {}, dead = false, cross = 0.5;
    var master = 122, masterSet = false, auto = null;
    var root = el('section', 'mx');
    var head = el('div', 'mx-top');
    var mobile = function () { return window.matchMedia('(max-width:55.99rem)').matches; };
    var cta = button('mx-cta', t.title);
    cta.setAttribute('aria-expanded', 'false');
    cta.addEventListener('click', function () {
      if (!mobile()) return; // desktop: the mixer already sits open in its own sidebar column
      var open = root.classList.toggle('is-full');
      cta.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('mx-lock', open);
      if (open) { fillTray(); root.scrollTop = 0; }
    });
    root.appendChild(cta);
    // mobile only: a compact, single-scroll strip of loadable tracks, so picking
    // one for a deck does not need leaving the full-screen mixer
    var tray = el('div', 'mx-tray');
    function fillTray() {
      tray.textContent = '';
      (host.club() || []).forEach(function (track) {
        var chip = button('mx-chip', track.t);
        chip.addEventListener('click', function () {
          host.selectForLoad(track);
          tray.querySelectorAll('.mx-chip').forEach(function (c) { c.classList.remove('is-on'); });
          chip.classList.add('is-on');
        });
        tray.appendChild(chip);
      });
    }
    root.appendChild(tray);
    var autoKey = button('mx-key mx-auto', t.auto);
    autoKey.setAttribute('aria-pressed', 'false');
    autoKey.addEventListener('click', function () { wake(); if (auto) stopAuto(); else startAuto(); draw(); });
    head.appendChild(autoKey);
    var eqToggle = button('mx-key mx-eqbtn', 'EQ');
    eqToggle.setAttribute('aria-pressed', 'false');
    eqToggle.addEventListener('click', function () {
      var on = root.classList.toggle('show-eq');
      eqToggle.classList.toggle('is-on', on); eqToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    head.appendChild(eqToggle);
    root.appendChild(head);
    var tempoRow = el('div', 'mx-master');
    var less = button('mx-key', '−', t.down), more = button('mx-key', '+', t.up);
    var clock = slider('mx-range', t.master, 70, 150, master);
    clock.step = '0.1';
    var readout = el('output', 'mx-bpm', master.toFixed(1));
    less.addEventListener('click', function () { setMaster(master - 1, true); });
    more.addEventListener('click', function () { setMaster(master + 1, true); });
    clock.addEventListener('input', function () { setMaster(Number(clock.value), true); });
    [el('span', 'mx-label', t.master), less, clock, more, readout].forEach(function (n) { tempoRow.appendChild(n); });
    head.insertBefore(tempoRow, eqToggle);
    var row = el('div', 'mx-decks');
    root.appendChild(row);

    var decks = ['A', 'B'].map(makeDeck);
    decks[0].other = decks[1]; decks[1].other = decks[0];

    var fader = el('div', 'mx-cross');
    var x = slider('mx-range', t.x, 0, 1, 0.5);
    x.addEventListener('input', function () { stopAuto(); setCross(Number(x.value)); });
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
      var deck = { name: name, track: null, buffer: null, source: null, loop: null, rate: 1, bend: 0, bending: null, held: null, sync: false, pos: 0, at: 0, volume: 0.9, eq: { hi: 0, mid: 0, low: 0 }, nodes: null, request: 0, loading: false, message: '' };
      var box = el('div', 'mx-deck');
      var title = el('div', 'mx-title'), kind = el('div', 'mx-kind'), info = el('div', 'mx-info');
      var top = el('div', 'mx-head');
      top.appendChild(el('span', 'mx-name', name)); top.appendChild(title);
      var keys = el('div', 'mx-keys'), loops = el('div', 'mx-keys');
      var loadKey = button('mx-key', t.load, name + ': ' + t.load), playKey = button('mx-key', '▶', name + ': ' + t.play), syncKey = button('mx-key', t.sync, name + ': ' + t.sync);
      loadKey.addEventListener('click', function () { stopAuto(); load(deck); });
      playKey.addEventListener('click', function () {
        wake(); stopAuto();
        if (deck.source) pause(deck); else play(deck);
        draw();
      });
      syncKey.addEventListener('click', function () { wake(); toggleSync(deck); draw(); });
      [loadKey, playKey, syncKey].forEach(function (b) { keys.appendChild(b); });
      var moves = el('div', 'mx-keys');
      var firstKey = iconKey('first', name + ': ' + t.first), slowKey = iconKey('slower', name + ': ' + t.slower);
      var fastKey = iconKey('faster', name + ': ' + t.faster), lastKey = iconKey('last', name + ': ' + t.last);
      firstKey.addEventListener('click', function () { stopAuto(); jump(deck, -1); draw(); });
      lastKey.addEventListener('click', function () { stopAuto(); jump(deck, 1); draw(); });
      hold(slowKey, deck, -1); hold(fastKey, deck, 1);
      [firstKey, slowKey, fastKey, lastKey].forEach(function (b) { moves.appendChild(b); });
      var barKeys = BARS.map(function (n) {
        var b = button('mx-key', n ? String(n) : '∞', name + ': ' + (n ? n + t.bars : t.all));
        b.addEventListener('click', function () { stopAuto(); setLoop(deck, n); draw(); });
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
      [top, kind, info, keys, moves, loops, eq, volume].forEach(function (n) { box.appendChild(n); });
      row.appendChild(box);

      deck.draw = function () {
        var track = deck.track;
        title.textContent = track ? track.t : '—';
        kind.textContent = track && track.k ? '(' + track.k + ')' : '';
        var text = deck.message || (deck.loading ? t.loading : '');
        if (!text && !track) text = t.empty;
        var bpm = track && tempo(track.id);
        if (!text && !bpm) text = '— BPM';
        if (!text) {
          var shift = Math.round((speed(deck) - 1) * 1000) / 10;
          text = (bpm[2] ? '' : '≈') + (bpm[0] * speed(deck)).toFixed(1) + ' BPM' + (shift ? ' (' + (shift > 0 ? '+' : '') + shift + '%)' : '');
        }
        info.textContent = text;
        playKey.textContent = deck.source ? '❚❚' : '▶';
        playKey.setAttribute('aria-label', name + ': ' + (deck.source ? t.stop : t.play));
        syncKey.classList.toggle('is-on', deck.sync); syncKey.setAttribute('aria-pressed', deck.sync ? 'true' : 'false');
        barKeys.forEach(function (b, i) {
          var on = !!deck.loop && deck.loop.bars === BARS[i];
          b.disabled = !deck.buffer || (!on && !fits(deck, BARS[i]));
          b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        playKey.disabled = firstKey.disabled = lastKey.disabled = !deck.buffer;
        slowKey.disabled = fastKey.disabled = !deck.source; // a stopped platter has no tempo to push
        if (!deck.bending) [slowKey, fastKey].forEach(function (b) { b.classList.remove('is-on'); });
        syncKey.disabled = !deck.buffer || !bpm;
        box.classList.toggle('is-playing', !!deck.source);
      };
      return deck;
    }

    function draw() {
      decks.forEach(function (d) { d.draw(); });
      // on a phone the mixer stays in view only once it is in use
      root.classList.toggle('is-live', decks.some(function (d) { return !!d.track; }));
      readout.textContent = master.toFixed(1);
      clock.value = master;
      autoKey.classList.toggle('is-on', !!auto); autoKey.setAttribute('aria-pressed', auto ? 'true' : 'false');
    }

    // the speed actually heard: the deck's own rate plus any nudge in progress
    function speed(deck) { return deck.rate * (1 + deck.bend); }
    // where the deck is in its track, in seconds
    function position(deck) {
      if (!deck.source) return deck.pos;
      var p = deck.pos + Math.max(0, ctx.currentTime - deck.at) * speed(deck), loop = deck.loop;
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

    function start(deck, when) {
      build(deck);
      var source = ctx.createBufferSource();
      source.buffer = deck.buffer;
      source.playbackRate.value = speed(deck);
      if (deck.loop) { source.loop = true; source.loopStart = deck.loop.start; source.loopEnd = deck.loop.end; }
      source.connect(deck.nodes.hi);
      source.onended = function () {
        if (deck.source !== source) return;
        deck.source = null; deck.pos = 0; draw();
      };
      deck.at = Math.max(when || 0, ctx.currentTime);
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
      if (deck.sync) align(deck); else follow(deck);
      start(deck);
    }

    // a synced deck plays at the master tempo, halved or doubled when that is closer
    function rateFor(id) {
      var rate = master / tempo(id)[0];
      while (rate > 1.5) rate /= 2;
      while (rate < 0.67) rate *= 2;
      return rate;
    }
    // change speed without restarting the sound
    function setRate(deck, rate, bend) {
      if (deck.source) { deck.pos = position(deck); deck.at = ctx.currentTime; }
      deck.rate = rate;
      if (bend !== undefined) deck.bend = bend;
      if (deck.source) deck.source.playbackRate.value = speed(deck);
    }
    function nudge(deck, way) {
      release(deck);
      if (!deck.source) return;
      var since = ctx.currentTime;
      var push = function () {
        if (!deck.source) { release(deck); return; } // the track ran out under the finger
        var grown = Math.min(1, (ctx.currentTime - since) / BEND.over);
        setRate(deck, deck.rate, way * (BEND.from + (BEND.to - BEND.from) * grown));
        deck.draw();
      };
      deck.bending = setInterval(push, 50);
      push();
    }
    function release(deck) {
      if (!deck.bending) return;
      clearInterval(deck.bending); deck.bending = null;
      setRate(deck, deck.rate, 0);
      deck.draw();
    }
    // active only while the key is down, by finger, mouse or keyboard
    function hold(key, deck, way) {
      var down = function () { wake(); stopAuto(); nudge(deck, way); deck.held = key; key.classList.toggle('is-on', !!deck.bending); };
      // only the key that is down may let go: pressing one key blurs the other,
      // and that late blur must not cut the new nudge
      var up = function () { key.classList.remove('is-on'); if (deck.held === key) { deck.held = null; release(deck); } };
      key.classList.add('mx-hold');
      key.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        try { key.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
        down();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(function (type) { key.addEventListener(type, up); });
      key.addEventListener('keydown', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) down();
      });
      key.addEventListener('keyup', up);
      key.addEventListener('contextmenu', function (e) { e.preventDefault(); }); // long press on a phone
    }
    // all the way back, or on to the last bars. Next to a running deck it moves
    // by whole beats, so the two stay in time.
    function jump(deck, way) {
      if (!deck.buffer) return;
      var at = position(deck), running = !!deck.source, beat = grid(deck).beat, to = 0;
      if (way > 0) {
        to = deck.buffer.duration - Math.min(TAIL_BARS * 4 * beat, deck.buffer.duration / 2);
        if (at >= to) return; // already there
      }
      if (running && deck.other.source) to = at + Math.ceil((to - at) / beat - 1e-6) * beat;
      halt(deck);
      if (deck.loop && deck.loop.bars) deck.loop = null; // a bar loop would hold it back
      deck.pos = Math.max(0, Math.min(to, deck.buffer.duration - 0.05));
      if (running) start(deck);
    }
    function setMaster(value, byHand) {
      master = Math.min(150, Math.max(70, Math.round(value * 10) / 10));
      if (byHand) masterSet = true;
      decks.forEach(function (d) { if (d.sync && d.track && tempo(d.track.id)) setRate(d, rateFor(d.track.id)); });
      draw();
    }
    // until somebody moves it, the master follows the deck that leads
    function follow(deck) {
      var info = deck.track && tempo(deck.track.id);
      if (info && !masterSet && !deck.other.source) setMaster(info[0] * deck.rate, false);
    }
    // put a synced deck at master tempo and, if the other one is running, on its beat
    function align(deck) {
      var mine = tempo(deck.track.id), lead = deck.other;
      if (!mine) return;
      var rate = rateFor(deck.track.id), theirs = lead.source && tempo(lead.track.id);
      var at = position(deck), running = !!deck.source, beat = 60 / mine[0];
      if (theirs) {
        var phase = wrap((position(lead) - theirs[1]) / (60 / theirs[0]), 1);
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
      deck.sync = true;
      var lead = deck.other, info = lead.track && tempo(lead.track.id);
      if (!masterSet && info && lead.source) setMaster(info[0] * lead.rate, false);
      if (deck.buffer) align(deck);
    }

    // samples without a tempo of their own are cut in bars of the master tempo
    function grid(deck) {
      var info = tempo(deck.track.id);
      return info ? { beat: 60 / info[0], first: info[1], timed: true } : { beat: 60 / master, first: 0, timed: false };
    }
    function fits(deck, bars) {
      if (!deck.buffer) return false;
      if (!bars) return true;
      var g = grid(deck);
      return g.first + bars * 4 * g.beat <= deck.buffer.duration;
    }
    function setLoop(deck, bars) {
      if (!deck.buffer) return;
      var at = position(deck), running = !!deck.source, loop = null;
      // pressing the lit key again lets the track run on
      if (!deck.loop || deck.loop.bars !== bars) {
        if (!bars) loop = { bars: 0, start: 0, end: deck.buffer.duration };
        else if (fits(deck, bars)) {
          var g = grid(deck), length = bars * 4 * g.beat, from;
          if (deck.loop && deck.loop.bars) from = deck.loop.start;
          else from = g.timed ? g.first + Math.floor((at - g.first) / g.beat + 0.25) * g.beat : at;
          var last = deck.buffer.duration - length;
          if (from > last) from = g.timed ? g.first + Math.floor((last - g.first) / g.beat) * g.beat : last;
          from = Math.max(g.first, from);
          loop = { bars: bars, start: from, end: from + length };
          if (at >= loop.end || at < loop.start) at = loop.start;
        } else return;
      }
      halt(deck);
      deck.loop = loop; deck.pos = at;
      if (running) start(deck);
    }

    function setCross(value) {
      cross = Math.min(1, Math.max(0, value));
      x.value = cross;
      decks.forEach(level);
    }

    // auto mix: Club Intruder tracks in random order, each one brought in on a
    // bar of the one before and faded across over MIX_BARS
    function pick() {
      var pool = host.club().filter(function (track) { return tempo(track.id); });
      var fresh = pool.filter(function (track) {
        return auto.done.indexOf(track.id) < 0 && !decks.some(function (d) { return d.track && d.track.id === track.id; });
      });
      if (!fresh.length) { auto.done = []; fresh = pool; }
      var track = fresh[Math.floor(Math.random() * fresh.length)];
      if (track) auto.done.push(track.id);
      return track;
    }
    function startAuto() {
      var lead = decks.filter(function (d) { return d.source && tempo(d.track.id); })[0];
      auto = { done: [], lead: lead || decks[0], fade: null, ready: false, timer: 0 };
      var run = auto;
      decks.forEach(function (d) { if (d.loop) setLoop(d, d.loop.bars); });
      if (lead) {
        if (!masterSet) setMaster(tempo(lead.track.id)[0] * lead.rate, false);
        lead.sync = true; align(lead);
        halt(lead.other);
        setCross(lead.name === 'A' ? 0 : 1);
        run.done.push(lead.track.id);
        cue(run);
      } else {
        halt(decks[1]); setCross(0);
        var first = pick();
        if (!first) { stopAuto(); return; }
        if (!masterSet) master = tempo(first.id)[0];
        put(decks[0], first, function () {
          if (auto !== run) return;
          play(decks[0]); draw(); cue(run);
        });
      }
      run.timer = setInterval(tick, 200);
    }
    function stopAuto() {
      if (!auto) return;
      clearInterval(auto.timer);
      // a track still waiting for its bar must not come in later
      var next = auto.fade && auto.lead.other;
      if (next && next.source && ctx.currentTime < next.at) halt(next);
      auto = null;
      draw();
    }
    function cue(run) {
      var next = run.lead.other, track = pick();
      run.ready = false;
      if (!track) { stopAuto(); return; }
      put(next, track, function () { if (auto === run) { run.ready = true; draw(); } });
    }
    function tick() {
      var lead = auto.lead, next = lead.other;
      if (auto.fade) {
        var done = Math.min(1, Math.max(0, (ctx.currentTime - auto.fade.from) / auto.fade.length));
        setCross(lead.name === 'A' ? done : 1 - done);
        if (done < 1) return;
        halt(lead);
        auto.lead = next; auto.fade = null;
        cue(auto);
        draw();
        return;
      }
      if (!auto.ready) return;
      var info = tempo(lead.track.id), bar = 240 / info[0];
      var at = position(lead), left = lead.buffer.duration - at;
      // start early enough to finish the fade before the preview runs out
      if (lead.source && left > (MIX_BARS + 2) * bar) return;
      next.sync = true;
      next.rate = rateFor(next.track.id);
      next.pos = tempo(next.track.id)[1];
      var wait = lead.source ? (info[1] + Math.ceil((at - info[1]) / bar) * bar - at) / lead.rate : 0;
      var from = ctx.currentTime + wait;
      start(next, from);
      auto.fade = { from: from, length: Math.max(1, Math.min(MIX_BARS * bar / lead.rate, left / lead.rate - wait - 0.5)) };
      draw();
    }

    function put(deck, track, then) {
      var request = ++deck.request;
      release(deck);
      halt(deck);
      deck.track = track; deck.buffer = null; deck.loop = null; deck.pos = 0; deck.rate = 1; deck.message = ''; deck.loading = true;
      draw(); host.changed();
      fetchBuffer(track.id).then(function (buffer) {
        if (dead || request !== deck.request) return;
        deck.loading = false; deck.buffer = buffer;
        then();
        draw();
      }).catch(function () {
        if (request !== deck.request) return;
        deck.loading = false; deck.track = null; deck.message = t.no; stopAuto(); draw(); host.changed();
      });
    }
    function load(deck) {
      var track = host.current().track;
      wake();
      if (!track || !track.a) { deck.message = t.no; draw(); return; }
      put(deck, track, function () {
        // a track already sounding in the player carries straight on in the deck
        var here = host.current(), carry = here.playing && here.track.id === track.id;
        if (carry) deck.pos = Math.min(here.time, deck.buffer.duration - 0.05);
        if (deck.sync) align(deck);
        if (carry) play(deck);
      });
    }

    function destroy() {
      dead = true;
      stopAuto();
      decks.forEach(release);
      decks.forEach(halt);
      if (ctx) ctx.close();
    }

    draw();
    return {
      el: root,
      destroy: destroy,
      busy: function () { return decks.some(function (d) { return !!d.source; }); },
      // so the main player can take over when it starts, same as the deck side already does
      stopAll: function () { decks.forEach(halt); draw(); },
      // which deck letters hold this track
      decksOf: function (id) { return decks.filter(function (d) { return d.track && d.track.id === id; }).map(function (d) { return d.name; }).join(''); }
    };
  }

  window.alerydeMixer = { create: create };
})();
