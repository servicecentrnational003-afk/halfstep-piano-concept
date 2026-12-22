// Struck-string synth. Each note is two or three detuned copies of one rendered string,
// so the wobble you hear is real interference, not an effect.
window.Piano = (() => {
  let ctx, out;
  const cache = new Map();
  const hz = m => 440 * 2 ** ((m - 69) / 12);

  function init() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      out = ctx.createGain(); out.gain.value = 0.55;
      out.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function render(m) {
    if (cache.has(m)) return cache.get(m);
    const sr = ctx.sampleRate, n = Math.floor(sr * 5), f0 = hz(m);
    const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const B = 0.0004 * 2 ** ((m - 69) / 14);              // stiffness stretches the partials
    for (let k = 1; k <= 16; k++) {
      const f = k * f0 * Math.sqrt(1 + B * k * k);
      if (f > sr * 0.42 || f > 9500) break;
      const amp = Math.abs(Math.sin(k * Math.PI / 8.3)) / k ** 1.25;
      const w = 2 * Math.PI * f / sr, c = 2 * Math.cos(w);
      let y1 = Math.sin(-w), y2 = Math.sin(-2 * w);
      const fast = Math.exp(-(1.6 + k * 0.75) * (f0 / 440) ** 0.5 / sr);
      const slow = Math.exp(-(0.45 + k * 0.28) * (f0 / 440) ** 0.5 / sr);
      let a = amp * 0.65, b = amp * 0.35;
      for (let i = 0; i < n; i++) {
        const y = c * y1 - y2; y2 = y1; y1 = y;
        d[i] += y * (a + b); a *= fast; b *= slow;
      }
    }
    let lp = 0;                                            // hammer knock
    for (let i = 0; i < sr * 0.05; i++) { lp += 0.12 * (Math.random() * 2 - 1 - lp); d[i] += lp * 0.5 * Math.exp(-i / (sr * 0.009)); }
    const atk = sr * 0.0025, tail = sr * 0.4;
    for (let i = 0; i < atk; i++) d[i] *= i / atk;
    for (let i = 0; i < tail; i++) d[n - 1 - i] *= i / tail;
    cache.set(m, buf); return buf;
  }

  // cents: detune of each string. Returns a handle whose strings can be retuned while ringing.
  function play(m, cents, { gain = 0.5, at = 0, hold = 5 } = {}) {
    init();
    const t = ctx.currentTime + at, g = ctx.createGain();
    g.gain.value = gain / cents.length * 1.5;
    if (hold < 5) { g.gain.setValueAtTime(g.gain.value, t + hold); g.gain.setTargetAtTime(0, t + hold, 0.09); }
    g.connect(out);
    const src = cents.map(c => {
      const s = ctx.createBufferSource(); s.buffer = render(m);
      s.playbackRate.value = 2 ** (c / 1200); s.connect(g); s.start(t); return s;
    });
    return {
      t0: t,
      tune: (i, c) => src[i].playbackRate.setTargetAtTime(2 ** (c / 1200), ctx.currentTime, 0.015),
      stop: () => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.06); src.forEach(s => { try { s.stop(Math.max(n, t) + 0.5); } catch {} }); }
    };
  }
  return { init, play, hz, now: () => ctx ? ctx.currentTime : 0 };
})();
