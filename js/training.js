// Before the Games: who you are, your skill, everyone's scores, then what waits in the arena and at the Cornucopia. A list at the left says what is to come, and lets you jump ahead or back.
// Your choices live on PLAYER_INFO, so retries keep them and the next Games start from them.
const TRAINED_STATS = [
  ['strength', 'Strength', `Harder blows. At ${CFG.REACH_UP_STRENGTH}, reaches up into trees`],
  ['speed', 'Speed', 'Faster on foot and swimming, for longer'],
  ['stealth', 'Stealth', 'Spotted from less far'],
  ['hearing', 'Hearing', 'Hear what you can\'t see, from farther'],
];

const PAGES_BEFORE = { body: 'Training', skill: 'Your skill', scores: 'The scores', sponsors: 'Sponsors', gifts: 'Rare gifts', ...Object.fromEntries(RULE_PAGES.map(({ title }, i) => [`rules${i}`, title])), cornucopia: 'The Cornucopia', first: 'The first minute' };

class TrainingScene extends Phaser.Scene {
  constructor() { super('training'); }
  init() { Object.assign(this, { leaving: false, made: [], step: 'body' }); }
  create() {
    layOut(this);
    PLAYER_INFO.talent = PLAYER_INFO.talent || 'climbing';
    playAs(ChosenCharacter.id); // a saved run may have been as the other
    this.drawLots();
    this.backdrop = new Backdrop(this, 'pageShade');
    Music.play('anthem');
    this.show('body');
    this.input.keyboard.on('keydown-ENTER', (e) => { if (!e.repeat) this.advance(); });
    this.input.keyboard.on('keydown-RIGHT', () => { if (this.step !== 'first') this.advance(); });
    this.input.keyboard.on('keydown-LEFT', () => this.back());
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('title'));
    this.cameras.main.fadeIn(300, 0, 0, 0);
  }
  // Which Games these are, before anyone hears the scores.
  drawLots() { this.seed = newSeed(); castGames(this.seed); }

  // ----- from page to page -----
  show(step) {
    const last = step === 'first', ids = Object.keys(PAGES_BEFORE), next = PAGES_BEFORE[ids[ids.indexOf(step) + 1]], width = last ? 180 : Math.max(150, next.length * 9 + 70);
    const pages = { sponsors: SPONSORS_PAGE, gifts: GIFTS_PAGE, cornucopia: CORNUCOPIA_PAGE, first: FIRST_MINUTE_PAGE, ...Object.fromEntries(RULE_PAGES.map((page, i) => [`rules${i}`, page])) };
    this.made.forEach((o) => o.destroy());
    this.step = step;
    this.over = 0;
    this.made = [...pageFrame(this, 'Before the Games', PAGES_BEFORE, step, (id) => this.show(id)), pageTitle(this, PAGES_BEFORE[step]), flatButton(this, PAGE.left, 578, 'Leave', () => this.scene.start('title'), { width: 110 })];
    this.put(flatButton(this, PAGE.x + PAGE.width - width, 578, last ? 'Enter the Arena' : `Next: ${next}`, () => this.advance(), { width, lit: true }));
    if (step !== 'body') this.put(flatButton(this, PAGE.x + PAGE.width - width - 116, 578, 'Back', () => this.back(), { width: 110 }));
    if (pages[step]) {
      const blocks = layBlocks(this, pages[step].blocks(startsOnLake(this.seed)), PAGE.top);
      this.over = blocks.over;
      this.put(...blocks);
    } else ({ body: () => this.showBody(), skill: () => this.showSkill(), scores: () => this.showScores() })[step]();
  }
  advance() {
    const ids = Object.keys(PAGES_BEFORE), next = ids[ids.indexOf(this.step) + 1];
    if (next) this.show(next); else this.enter();
  }
  back() {
    const ids = Object.keys(PAGES_BEFORE), before = ids[ids.indexOf(this.step) - 1];
    if (before) this.show(before);
  }
  put(...objects) { this.made.push(...objects); return objects[0]; }
  text(x, y, words, style) { return this.put(this.add.text(x, y, words, style)); }
  // A box you can pick, with its top left corner at x, y. Choosing draws the page again.
  option(x, y, w, h, picked, pick) {
    const back = this.put(this.add.rectangle(x, y, w, h, picked ? 0x4a3812 : 0x1f2720).setOrigin(0).setStrokeStyle(2, 0xffd166, picked ? 1 : 0));
    this.put(pressable(this, x, y, w, h, () => this.change(pick), (over) => { if (!picked) back.setFillStyle(over ? 0x303c30 : 0x1f2720); }));
  }
  change(choose) { choose(); this.show(this.step); }

  // ----- who you are -----
  pointsLeft() { return CFG.TRAINING_POINTS - Object.values(PLAYER_INFO.stats).reduce((a, b) => a + b); }
  showBody() {
    const { x, width } = PAGE, me = PLAYER_INFO, points = this.pointsLeft(), half = (width - 14) / 2;
    this.text(x, PAGE.top, `Who you are, from District ${me.district}`, textStyle(17, false, UI.gold));
    Object.entries(CHARACTERS).forEach(([id, { label, you }], i) => {
      const at = x + i * (half + 14);
      this.option(at, PAGE.top + 30, half, 72, me.character === id, () => { ChosenCharacter.choose(id); playAs(id); this.backdrop.show(); });
      this.put(this.add.image(at + 46, PAGE.top + 66, `${you.key}_portrait`).setScale(0.6));
      this.text(at + 92, PAGE.top + 66, capital(label), textStyle(19)).setOrigin(0, 0.5);
    });
    this.text(x, PAGE.top + 128, `Your body: ${points ? `${points} point${points > 1 ? 's' : ''} left to spend` : 'every point spent'}`, textStyle(17, false, UI.gold));
    TRAINED_STATS.forEach(([stat, label, about], i) => {
      const y = PAGE.top + 180 + i * 48, has = me.stats[stat];
      const spend = (by) => { if (has + by >= 1 && has + by <= 5 && (by < 0 || points)) this.change(() => { me.stats[stat] += by; }); };
      this.text(x, y - 11, label, textStyle(18)).setOrigin(0, 0.5);
      this.text(x, y + 11, about, textStyle(14, false, UI.muted)).setOrigin(0, 0.5);
      for (let n = 0; n < 5; n++) this.put(this.add.rectangle(x + width - 210 + n * 34, y, 28, 14, n < has ? 0xffd166 : 0x3a3f33).setOrigin(0, 0.5));
      this.put(flatButton(this, x + width - 256, y - 18, '−', () => spend(-1), { width: 36, height: 36, size: 19 }), flatButton(this, x + width - 36, y - 18, '+', () => spend(1), { width: 36, height: 36, size: 19 }));
    });
    this.text(x, PAGE.top + 378, 'Where the Cornucopia stands', textStyle(17, false, UI.gold));
    this.put(...segments(this, x, PAGE.top + 408, optionsOf(ChosenStart), ChosenStart.id, (id) => this.change(() => { ChosenStart.choose(id); this.drawLots(); })));
  }
  showSkill() {
    const { x, width } = PAGE, me = PLAYER_INFO, third = (width - 24) / 3;
    this.text(x, PAGE.top, 'One skill you bring with you', textStyle(17, false, UI.gold));
    Object.entries(TALENTS).forEach(([id, { label, icon: picture, about }], i) => {
      const y = PAGE.top + 30 + i * 58;
      this.option(x, y, width, 52, me.talent === id, () => { me.talent = id; });
      this.put(fitIcon(this.add.image(x + 30, y + 26, picture), picture, 32));
      this.text(x + 62, y + 26, label, textStyle(18)).setOrigin(0, 0.5);
      this.text(x + 190, y + 26, about, { ...textStyle(14, false, '#d3d6c8'), lineSpacing: 1, wordWrap: { width: width - 204 } }).setOrigin(0, 0.5);
    });
    this.text(x, PAGE.top + 338, 'What the judges see, and everyone hears', textStyle(17, false, UI.gold));
    SESSIONS.forEach(({ label, score, about }, i) => {
      const at = x + i * (third + 12);
      this.option(at, PAGE.top + 368, third, 82, me.score === score, () => { me.score = score; });
      this.text(at + 12, PAGE.top + 376, `${label} (score ${score})`, textStyle(16));
      this.text(at + 12, PAGE.top + 400, about, { ...textStyle(14, false, '#d3d6c8'), lineSpacing: 1, wordWrap: { width: third - 20 } });
    });
  }

  // ----- what you are told -----
  showScores() {
    this.text(PAGE.x, PAGE.top - 12, 'Out of 12. It is all anyone will tell you about them.', textStyle(16, false, '#d3d6c8'));
    ALL_TRIBUTES.toSorted((a, b) => a.district - b.district).forEach((info, i) => {
      const x = PAGE.x + 30 + (i % 8) * 86, y = PAGE.top + 62 + Math.floor(i / 8) * 138, mine = info === PLAYER_INFO;
      const face = this.put(this.add.image(x, y, `${info.key}_portrait`).setScale(0.52));
      const score = this.text(x + 28, y, String(info.score), { fontFamily: UI.title, fontSize: '24px', color: info.score >= 8 ? '#ff8a6b' : mine ? UI.gold : UI.cream }).setOrigin(0, 0.5);
      const name = this.text(x - 24, y + 32, `${info.name}\nDistrict ${info.district}`, { ...textStyle(13, false, mine ? UI.gold : UI.cream), lineSpacing: 1 });
      this.tweens.add({ targets: [face, name, score], alpha: { from: 0, to: 1 }, duration: 260, delay: 40 * i });
    });
  }

  enter() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('game', { seed: this.seed }));
  }
}
