// The Human Interface portrait: the face is traced into being. A point lights
// up, a line draws out of it to its neighbour, that point lights too, and so
// on outward until every line of the mesh has been drawn; a triangle's slice
// of the photo fades in only once its three sides are complete. It holds for
// a second, then dims behind the text and stays there.
(function () {
  var SRC = 'aleryde-volto.png';
  var COLS = 7, ROWS = 9;
  var BUILD_MS = 6500, HOLD_MS = 1000;
  var EDGE_FRAC = 0.22;   // share of the build a single line takes to draw
  var FILL_FADE = 0.12;   // share of the build a triangle's photo fade takes
  var POINT_FLASH = 0.16; // share of the build a point's bright flash lasts
  var active = null;

  // repeatable pseudo-random value in 0..1
  function rand(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function edgeKey(a, b) { return a < b ? a + '_' + b : b + '_' + a; }

  // a slightly irregular grid of points, and the triangles (as point indices) that tile it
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
        pair.forEach(function (t) { tris.push(t); });
      }
    }
    return { pts: pts, tris: tris };
  }

  // keep only the triangles that contain part of the face, as point-index triples
  function pieces(img) {
    var g = grid(), pts = g.pts;
    var w = 140, h = Math.round(w * img.naturalHeight / img.naturalWidth);
    var probe = document.createElement('canvas'); probe.width = w; probe.height = h;
    var pctx = probe.getContext('2d'); pctx.drawImage(img, 0, 0, w, h);
    var alpha = null;
    try { alpha = pctx.getImageData(0, 0, w, h).data; } catch (e) { /* keep every triangle */ }
    function solid(x, y) { return !alpha || alpha[(Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))) * 4 + 3] > 40; }

    var tris = [];
    g.tris.forEach(function (t) {
      var a = pts[t[0]], b = pts[t[1]], c = pts[t[2]], hits = 0, total = 0;
      for (var i = 0; i <= 8; i++) {
        for (var j = 0; j <= 8 - i; j++) {
          var k = 8 - i - j;
          total++;
          if (solid((a[0] * i + b[0] * j + c[0] * k) / 8, (a[1] * i + b[1] * j + c[1] * k) / 8)) hits++;
        }
      }
      if (hits) tris.push(t);
    });
    return { pts: pts, tris: tris };
  }

  // order every point the way a hand would trace it: start at one and spread
  // to its neighbours, each newly reached point spreading in turn -- several
  // separate islands of the mesh are simply visited one after another.
  function sequence(pts, tris) {
    var adjSet = {}, uniqueEdges = {};
    function addEdge(a, b) {
      var k = edgeKey(a, b);
      if (uniqueEdges[k]) return;
      uniqueEdges[k] = [a, b];
      (adjSet[a] || (adjSet[a] = {}))[b] = true;
      (adjSet[b] || (adjSet[b] = {}))[a] = true;
    }
    tris.forEach(function (t) { addEdge(t[0], t[1]); addEdge(t[1], t[2]); addEdge(t[2], t[0]); });
    var adj = {};
    Object.keys(adjSet).forEach(function (k) { adj[k] = Object.keys(adjSet[k]).map(Number); });

    var when = {}, seen = {}, n = 0;
    var starts = Object.keys(adj).map(Number).sort(function (a, b) { return pts[a][0] - pts[b][0]; });
    starts.forEach(function (s) {
      if (seen[s]) return;
      var queue = [s]; seen[s] = true; when[s] = n++;
      while (queue.length) {
        var p = queue.shift();
        adj[p].slice().sort(function (a, b) {
          return Math.atan2(pts[a][1] - pts[p][1], pts[a][0] - pts[p][0]) -
                 Math.atan2(pts[b][1] - pts[p][1], pts[b][0] - pts[p][0]);
        }).forEach(function (q) {
          if (seen[q]) return;
          seen[q] = true; when[q] = n++; queue.push(q);
        });
      }
    });

    var span = Math.max(1, n - 1);
    var pointDelay = {};
    Object.keys(when).forEach(function (k) { pointDelay[k] = when[k] / span * (1 - EDGE_FRAC); });
    // every line of the mesh starts once both of its ends are lit, not only
    // the lines a single pass of the walk above happened to use
    var edges = Object.keys(uniqueEdges).map(function (k) {
      var e = uniqueEdges[k];
      return { a: e[0], b: e[1], delay: Math.max(pointDelay[e[0]], pointDelay[e[1]]) };
    });
    return { pointDelay: pointDelay, edges: edges };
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
    var ctx = canvas.getContext('2d'), img = new Image(), progress = 0, start = 0;
    var pts = [], tris = [], edges = [], pointDelay = {}, triEnd = [];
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
      // once complete, draw the picture whole: no seams, no mesh left over
      if (progress >= 1) { ctx.drawImage(img, left, top, w, h); return; }
      function at(i) { return [left + pts[i][0] * w, top + pts[i][1] * h]; }

      tris.forEach(function (t, ti) {
        var a = Math.max(0, Math.min(1, (progress - triEnd[ti]) / FILL_FADE));
        if (!a) return;
        var p0 = at(t[0]), p1 = at(t[1]), p2 = at(t[2]);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, left, top, w, h);
        ctx.restore();
      });

      edges.forEach(function (e) {
        var t = Math.max(0, Math.min(1, (progress - e.delay) / EDGE_FRAC));
        if (!t) return;
        var p0 = at(e.a), p1 = at(e.b);
        var x = p0[0] + (p1[0] - p0[0]) * t, y = p0[1] + (p1[1] - p0[1]) * t;
        ctx.save();
        ctx.strokeStyle = 'rgba(92,216,255,' + (0.85 * Math.min(1, (1 - t) * 3 + 0.25)) + ')';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(x, y); ctx.stroke();
        if (t < 1) {
          // a brighter tip travelling along the line as it draws
          ctx.beginPath();
          ctx.fillStyle = 'rgba(190,240,255,0.95)';
          ctx.shadowColor = 'rgba(92,216,255,0.9)'; ctx.shadowBlur = 6;
          ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      // every point flashes bright the instant a line reaches it, then settles
      // into a small steady spark for the rest of the build
      Object.keys(pointDelay).forEach(function (k) {
        var since = progress - pointDelay[k];
        if (since < 0) return;
        var pulse = Math.max(0, 1 - since / POINT_FLASH);
        var a = Math.max(0.28, pulse);
        var p = at(Number(k));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(190,240,255,0.95)';
        if (pulse > 0.05) { ctx.shadowColor = 'rgba(92,216,255,0.9)'; ctx.shadowBlur = 2 + 8 * pulse; }
        ctx.beginPath(); ctx.arc(p[0], p[1], 1.6 + pulse * 1.6, 0, Math.PI * 2); ctx.fill();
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
      var g = pieces(img); pts = g.pts; tris = g.tris;
      var seqd = sequence(pts, tris);
      pointDelay = seqd.pointDelay; edges = seqd.edges;
      var edgeEnd = {};
      edges.forEach(function (e) { edgeEnd[edgeKey(e.a, e.b)] = e.delay + EDGE_FRAC; });
      triEnd = tris.map(function (t) {
        return Math.max(edgeEnd[edgeKey(t[0], t[1])], edgeEnd[edgeKey(t[1], t[2])], edgeEnd[edgeKey(t[2], t[0])]);
      });
      me.raf = requestAnimationFrame(frame);
    };
    img.onerror = function () { if (active === me) onReady(); };
    img.src = SRC;
  }

  window.alerydePortrait = { mount: mount, unmount: unmount };
})();
