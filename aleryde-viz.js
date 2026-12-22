// The player's core: a turning, shape-shifting solid, a circular spectrum and the progress ring.
// YouTube embeds do not let a page read their audio, so by default the spectrum
// is synthesised: it follows play/pause and gets its own rhythm and symmetry
// from each track. With a preview file it reads the real signal instead.
(function () {
  var BINS = 64;
  // The solids the core morphs through, each as a list of corners around the origin
  // (y grows downwards). All are described by the same twelve points, so any one
  // can slide into the next; the faces are rebuilt from the points at every frame.
  var G = 1.618;
  function sized(points, radius) {
    var far = Math.max.apply(null, points.map(function (p) { return Math.hypot(p[0], p[1], p[2]); }));
    return points.map(function (p) { return [p[0] * radius / far, p[1] * radius / far, p[2] * radius / far]; });
  }
  function ring(n, r, y, phase) {
    var out = [];
    for (var i = 0; i < n; i++) { var a = phase + i / n * Math.PI * 2; out.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    return out;
  }
  var ICOSA = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]];
  var DIRS = sized(ICOSA, 1);
  var SHAPES = [
    [[0, -0.61, 0], [-0.62, 0.61, -0.62], [0.62, 0.61, -0.62], [0.62, 0.61, 0.62], [-0.62, 0.61, 0.62]],   // pyramid
    sized([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], 1),                        // octahedron
    sized([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], 0.95),   // cube
    sized(ICOSA, 0.95),                                                                                     // icosahedron
    sized([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], 1.05),                                        // tetrahedron
    sized(ring(3, 1, -0.75, 0).concat(ring(3, 1, 0.75, 0)), 1),                                             // triangular prism
    sized(ring(6, 0.8, 0, 0).concat([[0, -1.15, 0], [0, 1.15, 0]]), 1.05)                                   // hexagonal bipyramid
  ].map(twelve);
  var MORPH_SECONDS = 6;

  // every corner gets the point facing it best; the spare points join the nearest corner
  function twelve(corners) {
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var out = [];
    corners.forEach(function (c) {
      var best = -1, score = -1e9;
      DIRS.forEach(function (d, i) { if (!out[i] && dot(c, d) > score) { score = dot(c, d); best = i; } });
      out[best] = c;
    });
    return DIRS.map(function (d, i) {
      return out[i] || corners.reduce(function (a, c) { return dot(c, d) > dot(a, d) ? c : a; });
    });
  }

  // points at this moment: from one solid into the next, resting on each only for an instant
  function morph(time) {
    var t = time / MORPH_SECONDS, from = SHAPES[Math.floor(t) % SHAPES.length], to = SHAPES[(Math.floor(t) + 1) % SHAPES.length];
    var f = t % 1, m = f * f * (3 - 2 * f);
    return from.map(function (p, i) { return [p[0] + (to[i][0] - p[0]) * m, p[1] + (to[i][1] - p[1]) * m, p[2] + (to[i][2] - p[2]) * m]; });
  }

  // Surface of the convex solid around the points, as triangles with outward normals.
  // A tiny fixed offset per point keeps four of them from lying exactly in one plane,
  // so the surface always closes. crease[e] marks the edges where the surface folds.
  function hull(points) {
    var pts = points.filter(function (p, i) {
      return !points.slice(0, i).some(function (q) { return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.002; });
    }).map(function (p, i) {
      return [p[0] + Math.sin(i * 12.9898) * 1e-6, p[1] + Math.sin(i * 78.233) * 1e-6, p[2] + Math.sin(i * 37.719) * 1e-6];
    });
    var faces = [], edges = {};
    for (var i = 0; i < pts.length; i++) for (var j = i + 1; j < pts.length; j++) for (var k = j + 1; k < pts.length; k++) {
      var a = pts[i], b = pts[j], c = pts[k];
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      var n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      var len = Math.hypot(n[0], n[1], n[2]);
      if (len < 1e-12) continue;
      n = [n[0] / len, n[1] / len, n[2] / len];
      var above = false, below = false;
      for (var p = 0; p < pts.length && !(above && below); p++) {
        if (p === i || p === j || p === k) continue;
        var side = n[0] * (pts[p][0] - a[0]) + n[1] * (pts[p][1] - a[1]) + n[2] * (pts[p][2] - a[2]);
        if (side > 0) above = true; else below = true;
      }
      if (above && below) continue;
      if (above) n = [-n[0], -n[1], -n[2]];
      var face = { n: n, v: [a, b, c], crease: [true, true, true] };
      [[i, j], [j, k], [i, k]].forEach(function (pair, e) {
        var key = pair[0] + '-' + pair[1], other = edges[key];
        if (!other) { edges[key] = { face: face, e: e }; return; }
        var m = other.face.n;
        var flat = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.9995;
        face.crease[e] = !flat; other.face.crease[other.e] = !flat;
      });
      faces.push(face);
    }
    return faces;
  }

  var TILT = 0.34;
  // one full turn about each axis: horizontal, vertical, diagonal. Each turn starts
  // while the one before is still slowing down, so the solid never stands still.
  var SPINS = [[0, 1, 0], [1, 0, 0], [0.577, 0.577, 0.577]];
  var SPIN_SECONDS = 11, BLEND_SECONDS = 4, EYE = 3.2;

  // angle of one turn, tau seconds after it began: eases in, holds speed, eases out
  function turnAngle(tau) {
    var T = SPIN_SECONDS, O = BLEND_SECONDS;
    function ramp(x) { return x / 2 - O / (2 * Math.PI) * Math.sin(Math.PI * x / O); }
    var done = tau >= T + O ? T : tau > T ? T - ramp(T + O - tau) : tau > O ? tau - O / 2 : ramp(tau);
    return done / T * Math.PI * 2;
  }

  function spin(p, axis, angle) {
    var ca = Math.cos(angle), sa = Math.sin(angle), ax = axis[0], ay = axis[1], az = axis[2];
    var x = p[0], y = p[1], z = p[2], d = (ax * x + ay * y + az * z) * (1 - ca);
    return [x * ca + (ay * z - az * y) * sa + ax * d, y * ca + (az * x - ax * z) * sa + ay * d, z * ca + (ax * y - ay * x) * sa + az * d];
  }

  function noise1(x) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    function h(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
    return h(i) + (h(i + 1) - h(i)) * u;
  }

  function create(canvas, reduced) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var progress = 0;
    var spec = new Float32Array(BINS);
    var bands = [0, 0, 0], level = 0.06;
    var playing = false, seed = 0.5, bpm = 116, raf = 0, clock = 0, last = 0;
    var elCtx = null, elAnalyser = null, elData = null, elActive = false;

    function simulate(t, gate) {
      var phase = t * bpm / 60, kick = Math.exp(-(phase % 1) * 5), hat = Math.exp(-(((phase * 2) + 0.5) % 1) * 9);
      for (var k = 0; k < BINS; k++) {
        var base = noise1(k * 0.33 + t * (0.5 + seed) + seed * 40);
        var tilt = Math.pow(1 - k / BINS, 1.3);
        var v = tilt * (0.2 + 0.6 * base) + kick * Math.max(0, 1 - k / 12) * 0.7 + hat * Math.max(0, (k - 28) / 36) * 0.4 * base;
        spec[k] = Math.min(1, v * gate);
      }
    }
    function listen(an, data) {
      an.getByteFrequencyData(data);
      var n = data.length;
      for (var k = 0; k < BINS; k++) {
        var a = Math.floor(Math.pow(k / BINS, 2) * (n * 0.7)), b = Math.max(a + 1, Math.floor(Math.pow((k + 1) / BINS, 2) * (n * 0.7)));
        var s = 0; for (var i = a; i < b; i++) s += data[i];
        spec[k] = Math.min(1, Math.pow(s / (b - a) / 255, 1.4) * 1.5);
      }
    }
    function avg(a, b) { var s = 0; for (var k = a; k < b; k++) s += spec[k]; return s / (b - a); }

    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(2, Math.round(canvas.clientWidth * d)), h = Math.max(2, Math.round(canvas.clientHeight * d));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    // geometry of the ring, shared with pointer seeking
    function ringRadius(w, h) { return Math.min(w, h) * 0.39; }

    function spokes(cx, cy, r, gain, width, color, alpha, turn) {
      var n = BINS * 2;
      ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var k = i < BINS ? i : n - 1 - i;            // mirrored, so the circle closes
        var a = Math.PI / 2 + (i + 0.5) / n * Math.PI * 2 + turn;
        var len = 1.5 + spec[k] * gain;
        ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.lineTo(cx + Math.cos(a) * (r + len), cy + Math.sin(a) * (r + len));
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }

    function pyramid(cx, cy, size) {
      var cycle = SPIN_SECONDS * SPINS.length;
      var angles = SPINS.map(function (_, i) { return turnAngle((clock - i * SPIN_SECONDS + cycle) % cycle); });
      var ct = Math.cos(TILT), st = Math.sin(TILT);
      function turn(p) {
        // rotations about the middle of the solid, then the fixed viewing tilt
        var q = p;
        SPINS.forEach(function (axis, i) { q = spin(q, axis, angles[i]); });
        return [q[0], q[1] * ct - q[2] * st, q[2] * ct + q[1] * st];   // z grows away from the viewer
      }
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, size * 0.008);
      hull(morph(clock)).forEach(function (face) {
        var v = face.v.map(turn), n = turn(face.n);
        // only the faces the viewer can see
        if (-n[0] * v[0][0] - n[1] * v[0][1] - n[2] * (v[0][2] + EYE) <= 0) return;
        var lit = Math.max(0, Math.min(1, n[0] * -0.55 + n[1] * -0.45 + n[2] * -0.7));   // light from the upper left, in front
        var xy = v.map(function (p) {
          var k = EYE / (EYE + p[2]);
          return [cx + p[0] * size * k, cy + p[1] * size * k];
        });
        var fill = 'rgb(' + Math.round(6 + lit * 24) + ',' + Math.round(58 + lit * 150) + ',' + Math.round(100 + lit * 145) + ')';
        ctx.beginPath();
        xy.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
        ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
        // a bright line on the folds; inside a flat side, the fill colour hides the seam
        xy.forEach(function (p, i) {
          var q = xy[(i + 1) % 3];
          ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
          ctx.strokeStyle = face.crease[i] ? 'rgba(92,216,255,0.55)' : fill; ctx.stroke();
        });
      });
    }

    function draw() {
      var w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2, R = ringRadius(w, h), u = Math.min(w, h) / 400;
      ctx.clearRect(0, 0, w, h);
      var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5);
      glow.addColorStop(0, 'rgba(40,140,230,' + (0.14 + bands[0] * 0.35) + ')');
      glow.addColorStop(0.6, 'rgba(20,60,130,' + (0.08 + bands[1] * 0.14) + ')');
      glow.addColorStop(1, 'rgba(5,7,13,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      var turn = clock * 0.04 * (seed > 0.5 ? 1 : -1);
      spokes(cx, cy, R * 0.66, R * 0.26, 1.4 * u, '#5cd8ff', 0.55, turn);
      spokes(cx, cy, R * 1.08, R * 0.24, 3 * u, '#1e7fd0', 0.9, -turn);
      pyramid(cx, cy, R * 0.52);
      ctx.lineCap = 'round';
      ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(92,216,255,0.16)';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      if (progress > 0) {
        var end = -Math.PI / 2 + progress * Math.PI * 2;
        ctx.strokeStyle = '#5cd8ff';
        ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, end); ctx.stroke();
        ctx.fillStyle = '#eef1ef';
        ctx.beginPath(); ctx.arc(cx + Math.cos(end) * R, cy + Math.sin(end) * R, 6 * u, 0, Math.PI * 2); ctx.fill();
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
      clock += dt * (reduced ? 0.15 : 1);
      level += ((playing ? 1 : 0.06) - level) * Math.min(1, dt * 2.2);
      var prev = new Float32Array(spec);
      if (elActive && elAnalyser) listen(elAnalyser, elData); else simulate(clock, level);
      for (var k = 0; k < BINS; k++) spec[k] = prev[k] + (spec[k] - prev[k]) * (spec[k] > prev[k] ? 0.6 : 0.12);
      var tb = avg(0, 6), tm = avg(6, 26), th = avg(26, BINS), m = reduced ? 0.2 : 1;
      bands[0] += (tb * m - bands[0]) * 0.35; bands[1] += (tm * m - bands[1]) * 0.25; bands[2] += (th * m - bands[2]) * 0.25;
      resize();
      draw();
    }

    return {
      start: function () { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
      stop: function () { if (raf) cancelAnimationFrame(raf); raf = 0; },
      setPlaying: function (p) { playing = !!p; },
      setTrack: function (id) {
        var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
        seed = (h % 1000) / 1000; bpm = 108 + Math.floor(seed * 20);
      },
      useElement: function (el, on) {
        elActive = !!on;
        if (!on || elAnalyser) return;
        var AC = window.AudioContext || window.webkitAudioContext;
        elCtx = new AC();
        elSrc = elCtx.createMediaElementSource(el);
        elAnalyser = elCtx.createAnalyser(); elAnalyser.fftSize = 512; elAnalyser.smoothingTimeConstant = 0.6;
        elSrc.connect(elAnalyser); elAnalyser.connect(elCtx.destination);
        elData = new Uint8Array(elAnalyser.frequencyBinCount);
      },
      resume: function () { if (elCtx && elCtx.state === 'suspended') elCtx.resume(); },
      setProgress: function (p) { progress = Math.max(0, Math.min(1, p || 0)); },
      // position (0..1) under the pointer if it is on the ring, otherwise null
      ringAt: function (clientX, clientY) {
        var box = canvas.getBoundingClientRect();
        var x = clientX - box.left - box.width / 2, y = clientY - box.top - box.height / 2;
        var R = ringRadius(box.width, box.height);
        if (Math.abs(Math.sqrt(x * x + y * y) - R) > 18) return null;
        return ((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2) + 1) % 1;
      },
      destroy: function () {
        this.stop(); if (elCtx && elCtx.close) elCtx.close();
      }
    };
  }

  window.alerydeViz = { create: create };
})();
