// Sonidos generados en el navegador (Web Audio), sin archivos de audio.
window.Sonido = (() => {
  let ctx = null, out = null, tickBuf = null, noiseBuf = null;

  function buffer(seconds, sample) {
    const rate = ctx.sampleRate, b = ctx.createBuffer(1, Math.ceil(rate * seconds), rate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = sample(i / rate);
    return b;
  }

  // el celular solo deja sonar después de un toque: se llama desde el botón "Abrir caja"
  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
      // "tic" seco de apertura de caja: un golpe de ruido + un timbre metálico muy corto
      let prev = 0;
      const sin = (f, t) => Math.sin(2 * Math.PI * f * t);
      tickBuf = buffer(0.06, (t) => {
        const n = Math.random() * 2 - 1, sharp = n - prev;
        prev = n;
        return 0.45 * sharp * Math.exp(-t / 0.0016)
          + 0.42 * sin(2150, t) * Math.exp(-t / 0.0055)
          + 0.30 * sin(1230, t) * Math.exp(-t / 0.0090)
          + 0.20 * sin(340, t) * Math.exp(-t / 0.0110);
      });
      noiseBuf = buffer(3.4, () => Math.random() * 2 - 1);
    }
    if (ctx.state !== 'running') ctx.resume();
  }

  function play(buf, volume, when = 0) {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; gain.gain.value = volume;
    src.connect(gain).connect(out);
    src.start(ctx.currentTime + when);
    return { src, gain };
  }

  function note(freq, at, length, volume, type = 'sine') {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + at;
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(out);
    osc.start(t); osc.stop(t + length + 0.05);
  }

  const tick = () => { if (ctx) play(tickBuf, 0.65); };

  // cerrojo de la caja al abrir
  function open() {
    if (!ctx) return;
    play(tickBuf, 0.7);
    play(tickBuf, 0.55, 0.09);
    note(150, 0.02, 0.22, 0.35, 'triangle');
  }

  // viento del desierto, mientras pasa el tumbleweed
  function wind() {
    if (!ctx) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = noiseBuf;
    band.type = 'bandpass'; band.Q.value = 2.2;
    [[0, 320], [0.8, 760], [1.4, 480], [2.1, 900], [3.3, 280]].forEach(([at, f], i) =>
      band.frequency[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](f, t + at));
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.7);
    gain.gain.setValueAtTime(0.5, t + 2.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.3);
    src.connect(band).connect(gain).connect(out);
    src.start(t);
  }

  // campanitas al ganar
  function win() {
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      note(f, i * 0.09, 1.1, 0.22, 'triangle');
      note(f * 2, i * 0.09, 0.6, 0.06);
    });
    note(1567.98, 0.42, 1.6, 0.12);
  }

  return { unlock, tick, open, wind, win };
})();
