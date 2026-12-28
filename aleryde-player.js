// One player for every ALERYDE production. The tracks come from the artist's
// own YouTube channel (aleryde-tracks.js); nothing is requested from YouTube
// until the visitor presses play, and the embed uses the no-cookie host.
(function () {
  var TEXT = {
    it: {
      all: 'Tutto', A: 'ALERYDE', R: 'Remix', S: 'Soulectrique', H: 'Sound Heritage', D: 'DJ set',
      start: 'Avvia il player', preview: 'Anteprima nuova uscita', full: 'Versione completa in alta qualità su YouTube', pp: 'Play / pausa', seek: 'Posizione nel brano', pick: 'Scegli un brano', prev: 'Brano precedente', next: 'Brano successivo',
      count: function (n) { return n + (n === 1 ? ' brano' : ' brani'); },
      more: 'more', less: 'less', mic: 'Reagisci al suono (microfono)', micOn: 'Microfono attivo', micDenied: 'Microfono non disponibile', also: 'Ascolta anche su', filters: 'Filtra per tipo', list: 'Elenco dei brani',
      mixer: 'Crea la tua sequenza nel mixer'
    },
    en: {
      all: 'All', A: 'ALERYDE', R: 'Remixes', S: 'Soulectrique', H: 'Sound Heritage', D: 'DJ sets',
      start: 'Start the player', preview: 'New release preview', full: 'Full high-quality version on YouTube', pp: 'Play / pause', seek: 'Position in the track', pick: 'Pick a track', prev: 'Previous track', next: 'Next track',
      count: function (n) { return n + (n === 1 ? ' track' : ' tracks'); },
      more: 'more', less: 'less', mic: 'React to sound (microphone)', micOn: 'Microphone on', micDenied: 'Microphone unavailable', also: 'Also listen on', filters: 'Filter by type', list: 'Track list',
      mixer: 'Make your sequence in the mixer'
    }
  };
  var LINKS = [
    ['Instagram', 'https://www.instagram.com/aleryde/'],
    ['Facebook', 'https://www.facebook.com/aleryde'],
    ['YouTube', 'https://www.youtube.com/@aleryde'],
    ['SoundCloud', 'https://soundcloud.com/aleryde'],
    ['Apple Music', 'https://music.apple.com/us/artist/aleryde/260335449'],
    ['Spotify', 'https://open.spotify.com/artist/5EAT1o36u4WGnNex1PdL06'],
    ['Deezer', 'https://www.deezer.com/en/artist/6869641'],
    ['Mixcloud', 'https://www.mixcloud.com/aleryde1/']
  ];
  // simplified one-colour marks, drawn in the site's cyan (24×24)
  var LOGOS = {
    'Instagram': '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="6"/><circle cx="12" cy="12" r="4.6"/></g><circle cx="17.6" cy="6.4" r="1.5" fill="currentColor"/>',
    'Facebook': '<path fill="currentColor" d="M13.5 23v-9h3l.5-3.500h-3.500V8.3c0-1 .4-1.8 1.9-1.8H17V3.400c-.3 0-1.3-.2-2.500-.2-2.600 0-4.3 1.600-4.3 4.400v2.900H7.300V14h2.900v9z"/>',
    'YouTube': '<path fill="currentColor" d="M4.5 4.5h15A3.5 3.5 0 0 1 23 8v8a3.5 3.5 0 0 1-3.5 3.5h-15A3.5 3.5 0 0 1 1 16V8a3.5 3.5 0 0 1 3.500-3.500zM9.5 8.200v7.600l6.600-3.800z" fill-rule="evenodd"/>',
    'SoundCloud': '<path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d="M1.700 14v3M4.200 11.500V18M6.700 12V18M9.200 9V18"/><path fill="currentColor" d="M11 7.200c.8-.5 1.7-.7 2.600-.7 2.9 0 5.200 2.1 5.600 4.900.4-.2.900-.3 1.400-.3a3.450 3.450 0 0 1 0 6.900H11z"/>',
    'Apple Music': '<path fill="currentColor" fill-rule="evenodd" d="M6 1.500h12A4.500 4.500 0 0 1 22.500 6v12a4.500 4.500 0 0 1-4.500 4.500H6A4.500 4.500 0 0 1 1.500 18V6A4.500 4.500 0 0 1 6 1.500zM17 5.200 9.200 6.800v8.100a2.600 2.600 0 1 0 1.5 2.3v-7.100l4.8-1v4.3a2.600 2.600 0 1 0 1.500 2.300z"/>',
    'Spotify': '<circle cx="12" cy="12" r="11" fill="currentColor"/><path fill="none" stroke="var(--void)" stroke-linecap="round" stroke-width="2" d="M5.800 8.600c4.300-1.200 8.900-.8 12.400 1.300"/><path fill="none" stroke="var(--void)" stroke-linecap="round" stroke-width="1.700" d="M6.600 12.100c3.500-.9 7.200-.5 10.2 1.200"/><path fill="none" stroke="var(--void)" stroke-linecap="round" stroke-width="1.400" d="M7.300 15.300c2.8-.6 5.600-.3 8 1"/>',
    'Deezer': '<path fill="currentColor" d="M1 17h4.500v2.5H1zM6.800 17h4.500v2.5H6.8zM6.800 13.500h4.500V16H6.8zM12.700 17h4.500v2.5h-4.500zM12.700 13.500h4.500V16h-4.500zM12.700 10h4.500v2.5h-4.500zM18.500 17H23v2.5h-4.500zM18.500 13.500H23V16h-4.5zM18.500 10H23v2.5h-4.5zM18.500 6.500H23V9h-4.5z"/>',
    'Mixcloud': '<path fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" d="M13 17H5.500a3.800 3.800 0 0 1-.4-7.6 5.600 5.600 0 0 1 10.700.2A3.700 3.700 0 0 1 15.500 17M18.500 9.500c1.3 2.200 1.3 5 0 7.200M21.500 8c2 3.100 2 7 0 10.200"/>'
  };
  // the portals sit on the home page, just above the credit line
  function homeLinks() {
    var credit = document.querySelector('.credit');
    if (!credit) return;
    var nav = document.createElement('nav'); nav.className = 'socials'; nav.setAttribute('aria-label', 'ALERYDE online');
    LINKS.forEach(function (l) {
      if (!l[1]) return;
      var a = document.createElement('a'); a.href = l[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', l[0]); a.title = l[0];
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + LOGOS[l[0]] + '</svg>';
      nav.appendChild(a);
    });
    credit.parentNode.insertBefore(nav, credit);
  }
  homeLinks();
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
    var releases = window.ALERYDE_RELEASES || [];
    function belongs(x, r) {
      if (r.ids) return r.ids.indexOf(x.id) >= 0;
      if (r.prefix) return x.id.indexOf(r.prefix) === 0 && x.g === (r.samples ? 'E' : 'A');
      return x.c === r.code;
    }
    // one queue, in the order shown: releases, singles, then the samples
    var queue = [], releaseAt = [];
    function add(list, key) { list.forEach(function (x) { if (queue.indexOf(x) < 0) { releaseAt[queue.length] = key; queue.push(x); } }); }
    var mine = all.filter(function (x) { return x.g === 'A' || x.g === 'R' || x.g === 'H' || x.g === 'E'; });
    releases.forEach(function (r) { if (!r.samples) add(mine.filter(function (x) { return belongs(x, r); }), r.key); });
    var singles = mine.filter(function (x) { return x.g !== 'E' && queue.indexOf(x) < 0; });
    add(singles, '');
    releases.forEach(function (r) { if (r.samples) add(mine.filter(function (x) { return belongs(x, r); }), r.key); });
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

    // an early, visible way to the mixer -- without it, it is only found after
    // scrolling past every release cover, since it sits last in the DOM
    var mixerHint = button('ap-mixer-hint', t.mixer, '◇ ' + t.mixer);
    mixerHint.addEventListener('click', function () {
      if (!s.mixer) return;
      s.mixer.el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      var cta = s.mixer.el.querySelector('.mx-cta');
      if (cta && window.matchMedia('(max-width:55.99rem)').matches && cta.getAttribute('aria-expanded') !== 'true') cta.click();
    });

    var covers = {}, panels = {}, openKey = null;
    // only the first releases show until the visitor asks for all of them
    var FIRST_COVERS = 12, extra = {}, allShown = false, moreKey = null;
    function showAll(on) {
      allShown = on;
      Object.keys(extra).forEach(function (k) { extra[k].hidden = !on; });
      if (moreKey) { moreKey.textContent = on ? t.less : t.more; moreKey.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    }
    function pad(track, grid) {
      var i = queue.indexOf(track);
      var li = el('li');
      var b = el('button', 'ap-card'); b.type = 'button';
      b.title = track.k ? track.t + ' (' + track.k + ')' : track.t;
      b.appendChild(el('span', 'ap-card-title', track.t));
      if (track.k) b.appendChild(el('span', 'ap-kind', '(' + track.k + ')'));
      // a second press on the pad of the sounding track pauses it, a third resumes
      b.addEventListener('click', function () {
        var deckOnly = s.mixer && s.mixer.busy() && audio.paused;
        if (s.started && s.index === i && s.loadedId === track.id && !deckOnly) toggle(); else select(i, true);
      });
      li.appendChild(b); grid.appendChild(li);
      s.cards[i] = b;
    }
    // a cover opens the list of its tracks under its row
    function showRelease(key) {
      openKey = key;
      if (key && extra[key] && !allShown) showAll(true);
      Object.keys(panels).forEach(function (k) {
        panels[k].hidden = k !== key;
        covers[k].setAttribute('aria-expanded', k === key ? 'true' : 'false');
      });
    }
    function coverSet(title, list, featured, limit) {
      var section = el('section', 'ap-group');
      section.appendChild(el('h3', 'ap-head', title));
      var grid = el('ul', 'ap-covers' + (featured ? ' has-featured' : ''));
      var shown = 0;
      list.forEach(function (r) {
        var tracks = queue.filter(function (x, i) { return releaseAt[i] === r.key; });
        if (!tracks.length) return;
        var item = el('li', 'ap-cover-item');
        var key = el('button', 'ap-cover'); key.type = 'button'; key.title = r.title;
        key.setAttribute('aria-label', r.title);
        var img = el('img'); img.src = 'covers/' + r.key + '.jpg'; img.alt = ''; img.width = 480; img.height = 480; img.loading = 'lazy';
        key.appendChild(img);
        key.appendChild(el('span', 'ap-cover-name', r.title));
        key.addEventListener('click', function () { showRelease(openKey === r.key ? null : r.key); });
        item.appendChild(key); grid.appendChild(item);
        var panel = el('li', 'ap-panel');
        panel.appendChild(el('h4', 'ap-rel', r.title));
        var pads = el('ol', 'ap-pads');
        tracks.forEach(function (track) { pad(track, pads); });
        panel.appendChild(pads); grid.appendChild(panel);
        covers[r.key] = key; panels[r.key] = panel;
        shown++;
        if (limit && shown > limit) { item.hidden = true; extra[r.key] = item; }
      });
      section.appendChild(grid);
      if (limit && shown > limit) {
        moreKey = el('button', 'ap-more', t.more); moreKey.type = 'button'; moreKey.setAttribute('aria-expanded', 'false');
        moreKey.addEventListener('click', function () {
          if (allShown && openKey && extra[openKey]) showRelease(null);
          showAll(!allShown);
        });
        section.appendChild(moreKey);
      }
      return section;
    }

    var groups = el('div', 'ap-groups');
    groups.appendChild(coverSet('Release', releases.filter(function (r) { return !r.samples; }), false, FIRST_COVERS));
    if (singles.length) {
      var rest = el('section', 'ap-group');
      rest.appendChild(el('h3', 'ap-head', 'Over Senses'));
      var list = el('ol', 'ap-pads');
      singles.forEach(function (track) { pad(track, list); });
      rest.appendChild(list); groups.appendChild(rest);
    }
    var samples = el('div', 'ap-samples');
    samples.appendChild(coverSet('Audio Elements · Atmo_spheres', releases.filter(function (r) { return r.samples; }), false));
    showRelease(releaseAt[0]);

    var work = el('div', 'ap-work');
    work.appendChild(groups);
    work.appendChild(samples);
    if (window.alerydeMixer) {
      s.mixer = window.alerydeMixer.create(lang, {
        current: function () {
          var track = queue[s.index];
          return { track: track, time: audio.currentTime, playing: !audio.paused && !!track && s.loadedId === track.id };
        },
        takeOver: function () { audio.pause(); },
        club: function () { return queue.filter(function (x) { return x.a && (window.ALERYDE_CLUB || []).indexOf(x.id) >= 0; }); },
        changed: function () { markDecks(); },
        // picks a track for Load without starting it here (the mixer decides if/when it plays)
        selectForLoad: function (track) {
          var i = queue.indexOf(track);
          if (i >= 0) select(i, false);
        }
      });
      work.appendChild(s.mixer.el);
    }

    var also = el('div', 'ap-also');
    if (PREVIEW_URL) {
      var soon = el('a', 'ap-link', t.preview); soon.href = PREVIEW_URL; soon.target = '_blank'; soon.rel = 'noopener noreferrer';
      also.appendChild(soon);
    }
    [stage, nowTitle, seek, bar, mixerHint, work].concat(also.childNodes.length ? [also] : []).forEach(function (n) { wrap.appendChild(n); });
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
      var key = releaseAt[s.index];
      Object.keys(covers).forEach(function (k) { covers[k].classList.toggle('is-on', k === key); });
      if (key && openKey !== null) showRelease(key);
      nowTitle.textContent = track ? track.t : '';
      if (track && track.k) nowTitle.appendChild(el('span', 'ap-kind', '(' + track.k + ')'));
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
      // the main player taking the lead silences the decks, same as the reverse
      if (s.mixer) s.mixer.stopAll();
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
      if (track.a) { if (audio.paused) { if (s.mixer) s.mixer.stopAll(); audio.play().catch(function () {}); } else audio.pause(); return; }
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
