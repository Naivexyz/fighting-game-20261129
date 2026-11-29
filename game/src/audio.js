// Ember vs Tide — synthesized sound effects.
// Every sound is built with WebAudio oscillators and filtered noise at run
// time. No audio files, no network, nothing to download.
export function createSoundBank() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    jab() { noise(0.07, 0.5, 1800); tone(180, 0.08, 'square', 0.22, 90); },
    kick() { noise(0.11, 0.6, 1200); tone(130, 0.12, 'square', 0.28, 60); },
    special() { noise(0.28, 0.55, 3200); tone(90, 0.3, 'sawtooth', 0.3, 420); },
    block() { tone(950, 0.06, 'triangle', 0.3, 700); noise(0.04, 0.2, 5000); },
    jump() { tone(280, 0.12, 'sine', 0.18, 520); },
    roundBell() { tone(880, 0.5, 'sine', 0.35); tone(1320, 0.4, 'sine', 0.18); },
    ko() { noise(0.6, 0.7, 700); tone(70, 0.7, 'sine', 0.5, 30); tone(440, 0.6, 'sawtooth', 0.12, 110); tone(220, 0.5, 'triangle', 0.2, 55); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.28), i * 110)); },
  };
}
