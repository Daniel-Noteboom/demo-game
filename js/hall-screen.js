// The words over the Training Centre, in place of the HUD: the time and talks you have left, the sign of each station, what you have been promised,
// and whoever you're talking to, with everything you can say to them, what it does and what it costs.
class HallScene extends Phaser.Scene {
  constructor() { super('hall'); }
  create() {
    layOut(this);
    this.arena = this.scene.get('game');
    Object.assign(this, { shown: undefined, listed: undefined, made: [] });
    const bold = (size, color = UI.cream) => ({ ...textStyle(size, false, color), fontStyle: 'bold', stroke: '#000', strokeThickness: 4 });
    this.signs = Object.values(STATIONS).map((station) => ({ station, text: this.add.text(0, 0, station.label, bold(14, Phaser.Display.Color.IntegerToColor(station.color).rgba)).setOrigin(0.5, 1) }));
    const back = this.add.graphics().fillStyle(0x0c100b, 0.78).fillRoundedRect(12, 12, 250, 66, 12).lineStyle(1.5, 0xc9a54a, 0.5).strokeRoundedRect(12, 12, 250, 66, 12);
    this.add.text(26, 18, 'The Training Centre', { fontFamily: UI.title, fontSize: '20px', color: UI.cream });
    this.status = this.add.text(26, 50, '', textStyle(14, false, UI.gold));
    this.promises = this.add.text(20, 88, '', { ...bold(13), lineSpacing: 2 });
    this.hint = this.add.text(CFG.WIDTH / 2, CFG.HEIGHT - 54, '', bold(16, UI.gold)).setOrigin(0.5);
    this.bar = this.add.graphics();
    this.news = this.add.text(CFG.WIDTH / 2, CFG.HEIGHT - 92, '', { ...bold(15), align: 'center', wordWrap: { width: 640 } }).setOrigin(0.5);
    this.help = this.add.text(CFG.WIDTH - 16, CFG.HEIGHT - 14, 'Stand still and look at someone to learn their best skill     Esc  Pause', { ...bold(12, UI.muted), strokeThickness: 3 }).setOrigin(1, 1);
    this.around = [back, ...this.signs.map(({ text }) => text)];
    this.input.keyboard.on('keydown', ({ code, repeat }) => { const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code); if (digit && !repeat) this.hall.pick(Number(digit[1]) - 1); });
    this.input.keyboard.on('keydown-T', ({ repeat }) => { if (!repeat && this.hall.open && this.shown) this.hall.close(); });
  }
  get hall() { return this.arena.tutorial; }

  update() {
    const { hall, arena } = this;
    if (!hall || !arena.view) return;
    this.status.setText(`${clockText(Math.ceil(hall.left))} left   ·   ${hall.talks} talk${hall.talks === 1 ? '' : 's'} left`);
    recolor(this.status, hall.left < 20 ? '#ff8a6b' : UI.gold);
    this.placeSigns();
    this.hint.setText(hall.open ? '' : hall.hint);
    this.bar.clear();
    if (hall.watching) this.bar.fillStyle(0x000000, 0.6).fillRoundedRect(CFG.WIDTH / 2 - 80, CFG.HEIGHT - 38, 160, 8, 4).fillStyle(0xffd166, 1).fillRoundedRect(CFG.WIDTH / 2 - 78, CFG.HEIGHT - 36, Math.max(4, 156 * hall.watchShare), 4, 2);
    const { news } = hall;
    this.news.setText(news && !hall.open ? news.text : '').setAlpha(news ? clamp((5000 - (arena.time.now - news.at)) / 600, 0, 1) : 0);
    if (hall.promises.length !== this.listed) {
      this.listed = hall.promises.length;
      this.promises.setText(hall.promises.map(({ kind, who }) => `${PROMISES[kind].tag}  ${arena.tributes[who].info.name}`));
    }
    if (hall.open !== this.shown) { this.shown = hall.open; this.help.setVisible(!hall.open); this.drawTalk(hall.open); }
  }
  placeSigns() {
    const { view, player } = this.arena, level = view.magnifies; // looking along the floor, a sign hangs over the middle of its station; from above it lies at the near edge, clear of the names
    this.signs.forEach(({ station, text }) => {
      const at = inHall([station.x, station.y + (station.r || station.h / 2) + 18]), middle = inHall([station.x, station.y]), { x, y } = view.toScreen(level ? middle : at, level ? 2.6 : 0);
      const shown = view.shows(middle) && !this.hall.open, far = dist(middle, player);
      text.setVisible(shown).setPosition(x, y).setAlpha(clamp(1.5 - far / 420, 0.35, 1));
    });
  }

  // ----- a talk -----
  drawTalk(open) {
    this.made.forEach((o) => o.destroy());
    this.made = [];
    if (!open) return;
    const { hall, arena } = this, { who, says, offers, made } = open, { info } = who, wide = 700, x = (CFG.WIDTH - wide) / 2, row = 56;
    const tall = 108 + offers.length * row + 44, y = CFG.HEIGHT - tall - 16, put = (o) => { this.made.push(o); return o; };
    put(this.add.graphics()).fillStyle(0x0c100b, 0.94).fillRoundedRect(x, y, wide, tall, 14).lineStyle(1.5, 0xc9a54a, 0.7).strokeRoundedRect(x, y, wide, tall, 14);
    const face = put(this.add.image(x + 52, y + 54, arena.view.portrait(info)));
    face.setScale(76 / Math.max(face.width, face.height));
    const known = hall.watched.includes(who.index) ? `  ·  ${TALENTS[info.talent].label}` : '';
    put(this.add.text(x + 104, y + 14, info.name, { fontFamily: UI.title, fontSize: '24px', color: UI.gold }));
    put(this.add.text(x + wide - 18, y + 20, `District ${info.district}${known}`, textStyle(14, false, UI.muted)).setOrigin(1, 0));
    put(this.add.text(x + 104, y + 48, `"${says}"`, { ...textStyle(17), wordWrap: { width: wide - 124 } }));
    if (made) { const tag = put(this.add.text(x + 104, y + 80, made.tag, { ...textStyle(14, false, made.color), fontStyle: 'bold' })); put(this.add.text(tag.x + tag.width + 10, y + 80, `${made.gives}.`, textStyle(14))); }
    offers.forEach((offer, i) => this.drawOffer(offer, i, x + 14, y + 104 + i * row, wide - 28, row - 6, put));
    this.drawChoice(offers.length, 'Walk on', x + 14, y + tall - 42, wide - 28, 32, put);
  }
  drawOffer({ tag, color, says, gives, costs, bar }, i, x, y, w, h, put) {
    const off = bar || (this.hall.talks ? '' : 'You have no talks left');
    this.drawChoice(i, '', x, y, w, h, put, !!off);
    const dim = (parts) => parts.forEach((part) => part.setAlpha(off ? 0.5 : 1));
    const label = put(this.add.text(x + 118, y + 5, says, { ...textStyle(15), fontStyle: 'bold' })), chip = put(this.add.text(x + 38, y + 16, tag, { ...textStyle(12, false, color), fontStyle: 'bold', wordWrap: { width: 78 } }));
    dim([label, chip]);
    put(this.add.text(x + 118, y + 26, off || `${gives}.`, textStyle(13, false, off ? '#ffa866' : '#d3d6c8')));
    if (!off) put(this.add.text(x + w - 12, y + 7, costs, { ...textStyle(13, false, '#ffa866'), align: 'right' }).setOrigin(1, 0));
  }
  drawChoice(i, words, x, y, w, h, put, off = false) {
    const back = put(this.add.rectangle(x, y, w, h, 0x1f2720).setOrigin(0));
    put(this.add.text(x + 14, y + h / 2, String(i + 1), { ...textStyle(16, false, off ? UI.muted : UI.gold), fontStyle: 'bold' }).setOrigin(0, 0.5));
    if (words) put(this.add.text(x + 38, y + h / 2, words, textStyle(15)).setOrigin(0, 0.5));
    if (!off) put(pressable(this, x, y, w, h, () => this.hall.pick(i), (over) => back.setFillStyle(over ? 0x303c30 : 0x1f2720)));
  }
}
