// The Human Interface portrait -- alternate take: every triangle of the face
// simply fades into its own final position, no motion at all, staggered one
// after another across the mesh. Only once a triangle has fully appeared do
// the lines of light and the little points switch on around it. It holds for
// a second, then dims behind the text and stays there.
(function () {
  // cache-busted: same filename each time this image is retouched, so a
  // plain URL risks a stale cached copy in the browser or CDN
  var SRC = 'aleryde-volto.png?v=20261229c';
  var PROBE_W = 220;
  var BUILD_MS = 9500, HOLD_MS = 1000;
  var STAGGER_SPAN = 0.74;  // share of the build across which triangles start fading in
  var TRI_FADE = 0.03;      // share of the build a triangle's own appearance takes -- quick and crisp, not a slow dissolve
  var LINE_FADE = 0.14;     // share of the build the lines/points around it take to switch on
  var POINT_FLASH = 0.16;
  var FACE_FILL_MIN = 0.55;
  var active = null;

  function edgeKey(a, b) { return a < b ? a + '_' + b : b + '_' + a; }

  // ---------- point sampling: contour, features, sparse fill (unchanged) ----------

  function buildPoints(alpha, w, h) {
    function solid(x, y) {
      var xi = Math.min(w - 1, Math.max(0, x | 0)), yi = Math.min(h - 1, Math.max(0, y | 0));
      return alpha[(yi * w + xi) * 4 + 3] > 40;
    }
    var mask = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) mask[y * w + x] = solid(x, y) ? 1 : 0;

    var gray = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) {
      gray[i] = mask[i] ? (0.299 * alpha[i * 4] + 0.587 * alpha[i * 4 + 1] + 0.114 * alpha[i * 4 + 2]) : 0;
    }
    var grad = new Float32Array(w * h), gmax = 1;
    for (var gy = 2; gy < h - 2; gy++) {
      for (var gx = 2; gx < w - 2; gx++) {
        var idx = gy * w + gx;
        if (!mask[idx]) continue;
        var dx = gray[idx + 1] - gray[idx - 1], dy = gray[idx + w] - gray[idx - w];
        var m = Math.hypot(dx, dy);
        grad[idx] = m;
        if (m > gmax) gmax = m;
      }
    }

    var boundary = [];
    for (var by = 0; by < h; by++) {
      for (var bx = 0; bx < w; bx++) {
        if (!mask[by * w + bx]) continue;
        if (bx === 0 || by === 0 || bx === w - 1 || by === h - 1 ||
            !mask[by * w + bx - 1] || !mask[by * w + bx + 1] || !mask[(by - 1) * w + bx] || !mask[(by + 1) * w + bx]) {
          boundary.push([bx, by]);
        }
      }
    }
    var step = 3, seen = {}, coarse = [];
    boundary.forEach(function (p) {
      var sx = Math.round(p[0] / step) * step, sy = Math.round(p[1] / step) * step, k = sx + '_' + sy;
      if (!seen[k]) { seen[k] = 1; coarse.push([sx, sy]); }
    });
    var ordered = [];
    if (coarse.length) {
      var pool = coarse.slice();
      ordered.push(pool.shift());
      while (pool.length) {
        var last = ordered[ordered.length - 1], bi = 0, bd = Infinity;
        for (var pi = 0; pi < pool.length; pi++) {
          var ddx = pool[pi][0] - last[0], ddy = pool[pi][1] - last[1], d = ddx * ddx + ddy * ddy;
          if (d < bd) { bd = d; bi = pi; }
        }
        ordered.push(pool.splice(bi, 1)[0]);
      }
    }
    var contourPts = [], acc = 0, spacing = 6;
    if (ordered.length) {
      contourPts.push(ordered[0]);
      for (var oi = 1; oi < ordered.length; oi++) {
        var a = ordered[oi - 1], b = ordered[oi], d2 = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d2 > w) { contourPts.push(b); acc = 0; continue; }
        acc += d2;
        if (acc >= spacing) { contourPts.push(b); acc = 0; }
      }
    }

    var cell = 9, feats = [];
    for (var cy = 0; cy < h; cy += cell) {
      for (var cx = 0; cx < w; cx += cell) {
        var bestV = 0, bestX = -1, bestY = -1;
        for (var yy = cy; yy < Math.min(cy + cell, h); yy++) {
          for (var xx = cx; xx < Math.min(cx + cell, w); xx++) {
            var v = grad[yy * w + xx];
            if (v > bestV) { bestV = v; bestX = xx; bestY = yy; }
          }
        }
        if (bestX >= 0 && bestV / gmax > 0.22) feats.push([bestX, bestY, bestV]);
      }
    }
    feats.sort(function (a, b) { return b[2] - a[2]; });
    feats = feats.slice(0, 110).map(function (f) { return [f[0], f[1]]; });

    var existing = contourPts.concat(feats), fillPts = [];
    function minDist(p, list) {
      var best = Infinity;
      for (var li = 0; li < list.length; li++) {
        var ddx = p[0] - list[li][0], ddy = p[1] - list[li][1], d = ddx * ddx + ddy * ddy;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    }
    var fcell = 16;
    for (var fy = fcell / 2; fy < h; fy += fcell) {
      for (var fx = fcell / 2; fx < w; fx += fcell) {
        if (!solid(fx, fy)) continue;
        var jx = Math.min(w - 1, Math.max(0, fx + (Math.random() - 0.5) * 8));
        var jy = Math.min(h - 1, Math.max(0, fy + (Math.random() - 0.5) * 8));
        if (!solid(jx, jy)) continue;
        if (minDist([jx, jy], existing.concat(fillPts)) < 10) continue;
        fillPts.push([jx, jy]);
      }
    }

    var all = contourPts.concat(feats, fillPts);
    return all.map(function (p) { return [p[0] / w, p[1] / h]; });
  }

  // ---------- Delaunay triangulation (Bowyer-Watson, unchanged) ----------

  function delaunay(points) {
    var n = points.length;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < n; i++) {
      var p = points[i];
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    }
    var dmax = Math.max(maxX - minX, maxY - minY) * 10 + 1;
    var midx = (minX + maxX) / 2, midy = (minY + maxY) / 2;
    var pts = points.slice();
    var s0 = n, s1 = n + 1, s2 = n + 2;
    pts.push([midx - 2 * dmax, midy - dmax], [midx, midy + 2 * dmax], [midx + 2 * dmax, midy - dmax]);

    function cross(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    function makeTri(i0, i1, i2) {
      return cross(pts[i0], pts[i1], pts[i2]) < 0 ? [i0, i2, i1] : [i0, i1, i2];
    }
    function inCircumcircle(t, p) {
      var a = pts[t[0]], b = pts[t[1]], c = pts[t[2]];
      var ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1], cx = c[0] - p[0], cy = c[1] - p[1];
      var det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
      return det > 1e-9;
    }

    var triangles = [makeTri(s0, s1, s2)];
    for (var pi = 0; pi < n; pi++) {
      var p = pts[pi], bad = [], badSet = {};
      for (var ti = 0; ti < triangles.length; ti++) if (inCircumcircle(triangles[ti], p)) { bad.push(ti); badSet[ti] = 1; }
      var edgeCount = {};
      bad.forEach(function (ti2) {
        var t = triangles[ti2];
        [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(function (e) {
          var k = e[0] + '_' + e[1]; edgeCount[k] = (edgeCount[k] || 0) + 1;
        });
      });
      var polygon = [];
      bad.forEach(function (ti3) {
        var t = triangles[ti3];
        [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(function (e) {
          if (!edgeCount[e[1] + '_' + e[0]]) polygon.push(e);
        });
      });
      var keep = [];
      for (var ti4 = 0; ti4 < triangles.length; ti4++) if (!badSet[ti4]) keep.push(triangles[ti4]);
      triangles = keep;
      polygon.forEach(function (e) { triangles.push(makeTri(e[0], e[1], pi)); });
    }

    var result = [];
    for (var ti5 = 0; ti5 < triangles.length; ti5++) {
      var t = triangles[ti5];
      if (t[0] < n && t[1] < n && t[2] < n) result.push(t);
    }
    return result;
  }

  function solidFraction(pts, t, solid) {
    var a = pts[t[0]], b = pts[t[1]], c = pts[t[2]], hits = 0, total = 0;
    for (var i = 0; i <= 8; i++) {
      for (var j = 0; j <= 8 - i; j++) {
        var k = 8 - i - j;
        total++;
        if (solid((a[0] * i + b[0] * j + c[0] * k) / 8, (a[1] * i + b[1] * j + c[1] * k) / 8)) hits++;
      }
    }
    return hits / total;
  }

  function pieces(img) {
    var w = PROBE_W, h = Math.round(w * img.naturalHeight / img.naturalWidth);
    var probe = document.createElement('canvas'); probe.width = w; probe.height = h;
    var pctx = probe.getContext('2d'); pctx.drawImage(img, 0, 0, w, h);
    var alpha;
    try { alpha = pctx.getImageData(0, 0, w, h).data; } catch (e) { return { pts: [[0.5, 0.5]], tris: [] }; }
    function solidFrac(x, y) {
      var xi = Math.min(w - 1, Math.max(0, Math.floor(x * w))), yi = Math.min(h - 1, Math.max(0, Math.floor(y * h)));
      return alpha[(yi * w + xi) * 4 + 3] > 40;
    }
    var pts = buildPoints(alpha, w, h);
    var raw = delaunay(pts);
    var tris = raw.filter(function (t) { return solidFraction(pts, t, solidFrac) >= FACE_FILL_MIN; });
    return { pts: pts, tris: tris };
  }

  // ---------- staggered order: a coherent sweep across the mesh (dual-graph
  // walk), used only to decide WHEN each triangle starts fading in ----------

  function triangleOrder(pts, tris) {
    // fully scattered order -- no centre-out bias, each triangle's turn is
    // just a random shuffle of all of them
    var order = tris.map(function (_, ti) { return ti; });
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    return order;
  }

  // triangles alone, staggered -- no wireframe, no points, just the face's
  // own pieces popping into place one after another
  function sequence(pts, tris) {
    var order = triangleOrder(pts, tris), T = Math.max(1, order.length);
    var triDelay = new Array(tris.length);
    order.forEach(function (ti, idx) { triDelay[ti] = (idx / T) * STAGGER_SPAN; });
    return { triDelay: triDelay };
  }

  function unmount() {
    if (!active) return;
    cancelAnimationFrame(active.raf);
    clearTimeout(active.timer);
    window.removeEventListener('resize', active.resize);
    active.holder.remove();
    active = null;
  }

  function mount(body, reduced, onReady) {
    unmount();
    var holder = document.createElement('div'); holder.className = 'hi-portrait';
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'ALERYDE');
    holder.appendChild(canvas); body.insertBefore(holder, body.firstChild);
    var ctx = canvas.getContext('2d'), img = new Image(), progress = 0, start = 0;
    var pts = [], tris = [], triDelay = [], dpr = 1;
    var me = active = { holder: holder, raf: 0, timer: 0, resize: null };

    function fit() {
      var h = holder.clientHeight, w = holder.clientWidth, d = Math.min(window.devicePixelRatio || 1, 2);
      dpr = d;
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!img.naturalWidth) return;
      var scale = 0.86 * Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      var w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      var left = (canvas.width - w) / 2, top = (canvas.height - h) / 2;
      if (progress >= 1) { ctx.drawImage(img, left, top, w, h); return; }
      function at(i) { return [left + pts[i][0] * w, top + pts[i][1] * h]; }

      // the triangle's own photo, fading straight into its final place
      tris.forEach(function (t, ti) {
        var d = triDelay[ti];
        if (d == null) return;
        var a = Math.max(0, Math.min(1, (progress - d) / TRI_FADE));
        if (!a) return;
        var p0 = at(t[0]), p1 = at(t[1]), p2 = at(t[2]);
        // nudge each corner outward from the triangle's own centre by a
        // small fixed amount so neighbouring triangles overlap by a hair
        // instead of leaving an anti-aliased seam (visible as thin dark
        // lines/dots between pieces, especially in the small hair triangles)
        var cx = (p0[0] + p1[0] + p2[0]) / 3, cy = (p0[1] + p1[1] + p2[1]) / 3;
        var pad = 0.75 * dpr;
        function out(p) {
          var dx = p[0] - cx, dy = p[1] - cy, len = Math.hypot(dx, dy) || 1;
          return [p[0] + (dx / len) * pad, p[1] + (dy / len) * pad];
        }
        p0 = out(p0); p1 = out(p1); p2 = out(p2);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, left, top, w, h);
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
      triDelay = seqd.triDelay;
      me.raf = requestAnimationFrame(frame);
    };
    img.onerror = function () { if (active === me) onReady(); };
    img.src = SRC;
  }

  window.alerydePortrait = { mount: mount, unmount: unmount };
})();
