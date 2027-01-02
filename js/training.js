// Before the Games: one screen with every choice, showing what is picked, that you can start from straight away. "Learn more" opens the guide, and the scores have a page.
// Your choices live on PLAYER_INFO, so retries keep them and the next Games start from them.
const TRAINED_STATS = [
  ['strength', 'Strength', `Harder blows. At ${CFG.REACH_UP_STRENGTH}, reaches up into trees`],
  ['speed', 'Speed', 'Faster on foot and swimming, for longer'],
  ['stealth', 'Stealth', 'Spotted from less far'],
  ['hearing', 'Hearing', 'Hear what you can\'t see, from farther'],
];

// The choices: across the page, from the left edge to the right one.
const CHOICES = { x: 40, width: 880, top: 56, difficulty: 115, middle: 217, judges: 482, told: 556, buttons: 586 };

class TrainingScene extends Phaser.Scene {
  constructor() { super('training'); }
  // Back from the Training Centre (js/hall.js) these Games are already decided: data is then their { seed, prelude }.
  init(data) {
    Object.assign(this, { leaving: false, made: [], showing: 'choices', seed: null, prelude: null }, data);
    this.sys.settings.data = {}; // Phaser would hand it over again the next time, when nobody has been anywhere
  }
  create() {
    layOut(this);
    PLAYER_INFO.talent = PLAYER_INFO.talent || 'climbing';
    playAs(ChosenCharacter.id); // a saved run may have been as the other,
    setDifficulty(ChosenDifficulty.id); // and harder or easier
    if (this.prelude) { castGames(this.seed); trainAs(this.prelude); } else this.drawLots();
    this.backdrop = new Backdrop(this, 'pageShade');
    Music.play('anthem');
    this.show(this.prelude && this.prelude.score ? 'scores' : 'choices'); // fresh from your session, you hear everyone's
    this.input.keyboard.on('keydown-ENTER', (e) => { if (!e.repeat) this.enter(); });
    this.input.keyboard.on('keydown-ESC', () => this.back());
    this.cameras.main.fadeIn(300, 0, 0, 0);
  }
  // Which Games these are, before anyone hears the scores.
  drawLots() { unTrain(); this.seed = newSeed(); this.prelude = null; castGames(this.seed); }

  show(showing) {
    const { x, width, buttons } = CHOICES, right = x + width, choosing = showing === 'choices';
    this.made.forEach((o) => o.destroy());
    this.showing = showing;
    this.made = [
      this.add.text(x, choosing ? 8 : 20, choosing ? 'Before the Games' : 'The scores', { fontFamily: UI.title, fontSize: '38px', color: '#fff8e6' }),
      flatButton(this, x, buttons, 'Back', () => this.back(), { width: 110 }), flatButton(this, right - 316, buttons, 'Learn more', () => this.learnMore(), { width: 130 }),
      flatButton(this, right - 180, buttons, 'Enter the Arena', () => this.enter(), { width: 180, lit: true }),
    ];
    if (choosing) { this.put(flatButton(this, right - 452, buttons, 'The scores', () => this.show('scores'), { width: 130 })); if (!this.prelude) this.put(flatButton(this, x + 122, buttons, 'Visit the Training Centre', () => this.enter(TrainingHall.start(this.seed)), { width: 210 })); this.showChoices(); } else this.showScores();
  }
  back() { if (this.showing === 'choices') this.scene.start('title'); else this.show('choices'); }
  learnMore() { this.scene.launch('howto', { from: 'training', chapter: 'At a glance' }); this.scene.bringToTop('howto'); this.scene.pause(); }
  put(...objects) { this.made.push(...objects); return objects[0]; }
  text(x, y, words, style) { return this.put(this.add.text(x, y, words, style)); }
  label(x, y, words) { return this.text(x, y, words, textStyle(16, false, UI.gold)); }
  // A box you can pick, with its top left corner at x, y. Choosing draws the page again.
  option(x, y, w, h, picked, pick) {
    const back = this.put(this.add.rectangle(x, y, w, h, picked ? 0x4a3812 : 0x1f2720).setOrigin(0).setStrokeStyle(2, 0xffd166, picked ? 1 : 0));
    this.put(pressable(this, x, y, w, h, () => this.change(pick), (over) => { if (!picked) back.setFillStyle(over ? 0x303c30 : 0x1f2720); }));
  }
  change(choose) { choose(); this.show(this.showing); }

  // ----- every choice -----
  pointsLeft() { return CFG.TRAINING_POINTS - Object.values(PLAYER_INFO.stats).reduce((a, b) => a + b); }
  showChoices() {
    const { x, width, told, difficulty, buttons } = CHOICES, points = this.pointsLeft(), yours = AbilityMixin.gripSeconds({ info: PLAYER_INFO }), { trained, other } = CFG.PULL_SECONDS;
    const left = points ? `${points} training point${points > 1 ? 's' : ''} left to spend` : 'Everything is chosen. Change what you like, or go straight in.';
    const [at, line] = this.prelude ? [x + 418, buttons + 6] : [x + width, difficulty + 2]; // in the place of the button to the Training Centre, once you have been there
    this.text(at, line, left, { ...textStyle(15, false, points ? UI.gold : '#d3d6c8'), lineSpacing: 1, wordWrap: { width: this.prelude ? 284 : width } }).setOrigin(1, 0);
    this.showLooks();
    if (this.prelude) this.showPrelude(); else { this.showGames(); this.showDifficulty(); }
    this.showBody(x, 410);
    this.showSkills(x + 440, width - 440);
    this.showJudges();
    const lake = startsOnLake(this.seed) ? ' The pile is on an island: run over a beam and press against the lean, or walk.' : '', warning = ChosenArena.chosen.told ? ` ${ChosenArena.chosen.told}` : '';
    this.text(x, told, `Pulling a weapon free at the Cornucopia takes you ${secondsText(yours)}, hunters and quick hands ${secondsText(trained)}, and everyone else ${secondsText(other)}.${lake}${warning}`, { ...textStyle(14, false, '#d3d6c8'), lineSpacing: 1, wordWrap: { width } }).setOrigin(0, 0.5);
  }
  // How you see it, beside the heading.
  showLooks() {
    let at = CHOICES.x + 440;
    [['View', ChosenView], ...(is3D() ? [['Look', ChosenLook]] : [])].forEach(([name, choice]) => {
      const title = this.label(at, 20, name), options = segments(this, at + title.width + 10, 14, optionsOf(choice), choice.id, (id) => this.change(() => { choice.choose(id); this.backdrop.show(); }), { height: 32, size: 14, pad: 9 }), last = options.at(-1);
      this.put(...options);
      at = last.x + last.width + 20;
    });
  }
  // Who goes in, where the Games are held, and what the Gamemakers have planned.
  showGames() {
    const { top, x } = CHOICES;
    let at = x;
    const column = (name, choice, pick) => {
      const title = this.label(at, top, name), options = segments(this, at, top + 23, optionsOf(choice), choice.id, (id) => this.change(() => { choice.choose(id); pick(id); }), { height: 32, size: 14, pad: 9 }), last = options.at(-1);
      this.put(...options);
      at = Math.max(last.x + last.width, title.x + title.width) + 15;
    };
    column('Play as', ChosenCharacter, (id) => { playAs(id); this.backdrop.show(); });
    column('Arena', ChosenArena, () => this.drawLots());
    column('Cornucopia', ChosenStart, () => this.drawLots());
    const { plots } = ARENAS[ChosenArena.id] || ARENAS.wilds;
    if (plots.length) column('Plot', ChosenPlot, () => this.drawLots());
  }
  // What you come away from the Training Centre with. It belongs to these Games, so what would change them is settled.
  showPrelude() {
    const { x, width, top } = CHOICES, { promises, watched } = this.prelude, tall = 148, who = (i) => ALL_TRIBUTES[i];
    this.put(this.add.rectangle(x, top, width, tall, 0x1f2720).setOrigin(0));
    this.label(x + 14, top + 8, 'From the Training Centre');
    if (!promises.length) this.text(x + 14, top + 36, 'You promised nobody anything.', textStyle(15));
    promises.forEach(({ kind, who: i }, n) => {
      const { tag, color, gives, costs } = PROMISES[kind], info = who(i), home = info.district === PLAYER_INFO.district, y = top + 36 + n * 26;
      this.text(x + 14, y, tag, { ...textStyle(14, false, color), fontStyle: 'bold' });
      this.text(x + 104, y, `${kind === 'enemy' ? `${costs(info)}. ${gives()}` : `${gives(info, home)}. ${costs(home)}`}.`, textStyle(14, false, '#d3d6c8'));
    });
    const deal = promises.some(({ kind }) => kind === 'bluff'), feared = this.prelude.marked && !deal ? 'A Career saw you do well, so they look farther for you. ' : '';
    this.text(x + 14, top + 118, feared + (watched.length ? `Best skills you saw: ${watched.map((i) => `${who(i).name} (${TALENTS[who(i).talent].label.toLowerCase()})`).slice(0, feared ? 2 : 5).join(', ')}${watched.length > (feared ? 2 : 5) ? ` and ${watched.length - (feared ? 2 : 5)} more` : ''}.` : 'You studied nobody.'), textStyle(13, false, UI.muted));
    this.put(flatButton(this, x + width - 166, top + 8, 'Other Games instead', () => this.change(() => this.drawLots()), { width: 156, height: 30, size: 13 }));
  }
  showDifficulty() {
    const arena = ARENAS[ChosenArena.id];
    const { x, width, difficulty: y } = CHOICES, wide = (width - 36) / 4;
    this.label(x, y, 'Difficulty');
    Object.entries(DIFFICULTIES).forEach(([id, mode], i) => {
      const at = x + i * (wide + 12), { hunters, closedBy, ponds, food, blows } = factsOf(id, arena);
      this.option(at, y + 23, wide, 72, ChosenDifficulty.id === id, () => { ChosenDifficulty.choose(id); setDifficulty(id); this.drawLots(); });
      this.text(at + 12, y + 26, mode.label, textStyle(15));
      this.text(at + 12, y + 45, `${hunters} hunters, closed in by day ${closedBy}\n${ponds} ${(arena && arena.water) || 'ponds'}, ${food}\nBlows do you ${blows}`, { ...textStyle(12, false, '#d3d6c8'), lineSpacing: 0 });
    });
  }
  showBody(x, width) {
    const y = CHOICES.middle, me = PLAYER_INFO, points = this.pointsLeft();
    const settled = !!this.prelude && Object.keys(this.prelude.trained).length > 0; // you earned these
    this.label(x, y, settled ? 'Training: as you earned it' : `Training${points ? `: ${points} left` : ''}`);
    TRAINED_STATS.forEach(([stat, name, about], i) => {
      const at = y + 50 + i * 55, has = me.stats[stat];
      const spend = (by) => { if (has + by >= 1 && has + by <= 5 && (by < 0 || points)) this.change(() => { me.stats[stat] += by; }); };
      this.text(x, at - 19, name, textStyle(17)).setOrigin(0, 0.5);
      this.text(x, at - 7, about, { ...textStyle(13, false, UI.muted), lineSpacing: 0, wordWrap: { width: 210 } });
      for (let n = 0; n < 5; n++) this.put(this.add.rectangle(x + width - 150 + n * 23, at, 19, 14, n < has ? 0xffd166 : 0x3a3f33).setOrigin(0, 0.5));
      const earned = settled && this.prelude.trained[stat];
      if (earned) this.text(x + width - 24, at, `+${earned}`, textStyle(16, false, '#9fd68a')).setOrigin(0, 0.5);
      if (!settled) this.put(flatButton(this, x + width - 190, at - 17, '−', () => spend(-1), { width: 34, height: 34, size: 18 }), flatButton(this, x + width - 30, at - 17, '+', () => spend(1), { width: 34, height: 34, size: 18 }));
    });
  }
  showSkills(x, width) {
    const y = CHOICES.middle;
    const learnt = this.prelude && this.prelude.skill;
    this.label(x, y, learnt ? 'Your skill: learnt in the Training Centre' : 'Your skill');
    let at = y + 23;
    Object.entries(TALENTS).forEach(([id, { label, icon: picture, about }]) => {
      const words = this.text(x + 138, 0, about, { ...textStyle(12, false, '#d3d6c8'), lineSpacing: 0, wordWrap: { width: width - 142 } }).setOrigin(0, 0.5).setDepth(1), tall = Math.max(42, words.height + 9), middle = at + tall / 2;
      words.setY(middle);
      this.option(x, at, width, tall, PLAYER_INFO.talent === id, () => { if (!learnt) PLAYER_INFO.talent = id; });
      this.put(fitIcon(this.add.image(x + 22, middle, picture), picture, 26));
      this.text(x + 44, middle, label, textStyle(15)).setOrigin(0, 0.5);
      at += tall + 4;
    });
  }
  showJudges() {
    const { x, width, judges: y } = CHOICES, from = x + 92, wide = (width - 92 - 24) / 3;
    if (this.prelude && this.prelude.score) {
      const { score } = this.prelude;
      this.text(x, y + 25, 'Your score', textStyle(16, false, UI.gold)).setOrigin(0, 0.5);
      this.put(this.add.rectangle(from, y, width - 92, 50, 0x1f2720).setOrigin(0));
      this.text(from + 34, y + 25, String(score), { fontFamily: UI.title, fontSize: '30px', color: UI.gold }).setOrigin(0.5);
      this.text(from + 68, y + 5, 'From the Gamemakers, after your private session', textStyle(15));
      this.text(from + 68, y + 26, meaningOf(score), textStyle(13, false, '#d3d6c8'));
      return;
    }
    this.text(x, y + 25, 'Show the\njudges', { ...textStyle(16, false, UI.gold), lineSpacing: 0 }).setOrigin(0, 0.5);
    SESSIONS.forEach(({ label, score, about }, i) => {
      const at = from + i * (wide + 12);
      this.option(at, y, wide, 50, PLAYER_INFO.score === score, () => { PLAYER_INFO.score = score; });
      this.text(at + 12, y + 5, `${label} (score ${score})`, textStyle(15));
      this.text(at + 12, y + 26, about, textStyle(13, false, '#d3d6c8'));
    });
  }

  // ----- what you are told -----
  showScores() {
    this.text(CHOICES.x, PAGE.top - 12, 'Out of 12. It is all anyone will tell you about them.', textStyle(16, false, '#d3d6c8'));
    ALL_TRIBUTES.toSorted((a, b) => a.district - b.district).forEach((info, i) => {
      const x = CHOICES.x + 30 + (i % 8) * 112, y = PAGE.top + 62 + Math.floor(i / 8) * 138, mine = info === PLAYER_INFO;
      const face = this.put(this.add.image(x, y, `${info.key}_portrait`).setScale(0.52));
      const score = this.text(x + 28, y, String(info.score), { fontFamily: UI.title, fontSize: '24px', color: info.score >= 8 ? '#ff8a6b' : mine ? UI.gold : UI.cream }).setOrigin(0, 0.5);
      const name = this.text(x - 24, y + 32, `${info.name}\nDistrict ${info.district}`, { ...textStyle(13, false, mine ? UI.gold : UI.cream), lineSpacing: 1 });
      this.tweens.add({ targets: [face, name, score], alpha: { from: 0, to: 1 }, duration: 260, delay: 40 * i });
    });
  }

  // Into the Games, or wherever `data` says.
  enter(data = { seed: this.seed, prelude: this.prelude }) {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('game', data));
  }
}
