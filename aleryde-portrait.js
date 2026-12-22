// The Human Interface portrait: large triangles fly in and lock into the face,
// it holds for a second, then dims behind the text and stays there.
(function () {
  var SRC = 'aleryde-volto.png';
  var COLS = 7, ROWS = 9;
  var BUILD_MS = 6000, HOLD_MS = 1000;
  var active = null;

  // repeatable pseudo-random value in 0..1
  function rand(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  // triangles of a slightly irregular grid, in image coordinates 0..1
  function grid() {
    var pts = [];
    for (var y = 0; y <= ROWS; y++) {
      for (var x = 0; x <= COLS; x++) {
        var inner = x > 0 && x < COLS && y > 0 && y < ROWS, k = y * (COLS + 1) + x;
        pts.push([(x + (inner ? (rand(k) - 0.5) * 0.7 : 0)) / COLS, (y + (inner ? (rand(k + 500) - 0.5) * 0.7 : 0)) / ROWS]);
      }
    }
    var tris = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var a = r * (COLS + 1) + c, b = a + 1, d = a + COLS + 1, e = d + 1;
        var pair = (r + c) % 2 ? [[a, b, d], [b, e, d]] : [[a, b, e], [a, e, d]];
        pair.forEach(function (t) { tris.push(t.map(function (i) { return pts[i]; })); });
      }
    }
    return tris;
  }

  // keep only the triangles that contain part of the face
  function pieces(img) {
    var w = 140, h = Math.round(w * img.naturalHeight / img.naturalWidth);
    var probe = document.createElement('canvas'); probe.width = w; probe.height = h;
    var pctx = probe.getContext('2d'); pctx.drawImage(img, 0, 0, w, h);
    var alpha = null;
    try { alpha = pctx.getImageData(0, 0, w, h).data; } catch (e) { /* keep every triangle */ }
    function solid(x, y) { return !alpha || alpha[(Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))) * 4 + 3] > 40; }

    var out = [];
    grid().forEach(function (t, n) {
      var hits = 0, total = 0;
      for (var i = 0; i <= 8; i++) {
        for (var j = 0; j <= 8 - i; j++) {
          var k = 8 - i - j;
          total++;
          if (solid((t[0][0] * i + t[1][0] * j + t[2][0] * k) / 8, (t[0][1] * i + t[1][1] * j + t[2][1] * k) / 8)) hits++;
        }
      }
      if (!hits) return;
      var cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
      var angle = Math.atan2(cy - 0.5, cx - 0.5) + (rand(n + 40) - 0.5) * 1.6;
      var far = 0.35 + rand(n + 80) * 0.45;
      out.push({
        t: t, c: [cx, cy], full: hits / total > 0.7,
        dx: Math.cos(angle) * far, dy: Math.sin(angle) * far,
        spin: (rand(n + 120) - 0.5) * Math.PI * 2,
        delay: rand(n + 160) * 0.55
      });
    });
    return out;
  }

  function unmount() {
    if (!active) return;
    cancelAnimationFrame(active.raf);
    clearTimeout(active.timer);
    window.removeEventListener('resize', active.resize);
    active.holder.remove();
    active = null;
  }

  // body: the element holding the text; onReady: start the text
  function mount(body, reduced, onReady) {
    unmount();
    var holder = document.createElement('div'); holder.className = 'hi-portrait';
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'ALERYDE');
    holder.appendChild(canvas); body.insertBefore(holder, body.firstChild);
    var ctx = canvas.getContext('2d'), img = new Image(), list = [], progress = 0, start = 0;
    var me = active = { holder: holder, raf: 0, timer: 0, resize: null };

    function fit() {
      // the portrait fills the screen and never moves with the text
      var h = holder.clientHeight, w = holder.clientWidth, d = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!img.naturalWidth) return;
      var scale = 0.86 * Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      var w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      var left = (canvas.width - w) / 2, top = (canvas.height - h) / 2;
      // once complete, draw the picture whole: no seams between the pieces
      if (progress >= 1) { ctx.drawImage(img, left, top, w, h); return; }
      list.forEach(function (p) {
        var t = Math.max(0, Math.min(1, (progress - p.delay) / 0.45));
        if (!t) return;
        var away = Math.pow(1 - t, 3);
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 2.5);
        ctx.translate(left + (p.c[0] + p.dx * away) * w, top + (p.c[1] + p.dy * away) * h);
        ctx.rotate(p.spin * away);
        ctx.translate(-p.c[0] * w, -p.c[1] * h);
        ctx.beginPath();
        p.t.forEach(function (v, i) { if (i) ctx.lineTo(v[0] * w, v[1] * h); else ctx.moveTo(v[0] * w, v[1] * h); });
        ctx.closePath();
        if (p.full && away > 0.001) { ctx.strokeStyle = 'rgba(92,216,255,' + away + ')'; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.clip();
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();
      });
    }

    function settle() {
      holder.classList.add('is-behind');
      onReady();
    }
    function frame(now) {
      if (active !== me) return;
      if (!start) start = now;
      progress = Math.min(1, (now - start) / BUILD_MS);
      draw();
      if (progress < 1) me.raf = requestAnimationFrame(frame);
      else me.timer = setTimeout(settle, HOLD_MS);
    }

    me.resize = function () { fit(); draw(); };
    window.addEventListener('resize', me.resize);
    img.onload = function () {
      if (active !== me) return;
      fit();
      if (reduced) { progress = 1; draw(); settle(); return; }
      list = pieces(img);
      me.raf = requestAnimationFrame(frame);
    };
    img.onerror = function () { if (active === me) onReady(); };
    img.src = SRC;
  }

  window.alerydePortrait = { mount: mount, unmount: unmount };
})();
