// La carta de Spotify: vidrio esmerilado 3D, trazado por rayos en un shader (WebGL, sin librerías).
// Cada píxel lanza un rayo: rebota en el vidrio (reflejo), lo atraviesa (refracción) y llega a las luces del fondo.
window.Carta = (() => {
  const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';

  const FRAG = `
  precision highp float;
  uniform vec2 uRes, uCenter;
  uniform float uScale, uTime, uSweep;
  uniform mat3 uRot;          // carta -> mundo
  uniform sampler2D uTex;     // izquierda: frente, derecha: dorso

  const vec2  HALF = vec2(1.0, 1.4);
  const float THICK = 0.075, CORNER = 0.17, BEVEL = 0.06, CAM = 7.0, BACK = -1.6;

  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 rainbow(float t){ return 0.55 + 0.45 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

  float rect(vec2 p){ vec2 q = abs(p) - HALF + CORNER; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER; }
  float card(vec3 p){
    vec2 w = vec2(rect(p.xy) + BEVEL, abs(p.z) - THICK + BEVEL);
    return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - BEVEL;
  }
  vec3 normalAt(vec3 p){
    const vec2 e = vec2(0.003, 0.0);
    return normalize(vec3(card(p + e.xyy) - card(p - e.xyy),
                          card(p + e.yxy) - card(p - e.yxy),
                          card(p + e.yyx) - card(p - e.yyx)));
  }

  // esfera de luz; "blur" grande = vista a través del vidrio esmerilado
  vec3 orb(vec2 p, vec2 c, float r, float blur, vec3 col){
    float d = length(p - c);
    float disc = smoothstep(r + blur, r - blur, d);
    float shade = 0.55 + 0.75 * clamp(0.5 + (p.y - c.y - (p.x - c.x)) / (2.6 * r), 0.0, 1.0);
    return col * (disc * shade + 0.16 * exp(-2.2 * max(d - r, 0.0)));
  }
  vec3 background(vec2 p, float blur){
    float t = uTime * 0.35;
    vec3 col = mix(vec3(0.012, 0.016, 0.035), vec3(0.030, 0.045, 0.085), exp(-0.18 * dot(p, p)));
    col += orb(p, vec2(-0.95 + 0.10 * sin(t),       1.02 + 0.08 * cos(t * 1.3)), 0.62, blur, vec3(0.06, 0.78, 0.34));
    col += orb(p, vec2( 1.02 + 0.08 * cos(t * 0.9), -0.82 + 0.12 * sin(t)),      0.70, blur, vec3(0.46, 0.12, 0.90));
    col += orb(p, vec2( 0.98 + 0.06 * sin(t * 1.7),  0.60 + 0.10 * cos(t)),      0.24, blur, vec3(0.05, 0.55, 0.95));
    col += orb(p, vec2(-0.90 + 0.07 * cos(t * 1.1), -1.30 + 0.06 * sin(t * 1.5)),0.30, blur, vec3(0.95, 0.22, 0.52));
    return col;
  }

  // estudio de fotografía: dos tiras de luz y un foco arriba, que se ven reflejados en el vidrio
  float softbox(vec3 d){
    float s = d.x + 0.45 * d.y;
    float a = exp(-pow((s - 0.30) / 0.085, 2.0));
    float b = 0.7 * exp(-pow((s + 0.36) / 0.028, 2.0));
    float c = 0.8 * exp(-pow((s - uSweep) / 0.11, 2.0));   // destello que cruza al aparecer
    return a + b + c;
  }
  vec3 studio(vec3 d){
    return vec3(1.0, 0.97, 0.93) * softbox(d) + vec3(0.35, 0.5, 0.9) * pow(max(d.y, 0.0), 2.0) * 0.8;
  }

  void main(){
    vec2 q = (gl_FragCoord.xy - uCenter) / uScale;
    vec3 ro = vec3(0.0, 0.0, CAM), rd = normalize(vec3(q, 0.0) - ro);
    vec3 o = ro * uRot, d = rd * uRot;                      // el rayo visto desde la carta

    // fondo + halo de colores alrededor de la carta
    vec3 col = background(q, 0.035);
    float tz = -o.z / (abs(d.z) < 1e-4 ? 1e-4 : d.z);
    vec2 flatP = (o + d * tz).xy;
    float away = max(rect(flatP), 0.0);
    col += rainbow(atan(flatP.y, flatP.x) / 6.28318 + uTime * 0.12) * exp(-6.5 * away) * 0.30 * step(0.0, tz);

    // ¿toca la carta?
    vec3 inv = 1.0 / d, box = vec3(HALF, THICK);
    vec3 t0 = (-box - o) * inv, t1 = (box - o) * inv;
    vec3 lo = min(t0, t1), hi = max(t0, t1);
    float tin = max(max(lo.x, lo.y), lo.z), tout = min(min(hi.x, hi.y), hi.z);
    float px = 1.4 / uScale, cover = 0.0;
    vec3 p = o;
    if (tout > tin - px) {
      float t = tin - px, best = 1e3, bestT = t;
      for (int i = 0; i < 48; i++) {
        float h = card(o + d * t);
        if (h < best) { best = h; bestT = t; }
        if (h < 0.0006 || t > tout + px) break;
        t += max(h, 0.0015);
      }
      cover = clamp(1.0 - best / px, 0.0, 1.0);             // bordes suaves
      p = o + d * bestT;
    }

    if (cover > 0.0) {
      vec3 n = normalAt(p);
      // un poco de curva, para que la luz se deslice por la cara como en un lente
      vec3 nl = normalize(n + vec3(p.x * 0.085, p.y * 0.05, 0.0) * sign(n.z));
      vec3 N = uRot * nl;

      // refracción: entra, cruza el vidrio y sale
      vec3 r1 = refract(d, nl, 1.0 / 1.48);
      vec3 e = p - n * 0.012;
      for (int i = 0; i < 24; i++) {
        float h = card(e);
        if (h > -0.001) break;
        e += r1 * max(-h, 0.006);
      }
      vec3 n2 = normalAt(e);
      vec3 r2 = refract(r1, -n2, 1.48);
      if (dot(r2, r2) < 0.01) r2 = reflect(r1, -n2);
      vec3 P = uRot * e, D = uRot * r2;
      float k = (BACK - P.z) / min(D.z, -0.12);
      vec2 behind = (P.xy + D.xy * k) * (CAM / (CAM - BACK));
      vec2 bend = clamp(behind - q, -1.2, 1.2);
      vec2 grain = vec2(hash(gl_FragCoord.xy), hash(gl_FragCoord.yx + 7.0)) - 0.5;
      bend += grain * 0.05;

      // vidrio esmerilado con dispersión (cada color se dobla un poco distinto)
      vec3 glass;
      glass.r = background(q + bend * 0.86, 0.52).r;
      glass.g = background(q + bend * 1.00, 0.52).g;
      glass.b = background(q + bend * 1.16, 0.52).b;
      float diag = clamp(0.5 + 0.22 * (p.y - p.x), 0.0, 1.0);
      glass = glass * 0.80 + vec3(0.045, 0.058, 0.075) + vec3(0.085) * diag * diag;
      glass += grain.x * 0.025;

      // contenido impreso, un poco hundido dentro del vidrio (paralaje)
      float face = step(0.55, abs(n.z));
      vec3 c = p + d * (0.03 / max(abs(d.z), 0.35));
      vec2 uv = vec2(c.x / (2.0 * HALF.x) + 0.5, c.y / (2.0 * HALF.y) + 0.5);
      if (p.z < 0.0) uv.x = 1.0 - uv.x;
      vec4 ink = vec4(0.0);
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0)
        ink = texture2D(uTex, vec2(uv.x * 0.5 + (p.z < 0.0 ? 0.5 : 0.0), uv.y)) * face;

      vec3 refl = reflect(d, nl), R = uRot * refl;
      float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-d, nl), 0.0), 5.0);
      float light = softbox(R);

      // foil holográfico: cambia de color al inclinar la carta
      vec3 film = rainbow(0.42 * p.x + 0.30 * p.y + 1.7 * N.x + 1.3 * N.y);

      vec3 surf = mix(glass, ink.rgb, ink.a);
      surf += film * (0.035 + 0.30 * light) * face;
      surf += ink.a * film * 0.16;
      surf += studio(R) * (0.20 + 0.80 * fres) * (1.0 - 0.45 * ink.a);
      surf += studio(R) * (1.0 - face) * 0.55;              // canto pulido

      // marco de colores
      float edge = rect(p.xy);
      float line = smoothstep(0.022, 0.004, abs(edge + 0.038));
      vec3 frame = rainbow(atan(p.y, p.x) / 6.28318 + uTime * 0.12 + N.x * 0.8);
      surf = mix(surf, frame * 1.15 + 0.12, line * 0.92);
      surf += frame * smoothstep(-0.20, -0.03, edge) * 0.13;
      surf += vec3(0.9) * smoothstep(0.012, 0.0, abs(edge + 0.008)) * (0.25 + 0.75 * diag);

      col = mix(col, surf, cover);
    }

    col = mix(col, 1.0 - exp(-col * 1.9), step(0.75, max(col.r, max(col.g, col.b))) * 0.35);
    col += (hash(gl_FragCoord.xy + 3.0) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
  }`;

  let gl, canvas, slot, screen, loc, ready = null;
  let raf = 0, t0 = 0, quality = 1.75, slow = 0, last = 0;
  let spin = 0, spinV = 0, tilt = 0, tiltGoal = 0, drag = null;
  const gyro = { x: 0, y: 0, base: null };

  // ---------- lo que va impreso en la carta ----------
  function logo(c, x, y, r) {
    c.save();
    c.translate(x, y); c.scale(r, r);
    c.fillStyle = '#1ed760';
    c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#08130d'; c.lineCap = 'round';
    [[-.60, -.27, .03, -.50, .62, -.12, .19], [-.52, .07, .01, -.12, .50, .18, .155], [-.47, .37, -.02, .22, .40, .46, .125]]
      .forEach(([ax, ay, bx, by, ex, ey, w]) => { c.lineWidth = w; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(bx, by, ex, ey); c.stroke(); });
    c.restore();
  }

  function art() {
    const W = 720, H = 1008, a = document.createElement('canvas');
    a.width = W * 2; a.height = H;
    const c = a.getContext('2d');
    const text = (s, x, y, size, color = '#fff') => {
      c.font = `700 ${size}px Fredoka, system-ui, sans-serif`;
      c.fillStyle = color; c.textAlign = 'center';
      c.fillText(s, x, y);
    };
    const foil = c.createLinearGradient(190, 0, 530, 0);
    ['#ff8fc0', '#ffd27a', '#8dffb0', '#7fe0ff', '#c3a2ff'].forEach((col, i) => foil.addColorStop(i / 4, col));
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
    c.letterSpacing = '10px';
    text('¡BUENÍSIMO!', W / 2, 122, 50, foil);
    c.letterSpacing = '0px';
    logo(c, W / 2, 342, 148);
    text('1 año', W / 2, 688, 200);
    text('Spotify Premium', W / 2, 786, 68);
    text('Para Vale', W / 2, 924, 46, 'rgba(255,255,255,.82)');
    logo(c, W * 1.5, 420, 180);
    text('Feliz Navidad', W * 1.5, 760, 76);
    return a;
  }

  // ---------- WebGL ----------
  async function build(el) {
    canvas = el;
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

    loc = {};
    ['uRes', 'uCenter', 'uScale', 'uTime', 'uSweep', 'uRot'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });

    if (window.FontFace) {
      const font = new FontFace('Fredoka', 'url(fonts/Fredoka-700.ttf)', { weight: '700' });
      try { document.fonts.add(await font.load()); } catch (e) { /* se usa la letra del sistema */ }
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) {
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    return true;
  }

  function prepare(el) {
    ready = ready || build(el).catch((e) => { console.warn(e); return false; });
    return ready;
  }

  // ---------- movimiento ----------
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const t = Math.max(0, now - t0) / 1000, dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    // si el celular no aguanta, baja la resolución
    slow = now - last > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 30 && quality > 1.1) { quality -= 0.35; slow = 0; }
    last = now;

    const dpr = Math.min(window.devicePixelRatio || 1, quality);
    const W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); }

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = still ? 1 : Math.min(1, t / 2), ease = 1 - (1 - p) ** 3;

    if (!drag) {                                   // suelta: sigue girando y vuelve de frente
      const home = Math.round(spin / (Math.PI * 2)) * Math.PI * 2;
      spinV += (home - spin) * 14 * dt;
      spinV *= Math.pow(0.08, dt);
      spin += spinV * dt;
      tiltGoal *= Math.pow(0.05, dt);
    }
    tilt += (tiltGoal - tilt) * Math.min(1, dt * 10);

    const idle = still || drag ? 0 : ease;
    const ry = spin + (1 - ease) * Math.PI * 3 + idle * 0.30 * Math.sin(t * 0.75) + gyro.x;
    const rx = tilt + idle * 0.11 * Math.sin(t * 1.05 + 1) + gyro.y;
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    // Rx * Ry, por columnas
    const rot = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];

    const box = slot.getBoundingClientRect(), view = canvas.getBoundingClientRect();
    gl.uniform2f(loc.uRes, W, H);
    gl.uniform2f(loc.uCenter, (box.left + box.width / 2 - view.left) * dpr, H - (box.top + box.height / 2 - view.top) * dpr);
    gl.uniform1f(loc.uScale, (box.width / 2) * dpr * (0.45 + 0.55 * ease));
    gl.uniform1f(loc.uTime, t);
    gl.uniform1f(loc.uSweep, t < 1.3 ? -2 : -1.2 + (t - 1.3) * 1.8);
    gl.uniformMatrix3fv(loc.uRot, false, rot);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function input(el) {
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a')) return;
      drag = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      spinV = 0;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.012, dy = (e.clientY - drag.y) * 0.006;
      spin += dx;
      spinV = dx / Math.max(0.008, (e.timeStamp - drag.at) / 1000);
      tiltGoal = Math.max(-0.6, Math.min(0.6, tiltGoal + dy));
      drag = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    });
    const up = () => { drag = null; spinV = Math.max(-14, Math.min(14, spinV)); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    // en Android la carta también sigue la inclinación del celular
    addEventListener('deviceorientation', (e) => {
      if (e.gamma === null || !raf) return;
      gyro.base = gyro.base || { g: e.gamma, b: e.beta };
      const clamp = (v) => Math.max(-0.4, Math.min(0.4, v * 0.012));
      gyro.x = clamp(e.gamma - gyro.base.g);
      gyro.y = clamp(e.beta - gyro.base.b);
    });
  }

  let wired = false;
  async function start(el, place, area) {
    const run = (ready && canvas === el) ? ready : prepare(el);
    slot = place; screen = area;
    if (!wired) { input(screen); wired = true; }
    const mine = ++session;
    if (!(await run) || mine !== session) return false;
    spin = spinV = tilt = tiltGoal = 0; drag = null; gyro.base = null; gyro.x = gyro.y = 0;
    t0 = last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    return true;
  }

  let session = 0;
  function stop() { session++; cancelAnimationFrame(raf); raf = 0; }

  return { prepare, start, stop };
})();
