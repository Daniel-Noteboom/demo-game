// The words over the Training Centre, in place of the HUD: the time and talks you have left, the sign of each station, what you have been promised,
// and whoever you're talking to, with everything you can say to them, what it does and what it costs.
class HallScene extends Phaser.Scene {
  constructor() { super('hall'); }
  create() {
    layOut(this);
    this.arena = this.scene.get('game');
    Object.assign(this, { shown: undefined, listed: undefined, drawn: undefined, made: [], cardParts: [] });
    const bold = (size, color = UI.cream) => ({ ...textStyle(size, false, color), fontStyle: 'bold', stroke: '#000', strokeThickness: 4 });
    this.signs = Object.values(STATIONS).map((station) => ({ station, text: this.add.text(0, 0, station.label, bold(14, Phaser.Display.Color.IntegerToColor(station.color).rgba)).setOrigin(0.5, 1) }));
    const back = this.add.graphics().fillStyle(0x0c100b, 0.78).fillRoundedRect(12, 12, 250, 66, 12).lineStyle(1.5, 0xc9a54a, 0.5).strokeRoundedRect(12, 12, 250, 66, 12);
    this.heading = this.add.text(26, 18, '', { fontFamily: UI.title, fontSize: '20px', color: UI.cream });
    this.status = this.add.text(26, 50, '', textStyle(14, false, UI.gold));
    this.promises = this.add.text(20, 88, '', { ...bold(13), lineSpacing: 2 });
    this.hint = this.add.text(CFG.WIDTH / 2, CFG.HEIGHT - 54, '', bold(16, UI.gold)).setOrigin(0.5);
    this.bar = this.add.graphics();
    this.meter = this.add.graphics().setDepth(2);
    this.news = this.add.text(CFG.WIDTH / 2, CFG.HEIGHT - 92, '', { ...bold(15), align: 'center', wordWrap: { width: 640 } }).setOrigin(0.5);
    this.help = this.add.text(CFG.WIDTH - 16, CFG.HEIGHT - 14, 'Train at any station, or stand and watch someone to learn their best skill     Esc  Pause', { ...bold(12, UI.muted), strokeThickness: 3 }).setOrigin(1, 1);
    this.around = [back, ...this.signs.map(({ text }) => text)];
    this.input.keyboard.on('keydown', ({ code, repeat }) => { const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code); if (digit && !repeat) this.hall.pick(Number(digit[1]) - 1); });
    this.input.keyboard.on('keydown-T', ({ repeat }) => { if (!repeat && this.hall.open && this.shown && !this.hall.open.must) this.hall.close(); });
  }
  get hall() { return this.arena.tutorial; }

  update() {
    const { hall, arena } = this;
    if (!hall || !arena.view) return;
    this.heading.setText(hall.session ? 'Private Session' : 'The Training Centre');
    this.status.setText(hall.session ? hall.session.status : `${clockText(Math.ceil(hall.left))} left   ·   ${hall.talks} talk${hall.talks === 1 ? '' : 's'} left`);
    recolor(this.status, hall.left < 20 ? '#ff8a6b' : UI.gold);
    this.placeSigns();
    this.hint.setText(hall.open ? '' : hall.hint);
    this.meter.clear();
    if (hall.session && !(hall.open && !hall.open.must)) this.drawGlass();
    this.bar.clear();
    if (hall.watching) this.bar.fillStyle(0x000000, 0.6).fillRoundedRect(CFG.WIDTH / 2 - 80, CFG.HEIGHT - 38, 160, 8, 4).fillStyle(0xffd166, 1).fillRoundedRect(CFG.WIDTH / 2 - 78, CFG.HEIGHT - 36, Math.max(4, 156 * hall.watchShare), 4, 2);
    const { news } = hall;
    this.news.setText(news && !hall.open && !hall.practice ? news.text : '').setAlpha(news ? clamp((5000 - (arena.time.now - news.at)) / 600, 0, 1) : 0);
    const list = [...Object.entries(hall.trained).map(([name, n]) => `+${n}  ${capital(name)}`), ...(hall.skill ? [`SKILL  ${TALENTS[hall.skill].label}`] : []), ...hall.promises.map(({ kind, who }) => `${PROMISES[kind].tag}  ${arena.tributes[who].info.name}`), ...(hall.marked ? ['The Careers have noticed you'] : [])].join('\n');
    if (list !== this.listed) { this.listed = list; this.promises.setText(list); }
    this.showPractice(hall.practice);
    if (hall.open !== this.shown) { this.shown = hall.open; this.help.setVisible(!hall.open && !hall.practice && !hall.session); this.drawTalk(hall.open); }
  }
  placeSigns() {
    const { view, player } = this.arena, level = view.magnifies; // looking along the floor, a sign hangs over the middle of its station; from above it lies at the near edge, clear of the names
    this.signs.forEach(({ station, text }) => {
      const at = inHall([station.x, station.y + (station.r || station.h / 2) + 18]), middle = inHall([station.x, station.y]), { x, y } = view.toScreen(level ? middle : at, level ? 2.6 : 0);
      const shown = view.shows(middle) && !this.hall.open && !this.hall.practice, far = dist(middle, player);
      text.setVisible(shown).setPosition(x, y).setAlpha(clamp(1.5 - far / 420, 0.35, 1));
    });
  }

  // ----- training (js/hall-drills.js) -----
  // What to do, how it's going, and what there is to answer. Only the meter and the time move every frame: the rest is drawn again when it changes.
  showPractice(practice) {
    const card = practice && !this.hall.open ? practice.card : null, wide = 700, tall = card && card.options ? 196 : 92, x = (CFG.WIDTH - wide) / 2, y = CFG.HEIGHT - tall - 14;
    const { meter, left, ...still } = card || {}, key = JSON.stringify(still);
    if (key !== this.drawn) { this.drawn = key; this.help.setVisible(!card && !this.hall.open && !this.hall.session); this.drawCard(card && still, x, y, wide, tall); }
    if (!card) return;
    this.meter.fillStyle(0x000000, 0.5).fillRect(x + 18, y + tall - 10, wide - 36, 3).fillStyle(0xffd166, 0.8).fillRect(x + 18, y + tall - 10, (wide - 36) * clamp(left, 0, 1), 3);
    if (!meter) return;
    const bar = x + 18, long = wide - 36, top = y + 56;
    this.meter.fillStyle(0x2c332b, 1).fillRect(bar, top, long, 16).fillStyle(0xffd166, 0.75).fillRect(bar + long * meter.from, top, long * (meter.to - meter.from), 16).fillStyle(0xf2e6c9, 1).fillRect(bar + long * meter.at - 2, top - 4, 4, 24);
  }
  drawCard(card, x, y, wide, tall) {
    this.cardParts.forEach((o) => o.destroy());
    this.cardParts = [];
    if (!card) return;
    const put = (o) => { this.cardParts.push(o); return o; }, { title, says, tally, of, score, stop, options, swatch, lit, judged } = card;
    put(this.add.graphics()).fillStyle(0x0c100b, 0.88).fillRoundedRect(x, y, wide, tall, 14).lineStyle(1.5, 0xc9a54a, 0.7).strokeRoundedRect(x, y, wide, tall, 14);
    put(this.add.text(x + 18, y + 8, title, { fontFamily: UI.title, fontSize: '18px', color: UI.gold }));
    put(this.add.text(x + 18, y + 33, says, textStyle(14)));
    put(this.add.text(x + wide - 18, y + 11, `${score}${score ? '     ' : ''}T  ${stop}`, textStyle(13, false, UI.muted)).setOrigin(1, 0));
    const marks = put(this.add.graphics());
    for (let i = 0; i < of; i++) { const at = [x + 24 + put(this.add.text(0, -99, title, { fontFamily: UI.title, fontSize: '18px' })).width + 14 + i * 16, y + 20]; if (i < tally.length) marks.fillStyle(tally[i] ? 0x9fd68a : 0xff8a6b, 1).fillCircle(...at, 5); else marks.lineStyle(1.5, 0x6d7466, 1).strokeCircle(...at, 5); }
    if (!options) return;
    const from = x + 18 + (swatch ? 150 : 0), step = (wide - 36 - (swatch ? 150 : 0)) / options.length;
    if (swatch) put(this.add.rectangle(x + 18, y + 62, 132, 112, Phaser.Display.Color.HexStringToColor(swatch).color).setOrigin(0));
    options.forEach(({ label, icon, color }, i) => {
      const left = from + i * step + 4, w = step - 8, on = lit === i, back = put(this.add.rectangle(left, y + 62, w, 112, on ? 0x6b5620 : judged && judged.n === i ? (judged.well ? 0x35562f : 0x5e2f26) : 0x1f2720).setOrigin(0));
      if (on) back.setStrokeStyle(3, 0xffd166);
      put(this.add.text(left + 8, y + 66, String(i + 1), { ...textStyle(15, false, UI.gold), fontStyle: 'bold' }));
      if (color) put(this.add.rectangle(left + w / 2, y + 120, w - 44, 76, Phaser.Display.Color.HexStringToColor(color).color));
      if (icon) { const picture = put(this.add.image(left + w / 2, y + 110, icon)); picture.setScale(Math.min(2, 52 / Math.max(picture.width, picture.height))); }
      if (label) put(this.add.text(left + w / 2, y + (icon ? 156 : 122), label, textStyle(icon ? 14 : 20)).setOrigin(0.5));
      put(pressable(this, left, y + 62, w, 112, () => this.hall.pick(i), () => {}));
    });
  }

  drawGlass() {
    const { view } = this.arena, { glass } = this.hall, { x, y } = view.toScreen(glass, view.hasOwnLight ? BALCONY.up + 1.25 : 0), big = view.magnifies ? 1.5 : 1;
    if (!view.shows(glass)) return;
    this.meter.fillStyle(0xcfe6f2, 0.95).fillTriangle(x - 7 * big, y - 9 * big, x + 7 * big, y - 9 * big, x, y + 2 * big).fillStyle(0x9c2f45, 1).fillTriangle(x - 5 * big, y - 6 * big, x + 5 * big, y - 6 * big, x, y + 1 * big).lineStyle(2 * big, 0xcfe6f2, 1).lineBetween(x, y, x, y + 8 * big).lineBetween(x - 4 * big, y + 8 * big, x + 4 * big, y + 8 * big);
  }

  // ----- a talk -----
  drawTalk(open) {
    this.made.forEach((o) => o.destroy());
    this.made = [];
    if (!open) return;
    const { hall, arena } = this, { who, says, offers, made, must } = open, { info } = who || {}, text = who ? 104 : 18, wide = 700, x = (CFG.WIDTH - wide) / 2, row = 56;
    const tall = 108 + offers.length * row + (must ? 6 : 44), y = CFG.HEIGHT - tall - 16, put = (o) => { this.made.push(o); return o; };
    put(this.add.graphics()).fillStyle(0x0c100b, 0.94).fillRoundedRect(x, y, wide, tall, 14).lineStyle(1.5, 0xc9a54a, 0.7).strokeRoundedRect(x, y, wide, tall, 14);
    if (who) { const face = put(this.add.image(x + 52, y + 54, arena.view.portrait(info))); face.setScale(76 / Math.max(face.width, face.height)); }
    const known = who && hall.watched.includes(who.index) ? `  ·  ${TALENTS[info.talent].label}` : '';
    put(this.add.text(x + text, y + 14, who ? info.name : open.title, { fontFamily: UI.title, fontSize: '24px', color: UI.gold }));
    put(this.add.text(x + wide - 18, y + 20, who ? `District ${info.district}${known}` : open.aside || '', textStyle(14, false, UI.muted)).setOrigin(1, 0));
    put(this.add.text(x + text, y + 48, who ? `"${says}"` : says, { ...textStyle(17), wordWrap: { width: wide - text - 20 } }));
    if (made) { const tag = put(this.add.text(x + 104, y + 80, made.tag, { ...textStyle(14, false, made.color), fontStyle: 'bold' })); put(this.add.text(tag.x + tag.width + 10, y + 80, `${made.gives}.`, textStyle(14))); }
    offers.forEach((offer, i) => this.drawOffer(offer, i, x + 14, y + 104 + i * row, wide - 28, row - 6, put));
    if (!must) this.drawChoice(offers.length, who ? 'Walk on' : 'Not yet', x + 14, y + tall - 42, wide - 28, 32, put);
  }
  drawOffer({ tag, color, says, gives, costs, bar, act }, i, x, y, w, h, put) {
    const off = bar || (this.hall.talks || act ? '' : 'You have no talks left');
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
