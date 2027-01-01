// The title screen: you on your plate, with the Cornucopia ahead, as the chosen view, look and character would show it. What you can do is at
// the right, and what you have chosen along the bottom. The pictures are taken from the game by tools/title-pictures.mjs.
const TITLE_MENU = { x: 650, y: 140, width: 270 };
const TITLE_STRIP = { x: 40, y: 542, height: 98, gap: 26 };
const capital = (words) => words[0].toUpperCase() + words.slice(1);

class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  create() {
    layOut(this);
    this.add.image(0, 0, 'menuBg').setOrigin(0); // until the picture is here
    this.add.image(0, 0, 'titleShade').setOrigin(0).setDepth(1);
    this.add.text(40, 24, 'The Arena', { fontFamily: UI.title, fontSize: '68px', color: '#fff8e6' }).setDepth(2);
    this.add.text(44, 104, Run.record().wins ? Run.recordText() : 'Twenty-four tributes, one victor', textStyle(16)).setDepth(2);
    Object.assign(this, { picture: null, strip: [], menu: [] });
    this.showPicture();
    this.showStrip();
    this.showMenu();
    Music.play('anthem');
    this.input.keyboard.on('keydown-ENTER', (e) => { if (!e.repeat) this.begin(); });
    this.input.keyboard.on('keydown-ESC', () => this.showMenu());
    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  // ----- the picture behind it all -----
  get pictureKey() { return ['title', ChosenView.id, ...(is3D() ? [ChosenLook.id] : []), ChosenCharacter.id].join('-'); }
  showPicture() {
    const key = this.pictureKey;
    if (this.textures.exists(key)) { this.hang(key); return; }
    this.load.image(key, `art/${key}.webp`);
    this.load.once(`filecomplete-image-${key}`, () => { if (key === this.pictureKey) this.hang(key); }); // you may have chosen another since
    this.load.start();
  }
  hang(key) {
    const before = this.picture;
    this.picture = this.add.image(0, 0, key).setOrigin(0).setDisplaySize(CFG.WIDTH, CFG.HEIGHT);
    this.tweens.add({ targets: this.picture, alpha: { from: 0, to: 1 }, duration: 250, onComplete: () => before && before.destroy() });
  }

  // ----- what you can do -----
  clearMenu() { this.menu.forEach((o) => o.destroy()); this.menu = []; this.inSettings = false; }
  put(object) { this.menu.push(object.setDepth(2)); return object; }
  word(y, label, onClick, { size = 25, color = UI.cream } = {}) {
    const { x, width } = TITLE_MENU, text = this.put(this.add.text(x, y, label, { fontFamily: UI.title, fontSize: `${size}px`, color }).setOrigin(0, 0.5));
    return this.put(pressable(this, x, y - 22, width, 44, onClick, (over) => text.setX(x + (over ? 6 : 0))));
  }
  showMenu() {
    const { x, y, width } = TITLE_MENU, run = Run.load(), first = { size: 36, color: UI.gold };
    this.clearMenu();
    this.begin = run ? () => this.leaveFor('game', Run.resume(run)) : () => this.leaveFor('training');
    this.word(y + 20, run ? `Continue Day ${run.day}` : 'Enter the Arena', () => this.begin(), first);
    let next = y + 72;
    if (run) {
      const you = Object.hasOwn(CHARACTERS, run.trained.character) ? CHARACTERS[run.trained.character].label.toLowerCase() : 'boy';
      const when = run.underway ? 'You left during the day, so it starts over and counts as a retry.' : 'From dawn.';
      const about = this.put(this.add.text(x, y + 48, `As the ${you}. ${when}`, { ...textStyle(14, false, '#d3d6c8'), wordWrap: { width } }));
      next = about.y + about.height + 34;
      this.word(next, 'New Games', () => this.leaveFor('training'));
      next += 46;
    }
    this.word(next, 'How to Play', () => this.scene.start('howto', { from: 'title' }));
    this.word(next + 46, 'Settings', () => this.showSettings());
  }
  showSettings() {
    const { x, y, width } = TITLE_MENU, volumes = Object.values(Volumes), steps = ChosenView.chosen.turnsWithMouse ? [MouseSpeed] : [], row = (i) => y + 74 + i * 44;
    this.clearMenu();
    this.inSettings = true;
    this.put(this.add.text(x, y + 20, 'Settings', { fontFamily: UI.title, fontSize: '36px', color: UI.gold }).setOrigin(0, 0.5));
    volumes.forEach((volume, i) => slider(this, x, row(i), volume, { width, size: 17 }).forEach((part) => this.put(part)));
    steps.forEach((setting, i) => {
      const at = row(volumes.length + i), name = this.put(this.add.text(x, at, setting.name, textStyle(18)).setOrigin(0, 0.5));
      const value = this.put(this.add.text(x + width, at, setting.value, textStyle(18, false, UI.gold)).setOrigin(1, 0.5));
      this.put(pressable(this, x, at - 22, width, 44, () => { setting.next(); value.setText(setting.value); }, (over) => recolor(name, over ? UI.gold : UI.cream)));
    });
    this.word(row(volumes.length + steps.length) + 8, 'Back', () => this.showMenu());
  }

  // ----- what you have chosen -----
  // Drawn again whenever a choice changes, since 3D has a look to choose and 2D hasn't.
  showStrip() {
    const { x, y, gap } = TITLE_STRIP;
    this.strip.forEach((o) => o.destroy());
    this.strip = [];
    let at = x;
    const choices = [['View', ChosenView], ...(is3D() ? [['Look', ChosenLook]] : []), ['Play as', ChosenCharacter], ['Hints', Hints]];
    choices.forEach(([name, choice]) => {
      const label = this.add.text(at, y + 12, name, textStyle(13, false, '#c9cfbf')).setDepth(2);
      const options = segments(this, at, y + 34, choice, () => { this.showStrip(); this.showPicture(); if (this.inSettings) this.showSettings(); });
      this.strip.push(label, ...options);
      const last = options[options.length - 1];
      at = Math.max(last.x + last.width, label.x + label.width) + gap;
    });
  }

  leaveFor(scene, data) {
    initAudio();
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data));
  }
}

// A part of the screen you can press. over() hears when the pointer comes and goes.
function pressable(scene, x, y, w, h, onClick, over = () => {}) {
  return scene.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true })
    .on('pointerover', () => over(true)).on('pointerout', () => over(false)).on('pointerdown', () => { initAudio(); SFX.click(); onClick(); });
}
// Every option of a choice side by side, with the chosen one lit. Returns them, each with its `label`.
function segments(scene, x, y, choice, changed) {
  let at = x;
  return Object.entries(choice.options).map(([id, { label }]) => {
    const lit = id === choice.id, text = scene.add.text(0, 0, capital(label), { ...textStyle(15, false, lit ? '#1c1a10' : UI.cream), fontStyle: 'bold' });
    const width = Math.ceil(text.width) + 26, height = 42, back = scene.add.rectangle(0, 0, width, height, lit ? 0xffd166 : 0x2a3329).setOrigin(0);
    text.setPosition(width / 2, height / 2).setOrigin(0.5);
    const zone = pressable(scene, 0, 0, width, height, () => { if (!lit) { choice.choose(id); changed(); } }, (over) => { if (!lit) back.setFillStyle(over ? 0x3d4a3b : 0x2a3329); });
    const option = scene.add.container(at, y, [back, text, zone]).setDepth(2).setSize(width, height);
    Object.assign(option, { label: text, press: () => zone.emit('pointerdown') });
    at += width;
    return option;
  });
}
