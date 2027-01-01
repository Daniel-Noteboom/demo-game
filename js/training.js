// Training, before the Games: share out points, choose to be a girl or a boy, pick one skill and where the Games start, decide what to show the judges, see everyone's scores, then hear what waits in the arena and at the Cornucopia.
// Your choices live on PLAYER_INFO, so retries keep them and the next Games start from them.
const TRAINED_STATS = [
  ['strength', 'Strength', `Harder blows. At ${CFG.REACH_UP_STRENGTH}, reaches up into trees`],
  ['speed', 'Speed', 'Faster on foot and swimming, for longer'],
  ['stealth', 'Stealth', 'Spotted from less far'],
  ['hearing', 'Hearing', 'Hear what you can\'t see, from farther'],
];

class TrainingScene extends Phaser.Scene {
  constructor() { super('training'); }
  create() {
    layOut(this);
    const cx = CFG.WIDTH / 2, me = PLAYER_INFO;
    me.talent = me.talent || 'climbing';
    playAs(ChosenCharacter.id); // a saved run may have been as the other
    this.drawLots();
    this.add.image(0, 0, 'menuBg').setOrigin(0);
    panel(this, 60, 30, CFG.WIDTH - 120, CFG.HEIGHT - 60, { alpha: 0.92 });
    this.title = this.add.text(cx, 48, 'Training', { fontFamily: UI.font, fontSize: '34px', color: UI.cream }).setOrigin(0.5, 0);
    this.page = [];
    Music.play('anthem');
    this.showChoices();
    this.input.keyboard.on('keydown-ENTER', (e) => { if (!e.repeat) this.advance(); });
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('title'));
    this.cameras.main.fadeIn(300, 0, 0, 0);
  }
  // Which Games these are, before anyone hears the scores.
  drawLots() { this.seed = newSeed(); castGames(this.seed); }
  put(...objects) { this.page.push(...objects); return objects[0]; }
  text(x, y, words, style) { return this.put(this.add.text(x, y, words, style)); }

  // A box you can pick. draw() repaints it whenever a choice changes.
  option(x, y, w, h, picked, pick) {
    const g = this.put(this.add.graphics());
    const draw = () => {
      const on = picked();
      g.clear().fillStyle(on ? 0x4a3812 : 0x1b2119, 0.95).fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(on ? 2.5 : 1.5, on ? 0xffd166 : 0xc9a54a, on ? 1 : 0.45).strokeRoundedRect(x, y, w, h, 10);
    };
    this.put(this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerdown', () => { initAudio(); SFX.click(); pick(); this.refresh(); });
    this.painters.push(draw);
  }
  refresh() { this.painters.forEach((draw) => draw()); }
  pointsLeft() { return CFG.TRAINING_POINTS - Object.values(PLAYER_INFO.stats).reduce((a, b) => a + b); }

  showChoices() {
    const me = PLAYER_INFO;
    this.painters = [];
    const left = this.text(110, 104, '', textStyle(16, false, UI.gold));
    this.painters.push(() => { const n = this.pointsLeft(); left.setText(n ? `Your body: ${n} point${n > 1 ? 's' : ''} left to spend` : 'Your body: every point spent'); });
    TRAINED_STATS.forEach(([stat, label, about], i) => {
      const y = 146 + i * 40, pips = this.put(this.add.graphics());
      const change = (by) => {
        const next = me.stats[stat] + by;
        if (next < 1 || next > 5 || (by > 0 && !this.pointsLeft())) return;
        me.stats[stat] = next;
        this.refresh();
      };
      this.text(110, y - 9, label, textStyle(18, false, UI.cream)).setOrigin(0, 0.5);
      this.text(110, y + 10, about, textStyle(13, false, UI.muted)).setOrigin(0, 0.5);
      this.put(button(this, 420, y, '−', () => change(-1), { width: 34, height: 30, size: 19 }), button(this, 610, y, '+', () => change(1), { width: 34, height: 30, size: 19 }));
      this.painters.push(() => { pips.clear(); for (let n = 0; n < 5; n++) pips.fillStyle(n < me.stats[stat] ? 0xffd166 : 0x3a3f33, 1).fillRoundedRect(450 + n * 28, y - 9, 22, 18, 4); });
    });
    this.text(640, 104, `Who you are, from District ${me.district}`, textStyle(16, false, UI.gold));
    Object.entries(CHARACTERS).forEach(([id, { label, you }], i) => {
      const x = 640 + i * 118;
      this.option(x, 128, 110, 80, () => me.character === id, () => { ChosenCharacter.choose(id); playAs(id); });
      this.put(this.add.image(x + 55, 160, `${you.key}_portrait`).setScale(0.56));
      this.text(x + 55, 197, label, textStyle(13, false, UI.cream)).setOrigin(0.5);
    });

    this.text(640, 218, 'Where the Cornucopia stands', textStyle(16, false, UI.gold));
    Object.entries(ChosenStart.options).forEach(([id, { label }], i) => {
      const [x, w] = [[640, 64], [710, 92], [808, 60]][i];
      this.option(x, 242, w, 32, () => ChosenStart.id === id, () => { ChosenStart.choose(id); this.drawLots(); });
      this.text(x + w / 2, 258, label, textStyle(12, false, UI.cream)).setOrigin(0.5);
    });

    this.text(110, 290, 'One skill you bring with you', textStyle(16, false, UI.gold));
    Object.entries(TALENTS).forEach(([id, { label, icon, about }], i) => {
      const x = 110 + i * 150;
      this.option(x, 314, 142, 134, () => me.talent === id, () => { me.talent = id; });
      const art = this.put(this.add.image(x + 22, 332, icon));
      art.setScale(26 / Math.max(art.width, art.height));
      this.text(x + 42, 332, label, textStyle(16, false, UI.cream)).setOrigin(0, 0.5);
      this.text(x + 10, 348, about, { ...textStyle(12, false, UI.muted), lineSpacing: 1, wordWrap: { width: 126 } });
    });

    this.text(110, 457, 'What the judges see, and everyone hears', textStyle(16, false, UI.gold));
    SESSIONS.forEach(({ label, score, about }, i) => {
      const x = 110 + i * 251;
      this.option(x, 480, 238, 58, () => me.score === score, () => { me.score = score; });
      this.text(x + 12, 495, `${label} (score ${score})`, textStyle(15, false, UI.cream)).setOrigin(0, 0.5);
      this.text(x + 12, 518, about, textStyle(12, false, UI.muted)).setOrigin(0, 0.5).setWordWrapWidth(220);
    });
    this.put(button(this, CFG.WIDTH / 2, 574, 'Hear the scores', () => this.advance(), { width: 260, height: 44, size: 19, primary: true }));
    this.refresh();
  }

  turnPage(title, advance) {
    this.advance = advance;
    this.page.forEach((o) => o.destroy());
    this.page = [];
    this.title.setText(title);
  }

  showScores() {
    this.turnPage('The scores are in', () => this.showSponsors());
    this.text(CFG.WIDTH / 2, 98, 'Out of 12. It is all anyone will tell you about them.', textStyle(15, true, UI.muted)).setOrigin(0.5);
    ALL_TRIBUTES.toSorted((a, b) => a.district - b.district).forEach((info, i) => {
      const x = 130 + (i % 8) * 100, y = 160 + Math.floor(i / 8) * 128, mine = info === PLAYER_INFO;
      const face = this.put(this.add.image(x - 14, y, `${info.key}_portrait`).setScale(0.52));
      const name = this.text(x, y + 30, `${info.name}\nDistrict ${info.district}`, { ...textStyle(12, true, mine ? UI.gold : UI.cream), lineSpacing: 1 }).setOrigin(0.5, 0);
      const score = this.text(x + 16, y, String(info.score), { fontFamily: UI.font, fontSize: '26px', color: info.score >= 8 ? '#ff8a6b' : mine ? UI.gold : UI.cream }).setOrigin(0, 0.5);
      this.tweens.add({ targets: [face, name, score], alpha: { from: 0, to: 1 }, duration: 260, delay: 60 * i });
    });
    this.put(button(this, CFG.WIDTH / 2, 560, 'What awaits you', () => this.advance(), { width: 260, height: 48, size: 20, primary: true }));
  }

  showSponsors() {
    this.turnPage('Sponsors', () => this.showArenaRules());
    drawSponsors(this, (...objects) => this.put(...objects));
    this.put(button(this, CFG.WIDTH / 2, 560, 'After the bloodbath', () => this.advance(), { width: 260, height: 48, size: 20, primary: true }));
  }

  showArenaRules() {
    this.turnPage('After the bloodbath', () => this.showCornucopia());
    drawArenaRules(this, (...objects) => this.put(...objects));
    this.put(button(this, CFG.WIDTH / 2, 560, 'The Cornucopia', () => this.advance(), { width: 260, height: 48, size: 20, primary: true }));
  }

  showCornucopia() {
    this.turnPage('The Cornucopia', () => this.enter());
    drawBriefing(this, (...objects) => this.put(...objects), startsOnLake(this.seed));
    this.put(button(this, CFG.WIDTH / 2, 560, 'Enter the Arena', () => this.advance(), { width: 260, height: 48, size: 20, primary: true }));
  }

  enter() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('game', { seed: this.seed }));
  }
  init() { this.leaving = false; this.advance = () => this.showScores(); }
}
