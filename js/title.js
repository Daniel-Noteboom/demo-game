// The title screen: you on your plate, with the Cornucopia ahead, as the chosen view, look and character would show it. What you can do is at
// the right, and what you have chosen along the bottom. The pictures are taken from the game by tools/title-pictures.mjs.
const TITLE_MENU = { x: 650, y: 140, width: 270 };
const TITLE_STRIP = { x: 40, y: 542, height: 98, gap: 26 };

class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  create() {
    layOut(this);
    this.backdrop = new Backdrop(this, 'titleShade');
    this.add.text(40, 24, 'The Arena', { fontFamily: UI.title, fontSize: '68px', color: '#fff8e6' });
    this.add.text(44, 104, Run.record().wins ? Run.recordText() : 'Twenty-four tributes, one victor', textStyle(16));
    Object.assign(this, { strip: [], menu: [] });
    this.showStrip();
    this.showMenu();
    Music.play('anthem');
    this.input.keyboard.on('keydown-ENTER', (e) => { if (!e.repeat) this.begin(); });
    this.input.keyboard.on('keydown-ESC', () => this.showMenu());
    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  // ----- what you can do -----
  clearMenu() { this.menu.forEach((o) => o.destroy()); this.menu = []; this.inSettings = false; }
  put(object) { this.menu.push(object); return object; }
  word(y, words, onClick, look) { wordButton(this, TITLE_MENU.x, y, words, onClick, { width: TITLE_MENU.width, ...look }).forEach((o) => this.put(o)); }
  showMenu() {
    const { x, y, width } = TITLE_MENU, run = Run.load(), first = { size: 36, color: UI.gold };
    this.clearMenu();
    this.begin = run ? () => this.leaveFor('game', Run.resume(run)) : () => this.leaveFor('training');
    this.word(y + 20, run ? `Continue Day ${run.day}` : 'Enter the Arena', () => this.begin(), first);
    let next = y + 72;
    if (run) {
      const you = Object.hasOwn(CHARACTERS, run.trained.character) ? CHARACTERS[run.trained.character].label.toLowerCase() : 'boy';
      const when = run.underway ? 'You left during the day, so it starts over and counts as a retry.' : 'From dawn.';
      const about = this.put(this.add.text(x, y + 48, `As the ${you}, on ${DIFFICULTIES[run.difficulty || 'medium'].label.toLowerCase()}. ${when}`, { ...textStyle(14, false, '#d3d6c8'), wordWrap: { width } }));
      next = about.y + about.height + 34;
      this.word(next, 'New Games', () => this.leaveFor('training'));
      next += 46;
    }
    this.word(next, 'Tutorial', () => this.scene.start('lessons')); next += 46;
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
      const label = this.add.text(at, y + 12, name, textStyle(13, false, '#c9cfbf'));
      const options = segments(this, at, y + 34, optionsOf(choice), choice.id, (id) => {
        choice.choose(id);
        this.showStrip();
        this.backdrop.show();
        if (this.inSettings) this.showSettings(); // full 3D has a mouse speed to set
      });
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
