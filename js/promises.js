// What came of your visit to the Training Centre (js/hall.js), and what it means once the Games begin. A visit leaves a prelude:
//   { promises: [{ kind, who }], watched: [who] }   who: a tribute's index, kind: one of PROMISES, watched: whose best skill you have seen
// It is saved with the run. Most promises start something the arena already has, such as a pact or a debt, at the first gong. Mixed into GameScene.
const noPrelude = () => ({ promises: [], watched: [] });

// tag and color mark one wherever it is offered, and about is for the guide. gives and costs say what it does, and keep() brings it about before the gong.
const PROMISES = {
  ally: {
    tag: 'ALLY', color: '#9fd68a',
    about: 'Your partner runs with you from the gong, or a stranger waits at your pond on day 1. You can have one.',
    gives: (t, home) => (home ? `${t.name} runs with you from the gong` : `${t.name} skips the Cornucopia and waits at your pond on day 1`),
    costs: (home) => (home ? 'They trust you less to begin with. It is your one alliance' : 'It is your one alliance'),
    keep(arena, t) {
      Object.assign(t, { rushes: false, sprints: false });
      if (t.sworn) { t.dest = arena.ashore(...awayFromMiddle(t)); return; }
      arena.pact = { ally: t, loyalty: CFG.PROMISED_LOYALTY, warned: false };
      arena.story.allies.push({ name: t.info.name, end: null });
    },
    reminder: (t, arena) => (arena.isAlly(t) ? `${t.info.name} runs with you.` : `${t.info.name} will wait for you at the pond to the ${arena.meetingPlace()}.`),
  },
  owes: {
    tag: 'OWES YOU', color: '#ffd166',
    about: `They won't attack you, and help you once, for ${CFG.SHARE_COST} of your food and water.`,
    gives: (t) => `${t.name} won't attack you, and helps you once`,
    costs: () => `You start with ${CFG.SHARE_COST} less food and water`,
    keep(arena, t) {
      const p = arena.player;
      t.debt = { to: p.index, life: false, sworn: true };
      p.hunger -= CFG.SHARE_COST; p.thirst -= CFG.SHARE_COST;
    },
    reminder: (t) => `${t.info.name} owes you for the food.`,
  },
  enemy: {
    tag: 'ENEMY', color: '#ff8a6b',
    about: 'The crowd loves a quarrel, and sponsors send more. They come after you.',
    gives: () => `The crowd loves it: ${CFG.TAUNT_FAVOR} more favor with sponsors`,
    costs: (t) => `${t.name} comes after you`,
    keep(arena, t) {
      t.grudge = true;
      t.mind.wrongs[arena.player.index] = 60;
      arena.player.favor = Math.max(0, arena.player.favor) + CFG.TAUNT_FAVOR;
    },
    reminder: (t) => `${t.info.name} hasn't forgotten what you said.`,
  },
};
const awayFromMiddle = ({ x, y }) => { const a = Math.atan2(y - CENTER, x - CENTER); return [CENTER + Math.cos(a) * 760 * K, CENTER + Math.sin(a) * 760 * K]; };

const PromiseMixin = {
  // What holds for as long as the Games last is marked every day. Day 1 starts afresh each time, so its promises are kept again on a retry;
  // later days find what came of those in their snapshot.
  setupPromises() {
    const made = this.prelude.promises.map(({ kind, who }) => ({ kind, t: this.tributes[who] }));
    made.forEach(({ kind, t }) => { if (kind === 'enemy') t.feud = true; else if (kind === 'ally' && t !== this.partner) t.sworn = true; });
    if (!this.saved) made.forEach(({ kind, t }) => PROMISES[kind].keep(this, t));
  },
  promisesMade(kind) { return this.prelude.promises.filter((made) => made.kind === kind).map(({ who }) => this.tributes[who]); },
  remindOfPromises() { this.prelude.promises.forEach(({ kind, who }) => this.log(PROMISES[kind].reminder(this.tributes[who], this))); },

  // Promised to you in the Training Centre. Like a partner, they leave you be and will join you once you meet.
  isSworn(a, b) { return (!!a.sworn && b.isPlayer) || (!!b.sworn && a.isPlayer); },

  // ----- an enemy you made there -----
  // They come looking for you by day, if they have something to do it with: to about where you are, and then they have to find you.
  seeksFeud(t, { near, resting }) { return !!t.feud && !near && !resting && !this.isBloodbath() && !this.isNight() && !this.isDusk() && this.rank(t) > 0 && t.hp > 60; },
  seekFeud(t) {
    const p = this.player;
    if (t.mode === 'search' && t.dest && dist(t, t.dest) > 40 && this.elapsed < t.feudUntil) return;
    const a = this.whim.realInRange(0, Math.PI * 2), at = { x: p.x + Math.cos(a) * CFG.FEUD_OFF, y: p.y + Math.sin(a) * CFG.FEUD_OFF };
    t.feudUntil = this.elapsed + CFG.FEUD_EVERY;
    this.setMode(t, 'search', null, this.doomedAt(at) ? { x: t.x, y: t.y } : at);
  },
};
