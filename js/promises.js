// What came of your visit to the Training Centre (js/hall.js), and what it means once the Games begin. A visit leaves a prelude:
//   { promises: [{ kind, who }], watched: [who], trained: { strength: 2 }, skill: 'snares', marked, score }
//   who: a tribute's index, kind: one of PROMISES, watched: whose best skill you have seen, trained and skill: what you earned at the stations, marked: a Career saw you do well,
//   score: what the Gamemakers gave you (js/hall-session.js), if you went in
// It is saved with the run. Most promises start something the arena already has, such as a pact or a debt, at the first gong. Mixed into GameScene.
const noPrelude = () => ({ promises: [], watched: [], trained: {}, skill: null, marked: false, score: null });

// tag and color mark one wherever it is offered, and about is for the guide. gives and costs say what it does, and keep() brings it about before the gong.
const PROMISES = {
  ally: {
    tag: 'ALLY', color: '#9fd68a',
    about: 'Your partner from the gong, or a stranger at your pond on day 1.',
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
    about: 'Sponsors love a quarrel. They come after you.',
    gives: () => `The crowd loves it: ${CFG.TAUNT_FAVOR} more favor with sponsors`,
    costs: (t) => `${t.name} comes after you`,
    keep(arena, t) {
      t.grudge = true;
      t.mind.wrongs[arena.player.index] = 60;
      arena.player.favor = Math.max(0, arena.player.favor) + CFG.TAUNT_FAVOR;
    },
    reminder: (t) => `${t.info.name} hasn't forgotten what you said.`,
  },
  truce: {
    tag: 'TRUCE', color: '#8fd0ff',
    about: 'From a Career who saw you do well: peace until nightfall on day 1. After that they want you first.',
    gives: () => 'The Careers leave you alone until nightfall on day 1',
    costs: () => 'Then they want you first. Hurt one, and it ends',
    keep(arena) { arena.careerTruce = true; },
    reminder: () => 'The Careers leave you alone until nightfall, as long as you draw no blood of theirs.',
  },
  bluff: {
    tag: 'BLUFF', color: '#c9b8f0',
    about: 'With a Career who saw you do badly: they look less far for you, but sponsors lose interest too.',
    gives: () => 'The Careers look less far for you, all Games long',
    costs: () => `Sponsors believe it too: ${CFG.BLUFF_FAVOR} less favor`,
    keep(arena) { arena.player.favor -= CFG.BLUFF_FAVOR; },
    reminder: () => 'The Careers think you are harmless.',
  },
};
const awayFromMiddle = ({ x, y }) => { const a = Math.atan2(y - CENTER, x - CENTER); return [CENTER + Math.cos(a) * 760 * K, CENTER + Math.sin(a) * 760 * K]; };

const PromiseMixin = {
  // What holds for as long as the Games last is marked every day. Day 1 starts afresh each time, so its promises are kept again on a retry;
  // later days find what came of those in their snapshot.
  setupPromises() {
    this.careerTruce = false;
    const made = this.prelude.promises.map(({ kind, who }) => ({ kind, t: this.tributes[who] }));
    made.forEach(({ kind, t }) => { if (kind === 'enemy') t.feud = true; else if (kind === 'ally' && t !== this.partner) t.sworn = true; });
    if (!this.saved) made.forEach(({ kind, t }) => PROMISES[kind].keep(this, t));
  },
  promisesMade(kind) { return this.prelude.promises.filter((made) => made.kind === kind).map(({ who }) => this.tributes[who]); },
  remindOfPromises() { this.prelude.promises.forEach(({ kind, who }) => this.log(PROMISES[kind].reminder(this.tributes[who], this))); },

  // Promised to you in the Training Centre. Like a partner, they leave you be and will join you once you meet.
  isSworn(a, b) { return (!!a.sworn && b.isPlayer) || (!!b.sworn && a.isPlayer); },

  // ----- what the Careers make of you -----
  keepsTruce(t, o) { return this.careerTruce && !!t.info.pack && o.isPlayer && this.day === 1 && !this.isNight(); },
  // Whoever t has good reason to leave alone.
  leavesBe(t, o) { return this.isPartner(t, o) || this.honours(t, o) || this.keepsTruce(t, o); },
  breakTruce(t, src) {
    if (!src.isPlayer || !this.keepsTruce(t, src)) return;
    this.careerTruce = false;
    this.log('So much for the truce. The Careers are coming for you.');
  },
  // How much farther they look for you than your score alone would have them do.
  reputation(foe) {
    if (!foe.isPlayer) return 1;
    const { marked } = this.prelude, [made] = this.prelude.promises.filter(({ kind }) => kind === 'truce' || kind === 'bluff');
    return made && made.kind === 'bluff' ? CFG.BLUFF_APPEAL : (marked ? CFG.MARKED_APPEAL : 1) * (made ? CFG.TRUCE_APPEAL : 1);
  },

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

// ----- what you earned -----
// You come to the Training Centre with your own picks, less the last few points. Those go where you earned them, and what you didn't earn back to your picks.
function trainedStats(picks, trained) {
  const stats = { ...picks }, names = Object.keys(stats), most = (score) => names.reduce((a, b) => (score(b) > score(a) ? b : a));
  let spare = Math.min(CFG.HALL_POINTS, Object.values(stats).reduce((a, b) => a + b - 1, 0));
  for (let i = 0; i < spare; i++) stats[most((name) => stats[name])] -= 1;
  Object.entries(trained).forEach(([name, points]) => { const more = Math.min(points, 5 - stats[name], spare); stats[name] += more; spare -= more; });
  for (; spare > 0; spare--) { const name = most((one) => (stats[one] < 5 ? picks[one] - stats[one] : -Infinity)); stats[name] += 1; }
  return stats;
}
// What you picked yourself is put by on PLAYER_INFO.picked while these Games last, and is yours again for the next.
function trainAs({ trained, skill, score }) {
  unTrain();
  if (!Object.keys(trained).length && !skill && !score) return;
  const { stats, talent, score: picked } = PLAYER_INFO;
  Object.assign(PLAYER_INFO, { picked: { stats, talent, score: picked }, stats: trainedStats(stats, trained), talent: skill || talent, score: score || picked });
}
function unTrain() { if (PLAYER_INFO.picked) Object.assign(PLAYER_INFO, PLAYER_INFO.picked, { picked: null }); }
