/* =========================================================
   Regalo de Navidad · ruleta
   ---------------------------------------------------------
   Todo lo que quieras cambiar (nombre, premios, precios)
   está en el bloque CONFIG de aquí abajo.
   ========================================================= */
(() => {
  'use strict';

  /* ================== CONFIG ================== */
  const CONFIG = {
    nombre: 'Vale',          // nombre de tu prima (sale en la tarjeta)
    mensajeFinal: 'Feliz Navidad ❤️',
  };

  // Orden en el que aparecen en la ruleta (en sentido de las manecillas del reloj).
  // `fake`: el premio donde "cae" la ruleta primero (el McLaren).
  // `real`: el premio de verdad (Spotify). Deben quedar uno al lado del otro.
  // Temas de color: green | red | cream | gold
  const PRIZES = [
    { id: 'ipad',    lines: ['iPad'],                price: '$499',       img: 'img/ipad.jpg',    icon: 'tablet', theme: 'green' },
    { id: 'sephora', lines: ['Sephora', 'makeup'],   price: '$150',       img: 'img/sephora.jpg', icon: '💄',     theme: 'red'   },
    { id: 'chicle',  lines: ['Un chicle'],           price: '$0.50',      img: 'img/chicle.jpg',  icon: '🍬',     theme: 'cream' },
    { id: 'spotify', lines: ['Spotify', 'Premium'],  price: '$144',       img: 'img/spotify.jpg', icon: '🎧',     theme: 'green', real: true },
    { id: 'mclaren', lines: ['McLaren', 'Senna'],    price: '$1,000,000', img: 'img/mclaren.jpg', icon: '🏎️',     theme: 'gold',  fake: true },
    { id: 'iphone',  lines: ['iPhone', 'nuevo'],     price: '$1,199',     img: 'img/iphone.jpg',  icon: '📱',     theme: 'red'   },
    { id: 'bershka', lines: ['Ropa', 'Bershka'],     price: '$120',       img: 'img/bershka.jpg', icon: '👗',     theme: 'green' },
    { id: 'sweet',   lines: ['Sweet and', 'Coffee'], price: '$5',         img: 'img/sweet.jpg',   icon: '☕',     theme: 'cream' },
    { id: 'lapiz',   lines: ['Lápiz', 'SquareNet'],  price: '$1',         img: 'img/lapiz.jpg',   icon: '✏️',     theme: 'red'   },
  ];
  // `img`: foto del premio (carpeta img/). Si no carga, se usa el emoji de `icon`.
  // Opcional por premio: `focus: [x, y]` (0‑1) y `zoom` para encuadrar el círculo.
  /* ============================================= */

  const TAU = Math.PI * 2;
  const N = PRIZES.length;
  const SEG = 360 / N;                                   // grados por casilla
  const FAKE = PRIZES.findIndex((p) => p.fake);
  const REAL = PRIZES.findIndex((p) => p.real);
  const FONT = '"Fredoka", "Segoe UI", system-ui, sans-serif';
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (id) => document.getElementById(id);
  const app = $('app'), wrap = $('wheelWrap'), rot = $('wheelRot'), wcv = $('wheel');
  const pointer = $('pointer'), banner = $('banner'), bTitle = $('bTitle'), bSub = $('bSub');
  const nudgeEl = $('nudge'), bupEl = $('bup'), againBtn = $('again'), muteBtn = $('mute');

  const mod = (a, n) => ((a % n) + n) % n;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);

  const ease = {
    outCubic: (p) => 1 - Math.pow(1 - p, 3),
    outQuad: (p) => 1 - (1 - p) * (1 - p),
    inOutCubic: (p) => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    outBack: (p, s = 1.35) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
  };

  function tween(dur, fn, easing = (p) => p) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        fn(easing(p), p);
        if (p < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  let phase = 'intro';
  const setPhase = (p) => { phase = p; app.dataset.phase = p; };

  /* =====================================================
     SONIDO (todo sintetizado, sin archivos)
     ===================================================== */
  const sfx = (() => {
    let ctx = null, master = null, muted = false;
    const init = () => {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
    };
    const unlock = () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
    const tone = (f0, f1, dur, type = 'sine', vol = .1, delay = 0) => {
      if (!ctx || muted) return;
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + .02);
    };
    const whoosh = () => {
      if (!ctx || muted) return;
      const dur = .9, t = ctx.currentTime;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2600, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      src.connect(f); f.connect(g); g.connect(master); src.start(t);
    };
    return {
      unlock,
      setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : .9; },
      get muted() { return muted; },
      whoosh,
      tick() { tone(rand(1250, 1500), 800, .045, 'triangle', .07); },
      pop() { tone(240, 640, .16, 'sine', .28); tone(900, 280, .1, 'triangle', .1, .02); },
      win() { [523, 659, 784].forEach((f, i) => tone(f, f * 1.003, .28, 'triangle', .12, i * .09)); },
      fanfare() {
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, f * 1.004, .5, 'triangle', .13, i * .11));
        [2093, 2637, 3136, 2637, 3136, 4186].forEach((f, i) => tone(f, f, .22, 'sine', .05, .5 + i * .07));
      },
    };
  })();

  muteBtn.addEventListener('click', () => {
    sfx.unlock();
    sfx.setMuted(!sfx.muted);
    muteBtn.textContent = sfx.muted ? '🔇' : '🔊';
  });

  const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* nada */ } };

  /* =====================================================
     DECORACIÓN: estrellas, luces, focos de la ruleta
     ===================================================== */
  (function buildStars() {
    const box = $('stars');
    for (let i = 0; i < 34; i++) {
      const s = document.createElement('i');
      s.style.left = rand(0, 100) + '%';
      s.style.top = rand(0, 78) + '%';
      s.style.animationDelay = rand(0, 3) + 's';
      s.style.animationDuration = rand(2, 4.5) + 's';
      box.appendChild(s);
    }
  })();

  function buildLights() {
    const box = $('lights');
    box.innerHTML = '';
    const w = window.innerWidth;
    const n = Math.max(5, Math.round(w / 58));
    const sw = w / n;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} 70`);
    svg.setAttribute('preserveAspectRatio', 'none');
    let d = 'M0 6';
    for (let k = 0; k < n; k++) d += ` Q ${k * sw + sw / 2} 32 ${(k + 1) * sw} 6`;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
    box.appendChild(svg);
    const colors = ['#ff3b5c', '#ffd54a', '#2ee59d', '#4cc3ff', '#ff8a3d'];
    for (let k = 0; k < n; k++) {
      const b = document.createElement('i');
      b.className = 'lb';
      b.style.left = (k * sw + sw / 2) + 'px';
      b.style.top = '17px';
      b.style.setProperty('--c', colors[k % colors.length]);
      b.style.animationDelay = (-rand(0, 1.7)).toFixed(2) + 's';
      box.appendChild(b);
    }
  }
  buildLights();

  (function buildBulbs() {
    const box = $('bulbs');
    const count = 28;
    for (let i = 0; i < count; i++) {
      const b = document.createElement('i');
      b.className = 'bulb';
      b.style.setProperty('--a', (i * 360 / count) + 'deg');
      box.appendChild(b);
    }
  })();

  /* =====================================================
     NIEVE
     ===================================================== */
  const snow = (() => {
    const cv = $('snow'), ctx = cv.getContext('2d');
    let w = 0, h = 0, dpr = 1, flakes = [];
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      const count = REDUCED ? 25 : Math.min(120, Math.round(w / 4));
      flakes = Array.from({ length: count }, () => mk(true));
    };
    const mk = (anywhere) => ({
      x: rand(0, w), y: anywhere ? rand(0, h) : -10,
      r: rand(1, 3.6), v: rand(18, 58), d: rand(0, TAU), s: rand(.4, 1.4),
    });
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.d += dt * f.s;
        f.y += f.v * dt * (0.5 + f.r / 3);
        f.x += Math.sin(f.d) * 14 * dt;
        if (f.y > h + 8) Object.assign(f, mk(false), { x: rand(0, w) });
        ctx.globalAlpha = .35 + f.r / 6;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
      }
      requestAnimationFrame(loop);
    };
    resize();
    requestAnimationFrame(loop);
    return { resize };
  })();

  /* =====================================================
     CONFETI
     ===================================================== */
  const confetti = (() => {
    const cv = $('confetti'), ctx = cv.getContext('2d');
    let w = 0, h = 0, dpr = 1;
    const parts = [];
    let running = false, raining = false, last = 0;
    const COLORS = ['#ffd54a', '#fff1a8', '#ff3b5c', '#2ee59d', '#1ed760', '#ffffff', '#ff8a3d', '#4cc3ff'];
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
    };
    const add = (x, y, vx, vy) => {
      if (parts.length > 700) return;
      parts.push({
        x, y, vx, vy,
        rot: rand(0, TAU), vr: rand(-9, 9),
        w: rand(6, 12), h: rand(4, 8),
        tilt: rand(0, TAU), vt: rand(4, 11),
        c: COLORS[(Math.random() * COLORS.length) | 0],
        round: Math.random() < .22, life: 0,
      });
    };
    const burst = (x, y, count = 120, power = 620, angle = -Math.PI / 2, spread = TAU) => {
      if (REDUCED) count = Math.round(count / 3);
      for (let i = 0; i < count; i++) {
        const a = angle + rand(-spread / 2, spread / 2);
        const sp = rand(.3, 1) * power;
        add(x, y, Math.cos(a) * sp, Math.sin(a) * sp);
      }
      start();
    };
    const rain = (on) => { raining = on; if (on) start(); };
    const start = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
    const loop = (now) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (raining && !REDUCED && Math.random() < .55) {
        add(rand(0, w), -12, rand(-40, 40), rand(60, 160));
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        p.vy += 520 * dt;
        p.vx *= Math.pow(.2, dt);
        p.vy *= Math.pow(.45, dt);
        if (p.vy > 190) p.vy = 190 + (p.vy - 190) * .9;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt; p.tilt += p.vt * dt;
        if (p.y > h + 20) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h * .6, 0, TAU); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (parts.length || raining) requestAnimationFrame(loop); else { running = false; ctx.clearRect(0, 0, w, h); }
    };
    resize();
    return { resize, burst, rain };
  })();

  /* =====================================================
     RULETA: dibujo
     ===================================================== */
  const THEMES = {
    green: { a: '#0a5a37', b: '#18b36d', text: '#ffffff', tagBg: '#fff4d6', tagText: '#8f0c24', hole: '#d6b567' },
    red:   { a: '#860a21', b: '#e8253f', text: '#ffffff', tagBg: '#fff4d6', tagText: '#8f0c24', hole: '#d6b567' },
    cream: { a: '#ecd8a6', b: '#fffaf0', text: '#8f0c24', tagBg: '#0f7a4a', tagText: '#ffffff', hole: '#06351f' },
    gold:  { a: '#b36d14', b: '#ffe083', text: '#3a1800', tagBg: '#8f0c24', tagText: '#ffe9a0', hole: '#43040f' },
  };

  const wctx = wcv.getContext('2d');
  let S = 0, dpr = 1;

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTablet(ctx, u) {
    const w = u * .95, h = u * 1.3;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = u * .2; ctx.shadowOffsetY = u * .06;
    rr(ctx, -w / 2, -h / 2, w, h, u * .14);
    ctx.fillStyle = '#2b2f3a'; ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#9be7ff'); g.addColorStop(.55, '#7a7bff'); g.addColorStop(1, '#ff8fd0');
    rr(ctx, -w / 2 + u * .08, -h / 2 + u * .08, w - u * .16, h - u * .16, u * .08);
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(0, h / 2 - u * .045, u * .018, 0, TAU); ctx.fill();
  }

  // ---- fotos de los premios ----
  PRIZES.forEach((p) => {
    p.state = 'none';
    if (!p.img) return;
    p.state = 'loading';
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { p.state = 'ok'; draw(hiIdx, hiDim); };
    im.onerror = () => { p.state = 'err'; draw(hiIdx, hiDim); };
    im.src = p.img;
    p.image = im;
  });

  function drawBadge(ctx, p, r) {
    // aro dorado
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = r * .28; ctx.shadowOffsetY = r * .1;
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#fff6c0'); g.addColorStop(.5, '#e8a935'); g.addColorStop(1, '#8a5a0c');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.restore();

    const ri = r * .87;
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, ri, 0, TAU); ctx.clip();
    if (p.state === 'ok') {
      const im = p.image, iw = im.naturalWidth, ih = im.naturalHeight;
      const side = Math.min(iw, ih) / (p.zoom || 1);
      const fx = (p.focus ? p.focus[0] : .5) * iw, fy = (p.focus ? p.focus[1] : .5) * ih;
      const sx = Math.max(0, Math.min(iw - side, fx - side / 2));
      const sy = Math.max(0, Math.min(ih - side, fy - side / 2));
      ctx.fillStyle = '#fff'; ctx.fillRect(-ri, -ri, ri * 2, ri * 2);
      ctx.drawImage(im, sx, sy, side, side, -ri, -ri, ri * 2, ri * 2);
    } else {
      ctx.fillStyle = p.state === 'loading' ? 'rgba(255,255,255,.25)' : '#fff6dd';
      ctx.fillRect(-ri, -ri, ri * 2, ri * 2);
      if (p.state !== 'loading') {
        if (p.icon === 'tablet') drawTablet(ctx, ri * .9);
        else {
          ctx.font = `${ri * 1.15}px ${EMOJI}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(p.icon, 0, ri * .05);
        }
      }
    }
    ctx.restore();
    // borde fino interior + brillo
    ctx.beginPath(); ctx.arc(0, 0, ri, 0, TAU);
    ctx.lineWidth = Math.max(1, r * .05); ctx.strokeStyle = 'rgba(90,50,0,.6)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, ri * .93, Math.PI * 1.1, Math.PI * 1.6);
    ctx.lineWidth = Math.max(1, r * .07); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function draw(hi = -1, dim = 0) {
    if (!S) return;
    const ctx = wctx, s = S, c = s / 2, R = c - .5, segR = TAU / N;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, s, s);

    // 1) casillas
    for (let i = 0; i < N; i++) {
      const th = THEMES[PRIZES[i].theme];
      const a0 = -Math.PI / 2 + i * segR;
      const g = ctx.createRadialGradient(c, c, R * .15, c, c, R);
      g.addColorStop(0, th.a); g.addColorStop(1, th.b);
      ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, a0, a0 + segR); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
    }

    // 2) divisiones doradas
    ctx.lineWidth = Math.max(1.5, R * .012);
    ctx.strokeStyle = 'rgba(255,240,190,.9)';
    for (let j = 0; j < N; j++) {
      const b = -Math.PI / 2 + j * segR;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(b) * R * .2, c + Math.sin(b) * R * .2);
      ctx.lineTo(c + Math.cos(b) * R, c + Math.sin(b) * R);
      ctx.stroke();
    }

    // 3) contenido de cada casilla
    for (let i = 0; i < N; i++) {
      const p = PRIZES[i], th = THEMES[p.theme];
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(-Math.PI / 2 + (i + .5) * segR);

      // foto del premio (cerca del borde; "de pie" cuando la casilla queda arriba)
      ctx.save();
      ctx.translate(R * .835, 0);
      ctx.rotate(Math.PI / 2);
      drawBadge(ctx, p, R * .125);
      ctx.restore();

      // nombre + etiqueta de precio
      let fs = R * .084;
      const maxW = R * .40;
      ctx.font = `700 ${fs}px ${FONT}`;
      const widest = Math.max(...p.lines.map((t) => ctx.measureText(t).width));
      if (widest > maxW) fs *= maxW / widest;

      const lineH = fs * 1.12, gap = fs * .42, tagH = fs * 1.5;
      const total = p.lines.length * lineH + gap + tagH;
      const cx = R * .505;
      let y = -total / 2 + lineH / 2;

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${fs}px ${FONT}`;
      ctx.fillStyle = th.text;
      ctx.shadowColor = th.text === '#ffffff' ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.5)';
      ctx.shadowBlur = fs * .25; ctx.shadowOffsetY = fs * .08;
      for (const line of p.lines) { ctx.fillText(line, cx, y); y += lineH; }
      ctx.shadowColor = 'transparent';

      // etiqueta de precio
      let pf = fs * .92;
      ctx.font = `700 ${pf}px ${FONT}`;
      const holeR = tagH * .17, padX = pf * .55;
      let tw = ctx.measureText(p.price).width + padX * 2 + holeR * 2.4;
      const maxTag = R * .42;
      if (tw > maxTag) { pf *= maxTag / tw; ctx.font = `700 ${pf}px ${FONT}`; tw = maxTag; }
      const tx = cx - tw / 2, ty = y - lineH / 2 + gap;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = fs * .3; ctx.shadowOffsetY = fs * .12;
      rr(ctx, tx, ty, tw, tagH, tagH * .3);
      ctx.fillStyle = th.tagBg; ctx.fill();
      ctx.restore();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(tx + holeR * 2, ty + tagH / 2, holeR, 0, TAU);
      ctx.fillStyle = th.hole; ctx.fill();
      ctx.fillStyle = th.tagText;
      ctx.textAlign = 'left';
      ctx.fillText(p.price, tx + holeR * 3.6, ty + tagH / 2 + pf * .04);
      ctx.restore();
    }

    // 4) atenuar las demás + resaltar la elegida
    if (hi >= 0 && dim > 0) {
      for (let i = 0; i < N; i++) {
        if (i === hi) continue;
        const a0 = -Math.PI / 2 + i * segR;
        ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, a0, a0 + segR); ctx.closePath();
        ctx.fillStyle = `rgba(6,10,12,${.55 * dim})`; ctx.fill();
      }
      const a0 = -Math.PI / 2 + hi * segR;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R - 1, a0, a0 + segR); ctx.closePath();
      ctx.lineWidth = Math.max(3, R * .03);
      ctx.strokeStyle = `rgba(255,240,150,${dim})`;
      ctx.shadowColor = `rgba(255,225,110,${dim})`; ctx.shadowBlur = R * .09;
      ctx.stroke();
      ctx.restore();
    }

    // 5) clavitos dorados en el borde
    for (let j = 0; j < N; j++) {
      const b = -Math.PI / 2 + j * segR;
      const px = c + Math.cos(b) * (R - R * .05), py = c + Math.sin(b) * (R - R * .05);
      const pr = R * .032;
      const g = ctx.createRadialGradient(px - pr * .3, py - pr * .3, pr * .1, px, py, pr);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.45, '#f6d36a'); g.addColorStop(1, '#8a5a0c');
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = pr; ctx.shadowOffsetY = pr * .3;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fillStyle = g; ctx.fill();
      ctx.restore();
    }
  }

  function sizeWheel() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    S = wcv.offsetWidth;
    if (!S) return;
    wcv.width = wcv.height = Math.round(S * dpr);
    draw(hiIdx, hiDim);
  }

  let hiIdx = -1, hiDim = 0;
  async function highlight(idx) {
    hiIdx = idx; hiDim = 0;
    await tween(520, (e) => { hiDim = e; draw(hiIdx, hiDim); }, ease.outQuad);
  }
  function clearHighlight() { hiIdx = -1; hiDim = 0; draw(); }

  /* =====================================================
     RULETA: giro, "clics" y flecha
     ===================================================== */
  let theta = 0;           // grados, sentido horario
  let lastSeg = null;
  let pAng = 0, pRaf = 0, pLast = 0, pDir = 1;

  function setTheta(t) {
    theta = t;
    rot.style.transform = `rotate(${t}deg)`;
    const idx = Math.floor(mod(-t, 360) / SEG);
    if (lastSeg !== null && idx !== lastSeg) onPeg();
    lastSeg = idx;
  }

  function onPeg() {
    sfx.tick();
    buzz(6);
    pAng = -pDir * 24;
    if (!pRaf) { pLast = performance.now(); pRaf = requestAnimationFrame(pointerStep); }
  }
  function pointerStep(now) {
    const dt = Math.min(.05, (now - pLast) / 1000); pLast = now;
    pAng *= Math.pow(.0009, dt);
    if (Math.abs(pAng) < .15) pAng = 0;
    pointer.style.transform = `rotate(${pAng}deg)`;
    pRaf = pAng ? requestAnimationFrame(pointerStep) : 0;
  }

  // desfase aleatorio dentro de la casilla (para que no caiga siempre exactamente al centro)
  let landOffset = 0;

  async function spin() {
    landOffset = rand(-.26, .26);
    const targetPhi = (FAKE + .5 + landOffset) * SEG;
    const base = mod(-targetPhi, 360);

    theta = mod(theta, 360);
    let final = base;
    while (final < theta + 360 * 5.5) final += 360;

    pDir = 1;
    sfx.whoosh();
    const start = theta;
    // pequeño "jalón" hacia atrás antes de arrancar
    await tween(380, (e) => setTheta(start - 16 * e), ease.outQuad);
    const from = start - 16;
    await tween(REDUCED ? 3200 : 6600, (e) => setTheta(from + (final - from) * e), ease.outCubic);
    theta = mod(theta, 360);
    rot.style.transform = `rotate(${theta}deg)`;
  }

  /* =====================================================
     DEDO QUE EMPUJA LA RULETA
     ===================================================== */
  async function nudge() {
    // casillas a desplazar (negativo = hacia las de menor índice)
    let d = REAL - FAKE;
    if (d > N / 2) d -= N;
    if (d < -N / 2) d += N;
    const dir = d < 0 ? 1 : -1;                  // giro de la ruleta: 1 = horario
    const delta = -d * SEG;                      // cambio total de theta (grados)
    const W = wrap.offsetWidth;
    const rF = W * .32;                          // radio donde apoya el dedo
    const a0 = -dir * 52;                        // ángulo inicial (desde arriba, horario)
    const left = dir < 0;                        // empuja en sentido antihorario → dedo 👈

    nudgeEl.textContent = left ? '👈' : '👉';
    nudgeEl.classList.toggle('left-handed', left);

    const place = (alpha, scale, opacity) => {
      const rad = alpha * Math.PI / 180;
      nudgeEl.style.left = (W / 2 + Math.sin(rad) * rF) + 'px';
      nudgeEl.style.top = (W / 2 - Math.cos(rad) * rF) + 'px';
      nudgeEl.style.setProperty('--rot', (left ? alpha + 180 : alpha) + 'deg');
      nudgeEl.style.setProperty('--s', scale);
      nudgeEl.style.opacity = opacity;
    };

    // 1) aparece
    place(a0 - dir * 24, .3, 0);
    await tween(420, (e) => place(a0 - dir * 24 * (1 - e), .3 + .7 * e, Math.min(1, e * 1.6)), (p) => ease.outBack(p, 1.6));
    // 2) se apoya (un "tic" antes de empujar)
    await wait(260);
    await tween(220, (e) => place(a0 + dir * -4 * Math.sin(e * Math.PI), 1 - .1 * Math.sin(e * Math.PI), 1));
    await wait(120);
    // 3) ¡bup!
    pDir = dir;
    sfx.pop();
    bupEl.classList.remove('go'); void bupEl.offsetWidth; bupEl.classList.add('go');
    const t0 = theta;
    await tween(1000, (e) => {
      setTheta(t0 + dir * Math.abs(delta) * e);
      place(a0 + dir * Math.abs(delta) * Math.min(1, e), 1, 1);
    }, (p) => ease.outBack(p, 1.15));
    theta = mod(theta, 360);
    rot.style.transform = `rotate(${theta}deg)`;
    // 4) se va
    const aEnd = a0 + dir * Math.abs(delta);
    await wait(180);
    await tween(380, (e) => place(aEnd + dir * 14 * e, 1 - .25 * e, 1 - e), ease.outQuad);
    nudgeEl.style.opacity = 0;
  }

  /* =====================================================
     MENSAJES
     ===================================================== */
  function say(title, sub = '') {
    bTitle.innerHTML = title;
    bSub.innerHTML = sub;
    banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
  }

  const heroEl = $('hero'), heroImg = $('heroImg'), heroPrice = $('heroPrice');
  function showHero(idx) {
    const p = PRIZES[idx];
    if (!p.img || p.state !== 'ok') return;
    heroImg.src = p.img;
    heroImg.alt = p.lines.join(' ');
    heroPrice.textContent = p.price;
    heroEl.classList.remove('out'); void heroEl.offsetWidth; heroEl.classList.add('in');
  }
  async function hideHero() {
    if (!heroEl.classList.contains('in')) return;
    heroEl.classList.remove('in'); void heroEl.offsetWidth; heroEl.classList.add('out');
    await wait(460);
    heroEl.classList.remove('out');
  }

  function wheelCenter() {
    const r = wrap.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /* =====================================================
     SECUENCIA PRINCIPAL
     ===================================================== */
  async function play() {
    if (phase !== 'intro') return;
    sfx.unlock();
    setPhase('spinning');
    say('¡Suerte! 🍀', 'a ver qué te toca…');
    await spin();

    // cae en el McLaren
    setPhase('landed');
    sfx.win();
    buzz([30, 40, 30]);
    const c = wheelCenter();
    confetti.burst(c.x, c.y, 140, 700);
    highlight(FAKE);
    const fake = PRIZES[FAKE];
    showHero(FAKE);
    say(`¡¡${fake.lines.join(' ')}!! 🏎️💨`, 'un auto de otro planeta 😎');
    await wait(2900);

    await hideHero();
    say('Jajaja… espera 👀', 'no tan rápido');
    await wait(1100);

    // el dedito la mueve al de al lado
    setPhase('nudge');
    await nudge();
    clearHighlight();
    setPhase('landed');
    highlight(REAL);
    sfx.win();
    const c2 = wheelCenter();
    confetti.burst(c2.x, c2.y, 70, 520);
    say('Ok, ok… este sí 🎁', 'este es tu regalo de verdad');
    await wait(2300);

    reveal();
  }

  /* =====================================================
     REVELACIÓN: tarjeta 3D
     ===================================================== */
  const scene = $('scene'), cardEl = $('card'), shadowEl = $('cardShadow');
  const card = { active: false, ry: 0, rx: 0, vry: 0, drag: false, t: 0, last: 0, lx: 0, ly: 0, lt: 0 };

  (function buildCard() {
    for (let i = 0; i < 7; i++) {
      const e = document.createElement('div');
      e.className = 'edge';
      e.style.transform = `translateZ(${-4 + i * 1.33}px)`;
      cardEl.insertBefore(e, cardEl.firstChild);
    }
    const eq = $('eq');
    for (let i = 0; i < 13; i++) eq.appendChild(document.createElement('i'));
    $('cardName').textContent = CONFIG.nombre;
    $('cardValue').textContent = PRIZES[REAL].price;
    $('prizeMsg').textContent = CONFIG.mensajeFinal;
    $('kicker').textContent = `🎄 Para ${CONFIG.nombre} 🎄`;
    document.title = `🎄 Un regalo para ${CONFIG.nombre}`;
  })();

  function addSparkles() {
    scene.querySelectorAll('.sparkle').forEach((n) => n.remove());
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('span');
      s.className = 'sparkle';
      s.textContent = '✦';
      const side = i % 2 ? 1 : -1;
      s.style.left = (50 + side * rand(52, 78)) + '%';
      s.style.top = rand(-6, 100) + '%';
      s.style.fontSize = rand(12, 26) + 'px';
      s.style.animationDelay = rand(0, 1.8) + 's';
      s.style.animationDuration = rand(1.4, 2.6) + 's';
      scene.appendChild(s);
    }
  }

  const BASE = REDUCED ? .25 : .85;
  function cardFrame(now) {
    if (!card.active) return;
    const dt = Math.min(3, (now - card.last) / 16.667); card.last = now;
    card.t += dt;
    if (!card.drag) {
      const front = Math.cos(card.ry * Math.PI / 180);
      const target = BASE * (.35 + 2.2 * (1 - Math.max(0, front)));
      card.vry += (target - card.vry) * (1 - Math.pow(.97, dt));
      card.ry += card.vry * dt;
      card.rx += (Math.sin(card.t * .022) * 7 - card.rx) * Math.min(1, .05 * dt);
    }
    const r = card.ry * Math.PI / 180;
    cardEl.style.transform = `rotateX(${card.rx}deg) rotateY(${card.ry}deg)`;
    scene.style.setProperty('--sx', (50 + Math.sin(r) * 50 + card.rx * 1.2).toFixed(1) + '%');
    scene.style.setProperty('--hx', (50 + Math.sin(r + .6) * 50).toFixed(1) + '%');
    scene.style.setProperty('--hy', (50 + card.rx * 3 + Math.cos(r * 2) * 15).toFixed(1) + '%');
    scene.style.setProperty('--gx', (card.ry * .6).toFixed(1));
    scene.style.setProperty('--shx', (.35 + .65 * Math.abs(Math.cos(r))).toFixed(3));
    requestAnimationFrame(cardFrame);
  }

  scene.addEventListener('pointerdown', (e) => {
    card.drag = true; card.lx = e.clientX; card.ly = e.clientY; card.lt = performance.now();
    try { scene.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
  });
  scene.addEventListener('pointermove', (e) => {
    if (!card.drag) return;
    const now = performance.now();
    const dx = e.clientX - card.lx, dy = e.clientY - card.ly;
    card.ry += dx * .55;
    card.rx = Math.max(-32, Math.min(32, card.rx - dy * .3));
    card.vry = Math.max(-30, Math.min(30, (dx * .55) / Math.max(1, (now - card.lt) / 16.667)));
    card.lx = e.clientX; card.ly = e.clientY; card.lt = now;
  });
  const endDrag = () => { card.drag = false; };
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', endDrag);

  function reveal() {
    setPhase('reveal');
    sfx.fanfare();
    buzz([40, 60, 40, 60, 80]);
    addSparkles();
    card.ry = -40; card.rx = 0; card.vry = 22; card.t = 0; card.drag = false;
    card.last = performance.now(); card.active = true;
    requestAnimationFrame(cardFrame);

    const w = window.innerWidth, h = window.innerHeight;
    confetti.burst(w * .2, h * .75, 90, 900, -Math.PI / 2 - .4, 1.1);
    confetti.burst(w * .8, h * .75, 90, 900, -Math.PI / 2 + .4, 1.1);
    setTimeout(() => confetti.burst(w / 2, h * .4, 160, 760), 900);
    setTimeout(() => confetti.rain(true), 1600);
  }

  function reset() {
    confetti.rain(false);
    card.active = false;
    heroEl.classList.remove('in', 'out');
    clearHighlight();
    nudgeEl.style.opacity = 0;
    pointer.style.transform = '';
    setPhase('intro');
    say('Toca la ruleta', 'para ver qué te toca 🎁');
  }
  againBtn.addEventListener('click', () => { sfx.unlock(); reset(); });

  /* =====================================================
     EVENTOS
     ===================================================== */
  wrap.addEventListener('click', play);
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); }
  });

  let rz = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { sizeWheel(); snow.resize(); confetti.resize(); buildLights(); }, 120);
  });

  /* =====================================================
     ARRANQUE
     ===================================================== */
  sizeWheel();
  const fontsReady = document.fonts && document.fonts.load
    ? Promise.all([
        document.fonts.load(`700 16px "Fredoka"`),
        document.fonts.load(`500 16px "Fredoka"`),
        document.fonts.load(`700 16px "Xmas"`),
      ])
    : Promise.resolve();
  fontsReady.then(() => sizeWheel()).catch(() => {});
  window.addEventListener('load', sizeWheel);
})();
