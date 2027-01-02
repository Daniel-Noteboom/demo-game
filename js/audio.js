// The game's sound effects and the volume of everything. Some effects are synthesized as they play, and the rest are recorded, like the
// music and the voice (js/recordings.js). `loud` is from 0 to 1, and `pan` from -1, on your left, to 1.
let audioCtx = null, speakers = null; // every effect plays through `speakers`

// How loud one kind of sound is: a slider from 0 to 1, with room to go louder than usual.
class Volume extends Setting {
  static USUAL = 0.6;
  // gain is how loud it is against the other kinds with every slider where it starts. sample plays something to judge it by.
  constructor(name, key, gain, sample = () => {}) { super(name, key, null, Volume.USUAL); Object.assign(this, { base: gain, sample }); }
  get gain() { return this.base * (this.level / Volume.USUAL) ** 2; } // squared, so that it seems to change evenly
  choose(level) {
    super.choose(level);
    if (this.knob) this.knob.gain.setTargetAtTime(this.gain, audioCtx.currentTime, 0.02);
  }
  // What to play through to be heard this loud.
  open(output) {
    this.knob = audioCtx.createGain();
    this.knob.gain.value = this.gain;
    this.knob.connect(output);
    return this.knob;
  }
}
const Volumes = {
  music: new Volume('Music', 'arena-music-level', 1.5),
  effects: new Volume('Effects', 'arena-effects-level', 0.6, () => SFX.hit(1, 0)),
  voices: new Volume('Voices', 'arena-voices-level', 1, () => { Announcer.hush(); Announcer.say('count-3'); }),
};

// Browsers allow sound only once you've clicked or pressed something.
function initAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  let limiter;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // Several loud sounds at once are pressed together instead of crackling.
    limiter = new DynamicsCompressorNode(audioCtx, { threshold: -6, knee: 6, ratio: 20, attack: 0.002, release: 0.15 });
  } catch (e) { audioCtx = null; return; }
  limiter.connect(audioCtx.destination);
  speakers = Volumes.effects.open(limiter);
  Effects.open();
  Music.open(Volumes.music.open(limiter));
  const voices = Volumes.voices.open(limiter);
  Announcer.open(voices, ANNOUNCED);
  TributeVoices.open(voices);
  document.addEventListener('visibilitychange', () => { if (document.hidden) audioCtx.suspend(); else audioCtx.resume(); });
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
  cannon() { Effects.play('cannon'); },
  gong() { tone({ from: 90, to: 28, dur: 1.4, vol: 0.9 }); noiseBurst(0.6, 380, 0.8); },
  swish(loud, pan) { Effects.play('swing', { loud, pan }); },
  hit(loud, pan) { Effects.play('slash', { loud, pan }); },
  thud(loud, pan) { Effects.play('thud', { loud, pan }); }, // a blow with nothing sharp, or a hard landing
  block(loud, pan) { Effects.play('block', { loud, pan }); },
  parry(loud, pan) { Effects.play('parry', { loud, pan }); },
  dash(loud, pan) { noiseBurst(0.14, 1800, 0.6 * loud, pan); },
  graze(loud, pan) { noiseBurst(0.06, 2600, 0.6 * loud, pan); },
  pickup() { tone({ type: 'square', from: 520, to: 880, dur: 0.09, vol: 0.05 }); },
  click() { tone({ type: 'triangle', from: 600, to: 420, dur: 0.06, vol: 0.06 }); },
  bow(loud, pan) { Effects.play('bow', { loud, pan }); },
  stuck(loud, pan) { Effects.play('stuck', { loud, pan }); }, // an arrow, in whatever stopped it
  chop(loud, pan) { Effects.play('chop', { loud, pan }); },
  rumble(vol) { tone({ from: 42, to: 30, dur: 1.6, vol }); noiseBurst(1.6, 160, vol); },
  // ice, splitting under its own weight
  ice(vol) { [0, 90, 150, 420, 470].forEach((wait, i) => setTimeout(() => { noiseBurst(0.04, 5200 - i * 500, vol); tone({ type: 'triangle', from: 1900 - i * 260, to: 500, dur: 0.09, vol: vol * 0.2 }); }, wait)); },
  hovercraft(loud) { [[62, 88], [124, 170]].forEach(([from, to]) => tone({ type: 'sawtooth', from, to, dur: 4, vol: 0.05 * loud })); noiseBurst(4, 300, 0.25 * loud); },
  snort(loud) { [0, 420].forEach((wait) => setTimeout(() => { noiseBurst(0.24, 700, 0.5 * loud); tone({ type: 'sawtooth', from: 105, to: 60, dur: 0.22, vol: 0.09 * loud }); }, wait)); },
  howl() { tone({ from: 340, to: 620, dur: 0.5, vol: 0.05 }); tone({ from: 640, to: 300, dur: 1.5, vol: 0.06 }); },
  // a hoarse, climbing laugh, and the crack of a collar
  laugh(loud, pan) { [0, 130, 250, 360, 460, 640].forEach((wait, i) => setTimeout(() => { tone({ type: 'sawtooth', from: 300 + i * 34, to: 520 + i * 46, dur: 0.1, vol: 0.05 * loud }); noiseBurst(0.09, 1500, 0.16 * loud, pan * 0.8); }, wait)); },
  collar(loud, pan) { [0, 60, 130].forEach((wait) => setTimeout(() => noiseBurst(0.05, 4200, 0.3 * loud, pan), wait)); },
  steps(loud, pan) { [0, 300].forEach((wait) => setTimeout(() => Effects.play('step', { loud: 0.6 + 0.6 * loud, pan: pan * 0.8, far: true }), wait)); }, // never faint: if you hear them at all, you should notice
  tramp(loud, pan) { Effects.play('step', { loud: CFG.TRAMP * loud ** 2, pan }); }, // the weight of someone coming at you, under their footstep: it swells as they near
  // feet, your own included, by the ground they're on (see groundAt)
  footstep(ground, loud, pan) { Effects.play(ground, { loud, pan }); },
  plunge(loud, pan) { Effects.play('plunge', { loud, pan }); },
  dripping(loud, pan) { Effects.play('dripping', { loud, pan }); },
  breath(loud) { Effects.play('breath', { loud }); },
  pant(loud, pan) { [0, 330].forEach((wait) => setTimeout(() => Effects.play('breath', { loud: 2.5 * loud, pan: pan * 0.8 }), wait)); },
  // the forest
  birdsong(kind) {
    const songs = [[[2600, 3100], [3100, 2500], [2600, 3000]], [[3600, 3500], [3600, 3500], [3600, 3500], [3600, 3500]], [[2100, 1800], [2300, 1700]]];
    songs[kind].forEach(([from, to], i) => setTimeout(() => tone({ from, to, dur: 0.11, vol: 0.022 }), i * 150));
  },
  insects() { [0, 70, 140, 210].forEach((wait) => setTimeout(() => tone({ type: 'triangle', from: 4300, to: 4250, dur: 0.045, vol: 0.012 }), wait)); },
  flock(loud, pan) { Effects.play('flock', { loud, pan: pan * 0.6 }); },
  gust(hard) { noiseBurst(2.4, 420, 0.09 * hard); noiseBurst(1.6, 1100, 0.025 * hard); },
  crackle(loud) { [0, 50, 90, 170, 210].forEach((wait) => setTimeout(() => noiseBurst(0.03, 7000, 0.2 * loud), wait)); tone({ type: 'sawtooth', from: 120, to: 124, dur: 0.3, vol: 0.03 * loud }); },
  thunder(loud, wait) { setTimeout(() => { if (loud > 0.7) noiseBurst(0.25, 6000, loud); noiseBurst(2.6, 420, 0.9 * loud); tone({ from: 70, to: 24, dur: 2, vol: 0.6 * loud }); }, wait); },
  rain(hard) { noiseBurst(1.1, 2600, 0.035 * hard); },
  mockingjay(loud, pan) { [0, 260].forEach((wait) => setTimeout(() => noiseBurst(0.08, 900, 0.22 * loud, pan * 0.8), wait)); [1760, 1397, 1568, 2093].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 1.02, dur: 0.16, vol: 0.05 * loud }), 560 + i * 170)); },
  whistle(loud) { [587, 440, 494, 659].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 0.99, dur: i === 3 ? 0.5 : 0.24, vol: 0.07 * loud }), i * 250)); },
  flutter(loud, pan) { Effects.play('flutter', { loud, pan }); },
  buzz(vol) { [[175, 205], [231, 212]].forEach(([from, to]) => tone({ type: 'sawtooth', from, to, dur: 0.5, vol })); },
  blast(loud) { noiseBurst(1.1, 900, loud); tone({ from: 120, to: 26, dur: 1, vol: 0.9 * loud }); },
  tick(vol) { tone({ type: 'square', from: 1500, to: 1450, dur: 0.03, vol: 0.05 * vol }); },
  bells() { [1320, 1650, 1980, 2640].forEach((f, i) => setTimeout(() => tone({ from: f, to: f * 0.995, dur: 0.9, vol: 0.06 }), i * 170)); },
  toll() { [[98, 0.16, 5], [196, 0.07, 4], [233, 0.05, 3.2], [294, 0.035, 2.4], [392, 0.02, 1.6]].forEach(([f, vol, dur]) => tone({ from: f, to: f * 0.998, dur, vol })); }, // a great bell, from everywhere
  chime() { tone({ from: 1320, to: 1310, dur: 0.7, vol: 0.05 }); tone({ from: 1980, to: 1970, dur: 0.5, vol: 0.025 }); },
  fanfare() { [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone({ type: 'triangle', from: f, to: f * 0.995, dur: i === 3 ? 1.4 : 0.35, vol: 0.14 }), i * 190)); },
  gulp() { tone({ from: 300, to: 180, dur: 0.08, vol: 0.08 }); },
};
