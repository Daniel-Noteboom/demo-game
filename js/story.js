// What you did in these Games, remembered for the interview at the end.
// Mixed into GameScene.
const StoryMixin = {
  setupStory(saved) {
    this.story = {
      kills: [], // names
      allies: [], // { name, end: died, killed, betrayed, left, parted or last }
      low: { hp: 100, day: 1, by: null }, // the closest call
      armed: false, // came out of the bloodbath with a real weapon
      gifts: 0, robbed: 0, raided: 0, repaid: 0, nights: 0, // raided: things stolen from the Careers, repaid: debts others paid you, nights: spent awake
      ruined: false, // destroyed the Careers' supplies
      stills: {}, // { day, picture } by moment: see js/stills.js
      ...saved,
    };
    this.lowShown = this.story.low.hp; // your health in the picture of it
  },
  updateStory() {
    const p = this.player, { low } = this.story;
    if (!p.alive || p.hp >= low.hp) return;
    Object.assign(low, { hp: p.hp, day: this.day, by: p.hurtBy || low.by });
    if (low.hp < CFG.CLOSE_CALL && low.hp < this.lowShown - 8) { this.lowShown = low.hp; this.keepStill('low', 60); }
  },
  allyEnds(end) { const ally = this.story.allies.at(-1); if (ally && !ally.end) ally.end = end; },
};

const listNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
