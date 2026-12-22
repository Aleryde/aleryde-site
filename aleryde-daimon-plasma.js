// Energy plasma flowing inside the assembled Daimon. Self-contained: it watches
// the #glyph wrapper and runs only while the finished logo is on screen.
(function () {
  var glyph = document.getElementById('glyph');
  var canvas = glyph && glyph.querySelector('.plasma');
  var gl = canvas && canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;

  var VS = 'attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
  var FS = [
    'precision highp float; varying vec2 uv; uniform float t;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }',
    'float fbm(vec2 p){ float v = 0., a = .5; for(int i = 0; i < 5; i++){ v += a * noise(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return v; }',
    // one current: its own centre, turn direction, speed, twist and noise seed
    'vec4 current(vec2 px, vec2 heart, float speed, float twist, float seed){',
    '  vec2 c = (px - heart) / 640.;',
    '  float ang = length(c * vec2(.75, 1.)) * twist - t * speed;',
    '  vec2 p = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * c + seed;',
    // domain warping: the noise bends itself, which reads as a liquid
    '  vec2 q = vec2(fbm(p * 3. + vec2(0., t * .16)), fbm(p * 3. + vec2(5.2, -t * .13)));',
    '  vec2 r = vec2(fbm(p * 3. + 3.2 * q + vec2(1.7, 9.2) + t * .10), fbm(p * 3. + 3.2 * q + vec2(8.3, 2.8) - t * .09));',
    '  float body = fbm(p * 2.6 + 3. * r);',
    // thin bright currents where two noise fields cross their midline
    '  float a = 1. - abs(2. * fbm(p * 4. + 2.5 * r - t * .14) - 1.);',
    '  float b = 1. - abs(2. * fbm(p * 6.5 - 2. * q + t * .2) - 1.);',
    '  float wire = pow(a, 12.) + .7 * pow(b, 18.);',
    '  float core = exp(-dot(c, c) * 14.) * (.75 + .25 * sin(t * (1.2 + speed) + seed));',
    '  vec3 col = vec3(0., .42, 1.) * smoothstep(.42, .78, body) * .7;',
    '  col += vec3(.15, .85, 1.) * wire * (.8 + 1.1 * core);',
    '  col += vec3(.85, .98, 1.) * pow(wire, 2.) * .5 + vec3(.3, .8, 1.) * core * .34;',
    '  return vec4(min(col, vec3(1.)), 1.);',
    '}',
    'void main(){',
    // logo pixels; the three chambers are separated along its own facet lines
    '  vec2 px = uv * vec2(1100., 640.);',
    '  float left = px.y < 318. ? mix(445., 388., clamp((px.y - 211.) / 107., 0., 1.)) : mix(388., 571., (px.y - 318.) / 321.);',
    '  float right = px.y < 311. ? mix(688., 744., clamp((px.y - 206.) / 105., 0., 1.)) : mix(744., 571., (px.y - 311.) / 328.);',
    '  float wl = 1. - smoothstep(-9., 9., px.x - left);',
    '  float wr = smoothstep(-9., 9., px.x - right) * (1. - wl);',
    '  float wc = max(0., 1. - wl - wr);',
    '  vec3 col = vec3(0.);',
    '  if(wl > 0.) col += wl * current(px, vec2(265., 195.), .75, 7., 0.).rgb;',
    '  if(wr > 0.) col += wr * current(px, vec2(850., 195.), -.55, -6., 11.3).rgb;',
    '  if(wc > 0.) col += wc * current(px, vec2(566., 345.), .28, -3.5, 23.7).rgb;',
    '  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));',
    '}'
  ].join('\n');

  function shader(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('plasma shader: ' + gl.getShaderInfoLog(s));
    return s;
  }
  var program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  var time = gl.getUniformLocation(program, 't');

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = 0;
  function draw(now) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform1f(time, reduced ? 4 : now / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) { draw(now); raf = requestAnimationFrame(loop); }
  function sync() {
    var on = glyph.classList.contains('in');
    if (on && reduced) draw(0);
    else if (on && !raf) raf = requestAnimationFrame(loop);
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  new MutationObserver(sync).observe(glyph, { attributes: true, attributeFilter: ['class'] });
  if (reduced) window.addEventListener('resize', sync);
  sync();
})();
