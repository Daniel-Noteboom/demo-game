// Tiny synthesized sound effects (no audio files needed).
let audioCtx = null;

function initAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
}

function tone({ type = 'sine', from, to, dur, vol }) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.1);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur * 1.2);
}

function noiseBurst(dur, freq, vol, pan = 0) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = freq;
  const g = audioCtx.createGain();
  g.gain.value = vol;
  const side = audioCtx.createStereoPanner();
  side.pan.value = pan;
  src.connect(lp).connect(g).connect(side).connect(audioCtx.destination);
  src.start(t);
}

const SFX = {
  cannon() { tone({ from: 90, to: 28, dur: 1.4, vol: 0.9 }); noiseBurst(0.6, 380, 0.8); },
  swish() { tone({ type: 'triangle', from: 700, to: 200, dur: 0.12, vol: 0.07 }); },
  hit() { noiseBurst(0.12, 900, 0.35); tone({ from: 160, to: 70, dur: 0.12, vol: 0.25 }); },
  block() { noiseBurst(0.09, 700, 0.3); tone({ type: 'square', from: 240, to: 150, dur: 0.07, vol: 0.06 }); },
  parry() { tone({ type: 'triangle', from: 1900, to: 1500, dur: 0.35, vol: 0.16 }); noiseBurst(0.05, 5000, 0.2); },
  dash() { noiseBurst(0.14, 1100, 0.12); },
  graze() { noiseBurst(0.06, 2600, 0.14); },
  pickup() { tone({ type: 'square', from: 520, to: 880, dur: 0.09, vol: 0.05 }); },
  click() { tone({ type: 'triangle', from: 600, to: 420, dur: 0.06, vol: 0.06 }); },
  bow() { tone({ type: 'triangle', from: 260, to: 90, dur: 0.18, vol: 0.12 }); noiseBurst(0.08, 2400, 0.12); },
  chop() { noiseBurst(0.07, 1400, 0.25); tone({ type: 'square', from: 220, to: 120, dur: 0.06, vol: 0.05 }); },
  rumble(vol) { tone({ from: 42, to: 30, dur: 1.6, vol }); noiseBurst(1.6, 160, vol); },
  hovercraft(loud) { [[62, 88], [124, 170]].forEach(([from, to]) => tone({ type: 'sawtooth', from, to, dur: 4, vol: 0.05 * loud })); noiseBurst(4, 300, 0.25 * loud); },
  howl() { tone({ from: 340, to: 620, dur: 0.5, vol: 0.05 }); tone({ from: 640, to: 300, dur: 1.5, vol: 0.06 }); },
  steps(loud, pan) { [0, 260].forEach((wait) => setTimeout(() => noiseBurst(0.09, 400, 0.3 * loud, pan * 0.8), wait)); },
  rain(hard) { noiseBurst(1.1, 2600, 0.035 * hard); },
  mockingjay(loud, pan) { [0, 260].forEach((wait) => setTimeout(() => noiseBurst(0.08, 900, 0.22 * loud, pan * 0.8), wait)); [1560, 1960, 1750, 1310].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 1.02, dur: 0.16, vol: 0.05 * loud }), 560 + i * 170)); },
  whistle(loud) { [784, 932, 880, 587].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 0.99, dur: i === 3 ? 0.5 : 0.24, vol: 0.07 * loud }), i * 250)); },
  flutter() { [0, 90, 180, 270].forEach((wait) => setTimeout(() => noiseBurst(0.05, 1500, 0.1), wait)); },
  buzz(vol) { [[175, 205], [231, 212]].forEach(([from, to]) => tone({ type: 'sawtooth', from, to, dur: 0.5, vol })); },
  chime() { tone({ from: 1320, to: 1310, dur: 0.7, vol: 0.05 }); tone({ from: 1980, to: 1970, dur: 0.5, vol: 0.025 }); },
  fanfare() { [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone({ type: 'triangle', from: f, to: f * 0.995, dur: i === 3 ? 1.4 : 0.35, vol: 0.14 }), i * 190)); },
  gulp() { tone({ from: 300, to: 180, dur: 0.08, vol: 0.08 }); },
};
