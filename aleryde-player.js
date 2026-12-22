// One player for every ALERYDE production. The tracks come from the artist's
// own YouTube channel (aleryde-tracks.js); nothing is requested from YouTube
// until the visitor presses play, and the embed uses the no-cookie host.
(function () {
  var TEXT = {
    it: {
      all: 'Tutto', A: 'ALERYDE', R: 'Remix', S: 'Soulectrique', H: 'Sound Heritage', D: 'DJ set',
      start: 'Avvia il player', preview: 'Anteprima nuova uscita', full: 'Versione completa in alta qualità su YouTube', pp: 'Play / pausa', seek: 'Posizione nel brano', pick: 'Scegli un brano', prev: 'Brano precedente', next: 'Brano successivo',
      count: function (n) { return n + (n === 1 ? ' brano' : ' brani'); },
      mic: 'Reagisci al suono (microfono)', micOn: 'Microfono attivo', micDenied: 'Microfono non disponibile', also: 'Ascolta anche su', filters: 'Filtra per tipo', list: 'Elenco dei brani'
    },
    en: {
      all: 'All', A: 'ALERYDE', R: 'Remixes', S: 'Soulectrique', H: 'Sound Heritage', D: 'DJ sets',
      start: 'Start the player', preview: 'New release preview', full: 'Full high-quality version on YouTube', pp: 'Play / pause', seek: 'Position in the track', pick: 'Pick a track', prev: 'Previous track', next: 'Next track',
      count: function (n) { return n + (n === 1 ? ' track' : ' tracks'); },
      mic: 'React to sound (microphone)', micOn: 'Microphone on', micDenied: 'Microphone unavailable', also: 'Also listen on', filters: 'Filter by type', list: 'Track list'
    }
  };
  var LINKS = [
    ['YouTube', 'https://www.youtube.com/@aleryde'],
    ['SoundCloud', 'https://soundcloud.com/aleryde'],
    ['Apple Music', 'https://music.apple.com/us/artist/aleryde/260335449'],
    ['Spotify', 'https://open.spotify.com/artist/5EAT1o36u4WGnNex1PdL06'],
    ['Deezer', 'https://www.deezer.com/en/artist/6869641'],
    ['Mixcloud', 'https://www.mixcloud.com/aleryde1/']
  ];
  var PREVIEW_URL = ''; // private link to the upcoming release: the card stays hidden until set
  var state = null;
  var apiPromise = null;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function loadApi() {
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve, reject) {
      if (window.YT && window.YT.Player) { resolve(window.YT); return; }
      var previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () { if (previous) previous(); resolve(window.YT); };
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = function () { apiPromise = null; reject(new Error('YouTube API unavailable')); };
      document.head.appendChild(s);
    });
    return apiPromise;
  }

  var ORDER = [['A', 'Original track'], ['R', 'Remixes'], ['H', 'collaboration']];
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
  var PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>';
  var PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14M19 5l-9 7 9 7z"/></svg>';
  var NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 5v14M5 5l9 7-9 7z"/></svg>';

  function button(cls, label, icon) {
    var b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = icon;
    return b;
  }

  function mount(root, lang) {
    unmount();
    var t = TEXT[lang] || TEXT.it;
    var all = window.ALERYDE_TRACKS || [];
    // one queue, in the order the groups are shown
    var queue = [];
    ORDER.forEach(function (g) { all.forEach(function (x) { if (x.g === g[0]) queue.push(x); }); });
    var s = state = { player: null, started: false, index: 0, cards: [] };
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var audio = new Audio(); audio.preload = 'none'; s.audio = audio;

    var wrap = el('div', 'ap');
    var stage = el('div', 'ap-stage');
    var cvs = el('canvas', 'ap-viz'); cvs.setAttribute('aria-hidden', 'true');
    var slot = el('div', 'ap-slot');
    stage.appendChild(cvs); stage.appendChild(slot);
    s.viz = window.alerydeViz ? window.alerydeViz.create(cvs, reduced) : null;
    if (s.viz) s.viz.start();

    var seek = el('input', 'ap-seek'); seek.type = 'range'; seek.min = '0'; seek.max = '1000'; seek.value = '0'; seek.setAttribute('aria-label', t.seek);
    var nowTitle = el('div', 'ap-now-title', '');
    var bar = el('div', 'ap-bar');
    var prev = button('ap-step', t.prev, PREV), pp = button('ap-step ap-pp', t.pp, PLAY), next = button('ap-step', t.next, NEXT);
    bar.appendChild(prev); bar.appendChild(pp); bar.appendChild(next);

    var groups = el('div', 'ap-groups');
    ORDER.forEach(function (g) {
      var inGroup = queue.filter(function (x) { return x.g === g[0]; });
      if (!inGroup.length) return;
      var section = el('section', 'ap-group');
      section.appendChild(el('h3', 'ap-head', g[1]));
      var grid = el('ol', 'ap-pads');
      inGroup.forEach(function (track) {
        var i = queue.indexOf(track);
        var li = el('li');
        var b = el('button', 'ap-card'); b.type = 'button';
        b.title = track.y ? track.t + ' · ' + track.y : track.t;
        b.appendChild(el('span', 'ap-card-title', track.t));
        b.addEventListener('click', function () { select(i, true); });
        li.appendChild(b); grid.appendChild(li);
        s.cards[i] = b;
      });
      section.appendChild(grid); groups.appendChild(section);
    });

    var work = el('div', 'ap-work');
    work.appendChild(groups);
    if (window.alerydeMixer) {
      s.mixer = window.alerydeMixer.create(lang, {
        current: function () {
          var track = queue[s.index];
          return { track: track, time: audio.currentTime, playing: !audio.paused && !!track && s.loadedId === track.id };
        },
        takeOver: function () { audio.pause(); },
        changed: function () { markDecks(); }
      });
      work.appendChild(s.mixer.el);
    }

    var also = el('div', 'ap-also');
    if (PREVIEW_URL) {
      var soon = el('a', 'ap-link', t.preview); soon.href = PREVIEW_URL; soon.target = '_blank'; soon.rel = 'noopener noreferrer';
      also.appendChild(soon);
    }
    LINKS.forEach(function (l) {
      var a = el('a', 'ap-link', l[0]); a.href = l[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      also.appendChild(a);
    });

    [stage, nowTitle, seek, bar, work, also].forEach(function (n) { wrap.appendChild(n); });
    root.appendChild(wrap);

    // each pad shows the deck it is loaded on
    function markDecks() {
      s.cards.forEach(function (b, i) {
        var on = s.mixer.decksOf(queue[i].id);
        if (on) b.setAttribute('data-deck', on); else b.removeAttribute('data-deck');
      });
    }
    function setPlaying(on) {
      if (s.viz) s.viz.setPlaying(on);
      pp.innerHTML = on ? PAUSE : PLAY;
    }
    function progress(p) {
      seek.value = String(Math.round(p * 1000));
      if (s.viz) s.viz.setProgress(p);
    }

    function paint() {
      var track = queue[s.index];
      s.cards.forEach(function (b, i) {
        var on = i === s.index;
        b.classList.toggle('is-on', on);
        if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      nowTitle.textContent = track ? track.t + (track.y ? ' · ' + track.y : '') : '';
    }

    function stopAudio() {
      audio.pause();
      stage.classList.remove('is-audio'); seek.disabled = true;
      if (s.viz) s.viz.useElement(audio, false);
    }
    function playAudio(track) {
      stage.classList.add('is-audio'); seek.disabled = false;
      try { if (s.player && s.player.pauseVideo) s.player.pauseVideo(); } catch (e) { /* player not ready */ }
      audio.src = 'audio/' + track.id + '.mp3';
      if (s.viz) { s.viz.useElement(audio, true); s.viz.resume(); }
      audio.play().catch(function () { setPlaying(false); });
    }

    function play(track) {
      s.loadedId = track.id;
      if (s.viz) s.viz.setTrack(track.id);
      progress(0);
      if (track.a) { playAudio(track); return Promise.resolve(); }
      stopAudio(); setPlaying(false);
      stage.classList.add('is-video');
      return loadApi().then(function (YT) {
        if (!state || state !== s) return;
        if (s.player) { s.player.loadVideoById(track.id); return; }
        var holder = el('div'); slot.textContent = ''; slot.appendChild(holder);
        s.player = new YT.Player(holder, {
          host: 'https://www.youtube-nocookie.com',
          videoId: track.id,
          width: '100%', height: '100%',
          playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
          events: {
            onStateChange: function (e) {
              setPlaying(e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING);
              if (e.data === YT.PlayerState.ENDED) step(1);
            }
          }
        });
      }).catch(function () {
        var a = el('a', 'ap-fallback', 'YouTube'); a.href = 'https://www.youtube.com/watch?v=' + track.id; a.target = '_blank'; a.rel = 'noopener noreferrer';
        slot.textContent = ''; slot.appendChild(a);
      });
    }

    function select(i, userAction) {
      if (!queue.length) return;
      s.index = (i + queue.length) % queue.length;
      paint();
      // while a deck is playing, a pad only picks the track, ready for Load
      if (userAction && s.mixer && s.mixer.busy() && audio.paused) return;
      if (userAction || s.started) { s.started = true; stage.classList.remove('is-video'); play(queue[s.index]); }
    }
    function step(d) { select(s.index + d, false); }

    function toggle() {
      var track = queue[s.index];
      if (!track) return;
      if (!s.started || s.loadedId !== track.id) { s.started = true; stage.classList.remove('is-video'); play(track); return; }
      if (track.a) { if (audio.paused) audio.play().catch(function () {}); else audio.pause(); return; }
      try { if (s.player.getPlayerState() === 1) s.player.pauseVideo(); else s.player.playVideo(); } catch (e) { /* player not ready */ }
    }

    audio.addEventListener('playing', function () { setPlaying(true); });
    audio.addEventListener('pause', function () { setPlaying(false); });
    audio.addEventListener('ended', function () { step(1); });
    audio.addEventListener('timeupdate', function () { if (audio.duration) progress(audio.currentTime / audio.duration); });
    audio.addEventListener('error', function () {
      var track = queue[s.index];
      if (track && track.a) { track.a = 0; play(track); }
    });
    function seekTo(p) { if (audio.duration) { audio.currentTime = audio.duration * Math.min(p, 0.999); progress(p); } }
    seek.disabled = true;
    seek.addEventListener('input', function () { seekTo(seek.value / 1000); });

    // the ring seeks (click or drag); anywhere else on the core plays or pauses
    var dragging = false, onRingPress = false;
    function onRing(e) { return s.viz && stage.classList.contains('is-audio') ? s.viz.ringAt(e.clientX, e.clientY) : null; }
    cvs.addEventListener('pointerdown', function (e) {
      var p = onRing(e);
      onRingPress = p !== null;
      if (onRingPress) { dragging = true; cvs.setPointerCapture(e.pointerId); seekTo(p); }
    });
    // a click, not a press: swiping the page over the core must not start the music
    cvs.addEventListener('click', function () { if (!onRingPress) toggle(); });
    // a finger on the ring drags the position instead of scrolling the page
    cvs.addEventListener('touchstart', function (e) { if (onRing(e.touches[0]) !== null) e.preventDefault(); }, { passive: false });
    cvs.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var box = cvs.getBoundingClientRect();
      var x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
      seekTo(((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2) + 1) % 1);
    });
    cvs.addEventListener('pointerup', function () { dragging = false; });
    cvs.addEventListener('pointercancel', function () { dragging = false; });

    pp.addEventListener('click', toggle);
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });

    paint();
  }

  function unmount() {
    if (!state) return;
    if (state.audio) { state.audio.pause(); state.audio.removeAttribute('src'); }
    if (state.viz) state.viz.destroy();
    if (state.mixer) state.mixer.destroy();
    try { if (state.player && state.player.destroy) state.player.destroy(); } catch (e) { /* the frame is already gone */ }
    state = null;
  }

  window.alerydePlayer = { mount: mount, unmount: unmount };
})();
