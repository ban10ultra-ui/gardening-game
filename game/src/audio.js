// WebAudio garden sounds: soft plucks, water pour, harvest chime, coin ding.
// Everything is synthesised; the context unlocks on the first user gesture.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, freq) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol || 0.1;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted: () => muted,
    click() { tone(520, 0.07, 'triangle', 0.07); },
    plant() { tone(330, 0.16, 'triangle', 0.14, 0, 520); tone(660, 0.12, 'sine', 0.06, 0.05); },
    water() { noise(0.5, 0.14, 1100); tone(240, 0.3, 'sine', 0.04, 0, 180); },
    harvest() { tone(784, 0.18, 'sine', 0.12); tone(1046, 0.22, 'sine', 0.1, 0.07); tone(1318, 0.26, 'sine', 0.07, 0.14); },
    clear() { noise(0.18, 0.1, 500); tone(180, 0.12, 'triangle', 0.08); },
    buy() { tone(880, 0.1, 'square', 0.05); tone(1174, 0.14, 'square', 0.04, 0.06); },
    coin() { tone(1318, 0.1, 'square', 0.06); tone(1760, 0.2, 'square', 0.05, 0.07); },
    order() { [659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.1, i * 0.07)); },
    sleep() { tone(392, 0.5, 'sine', 0.08, 0, 330); tone(523, 0.5, 'sine', 0.06, 0.1, 440); },
    season() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.1)); },
    deny() { tone(196, 0.14, 'square', 0.05); },
    end(win) { (win ? [523, 659, 784, 1046, 1318] : [440, 392, 330]).forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.12)); },
  };
}
