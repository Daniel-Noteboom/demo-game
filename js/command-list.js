// Every command, in a popup over the pause screen. What would help right now is js/hints.js's business.

// { heading: [[key, what it does, or a function of the arena]] }, a column each. A view's controls add their own: see js/controls.js.
const COMMANDS = {
  Moving: [
    ['WASD', 'Move'],
    ['Space', 'Roll'],
    ['Hold Space', 'Run'],
    ['Hold Shift', 'Sneak'],
    ['V', 'Jump'],
    ['H', 'Lie down, get up'],
    ['R', 'Climb'],
  ],
  Fighting: [
    ['Click', 'Strike'],
    ['Hold click', 'Lock on, charge'],
    ['Right click, X', 'Guard'],
    ['Guard + click', 'Thrust'],
    ['Q', (arena) => arena.stats(arena.player).move.label], // the heavy move of whatever is in your hands, such as a spear's throw
  ],
  Surviving: [
    ['E', 'Pick up, gather, drink'],
    ['Hold F', 'Bind a wound'],
    ['Hold B', 'Build a shelter'],
    ['C', 'Craft'],
    [`1-${CFG.PACK_SLOTS}`, 'Use from your pack'],
    [`G + 1-${CFG.PACK_SLOTS}, Q`, 'Drop item, or weapon'],
    ['T', 'Ally, share, part'],
    ['Z', 'Sleep, at night'],
    ['M', 'Map'],
    ['Esc, P', 'Pause'],
  ],
};

class CommandsScene extends Phaser.Scene {
  constructor() { super('commands'); }
  create() {
    layOut(this);
    const arena = this.scene.get('game'), { commands } = arena.view.controls;
    this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x05070a, 0.7).setOrigin(0).setInteractive(); // swallow clicks
    panel(this, 50, 90, CFG.WIDTH - 100, 420, { alpha: 0.96 });
    this.add.text(CFG.WIDTH / 2, 108, 'Commands', { fontFamily: UI.font, fontSize: '32px', color: UI.cream }).setOrigin(0.5, 0);
    button(this, CFG.WIDTH - 82, 122, 'X', () => this.close(), { width: 40, height: 40, size: 18 });
    const group = (x, y, heading, rows) => {
      this.add.text(x, y, heading, textStyle(18, false, UI.gold)).setOrigin(0, 0.5);
      rows.forEach(([key, does], i) => {
        const at = y + 32 + i * 28;
        this.add.text(x, at, key, textStyle(15, false, UI.muted)).setOrigin(0, 0.5);
        this.add.text(x + 108, at, typeof does === 'function' ? does(arena) : does, textStyle(15)).setOrigin(0, 0.5);
      });
    };
    Object.entries(COMMANDS).forEach(([heading, rows], i) => group(76 + i * 272, 184, heading, rows));
    if (commands.length) group(76 + 272, 184 + 32 + COMMANDS.Fighting.length * 28 + 24, 'Looking', commands);

    ['ESC', 'P'].forEach((key) => this.input.keyboard.on(`keydown-${key}`, () => this.close()));
  }
  close() { this.scene.resume('pause'); this.scene.stop(); }
}
