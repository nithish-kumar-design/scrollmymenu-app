// The video's music and effects, made from scratch here (no recordings, so nothing to license). Runs inside the page.
// Returns a 15-second stereo buffer. The times match the scenes in make-promo.js.
module.exports = async function soundtrack() {
  const rate = 48000, ac = new OfflineAudioContext(2, rate * 15, rate);
  const out = ac.createGain();
  out.gain.setValueAtTime(0.9, 0); out.gain.setValueAtTime(0.9, 14.2); out.gain.linearRampToValueAtTime(0, 15);
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -8; limit.ratio.value = 12;
  out.connect(limit); limit.connect(ac.destination);
  const env = (t, peak, attack, decay) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); g.connect(out); return g; };
  const tone = (t, freq, peak, decay, type, to) => { const o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + decay); o.connect(env(t, peak, 0.006, decay)); o.start(t); o.stop(t + decay + 0.05); };
  const noise = ac.createBuffer(1, rate, rate);
  const d = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < d.length; i += 1) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823 - 1; }
  const hiss = (t, peak, attack, decay, from, to, type) => { const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + decay); s.connect(f); f.connect(env(t, peak, attack, decay)); s.start(t); s.stop(t + attack + decay + 0.05); };

  // the beat: 100 a minute, quiet until the scan, full from the swiping on
  const beat = 0.6, chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
  for (let n = 0; n * beat < 14.4; n += 1) {
    const t = n * beat, full = t >= 3 ? 1 : 1.8, chord = chords[Math.floor(n / 4) % 4];
    if (t >= 3) tone(t, 130, 0.55, 0.22, 'sine', 45); // kick
    if (t >= 5) hiss(t + beat / 2, 0.09 , 0.002, 0.05, 9000, 8000, 'highpass'); // hat
    tone(t, chord[0] / 2, 0.16 * full, 0.42, 'triangle'); // bass
    chord.forEach((f, i) => tone(t + i * 0.09 + beat / 2, f * 2, 0.045 * full, 0.3, 'triangle')); // plucked notes
  }
  // effects
  tone(3.15, 1320, 0.22, 0.09, 'square'); tone(3.3, 1760, 0.22, 0.12, 'square'); // scan
  [6.0, 7.2, 8.3, 10.7].forEach((t) => hiss(t, 0.32, 0.22, 0.28, 400, 3800)); // swipes
  tone(9.15, 620, 0.3, 0.07, 'triangle'); // tap on the price
  tone(9.8, 988, 0.22, 0.25); tone(9.92, 1319, 0.22, 0.35); // price changed
  hiss(12.0, 0.35, 0.002, 0.07, 5000, 2000); hiss(12.09, 0.3, 0.002, 0.09, 3000, 1200); // camera shutter
  [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(13.05 + i * 0.12, f, 0.2, 1.1)); // closing chime
  return ac.startRendering();
};
