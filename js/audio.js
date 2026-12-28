// The game's sound effects, synthesized as they play, and the volume of everything. Recorded music and voice are in js/recordings.js.
let audioCtx = null, speakers = null; // everything plays through `speakers`

// How loud something is, from 0 to 1, as chosen in the menus and remembered in this browser.
class Volume {
  static STEPS = [1, 0.7, 0.4, 0];
  constructor(name, key) { Object.assign(this, { name, key, chosen: 1, knob: null }); }
  get level() { try { return Number(localStorage.getItem(this.key) ?? 1); } catch (e) { return this.chosen; } }
  get label() { return `${this.name}: ${this.level ? `${Math.round(this.level * 100)}%` : 'off'}`; }
  next() {
    const level = Volume.STEPS[(Volume.STEPS.indexOf(this.level) + 1) % Volume.STEPS.length];
    this.chosen = level;
    try { localStorage.setItem(this.key, level); } catch (e) { /* private window: it lasts until you leave */ }
    if (this.knob) this.knob.gain.value = level;
  }
  // What to play through to be heard this loud.
  open(output) {
    this.knob = audioCtx.createGain();
    this.knob.gain.value = this.level;
    this.knob.connect(output);
    return this.knob;
  }
}
const Volumes = { all: new Volume('Sound', 'arena-volume'), music: new Volume('Music', 'arena-music'), voice: new Volume('Voice', 'arena-voice') };

// Browsers allow sound only once you've clicked or pressed something.
function initAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    speakers = Volumes.all.open(audioCtx.destination);
  } catch (e) { audioCtx = null; return; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) audioCtx.suspend(); else audioCtx.resume(); });
  Music.open(Volumes.music.open(speakers));
  Announcer.open(Volumes.voice.open(speakers));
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
  osc.connect(g).connect(speakers);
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
  src.connect(lp).connect(g).connect(side).connect(speakers);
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
  snort(loud) { [0, 420].forEach((wait) => setTimeout(() => { noiseBurst(0.24, 700, 0.5 * loud); tone({ type: 'sawtooth', from: 105, to: 60, dur: 0.22, vol: 0.09 * loud }); }, wait)); },
  howl() { tone({ from: 340, to: 620, dur: 0.5, vol: 0.05 }); tone({ from: 640, to: 300, dur: 1.5, vol: 0.06 }); },
  steps(loud, pan) { [0, 260].forEach((wait) => setTimeout(() => noiseBurst(0.09, 400, 0.75 * loud, pan * 0.8), wait)); },
  // your own feet, breath and strokes, quieter than anyone else's
  footstep(vol) { noiseBurst(0.07, 320, vol * 2); },
  wade(vol) { noiseBurst(0.22, 1500, vol); },
  breath(vol) { noiseBurst(0.3, 900, vol); },
  pant(loud, pan) { [0, 330].forEach((wait) => setTimeout(() => noiseBurst(0.24, 1100, 0.45 * loud, pan * 0.8), wait)); },
  // the forest
  birdsong(kind) {
    const songs = [[[2600, 3100], [3100, 2500], [2600, 3000]], [[3600, 3500], [3600, 3500], [3600, 3500], [3600, 3500]], [[2100, 1800], [2300, 1700]]];
    songs[kind].forEach(([from, to], i) => setTimeout(() => tone({ from, to, dur: 0.11, vol: 0.022 }), i * 150));
  },
  insects() { [0, 70, 140, 210].forEach((wait) => setTimeout(() => tone({ type: 'triangle', from: 4300, to: 4250, dur: 0.045, vol: 0.012 }), wait)); },
  flock(loud, pan) { [0, 60, 130, 190, 260, 340, 430, 540, 660].forEach((wait, i) => setTimeout(() => noiseBurst(0.06, 1800, 0.45 * loud * (1 - i * 0.08), pan * 0.8), wait)); },
  rain(hard) { noiseBurst(1.1, 2600, 0.035 * hard); },
  mockingjay(loud, pan) { [0, 260].forEach((wait) => setTimeout(() => noiseBurst(0.08, 900, 0.22 * loud, pan * 0.8), wait)); [1760, 1397, 1568, 2093].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 1.02, dur: 0.16, vol: 0.05 * loud }), 560 + i * 170)); },
  whistle(loud) { [587, 440, 494, 659].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 0.99, dur: i === 3 ? 0.5 : 0.24, vol: 0.07 * loud }), i * 250)); },
  flutter() { [0, 90, 180, 270].forEach((wait) => setTimeout(() => noiseBurst(0.05, 1500, 0.1), wait)); },
  buzz(vol) { [[175, 205], [231, 212]].forEach(([from, to]) => tone({ type: 'sawtooth', from, to, dur: 0.5, vol })); },
  chime() { tone({ from: 1320, to: 1310, dur: 0.7, vol: 0.05 }); tone({ from: 1980, to: 1970, dur: 0.5, vol: 0.025 }); },
  fanfare() { [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone({ type: 'triangle', from: f, to: f * 0.995, dur: i === 3 ? 1.4 : 0.35, vol: 0.14 }), i * 190)); },
  gulp() { tone({ from: 300, to: 180, dur: 0.08, vol: 0.08 }); },
};
