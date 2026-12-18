// EMBERFALL DUEL — synthesized sound. No audio files: every effect
// is a few oscillators shaped by an envelope, so the game stays a
// handful of static files and works fully offline.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, start, length, type = "sine", gain = 0.16, slideTo = null) {
  const audio = ensureContext();
  if (!audio || muted) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  const t0 = audio.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(amp).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

function noiseBurst(start, length, gain = 0.12, lowpass = 900) {
  const audio = ensureContext();
  if (!audio || muted) return;
  const frames = Math.floor(audio.sampleRate * length);
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const amp = audio.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(audio.destination);
  source.start(audio.currentTime + start);
}

export const sfx = {
  click() { tone(660, 0, 0.07, "triangle", 0.08); },
  draw() { noiseBurst(0, 0.12, 0.05, 2400); tone(440, 0, 0.08, "sine", 0.04, 560); },
  play() { tone(196, 0, 0.22, "triangle", 0.2); tone(392, 0.05, 0.2, "sine", 0.12);
           noiseBurst(0, 0.1, 0.06, 1200); },
  summon() { tone(262, 0, 0.3, "sawtooth", 0.05, 523); tone(784, 0.08, 0.25, "sine", 0.1); },
  attack() { noiseBurst(0, 0.16, 0.16, 700); tone(140, 0, 0.18, "square", 0.1, 70); },
  hurt() { tone(220, 0, 0.2, "sawtooth", 0.12, 110); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.3, "sine", 0.1)); },
  death() { tone(330, 0, 0.4, "triangle", 0.14, 82); noiseBurst(0.05, 0.3, 0.08, 500); },
  turn() { tone(494, 0, 0.14, "triangle", 0.1); tone(740, 0.1, 0.18, "triangle", 0.1); },
  error() { tone(160, 0, 0.16, "square", 0.07, 120); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) =>
           tone(f, i * 0.13, 0.55, "triangle", 0.16)); },
  lose() { [392, 330, 262, 196].forEach((f, i) =>
            tone(f, i * 0.22, 0.6, "triangle", 0.15)); },
};
