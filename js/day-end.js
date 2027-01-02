// The end of a day: nightfall, your death or your victory, and the fallen. Behind it is the arena as you left it, in the view you
// play in, and the view says how everyone's face looks. In full 3D the camera turns up, so there they really are in the sky.
const DAY_END_MENU = { y: 536, gap: 54 };

class DayEndScene extends Phaser.Scene {
  constructor() { super('dayEnd'); }
  init(data) { this.info = data; }
  create() {
    layOut(this);
    this.view = this.scene.get('game').view;
    this.clearWords();
    const turn = this.view.lookUp(), shade = this.add.image(0, 0, 'nightShade').setOrigin(0).setAlpha(0).setInteractive(); // which also swallows clicks
    this.tweens.add({ targets: shade, alpha: turn ? 0.5 : 1, duration: 900 }); // the night sky is dark enough to read against
    if (turn) this.tweens.addCounter({ from: 0, to: 1, duration: 2600, ease: 'Sine.inOut', onUpdate: (tween) => turn(tween.getValue()) });
    const { reason, fallen } = this.info, shown = fallen.filter((f) => !(f.isPlayer && reason === 'dead'));
    this.showFallen(shown, this.showWords());
    this.showChoices();
    this.playSound(shown);
  }

  // Takes the names, panels and everything else written over the arena out of the picture, until play goes on. The weather stays:
  // it may be hiding someone.
  clearWords() {
    const hud = this.scene.get('hud'), textsIn = (list) => list.flatMap((o) => (o.type === 'Text' ? [o] : textsIn(o.list || [])));
    const layers = [[this.view.camera.id, textsIn(this.view.arena.children.list)], [hud.cameras.main.id, hud.children.list.filter((o) => !hud.weather.includes(o))]];
    layers.forEach(([camera, words]) => words.forEach((o) => { o.cameraFilter |= camera; }));
    this.events.once('shutdown', () => layers.forEach(([camera, words]) => words.forEach((o) => { o.cameraFilter &= ~camera; })));
  }
  appear(targets, delay, duration = 900) { this.tweens.add({ targets, alpha: { from: 0, to: 1 }, duration, delay }); return targets; }
  line(y, words, size, color, delay, font = UI.sans) {
    return this.appear(this.add.text(CFG.WIDTH / 2, y, words, { fontFamily: font, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5).setShadow(0, 1, '#000', 5), delay);
  }

  // What happened. Returns how far down the words reach.
  showWords() {
    const { reason, how, fallen, remaining, day, night, trouble } = this.info, { cause = '' } = fallen.find((f) => f.isPlayer) || {};
    const [title, about] = {
      dead: ['You have fallen', `You ${/^(killed|mauled|choked)/.test(cause) ? 'were ' : ''}${cause}${cause.endsWith('night') ? '' : ` on day ${day}`}.`],
      victory: ['Last one standing', `You survived ${plural(day, 'day')}. You are the victor.`],
      nightfall: [`Night ${day}`, `${remaining} tributes remain.`],
    }[reason];
    this.line(62, title, 60, reason === 'victory' ? UI.gold : '#fff8e6', 300, UI.title);
    this.line(116, about, 18, UI.cream, 300);
    if (night) { this.line(143, trouble || night.text, 16, night.sheltered && !trouble ? '#9fd68a' : '#f0b06c', 300); return 143; }
    const told = reason === 'dead' ? how : [];
    told.forEach((words, i) => this.line(143 + i * 21, words, 15, '#f0b06c', 900 + i * 500));
    return 122 + told.length * 21;
  }

  // Their faces, one after the other, in rows between the words and the choices. The more there are, the smaller.
  showFallen(shown, top) {
    const label = this.info.reason === 'nightfall' ? (shown.length ? 'Fallen today' : 'No cannons sounded today') : 'The fallen';
    if (shown.length || this.info.reason === 'nightfall') this.line(top + 38, label, 24, '#c3d3f2', 900, UI.title);
    const [perRow, across, scale, size] = shown.length > 12 ? [8, 106, 0.58, 12] : shown.length > 5 ? [6, 136, 0.86, 13] : [5, 166, 1.35, 16];
    const rows = Math.ceil(shown.length / perRow), from = top + 58, room = DAY_END_MENU.y - 30 - from, down = Math.min(room / rows, 96 * scale + size * 2.4 + 16);
    const beat = Math.min(350, 4000 / shown.length), first = from + (room - down * rows) / 2 + 48 * scale + 4;
    shown.forEach((f, i) => {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, shown.length - row * perRow), x = CFG.WIDTH / 2 + ((i % perRow) - (inRow - 1) / 2) * across, y = first + row * down, r = 46 * scale;
      const glow = this.add.image(x, y, 'skyGlow').setScale(scale), face = this.add.image(x, y, this.view.portrait(f.info)).setScale(scale), ring = this.add.circle(x, y, r).setStrokeStyle(1.5, 0xbcd2ff, 0.85);
      const name = this.add.text(x, y + r + 5, f.info.name, { ...textStyle(size, true, '#ffffff'), fontStyle: 'bold' }).setOrigin(0.5, 0).setShadow(0, 1, '#000', 4);
      const home = this.add.text(x, y + r + 6 + size * 1.15, `District ${f.info.district}`, textStyle(size - 1, true, '#c3d3f2')).setOrigin(0.5, 0).setShadow(0, 1, '#000', 4);
      this.tweens.add({ targets: [glow, face, ring, name, home], alpha: { from: 0, to: 1 }, y: '-=6', duration: 1100, delay: 1200 + beat * i, ease: 'Sine.out' });
      this.tweens.add({ targets: glow, scale: scale * 1.1, duration: 1600, yoyo: true, repeat: -1, delay: 1800 + beat * i });
    });
  }

  playSound(shown) {
    const { reason } = this.info;
    Music.play(reason === 'dead' || (reason === 'nightfall' && !shown.length) ? 'night' : 'anthem');
    if (reason === 'victory') Announcer.say('victor', `district-${PLAYER_INFO.district}`);
    if (reason === 'nightfall' && shown.length) Announcer.say('fallen', ...new Set(shown.map((f) => `district-${f.info.district}`)));
    this.events.once('shutdown', () => Announcer.hush());
  }

  // ----- what you can do -----
  showChoices() {
    const { reason, seed, day, night, trouble, snapshot, retries, prelude, story, fallen } = this.info, arena = this.view.arena;
    const back = (go) => () => { this.scene.stop(); arena[go](); }, leaveFor = (scene, data) => () => { this.scene.stop('game'); this.scene.start(scene, data); };
    const awake = ['Stay awake', back('stayAwake')], asleep = ['Sleep until dawn', back('nextDay')], title = leaveFor('title');
    if (reason === 'victory') this.choices([['The interview', leaveFor('interview', { story, day, retries, fallen })]]);
    else if (reason === 'dead') {
      this.choices([[`Retry Day ${day}`, leaveFor('game', { seed, snapshot, prelude, retries: retries + 1 })], ['New Games', leaveFor('training')], ['Main Menu', title]]);
      if (!retries) this.note('You can retry as often as you like, but a true victory takes none.');
    } else if (trouble) {
      this.choices([awake, ['Main Menu', title]]);
      this.note('Leave now, before you\'ve slept, and the day starts over as a retry.');
    } else if (night.fatal) this.choices([awake, asleep, ['Main Menu', title]]);
    else this.choices([asleep, awake, ['Sleep, then Main Menu', () => { arena.nextDay(); title(); }]]); // so that the day isn't lost
  }
  // Side by side, as [what it says, what it does], with the one to take first in gold.
  choices(list) {
    const { y, gap } = DAY_END_MENU, words = list.map(([label], i) => this.add.text(0, y, label, { fontFamily: UI.title, fontSize: `${i ? 25 : 36}px`, color: i ? UI.cream : UI.gold }).setOrigin(0, 0.5).setShadow(0, 1, '#000', 5));
    let x = (CFG.WIDTH - words.reduce((sum, { width }) => sum + width, gap * (words.length - 1))) / 2;
    words.forEach((text, i) => {
      text.setX(x);
      pressable(this, x - gap / 2, y - 26, text.width + gap, 52, list[i][1], (over) => recolor(text, over ? '#ffffff' : i ? UI.cream : UI.gold));
      x += text.width + gap;
    });
  }
  note(words) { this.line(590, words, 14, UI.muted, 300); }
}
