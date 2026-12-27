// The victor's interview: the end of a won Games. The host asks, you answer, then the whole run on one card.
const HOST = { name: 'Ambrose Pell', look: { shirt: 0x6a2f86, pants: 0x222228, skin: 0xd9a77e, hair: 0xd8dde6, hairStyle: 'short' } };

class InterviewScene extends Phaser.Scene {
  constructor() { super('interview'); }
  init(data) { Object.assign(this, { info: data, turn: -1, typing: null, done: false }); }
  create() {
    const W = CFG.WIDTH, H = CFG.HEIGHT, cx = W / 2;
    this.add.rectangle(0, 0, W, H, 0x07080f).setOrigin(0);
    this.drawStage(cx);
    this.stage = [
      this.host = this.seat(cx - 235, 'host_portrait', HOST.name, 'Your host'),
      this.you = this.seat(cx + 235, `${PLAYER_INFO.key}_portrait`, 'You', `Victor, Region ${PLAYER_INFO.region}`),
    ];
    this.box = panel(this, 110, 410, W - 220, 128, { alpha: 0.94 });
    this.speaker = this.add.text(138, 426, '', { ...textStyle(15, false, UI.gold), fontStyle: 'bold' });
    this.words = this.add.text(138, 452, '', { ...textStyle(19, false, UI.cream), wordWrap: { width: W - 280 } });
    this.more = this.add.text(W - 134, 526, 'Click or press Space', textStyle(13, false, UI.muted)).setOrigin(1, 1);
    this.skip = button(this, cx, 582, 'Skip the interview', () => this.showCard(), { width: 220, height: 40, size: 16 });

    this.lines = interview(this.info.story, { ...this.info, score: PLAYER_INFO.score, region: PLAYER_INFO.region }).flat();
    const next = () => { if (!this.done) this.next(); };
    this.input.on('pointerdown', (pointer, over) => { if (!over.length) next(); });
    ['SPACE', 'ENTER'].forEach((key) => this.input.keyboard.on(`keydown-${key}`, (e) => { if (!e.repeat) next(); }));
    this.input.keyboard.on('keydown-ESC', () => this.showCard());
    this.cameras.main.fadeIn(700, 0, 0, 0);
    this.next();
  }

  // Curtains, two spotlights, and an audience you can't see.
  drawStage(cx) {
    const g = this.add.graphics();
    for (let i = 0; i < 24; i++) g.fillStyle(i % 2 ? 0x3a1020 : 0x2b0b18, 1).fillRect(i * 40, 0, 40, 390);
    g.fillStyle(0x000000, 0.35).fillRect(0, 0, CFG.WIDTH, 60);
    g.fillStyle(0x1b1410, 1).fillRect(0, 390, CFG.WIDTH, CFG.HEIGHT - 390);
    g.lineStyle(2, 0xc9a54a, 0.6).lineBetween(0, 390, CFG.WIDTH, 390);
    [cx - 235, cx + 235].forEach((x) => {
      g.fillStyle(0xfff2cc, 0.09).fillTriangle(x, -40, x - 150, 392, x + 150, 392);
      g.fillStyle(0xfff2cc, 0.1).fillEllipse(x, 392, 300, 34);
    });
    const crowd = new Phaser.Math.RandomDataGenerator(['crowd']);
    for (let i = 0; i < 26; i++) g.fillStyle(0x020306, 1).fillCircle(i * 39 + crowd.between(-6, 6), CFG.HEIGHT + 6, crowd.between(22, 30));
    this.add.text(cx, 40, 'THE VICTOR\'S INTERVIEW', { fontFamily: UI.font, fontSize: '26px', color: UI.cream, stroke: '#1a0710', strokeThickness: 5 }).setOrigin(0.5);
  }
  seat(x, key, name, role) {
    const ring = this.add.circle(x, 205, 92).setStrokeStyle(3, 0xc9a54a, 0.8);
    const face = this.add.image(x, 205, key).setScale(1.85);
    const label = this.add.text(x, 312, name, textStyle(18, true, UI.cream)).setOrigin(0.5, 0);
    const below = this.add.text(x, 338, role, textStyle(13, true, UI.muted)).setOrigin(0.5, 0);
    return this.add.container(0, 0, [ring, face, label, below]);
  }

  // Finish the line being spoken, or go on to the next.
  next() {
    if (this.typing) { this.typing.remove(); this.typing = null; this.words.setText(this.lines[this.turn]); return; }
    this.turn += 1;
    if (this.turn >= this.lines.length) return this.showCard();
    const line = this.lines[this.turn], mine = this.turn % 2 === 1;
    this.host.setAlpha(mine ? 0.45 : 1);
    this.you.setAlpha(mine ? 1 : 0.45);
    this.speaker.setText(mine ? 'You' : HOST.name);
    let n = 0;
    this.words.setText('');
    this.typing = this.time.addEvent({ delay: 22, repeat: line.length - 1, callback: () => { n += 1; this.words.setText(line.slice(0, n)); if (n === line.length) this.typing = null; } });
  }

  // ----- the whole run on one card -----
  showCard() {
    if (this.done) return;
    this.done = true;
    if (this.typing) this.typing.remove();
    [...this.stage, this.box, this.speaker, this.words, this.more, this.skip].forEach((o) => o.destroy());
    const { story, day, retries } = this.info, cx = CFG.WIDTH / 2, { wins, trueWins } = Run.record();
    panel(this, 170, 84, CFG.WIDTH - 340, 446, { alpha: 0.95 });
    this.add.image(cx, 146, `${PLAYER_INFO.key}_portrait`).setScale(0.95);
    this.add.text(cx, 200, retries ? 'Victory' : 'True victory', { fontFamily: UI.font, fontSize: '40px', color: retries ? UI.cream : UI.gold }).setOrigin(0.5, 0);
    this.add.text(cx, 248, retries ? `With ${retries === 1 ? 'one retry' : `${retries} retries`}. Win without any for a true victory.` : 'Not one retry. Very few can say that.', textStyle(15, true, UI.muted)).setOrigin(0.5, 0);
    const fates = { died: 'fell beside you', killed: 'killed by you', betrayed: 'turned on you', left: 'slipped away', parted: 'you parted', last: 'the last one left' };
    const low = story.low.hp < 100 ? `${Math.max(1, Math.round(story.low.hp))} health, on day ${story.low.day}` : 'Never touched';
    const rows = [
      ['Survived', plural(day, 'day')],
      ['Killed', story.kills.length ? listNames(story.kills) : 'Nobody'],
      ['Allies', story.allies.length ? story.allies.slice(-3).map(({ name, end }) => `${name} (${fates[end] || 'still with you'})`).join(', ') : 'None'],
      ['Closest call', low],
      ['Sponsors', story.gifts ? plural(story.gifts, 'gift') : 'No gifts'],
    ];
    let y = 290;
    rows.forEach(([name, value]) => {
      this.add.text(330, y, name, textStyle(15, false, UI.gold)).setOrigin(1, 0);
      y += this.add.text(352, y, value, { ...textStyle(15), wordWrap: { width: 400 } }).height + 12;
    });
    this.add.text(cx, 508, `In this browser: ${wins === 1 ? 'one victory' : `${wins} victories`}, ${trueWins || 'none'} of them true`, textStyle(13, true, UI.muted)).setOrigin(0.5);
    button(this, cx - 140, 572, 'New Games', () => this.scene.start('training'), { width: 250, primary: true });
    button(this, cx + 140, 572, 'Main Menu', () => this.scene.start('title'), { width: 250 });
  }
}
