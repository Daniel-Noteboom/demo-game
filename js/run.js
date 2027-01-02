// The Games you're in, and how the past ones went, kept in this browser. Saved at each dawn, so that's where you pick up again.
const Run = {
  KEYS: { run: 'arena-run', record: 'arena-record' },
  read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } },
  write(key, value) { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch (e) { /* private window or full disk: play on without saving */ } },

  // { seed, snapshot, prelude, retries, day, underway, difficulty, trained: { stats, talent, score, character }, daySeconds } or null
  load() {
    const run = this.inTodaysWords(this.read(this.KEYS.run, null)), whole = run && run.seed && run.day > 0 && run.trained && run.trained.stats && (!run.snapshot || run.snapshot.tributes);
    return whole ? this.inTodaysDays(run) : null;
  },
  // Runs saved before the code took up the glossary's words.
  inTodaysWords(run) {
    return JSON.parse(JSON.stringify(run).replaceAll('"contenders":', '"tributes":').replaceAll('"vanguard"', '"careers"').replace(/"region (\d+)"/g, '"district $1"'));
  },
  // Closings, stays and the feast are kept by the clock, so a run saved when days were longer or shorter needs them moved along with it.
  inTodaysDays({ daySeconds = 240, ...run }) { // the first saves didn't say
    const now = CFG.DAY_SECONDS, scale = now / daySeconds, { zones, show, stays } = run.snapshot || {};
    if (scale !== 1 && zones) run.snapshot.zones = zones.map((at) => (at === null ? null : at * scale));
    if (stays) stays.forEach((stay) => { stay.seconds *= scale; });
    if (scale !== 1 && show && show.feast) show.feast.at *= scale;
    return { ...run, daySeconds: now };
  },
  save({ seed, snapshot, prelude, retries, day }) {
    if (params.has('autoplay')) return;
    const { stats, talent, score, character } = PLAYER_INFO;
    this.write(this.KEYS.run, { seed, snapshot, prelude, retries, day, underway: false, difficulty: CFG.DIFFICULTY, trained: { stats, talent, score, character }, daySeconds: CFG.DAY_SECONDS });
  },
  // Once the day is under way, coming back to its dawn is a second chance at it.
  markUnderway() { const run = this.load(); if (run && !params.has('autoplay')) this.write(this.KEYS.run, { ...run, underway: true }); },
  // What the game scene needs to go on with a saved run.
  resume({ seed, snapshot, prelude, retries, underway, difficulty, trained }) {
    setDifficulty(Object.hasOwn(DIFFICULTIES, difficulty) ? difficulty : 'medium'); // as all Games were before there was a choice
    playAs(Object.hasOwn(CHARACTERS, trained.character) ? trained.character : 'boy'); // older saves don't say, and everyone was
    Object.assign(PLAYER_INFO, trained, { stats: { ...PLAYER_INFO.stats, ...trained.stats } }); // older saves know nothing of hearing
    return { seed, snapshot, prelude, retries: retries + (underway ? 1 : 0) };
  },

  // Nobody has played here before, as far as this browser knows.
  isNew() { return !this.read(this.KEYS.run, null) && !this.record().wins; },
  // A true victory is one without a single retry.
  record() { return { wins: 0, trueWins: 0, ...this.read(this.KEYS.record, {}) }; },
  recordText() {
    const { wins, trueWins } = this.record();
    if (wins === 1) return trueWins ? 'One victory so far, and a true one' : 'One victory so far, though not a true one';
    return `${wins} victories so far, ${trueWins || 'none'} of them true`;
  },
  finish({ retries }) {
    if (params.has('autoplay')) return;
    const { wins, trueWins } = this.record();
    this.write(this.KEYS.run, null);
    this.write(this.KEYS.record, { wins: wins + 1, trueWins: trueWins + (retries ? 0 : 1) });
  },
};
