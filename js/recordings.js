// Recorded sound: effects, the music and the announcer, from the files in sound/ (made by tools/sound). Without sound, or before the first
// click, all of this quietly does nothing. When to play what is up to the scenes and js/score.js.
const Recordings = {
  loading: {},
  // The decoded file, or null if it can't be had.
  load(path) {
    this.loading[path] = this.loading[path] || fetch(`sound/${path}.mp3`)
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.arrayBuffer(); })
      .then((data) => audioCtx.decodeAudioData(data))
      .catch(() => { delete this.loading[path]; return null; });
    return this.loading[path];
  },
  source(clip, output) {
    const source = audioCtx.createBufferSource();
    source.buffer = clip;
    source.connect(output);
    return source;
  },
};

// Short effects. EFFECTS in js/config.js lists them. Each file holds several takes end to end, and no two in a row are the same.
const Effects = {
  VARY: 0.06, // how much faster or slower than recorded one may play
  clips: {}, last: {},

  open() { Object.keys(EFFECTS).forEach(async (name) => { this.clips[name] = await Recordings.load(`effects/${name}`); }); },
  // loud is from 0 to 1, and pan from -1 (left) to 1. What is far off is dull as well as faint.
  play(name, { loud = 1, pan = 0, far = false } = {}) {
    const clip = this.clips[name];
    if (!audioCtx || !clip) return; // still loading: too late is worse than not at all
    const { takes, seconds, level } = EFFECTS[name], gain = audioCtx.createGain(), side = audioCtx.createStereoPanner(), source = Recordings.source(clip, gain);
    const take = this.last[name] = ((this.last[name] || 0) + 1 + Math.floor(Math.random() * (takes - 1))) % takes;
    gain.gain.value = level * loud;
    side.pan.value = clamp(pan, -1, 1);
    let end = gain;
    if (far) {
      end = gain.connect(audioCtx.createBiquadFilter());
      end.frequency.value = 500 + 6500 * loud ** 1.5;
    }
    end.connect(side).connect(speakers);
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * this.VARY;
    source.start(audioCtx.currentTime, take * seconds, seconds);
  },
};

// One piece at a time, on repeat, each fading into the next. MUSIC in js/config.js lists them. Pieces
// that share a `tune` are as long as each other, and one takes over from the other mid-bar.
const Music = {
  LEAD: 0.5, // seconds in each file before the loop begins, and after it ends
  playing: null, current: null, output: null, duckedUntil: 0,

  open(output) {
    this.output = audioCtx.createGain();
    this.output.connect(output);
    Object.keys(MUSIC).forEach((name) => Recordings.load(`music/${name}`)); // so that a change of mood isn't late
    this.start();
  },
  play(name) {
    if (this.playing === name) return;
    this.playing = name;
    this.start();
  },
  async start() {
    const name = this.playing;
    if (!this.output || !name) return;
    const clip = await Recordings.load(`music/${name}`);
    if (!clip || this.playing !== name || (this.current && this.current.name === name)) return;
    const { seconds, level, fade, tune } = MUSIC[name], now = audioCtx.currentTime, gain = audioCtx.createGain(), source = Recordings.source(clip, gain);
    const into = tune && this.current && MUSIC[this.current.name].tune === tune ? (now - this.current.startedAt) % seconds : 0;
    if (this.current) this.fadeOut(this.current, fade);
    gain.connect(this.output);
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(level, now, fade / 3);
    Object.assign(source, { loop: true, loopStart: this.LEAD, loopEnd: this.LEAD + seconds });
    source.start(now, this.LEAD + into);
    this.current = { name, source, gain, startedAt: now - into };
  },
  fadeOut({ source, gain }, fade) {
    const now = audioCtx.currentTime;
    gain.gain.setTargetAtTime(0, now, fade / 3);
    source.stop(now + fade * 2);
  },
  // Makes room for something you should hear.
  duck(seconds) {
    if (!this.output) return;
    const { gain } = this.output, now = audioCtx.currentTime;
    this.duckedUntil = Math.max(this.duckedUntil, now + seconds);
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(CFG.MUSIC_DUCKED, now, 0.05);
    gain.setTargetAtTime(1, this.duckedUntil, 0.5);
  },
};

// The voice over the arena.
const Announcer = {
  LINES: ['feast', 'fallen', 'victor', ...[1, 2, 3, 4, 5].map((n) => `count-${n}`), ...Array.from({ length: 12 }, (_, i) => `district-${i + 1}`)],
  ECHO: 1.5, // seconds at the end of each line that the next may speak over
  LATE_MS: 500, // a line whose recording takes longer than this to load is better left unsaid
  output: null, freeAt: 0, speaking: [], turn: 0,

  open(output) {
    this.output = output;
    this.LINES.forEach((line) => Recordings.load(`voice/${line}`));
  },
  // One line after another, following whatever is being said.
  async say(...lines) {
    if (!this.output) return;
    const { turn } = this, asked = performance.now(), clips = await Promise.all(lines.map((line) => Recordings.load(`voice/${line}`)));
    if (turn !== this.turn || performance.now() - asked > this.LATE_MS) return; // hushed before it could begin, or too late
    clips.filter(Boolean).forEach((clip) => {
      const source = Recordings.source(clip, this.output), at = Math.max(audioCtx.currentTime, this.freeAt);
      source.start(at);
      source.onended = () => { this.speaking = this.speaking.filter((o) => o !== source); };
      this.speaking.push(source);
      this.freeAt = at + clip.duration - this.ECHO;
    });
    Music.duck(this.freeAt - audioCtx.currentTime);
  },
  hush() {
    this.turn += 1;
    this.speaking.forEach((source) => source.stop());
    Object.assign(this, { speaking: [], freeAt: 0 });
  },
};
