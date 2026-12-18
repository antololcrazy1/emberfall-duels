// audio.js — tiny WebAudio synth: card snaps, clashes, spark zaps, fanfares.
// No audio files, nothing to load; sound starts on the first user gesture.

let ctx = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const amp = ac.createGain();
  amp.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise(0.09, 0.05); tone(660, 0.08, 'triangle', 0.05, 880); },
  play() { noise(0.12, 0.09); tone(220, 0.16, 'triangle', 0.1, 330); },
  summon() { tone(392, 0.18, 'triangle', 0.1); tone(587, 0.22, 'triangle', 0.09, null, 0.07); },
  attack() { noise(0.16, 0.12); tone(160, 0.2, 'sawtooth', 0.07, 70); },
  hurt() { tone(300, 0.16, 'square', 0.05, 140); },
  spark() { tone(1400, 0.14, 'sawtooth', 0.05, 300); noise(0.1, 0.06); },
  heal() { tone(523, 0.2, 'sine', 0.08); tone(784, 0.26, 'sine', 0.08, null, 0.09); },
  death() { tone(420, 0.34, 'triangle', 0.09, 90); noise(0.2, 0.06); },
  error() { tone(180, 0.14, 'square', 0.05, 150); },
  turn() { tone(440, 0.12, 'triangle', 0.07); tone(660, 0.16, 'triangle', 0.07, null, 0.08); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.1, null, i * 0.15)); },
};
