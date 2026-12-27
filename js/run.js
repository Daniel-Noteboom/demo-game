// The Games you're in, and how the past ones went, kept in this browser. Saved at each dawn, so that's where you pick up again.
const Run = {
  KEYS: { run: 'arena-run', record: 'arena-record' },
  read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } },
  write(key, value) { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch (e) { /* private window or full disk: play on without saving */ } },

  // { seed, snapshot, retries, day, underway, trained: { stats, talent, score } } or null
  load() { return this.read(this.KEYS.run, null); },
  save({ seed, snapshot, retries, day }) {
    if (params.has('autoplay')) return;
    const { stats, talent, score } = PLAYER_INFO;
    this.write(this.KEYS.run, { seed, snapshot, retries, day, underway: false, trained: { stats, talent, score } });
  },
  // Once the day is under way, coming back to its dawn is a second chance at it.
  markUnderway() { const run = this.load(); if (run && !params.has('autoplay')) this.write(this.KEYS.run, { ...run, underway: true }); },
  // What the game scene needs to go on with a saved run.
  resume({ seed, snapshot, retries, underway, trained }) {
    Object.assign(PLAYER_INFO, trained);
    return { seed, snapshot, retries: retries + (underway ? 1 : 0) };
  },

  // A true victory is one without a single retry.
  record() { return this.read(this.KEYS.record, { wins: 0, trueWins: 0 }); },
  finish({ retries }) {
    if (params.has('autoplay')) return;
    const { wins, trueWins } = this.record();
    this.write(this.KEYS.run, null);
    this.write(this.KEYS.record, { wins: wins + 1, trueWins: trueWins + (retries ? 0 : 1) });
  },
};
